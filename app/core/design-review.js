// Reviews a finished graphic from its pixels alone. It finds the words, measures them, and says what to change.
// It cannot read the words or judge taste, and it says so.
import { toLab } from './look.js';
import { ratio } from './design-styles.js';

export const REVIEW_WIDTH = 1080; // the graphic is studied at this width
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const share = (list, p) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))] ?? 0;

// Splits the picture into patches of one colour. Letters are such patches.
export function patches({ data, width: w, height: h }, reach) {
  const n = w * h;
  const L = new Float32Array(n); const A = new Float32Array(n); const B = new Float32Array(n);
  const seen = new Map();
  for (let i = 0; i < n; i += 1) {
    const key = ((data[i * 4] >> 1) << 14) | ((data[i * 4 + 1] >> 1) << 7) | (data[i * 4 + 2] >> 1);
    let lab = seen.get(key);
    if (!lab) { lab = toLab(data[i * 4] / 255, data[i * 4 + 1] / 255, data[i * 4 + 2] / 255); seen.set(key, lab); }
    [L[i], A[i], B[i]] = lab;
  }
  const mark = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n);
  const list = [];
  for (let start = 0; start < n; start += 1) {
    if (mark[start] >= 0) continue;
    const id = list.length;
    let top = 0; let area = 0; const sum = [0, 0, 0]; let [l, a, b] = [L[start], A[start], B[start]];
    let x0 = w; let x1 = 0; let y0 = h; let y1 = 0;
    stack[top++] = start; mark[start] = id;
    while (top) {
      const i = stack[--top];
      const x = i % w; const y = (i - x) / w;
      area += 1; sum[0] += L[i]; sum[1] += A[i]; sum[2] += B[i];
      if (area < 400) { l += (L[i] - l) / area; a += (A[i] - a) / area; b += (B[i] - b) / area; }
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const visit = (j) => {
        if (mark[j] >= 0) return;
        const d = (L[j] - l) ** 2 + (A[j] - a) ** 2 + (B[j] - b) ** 2;
        if (d < reach) { mark[j] = id; stack[top++] = j; }
      };
      if (x > 0) visit(i - 1); if (x < w - 1) visit(i + 1); if (y > 0) visit(i - w); if (y < h - 1) visit(i + w);
    }
    list.push({ id, area, x0, x1: x1 + 1, y0, y1: y1 + 1, colour: sum.map((v) => v / area) });
  }
  return { list, mark, L, A, B };
}

// Joins letters of the same colour, size and height on the page into lines.
export function findLines(field, w, h) {
  const letters = field.list.filter((c) => {
    const cw = c.x1 - c.x0; const ch = c.y1 - c.y0; const fill = c.area / (cw * ch);
    return ch >= 6 && ch < h * 0.45 && cw >= 2 && cw < w * 0.92 && c.area >= 9 && fill > 0.1 && (fill < 0.93 || cw < ch * 0.5) && cw < ch * 14
      && c.x0 > 0 && c.y0 > 0 && c.x1 < w && c.y1 < h;
  }).sort((a, b) => a.x0 - b.x0);
  const lines = [];
  for (const c of letters) {
    const ch = c.y1 - c.y0;
    let best = null; let near = Infinity;
    for (const line of lines) {
      const last = line.last; const lh = line.tall;
      const overlap = Math.min(c.y1, line.y1) - Math.max(c.y0, line.y0);
      const gap = c.x0 - last.x1;
      if (overlap < Math.min(ch, lh) * 0.6 || gap > Math.max(lh, ch) * 1.1 || gap < -lh * 0.6) continue;
      if (Math.max(ch, lh) / Math.min(ch, lh) > 2.4 || far(c.colour, line.colour) > (Math.max(ch, lh) < 20 ? 0.17 : 0.09)) continue; // blur greys small letters
      if (gap < near) { near = gap; best = line; }
    }
    if (best) {
      best.parts.push(c); best.last = c.x1 > best.last.x1 ? c : best.last;
      best.y0 = Math.min(best.y0, c.y0); best.y1 = Math.max(best.y1, c.y1); best.tall = Math.max(best.tall, ch);
    } else lines.push({ parts: [c], last: c, y0: c.y0, y1: c.y1, tall: ch, colour: c.colour });
  }
  return lines.map((line) => finishLine(line, field, w)).filter(Boolean);
}

function finishLine(line, field, w) {
  const { parts } = line;
  const x0 = Math.min(...parts.map((p) => p.x0)); const x1 = Math.max(...parts.map((p) => p.x1));
  const heights = parts.map((p) => p.y1 - p.y0);
  const tall = heights.sort((a, b) => b - a)[heights.length > 3 ? 1 : 0]; // the second tallest, so one stray patch does not count
  const long = parts.some((p) => p.x1 - p.x0 > (p.y1 - p.y0) * 1.5);
  if (parts.length < 3 && !(long && x1 - x0 > tall * 2)) return null;
  // Letters stand on one line. Leaves and bricks in a photo do not. Hindi letters hang from one line instead.
  const level = (values) => { const m = middle(values); return values.filter((v) => Math.abs(v - m) <= Math.max(1.5, tall * 0.14)).length / values.length; };
  if (parts.length >= 3 && Math.max(level(parts.map((p) => p.y1)), level(parts.map((p) => p.y0))) < 0.55) return null;
  if ((x1 - x0) / tall < 1.1) return null;
  // Rows of equal, solid shapes that touch are a pattern, not words.
  const widths = parts.map((p) => p.x1 - p.x0);
  const mid = widths.reduce((a, b) => a + b, 0) / widths.length;
  const alike = Math.sqrt(widths.reduce((sum, v) => sum + (v - mid) ** 2, 0) / widths.length) < mid * 0.1;
  const order = [...parts].sort((a, b) => a.x0 - b.x0);
  const touching = middle(order.slice(1).map((p, i) => p.x0 - order[i].x1)) <= tall * 0.02;
  const solid = middle(parts.map((p) => p.area / ((p.x1 - p.x0) * (p.y1 - p.y0))));
  if (mid / tall > 0.7 && (solid > 0.77 || (parts.length >= 3 && alike && touching && solid > 0.5))) return null;
  // The ground is what lies in and around the line and belongs to other patches.
  const own = new Set(parts.map((p) => p.id));
  const ground = [];
  const ids = new Map();
  const around = []; // brightness just above and below the line, away from the letters' own blur
  for (let y = Math.max(0, line.y0 - 4); y < line.y1 + 4; y += 1) for (let x = Math.max(0, x0 - 4); x < Math.min(w, x1 + 4); x += 1) {
    const i = y * w + x;
    if (i >= field.mark.length || own.has(field.mark[i])) continue;
    const c = [field.L[i], field.A[i], field.B[i]];
    ids.set(field.mark[i], (ids.get(field.mark[i]) ?? 0) + 1);
    ground.push(c);
    if (y < line.y0 - 1 || y > line.y1) around.push(c[0]);
  }
  if (ground.length < 20) return null;
  const still = middle(around);
  const mean = [0, 1, 2].map((k) => middle(ground.map((g) => g[k])));
  // The letter that differs most from the ground shows the true ink, because blur makes thin ones paler.
  const ink = parts.reduce((best, p) => (far(p.colour, mean) > far(best.colour, mean) ? p : best)).colour;
  if (far(mean, ink) < 0.06) return null;
  const spread = share(ground.map((g) => Math.abs(g[0] - mean[0])), 0.75);
  return { x0, x1, y0: line.y0, y1: line.y1, tall, count: parts.length, colour: ink, ground: mean, calm: spread < 0.05, grain: share(around.map((v) => Math.abs(v - still)), 0.7), solid, inkSpread: Math.max(...parts.map((p) => far(p.colour, ink))), level: Math.max(level(parts.map((p) => p.y1)), level(parts.map((p) => p.y0))), sameGround: Math.max(...ids.values()) / ground.length };
}

// A line that was found in two halves is one line.
function joinHalves(found) {
  const out = [];
  for (const l of [...found].sort((a, b) => a.x0 - b.x0)) {
    const left = out.find((k) => {
      const tall = Math.max(k.tall, l.tall); const gap = l.x0 - k.x1;
      return gap < tall * (tall < 20 ? 1.6 : 0.7) && Math.max(k.tall, l.tall) / Math.min(k.tall, l.tall) < 1.5 && far(k.colour, l.colour) < (tall < 20 ? 0.2 : 0.05)
        && Math.min(k.y1, l.y1) - Math.max(k.y0, l.y0) > Math.min(k.y1 - k.y0, l.y1 - l.y0) * 0.6;
    });
    if (!left) { out.push(l); continue; }
    Object.assign(left, { x1: Math.max(left.x1, l.x1), y0: Math.min(left.y0, l.y0), y1: Math.max(left.y1, l.y1), tall: Math.max(left.tall, l.tall), size: Math.max(left.size, l.size), count: left.count + l.count });
  }
  return out;
}

const lightOf = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3; const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3; const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return Math.max(0, 0.2126 * (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) + 0.7152 * (-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) + 0.0722 * (-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s));
};

// `pixels` is the graphic at REVIEW_WIDTH. `full` is its real size.
export function reviewGraphic(pixels, full) {
  const { width: w, height: h } = pixels;
  const field = patches(pixels, 0.0072);
  // Thin strokes of small words are blurred at their edges, so they need a second, more forgiving look.
  const found = [...findLines(field, w, h), ...findLines(patches(pixels, 0.022), w, h).filter((l) => l.tall < 26)];
  const plain = plainShare(field, w, h);
  // Pale words on a drawn page need a finer look, or they melt into the ground. Those are the ones people cannot read.
  if (plain > 0.5) found.push(...findLines(patches(pixels, 0.0012), w, h).filter((l) => l.grain < 0.006 && far(l.colour, l.ground) < 0.35));
  // On a busy photo only long, clear runs of letters count, because branches and windows can look like words.
  for (const l of found) { l.contrast = ratio(lightOf(l.colour), lightOf(l.ground)); l.size = (l.tall / 0.72) * (1080 / w); }
  const kept = [];
  for (const l of [...found].sort((a, b) => b.tall - a.tall)) {
    // Real words share one ink. Bits of a photo that look like letters are few, faint or uneven in colour.
    const small = l.tall < 20 && l.count > 7 && l.grain < 0.006;
    const sure = l.inkSpread < (small ? 0.2 : 0.06) && (l.count < 3 ? l.contrast > 2.2 : l.count < 5 ? l.contrast > 1.5 : l.contrast > (l.inkSpread < 0.015 || small ? 1.12 : 1.8));
    if (!sure || (!l.calm && (l.count < 6 || l.contrast < 2))) continue;
    if (l.grain > 0.012 && (l.size < 24 || (l.contrast < 2.2 && l.count < 6))) continue; // most likely the photo itself
    const area = (l.x1 - l.x0) * (l.y1 - l.y0);
    // The holes inside large letters look like small letters. They lie inside the larger line.
    const inside = kept.some((k) => (Math.min(l.x1, k.x1) - Math.max(l.x0, k.x0)) * Math.max(0, Math.min(l.y1, k.y1) - Math.max(l.y0, k.y0)) > area * 0.6);
    if (!inside) kept.push(l);
  }
  const lines = joinHalves(kept).sort((a, b) => a.y0 - b.y0);

  const facts = { lines, plain, empty: emptyShare(field, w, h), hues: hueFamilies(field, w * h), sharp: sharpness(field, w, h), width: full.width, height: full.height };
  return { ...facts, ...findings(facts, w, h) };
}

// Drawn areas are perfectly even. Photos always have a little grain.
function plainShare({ L }, w, h) {
  let even = 0; let all = 0;
  for (let y = 0; y < h - 1; y += 2) for (let x = 0; x < w - 1; x += 2) { const i = y * w + x; all += 1; if (Math.abs(L[i] - L[i + 1]) + Math.abs(L[i] - L[i + w]) < 0.002) even += 1; }
  return even / all;
}
function emptyShare({ L }, w, h) {
  const cell = Math.round(w / 24); let quiet = 0; let all = 0;
  for (let y = 0; y + cell <= h; y += cell) for (let x = 0; x + cell <= w; x += cell) {
    let low = 2; let high = -1;
    for (let j = y; j < y + cell; j += 2) for (let i = x; i < x + cell; i += 2) { const v = L[j * w + i]; if (v < low) low = v; if (v > high) high = v; }
    all += 1; if (high - low < 0.06) quiet += 1;
  }
  return quiet / all;
}
function hueFamilies({ L, A, B }, n) {
  const bins = Array(12).fill(0);
  for (let i = 0; i < n; i += 5) {
    const c = Math.hypot(A[i], B[i]);
    if (c < 0.055 || L[i] < 0.18) continue;
    bins[Math.floor(((Math.atan2(B[i], A[i]) + Math.PI) / (Math.PI * 2)) * 12) % 12] += 5 / n;
  }
  // Neighbouring slices are one family, so orange and red-orange count once.
  const strong = bins.map((v) => v > 0.012);
  let families = 0;
  for (let i = 0; i < 12; i += 1) if (strong[i] && !strong[(i + 11) % 12]) families += 1;
  const longest = strong.every(Boolean) ? 12 : strong.reduce((best, _, i) => { let k = 0; while (k < 12 && strong[(i + k) % 12]) k += 1; return Math.max(best, k); }, 0);
  return { families: families + (longest > 4 ? Math.floor(longest / 4) : 0) || (strong.every(Boolean) ? 4 : 0), area: bins.reduce((a, b) => a + b, 0) };
}
function sharpness({ L }, w, h) {
  const steps = [];
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) { const i = y * w + x; const d = Math.max(Math.abs(L[i] - L[i + 1]), Math.abs(L[i] - L[i + w])); if (d > 0.02) steps.push(d); }
  return share(steps, 0.98);
}

function clusters(values, tolerance) {
  const out = [];
  for (const v of [...values].sort((a, b) => a - b)) { const last = out.at(-1); if (last && v - last.at(-1) <= tolerance) last.push(v); else out.push([v]); }
  return out;
}

function findings({ lines, plain, empty, hues, sharp, width, height }, w, h) {
  const fix = []; const good = [];
  const say = (weight, title, why, how, on = []) => fix.push({ weight, title, why, how, lines: on });

  if (Math.min(width, height) < 1000) say(60, 'The picture is too small', `It is ${width} × ${height}. Instagram shows posts 1080 wide, so it will look soft.`, 'Export it again at 1080 × 1350 or larger. Making the small copy bigger does not help.');
  else good.push('It is large enough to stay sharp.');
  const allPale = lines.length > 0 && lines.every((l) => l.contrast < 3); // pale words have no strong edges either
  if (sharp < 0.11 && !allPale && Math.min(width, height) >= 1000) say(45, 'It looks soft', 'I found no crisp edges anywhere.', 'It may be a small picture made larger, or a saved screenshot. Export it again from the original.');

  if (!lines.length) {
    say(20, 'I found no words', 'Either there are none, or they are too mixed into the photo for me to separate.', 'If there are words, look at it at arm\'s length on your phone. If you cannot read them at once, put them on a plain area.');
  } else {
    const weak = lines.filter((l) => l.contrast < (l.size >= 60 ? 3 : 4.5) - 0.15);
    if (weak.length) say(100, weak.length === 1 ? 'One line is hard to read' : `${weak.length} lines are hard to read`, `The words and what is behind them are too close in brightness. The weakest has a contrast of ${Math.min(...weak.map((l) => l.contrast)).toFixed(1)} to 1. Small words need 4.5, large ones 3.`, 'Make the words much darker or lighter, or put a plain area behind them.', weak);
    else good.push('Every line I found is easy to tell from its background.');
    const small = lines.filter((l) => l.size < 26);
    if (small.length) say(80, small.length === 1 ? 'One line is too small for a phone' : `${small.length} lines are too small for a phone`, `The smallest is about ${Math.round(Math.min(...small.map((l) => l.size)))} pixels on a 1080-wide post.`, 'Use at least 30. If it does not fit, cut words instead of shrinking them.', small);
    const tight = lines.filter((l) => Math.min(l.x0, w - l.x1) < w * 0.04 || Math.min(l.y0, h - l.y1) < w * 0.035);
    if (tight.length) say(70, 'Words are too close to the edge', 'Tight edges look like a mistake, and Instagram\'s profile grid cuts a little off the sides.', 'Keep at least 80 pixels free on every side of a 1080-wide post.', tight);
    else good.push('The words keep a safe distance from the edges.');

    if (lines.length > 1) {
      const sizes = lines.map((l) => l.size).sort((a, b) => b - a);
      const groups = clusters(sizes.map(Math.log), 0.16).map((g) => Math.exp(middle(g))).sort((a, b) => b - a);
      const rest = sizes.filter((v) => v < sizes[0] / 1.5);
      if (!rest.length && (lines.length > 6 || (lines.length > 2 && sizes[0] / sizes.at(-1) > 1.15))) say(75, 'Nothing stands out first', 'The largest words are close in size to the rest, so the eye does not know where to start.', 'Choose the one message that matters most. Make it at least twice the size of the rest. If this is a single quote, it is fine as it is.');
      else if (rest.length) good.push(`One message clearly comes first, about ${(sizes[0] / sizes.at(-1)).toFixed(1)} times the size of the smallest words.`);
      if (groups.length > 4) say(40, 'Too many text sizes', `I count about ${groups.length} different sizes.`, 'Keep three: one large, one for the details, one small.');
    }
    if (lines.length > 2) {
      const edges = { left: (l) => l.x0, centre: (l) => (l.x0 + l.x1) / 2, right: (l) => l.x1 };
      const biggest = Object.entries(edges).map(([name, at]) => { const g = clusters(lines.map(at), w * 0.014); return { name, at, count: Math.max(...g.map((c) => c.length)), groups: g }; }).sort((a, b) => b.count - a.count)[0];
      const main = biggest.groups.find((g) => g.length === biggest.count);
      const almost = lines.filter((l) => { if (l.tall < 20) return false; // too small to place exactly
        const d = Math.min(...main.map((v) => Math.abs(biggest.at(l) - v))); return d > w * (biggest.name === 'centre' ? 0.022 : 0.014) && d < w * 0.05; });
      if (almost.length && biggest.count > 1) say(65, 'Some lines are almost lined up', 'A line that is slightly off looks like an accident.', `Move ${almost.length === 1 ? 'it' : 'them'} to exactly the same ${biggest.name === 'centre' ? 'middle' : `${biggest.name} edge`} as the other lines.`, almost);
      else if (biggest.count / lines.length < 0.55) say(55, 'The lines do not share an edge', 'Words start in many different places, so the page looks scattered.', 'Pick one left edge, or one middle line, and put every line on it.');
      else good.push(`Most lines share the same ${biggest.name === 'centre' ? 'middle' : `${biggest.name} edge`}.`);
      const inks = clusters(lines.map((l) => l.colour[0] + 4 * Math.round(Math.atan2(l.colour[2], l.colour[1]) * (Math.hypot(l.colour[1], l.colour[2]) > 0.05 ? 1 : 0))), 0.1).length;
      if (inks > 3) say(42, 'Too many text colours', `I count about ${inks}.`, 'Use one colour for all words, and one accent for the single thing that matters.');
    }
    const covered = lines.reduce((s, l) => s + (l.x1 - l.x0) * (l.y1 - l.y0), 0) / (w * h);
    if (lines.length > 13 || covered > 0.5) say(58, 'There are too many words', `I found about ${lines.length} lines of text.`, 'Keep one message on the picture and move the rest to the caption or a second slide.');
  }

  const drawn = plain > 0.5; // mostly plain colour, not a photo
  if (drawn) {
    if (empty < 0.22) say(62, 'It is crowded', `Only about ${Math.round(empty * 100)}% of it is empty.`, 'Take one thing out, then make the space around the main message larger. Aim for about half empty.');
    else if (empty > 0.42) good.push(`About ${Math.round(empty * 100)}% of it is empty space, which helps it look calm.`);
    if (hues.families > 3) say(50, 'Too many colours', `I count about ${hues.families} strong colour families.`, 'Keep one main colour and one accent. Make everything else a neutral.');
    else if (hues.families) good.push('The colours are held to a small set.');
  }
  const shape = width / height;
  if (shape > 1.05) say(25, 'It is wider than it is tall', 'On Instagram a tall 4:5 post takes much more of the screen.', 'Use 1080 × 1350 for a post. Ignore this if it is for something else.');
  else if (shape < 0.7) good.push('It has the shape of a story or reel. Keep words out of the top 250 and bottom 340 pixels, where Instagram puts its buttons.');
  fix.sort((a, b) => b.weight - a.weight);
  return { fix, good };
}

export const CANNOT = ['Whether the idea is interesting, and whether the words are right. I measure the picture, I do not read it.', 'Whether the fonts, colours and photo suit your brand and the people you want to reach.', 'Whether the photo itself is a good one.'];
