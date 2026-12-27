// Draws a graphic on this device: loads XO's own fonts, measures words, paints a design and saves it.
import { applyTable } from '../core/look.js';
import { FONTS } from '../core/design-styles.js';
import { MOST_PIXELS, openPhoto } from './photo.js';

const family = (file) => `XO ${file}`;
const files = [...new Set(Object.values(FONTS).flatMap((f) => [f.file, f.also].filter(Boolean)))];
let loading = null;

export function loadFonts() {
  loading ??= Promise.all(files.map(async (file) => {
    const face = new FontFace(family(file), `url(${new URL(`../fonts/${file}.woff2`, import.meta.url)})`);
    document.fonts.add(await face.load());
  })).catch(() => { loading = null; throw new Error('XO could not open its fonts. Open XO once with the internet on, then try again.'); });
  return loading;
}
export const fontCss = (font, size) => `${size}px ${[FONTS[font].file, FONTS[font].also].filter(Boolean).map((f) => `"${family(f)}"`).join(', ')}, system-ui, sans-serif`;

const SIZE = 200;
let ruler = null;
export function measure(text, font) {
  ruler ??= document.createElement('canvas').getContext('2d');
  ruler.font = fontCss(font, SIZE);
  const m = ruler.measureText(text);
  let from = -m.actualBoundingBoxLeft;
  let to = m.actualBoundingBoxRight;
  if (wholeBoxes() && text.trim() && !RIGHT_TO_LEFT.test(text)) {
    const letters = clusters(text);
    from = sides(letters[0], font).before;
    to = m.width - sides(letters.at(-1), font).after;
  }
  return { w: (to - from) / SIZE, up: m.actualBoundingBoxAscent / SIZE, down: Math.max(0, m.actualBoundingBoxDescent) / SIZE, left: from / SIZE };
}

// Safari gives the width of a word with the empty space at its two sides, where Chrome gives the ink alone.
// Left edges would then not line up, so the empty space beside the first and last letter is read from pixels.
const RIGHT_TO_LEFT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const clusters = (text) => (Intl.Segmenter ? [...new Intl.Segmenter().segment(text.trim())].map((s) => s.segment) : [...text.trim()]);
let boxes = null;
function wholeBoxes() {
  if (boxes !== null) return boxes;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = fontCss('wide', SIZE);
  const m = probe.measureText('H');
  boxes = m.actualBoundingBoxLeft === 0 && m.actualBoundingBoxRight === m.width;
  return boxes;
}
const known = new Map();
let sheet = null;
function sides(letter, font) {
  const key = `${font} ${letter}`;
  if (known.has(key)) return known.get(key);
  sheet ??= Object.assign(document.createElement('canvas'), { width: SIZE * 3, height: SIZE * 2 }).getContext('2d', { willReadFrequently: true });
  const { width, height } = sheet.canvas;
  sheet.clearRect(0, 0, width, height);
  sheet.font = fontCss(font, SIZE);
  sheet.fillText(letter, SIZE / 2, SIZE * 1.3);
  const { data } = sheet.getImageData(0, 0, width, height);
  let first = width;
  let last = -1;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 100) continue;
    const x = (i >> 2) % width;
    if (x < first) first = x;
    if (x > last) last = x;
  }
  const found = last < 0 ? { before: 0, after: 0 } : { before: first - SIZE / 2, after: sheet.measureText(letter).width - (last + 1 - SIZE / 2) };
  known.set(key, found);
  return found;
}

// Safari has no letter spacing in drawings, so letters are placed one by one. Each place comes from the
// width of all the letters before it, which keeps the font's own spacing between pairs.
function write(ctx, item) {
  ctx.font = fontCss(item.font, item.size);
  ctx.fillStyle = item.fill;
  if (!item.track) { ctx.fillText(item.text, item.x, item.y); return; }
  const all = [...item.text];
  const whole = (n) => ctx.measureText(all.slice(0, n).join('')).width;
  all.forEach((letter, i) => { if (letter.trim()) ctx.fillText(letter, item.x + whole(i + 1) - ctx.measureText(letter).width + item.track * i, item.y); });
}

// ---------- photos ----------

// Reads a photo once: a small copy to study, and one large enough for any layout.
export async function readPicture(file) {
  const { image, close } = await openPhoto(file);
  try {
    const { naturalWidth: width, naturalHeight: height } = image;
    if (Math.min(width, height) < 80) throw new Error('That picture is too small to use.');
    const draw = (scale) => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('This device does not have enough free memory for that photo. Close other apps and try again.');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      return ctx;
    };
    const small = draw(Math.min(1, 420 / Math.max(width, height)));
    const mid = draw(Math.min(1, 1000 / Math.max(width, height)));
    const full = draw(Math.min(1, 2400 / Math.max(width, height), Math.sqrt(MOST_PIXELS / (width * height))));
    return { width, height, pixels: small.getImageData(0, 0, small.canvas.width, small.canvas.height), image: mid.canvas, full: () => full.canvas };
  } finally { close(); }
}

function recolour(source, table) {
  const out = document.createElement('canvas');
  out.width = source.width; out.height = source.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  for (let y = 0; y < out.height; y += 256) {
    const part = ctx.getImageData(0, y, out.width, Math.min(256, out.height - y));
    applyTable(part.data, table);
    ctx.putImageData(part, 0, y);
  }
  return out;
}

// Gives the photo new light, or two inks. The large copy is made only when the graphic is saved.
export function treatPicture(picture, { inks, curve }) {
  const table = inks ? twoInks(inks) : bent(curve);
  const pixels = new ImageData(new Uint8ClampedArray(picture.pixels.data), picture.pixels.width, picture.pixels.height);
  applyTable(pixels.data, table);
  return { ...picture, pixels, image: recolour(picture.image, table), full: () => recolour(picture.full(), table) };
}
function twoInks({ dark, light, low, high }) {
  const size = 33;
  const table = new Uint8Array(size ** 3 * 4);
  const [a, b] = [dark, light].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  let i = 0;
  for (let z = 0; z < size; z += 1) for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const l = (0.2126 * x + 0.7152 * y + 0.0722 * z) / (size - 1);
    const t = Math.min(1, Math.max(0, (l - low) / Math.max(0.05, high - low)));
    for (let k = 0; k < 3; k += 1) table[i + k] = Math.round(a[k] + (b[k] - a[k]) * t);
    table[i + 3] = 255;
    i += 4;
  }
  return table;
}

function bent(curve) {
  const table = new Uint8Array(33 ** 3 * 4);
  let i = 0;
  for (let z = 0; z < 33; z += 1) for (let y = 0; y < 33; y += 1) for (let x = 0; x < 33; x += 1) {
    [x, y, z].forEach((v, k) => { table[i + k] = Math.round(curve[v] * 255); });
    table[i + 3] = 255;
    i += 4;
  }
  return table;
}

// ---------- painting ----------

const clear = (hex, a) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`;

export function paint(canvas, scene, photo = null, scale = 1) {
  canvas.width = Math.round(scene.width * scale);
  canvas.height = Math.round(scene.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = scene.bg;
  ctx.fillRect(0, 0, scene.width, scene.height);
  for (const item of scene.items) {
    if (item.type === 'path') { ctx.fillStyle = item.fill; ctx.fill(new Path2D(item.d)); }
    if (item.type === 'photo') {
      const k = photo.image.width / photo.width;
      const { x, y, w, h } = item.crop;
      ctx.save();
      if (item.d) ctx.clip(new Path2D(item.d));
      ctx.drawImage(photo.image, x * k, y * k, w * k, h * k, item.x, item.y, item.w, item.h);
      ctx.restore();
    }
    if (item.type === 'shade') {
      const g = ctx.createLinearGradient(0, item.y, 0, item.y + item.h);
      // Eased steps, because a straight fade shows a visible edge.
      item.stops.slice(1).forEach(([to, high], n) => {
        const [from, low] = item.stops[n];
        for (let i = 0; i <= 8; i += 1) { const t = i / 8; g.addColorStop(from + (to - from) * t, clear(item.colour, low + (high - low) * t * t * (3 - 2 * t))); }
      });
      ctx.fillStyle = g;
      ctx.fillRect(item.x, item.y, item.w, item.h);
    }
    if (item.type === 'text') write(ctx, item);
  }
  return canvas;
}

export async function saveGraphic(scene, photo, name) {
  const canvas = paint(document.createElement('canvas'), scene, photo && { ...photo, image: photo.full() });
  const type = photo ? 'image/jpeg' : 'image/png';
  const blob = await new Promise((done) => { canvas.toBlob(done, type, 0.95); });
  canvas.width = 1; // gives the memory back at once
  if (!blob) throw new Error('This device could not save the picture. Close other apps and try again.');
  return new File([blob], `${name}.${photo ? 'jpg' : 'png'}`, { type });
}

// The finished graphic someone wants checked, at the width the review works with.
export async function readGraphic(file, width) {
  const { image, close } = await openPhoto(file);
  try {
    const full = { width: image.naturalWidth, height: image.naturalHeight };
    if (Math.min(full.width, full.height) < 80) throw new Error('That picture is too small to check.');
    if (Math.max(full.width, full.height) / Math.min(full.width, full.height) > 4) throw new Error('That picture is too long and thin to check. Crop it to one page first.');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round((width * full.height) / full.width);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff'; // see-through pictures are shown on white
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { canvas, pixels: ctx.getImageData(0, 0, canvas.width, canvas.height), full };
  } finally { close(); }
}

// Numbers the problem lines on the picture, so each note can point at its place.
export function markLines(canvas, groups) {
  const ctx = canvas.getContext('2d');
  ctx.lineWidth = 6;
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const { number, lines } of groups) for (const l of lines) {
    const [x, y, w, h] = [Math.max(6, l.x0 - 12), Math.max(6, l.y0 - 12), l.x1 - l.x0 + 24, l.y1 - l.y0 + 24];
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = '#c2185b'; ctx.lineWidth = 6; ctx.strokeRect(x, y, w, h);
    const [cx, cy] = [Math.max(28, x), Math.max(28, y)];
    ctx.fillStyle = '#c2185b'; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillText(String(number), cx, cy + 2);
  }
}
