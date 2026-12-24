// Looks at a small copy of a photo: how good it is, where the subject is, and which colour rules it.
import { toLab } from './look.js';

const light = (d, i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;

// `width` and `height` are the size of the full photo, `pixels` the small copy.
export function studyPhoto({ pixels, width, height }) {
  const { data, width: w, height: h } = pixels;
  const grey = new Float32Array(w * h);
  for (let i = 0; i < grey.length; i += 1) grey[i] = light(data, i * 4);

  // Sharp pictures have strong changes between neighbours somewhere, even when most of them is smooth.
  const edges = [];
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    const i = y * w + x;
    edges.push(Math.abs(4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - w] - grey[i + w]));
  }
  edges.sort((a, b) => a - b);
  const sorted = Float32Array.from(grey).sort();
  const at = (list, p) => list[Math.min(list.length - 1, Math.floor(list.length * p))] ?? 0;
  const dark = at(sorted, 0.02); const bright = at(sorted, 0.98); const middle = at(sorted, 0.5);
  const sharp = at(edges, 0.98) / Math.max(0.15, bright - dark);

  // Main colour: each coloured pixel votes for its direction on the colour wheel.
  let a = 0; let b = 0; let votes = 0;
  for (let i = 0; i < data.length; i += 4 * 7) {
    const lab = toLab(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
    a += lab[1]; b += lab[2]; votes += 1;
  }
  a /= votes; b /= votes;

  return { width, height, dark, middle, bright, sharp, angle: Math.atan2(b, a), strength: Math.hypot(a, b), focus: findSubject(pixels, grey), problems: judge({ width, height, dark, middle, bright, sharp }) };
}

function judge({ width, height, dark, middle, bright, sharp }) {
  const out = [];
  if (Math.min(width, height) < 700) out.push('small');
  if (sharp < 0.17) out.push('soft');
  if (middle < 0.22) out.push('dark');
  else if (middle > 0.86 && dark > 0.45) out.push('washed');
  else if (bright - dark < 0.45) out.push('flat');
  return out;
}
export const PROBLEMS = { small: 'small', soft: 'not sharp', dark: 'dark', washed: 'washed out', flat: 'low in contrast' };

// The subject differs from the edges of the picture, has detail, and is often skin-coloured and near the middle.
function findSubject({ data, width: w, height: h }, grey) {
  const N = 20;
  const cells = Array.from({ length: N * N }, () => ({ l: 0, a: 0, b: 0, detail: 0, skin: 0, n: 0 }));
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    const c = cells[Math.floor((y / h) * N) * N + Math.floor((x / w) * N)];
    const i = (y * w + x) * 4;
    const [r, g, bl] = [data[i], data[i + 1], data[i + 2]];
    const lab = toLab(r / 255, g / 255, bl / 255);
    c.l += lab[0]; c.a += lab[1]; c.b += lab[2]; c.n += 1;
    c.detail += Math.abs(grey[y * w + x] - grey[y * w + x + 1]) + Math.abs(grey[y * w + x] - grey[(y + 1) * w + x]);
    if (r > 60 && r > g && g > bl && r - bl > 18 && r - bl < 130 && lab[1] > 0.015 && lab[1] < 0.09 && lab[2] > 0.015 && lab[2] < 0.11) c.skin += 1;
  }
  for (const c of cells) for (const k of ['l', 'a', 'b', 'detail', 'skin']) c[k] /= c.n || 1;
  const rim = cells.filter((_, i) => i % N === 0 || i % N === N - 1 || i < N);
  const mean = ['l', 'a', 'b'].map((k) => rim.reduce((s, c) => s + c[k], 0) / rim.length);
  const score = cells.map((c, i) => {
    const x = ((i % N) + 0.5) / N - 0.5; const y = (Math.floor(i / N) + 0.5) / N - 0.45;
    const centre = Math.exp(-(x * x + y * y) / 0.14);
    return (Math.hypot(c.l - mean[0], 2.5 * (c.a - mean[1]), 2.5 * (c.b - mean[2])) + 1.6 * Math.min(0.25, c.detail) + 0.22 * c.skin) * (0.3 + centre);
  });
  const limit = [...score].sort((p, q) => q - p)[Math.floor(N * N * 0.16)];
  let sum = 0; let fx = 0; let fy = 0;
  score.forEach((s, i) => { if (s >= limit) { sum += s; fx += s * ((i % N) + 0.5) / N; fy += s * (Math.floor(i / N) + 0.5) / N; } });
  return sum ? { x: fx / sum, y: fy / sum } : { x: 0.5, y: 0.45 };
}

// The largest part of the photo with the wanted shape, with the subject placed well inside it.
// It leaves more room above the subject than below, so heads are not cut off.
export function cropFor(photo, boxW, boxH, { focus = photo.focus, up = 0.55 } = {}) {
  const shape = boxW / boxH;
  const w = Math.min(photo.width, photo.height * shape);
  const h = w / shape;
  const clamp = (v, max) => Math.min(Math.max(0, v), max);
  return { x: clamp(focus.x * photo.width - w / 2, photo.width - w), y: clamp(focus.y * photo.height - h * up, photo.height - h), w, h, stretch: boxW / w };
}

// How light the pixels are where words will go: the dark and bright ends, and how busy it is.
export function groundUnder(pixels, area) {
  const { data, width, height } = pixels;
  const x0 = Math.max(0, Math.floor(area.x * width)); const x1 = Math.min(width, Math.ceil((area.x + area.w) * width));
  const y0 = Math.max(0, Math.floor(area.y * height)); const y1 = Math.min(height, Math.ceil((area.y + area.h) * height));
  const values = [];
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) values.push(light(data, (y * width + x) * 4));
  values.sort((p, q) => p - q);
  const at = (p) => values[Math.min(values.length - 1, Math.floor(values.length * p))] ?? 0.5;
  return { low: at(0.03), middle: at(0.5), high: at(0.97), busy: at(0.9) - at(0.1) };
}

// Gentle rescue for a dark, flat or washed-out photo: spreads its light over the full range and lifts the middle.
// Returns 33 steps from dark to light, or null when the photo is fine as it is.
export function rescue({ dark, middle, bright, problems }) {
  if (!problems.some((p) => ['dark', 'washed', 'flat'].includes(p))) return null;
  const low = Math.min(dark, 0.6) * 0.85;
  const high = Math.min(1, Math.max(low + 0.3, bright * 1.12));
  const now = Math.min(0.95, Math.max(0.02, (middle - low) / (high - low)));
  const bend = Math.min(1.5, Math.max(0.6, Math.log(0.4) / Math.log(now)));
  return Array.from({ length: 33 }, (_, i) => Math.min(1, Math.max(0, (i / 32 - low) / (high - low))) ** bend);
}
