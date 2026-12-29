// Derivatives, integrals, limits and highest points. A derivative is compared with a measured slope, and an integral
// with its own derivative, before XO shows it.

import { add, asRat, div, E, factors, fn, isInt, isZero, letters, mul, neg, num, ONE, over, PI, poly, polyDivide, pow, put, rat, ratPoly, rCmp, rDiv, rNeg, same, simplify, sqrt, sub, swap, sym, terms, text, toExpr, value, ZERO } from './maths-exact.js';
import { attempt, roots, splitPoly } from './maths-solve.js';

const TWO = num(2);
const has = (e, x) => letters(e).has(x);

// ---------- derivatives ----------

function atomSlope(f, x) { // of one atom to the first power
  const a = f.atom;
  if (a.k === 'sym') return a.name === x ? ONE : ZERO;
  if (a.k === 'sum') return slope(a.e, x);
  if (a.k === 'exp') return mul(pow(a.base, a.up), add(mul(slope(a.up, x), fn('ln', a.base)), has(a.base, x) ? mul(a.up, div(slope(a.base, x), a.base)) : ZERO));
  if (a.k !== 'fn') return ZERO;
  const u = a.arg; const d = slope(u, x);
  const outer = { sin: () => fn('cos', u), cos: () => neg(fn('sin', u)), tan: () => pow(fn('cos', u), num(-2)), ln: () => pow(u, num(-1)), asin: () => pow(sub(ONE, mul(u, u)), num(-1, 2)), acos: () => neg(pow(sub(ONE, mul(u, u)), num(-1, 2))), atan: () => pow(add(ONE, mul(u, u)), num(-1)), abs: () => div(u, fn('abs', u)) }[a.name];
  return mul(outer(), d);
}
export function slope(e, x) {
  if (!has(e, x)) return ZERO;
  return add(...terms(e).map((t) => {
    const [c, ...list] = factors(t);
    return mul(c, add(...list.map((f, i) => {
      if (!has(f.base, x)) return ZERO;
      const one = mul(num(f.p), pow(f.base, num(f.p.n - f.p.d, f.p.d)), atomSlope(f, x));
      return mul(one, ...list.filter((_, j) => j !== i).map((o) => o.e));
    })));
  }));
}
// Compares two expressions at some points. True when they agree wherever both have a value.
const SPOTS = [0.37, 1.23, 2.71, -0.61, -1.87, 0.083, 4.4, 0.92];
export function agree(a, b, x, list = SPOTS) {
  const env = Object.fromEntries([...letters(a), ...letters(b)].map((n, i) => [n, 1.31 + 0.37 * i]));
  let seen = 0;
  for (const v of list) { const p = value(a, { ...env, [x]: v }); const q = value(b, { ...env, [x]: v }); if (!Number.isFinite(p) || !Number.isFinite(q)) continue; if (Math.abs(p - q) > 1e-6 * Math.max(1, Math.abs(p))) return false; seen += 1; }
  return seen > 1;
}
export function derivative(e, x) {
  const d = simplify(slope(e, x));
  const h = 1e-5; const env = Object.fromEntries([...letters(e)].map((n, i) => [n, 1.31 + 0.37 * i]));
  for (const v of SPOTS) {
    const m = (value(e, { ...env, [x]: v + h }) - value(e, { ...env, [x]: v - h })) / (2 * h); const d0 = value(d, { ...env, [x]: v });
    if (Number.isFinite(m) && Number.isFinite(d0) && Math.abs(m - d0) > 1e-3 * Math.max(1, Math.abs(m), Math.abs(value(e, { ...env, [x]: v })))) return null;
  }
  return d;
}

// ---------- integrals ----------

const line = (u, x) => { const p = poly(u, x); return p?.length === 2 && !has(p[1], x) ? p[1] : null; }; // the number in front of x in ax + b
const sum = (list) => (list.every(Boolean) ? add(...list) : null);

function known(f, x) { // one atom with a power, whose inside is ax + b
  const a = f.atom; const p = f.p;
  if (a.k === 'sym') return rCmp(p, rat(-1)) === 0 ? fn('ln', fn('abs', sym(x))) : div(pow(sym(x), num(p.n + p.d, p.d)), num(p.n + p.d, p.d));
  const u = a.k === 'sum' ? a.e : a.k === 'exp' ? a.up : a.arg;
  const c = u && line(u, x);
  if (!c) return null;
  const n = isInt(p) ? Number(p.n) : null;
  if (a.k === 'sum') return div(rCmp(p, rat(-1)) === 0 ? fn('ln', fn('abs', u)) : div(pow(u, num(p.n + p.d, p.d)), num(p.n + p.d, p.d)), c);
  if (a.k === 'exp') return has(a.base, x) ? null : div(pow(a.base, mul(u, num(p))), mul(c, num(p), fn('ln', a.base)));
  const s = fn('sin', u); const k = fn('cos', u); const t = fn('tan', u);
  if (n === 1) {
    const got = { sin: () => neg(k), cos: () => s, tan: () => neg(fn('ln', fn('abs', k))), ln: () => sub(mul(u, fn('ln', u)), u), asin: () => add(mul(u, fn('asin', u)), sqrt(sub(ONE, mul(u, u)))), acos: () => sub(mul(u, fn('acos', u)), sqrt(sub(ONE, mul(u, u)))), atan: () => sub(mul(u, fn('atan', u)), mul(num(1, 2), fn('ln', add(ONE, mul(u, u))))) }[a.name];
    return got ? div(got(), c) : null;
  }
  if (n === null) return null;
  if (a.name === 'cos' && n === -2) return div(t, c);
  if (a.name === 'sin' && n === -2) return div(neg(div(k, s)), c);
  if (a.name === 'cos' && n === -1) return div(fn('ln', fn('abs', add(div(ONE, k), t))), c);
  if (a.name === 'sin' && n === -1) return div(fn('ln', fn('abs', fn('tan', mul(u, num(1, 2))))), c);
  if (a.name === 'tan' && n > 1) { const less = integral(pow(t, num(n - 2)), x, 1); return less && sub(div(pow(t, num(n - 1)), mul(num(n - 1), c)), less); }
  if ((a.name === 'sin' || a.name === 'cos') && n > 1 && n < 13) { // one power less at a time
    const less = integral(pow(a.name === 'sin' ? s : k, num(n - 2)), x, 1);
    return less && add(div(mul(pow(a.name === 'sin' ? s : k, num(n - 1)), a.name === 'sin' ? neg(k) : s), mul(num(n), c)), mul(num(n - 1, n), less));
  }
  return null;
}

function termIntegral(t, x, depth, how) {
  const [c, ...all] = factors(t);
  const out = [c, ...all.filter((f) => !has(f.base, x) && !(f.atom.k === 'exp' && has(f.atom.up, x))).map((f) => f.e)];
  const list = all.filter((f) => has(f.base, x) || (f.atom.k === 'exp' && has(f.atom.up, x)));
  const front = mul(...out);
  const give = (e) => e && mul(front, e);
  if (!list.length) return mul(front, sym(x));
  if (list.length === 1) { const k = known(list[0], x); if (k) return give(k); }
  const rest = mul(...list.map((f) => f.e));
  const isLet = (f) => f.atom.k === 'sym' && isInt(f.p) && f.p.n > 0n;
  const px = list.find(isLet);
  const others = list.filter((f) => f !== px);
  // x² e^x, x sin x: by parts, taking a power of x away each time
  if (px && others.length === 1 && ((others[0].atom.k === 'exp' && line(others[0].atom.up, x) && !has(others[0].atom.base, x)) || (['sin', 'cos'].includes(others[0].atom.name) && line(others[0].atom.arg, x) && isInt(others[0].p) && others[0].p.n === 1n))) {
    const v = known(others[0], x); how.add('parts');
    const more = v && integral(simplify(mul(num(px.p), pow(sym(x), num(px.p.n - 1n)), v)), x, depth + 1, how);
    return more && give(sub(mul(px.e, v), more));
  }
  // x² ln x, x tan⁻¹ x: by parts, the other way round
  const slow = list.find((f) => ['ln', 'atan', 'asin', 'acos'].includes(f.atom.name) && isInt(f.p) && f.p.n > 0n);
  if (slow && list.filter((f) => f !== slow).every((f) => f.atom.k === 'sym')) {
    const dv = mul(...list.filter((f) => f !== slow).map((f) => f.e)); const v = list.length === 1 ? sym(x) : rCmp(list.find((f) => f !== slow).p, rat(-1)) === 0 ? null : integral(dv, x, depth + 1, how);
    if (v) { how.add('parts'); const more = integral(simplify(mul(v, slope(slow.e, x))), x, depth + 1, how); if (more) return give(sub(mul(slow.e, v), more)); }
  }
  // e^(ax) sin bx
  const wave = list.find((f) => ['sin', 'cos'].includes(f.atom.name)); const grow = list.find((f) => f.atom.k === 'exp');
  if (list.length === 2 && wave && grow && isInt(wave.p) && wave.p.n === 1n && line(wave.atom.arg, x) && line(grow.atom.up, x) && !has(grow.atom.base, x)) {
    const a = mul(line(grow.atom.up, x), fn('ln', grow.atom.base), num(grow.p)); const b = line(wave.atom.arg, x); const S = fn('sin', wave.atom.arg); const C = fn('cos', wave.atom.arg);
    how.add('parts'); return give(div(mul(grow.e, wave.atom.name === 'sin' ? sub(mul(a, S), mul(b, C)) : add(mul(a, C), mul(b, S))), add(mul(a, a), mul(b, b))));
  }
  // sin 3x cos 2x, sin² x cos² x
  const trig = list.every((f) => ['sin', 'cos'].includes(f.atom.name) && isInt(f.p) && f.p.n > 0n && line(f.atom.arg, x));
  if (trig && list.length === 2) {
    const [f, k] = list;
    if (!same(f.atom.arg, k.atom.arg) && f.p.n === 1n && k.p.n === 1n) {
      const A = f.atom.arg; const B = k.atom.arg; const s = f.atom.name + k.atom.name;
      const as = { sinsin: () => sub(fn('cos', sub(A, B)), fn('cos', add(A, B))), coscos: () => add(fn('cos', sub(A, B)), fn('cos', add(A, B))), sincos: () => add(fn('sin', add(A, B)), fn('sin', sub(A, B))), cossin: () => sub(fn('sin', add(A, B)), fn('sin', sub(A, B))) }[s]();
      const got = integral(mul(num(1, 2), as), x, depth + 1, how); if (got) { how.add('trig'); return give(got); }
    }
    if (same(f.atom.arg, k.atom.arg)) {
      const odd = f.p.n % 2n ? f : k.p.n % 2n ? k : null;
      if (!odd) { const flat = simplifyTrig(list); const got = flat && integral(flat, x, depth + 1, how); if (got) return give(got); }
    }
  }
  const u = bySwap(rest, x, depth, how); if (u) return give(u);
  const r = fractions(rest, x, how); if (r) return give(r);
  return give(bySquareRoot(rest, x));
}
// sin² and cos² both even: turn sin² into 1 − cos²
const simplifyTrig = (list) => { const s = list.find((f) => f.atom.name === 'sin'); const c = list.find((f) => f.atom.name === 'cos'); return s && c && mul(pow(sub(ONE, pow(fn('cos', s.atom.arg), TWO)), num(s.p.n / 2n)), c.e); };

// Puts one letter in the place of an inner part: 2x cos(x²) becomes cos u.
function bySwap(e, x, depth, how) {
  if (depth > 5) return null;
  const inner = [];
  const see = (u) => { if (u && has(u, x) && !same(u, sym(x)) && !inner.some((y) => same(y, u))) inner.push(u); };
  const look = (from) => { for (const t of terms(from)) for (const f of factors(t).slice(1)) { const a = f.atom; if (a.k === 'sum') { see(a.e); look(a.e); } if (a.arg) { see(a.arg); see(fn(a.name, a.arg)); } if (a.k === 'exp') { see(a.up); see(pow(a.base, a.up)); } if (a.k === 'sym' && f.p.d === 2n) see(sqrt(sym(x))); } };
  look(e);
  for (const u of inner) {
    const d = attempt(() => simplify(slope(u, x))); if (!d || isZero(d)) continue;
    const h = attempt(() => simplify(div(e, d))); if (!h) continue;
    const t = swapIn(h, u, x); if (!t || has(t, x)) continue;
    const got = attempt(() => integral(t, 'ů', depth + 1, how)); if (!got) continue;
    how.add(`swap:${text(u)}`);
    return put(got, 'ů', u);
  }
  return null;
}
function swapIn(h, u, x) {
  const t = sym('ů');
  const one = factors(u); const uAtom = u.terms.size === 1 && one.length === 2 && same(one[0], ONE) ? one[1] : null;
  const p = poly(u, x);
  const go = (e) => swap(e, (a, k) => {
    if (a.k === 'sum' && same(a.e, u)) return pow(t, num(k));
    if (a.k === 'sum' && has(a.e, x)) return pow(go(a.e), num(k));
    if (uAtom && a.key === uAtom.atom.key) return pow(t, num(rDiv(k, uAtom.p)));
    if (a.k === 'fn' && has(a.arg, x)) { if (same(a.arg, u)) return pow(fn(a.name, t), num(k)); const v = go(a.arg); if (!has(v, x)) return pow(fn(a.name, v), num(k)); if (uAtom?.atom.k === 'fn' && same(uAtom.atom.arg, a.arg) && isInt(k) && k.n % 2n === 0n && ['sin', 'cos'].includes(a.name) && ['sin', 'cos'].includes(uAtom.atom.name)) return pow(sub(ONE, mul(t, t)), num(k.n / 2n)); }
    if (a.k === 'exp') { if (same(a.up, u)) return pow(a.base, mul(t, num(k))); const r = attempt(() => asRat(simplify(div(a.up, uAtom?.atom.k === 'exp' && same(uAtom.atom.base, a.base) ? uAtom.atom.up : u)))); if (r) return uAtom?.atom.k === 'exp' ? pow(t, num(rat(r.n * k.n, r.d * k.d))) : pow(a.base, mul(t, num(rat(r.n * k.n, r.d * k.d)))); }
    // x itself, when u is ax + b or x²
    if (a.k === 'sym' && a.name === x && p) { if (p.length === 2) return pow(div(sub(t, p[0]), p[1]), num(k)); const n = p.length - 1; if (p.slice(1, -1).every(isZero) && isInt(k) && k.n % BigInt(n) === 0n) return pow(div(sub(t, p[0]), p[n]), num(k.n / BigInt(n))); }
    return null;
  });
  const out = attempt(() => go(h));
  return out && simplify(out);
}

// Splits a fraction of polynomials into simple ones.
function fractions(e, x, how) {
  const [top, bottom] = over(e); if (letters(e).size !== 1) return null;
  const a = ratPoly(top, x); const b = ratPoly(bottom, x); if (!a || !b || b.length < 2) return null;
  const [whole, rest] = a.length >= b.length ? polyDivide(a, b) : [[], a];
  const groups = []; for (const f of splitPoly(b)) { const k = f.map((c) => `${c.n}/${c.d}`).join(); const g = groups.find((y) => y.k === k); if (g) g.n += 1; else groups.push({ k, f, n: 1 }); }
  if (groups.some((g) => g.f.length > 3 || (g.f.length === 3 && g.n > 1))) return null;
  // one unknown for each piece: A/(x − 1) + B/(x − 1)² + (Cx + D)/(x² + 1)
  const pieces = []; const B = toExpr(b, x);
  for (const g of groups) for (let k = 1; k <= g.n; k += 1) { const under = pow(toExpr(g.f, x), num(k)); const part = ratPoly(simplify(div(B, under)), x); if (!part) return null; for (let j = 0; j < g.f.length - 1; j += 1) pieces.push({ g, k, j, col: [...Array(j).fill(rat(0)), ...part] }); }
  const size = b.length - 1; if (pieces.length !== size) return null;
  const m = Array.from({ length: size }, (_, i) => [...pieces.map((q) => num(q.col[i] ?? 0)), num(rest[i] ?? 0)]);
  for (let c = 0; c < size; c += 1) { const p = m.findIndex((r, i) => i >= c && !isZero(r[c])); if (p < 0) return null; [m[c], m[p]] = [m[p], m[c]]; const inv = pow(m[c][c], num(-1)); m[c] = m[c].map((v) => mul(v, inv)); for (let i = 0; i < size; i += 1) if (i !== c && !isZero(m[i][c])) { const k = m[i][c]; m[i] = m[i].map((v, j) => sub(v, mul(k, m[c][j]))); } }
  const X = sym(x); const got = whole.map((c, i) => mul(num(c), pow(X, num(i + 1)), num(1, i + 1)));
  if (groups.length > 1 || groups[0].n > 1) how.add('fractions');
  for (const g of groups) {
    const L = toExpr(g.f, x); const mine = pieces.map((q, i) => ({ ...q, v: m[i][size] })).filter((q) => q.g === g);
    if (g.f.length === 2) for (const q of mine) got.push(div(q.k === 1 ? mul(q.v, fn('ln', fn('abs', L))) : mul(q.v, div(pow(L, num(1 - q.k)), num(1 - q.k))), num(g.f[1])));
    else { // (Cx + D)/(ax² + bx + c)
      const [c0, b0, a0] = g.f.map((v) => num(v)); const D = mine.find((q) => q.j === 0).v; const C = mine.find((q) => q.j === 1).v;
      const half = div(C, mul(TWO, a0)); got.push(mul(half, fn('ln', fn('abs', L)))); const d = sub(D, mul(half, b0)); const q = sub(mul(num(4), a0, c0), mul(b0, b0));
      if (isZero(d)) continue;
      const v = add(mul(TWO, a0, X), b0);
      if (value(q) > 0) { const r = sqrt(q); got.push(mul(div(mul(TWO, d), r), fn('atan', div(v, r)))); } else { const r = sqrt(neg(q)); got.push(mul(div(d, r), fn('ln', fn('abs', div(sub(v, r), add(v, r)))))); }
    }
  }
  return add(...got);
}
// 1/√(a² − x²), √(a² − x²) and their sisters, with any square inside
function bySquareRoot(e, x) {
  const [c, ...list] = factors(e); if (list.length !== 1 || list[0].atom.k !== 'sum' || list[0].p.d !== 2n || (list[0].p.n !== 1n && list[0].p.n !== -1n)) return null;
  const u = list[0].atom.e; const p = poly(u, x); if (p?.length !== 3 || p.some((k) => letters(k).size)) return null;
  const [c0, b0, a0] = p; const w = add(sym(x), div(b0, mul(TWO, a0))); const k = sub(c0, div(mul(b0, b0), mul(num(4), a0))); const r = sqrt(u); // u = a0 w² + k
  let one; // of 1/√u
  if (value(a0) < 0) { if (value(k) <= 0) return null; one = div(fn('asin', mul(w, sqrt(div(neg(a0), k)))), sqrt(neg(a0))); } else one = div(fn('ln', fn('abs', add(mul(w, sqrt(a0)), r))), sqrt(a0));
  return mul(c, list[0].p.n < 0n ? one : add(mul(num(1, 2), w, r), mul(num(1, 2), k, one)));
}

export function integral(e, x, depth = 0, how = new Set()) {
  if (depth > 9) return null;
  if (!has(e, x)) return mul(e, sym(x));
  const list = terms(e);
  if (list.length > 1) {
    const each = attempt(() => sum(list.map((t) => termIntegral(t, x, depth, how)))); if (each) return each;
    const u = attempt(() => bySwap(e, x, depth, how)); if (u) return u;
  } else { const got = attempt(() => termIntegral(e, x, depth, how)); if (got) return got; }
  const r = attempt(() => fractions(e, x, how)); if (r) return r;
  const wide = attempt(() => simplify(e)); if (wide && !same(wide, e)) return integral(wide, x, depth + 1, how);
  // tan and 1/cos: write them with sin and cos
  const sc = attempt(() => simplify(swap(e, (a, p) => (a.name === 'tan' ? mul(pow(fn('sin', a.arg), num(p)), pow(fn('cos', a.arg), num(rNeg(p)))) : null)))); if (sc && !same(sc, e) && depth < 3) return integral(sc, x, depth + 4, how);
  return null;
}
export function antiderivative(e, x) {
  const how = new Set();
  const got = attempt(() => integral(e, x, 0, how));
  if (!got || has(got, 'ů')) return null;
  const nice = add(...terms(got).filter((t) => letters(t).size)); // the + C stands for any plain number
  if (!agree(attempt(() => slope(nice, x)) ?? sym('?'), e, x)) return null;
  return { e: nice, how: [...how] };
}

// Measures an area with many thin strips (Gauss, three points in each).
export function area(f, a, b, n = 400) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) { // squeeze an endless line into 0 to 1
    const g = Number.isFinite(a) ? (t) => f(a + t / (1 - t)) / (1 - t) ** 2 : Number.isFinite(b) ? (t) => f(b - t / (1 - t)) / (1 - t) ** 2 : (t) => f(t / (1 - t * t)) * (1 + t * t) / (1 - t * t) ** 2;
    return area(g, Number.isFinite(a) || Number.isFinite(b) ? 0 : -1, 1, 4000);
  }
  const h = (b - a) / n; const s = Math.sqrt(0.6); let out = 0;
  for (let i = 0; i < n; i += 1) { const m = a + (i + 0.5) * h; out += (5 * f(m - (s * h) / 2) + 8 * f(m) + 5 * f(m + (s * h) / 2)) * (h / 18); }
  return out;
}
export function definite(e, x, from, to) {
  const f = (v) => value(e, { [x]: v }); const lo = from === 'min' ? -Infinity : value(from); const hi = to === 'max' ? Infinity : value(to);
  if (letters(e).size > 1 || [lo, hi].some(Number.isNaN)) { const F = antiderivative(e, x); if (!F || from === 'min' || to === 'max') return null; return { e: simplify(sub(put(F.e, x, to), put(F.e, x, from))), F: F.e }; }
  const [a, b] = [Math.min(lo, hi), Math.max(lo, hi)];
  const fine = area(f, a, b, 400); const finer = area(f, a, b, 1700);
  const settled = Number.isFinite(fine) && Number.isFinite(finer) && Math.abs(fine - finer) < 1e-5 * Math.max(1, Math.abs(finer));
  const measured = lo > hi ? -finer : finer;
  // |x − 1| is two different lines, so each side is done alone
  const bars = terms(e).flatMap((t) => factors(t).slice(1)).find((k) => k.atom.name === 'abs');
  if (bars && settled) {
    const turns = attempt(() => roots(bars.atom.arg, x)); if (!turns || turns.all || turns.about.length || turns.wave) return { about: measured };
    const cuts = [from, ...turns.exact.filter((c) => value(c) > a && value(c) < b).sort((m, n) => (value(m) - value(n)) * Math.sign(hi - lo)), to];
    let total = ZERO;
    for (let i = 0; i + 1 < cuts.length; i += 1) { const mid = (Math.max(-1e3, cuts[i] === 'min' ? -1e3 : value(cuts[i])) + Math.min(1e3, cuts[i + 1] === 'max' ? 1e3 : value(cuts[i + 1]))) / 2; const sign = value(bars.atom.arg, { [x]: mid }) < 0 ? -1 : 1; const part = definite(swap(e, (k, p) => (k.key === bars.atom.key ? pow(mul(num(sign), k.arg), num(p)) : null)), x, cuts[i], cuts[i + 1]); if (!part?.e) return { about: measured }; total = add(total, part.e); }
    return Math.abs(value(total) - measured) < 2e-3 * Math.max(1, Math.abs(measured)) ? { e: simplify(total) } : { about: measured };
  }
  const F = antiderivative(e, x);
  if (!F) return settled && gaps(e, x, a, b)?.length === 0 ? { about: measured } : null;
  // places where the curve shoots up must be done from each side
  const holes = gaps(e, x, a, b); if (holes === null) return settled ? { about: measured } : null;
  const marks = [from, ...holes.sort((m, n) => (value(m) - value(n)) * Math.sign(hi - lo)), to]; const way = hi >= lo ? 1 : -1;
  const end = (v, side) => (v === 'max' || v === 'min' ? limit(F.e, x, v) : (() => { const plain = attempt(() => simplify(put(F.e, x, v))); return plain && Number.isFinite(value(plain)) ? { e: plain } : limit(F.e, x, v, side); })());
  let total = ZERO;
  for (let i = 0; i + 1 < marks.length; i += 1) { const low = end(marks[i], way); const top = end(marks[i + 1], -way); if (low?.endless || top?.endless) return { endless: true }; if (!low?.e || !top?.e) return settled ? { about: measured } : null; total = add(total, sub(top.e, low.e)); }
  const got = simplify(total); const v = value(got);
  if (Math.abs(v - measured) < 2e-3 * Math.max(1, Math.abs(v))) return { e: got, F: F.e, how: F.how };
  return settled ? { about: measured } : null;
}
// Where the bottom of a fraction is 0 between a and b. Null when that can't be told.
function gaps(e, x, a, b) {
  const [, bottom] = over(e); if (!letters(bottom).has(x)) return [];
  const got = attempt(() => roots(bottom, x)); if (!got || got.all || got.about.some((v) => v > a && v < b)) return null;
  const list = [];
  for (const r of got.exact) { const w = got.wave && value(got.wave); const v = value(r); if (!w) { if (v > a && v < b) list.push(r); } else { if (!Number.isFinite(a) || !Number.isFinite(b)) return null; for (let k = Math.ceil((a - v) / w); v + k * w < b - 1e-9; k += 1) if (v + k * w > a + 1e-9) list.push(add(r, mul(num(k), got.wave))); } }
  return list.filter((r, i) => list.findIndex((y) => same(y, r)) === i);
}

// ---------- limits ----------

const guess = (f, at, side) => { // values closer and closer, until they settle
  const list = []; for (let i = 2; i <= 7; i += 1) list.push(at === 'max' ? f(10 ** i) : at === 'min' ? f(-(10 ** i)) : f(at + side * 10 ** -i));
  const good = list.filter(Number.isFinite); if (good.length < 3) return NaN;
  for (let i = good.length - 1; i > 1; i -= 1) { const [a, b, c] = [good[i - 2], good[i - 1], good[i]]; if (Math.abs(c) > 1e4 && Math.abs(c) > 3 * Math.abs(b) && Math.abs(b) > 3 * Math.abs(a)) return c > 0 ? Infinity : -Infinity; if (Math.abs(c - b) < 1e-3 * Math.max(1, Math.abs(c)) && Math.abs(b - a) < 2e-2 * Math.max(1, Math.abs(b))) return Math.abs(c - b) < Math.abs(b - a) || i < 3 ? c : b; }
  // a slow climb without end, such as ln x: every ten times closer adds the same again
  const jumps = good.slice(1).map((v, i) => v - good[i]); const j = jumps.at(-1);
  if (good.length > 4 && Math.abs(j) > 1e-3 && jumps.slice(-3).every((k) => Math.abs(k / j - 1) < 0.02)) return j > 0 ? Infinity : -Infinity;
  return NaN;
};
export function limit(e, x, at, side = 0, depth = 0) {
  if (!has(e, x)) return { e };
  if (depth > 8 || letters(e).size > 1) { const plain = at !== 'max' && at !== 'min' && attempt(() => put(simplify(e), x, at)); return plain ? { e: simplify(plain) } : null; }
  const f = (v) => value(e, { [x]: v }); const endless = at === 'max' || at === 'min'; const spot = endless ? at : value(at);
  const right = guess(f, spot, 1); const left = endless ? right : guess(f, spot, -1);
  const seen = side > 0 ? right : side < 0 ? left : right;
  if (!side && !endless && ((Number.isFinite(right) && Number.isFinite(left) && Math.abs(right - left) > 1e-2 * Math.max(1, Math.abs(right))) || (right === Infinity && left === -Infinity) || (right === -Infinity && left === Infinity))) return { none: true, left, right };
  if (Math.abs(seen) === Infinity) return { endless: seen > 0 ? 1 : -1 };
  const ok = (g) => g && !letters(g).size && (Number.isNaN(seen) ? false : Math.abs(value(g) - seen) < 2e-2 * Math.max(1, Math.abs(seen)));
  const steps = [];
  if (!endless) { const plain = attempt(() => simplify(put(e, x, at))); if (ok(plain)) return { e: plain, steps: ['Put the number in.'] }; const s = attempt(() => simplify(e)); const again = s && !same(s, e) && attempt(() => simplify(put(s, x, at))); if (ok(again)) return { e: again, steps: [`Simplify first: ${text(s)}`, 'Then put the number in.'] }; }
  // (1 + 1/x)^x = e^(x ln(1 + 1/x))
  const growing = terms(e).length === 1 && factors(e).find((k) => k.atom?.k === 'exp' && has(k.atom.base, x));
  if (growing && factors(e).length === 2) { const g = limit(simplify(mul(growing.atom.up, fn('ln', growing.atom.base), num(growing.p))), x, at, side, depth + 1); if (g?.e) { const got = mul(factors(e)[0], pow(E, g.e)); if (ok(got)) return { e: got, steps: [`Write it as e to the power ${text(growing.atom.up)} · ln(${text(growing.atom.base)}). That power goes to ${text(g.e)}.`] }; } }
  let [n, d] = over(simplify(e));
  if (endless) { const a = poly(n, x); const b = poly(d, x); if (a && b) { const got = a.length < b.length ? ZERO : a.length === b.length ? div(a.at(-1), b.at(-1)) : null; if (ok(got)) return { e: simplify(got), steps: [`For very big ${x} only the highest powers count.`] }; } }
  if (same(d, ONE) && endless === false) return ok(ZERO) ? { e: ZERO } : null;
  if (same(d, ONE)) { const s = attempt(() => conjugate(n, x)); if (s) [n, d] = s; }
  for (let i = 0; i < 6; i += 1) { // top and bottom both go to 0: compare how fast
    const n1 = attempt(() => simplify(slope(n, x))); const d1 = attempt(() => simplify(slope(d, x))); if (!n1 || !d1 || isZero(d1)) break;
    steps.push('Top and bottom both go to 0 or to infinity, so take the derivative of each.');
    [n, d] = over(simplify(div(n1, d1)));
    const q = simplify(div(n, d));
    const got = endless ? (!has(q, x) ? q : null) : attempt(() => simplify(put(q, x, at))); if (ok(got)) return { e: got, steps: [...new Set(steps)] };
  }
  if (Math.abs(seen) < 1e-4) return { e: ZERO, steps: ['It gets closer and closer to 0.'] };
  for (const g of [ONE, num(1, 2), num(2), E, div(ONE, E), PI, div(PI, TWO), neg(div(PI, TWO))]) if (Math.abs(value(g) - seen) < 1e-4) return { e: g, steps: ['Found by trying closer and closer numbers.'] };
  return Number.isNaN(seen) ? null : { about: seen };
}
const conjugate = (e) => { const t = terms(e); if (t.length !== 2) return null; const other = sub(t[0], t[1]); return [simplify(mul(e, other)), other]; };

// Where a curve turns: { x, y, kind }
export function turning(e, x) {
  const d = derivative(e, x); const got = d && attempt(() => roots(d, x)); if (!got || got.all || got.wave || got.about.length) return null;
  const dd = simplify(slope(d, x));
  const f = (v) => value(e, { [x]: v });
  return { d, list: got.exact.filter((r) => Number.isFinite(f(value(r)))).map((r) => { const v = value(r); const s = value(dd, { [x]: v }); const h = 1e-3; const up = f(v + h) - f(v); const low = f(v - h) - f(v); return { x: r, y: simplify(put(e, x, r)), kind: s < -1e-9 || (Math.abs(s) <= 1e-9 && up < 0 && low < 0) ? 'highest' : s > 1e-9 || (up > 0 && low > 0) ? 'lowest' : 'flat' }; }) };
}

