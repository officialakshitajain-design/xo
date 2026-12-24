// XO's own small brain, trained from scratch. It reads one sentence and fills in the
// form that core/intent.js checks. It never answers questions and never names an action
// freely. `sure` runs from 0 to 1. The numbers it learned are in tiny-weights.js.
import { TINY } from './tiny-weights.js';

const TOK = /[\p{L}\p{N}\p{M}]+(?:'[\p{L}\p{N}\p{M}]+)*|[^\p{L}\p{N}\p{M}_\s]/gu;
const utf8 = new TextEncoder();
const hash = (s) => { let h = 2166136261; for (const c of utf8.encode(s)) h = Math.imul(h ^ c, 16777619) >>> 0; return h; };
const unpack = (w) => { const raw = Uint8Array.from(atob(w.data), (c) => c.charCodeAt(0)); return Float32Array.from(new Int8Array(raw.buffer), (v) => v * w.scale); };
const sigmoid = (x) => 1 / (1 + Math.exp(-x));

export function createTiny(file) {
  const { kinds, fields, buckets, dim, hidden: H } = file;
  const W = Object.fromEntries(Object.entries(file.weights).map(([k, v]) => [k, unpack(v)]));
  const mul = (M, b, x, rows) => { const n = x.length; const y = new Float32Array(rows); for (let i = 0; i < rows; i += 1) { let s = b[i]; for (let j = 0; j < n; j += 1) s += M[i * n + j] * x[j]; y[i] = s; } return y; };
  const embed = (word) => {
    const t = [...`<${word.toLowerCase().replace(/\p{Nd}/gu, '0')}>`]; const ids = [hash(t.join(''))];
    for (const n of [3, 4]) for (let i = 0; i + n <= t.length; i += 1) ids.push(hash(t.slice(i, i + n).join('')));
    const v = new Float32Array(dim); for (const id of ids) for (let d = 0; d < dim; d += 1) v[d] += W['e.weight'][(id % buckets) * dim + d] / ids.length;
    return v;
  };
  const gru = (xs, tag) => {
    let h = new Float32Array(H); const out = [];
    for (const x of xs) {
      const a = mul(W[`g.weight_ih_${tag}`], W[`g.bias_ih_${tag}`], x, 3 * H); const b = mul(W[`g.weight_hh_${tag}`], W[`g.bias_hh_${tag}`], h, 3 * H);
      const next = new Float32Array(H);
      for (let i = 0; i < H; i += 1) { const r = sigmoid(a[i] + b[i]); const z = sigmoid(a[H + i] + b[H + i]); next[i] = (1 - z) * Math.tanh(a[2 * H + i] + r * b[2 * H + i]) + z * h[i]; }
      out.push(h = next);
    }
    return out;
  };
  const layer = (xs, n) => { const f = gru(xs, `l${n}`); const b = gru([...xs].reverse(), `l${n}_reverse`).reverse(); return f.map((v, i) => Float32Array.of(...v, ...b[i])); };

  return function read(sentence) {
    const words = [...sentence.matchAll(TOK)].slice(0, 64).map((m) => ({ w: m[0], a: m.index, b: m.index + m[0].length }));
    if (!words.length) return { kind: 'chat', name: '', text: '', when: '', sure: 1 };
    const ys = layer(layer(words.map((t) => embed(t.w)), 0), 1);
    const z = new Float32Array(4 * H);
    for (let i = 0; i < 2 * H; i += 1) { z[i] = Math.max(...ys.map((y) => y[i])); z[2 * H + i] = ys.reduce((s, y) => s + y[i], 0) / ys.length; }
    const k = mul(W['k.weight'], W['k.bias'], z, kinds.length); const top = Math.max(...k); const total = k.reduce((s, v) => s + Math.exp(v - top), 0);
    const none = mul(W['none.weight'], W['none.bias'], z, fields.length); const marks = ys.map((y) => mul(W['p.weight'], W['p.bias'], y, 2 * fields.length));
    const form = { kind: kinds[k.indexOf(top)], sure: 1 / total };
    fields.forEach((f, n) => {
      let best = 2 * none[n]; form[f] = '';
      for (let i = 0; i < words.length; i += 1) for (let j = i; j < words.length; j += 1) { const s = marks[i][2 * n] + marks[j][2 * n + 1]; if (s > best) { best = s; form[f] = sentence.slice(words[i].a, words[j].b); } }
    });
    return form;
  };
}

let read = null;
export const sortSentence = (sentence) => (read ??= createTiny(TINY))(String(sentence).slice(0, 600));
