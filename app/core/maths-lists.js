// Lists of numbers and whole numbers: averages, HCF, LCM, primes, sequences and matrices. All exact.

import { add, asRat, div, gcd, grouped, isInt, isZero, mul, neg, num, pow, primes, simplify, sqrt, sub, text, value, withDecimal, ZERO } from './maths-exact.js';
import { read } from './maths-read.js';

const up = (n) => String(n).replace(/./g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]);
const sumOf = (list) => add(...list);
const said = (list) => list.map((e) => text(e)).join(', ');

export const numbers = (s) => { // "4, 8, 15 and 16" or "4 8 15 16"
  const parts = s.trim().replace(/[.?]$/, '').replace(/^[[({]|[\])}]$/g, '').split(s.includes(',') || /\b(?:and|aur)\b|और/.test(s) ? /\s*(?:,(?!\d{3}\b(?!,\s))|\band\b|\baur\b|और)\s*/u : /\s+/).filter(Boolean);
  const out = parts.map((p) => (/^[-−]?[\d.,/ ]+$/.test(p) || /^[\d√πe^/() ]+$/.test(p) ? read(p) : null));
  return out.length > 1 && out.every((e) => e && asRat(simplify(e))) ? out : null;
};

export function average(kind, list) {
  const n = list.length; const total = sumOf(list); const mean = simplify(div(total, num(n)));
  const order = [...list].sort((a, b) => value(a) - value(b));
  const plus = (l) => text(l[0]) + l.slice(1).map((e) => (value(e) < 0 ? ` − ${text(neg(e))}` : ` + ${text(e)}`)).join('');
  if (kind === 'mean') return { v: mean, text: `Average = ${withDecimal(mean)}`, steps: [`Add them all: ${n > 15 ? '' : `${plus(list)} = `}${text(total)}`, `Divide by how many there are: ${text(total)} ÷ ${n}`] };
  if (kind === 'median') { const mid = n % 2 ? order[(n - 1) / 2] : simplify(div(add(order[n / 2 - 1], order[n / 2]), num(2))); return { v: mid, text: `Median = ${withDecimal(mid)}`, steps: [`Put them in order: ${said(order)}`, n % 2 ? 'Take the one in the middle.' : `Two are in the middle, ${text(order[n / 2 - 1])} and ${text(order[n / 2])}. Take their average.`] }; }
  if (kind === 'mode') { const seen = new Map(); for (const e of order) seen.set(text(e), (seen.get(text(e)) ?? 0) + 1); const top = Math.max(...seen.values()); if (top === 1) return { text: 'There is no mode, because every number comes only once.' }; const m = [...seen].filter(([, k]) => k === top).map(([k]) => k); return { v: m.length === 1 ? order.find((e) => text(e) === m[0]) : null, text: `Mode = ${m.join(' and ')}`, steps: [`It comes ${top} times, more than any other.`] }; }
  if (kind === 'range') { const r = sub(order.at(-1), order[0]); return { v: r, text: `Range = ${withDecimal(r)}`, steps: [`Biggest minus smallest: ${text(order.at(-1))} − ${text(order[0])}`] }; }
  const squares = sumOf(list.map((e) => pow(sub(e, mean), num(2)))); const varAll = simplify(div(squares, num(n))); const varSome = simplify(div(squares, num(n - 1)));
  const show = (v) => withDecimal(kind === 'variance' ? v : simplify(sqrt(v)));
  return { v: kind === 'variance' ? varAll : simplify(sqrt(varAll)), text: `${kind === 'variance' ? 'Variance' : 'Standard deviation'} = ${show(varAll)}`, steps: [`The average is ${withDecimal(mean)}.`, `Take each number's distance from the average, square it, and add: ${withDecimal(simplify(squares))}`, `Divide by ${n}${kind === 'variance' ? '' : ' and take the square root'}.`, `If these numbers are only a sample, divide by ${n - 1} instead, which gives ${show(varSome)}.`] };
}

const wholes = (list) => list.map((e) => asRat(simplify(e))).every((r) => r && isInt(r) && r.n > 0n) && list.map((e) => asRat(simplify(e)).n);
export const primeText = (n) => (primes(n).map(([p, k]) => (k > 1 ? `${p}${up(k)}` : `${p}`)).join(' × '));
export function common(kind, list) {
  const l = wholes(list); if (!l) return null;
  const h = l.reduce((a, b) => gcd(a, b)); const m = l.reduce((a, b) => (a / gcd(a, b)) * b);
  const steps = l.length <= 4 && l.every((n) => n < 10n ** 9n) ? l.map((n) => `${n} = ${primeText(n) || 1}`) : [];
  return kind === 'hcf' ? { v: num(h), text: `HCF of ${l.join(', ')} = ${grouped(h)}`, steps: [...steps, 'Multiply the primes they all share.'] } : { v: num(m), text: `LCM of ${l.join(', ')} = ${grouped(m)}`, steps: [...steps, 'Multiply every prime, each as often as it comes in any one of them.'] };
}
export function isPrime(n) { const f = primes(n); return f.length === 1 && f[0][1] === 1; }
export const divisors = (n) => { let out = [1n]; for (const [p, k] of primes(n)) { const had = out; out = []; for (let i = 0, q = 1n; i <= k; i += 1, q *= p) for (const d of had) out.push(d * q); } return out.sort((a, b) => (a < b ? -1 : 1)); };

// 2, 5, 8 ... adding the same each time, or 2, 6, 18 ... multiplying by the same
export function sequence(list) {
  if (list.length < 3) return null;
  const d = sub(list[1], list[0]); if (list.every((e, i) => !i || text(sub(e, list[i - 1])) === text(d))) return { kind: 'add', a: list[0], d, term: (n) => add(list[0], mul(num(n - 1), d)), sum: (n) => simplify(mul(num(n, 2), add(mul(num(2), list[0]), mul(num(n - 1), d)))) };
  if (list.some(isZero)) return null;
  const r = simplify(div(list[1], list[0])); if (list.every((e, i) => !i || text(simplify(div(e, list[i - 1]))) === text(r))) return { kind: 'times', a: list[0], d: r, term: (n) => simplify(mul(list[0], pow(r, num(n - 1)))), sum: (n) => simplify(div(mul(list[0], sub(pow(r, num(n)), num(1))), sub(r, num(1)))), forever: Math.abs(value(r)) < 1 ? simplify(div(list[0], sub(num(1), r))) : null };
  const steps = list.slice(1).map((e, i) => sub(e, list[i])); const second = steps.length > 2 && steps.slice(1).map((e, i) => sub(e, steps[i]));
  if (second && second.every((e) => text(e) === text(second[0]))) { const a2 = div(second[0], num(2)); return { kind: 'square', a: list[0], d: second[0], steps, term: (n) => simplify(add(list[0], mul(num(n - 1), steps[0]), mul(num(n - 1), num(n - 2), a2))) }; }
  if (list.length > 3 && list.slice(2).every((e, i) => text(e) === text(add(list[i], list[i + 1])))) return { kind: 'pair', a: list[0], term: (n) => { const l = [...list]; while (l.length < n) l.push(add(l.at(-1), l.at(-2))); return l[n - 1]; } };
  return null;
}

// ---------- matrices ----------

export function matrix(s) { // [[1,2],[3,4]], [1 2; 3 4]
  const clean = s.trim(); const rows = /^\[\s*\[/.test(clean) ? [...clean.slice(1, -1).matchAll(/\[([^[\]]*)\]/g)].map((m) => m[1]) : /^\[.*;.*\]$/s.test(clean) ? clean.slice(1, -1).split(';') : null;
  const m = rows?.map((r) => r.trim().split(r.includes(',') ? /\s*,\s*/ : /\s+/).map((c) => read(c)));
  return m?.length && m.every((r) => r.length === m[0].length && r.every(Boolean)) ? m : null;
}
export function determinant(m) {
  if (m.some((r) => r.length !== m.length) || m.length > 5) return null;
  if (m.length === 1) return m[0][0];
  return simplify(add(...m[0].map((c, j) => (isZero(c) ? ZERO : mul(num(j % 2 ? -1 : 1), c, determinant(m.slice(1).map((r) => r.filter((_, k) => k !== j))))))));
}
export function inverse(m) {
  const d = determinant(m); if (!d) return null; if (isZero(d)) return { none: true };
  if (m.length === 1) return { m: [[pow(m[0][0], num(-1))]], d };
  return { d, m: m.map((r, i) => r.map((_, j) => simplify(div(mul(num((i + j) % 2 ? -1 : 1), determinant(m.filter((__, a) => a !== j).map((row) => row.filter((___, b) => b !== i)))), d)))) };
}
export const product = (a, b) => (a[0].length === b.length ? a.map((r) => b[0].map((_, j) => simplify(add(...r.map((c, k) => mul(c, b[k][j])))))) : null);
export const matrixText = (m) => m.map((r) => `[ ${r.map((e) => text(e)).join('   ')} ]`).join('\n');
