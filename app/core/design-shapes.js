// Ornaments drawn from plain geometry, so they are sharp at any size and belong to no one else.

const r = (v) => Math.round(v * 100) / 100;
const spin = (x, y, a) => [r(x * Math.cos(a) - y * Math.sin(a)), r(x * Math.sin(a) + y * Math.cos(a))];

// A ring of petals around a centre, from radius `from` to radius `to`.
function petals(cx, cy, from, to, count, plump, turn = 0) {
  let d = '';
  for (let i = 0; i < count; i += 1) {
    const a = ((i + turn) / count) * Math.PI * 2;
    const half = (Math.PI * 2 * from) / count / 2 * plump;
    const p = (x, y) => { const [u, v] = spin(x, y, a); return `${r(cx + u)} ${r(cy + v)}`; };
    const len = to - from;
    d += `M${p(0, -from)}C${p(half * 1.5, -from - len * 0.25)} ${p(half * 1.25, -from - len * 0.72)} ${p(0, -to)}C${p(-half * 1.25, -from - len * 0.72)} ${p(-half * 1.5, -from - len * 0.25)} ${p(0, -from)}Z`;
  }
  return d;
}
const disc = (cx, cy, radius) => `M${r(cx - radius)} ${r(cy)}a${r(radius)} ${r(radius)} 0 1 0 ${r(radius * 2)} 0a${r(radius)} ${r(radius)} 0 1 0 ${r(-radius * 2)} 0Z`;
const dots = (cx, cy, radius, count, size) => Array.from({ length: count }, (_, i) => { const [x, y] = spin(0, -radius, (i / count) * Math.PI * 2); return disc(cx + x, cy + y, size); }).join('');

// A rangoli-like flower, in the palette's own colours.
export function flower(cx, cy, size, p) {
  const R = size;
  return [
    { d: dots(cx, cy, R * 0.985, 48, R * 0.011), fill: p.accent },
    { d: petals(cx, cy, R * 0.66, R * 0.94, 24, 1.02), fill: p.tint },
    { d: petals(cx, cy, R * 0.7, R * 0.86, 24, 0.5), fill: p.accent },
    { d: disc(cx, cy, R * 0.66), fill: p.accent },
    { d: disc(cx, cy, R * 0.635), fill: p.bg },
    { d: petals(cx, cy, R * 0.36, R * 0.61, 16, 1), fill: p.ink },
    { d: petals(cx, cy, R * 0.4, R * 0.54, 16, 0.45), fill: p.bg },
    { d: disc(cx, cy, R * 0.345), fill: p.accent },
    { d: petals(cx, cy, R * 0.1, R * 0.31, 8, 1.5), fill: p.bg },
    { d: disc(cx, cy, R * 0.075), fill: p.bg },
  ];
}

// A pointed arch like a palace window. `top` is the part of the height that curves.
export function arch(x, y, w, h) {
  const s = w * 0.62;
  return `M${r(x)} ${r(y + h)}V${r(y + s)}C${r(x)} ${r(y + s * 0.52)} ${r(x + w * 0.2)} ${r(y + s * 0.3)} ${r(x + w * 0.36)} ${r(y + s * 0.17)}Q${r(x + w * 0.46)} ${r(y + s * 0.09)} ${r(x + w / 2)} ${r(y)}Q${r(x + w * 0.54)} ${r(y + s * 0.09)} ${r(x + w * 0.64)} ${r(y + s * 0.17)}C${r(x + w * 0.8)} ${r(y + s * 0.3)} ${r(x + w)} ${r(y + s * 0.52)} ${r(x + w)} ${r(y + s)}V${r(y + h)}Z`;
}

// Tiles of quarter circles and leaves. The same words always give the same pattern.
export function tiles(x, y, w, h, across, colours, seed) {
  const s = w / across;
  const down = Math.max(1, Math.round(h / s));
  const t = h / down;
  let state = seed >>> 0;
  const next = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  const out = [];
  let last = -1;
  for (let j = 0; j < down; j += 1) for (let i = 0; i < across; i += 1) {
    const [a, b] = [x + i * s, y + j * t];
    let k = Math.floor(next() * colours.length);
    if (k === last) k = (k + 1) % colours.length;
    last = k;
    const front = colours[(k + 1 + Math.floor(next() * (colours.length - 1))) % colours.length];
    const turn = Math.floor(next() * 4);
    out.push({ d: `M${r(a)} ${r(b)}H${r(Math.min(x + w, a + s + 1))}V${r(Math.min(y + h, b + t + 1))}H${r(a)}Z`, fill: colours[k] });
    const corner = [[a, b, 1, 1], [a + s, b, -1, 1], [a + s, b + t, -1, -1], [a, b + t, 1, -1]][turn];
    const [cx, cy, sx, sy] = corner;
    const sweep = sx * sy > 0 ? 1 : 0;
    const kind = next();
    if (kind < 0.5) out.push({ d: `M${r(cx)} ${r(cy)}L${r(cx + sx * s)} ${r(cy)}A${r(s)} ${r(t)} 0 0 ${sweep} ${r(cx)} ${r(cy + sy * t)}Z`, fill: front });
    else if (kind < 0.8) out.push({ d: `M${r(cx)} ${r(cy)}A${r(s)} ${r(t)} 0 0 ${sweep} ${r(cx + sx * s)} ${r(cy + sy * t)}A${r(s)} ${r(t)} 0 0 ${sweep} ${r(cx)} ${r(cy)}Z`, fill: front });
    else out.push({ d: disc(a + s / 2, b + t / 2, Math.min(s, t) * 0.5), fill: front });
  }
  return out;
}
export const seedOf = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) >>> 0, 7);
