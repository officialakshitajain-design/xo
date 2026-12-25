// Measures single pictures of a video, and what changes between them. It works from pixels only.
import { reviewGraphic } from './design-review.js';

export const GLANCE = 320; // longest side of the small pictures
export const WORDS_WIDTH = 540; // width at which words are looked for

const at = (counts, share, all) => { let n = 0; for (let v = 0; v < 256; v += 1) { n += counts[v]; if (n >= all * share) return v; } return 255; };

export function glance({ data, width: w, height: h }) {
  const light = new Uint8Array(w * h);
  const counts = new Uint32Array(256);
  for (let i = 0; i < light.length; i += 1) { light[i] = (data[i * 4] * 54 + data[i * 4 + 1] * 183 + data[i * 4 + 2] * 19) >> 8; counts[light[i]] += 1; }
  const [low, middle, high] = [0.02, 0.5, 0.98].map((p) => at(counts, p, light.length));
  return { light, w, h, low, middle, high, blank: high - low < 10, ...lanes(light, w, h) };
}

// For every row and column: how much detail it has, and how much of it is one straight edge.
function lanes(light, w, h) {
  const rows = { detail: new Float32Array(h), edge: new Float32Array(h) };
  const columns = { detail: new Float32Array(w), edge: new Float32Array(w) };
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
    const i = y * w + x;
    const across = Math.abs(light[i + 1] - light[i - 1]); const down = Math.abs(light[i + w] - light[i - w]);
    if (across > 10) { rows.detail[y] += 1 / w; columns.edge[x] += 1 / h; }
    if (down > 10) { columns.detail[x] += 1 / h; rows.edge[y] += 1 / w; }
  }
  return { rows, columns };
}

// The share of the picture that is clearly different from another one.
export function changed(a, b) {
  let n = 0;
  for (let i = 0; i < a.light.length; i += 1) if (Math.abs(a.light[i] - b.light[i]) > 8) n += 1;
  return n / a.light.length;
}

// Empty bars, black or blurred: little detail outside, and a straight edge that stays in the same place.
export function emptyBars(looks) {
  const seen = looks.filter((l) => !l.blank);
  if (seen.length < 3) return null;
  for (const [name, size] of [['rows', seen[0].h], ['columns', seen[0].w]]) {
    const steady = (i) => { const v = seen.map((l) => l[name].edge[i]).sort((a, b) => a - b); return v[Math.floor(v.length * 0.3)]; };
    const best = (from, to) => { let top = { value: 0, i: 0 }; for (let i = Math.max(1, Math.round(from * size)); i < to * size; i += 1) { const value = steady(i); if (value > top.value) top = { value, i }; } return top; };
    const a = best(0.03, 0.46); const b = best(0.54, 0.97);
    if (a.value < 0.45 || b.value < 0.45) continue;
    const detail = (from, to) => { let s = 0; for (const l of seen) for (let i = from; i < to; i += 1) s += l[name].detail[i]; return s / (seen.length * Math.max(1, to - from)); };
    const inside = detail(a.i + 3, b.i - 2);
    const outside = Math.max(detail(1, a.i - 2), detail(b.i + 3, size - 1));
    const [first, last] = [a.i / size, 1 - b.i / size];
    if (inside > 0.04 && outside < inside * 0.35 && Math.abs(first - last) < 0.12) return { across: name === 'rows', used: (b.i - a.i) / size };
  }
  return null;
}

// Lines of words in a picture. Strict, because leaves and windows can look like letters.
export function findWords(pixels) {
  const { width: w, height: h } = pixels;
  return reviewGraphic(pixels, { width: w, height: h }).lines
    .filter((l) => (l.count >= 4 || (l.count === 3 && l.contrast > 6)) && l.contrast >= 2.4 && l.x1 - l.x0 > w * 0.08)
    .map((l) => ({ left: l.x0 / w, right: l.x1 / w, top: l.y0 / h, bottom: l.y1 / h, tall: l.tall / h, contrast: l.contrast }));
}
