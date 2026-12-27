// Draws a scene from core/scene.js on this device: the land and sky from plain shapes, and the people, animals
// and things from the drawings in vendor/art.js. `time` in seconds moves it, so one scene is a picture or a film.
import { arrange, dice } from '../core/scene.js';
import { mix } from '../core/design-styles.js';
import { ART } from '../vendor/art.js';

const SKIES = {
  day: { sky: ['#3f9bdc', '#8fd0f0', '#e3f4f7'], haze: '#d6ecf2', light: '#fff6d8', tint: null, sun: [0.76, 0.2] },
  dawn: { sky: ['#6b86cf', '#f2b3ad', '#ffe5b8'], haze: '#fbd3bd', light: '#fff0c4', tint: ['#ffb98f', 0.14], sun: [0.3, 0.5] },
  sunset: { sky: ['#3d2c6e', '#d9527a', '#ffb45e'], haze: '#f0836c', light: '#ffe08a', tint: ['#c2415a', 0.24], sun: [0.68, 0.52] },
  night: { sky: ['#070d26', '#17275a', '#3a4d8a'], haze: '#2f4179', light: '#f5efd2', tint: ['#101c56', 0.5], sun: [0.74, 0.2] },
};
const LAND = {
  meadow: ['#8cc66a', '#5ba84f', '#3d8a45'], village: ['#b9cc62', '#86b04c', '#5b8f3f'], mountains: ['#7fb56b', '#4f9455', '#35714a'], forest: ['#6fa85e', '#3f7f4b', '#28603d'],
  desert: ['#f0c98a', '#e0a65c', '#c98544'], snow: ['#eaf3fa', '#d9e8f4', '#f7fbfe'], beach: ['#f3dcae', '#eccb8f', '#e2b975'], city: ['#8d95a3', '#5e6675', '#444b59'], lake: ['#7cb868', '#4d9452', '#33713f'], sea: ['#7cb868', '#4d9452', '#33713f'],
};
const STUDIO = [['#ffd9c2', '#ff9d7a', '#d9553b'], ['#cfe9e2', '#7cc6b4', '#23796b'], ['#ffe39a', '#ffc143', '#c97f0a'], ['#dcd6f7', '#a99be8', '#5b48b8'], ['#ffd3dd', '#ff8fab', '#c2375e'], ['#cde5f7', '#85bce8', '#2a6ba8']];

const canvasOf = (w, h) => new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));

// ---------- the drawings ----------

const TARGET = { white: [0, 0, 0.93], black: [0, 0, 0.17], grey: [0, 0, 0.55] };
// Gives a drawing another main colour: every strong colour near its commonest one is turned the same way.
function repaint(svg, colour) {
  const hsl = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min; const l = (max + min) / 2; const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
  const hex = ([h, s, l]) => { const f = (n) => { const k = (n + h / 30) % 12; return Math.round((l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
  const all = [...svg.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0]).filter((c) => { const [, s, l] = hsl(c); return s > 0.3 && l > 0.15 && l < 0.92; });
  if (!all.length) return svg;
  const [main] = hsl(all[0]);
  return svg.replace(/#[0-9a-f]{6}\b/gi, (c) => {
    const [h, s, l] = hsl(c);
    if (s <= 0.3 || Math.abs(((h - main + 540) % 360) - 180) > 40) return c;
    if (typeof colour === 'number') return hex([(colour + (h - main) * 0.4 + 360) % 360, s, l]);
    const [, , to] = TARGET[colour];
    return hex([0, 0, Math.min(0.97, Math.max(0.08, to + (l - 0.5) * 0.35))]);
  });
}
const pictures = new Map();
export async function drawing(art, size, colour) {
  const key = `${art} ${Math.round(size)} ${colour ?? ''}`;
  if (pictures.has(key)) return pictures.get(key);
  const body = colour === undefined ? ART[art] : repaint(ART[art], colour);
  const px = Math.max(8, Math.round(size));
  const url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 32 32">${body}</svg>`], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = canvasOf(px, px);
    canvas.getContext('2d').drawImage(image, 0, 0, px, px);
    if (pictures.size > 120) pictures.clear();
    pictures.set(key, canvas);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}
// The part of a drawing that has paint, so feet stand on the ground and not on empty space.
function edges(canvas) {
  const { width: w, height: h } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, w, h);
  const box = { x0: w, y0: h, x1: 0, y1: 0 };
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (data[(y * w + x) * 4 + 3] > 40) { box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y); }
  return box;
}

// ---------- the land and sky ----------

const glow = (ctx, x, y, r, colour, strong) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, colour + Math.round(strong * 255).toString(16).padStart(2, '0')); g.addColorStop(1, `${colour}00`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
const fall = (ctx, y0, y1, colours) => { const g = ctx.createLinearGradient(0, y0, 0, y1); colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c)); return g; };

// A line of hills: a few slow waves added together. `sharp` gives peaks.
function ridge(W, roll, base, high, waves, sharp = false) {
  const parts = Array.from({ length: 4 }, (_, i) => [waves * (i + 1) * (0.8 + roll() * 0.4), roll() * 6.28, 1 / (i + 1.3)]);
  return (x) => { let v = 0; for (const [f, p, a] of parts) { const s = Math.sin((x / W) * f * 6.28 + p); v += (sharp ? 1 - 2 * Math.abs(s) : s) * a; } return base - v * high; };
}
function hill(ctx, W, H, line, fill) { ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 6) ctx.lineTo(x, line(x)); ctx.lineTo(W, line(W)); ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }

function peaks(ctx, W, H, roll, base, high, count, colour, haze, snow) {
  const tops = Array.from({ length: count }, (_, i) => ({ x: ((i + 0.2 + roll() * 0.6) / count) * W, h: high * (0.6 + roll() * 0.4), w: (W / count) * (0.95 + roll() * 0.35) })).sort((a, b) => a.h - b.h);
  for (const { x, h, w } of tops) {
    const jag = Array.from({ length: 5 }, () => (roll() - 0.5) * w * 0.1);
    const side = (dir) => [[x, base - h], [x + dir * w * 0.22 + jag[0], base - h * 0.68], [x + dir * w * 0.4 + jag[1] * 0.6, base - h * 0.45], [x + dir * w * 0.72 + jag[2] * 0.5, base - h * 0.18], [x + dir * w, base + 2]];
    const middle = [[x, base - h], [x + jag[3], base - h * 0.7], [x - w * 0.08 + jag[4], base - h * 0.4], [x + w * 0.06, base + 2]];
    const fillWith = (points, fill) => { ctx.beginPath(); points.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    const wall = fall(ctx, base - h, base, [colour, mix(colour, haze, 0.55)]);
    fillWith([...side(-1), ...[...middle].reverse()], wall);
    ctx.globalAlpha = 1;
    fillWith([...side(1), ...[...middle].reverse()], fall(ctx, base - h, base, [mix(colour, '#0b1230', 0.28), mix(colour, haze, 0.45)]));
    if (snow) {
      const s = 0.3;
      const L = [x - w * 0.22 * (s / 0.32) + jag[0] * 0.5, base - h * (1 - s)];
      const R = [x + w * 0.2 * (s / 0.32) + jag[0] * 0.5, base - h * (1 - s)];
      fillWith([[x, base - h], [L[0], L[1]], [x - w * 0.1, base - h * 0.76], [x - w * 0.05, base - h * 0.66], [x + jag[3] * 0.5, base - h * 0.76]], mix('#ffffff', haze, 0.12));
      fillWith([[x, base - h], [x + jag[3] * 0.5, base - h * 0.76], [x + w * 0.06, base - h * 0.67], [x + w * 0.1, base - h * 0.77], [R[0], R[1]]], mix('#c9d9ee', haze, 0.25));
    }
  }
}
function pine(ctx, x, y, h, colour) { ctx.fillStyle = colour; ctx.fillRect(x - h * 0.025, y - h * 0.15, h * 0.05, h * 0.17); for (let k = 0; k < 3; k += 1) { const w = h * (0.2 + k * 0.055); const top = y - h + k * h * 0.24; ctx.beginPath(); ctx.moveTo(x, top); ctx.quadraticCurveTo(x + w * 0.35, top + h * 0.27, x + w, top + h * 0.4); ctx.quadraticCurveTo(x, top + h * 0.33, x - w, top + h * 0.4); ctx.quadraticCurveTo(x - w * 0.35, top + h * 0.27, x, top); ctx.fill(); } }
function roundTree(ctx, x, y, h, colour, light) { ctx.fillStyle = mix(colour, '#3a2413', 0.6); ctx.beginPath(); ctx.moveTo(x - h * 0.035, y); ctx.lineTo(x - h * 0.02, y - h * 0.5); ctx.lineTo(x + h * 0.02, y - h * 0.5); ctx.lineTo(x + h * 0.035, y); ctx.fill(); for (const [dx, dy, r, c] of [[-0.14, -0.55, 0.16, colour], [0.14, -0.57, 0.17, colour], [0, -0.74, 0.21, colour], [-0.05, -0.78, 0.13, light], [-0.15, -0.6, 0.09, light]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx * h, y + dy * h, r * h, 0, 7); ctx.fill(); } }
function bush(ctx, x, y, w, colours, roll) { for (const [k, c] of colours.entries()) for (let i = 0; i < 7; i += 1) { const u = (i / 6 - 0.5) * (1 - k * 0.12); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + u * w, y - (0.25 - u * u) * w * 0.55 + k * w * 0.05, w * (0.13 + roll() * 0.035), 0, 7); ctx.fill(); } ctx.fillStyle = colours.at(-1); ctx.fillRect(x - w * 0.5, y - w * 0.02, w, w * 0.1); }

function tower(ctx, x, y, w, h, colour, roll, lit) {
  ctx.fillStyle = colour; ctx.fillRect(x, y - h, w, h);
  ctx.fillStyle = mix(colour, '#0b1230', 0.18); ctx.fillRect(x + w * 0.72, y - h, w * 0.28, h);
  if (roll() < 0.35) { ctx.fillStyle = colour; ctx.fillRect(x + w * 0.3, y - h - w * 0.18, w * 0.35, w * 0.2); ctx.fillRect(x + w * 0.46, y - h - w * 0.55, w * 0.03, w * 0.4); }
  const cols = Math.max(2, Math.round(w / (h > w * 3 ? w / 3 : w / 4)));
  const step = w / (cols + 0.6);
  for (let j = step * 0.6; j < h - step; j += step * 1.15) for (let i = 0; i < cols; i += 1) { const on = roll(); ctx.fillStyle = lit ? (on < 0.45 ? '#ffd778' : mix(colour, '#0b1230', 0.35)) : mix(colour, '#ffffff', on < 0.5 ? 0.35 : 0.18); ctx.fillRect(x + step * (i + 0.45), y - h + j, step * 0.55, step * 0.62); }
}

// Everything that does not move, on two sheets: far and near.
function land(scene, W, H, roll) {
  const { place, time, behind } = scene;
  const look = SKIES[time];
  const far = canvasOf(W, H);
  const c = far.getContext('2d');
  const shade = (colour, depth) => { const hazed = mix(colour, look.haze, depth); return look.tint ? mix(hazed, look.tint[0], look.tint[1] * (1 - depth * 0.6)) : hazed; };
  const horizon = { sea: 0.56, lake: 0.55, beach: 0.52, desert: 0.6, city: 0.7, mountains: 0.68, village: 0.62, forest: 0.62, snow: 0.64, meadow: 0.62 }[place] * H;
  const [near2, near1, near0] = LAND[place] ?? LAND.meadow;
  c.fillStyle = fall(c, 0, horizon * 1.05, look.sky); c.fillRect(0, 0, W, H);
  const [sx, sy] = [look.sun[0] * W, Math.min(look.sun[1] * H, horizon - H * 0.04)];
  const r = Math.min(W, H) * (time === 'night' ? 0.065 : time === 'day' ? 0.06 : 0.085);
  if (!(scene.weather === 'rain')) {
    glow(c, sx, sy, r * 7, look.light, time === 'day' ? 0.45 : 0.5); glow(c, sx, sy, r * 2.6, look.light, 0.55);
    c.fillStyle = look.light; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill();
    if (time === 'night') { c.fillStyle = 'rgba(190,180,150,.35)'; for (const [a, b, q] of [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.16], [0.35, -0.35, 0.1], [-0.2, 0.42, 0.12]]) { c.beginPath(); c.arc(sx + a * r, sy + b * r, q * r, 0, 7); c.fill(); } }
  } else { c.fillStyle = 'rgba(70,84,104,.55)'; c.fillRect(0, 0, W, H); }

  const water = ['sea', 'lake', 'beach'].includes(place);
  if (place === 'mountains' || behind === 'mountains' || place === 'lake' || place === 'snow') {
    const main = place === 'mountains';
    peaks(c, W, H, roll, horizon + 4, H * (main ? 0.32 : 0.2), 4, shade('#7f8fb8', 0.55), look.haze, false);
    peaks(c, W, H, roll, horizon + 6, H * (main ? 0.42 : 0.25), 3, shade('#5a6b96', 0.22), look.haze, true);
  } else if (behind === 'city' || place === 'city') {
    for (let x = -W * 0.02; x < W;) { const w = W * (0.05 + roll() * 0.06); tower(c, x, horizon + 4, w, H * (0.12 + roll() * 0.22), shade('#8d9bb8', 0.55), roll, time !== 'day'); x += w * 1.02; }
    if (place === 'city') for (let x = -W * 0.04; x < W;) { const w = W * (0.09 + roll() * 0.08); const tone = ['#c98f6b', '#6f8fae', '#b8a88a', '#8a6f9c', '#5f8f86'][Math.floor(roll() * 5)]; tower(c, x, horizon + 6, w, H * (0.1 + roll() * 0.24), shade(tone, 0.12), roll, time !== 'day'); x += w * 1.04; }
  } else if (!water && place !== 'desert') {
    hill(c, W, H, ridge(W, roll, horizon - H * 0.07, H * 0.03, 0.8), shade('#7fa7a0', 0.6));
    hill(c, W, H, ridge(W, roll, horizon - H * 0.02, H * 0.025, 1.1), shade('#6b9c80', 0.4));
  }
  c.fillStyle = fall(c, horizon - H * 0.12, horizon + H * 0.03, [`${look.haze}00`, `${look.haze}aa`]); c.fillRect(0, horizon - H * 0.12, W, H * 0.16);

  const near = canvasOf(W, H);
  const n = near.getContext('2d');
  let front = null; // the line plants grow from
  if (place === 'desert') {
    [[0.0, 0.05, near2, 0.42], [0.09, 0.06, near1, 0.18], [0.24, 0.05, near0, 0]].forEach(([down, high, colour, depth]) => {
      const line = ridge(W, roll, horizon + H * down, H * high, 0.7);
      hill(n, W, H, line, fall(n, horizon + H * down - H * high, horizon + H * (down + 0.3), [shade(mix(colour, '#fff2cf', 0.35), depth), shade(colour, depth)]));
      n.save(); n.beginPath(); n.moveTo(0, H); for (let x = 0; x <= W; x += 6) n.lineTo(x, line(x)); n.lineTo(W, H); n.closePath(); n.clip();
      n.strokeStyle = shade(mix(colour, '#7a4218', 0.35), depth); n.globalAlpha = 0.16; n.lineWidth = Math.max(1, H * 0.0022);
      for (let k = 1; k < 9; k += 1) { n.beginPath(); for (let x = 0; x <= W; x += 10) { const y = line(x) + k * H * 0.022 + Math.sin(x / W * 14 + k) * H * 0.004; if (x) n.lineTo(x, y); else n.moveTo(x, y); } n.stroke(); }
      n.restore(); front = line;
    });
  } else if (water) {
    n.fillStyle = fall(n, horizon, H, time === 'day' ? ['#7cc9dd', '#2f93bd', '#176a96'] : [mix(look.sky[2], '#1b4a77', 0.35), mix(look.sky[1], '#143c66', 0.55), mix(look.sky[0], '#0b2747', 0.6)]);
    n.fillRect(0, horizon, W, H);
    if (place === 'beach') {
      const line = ridge(W, roll, H * 0.74, H * 0.018, 0.6);
      hill(n, W, H, (x) => line(x) - H * 0.022, 'rgba(255,255,255,.55)'); hill(n, W, H, (x) => line(x) - H * 0.008, shade('#cfa669', 0.1));
      hill(n, W, H, (x) => line(x) + H * 0.012, fall(n, H * 0.72, H, [shade(near2, 0.05), shade(near1, 0)])); front = line;
    } else if (place === 'lake') { const line = ridge(W, roll, horizon + H * 0.005, H * 0.012, 1.4); n.fillStyle = shade(near1, 0.35); n.beginPath(); n.moveTo(0, horizon + 4); for (let x = 0; x <= W; x += 6) n.lineTo(x, line(x) - H * 0.02); n.lineTo(W, horizon + 4); n.fill(); for (let i = 0; i < 26; i += 1) pine(n, roll() * W, horizon + 3, H * (0.05 + roll() * 0.05), shade(near0, 0.35)); }
  } else if (place === 'city') {
    n.fillStyle = shade('#a8adb5', 0.05); n.fillRect(0, horizon, W, H); n.fillStyle = shade('#c7cbd1', 0); n.fillRect(0, horizon, W, H * 0.035);
    n.fillStyle = shade('#4b515d', 0); n.fillRect(0, horizon + H * 0.05, W, H); n.fillStyle = shade('#f3e3a5', 0); for (let x = -W * 0.03; x < W; x += W * 0.16) n.fillRect(x, H * 0.91, W * 0.09, H * 0.009);
    if (time !== 'day') for (let i = 0; i < 3; i += 1) { const x = W * (0.12 + i * 0.38); n.fillStyle = '#20242e'; n.fillRect(x, horizon - H * 0.17, W * 0.006, H * 0.21); glow(n, x + W * 0.003, horizon - H * 0.17, H * 0.09, '#ffd98a', 0.85); }
    front = null;
  } else {
    const back = ridge(W, roll, horizon + H * 0.02, H * 0.02, 0.9);
    hill(n, W, H, back, fall(n, horizon, H * 0.8, [shade(near2, 0.25), shade(near1, 0.1)]));
    if (place === 'forest') {
      for (const [row, depth, size, count] of [[-0.005, 0.55, 0.28, 24], [0.025, 0.32, 0.36, 17], [0.065, 0.1, 0.46, 10]]) for (let i = 0; i < count; i += 1) { const x = ((i + roll()) / count) * W; const y = back(x) + H * row; const h = H * size * (0.75 + roll() * 0.45); const tone = shade(mix('#2f7a4a', roll() < 0.4 ? '#4f8f3f' : '#1f5f4a', 0.5), depth); if (roll() < 0.6) pine(n, x, y, h, tone); else roundTree(n, x, y, h * 0.8, tone, mix(tone, look.light, 0.16)); }
    } else if (place === 'village') {
      for (let i = 0; i < 7; i += 1) { const y = horizon + H * (0.045 + i * 0.016); n.fillStyle = shade(i % 2 ? '#d8c24e' : '#8fb548', 0.22 - i * 0.02); n.beginPath(); n.moveTo(W * 0.55, y); n.quadraticCurveTo(W * 0.8, y - H * 0.018, W, y - H * 0.01); n.lineTo(W, y + H * 0.012); n.quadraticCurveTo(W * 0.8, y, W * 0.52, y + H * 0.015); n.fill(); }
      for (let i = 0; i < 5; i += 1) roundTree(n, W * roll(), back(W * 0.5) + H * 0.03, H * (0.12 + roll() * 0.07), shade('#4c8f45', 0.25), shade('#74b255', 0.25));
    } else if (place === 'snow') { for (let i = 0; i < 16; i += 1) { const x = roll() * W; const y = back(x) + H * 0.02; const h = H * (0.12 + roll() * 0.14); pine(n, x, y, h, shade('#2c6156', 0.25)); n.globalAlpha = 0.75; pine(n, x - h * 0.02, y - h * 0.12, h * 0.8, shade('#eef6fb', 0.1)); n.globalAlpha = 1; } } else if (place === 'meadow') for (let i = 0; i < 6; i += 1) { const x = (i / 5 + (roll() - 0.5) * 0.12) * W; roundTree(n, x, back(x) + H * 0.025, H * (0.14 + roll() * 0.1), shade('#4f9a4c', 0.3), shade('#7cc05e', 0.3)); }
    if (scene.river) { n.fillStyle = fall(n, horizon + H * 0.05, H, [mix(look.sky[2], '#4aa8cf', 0.5), mix(look.sky[1], '#2478a8', 0.65)]); n.beginPath(); n.moveTo(W * 0.5, horizon + H * 0.04); n.bezierCurveTo(W * 0.72, H * 0.72, W * 0.28, H * 0.78, W * 0.42, H); n.lineTo(W * 0.92, H); n.bezierCurveTo(W * 0.6, H * 0.8, W * 0.84, H * 0.72, W * 0.53, horizon + H * 0.04); n.fill(); }
    const line = ridge(W, roll, H * (scene.river ? 0.96 : 0.79), H * 0.014, 0.7);
    hill(n, W, H, line, fall(n, H * 0.77, H, [shade(near1, 0.02), shade(near0, 0)])); front = line;
  }
  return { far, near, horizon, front, shade, look, sun: [sx, sy, r], tones: [near2, near1, near0] };
}

// ---------- the whole scene ----------

// Loads the drawings and gives back `paint(ctx, time)`, which fills W x H.
export async function openScene(scene, W, H) {
  const roll = dice(scene.seed);
  const unit = Math.min(H, W * 1.5);
  const things = await Promise.all(arrange(scene, W / H).map(async (t) => {
    const size = t.size * unit;
    const plain = await drawing(t.art, size, t.colour);
    const canvas = canvasOf(plain.width, plain.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(plain, 0, 0);
    const box = edges(canvas);
    const { tint } = SKIES[scene.time];
    const glows = ['diya-lamp', 'fire', 'red-paper-lantern', 'light-bulb'].includes(t.art);
    if (tint && !glows && !['studio', 'space'].includes(scene.place)) { ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = tint[1] * 0.85; ctx.fillStyle = tint[0]; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    const held = t.holds && await drawing(t.holds, size * 0.42);
    return { ...t, canvas, box, size, glows, held };
  }));
  const extras = {};
  const need = scene.place === 'underwater' ? ['coral'] : scene.place === 'studio' ? [] : ['cloud'];
  for (const art of need) extras[art] = await drawing(art, unit * 0.2);

  const setting = scene.place === 'studio' ? studio(scene, W, H) : scene.place === 'space' ? space(scene, W, H, roll) : scene.place === 'underwater' ? under(scene, W, H, roll, extras) : outside(scene, W, H, roll);
  const bushes = new Map();
  for (const t of things.filter((x) => x.how === 'head')) {
    const w = t.size * 1.35;
    const c = canvasOf(w * 1.2, w * 0.6);
    const tone = setting.shade ?? ((x) => x);
    const greens = scene.place === 'snow' ? ['#c9dcea', '#e4eff7', '#f8fcff'] : scene.place === 'desert' ? ['#b98a4c', '#cf9f5c', '#e0b472'] : ['#1f5a37', '#2f7d45', '#46994f'];
    bush(c.getContext('2d'), w * 0.6, w * 0.45, w, greens.map((x) => tone(x, 0)), dice(scene.seed + t.x * 1000));
    bushes.set(t, c);
  }

  function put(ctx, t, time) {
    const beat = Math.sin(time * 1.6 + t.phase);
    let [x, y, turn, sx, sy] = [t.x * W, t.y * H, 0, 1, 1];
    if (t.how === 'air') { x += Math.sin(time * 0.5 + t.phase) * W * 0.03 + (['balloon', 'kite', 'astronaut', 'ringed-planet', 'ghost', 'red-paper-lantern'].includes(t.art) ? 0 : (t.flip ? 1 : -1) * time * W * 0.012); y += beat * H * 0.012; turn = beat * 0.05; } else if (t.how === 'float') { y += beat * H * 0.005; turn = beat * 0.035; } else if (t.how === 'swim') { x += (t.flip ? 1 : -1) * Math.sin(time * 0.4 + t.phase) * W * 0.04; y += beat * H * 0.014; turn = beat * 0.06; } else if (['tree', 'flower'].includes(t.how)) turn = beat * 0.012; else if (/dancing/.test(t.art)) { turn = Math.sin(time * 5 + t.phase) * 0.07; y -= Math.abs(Math.sin(time * 5 + t.phase)) * H * 0.012; } else if (/walking|running|biking/.test(t.art)) { x += (t.flip ? 1 : -1) * time * W * (/running|biking/.test(t.art) ? 0.045 : 0.02); y -= Math.abs(Math.sin(time * 6)) * H * 0.006; } else if (t.how === 'object') { y += beat * H * 0.006; } else if (t.how !== 'build') { sy = 1 + beat * 0.012; sx = 1 - beat * 0.008; }
    if (t.held && t.how === 'stand') turn = 0;
    const foot = t.box.y1;
    const middle = (t.box.x0 + t.box.x1) / 2;
    const grounded = ['stand', 'build', 'tree', 'object', 'flower'].includes(t.how) && !['space', 'underwater'].includes(scene.place);
    if (grounded && t.how !== 'flower') { ctx.save(); ctx.translate(t.x * W + (x - t.x * W), t.y * H); ctx.scale(1, 0.16); const r = (t.box.x1 - t.box.x0) * 0.58; const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r); g.addColorStop(0, 'rgba(10,20,30,.38)'); g.addColorStop(1, 'rgba(10,20,30,0)'); ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore(); }
    if (t.glows) glow(ctx, x, y - t.size * 0.5, t.size * (1.5 + 0.08 * Math.sin(time * 9 + t.phase)), '#ffb648', 0.5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(sx * (t.flip ? -1 : 1), sy);
    ctx.drawImage(t.canvas, -middle, -foot);
    if (t.held) ctx.drawImage(t.held, -t.held.width / 2, -t.size * 0.42);
    ctx.restore();
    if (t.how === 'float') { ctx.save(); ctx.translate(x, y); ctx.scale(t.flip ? -1 : 1, -0.4); ctx.globalAlpha = 0.2; ctx.drawImage(t.canvas, -middle, -foot); ctx.restore(); ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 3; k += 1) { const w = t.size * (0.5 - k * 0.13); ctx.fillRect(x - w + Math.sin(time * 2 + k + t.phase) * t.size * 0.04, y + k * t.size * 0.05, w * 2, Math.max(1, H * 0.0022)); } }
    const cover = bushes.get(t);
    if (cover) ctx.drawImage(cover, x - cover.width / 2, y - cover.height * 0.52);
  }

  return {
    width: W, height: H, bright: setting.bright, colours: setting.colours,
    paint(ctx, time = 0) {
      setting.back(ctx, time);
      for (const t of things) put(ctx, t, time);
      setting.front?.(ctx, time);
      ctx.globalAlpha = 1;
    },
  };
}

function outside(scene, W, H, roll) {
  const { far, near, horizon, front, shade, look, sun, tones } = land(scene, W, H, roll);
  const night = scene.time === 'night';
  const stars = night ? Array.from({ length: 130 }, () => [roll() * W, roll() ** 1.4 * horizon * 0.95, 0.5 + roll() * 1.3, roll() * 6.28]) : [];
  const shoot = night ? [roll() * 0.4 + 0.1, roll() * 0.15 + 0.08] : null;
  const clouds = night && scene.weather !== 'rain' ? [] : Array.from({ length: scene.weather === 'rain' ? 8 : 5 }, (_, i) => ({ x: (i + roll() * 0.7) / 5, y: 0.07 + roll() * 0.25, s: 0.16 + roll() * 0.2 }));
  const puff = (ctx, x, y, w, colour) => { ctx.fillStyle = colour; ctx.beginPath(); for (const [a, b, r] of [[-0.34, 0, 0.13], [-0.14, -0.08, 0.19], [0.1, -0.05, 0.2], [0.32, 0.01, 0.13]]) { ctx.moveTo(x + (a + r) * w, y + b * w); ctx.arc(x + a * w, y + b * w, r * w, 0, 7); } ctx.rect(x - 0.36 * w, y - 0.02 * w, 0.7 * w, 0.15 * w); ctx.fill(); };
  const water = ['sea', 'lake', 'beach'].includes(scene.place);
  const lines = Array.from({ length: 46 }, () => [roll(), roll() ** 1.5, 0.02 + roll() * 0.07, roll() * 6.28]);
  const plants = front && !['beach', 'desert', 'snow'].includes(scene.place) ? Array.from({ length: 170 }, () => { const x = roll() * W; const down = roll() ** 0.8; return [x, front(x) + down * (H - front(x)) + H * 0.012, H * (0.012 + down * 0.035), roll() * 6.28, roll()]; }).sort((a, b) => a[1] - b[1]) : [];
  const blossom = ['#ffffff', '#ffd84d', '#ff8fab', '#c9a6ff'].map((c) => shade(c, 0));
  const drops = Array.from({ length: scene.weather ? 110 : 0 }, () => [roll(), roll(), 0.6 + roll() * 0.8]);
  const flies = night && plants.length ? Array.from({ length: 14 }, () => [roll() * W, horizon + roll() * (H - horizon) * 0.8, roll() * 6.28]) : [];
  const corner = plants.length && scene.place !== 'village' ? canvasOf(W, H) : null;
  if (corner) { const c = corner.getContext('2d'); const dark = shade(mix(tones[2], '#0d2a20', 0.55), 0); const leaf = (x, y, len, a) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = dark; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -len * 0.2, len, 0); c.quadraticCurveTo(len * 0.5, len * 0.2, 0, 0); c.fill(); c.restore(); }; const k = Math.min(W, H); for (let i = 0; i < 9; i += 1) { leaf(-k * 0.02, H * 1.01 - i * 2, k * (0.13 + roll() * 0.12), -1.5 + i * 0.16); leaf(W + k * 0.02, H * 1.01 - i * 2, k * (0.12 + roll() * 0.13), -1.62 - i * 0.16); } }

  return {
    shade, bright: !night && scene.weather !== 'rain' && scene.time !== 'sunset', colours: [look.sky[0], look.sky[2], tones[1]],
    back(ctx, time) {
      ctx.drawImage(far, 0, 0);
      for (const [x, y, r, p] of stars) { ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 1.8 + p); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * Math.min(W, H) / 700, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (shoot && time % 6 > 2 && time % 6 < 2.7) { const q = (time % 6 - 2) / 0.7; const x = (shoot[0] + q * 0.3) * W; const y = (shoot[1] + q * 0.1) * H; const g = ctx.createLinearGradient(x - W * 0.12, y - H * 0.03, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.9)'); ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.5, W * 0.003); ctx.beginPath(); ctx.moveTo(x - W * 0.12, y - H * 0.035); ctx.lineTo(x, y); ctx.stroke(); }
      const cloudColour = scene.weather === 'rain' ? 'rgba(120,132,150,.9)' : scene.time === 'day' ? 'rgba(255,255,255,.86)' : mix(look.haze, '#ffffff', 0.3) + 'b0';
      for (const { x, y, s } of clouds) puff(ctx, (((x + time * 0.006 * (1 + s)) % 1.3) - 0.15) * W, y * H, s * Math.max(W, H * 0.6), cloudColour);
      ctx.drawImage(near, 0, 0);
      if (water) {
        const bottom = scene.place === 'beach' ? H * 0.72 : H;
        for (const [x, d, w, p] of lines) { const y = horizon + 3 + d * (bottom - horizon - 6); const wide = w * W * (0.35 + d); ctx.globalAlpha = 0.18 + 0.16 * Math.sin(time * 1.4 + p); ctx.fillStyle = '#fff'; ctx.fillRect(((x + Math.sin(time * 0.3 + p) * 0.01) * W) - wide / 2, y, wide, Math.max(1, H * (0.0012 + d * 0.003))); }
        for (let i = 0; i < 22; i += 1) { const d = i / 22; const y = horizon + 2 + d * (bottom - horizon); const wide = sun[2] * (0.7 + d * 2) * (0.6 + 0.4 * Math.sin(time * 2.2 + i * 2.4)); ctx.globalAlpha = 0.55 * (1 - d * 0.7); ctx.fillStyle = look.light; ctx.fillRect(sun[0] - wide + Math.sin(i * 5 + time) * sun[2] * 0.2, y, wide * 2, Math.max(1.5, H * 0.004 * (0.6 + d))); }
        ctx.globalAlpha = 1;
      }
      if (scene.weather === 'mist') { ctx.fillStyle = fall(ctx, horizon - H * 0.2, H, [`${look.haze}00`, `${look.haze}dd`, `${look.haze}55`]); ctx.fillRect(0, horizon - H * 0.2, W, H); }
    },
    front(ctx, time) {
      for (const [x, y, h, p, k] of plants) {
        const lean = Math.sin(time * 1.3 + p + x / W * 4) * h * 0.18;
        ctx.strokeStyle = k < 0.5 ? shade(mix(tones[1], '#d8f08a', 0.25), 0) : shade(mix(tones[2], '#0f3a24', 0.25), 0);
        ctx.lineWidth = Math.max(1, h * 0.1); ctx.beginPath();
        for (const s of [-0.35, 0, 0.35]) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * h * 0.4, y - h * 0.6, x + s * h + lean, y - h * (1 - Math.abs(s) * 0.5)); }
        ctx.stroke();
        if (k > 0.86) { ctx.fillStyle = blossom[Math.floor(k * 97) % blossom.length]; ctx.beginPath(); for (let i = 0; i < 5; i += 1) { const a = i * 1.257; const [fx, fy] = [x + lean + Math.cos(a) * h * 0.16, y - h + Math.sin(a) * h * 0.16]; ctx.moveTo(fx + h * 0.13, fy); ctx.arc(fx, fy, h * 0.13, 0, 7); } ctx.fill(); ctx.fillStyle = shade('#ffb52e', 0); ctx.beginPath(); ctx.arc(x + lean, y - h, h * 0.1, 0, 7); ctx.fill(); }
      }
      if (corner) ctx.drawImage(corner, 0, 0);
      for (const [x, y, p] of flies) { ctx.globalAlpha = Math.max(0, Math.sin(time * 1.7 + p)); glow(ctx, x + Math.sin(time * 0.7 + p) * W * 0.03, y + Math.cos(time * 0.6 + p) * H * 0.02, Math.min(W, H) * 0.018, '#ffef9a', 0.95); }
      ctx.globalAlpha = 1;
      if (scene.weather === 'rain') { ctx.strokeStyle = 'rgba(215,232,245,.5)'; ctx.lineWidth = Math.max(1, W * 0.0018); ctx.beginPath(); for (const [x, y, v] of drops) { const py = ((y + time * v * 1.3) % 1.1) * H; const px = ((x - time * v * 0.12 + 10) % 1) * W; ctx.moveTo(px, py); ctx.lineTo(px - H * 0.006 * v, py + H * 0.035 * v); } ctx.stroke(); }
      if (scene.weather === 'snow' || scene.place === 'snow') { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); for (const [x, y, v] of drops) { const py = ((y + time * v * 0.09) % 1.05) * H; const px = ((x + Math.sin(time * 0.8 + y * 20) * 0.015 + 1) % 1) * W; const r = v * Math.min(W, H) * 0.005; ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, 7); } ctx.fill(); }
    },
  };
}

function studio(scene, W, H) {
  const [light, mid, deep] = STUDIO[scene.seed % STUDIO.length];
  const k = Math.min(W, H);
  const roll = dice(scene.seed);
  const bits = Array.from({ length: 22 }, () => [roll(), roll(), roll() * 6.28, roll()]);
  return { bright: true, colours: [light, mid, deep], back(ctx, time) {
    ctx.fillStyle = light; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = mid; ctx.beginPath(); ctx.arc(W / 2, H * 0.47, k * 0.41, 0, 7); ctx.fill();
    ctx.fillStyle = mix(light, mid, 0.45); ctx.fillRect(0, H * 0.7, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, H * 0.7, W, H); ctx.clip(); ctx.globalAlpha = 0.35; ctx.fillStyle = mid; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.7, k * 0.41, k * 0.11, 0, 0, 7); ctx.fill(); ctx.restore();
    for (const [x, y, p, s] of bits) { const [px, py] = [x * W, y * H * 0.66 + Math.sin(time * 1.1 + p) * k * 0.012]; if (Math.hypot(px - W / 2, py - H * 0.47) < k * 0.44) continue; ctx.save(); ctx.translate(px, py); ctx.rotate(p + time * 0.3); ctx.fillStyle = s < 0.5 ? deep : '#ffffff'; const r = k * (0.008 + s * 0.008); if (s < 0.33) { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); } else if (s < 0.66) ctx.fillRect(-r * 1.8, -r * 0.4, r * 3.6, r * 0.8); else { ctx.fillRect(-r * 1.4, -r * 0.35, r * 2.8, r * 0.7); ctx.fillRect(-r * 0.35, -r * 1.4, r * 0.7, r * 2.8); } ctx.restore(); }
  } };
}

function space(scene, W, H, roll) {
  const k = Math.min(W, H);
  const sheet = canvasOf(W, H);
  const c = sheet.getContext('2d');
  c.fillStyle = fall(c, 0, H, ['#070718', '#151040', '#2a1552']); c.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i += 1) glow(c, roll() * W, roll() * H, k * (0.25 + roll() * 0.35), ['#6b3fd6', '#d6478f', '#2a7fd6'][i % 3], 0.2);
  for (let i = 0; i < 260; i += 1) { c.globalAlpha = 0.25 + roll() * 0.6; c.fillStyle = '#fff'; c.beginPath(); c.arc(roll() * W, roll() * H, k * 0.0009 * (0.5 + roll() * 1.6), 0, 7); c.fill(); }
  c.globalAlpha = 1;
  const [px, py, pr] = [W * 0.2, H * 1.12, k * 0.55];
  glow(c, px, py, pr * 1.35, '#59a6ff', 0.55);
  c.save(); c.beginPath(); c.arc(px, py, pr, 0, 7); c.clip(); c.fillStyle = fall(c, py - pr, py, ['#7fd0ff', '#2a6fc4', '#123a80']); c.fillRect(px - pr, py - pr, pr * 2, pr * 2); c.fillStyle = 'rgba(110,200,130,.75)'; for (let i = 0; i < 6; i += 1) { c.beginPath(); c.ellipse(px + (roll() - 0.4) * pr * 1.5, py - pr * (0.35 + roll() * 0.5), pr * (0.12 + roll() * 0.16), pr * (0.05 + roll() * 0.08), roll() * 3, 0, 7); c.fill(); } c.restore();
  const [mx, my, mr] = [W * 0.83, H * 0.17, k * 0.085];
  c.fillStyle = '#e6d9b8'; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill(); c.fillStyle = 'rgba(150,130,95,.4)'; for (const [a, b, q] of [[-0.3, -0.2, 0.22], [0.3, 0.3, 0.18], [0.35, -0.35, 0.12]]) { c.beginPath(); c.arc(mx + a * mr, my + b * mr, q * mr, 0, 7); c.fill(); }
  const stars = Array.from({ length: 40 }, () => [roll() * W, roll() * H * 0.8, roll() * 6.28]);
  return { bright: false, colours: ['#151040', '#6b3fd6', '#59a6ff'], back(ctx, time) { ctx.drawImage(sheet, 0, 0); ctx.fillStyle = '#fff'; for (const [x, y, p] of stars) { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.2 + p)); const r = k * 0.0045; ctx.beginPath(); ctx.moveTo(x, y - r * 1.8); ctx.quadraticCurveTo(x, y, x + r * 1.8, y); ctx.quadraticCurveTo(x, y, x, y + r * 1.8); ctx.quadraticCurveTo(x, y, x - r * 1.8, y); ctx.quadraticCurveTo(x, y, x, y - r * 1.8); ctx.fill(); } ctx.globalAlpha = 1; } };
}

function under(scene, W, H, roll, extras) {
  const k = Math.min(W, H);
  const night = scene.time === 'night';
  const sheet = canvasOf(W, H);
  const c = sheet.getContext('2d');
  c.fillStyle = fall(c, 0, H, night ? ['#1a4a78', '#0d2a55', '#071533'] : ['#8fe3e6', '#2a9cc0', '#0e5688']); c.fillRect(0, 0, W, H);
  for (const [d, tone] of [[0.72, '#0f6f94'], [0.8, '#0c5a7c']]) hill(c, W, H, ridge(W, roll, H * d, H * 0.05, 1.3), night ? mix(tone, '#071533', 0.6) : tone);
  const sand = ridge(W, roll, H * 0.88, H * 0.015, 0.8);
  hill(c, W, H, sand, fall(c, H * 0.86, H, night ? ['#5d6a80', '#39465e'] : ['#ecd9a4', '#cfae72']));
  for (let i = 0; i < 6; i += 1) { const x = ((i + roll() * 0.7) / 6) * W; const s = k * (0.1 + roll() * 0.12); c.drawImage(extras.coral, x, sand(x) - s * 0.85, s, s); }
  if (night) { c.fillStyle = 'rgba(7,21,51,.35)'; c.fillRect(0, H * 0.7, W, H); }
  const weeds = Array.from({ length: 16 }, () => [roll() * W, k * (0.12 + roll() * 0.22), roll() * 6.28, roll()]);
  const bubbles = Array.from({ length: 30 }, () => [roll(), roll(), 0.4 + roll(), roll() * 6.28]);
  return { bright: !night, colours: ['#2a9cc0', '#8fe3e6', '#0e5688'],
    back(ctx, time) {
      ctx.drawImage(sheet, 0, 0);
      for (let i = 0; i < 5; i += 1) { const x = W * (0.05 + i * 0.22) + Math.sin(time * 0.4 + i) * W * 0.02; const g = ctx.createLinearGradient(0, 0, 0, H * 0.8); g.addColorStop(0, `rgba(255,255,255,${night ? 0.1 : 0.26})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + W * 0.09, 0); ctx.lineTo(x + W * 0.24, H * 0.8); ctx.lineTo(x + W * 0.06, H * 0.8); ctx.fill(); }
      for (const [x, h, p, s] of weeds) { ctx.strokeStyle = s < 0.5 ? '#2f9e6a' : '#1c7a5c'; ctx.lineWidth = k * 0.011; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, sand(x) + 6); for (let i = 1; i <= 8; i += 1) ctx.lineTo(x + Math.sin(i * 0.9 + time * 1.4 + p) * h * 0.06 * (i / 4), sand(x) - (h * i) / 8); ctx.stroke(); }
      ctx.lineCap = 'butt';
    },
    front(ctx, time) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = Math.max(1, k * 0.002); for (const [x, y, v, p] of bubbles) { const py = (1.05 - ((y + time * v * 0.07) % 1.1)) * H; ctx.beginPath(); ctx.arc(x * W + Math.sin(time * 1.5 + p) * k * 0.012, py, k * 0.007 * v, 0, 7); ctx.stroke(); } } };
}
