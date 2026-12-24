// The layouts. Each one is a finished composition with fixed rules for margins, sizes and space.
// A layout returns null when the words or the photo do not suit it, instead of squeezing them in.
import { brightness, contrast, mix, ratio } from './design-styles.js';
import { arch, flower, seedOf, tiles } from './design-shapes.js';
import { readFigure } from './design-words.js';
import { toLinear } from './look.js';
import { cropFor, groundUnder } from './picture.js';

export const FORMATS = {
  post: { name: 'Post (4:5)', width: 1080, height: 1350, top: 84, bottom: 84 },
  square: { name: 'Square', width: 1080, height: 1080, top: 78, bottom: 78 },
  // Instagram puts its own buttons over the top and bottom of a story, so words stay out of there.
  story: { name: 'Story (9:16)', width: 1080, height: 1920, top: 260, bottom: 340 },
};
const SIDE = 84;
export const SMALLEST = 30; // about 11 points on a phone

function board({ type, palette: p, format, content }) {
  const f = FORMATS[format];
  const items = [];
  const page = {
    p, type, content, items, W: f.width, H: f.height,
    left: SIDE, right: f.width - SIDE, wide: f.width - SIDE * 2, top: f.top, bottom: f.height - f.bottom, tall: f.height - f.top - f.bottom,
    add: (...more) => { items.push(...more); return page; },
    // Sets a block with the top of its ink at `top`. Returns where the ink ends.
    words(block, { x = SIDE, top, align = 'left', width = f.width - SIDE * 2, fill = p.ink, on = p.bg, role }) {
      block.lines.forEach((text, i) => {
        const w = type.wide(text, block.font) * block.size;
        const m = type.ink(text, block.font);
        const left = align === 'centre' ? x + (width - w) / 2 : align === 'right' ? x + width - w : x;
        items.push({ type: 'text', role, text, font: block.font, size: block.size, track: type.track(text, block.font) * block.size, x: left - m.left * block.size, y: top + block.up + i * block.step, w, up: m.up * block.size, down: m.down * block.size, fill, on });
      });
      return top + block.height;
    },
    scene: (name, extra = {}) => ({ name, width: f.width, height: f.height, bg: p.bg, items, ...extra }),
  };
  return page;
}

// The small words: details, what to do, and the name. Built from the bottom edge upwards.
// Returns the top of the block, or `bottom` when there is nothing to show.
function foot(page, { x = page.left, width = page.wide, bottom = page.bottom, align = 'left', fill = page.p.ink, accent = page.p.accent, on = page.p.bg, quiet = fill } = {}) {
  const { type, content: c } = page;
  const set = (text, font, max) => type.fit(text, { font, width, height: 200, max, min: SMALLEST, lines: 2, gap: 0.34, few: true });
  const strongAccent = contrast(accent, on) >= 4.5 ? accent : fill;
  const rows = [
    ...c.details.map((d) => ({ role: 'detail', b: set(d, 'strong', 38), fill, space: 20 })),
    c.action && { role: 'action', b: set(c.action, 'strong', 42), fill: strongAccent, space: 40 },
  ].filter(Boolean);
  if (rows.some((r) => !r.b)) return null;
  const name = c.brand && set(c.brand, 'text', 34);
  if (c.brand && !name) return null;
  let y = bottom;
  if (name) {
    const last = rows.at(-1);
    const beside = align === 'left' && last && last.b.lines.length === 1 && last.b.width + name.width + 60 < width;
    if (beside) page.words(name, { x, width, align: 'right', top: bottom - last.b.down - name.up, fill: quiet, on, role: 'brand' });
    else { page.words(name, { x, width, align, top: bottom - name.height, fill: quiet, on, role: 'brand' }); y -= name.height + (rows.length ? 38 : 0); }
  }
  for (const [i, row] of [...rows].reverse().entries()) {
    y -= row.b.height;
    page.words(row.b, { x, width, align, top: y, fill: row.fill, on, role: row.role });
    if (i < rows.length - 1) y -= row.space;
  }
  return y;
}
const lone = (text, one, more) => (/\s/.test(text) ? more : one); // a single word may be larger
// Space under the main words grows with their size.
const under = (head) => Math.min(76, Math.max(38, head.size * 0.42));
const support = (page, { width = page.wide, max = 44, lines = 4, height = 400 } = {}) => (page.content.support ? page.type.fit(page.content.support, { font: 'text', width, height, max, min: 34, lines, gap: 0.32, few: true }) : null);
const wants = (page, block) => Boolean(page.content.support) && !block; // the line is there but did not fit
const photoItem = (photo, box, crop, more = {}) => ({ type: 'photo', ...box, crop: { x: crop.x, y: crop.y, w: crop.w, h: crop.h }, stretch: crop.stretch, ...more });

// ---------- calm: a light serif, much empty space ----------

function calm(page, { photo }) {
  const { type, content: c, H, W, p } = page;
  if (photo) {
    const h = Math.round(H * (H > 1500 ? 0.54 : 0.53));
    const crop = cropFor(photo, W, h, { up: 0.54 });
    if (crop.stretch > 1.7) return null;
    page.add(photoItem(photo, { x: 0, y: 0, w: W, h }, crop));
    const bottom = foot(page);
    if (bottom === null) return null;
    const line = support(page, { width: page.wide * 0.86, lines: 2, max: 38 });
    if (wants(page, line)) return null;
    const top = h + 64;
    const room = bottom - 56 - top - (line ? line.height + 56 : 0);
    const head = type.fit(c.headline, { font: 'serif', width: page.wide, height: room, max: 128, min: 62, lines: 3, gap: 0.09 });
    if (!head) return null;
    const end = page.words(head, { top, role: 'headline' });
    if (line) page.words(line, { top: end + under(head), role: 'support' });
    return page.scene('Calm');
  }
  const bottom = foot(page);
  if (bottom === null) return null;
  const line = support(page, { width: page.wide * 0.78 });
  if (wants(page, line)) return null;
  const room = bottom - page.top - (line ? line.height + 76 : 0) - page.tall * 0.14;
  const head = type.fit(c.headline, { font: 'serif', width: page.wide, height: room, max: 300, min: 84, lines: 6, gap: 0.08 });
  if (!head) return null;
  const end = page.words(head, { top: page.top, role: 'headline' });
  if (line) page.words(line, { top: end + under(head), role: 'support' });
  return page.scene('Calm');
}

// ---------- loud: heavy narrow capitals that fill the width ----------

function loud(page, { photo }) {
  const { type, content: c, W } = page;
  const bottom = foot(page);
  if (bottom === null) return null;
  const line = support(page, { lines: 3 });
  if (wants(page, line)) return null;
  const room = bottom - page.top - (line ? line.height + 60 : 0) - (bottom < page.bottom ? 60 : 0);
  const share = photo ? 0.5 : 1;
  const head = type.fill(c.headline, { font: 'poster', width: page.wide, height: room * share, max: 620, min: photo ? 96 : 112, most: photo ? 3 : 5 });
  if (!head) return null;
  let y = page.top;
  for (const row of head.rows) {
    const block = { lines: [row.text], font: 'poster', size: row.size, step: 0, up: row.m.up * row.size, down: row.m.down * row.size, height: (row.m.up + row.hang) * row.size };
    y = page.words(block, { top: y, role: 'headline' }) + head.space;
  }
  y -= head.space;
  if (line) y = page.words(line, { top: y + 60, role: 'support' });
  if (photo) {
    const top = y + 48; const h = bottom - 56 - top;
    if (h < W * 0.32) return null;
    const crop = cropFor(photo, W, h);
    if (crop.stretch > 1.7) return null;
    page.add(photoItem(photo, { x: 0, y: top, w: W, h }, crop));
  }
  return page.scene('Loud');
}

// ---------- number: one figure takes the page ----------

function number(page, { photo }) {
  const figure = readFigure(page.content);
  if (!figure || photo) return null;
  const { type, p } = page;
  page.content = figure.rest;
  const c = page.content;
  const bottom = foot(page);
  if (bottom === null) return null;
  const strong = contrast(p.accent, p.bg) >= 3 ? p.accent : p.ink;
  const words = (t, role, max = 104) => (t ? { role, b: type.fit(t, { font: 'wide', width: page.wide, height: page.tall * 0.3, max, min: 48, lines: 4, gap: 0.12 }) } : null);
  const above = [words(figure.lead ?? c.headline, 'headline'), words(figure.before, 'label', 68)].filter(Boolean);
  const below = [words(figure.next, 'headline'), words(figure.after, 'label', 68)].filter(Boolean);
  const line = support(page, { lines: 3 });
  if (wants(page, line) || [...above, ...below].some((w) => !w.b)) return null;
  const space = 52;
  const taken = [...above, ...below].reduce((sum, w) => sum + w.b.height + space, 0) + (line ? line.height + space : 0);
  const big = type.fit(figure.big, { font: 'poster', width: page.wide, height: bottom - 64 - page.top - taken, max: 900, min: 230, lines: 1 });
  if (!big) return null;
  let y = page.top;
  for (const w of above) y = page.words(w.b, { top: y, role: w.role }) + space;
  y = page.words(big, { top: y, fill: strong, role: 'figure' }) + space;
  for (const w of below) y = page.words(w.b, { top: y, role: w.role }) + space;
  if (line) page.words(line, { top: y, role: 'support' });
  return page.scene('Big number');
}

// ---------- festive: a centred page with a rangoli flower or a palace window ----------

function festive(page, { photo }) {
  const { type, content: c, W, H, p } = page;
  const bottom = foot(page, { align: 'centre' });
  if (bottom === null) return null;
  const line = support(page, { width: page.wide * 0.84, lines: 3, max: 40 });
  if (wants(page, line)) return null;
  const story = H > 1500;
  let top;
  if (photo) {
    const h = Math.round(H * (story ? 0.4 : 0.47)); const w = Math.round(h * (story ? 0.8 : 0.84));
    const box = { x: (W - w) / 2, y: story ? 200 : page.top * 0.8, w, h };
    const crop = cropFor(photo, w, h, { up: 0.58 });
    if (crop.stretch > 1.9) return null;
    const rim = 16;
    page.add({ type: 'path', d: arch(box.x - rim * 1.6, box.y - rim * 2.1, w + rim * 3.2, h + rim * 3.1), fill: p.tint });
    page.add({ type: 'path', d: arch(box.x - rim, box.y - rim * 1.3, w + rim * 2, h + rim * 2.3), fill: p.accent });
    page.add(photoItem(photo, box, crop, { d: arch(box.x, box.y, w, h) }));
    top = box.y + h + 84;
  } else {
    const R = W * (H < 1200 ? 0.36 : 0.445);
    const cy = story ? 90 : H < 1200 ? -20 : 0;
    page.add(...flower(W / 2, cy, R, p).map((s) => ({ type: 'path', ...s })));
    top = cy + R + 74;
  }
  const room = bottom - 92 - top - (line ? line.height + 60 : 0);
  const head = type.fit(c.headline, { font: 'festive', width: page.wide, height: room, max: photo ? 118 : lone(c.headline, 230, 164), min: photo ? 60 : 72, lines: 4, gap: 0.12 });
  if (!head) return null;
  const used = head.height + (line ? line.height + 60 : 0);
  const y = top + Math.max(0, (bottom - 80 - top - used) * 0.42);
  const end = page.words(head, { top: y, align: 'centre', role: 'headline' });
  if (line) page.words(line, { x: (W - page.wide * 0.84) / 2, width: page.wide * 0.84, top: end + under(head), align: 'centre', role: 'support' });
  return page.scene('Festive');
}

// ---------- blocks: a picture or a pattern that runs off the corner ----------

function blocks(page, { photo }) {
  const { type, content: c, W, H, p } = page;
  const story = H > 1500;
  const bottom = foot(page);
  if (bottom === null) return null;
  const line = support(page, { width: page.wide * 0.86, lines: 3, max: 40 });
  if (wants(page, line)) return null;
  const x = Math.round(W * (photo ? 0.3 : 0.335));
  const least = H * (photo ? 0.36 : 0.24); const most = H * (photo ? 0.52 : 0.4);
  const room = bottom - 92 - (line ? line.height + 60 : 0) - 64;
  const head = type.fit(c.headline, { font: 'wide', width: page.wide, height: room - least - (story ? 120 : 0), max: photo ? 124 : lone(c.headline, 200, 138), min: 60, lines: 5, gap: 0.12 });
  if (!head) return null;
  const h = Math.min(most, room - head.height);
  const box = { x, y: 0, w: W - x, h: Math.round(h) };
  if (photo) {
    const crop = cropFor(photo, box.w, box.h);
    if (crop.stretch > 1.7) return null;
    page.add(photoItem(photo, box, crop));
  } else {
    page.add(...tiles(box.x, box.y, box.w, box.h, 4, [p.accent, p.ink, p.tint, mix(p.accent, p.bg, 0.45)], seedOf(c.headline)).map((s) => ({ type: 'path', ...s })));
  }
  const top = Math.round(h) + 64;
  const end = page.words(head, { top, role: 'headline' });
  if (line) page.words(line, { top: end + under(head), role: 'support' });
  return page.scene('Blocks');
}

// ---------- cover: the photo fills the page ----------

// How strong the shade must be so that words of this colour can be read on the hardest part of the ground.
export function shadeFor(ground, shadeColour, textBright, wanted) {
  const s = [1, 3, 5].map((i) => parseInt(shadeColour.slice(i, i + 2), 16) / 255);
  const worst = textBright > 0.4 ? ground.high : ground.low;
  for (let a = 0; a <= 0.96; a += 0.04) {
    const [r, g, b] = s.map((v) => toLinear(v * a + worst * (1 - a)));
    if (ratio(0.2126 * r + 0.7152 * g + 0.0722 * b, textBright) >= wanted) return a;
  }
  return null;
}

function cover(page, { photo }) {
  if (!photo) return null;
  const { type, content: c, W, H, p } = page;
  const crop = cropFor(photo, W, H, { up: 0.36 });
  if (crop.stretch > 1.45) return null; // a small photo would look soft across the whole page
  const paper = brightness(p.bg) > 0.4 ? p.bg : p.ink;
  const deep = brightness(p.bg) > 0.4 ? p.ink : p.bg;
  const small = foot(page, { fill: paper, accent: paper, on: deep });
  if (small === null) return null;
  const line = support(page, { width: page.wide * 0.9, lines: 2, max: 40 });
  if (wants(page, line)) return null;
  const bottom = small - (small < page.bottom ? 54 : 0) - (line ? line.height + 56 : 0);
  const head = type.fit(c.headline, { font: 'wide', width: page.wide, height: page.tall * 0.28, max: 112, min: 58, lines: 4, gap: 0.1 });
  if (!head) return null;
  const top = bottom - head.height;
  const part = (from, to) => ({ x: crop.x / photo.width, w: crop.w / photo.width, y: (crop.y + crop.h * (from / H)) / photo.height, h: (crop.h * (to - from)) / H / photo.height });
  // Large words need less shade than small ones, so the photo stays visible behind the headline.
  const first = shadeFor(groundUnder(photo.pixels, part(top - 10, bottom)), deep, brightness(paper), 3.6);
  const strength = shadeFor(groundUnder(photo.pixels, part(bottom, H)), deep, brightness(paper), 5);
  if (first === null || strength === null) return null;
  const from = Math.max(0, top - Math.min(top, H * 0.3));
  const at = (y) => (y - from) / (H - from);
  page.items.unshift(photoItem(photo, { x: 0, y: 0, w: W, h: H }, crop), { type: 'shade', x: 0, y: from, w: W, h: H - from, colour: deep, stops: [[0, 0], [at(top - 24), first], [at(Math.min(H - 1, bottom + 20)), Math.max(first, strength)], [1, Math.max(first, strength)]] });
  const end = page.words(head, { top, fill: paper, on: deep, role: 'headline' });
  if (line) page.words(line, { top: end + under(head), fill: paper, on: deep, role: 'support' });
  return page.scene('Full photo', { bg: deep });
}

// ---------- gallery: a small photo on a wide mat, kind to weak photos ----------

function gallery(page, { photo }) {
  if (!photo) return null;
  const { type, content: c, W, H } = page;
  const bottom = foot(page, { align: 'centre' });
  if (bottom === null) return null;
  const line = support(page, { width: page.wide * 0.8, lines: 2, max: 38 });
  if (wants(page, line)) return null;
  const head = type.fit(c.headline, { font: 'serif', width: page.wide * 0.94, height: H * 0.24, max: 104, min: 58, lines: 3, gap: 0.09 });
  if (!head) return null;
  const top = H > 1500 ? 260 : Math.round(H * 0.1);
  const h = Math.min(H * 0.46, bottom - 64 - top - head.height - 68 - (line ? line.height + 46 : 0));
  const w = Math.min(W * 0.62, h * (photo.width >= photo.height ? 1.25 : 0.8));
  if (h < H * 0.27) return null;
  const box = { x: (W - w) / 2, y: top, w, h };
  const crop = cropFor(photo, w, h);
  if (crop.stretch > 1.9) return null;
  page.add(photoItem(photo, box, crop));
  const end = page.words(head, { top: top + h + 68, align: 'centre', role: 'headline' });
  if (line) page.words(line, { x: (W - page.wide * 0.8) / 2, width: page.wide * 0.8, top: end + under(head), align: 'centre', role: 'support' });
  return page.scene('Gallery');
}

// ---------- list: numbered points ----------

function list(page) {
  const { type, content: c, p } = page;
  if (c.points.length < 2) return null;
  const bottom = foot(page);
  if (bottom === null) return null;
  const head = type.fit(c.headline, { font: 'wide', width: page.wide, height: page.tall * 0.27, max: 108, min: 56, lines: 3, gap: 0.12 });
  if (!head) return null;
  let y = page.words(head, { top: page.top, role: 'headline' });
  const line = support(page, { lines: 2, max: 38 });
  if (wants(page, line)) return null;
  if (line) y = page.words(line, { top: y + 30, role: 'support' });
  const room = bottom - (bottom < page.bottom ? 64 : 0) - y - 60;
  const indent = 118;
  // All points share one size, the largest at which every one of them fits.
  for (let size = 54; size >= 34; size -= 2) {
    const set = c.points.map((t) => type.fit(t, { font: 'text', width: page.wide - indent, height: 400, max: size, min: size, lines: 3, gap: 0.26, few: true }));
    if (set.some((s) => !s)) continue;
    const used = set.reduce((s, b) => s + b.height, 0);
    const space = Math.min(96, (room - used) / set.length);
    if (space < 40) continue;
    const strong = contrast(p.accent, p.bg) >= 3 ? p.accent : p.ink;
    y += 60;
    set.forEach((b, i) => {
      page.add({ type: 'path', d: `M${page.left} ${y}H${page.right}V${y + 3}H${page.left}Z`, fill: mix(p.ink, p.bg, 0.72) });
      const n = type.block([String(i + 1)], 'poster', size * 1.35);
      const top = y + space / 2;
      page.words(n, { top: top + b.up - n.up, fill: strong, role: 'numeral' });
      page.words(b, { x: page.left + indent, top, role: 'point' });
      y = top + b.height + space / 2;
    });
    return page.scene('Numbered list');
  }
  return null;
}

export const LAYOUTS = { calm, loud, number, festive, blocks, cover, gallery, list };

export function compose(id, { type, palette, format, content, photo = null }) {
  return LAYOUTS[id](board({ type, palette, format, content }), { photo });
}
