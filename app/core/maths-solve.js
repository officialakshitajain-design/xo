// Simplifies, factors and solves, with steps. Every solution is put back into the question before it is given.

import { add, asRat, content, decimal, div, E, factors, fn, fromPoly, HALF, isInt, isZero, letters, mul, neg, num, ONE, over, PI, poly, polyDivide, pow, primes, put, rAdd, rat, ratPoly, rCmp, rDiv, rMul, rNeg, rNum, same, scale, simplify, sqrt, sub, swap, sym, terms, text, toExpr, value, withDecimal, ZERO } from './maths-exact.js';

const attempt = (f) => { try { return f(); } catch (error) { if (error instanceof TypeError || error instanceof ReferenceError) throw error; return null; } };
const near = (a, b) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));

// ---------- factoring ----------

const wholePoly = (p) => { let d = 1n; for (const c of p) d *= c.d; let list = p.map((c) => (c.n * d) / c.d); let g = 0n; for (const n of list) { let a = n < 0n ? -n : n; let b = g; while (b) [a, b] = [b, a % b]; g = a; } if (g > 1n) list = list.map((n) => n / g); if (list.at(-1) < 0n) list = list.map((n) => -n); return list; };
const at = (p, x) => p.reduceRight((s, c) => rAdd(rMul(s, x), c), rat(0));
const divisors = (n) => { n = n < 0n ? -n : n; let out = [1n]; for (const [p, k] of primes(n)) { const had = out; out = []; let q = 1n; for (let i = 0; i <= k; i += 1) { for (const d of had) out.push(d * q); q *= p; } if (out.length > 400) return out.slice(0, 400); } return out.sort((a, b) => (a < b ? -1 : 1)); };

// Splits a polynomial with plain numbers into parts that cannot be split further, as far as whole numbers can do it.
export function splitPoly(p) {
  let rest = wholePoly(p).map((n) => rat(n));
  const out = [];
  while (rest.length > 1 && !rest[0].n) { out.push([rat(0), rat(1)]); rest = rest.slice(1); }
  let found = true;
  while (found && rest.length > 3) {
    found = false;
    const w = wholePoly(rest);
    search: for (const a of divisors(w[0])) for (const b of divisors(w.at(-1))) for (const s of [1n, -1n]) {
      const r = rat(a * s, b);
      if (!at(rest, r).n) { const f = [rat(-r.n), rat(r.d)]; out.push(f); rest = wholePoly(polyDivide(rest, f)[0]).map((n) => rat(n)); found = true; break search; }
    }
  }
  // four or more: try a pair with a square in it
  while (rest.length > 4) {
    const w = wholePoly(rest); let hit = null; let tries = 0;
    outer: for (const a of divisors(w.at(-1))) for (const c0 of divisors(w[0])) for (const s of [1n, -1n]) for (let b = -30n; b <= 30n; b += 1n) {
      if ((tries += 1) > 40000) break outer;
      const f = [rat(c0 * s), rat(b), rat(a)];
      const [q, left] = polyDivide(rest, f);
      if (!left.length && q.every(isInt)) { hit = [f, q]; break outer; }
    }
    if (!hit) break;
    out.push(hit[0]); rest = hit[1];
  }
  if (rest.length === 3) {
    const [c, b, a] = wholePoly(rest); const under = b * b - 4n * a * c;
    const r = under >= 0n && asRat(sqrt(num(under)));
    if (r && isInt(r)) { for (const x of [rat(-b + r.n, 2n * a), rat(-b - r.n, 2n * a)]) out.push([rat(-x.n), rat(x.d)]); rest = [rat(1)]; }
  }
  if (rest.length > 1) out.push(rest);
  return out;
}

const power = (s, k) => (k > 1 ? `${s}${String(k).replace(/./g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c])}` : s);
export function factor(e) {
  const names = [...letters(e)];
  const [c, rest] = content(e);
  if (rest.terms.size < 2 || !names.length) return null;
  let list = null;
  const x = names[0];
  const group = (parts) => { const seen = new Map(); for (const f of parts) { const s = text(f); seen.set(s, [f, (seen.get(s)?.[1] ?? 0) + 1]); } return [...seen.values()]; };
  if (letters(rest).size === 1) { const [only] = letters(rest); const p = ratPoly(rest, only); if (p) list = splitPoly(p).map((f) => toExpr(f, only)); }
  if (letters(rest).size === 2) {
    // the same power in every term, such as x² − y²: solve it for y = 1
    const [a, b] = [...letters(rest)].sort(); const p = poly(rest, a);
    const n = p && p.length - 1;
    const plain = p?.map((k, i) => { const q = isZero(k) ? rat(0) : asRat(div(k, pow(sym(b), num(n - i)))); return q; });
    if (plain?.every(Boolean)) list = splitPoly(plain).map((f) => add(...f.map((k, i) => mul(num(k), pow(sym(a), num(i)), pow(sym(b), num(f.length - 1 - i))))));
  }
  if (!list) { // by grouping: x is only to the first power
    const p = poly(rest, x); if (p?.length === 2) { const g = attempt(() => content(p[1])); const q = g && attempt(() => simplify(div(p[0], g[1]))); if (q && q.terms.size === 1 && g[1].terms.size > 1) list = [g[1], add(mul(g[0], sym(x)), q)]; }
  }
  if (!list) list = [rest];
  const back = mul(c, ...list);
  const extra = attempt(() => asRat(simplify(div(e, back))));
  if (!extra) return null;
  const front = mul(c, num(extra));
  const parts = group(list);
  const lead = same(front, ONE) ? '' : same(front, num(-1)) ? '−' : text(front);
  const shown = parts.map(([f, k]) => (f.terms.size > 1 ? power(`(${text(f)})`, k) : power(text(f), k))).sort((m, n) => m.length - n.length);
  return { text: lead + shown.join(''), changed: parts.length > 1 || lead !== '' || parts[0][1] > 1, parts };
}

// ---------- equations ----------

const sorted = (list) => [...list].sort((a, b) => value(a.x ?? a) - value(b.x ?? b));

// All real solutions of e = 0 in x: { exact: [expressions], about: [numbers], steps, all, waves }
// `waves` holds the step between repeats of a trig answer.
export function roots(e, x, depth = 0) {
  if (depth > 6) return null;
  const [top] = over(e);
  const [, clean] = isZero(top) ? [ONE, top] : content(top);
  const out = { exact: [], about: [], steps: [] };
  if (isZero(top)) return { ...out, all: true };
  if (!letters(top).has(x)) return out;
  const push = (r) => { if (!out.exact.some((y) => same(y, r))) out.exact.push(r); };
  const [c] = content(top);
  for (const f of factors(c).slice(1)) if (f.base && letters(f.base).has(x) && f.p.n > 0n) {
    if (same(f.base, sym(x))) push(ZERO); else merge(out, f.atom.k === 'sum' ? roots(f.base, x, depth + 1) : viaKernel(f.base, x, depth + 1), push);
  }
  if (!letters(clean).has(x)) return out;
  const p = poly(clean, x);
  const got = p ? polyRoots(p, x, clean) : viaKernel(clean, x, depth);
  if (!got) return null;
  merge(out, got, push);
  return out;
}
function merge(out, more, push) { if (!more) return; more.exact.forEach(push); out.about.push(...more.about); out.steps.push(...more.steps); if (more.wave) out.wave = more.wave; if (more.unsure) out.unsure = true; if (more.complex) out.complex = more.complex; }

export function quadratic(a, b, c) { const d = simplify(sub(mul(b, b), mul(num(4), a, c))); return d; }
function polyRoots(p, x, whole) {
  const out = { exact: [], about: [], steps: [] };
  if (p.length === 1) return out;
  if (p.length === 2) { out.exact.push(simplify(neg(div(p[0], p[1])))); return out; }
  const plain = p.map(asRat);
  if (plain.every(Boolean)) {
    const parts = splitPoly(plain);
    if (parts.length > 1) { const f = factor(whole); if (f) out.steps.push(`Factor it: ${f.text} = 0`, 'A product is 0 only when one of its parts is 0.'); }
    for (const f of parts) {
      if (f.length === 2) out.exact.push(num(rDiv(rNeg(f[0]), f[1])));
      else if (f.length === 3) { const q = second(...[2, 1, 0].map((i) => num(f[i])), x); out.exact.push(...q.exact); if (parts.length === 1 || q.complex) out.steps.push(...q.steps); if (q.complex) out.complex = q.complex; } else out.about.push(...higher(f, x, out));
    }
    out.exact = out.exact.filter((r, i, l) => l.findIndex((y) => same(y, r)) === i);
    return out;
  }
  if (p.length === 3) return second(p[2], p[1], p[0], x);
  if (p.every((k, i) => i === 0 || i === p.length - 1 || isZero(k))) { const r = attempt(() => pow(neg(div(p[0], p.at(-1))), num(1, p.length - 1))); if (r) { out.exact.push(r); if (p.length % 2) out.exact.push(neg(r)); return out; } }
  return null;
}
function second(a, b, c, x) {
  const d = quadratic(a, b, c); const out = { exact: [], about: [], steps: [] };
  const v = letters(d).size ? 1 : value(d);
  const bottom = mul(num(2), a);
  if (isZero(b)) { const r = simplify(neg(div(c, a))); out.steps.push(`${x}² = ${text(r)}`); if (value(r) >= 0 || letters(r).size) { const s = sqrt(r); out.exact.push(...(isZero(s) ? [s] : [s, neg(s)])); } else out.complex = `${x} = ±${rootOf(neg(r))}i`; return out; }
  out.steps.push(`Use ${x} = (−b ± √(b² − 4ac)) / 2a, with a = ${text(a)}, b = ${text(b)}, c = ${text(c)}.`, `b² − 4ac = ${text(d)}`);
  if (v < 0) { const m = simplify(neg(div(b, bottom))); const s = attempt(() => simplify(div(sqrt(neg(d)), bottom))); if (s) out.complex = `${x} = ${isZero(m) ? '' : `${text(m)} `}± ${same(s, ONE) ? '' : s.terms.size > 1 ? `(${text(s)})` : bracket(text(value(s) < 0 ? neg(s) : s))}i`; return out; }
  const s = sqrt(d);
  out.exact.push(...(isZero(s) ? [simplify(neg(div(b, bottom)))] : [simplify(div(sub(neg(b), s), bottom)), simplify(div(add(neg(b), s), bottom))]));
  return out;
}
const bracket = (s) => (s.includes('/') ? `(${s})` : s);
const rootOf = (r) => { const s = text(sqrt(r)); return s === '1' ? '' : s; };
function higher(f, x, out) {
  // x⁴ − 5x² + 3: a square in disguise
  const n = f.length - 1;
  for (const k of [6, 5, 4, 3, 2]) if (n % k === 0 && f.every((c, i) => i % k === 0 || !c.n)) {
    const inner = polyRoots(f.filter((_, i) => i % k === 0).map((c) => num(c)), 't', ZERO);
    if (inner) { for (const t of inner.exact) { const r = attempt(() => pow(t, num(1, k))); if (r) { out.exact.push(r); if (k % 2 === 0 && !isZero(r)) out.exact.push(neg(r)); } } return inner.about.filter((t) => t >= 0 || k % 2).flatMap((t) => (k % 2 ? [Math.cbrt(t)] : [t ** (1 / k), -(t ** (1 / k))])); }
  }
  // no exact form: every real root to many places, found between the turning points
  const g = f.map(rNum); const at0 = (v) => g.reduceRight((s, c) => s * v + c, 0);
  const slope = f.slice(1).map((c, i) => rMul(c, rat(i + 1)));
  const turning = (slope.length > 1 ? (() => { const o = { exact: [], about: [] }; const list = slope.length === 2 ? [-rNum(slope[0]) / rNum(slope[1])] : higherNumbers(slope); return [...list, ...o.about]; })() : []);
  const far = 1 + Math.max(...g.map((c) => Math.abs(c / g.at(-1))));
  const marks = [-far, ...turning.sort((a, b) => a - b), far];
  const list = [];
  for (let i = 0; i + 1 < marks.length; i += 1) { const r = between(at0, marks[i], marks[i + 1]); if (r !== null && !list.some((y) => near(y, r))) list.push(r); }
  return list;
}
const higherNumbers = (p) => { const o = { exact: [] }; const list = p.length === 3 ? (() => { const [c, b, a] = p.map(rNum); const d = b * b - 4 * a * c; return d < 0 ? [] : [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)]; })() : higher(p, 'x', o); return [...list, ...o.exact.map((r) => value(r))]; };
export function between(f, a, b) {
  let fa = f(a); const fb = f(b);
  if (fa === 0) return a; if (fb === 0) return b;
  if (!Number.isFinite(fa) || !Number.isFinite(fb) || fa * fb > 0) return null;
  for (let i = 0; i < 200 && b - a > 1e-15 * Math.max(1, Math.abs(a)); i += 1) { const m = (a + b) / 2; const fm = f(m); if (fm === 0) return m; if (fa * fm < 0) b = m; else { a = m; fa = fm; } }
  return (a + b) / 2;
}

// The atoms in e that hold x, such as sin x, √(x + 1), 2^x or x itself.
function kernels(e, x) { const seen = new Map(); for (const t of terms(e)) for (const f of factors(t).slice(1)) if (letters(f.base).has(x)) { const had = seen.get(f.atom.key); if (!had) seen.set(f.atom.key, { ...f, ps: [f.p] }); else had.ps.push(f.p); } return [...seen.values()]; }

function viaKernel(e, x, depth) {
  const out = { exact: [], about: [], steps: [] };
  let list = kernels(e, x);
  // sin² and cos together: write everything with one of them
  if (list.length === 2 && list.every((k) => ['sin', 'cos'].includes(k.atom.name)) && same(list[0].atom.arg, list[1].atom.arg)) {
    for (const [from, to] of [['sin', 'cos'], ['cos', 'sin']]) { const one = simplify(swap(e, (a, p) => (a.name === from && isInt(p) && p.n % 2n === 0n && p.n > 0n ? pow(sub(ONE, pow(fn(to, a.arg), num(2))), num(p.n / 2n)) : null))); if (kernels(one, x).length === 1) return viaKernel(one, x, depth + 1); }
    const p = poly(swap(e, (a) => (a.name === 'sin' ? sym('ś') : null)), 'ś'); // a sin + b cos = 0
    const arg = list[0].atom.arg; const s = fn('sin', arg); const c = fn('cos', arg);
    if (p?.length === 2 && kernels(p[1], x).length === 0) { const q = attempt(() => div(p[0], c)); if (q && !letters(simplify(q)).has(x)) return viaKernel(add(fn('tan', arg), div(simplify(q), p[1])), x, depth + 1); const k = poly(swap(p[0], (a) => (a.name === 'cos' ? sym('ś') : null)), 'ś');
      if (k?.length === 2 && !letters(k[1]).has(x) && !letters(k[0]).has(x)) { const A = p[1]; const B = k[1]; const R = sqrt(add(mul(A, A), mul(B, B))); const turn = attempt(() => scaleAngle(A, B)); if (turn) { out.steps.push(`Write it as ${text(R)} sin(${text(add(arg, turn))}) = ${text(neg(k[0]))}`); const more = viaKernel(add(fn('sin', add(arg, turn)), div(k[0], R)), x, depth + 1); if (more) { merge(out, more, (r) => out.exact.push(r)); return out; } } } }
  }
  // sin 2x with sin x or cos x
  if (list.length > 1 && list.every((k) => k.atom.k === 'fn' || k.atom.k === 'sym')) {
    const wide = attempt(() => simplify(swap(e, (a, p) => { const half = a.k === 'fn' && a.arg.terms.size === 1 && scale(a.arg, HALF); if (!half || !list.some((k) => k.atom.k === 'fn' && same(k.atom.arg, half))) return null; const one = a.name === 'sin' ? mul(num(2), fn('sin', half), fn('cos', half)) : a.name === 'cos' ? (list.some((k) => k.atom.name === 'sin' && same(k.atom.arg, half)) ? sub(ONE, mul(num(2), pow(fn('sin', half), num(2)))) : sub(mul(num(2), pow(fn('cos', half), num(2))), ONE)) : null; return one && pow(one, num(p)); })));
    if (wide && !same(wide, e)) return roots(wide, x, depth + 1);
  }
  // ln x + ln(x + 2) = 3
  if (list.length > 1 && list.every((k) => k.atom.name === 'ln' && k.ps.every((p) => rCmp(p, rat(1)) === 0))) {
    let inside = ONE; let rest = e;
    for (const k of list) { const p = poly(swap(e, (a) => (a.key === k.atom.key ? sym('ś') : null)), 'ś'); const c = asRat(p[1]); if (!c || !isInt(c)) return null; inside = mul(inside, pow(k.atom.arg, num(c))); rest = sub(rest, mul(num(c), k.e)); }
    out.steps.push(`Put the logs together: ln(${text(inside)}) = ${text(neg(rest))}`);
    const more = attempt(() => roots(sub(inside, pow(E, neg(rest))), x, depth + 1));
    if (!more) return null; merge(out, more, (r) => out.exact.push(r)); return out;
  }
  const waves = list.filter((k) => k.atom.k === 'exp');
  // 81^(2x) = 27^(3x − 4): one power divided by the other is 1
  if (waves.length === list.length && waves.length > 1 && terms(e).length === 2) {
    const [a, b] = terms(e); let one = attempt(() => simplify(neg(div(a, b)))); let only = one && kernels(one, x);
    if (only?.length === 1 && only[0].atom.k === 'exp' && value(only[0].atom.up, { [x]: 1 }) < value(only[0].atom.up, { [x]: 0 })) { one = attempt(() => simplify(pow(one, num(-1)))) ?? one; only = kernels(one, x); }
    if (only?.length === 1 && only[0].atom.k === 'exp') { const more = attempt(() => { const rest = simplify(div(one, only[0].e)); return letters(rest).has(x) ? roots(sub(one, ONE), x, depth + 1) : roots(sub(only[0].e, pow(rest, num(-1))), x, depth + 1); }); if (more) { out.steps.push('Bring the powers to one side.'); merge(out, more, (r) => out.exact.push(r)); return out; } }
  }
  // 4^x − 2^x: the smaller exponent is the letter
  if (waves.length === list.length && waves.length > 1 && waves.every((k) => same(k.atom.base, waves[0].atom.base))) {
    const least = waves.reduce((m, k) => (Math.abs(value(k.atom.up, { [x]: 1 })) < Math.abs(value(m.atom.up, { [x]: 1 })) ? k : m));
    const ks = waves.map((k) => asRat(attempt(() => simplify(div(k.atom.up, least.atom.up))) ?? sym('?')));
    if (ks.every((k) => k && isInt(k))) { const t = sym('t'); const inT = swap(e, (a, p) => { const i = waves.findIndex((k) => k.atom.key === a.key); return i < 0 ? null : pow(t, num(rMul(ks[i], p))); }); out.steps.push(`Let t = ${text(least.e)}. Then ${text(over(inT)[0])} = 0`); return fromT(inT, least, x, out, depth); }
  }
  if (list.length === 1) {
    const k = list[0];
    if (k.atom.k === 'sym') { const low = k.ps.reduce((d, p) => (d * p.d) / g(d, p.d), 1n); const inT = swap(e, (a, p) => (a.key === k.atom.key ? pow(sym('t'), num(rMul(p, rat(low)))) : null)); const r = roots(inT, 't', depth + 1); if (!r) return null; for (const t of r.exact) if (value(t) >= 0 || low % 2n) out.exact.push(simplify(pow(t, num(low)))); for (const t of r.about) if (t >= 0 || low % 2n) out.about.push(t ** Number(low)); return out; }
    const low = k.ps.reduce((d, p) => (d * p.d) / g(d, p.d), 1n);
    if (k.atom.k === 'sum') { // √(x + 1) = 3
      const inT = swap(e, (a, p) => (a.key === k.atom.key ? pow(sym('t'), num(rMul(p, rat(low)))) : null)); const r = roots(inT, 't', depth + 1); if (!r) return null;
      for (const t of r.exact) { if (low % 2n === 0n && value(t) < 0) continue; const more = roots(sub(k.atom.e, pow(t, num(low))), x, depth + 1); if (!more) out.unsure = true; if (more) { out.steps.push(`${low === 2n ? '√' : ''}(${text(k.atom.e)})${low === 2n ? '' : ` ^(1/${low})`} = ${text(t)}, so ${text(k.atom.e)} = ${text(pow(t, num(low)))}`); merge(out, more, (y) => out.exact.push(y)); } }
      return out;
    }
    const t = sym('t');
    return fromT(swap(e, (a, p) => (a.key === k.atom.key ? pow(t, num(p)) : null)), k, x, out, depth);
  }
  // one square root and other things: leave it alone on one side and square
  const root = list.find((k) => k.ps.every((p) => p.d === 2n) && (k.atom.k === 'sum' || k.atom.k === 'sym'));
  if (root) {
    const p = poly(swap(e, (a, q) => (a.key === root.atom.key && q.d === 2n ? mul(sym('ś'), pow(root.base, num(rAdd(q, rat(-1, 2))))) : null)), 'ś');
    if (p?.length === 2) { out.steps.push(`Leave the root alone and square both sides: ${text(simplify(mul(p[1], p[1], root.base)))} = ${text(simplify(mul(p[0], p[0])))}`); const more = attempt(() => roots(sub(mul(p[1], p[1], root.base), mul(p[0], p[0])), x, depth + 1)); if (more) { merge(out, more, (r) => out.exact.push(r)); return out; } }
  }
  const bars = list.find((k) => k.atom.name === 'abs');
  if (bars) { for (const s of [1, -1]) { const more = attempt(() => roots(swap(e, (a, p) => (a.key === bars.atom.key ? pow(scale(a.arg, rat(s)), num(p)) : null)), x, depth + 1)); if (!more) return null; merge(out, more, (r) => { if (!out.exact.some((y) => same(y, r))) out.exact.push(r); }); } return out; }
  return null;
}
const g = (a, b) => (b ? g(b, a % b) : a);
const scaleAngle = (A, B) => { const q = div(B, A); const a = fn('atan', q); return value(A) > 0 ? a : add(a, PI); };

function fromT(inT, k, x, out, depth) {
  const r = roots(inT, 't', depth + 1);
  if (!r) return null;
  const a = k.atom;
  const go = (inner, target) => { const more = attempt(() => roots(sub(inner, target), x, depth + 1)); if (!more) out.unsure = true; if (more) merge(out, more, (y) => { if (!out.exact.some((z) => same(z, y))) out.exact.push(y); }); };
  for (const t of [...r.exact]) {
    const v = value(t);
    if (a.k === 'exp') { if (v <= 0) continue; out.steps.push(`${text(k.e)} = ${text(t)}`); const g0 = attempt(() => logTo(t, a.base)); if (g0) go(a.up, g0); else out.unsure = true; } else if (a.name === 'abs') { if (v < 0) continue; go(a.arg, t); if (v > 0) go(a.arg, neg(t)); } else if (a.name === 'ln') { out.steps.push(`${text(k.e)} = ${text(t)}, so ${text(a.arg)} = ${text(pow(E, t))}`); go(a.arg, pow(E, t)); } else if (['sin', 'cos', 'tan'].includes(a.name)) {
      if (a.name !== 'tan' && Math.abs(v) > 1 + 1e-12) continue;
      out.steps.push(`${text(k.e)} = ${text(t)}`);
      const p = poly(a.arg, x); if (p?.length !== 2) return null;
      const turn = a.name === 'tan' ? PI : mul(num(2), PI); const wave = simplify(div(turn, p[1])); out.wave = value(wave) < 0 ? neg(wave) : wave;
      const base = fn(`a${a.name}`, t);
      for (const angle of a.name === 'tan' ? [base] : a.name === 'cos' ? [base, neg(base)] : [base, sub(PI, base)]) go(a.arg, angle);
    } else if (['asin', 'acos', 'atan'].includes(a.name)) go(a.arg, fn(a.name.slice(1), t)); else return null;
  }
  for (const t of r.about) if (a.k === 'exp' && t > 0) { const p = poly(a.up, x); if (p?.length === 2) out.about.push((Math.log(t) / Math.log(value(a.base)) - value(p[0])) / value(p[1])); }
  return out;
}
// 2^216 is 216 twos: count them before trying to take it apart
const whole = (t, base) => { const [a, b] = [asRat(t), asRat(base)]; if (!a || !b || (a.d !== 1n && a.n !== 1n) || b.d !== 1n || b.n < 2n || a.n < 1n) return null; if (a.d !== 1n) { const up = whole(num(a.d), base); return up && neg(up); } let n = a.n; let k = 0n; while (n > 1n && n % b.n === 0n) { n /= b.n; k += 1n; } return n === 1n ? num(k) : null; };
const logTo = (t, base) => whole(t, base) ?? simplify(div(fn('ln', t), fn('ln', base)));

// Solves a list of signs and sides. Gives { lines, answer, values } or null.
export function solveOne({ left, right }, x) {
  const e = sub(left, right);
  const f = (v) => value(left, { [x]: v }) - value(right, { [x]: v });
  const size = (v) => Math.max(1, Math.abs(value(left, { [x]: v })), Math.abs(value(right, { [x]: v })));
  const got = attempt(() => roots(e, x));
  const steps = got?.steps ?? [];
  if ((got?.unsure || (!got?.steps?.length && !got?.complex && letters(e).size === 1 && !poly(over(e)[0], x))) && !got?.exact?.length && got) return null;
  if (got?.all) return { all: true, steps };
  const others = letters(e).size > 1;
  if (!got) {
    if (others) return null;
    const list = scan(f);
    return list.length ? { exact: [], about: list, steps, partly: true } : null;
  }
  if (others) return { ...got, steps };
  const fits = (v) => { const y = f(v); return Number.isFinite(y) && Math.abs(y) < 1e-6 * size(v); };
  const exact = sorted(got.exact.filter((r) => fits(value(r)))); const about = got.about.filter(fits);
  const dropped = got.exact.length - exact.length;
  if (got.wave && exact.length) return { ...inOneTurn(exact, got.wave), steps, dropped };
  return { exact, about, steps, dropped, complex: exact.length || about.length ? null : got.complex, also: got.complex };
}
// Trig answers between 0 and 360 degrees, and the step after which they repeat.
function inOneTurn(exact, wave) {
  const w = value(wave); const base = [];
  for (const r of exact) { const k = Math.floor(value(r) / w + 1e-9); const s = simplify(sub(r, scale(wave, rat(k)))); if (!base.some((y) => near(value(y), value(s)))) base.push(s); }
  return { exact: sorted(base), about: [], wave };
}
function scan(f) {
  const out = []; const hit = (r) => { if (r !== null && Math.abs(f(r)) < 1e-7 && !out.some((y) => near(y, r))) out.push(r); };
  let a = -60; let fa = f(a);
  for (let i = 1; i <= 24000; i += 1) { const b = -60 + i / 200; const fb = f(b); if (Number.isFinite(fa) && Number.isFinite(fb) && fa * fb <= 0) hit(between(f, a, b)); a = b; fa = fb; }
  return out.length > 6 ? [] : out;
}

// Two or more equations. Straight ones by taking letters out one at a time, others by putting one into the other.
export function solveMany(list, names) {
  const es = list.map(({ left, right }) => over(sub(left, right))[0]);
  const rows = es.map((e) => { const row = []; let rest = e; for (const n of names) { const p = poly(rest, n); if (!p || p.length > 2 || (p[1] && names.some((m) => letters(p[1]).has(m)))) return null; row.push(p[1] ?? ZERO); rest = p[0] ?? ZERO; } return [...row, neg(rest)]; });
  if (rows.every(Boolean)) {
    const m = rows; let r = 0; const lead = [];
    for (let c = 0; c < names.length && r < m.length; c += 1) {
      const p = m.findIndex((row, i) => i >= r && !isZero(simplify(row[c]))); if (p < 0) continue;
      [m[r], m[p]] = [m[p], m[r]];
      const inv = pow(m[r][c], num(-1)); m[r] = m[r].map((v) => simplify(mul(v, inv)));
      for (let i = 0; i < m.length; i += 1) if (i !== r && !isZero(m[i][c])) { const k = m[i][c]; m[i] = m[i].map((v, j) => simplify(sub(v, mul(k, m[r][j])))); }
      lead.push(c); r += 1;
    }
    if (m.slice(r).some((row) => !isZero(row.at(-1)))) return { none: true };
    if (r < names.length) return { many: true };
    return { sets: [Object.fromEntries(names.map((n, i) => [n, m[i].at(-1)]))], straight: true };
  }
  if (names.length !== 2 || es.length !== 2) return null;
  for (const [i, j] of [[0, 1], [1, 0]]) for (const [y, x] of [[names[1], names[0]], names]) {
    const p = poly(es[i], y); if (p?.length !== 2) continue;
    const expr = simplify(neg(div(p[0], p[1]))); const inX = attempt(() => simplify(put(es[j], y, expr))); if (!inX) continue;
    const got = attempt(() => roots(inX, x)); if (!got || got.all || got.about.length) continue;
    const sets = got.exact.map((r) => ({ [x]: r, [y]: attempt(() => simplify(put(expr, x, r))) })).filter((s) => s[y] && list.every((q) => near(value(q.left, nums(s)), value(q.right, nums(s)))));
    return sets.length ? { sets, put: `${y} = ${text(expr)}` } : { none: true };
  }
  // x² + y² = 25 and x² − y² = 7: add and subtract
  const sq = (e) => { const out = [ZERO, ZERO, ZERO]; for (const t of terms(e)) { const k = names.findIndex((n) => letters(t).has(n)); if (k < 0) out[2] = add(out[2], t); else { const c = attempt(() => div(t, pow(sym(names[k]), num(2)))); if (!c || letters(c).size) return null; out[k] = add(out[k], c); } } return out; };
  const [a, b] = es.map(sq);
  if (a && b) { const d = sub(mul(a[0], b[1]), mul(a[1], b[0])); if (isZero(d)) return null; const X = div(sub(mul(a[1], b[2]), mul(b[1], a[2])), d); const Y = div(sub(mul(b[0], a[2]), mul(a[0], b[2])), d); if (value(X) < 0 || value(Y) < 0) return { none: true }; const u = sqrt(X); const w = sqrt(Y); return { sets: [[u, w], [u, neg(w)], [neg(u), w], [neg(u), neg(w)]].filter((s, i, l) => l.findIndex((q) => same(q[0], s[0]) && same(q[1], s[1])) === i).map((s) => ({ [names[0]]: s[0], [names[1]]: s[1] })) }; }
  return null;
}
const nums = (s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, value(v)]));

// x² − 5x + 6 < 0 -> the parts of the number line where it holds.
export function inequality(list, x) {
  const holds = (v) => list.every(({ left, sign, right }) => { const d = value(left, { [x]: v }) - value(right, { [x]: v }); return Number.isFinite(d) && (sign === '<' ? d < -1e-9 : sign === '>' ? d > 1e-9 : sign === '≤' ? d <= 1e-9 : d >= -1e-9); });
  const marks = [];
  for (const { left, right } of list) {
    const e = sub(left, right); const got = attempt(() => roots(e, x)); if (!got || got.about.length || got.wave) return null;
    if (!got.all) marks.push(...got.exact);
    const [, bottom] = over(e); if (letters(bottom).has(x)) { const low = attempt(() => roots(bottom, x)); if (!low || low.about.length) return null; marks.push(...low.exact); }
    for (const k of kernels(e, x)) if (['ln', 'sum'].includes(k.atom.name ?? k.atom.k) || (k.atom.k === 'sym' && k.ps.some((p) => p.d > 1n))) { const inside = k.atom.arg ?? k.atom.e ?? sym(x); const low = attempt(() => roots(inside, x)); if (!low || low.about.length) return null; marks.push(...low.exact); }
    if (kernels(e, x).some((k) => ['sin', 'cos', 'tan'].includes(k.atom.name))) return null;
  }
  const cuts = sorted(marks).filter((m, i, l) => i === 0 || !near(value(m), value(l[i - 1])));
  const v = cuts.map((c) => value(c)); const spots = v.length ? [v[0] - 1, ...v.slice(1).map((b, i) => (v[i] + b) / 2), v.at(-1) + 1] : [0.5];
  const inside = spots.map(holds); const on = v.map(holds);
  const pieces = [];
  let from = inside[0] ? { at: null } : null;
  cuts.forEach((c, i) => {
    if (inside[i] && !(on[i] && inside[i + 1])) { pieces.push({ ...from, to: c, toIn: on[i] }); from = null; }
    if (!inside[i] && on[i] && !inside[i + 1]) pieces.push({ only: c });
    if (inside[i + 1] && !(inside[i] && on[i])) from = { at: c, fromIn: on[i] };
  });
  if (from) pieces.push({ ...from, to: null });
  return { pieces };
}
export const pieceText = (p, x) => { if (p.only) return `${x} = ${text(p.only)}`; if (!p.at && !p.to) return `every ${x}`; const a = p.at && text(p.at); const b = p.to && text(p.to); return a && b ? `${a} ${p.fromIn ? '≤' : '<'} ${x} ${p.toIn ? '≤' : '<'} ${b}` : a ? `${x} ${p.fromIn ? '≥' : '>'} ${a}` : `${x} ${p.toIn ? '≤' : '<'} ${b}`; };

export { attempt, decimal, near, withDecimal };
