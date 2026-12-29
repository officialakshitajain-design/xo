// The part of maths-words that looks at a story as a line of words. Same choices, a different judge.
import { readStory, SHAPES, ROLES, doing, doubt, orders, hash } from './maths-words.js';

export const OPS = ['+', '-', '*', '/'];
export const WORDS = 6000;
const SIZE = 110;
export const TEMPLATES = {};
for (let n = 2; n <= 6; n += 1) {
  const list = TEMPLATES[n] = [];
  const add = (s, make, idx, roles, links) => list.push({ s, make, idx, roles: Array.from({ length: n }, (_, i) => { const k = idx.indexOf(i); return ROLES.indexOf(k < 0 ? 'unused' : roles[k]); }), links: links.map(([a, b, op]) => [OPS.indexOf(op), idx[a], idx[b]]) });
  SHAPES.forEach((s, at) => { if (s.n <= n) orders(n, s.n, (idx) => { if (s.fits(...idx)) add(at, s.make, [...idx], s.roles, s.links); }); });
  if (n > 4) for (const skip of [-1, ...Array(n).keys()]) { const idx = [...Array(n).keys()].filter((i) => i !== skip); if (idx.length > 4) add(SHAPES.length, (...v) => v.reduce((a, b) => a + b), idx, idx.map(() => 'sum'), []); }
}

/** The story as numbers for the network: a word, what it does, and marks for the question and the thing asked about. */
export function sequence(input, story = readStory(input)) {
  const { words, numbers, asked } = story; const n = numbers.length; if (n < 2 || n > 6) return null;
  const from = Math.max(0, Math.min(words.length - SIZE, numbers[0].at - 12)); const part = words.slice(from, from + SIZE); if (numbers.at(-1).at >= from + SIZE) return null;
  const question = new Set(words.filter((w) => w.clause === asked).map((w) => w.w)); const isNumber = new Map(numbers.map((q, i) => [q.at, i]));
  const ids = part.map((w, i) => (isNumber.has(from + i) ? 1 : w.value !== undefined ? 2 : 3 + (hash(w.w) % (WORDS - 3))));
  const tags = part.map((w, i) => { const q = isNumber.get(from + i); const v = q === undefined ? null : numbers[q].value; return [doing(w), w.clause === asked ? 1 : 0, question.has(w.w) && w.w.length > 2 ? 1 : 0, v === null ? 0 : v < 1 ? 1 : Number.isInteger(v) ? 2 : 3, words[from + i - 1]?.clause !== w.clause ? 1 : 0]; });
  const values = numbers.map((q) => q.value); const plain = values.every(Number.isInteger); const top = Math.max(...values);
  const tries = () => { const got = TEMPLATES[n].map((t) => t.make(...t.idx.map((i) => values[i]))); return { values: got, kinds: got.map((v) => (!Number.isFinite(v) ? 9 : (v < 0 ? 0 : v === 0 ? 1 : plain && !Number.isInteger(v) ? 2 : 3) + (v > top ? 4 : 0))) }; };
  return { n, words: ids, tags, at: numbers.map((q) => q.at - from), numbers, values, tries };
}

// ---------- the small network ----------
// Reads the words forwards and backwards twice (two layers of gates), then judges each number, each pair of numbers and the whole question.
// Trained by scripts/maths (docs/maths.md). Weights are one byte each.

const unpack = ({ s: scale, d }) => { const raw = atob(d); const out = new Float32Array(raw.length); for (let i = 0; i < raw.length; i += 1) out[i] = ((raw.charCodeAt(i) << 24) >> 24) * scale[i % scale.length]; return out; };
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
// out = v × matrix, where the matrix has `wide` columns
function times(v, m, wide, bias) { const out = new Float32Array(wide); if (bias) out.set(bias); for (let i = 0; i < v.length; i += 1) { const x = v[i]; if (!x) continue; for (let j = 0, k = i * wide; j < wide; j += 1, k += 1) out[j] += x * m[k]; } return out; }
const join = (...l) => { const out = new Float32Array(l.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of l) { out.set(x, at); at += x.length; } return out; };

export function createJudge(file) {
  const H = file.hidden; const W = Object.fromEntries(Object.entries(file.weights).map(([k, v]) => [k, unpack(v)])); const row = (m, wide, i) => m.subarray(i * wide, (i + 1) * wide);
  const gates = (name, xs, back) => {
    const [w, u, b] = ['W', 'U', 'b'].map((k) => W[name + k]); let h = new Float32Array(H); const out = Array(xs.length); const uz = u; // u holds three blocks side by side
    for (let t = 0; t < xs.length; t += 1) {
      const at = back ? xs.length - 1 - t : t; const a = times(xs[at], w, 3 * H, b); const g = times(h, uz, 3 * H); const rh = new Float32Array(H); for (let i = 0; i < H; i += 1) rh[i] = h[i] * sigmoid(a[H + i] + g[H + i]);
      const c = times(rh, uz, 3 * H); const y = new Float32Array(H); for (let i = 0; i < H; i += 1) { const z = sigmoid(a[i] + g[i]); y[i] = (1 - z) * h[i] + z * Math.tanh(a[2 * H + i] + c[2 * H + i]); } h = y; out[at] = y;
    }
    return out;
  };
  const head = (v, a, b, c, wide, mid) => { const m = times(v, W[a], mid, W[b]); for (let i = 0; i < mid; i += 1) m[i] = Math.tanh(m[i]); return times(m, W[c], wide); };
  return function judge({ n, words, tags, at, tries }) {
    const { words: DW, tag: DT, mid, shapes, roles } = file; let xs = words.map((w, i) => { const t = new Float32Array(DT); tags[i].forEach((v, k) => { const e = row(W[`t${k}`], DT, v); for (let j = 0; j < DT; j += 1) t[j] += e[j]; }); return join(row(W.emb, DW, w), t); });
    for (const l of [0, 1]) { const f = gates(`g${l}f`, xs, false); const b = gates(`g${l}b`, xs, true); xs = f.map((v, i) => join(v, b[i])); }
    const mean = new Float32Array(2 * H); for (const x of xs) for (let j = 0; j < 2 * H; j += 1) mean[j] += x[j] / xs.length;
    const asked = xs.map((_, i) => i).filter((i) => tags[i][1] === 1); let q = mean;
    if (asked.length) { const a = asked.map((i) => xs[i].reduce((s, v, j) => s + v * W.qa[j], 0)); const top = Math.max(...a); const e = a.map((v) => Math.exp(v - top)); const sum = e.reduce((x, y) => x + y); q = new Float32Array(2 * H); asked.forEach((i, k) => { for (let j = 0; j < 2 * H; j += 1) q[j] += (e[k] / sum) * xs[i][j]; }); }
    const h = at.map((i) => xs[i]); const role = h.map((v) => head(join(v, q, mean), 'r1', 'r1b', 'r2', roles, mid)); const pair = h.map((v, i) => h.map((w, j) => (i === j ? null : head(join(v, w, q), 'p1', 'p1b', 'p2', 4, mid))));
    const m = times(join(q, mean), W.s1, mid, W.s1b).map(Math.tanh); const shape = times(m, W.s2, shapes); const none = m.reduce((a, v, i) => a + v * W.s3[i], W.nb[n]); const { values, kinds } = tries(); const best = new Map(); const z = TEMPLATES[n].map((t, c) => { if (kinds[c] === 9) return -Infinity; let v = shape[t.s] + W.sn[n * shapes + t.s] + W.kind[t.s * 10 + kinds[c]]; for (let i = 0; i < n; i += 1) v += role[i][t.roles[i]]; for (const [op, i, j] of t.links) v += pair[i][j][op]; return v; });
    const top = Math.max(...z); if (!Number.isFinite(top)) return null; let total = Math.exp(none - top); // the last choice: none of these sums
    z.forEach((v, c) => { const e = Math.exp(v - top); if (!e) return; total += e; const key = values[c].toFixed(6); const b = best.get(key) ?? { p: 0, top: -1 }; b.p += e; if (e > b.top) { b.top = e; b.at = c; } best.set(key, b); });
    const first = [...best.values()].sort((a, b) => b.p - a.p)[0]; const t = TEMPLATES[n][first.at]; return { sure: first.p / total, value: values[first.at], shape: SHAPES[t.s]?.id ?? 'sum', idx: t.idx };
  };
}

// "12 + 17 = 29" for the sum that was picked
const SIGNS = { '+': ' + ', '-': ' − ', '*': ' × ', '/': ' ÷ ', '(': '(', ')': ')' };
export function writeSum(shape, list, value, show) {
  if (shape === 'sum') return `${list.map(show).join(' + ')} = ${show(value)}`;
  if (shape === 'a%b') return `${show(list[0])} ÷ ${show(list[1])} leaves ${show(value)}`;
  const text = [...shape.replace('up ', '')].map((c) => SIGNS[c] ?? show(list['abcd'.indexOf(c)])).join('');
  return shape.startsWith('up') ? `${text} = ${show(list[0] / list[1])}, rounded up to ${show(value)}` : `${text} = ${show(value)}`;
}

let judge = null;
/** { value, sure, sum } for a short story, or null. The weights are loaded the first time a story comes. */
export async function judgeStory(input) {
  const story = sequence(input); if (!story) return null;
  judge ??= createJudge((await import('./maths-words-weights.js')).JUDGE);
  const got = judge(story); return got && { ...got, doubt: doubt(input, got.shape, got.idx), used: got.idx.map((i) => story.values[i]), sum: (show) => writeSum(got.shape, got.idx.map((i) => story.values[i]), got.value, show) };
}
