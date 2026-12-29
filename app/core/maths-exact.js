// Exact maths: whole numbers of any size, fractions, roots, π, e, letters and functions, with nothing rounded.
//
// An expression is a sum of terms. A term is a fraction times factors, and a factor is an atom with a power.
// Atoms: a letter, a prime under a root, π or e, a function of an expression, an expression as an exponent,
// or a whole sum that has a power which cannot be multiplied out, such as (x + 1)^-1.

// ---------- fractions ----------

const big = (n) => (n < 0n ? -n : n);
export const gcd = (a, b) => { a = big(a); b = big(b); while (b) [a, b] = [b, a % b]; return a; };
export const rat = (n, d = 1n) => {
  n = BigInt(n); d = BigInt(d);
  if (!d) throw new Error('zero');
  const g = gcd(n, d) || 1n;
  return d < 0n ? { n: -n / g, d: -d / g } : { n: n / g, d: d / g };
};
export const R0 = rat(0); export const R1 = rat(1); export const HALF = rat(1, 2);
export const rAdd = (a, b) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const rMul = (a, b) => rat(a.n * b.n, a.d * b.d);
export const rNeg = (a) => ({ n: -a.n, d: a.d });
export const rDiv = (a, b) => rat(a.n * b.d, a.d * b.n);
export const rCmp = (a, b) => { const x = a.n * b.d - b.n * a.d; return x < 0n ? -1 : x > 0n ? 1 : 0; };
export const rNum = (a) => {
  if (big(a.n) < 9007199254740992n && a.d < 9007199254740992n) return Number(a.n) / Number(a.d);
  // keep about 70 binary figures, however large or small the number is
  const up = 70 - (big(a.n).toString(2).length - a.d.toString(2).length); const q = up > 0 ? (a.n << BigInt(up)) / a.d : a.n / (a.d << BigInt(-up)); return up > 1000 ? (Number(q) / 2 ** 1000) / 2 ** (up - 1000) : Number(q) / 2 ** up;
};
const rKey = (a) => (a.d === 1n ? `${a.n}` : `${a.n}/${a.d}`);
export const isInt = (a) => a.d === 1n;
export const rFrom = (text) => { const [whole, part = ''] = String(text).split('.'); return rat(BigInt(whole + part || 0), 10n ** BigInt(part.length)); };
const rPow = (a, k) => { const m = big(k); if (m * BigInt(big(a.n).toString(2).length + a.d.toString(2).length) > 60000n) throw new Error('too big'); return k < 0n ? rat(a.d ** m, a.n ** m) : rat(a.n ** m, a.d ** m); };

export function primes(n) {
  n = big(BigInt(n));
  const out = [];
  const take = (p) => { let k = 0; while (n % p === 0n) { n /= p; k += 1; } if (k) out.push([p, k]); };
  if (n < 2n) return out;
  take(2n); take(3n);
  for (let p = 5n, step = 2n, tries = 0; p * p <= n; p += step, step = 6n - step, tries += 1) { if (tries > 400000) throw new Error('too big'); if (n % p === 0n) take(p); }
  if (n > 1n) out.push([n, 1]);
  return out;
}

// ---------- expressions ----------

const make = (terms) => ({ terms }); // Map from the factors' key to { c, f }
const termKey = (f) => f.map(([a, p]) => `${a.key}^${rKey(p)}`).join('*');
export const key = (e) => (e.key ??= [...e.terms].map(([k, t]) => `${rKey(t.c)}*${k}`).sort().join('+') || '0');
export const same = (a, b) => key(a) === key(b);
const one = (c, f = []) => make(c.n ? new Map([[termKey(f), { c, f }]]) : new Map());
export const num = (n, d = 1) => one(typeof n === 'object' ? n : rat(n, d));
export const ZERO = num(0); export const ONE = num(1);
const atomExpr = (atom, p = R1) => one(R1, [[atom, p]]);
const ATOMS = { pi: { k: 'const', name: 'π', key: 'π', value: Math.PI }, e: { k: 'const', name: 'e', key: 'e', value: Math.E } };
export const PI = atomExpr(ATOMS.pi); export const E = atomExpr(ATOMS.e);
export const sym = (name) => atomExpr({ k: 'sym', name, key: name });

export const isZero = (e) => e.terms.size === 0;
export const asRat = (e) => (isZero(e) ? R0 : e.terms.size === 1 && e.terms.has('') ? e.terms.get('').c : null);
export const terms = (e) => [...e.terms.values()].map((t) => one(t.c, t.f));
const parts = (e) => [...e.terms.values()];

export function add(...list) {
  const out = new Map();
  for (const e of list) for (const [k, t] of e.terms) {
    const had = out.get(k);
    const c = had ? rAdd(had.c, t.c) : t.c;
    if (c.n) out.set(k, { c, f: t.f }); else out.delete(k);
  }
  return make(out);
}
export const scale = (e, r) => (r.n ? make(new Map([...e.terms].map(([k, t]) => [k, { c: rMul(t.c, r), f: t.f }]))) : ZERO);
export const neg = (e) => scale(e, rat(-1));
export const sub = (a, b) => add(a, neg(b));

// Multiplies two terms. Roots of primes, exponentials and sums may turn into something simpler, so the result is an expression.
function mulTerm(a, b) {
  let c = rMul(a.c, b.c);
  const map = new Map(a.f.map(([x, p]) => [x.key, [x, p]]));
  let again = null;
  const exps = [];
  for (const [x, p] of b.f) { const had = map.get(x.key); map.set(x.key, [x, had ? rAdd(had[1], p) : p]); }
  for (const [k, [x, p]] of map) {
    if (!p.n) { map.delete(k); continue; }
    if (x.k === 'exp') { exps.push([x, p]); continue; }
    if (x.k === 'prime' && (p.n < 0n || p.n >= p.d)) {
      const whole = p.n >= 0n ? p.n / p.d : -((-p.n + p.d - 1n) / p.d);
      c = rMul(c, rPow(rat(x.n), whole));
      const rest = rAdd(p, rat(-whole));
      if (rest.n) map.set(k, [x, rest]); else map.delete(k);
    }
    if (x.k === 'sum' && isInt(p) && p.n > 0n) { map.delete(k); (again ??= []).push(pow(x.e, num(p))); }
  }
  if (exps.length) {
    // 2^x · 2^y = 2^(x + y)
    const byBase = new Map();
    for (const [x, p] of exps) { const b2 = byBase.get(key(x.base)); byBase.set(key(x.base), [x.base, add(b2?.[1] ?? ZERO, scale(x.up, p))]); map.delete(x.key); }
    for (const [base, up] of byBase.values()) {
      if (!asRat(up) && exps.length === 1 && rCmp(exps[0][1], R1) === 0) { map.set(exps[0][0].key, exps[0]); continue; }
      const made = pow(base, up);
      const t = made.terms.size === 1 && parts(made)[0];
      if (t && t.f.length === 1 && t.f[0][0].k === 'exp' && rCmp(t.c, R1) === 0) map.set(t.f[0][0].key, t.f[0]); else (again ??= []).push(made);
    }
  }
  const out = one(c, [...map.values()].sort((x, y) => (x[0].key < y[0].key ? -1 : 1)));
  return again ? again.reduce((x, y) => mul(x, y), out) : out;
}
export function mul(...list) {
  return list.reduce((a, b) => {
    if (a.terms.size * b.terms.size > 6000) throw new Error('too big');
    const ra = asRat(a); if (ra) return scale(b, ra);
    const rb = asRat(b); if (rb) return scale(a, rb);
    const out = [];
    for (const x of a.terms.values()) for (const y of b.terms.values()) out.push(mulTerm(x, y));
    return add(...out);
  }, ONE);
}
export const div = (a, b) => mul(a, pow(b, num(-1)));

// The number and letters that every term shares, taken out: 4x + 6 -> 2 and 2x + 3.
export function content(e) {
  const list = parts(e);
  if (!list.length) return [ONE, ONE];
  let n = 0n; let d = 1n;
  for (const t of list) { n = gcd(n, t.c.n); d = (d * t.c.d) / gcd(d, t.c.d); }
  let c = rat(n, d);
  const first = ordered(e)[0];
  if (first.c.n < 0n) c = rNeg(c);
  const shared = list[0].f.filter(([a, p]) => list.every((t) => t.f.some(([x, q]) => x.key === a.key && q.n > 0n === p.n > 0n))).map(([a, p]) => {
    const all = list.map((t) => t.f.find(([x]) => x.key === a.key)[1]);
    return [a, all.reduce((m, q) => (p.n > 0n ? (rCmp(q, m) < 0 ? q : m) : (rCmp(q, m) > 0 ? q : m)))];
  }).filter(([a]) => a.k !== 'exp');
  const out = one(c, shared);
  const inverse = one(rDiv(R1, c), shared.map(([a, p]) => [a, rNeg(p)]).sort((x, y) => (x[0].key < y[0].key ? -1 : 1)));
  return [out, add(...list.map((t) => mulTerm(t, parts(inverse)[0])))];
}

function ratPow(r, p) {
  if (!r.n) { if (p.n <= 0n) throw new Error('zero'); return ZERO; }
  if (isInt(p)) return num(rPow(r, p.n));
  if (r.n < 0n) {
    if (p.d % 2n === 0n) throw new Error('complex');
    const out = ratPow(rNeg(r), p);
    return p.n % 2n === 0n ? out : neg(out);
  }
  let out = ONE;
  for (const [n, sign] of [[r.n, 1n], [r.d, -1n]]) {
    for (const [q, k] of primes(n)) out = mul(out, fromTerm(R1, [[{ k: 'prime', n: q, key: `√${q}` }, rat(p.n * BigInt(k) * sign, p.d)]]));
  }
  return out;
}
const fromTerm = (c, f) => mulTerm({ c, f: [] }, { c: R1, f });

export function pow(base, up) {
  const p = asRat(up);
  const b = asRat(base);
  if (p) {
    if (!p.n) return ONE;
    if (b) return ratPow(b, p);
    if (isZero(base)) return ZERO;
    if (base.terms.size === 1) {
      const t = parts(base)[0];
      if (isInt(p) || t.c.n > 0n || p.d % 2n) {
        // √(x²) is |x|, so an even power is not simply halved.
        const risky = !isInt(p) && p.d % 2n === 0n && t.f.find(([a, q]) => a.k !== 'prime' && a.k !== 'const' && a.k !== 'exp' && isInt(q) && q.n % 2n === 0n && rMul(q, p).n % 2n !== 0n);
        const f = t.f.map(([a, q]) => (risky && a.k !== 'prime' && a.k !== 'const' && a.k !== 'exp' && isInt(q) && q.n % 2n === 0n ? [fn('abs', atomExpr(a)).terms.values().next().value.f[0]?.[0] ?? a, rMul(q, p)] : [a, rMul(q, p)]));
        return mul(ratPow(t.c, p), f.reduce((x, y) => mul(x, fromTerm(R1, [y])), ONE));
      }
    }
    if (isInt(p) && p.n > 0n) {
      if (p.n > 60n) throw new Error('too big');
      let out = ONE; let sq = base;
      for (let k = p.n; k; k >>= 1n) { if (k & 1n) out = mul(out, sq); if (k > 1n) sq = mul(sq, sq); }
      return out;
    }
    const [c, rest] = content(base);
    const cr = asRat(c);
    if (rest.terms.size > 1) {
      // 1/(1 + √2) = √2 − 1
      if (p.d === 1n && rest.terms.size === 2 && parts(rest).every((t) => t.f.every(([a, q]) => a.k === 'prime' && q.d === 2n))) {
        const [x, y] = terms(rest); const under = asRat(sub(mul(x, x), mul(y, y)));
        if (under?.n) return mul(pow(c, up), pow(scale(sub(x, y), rDiv(R1, under)), num(rNeg(p))));
      }
      // √(3 + 2√2) = 1 + √2
      if (rCmp(p, HALF) === 0 && rest.terms.size === 2) { const nice = denest(base); if (nice) return nice; }
      const good = isInt(p) || (cr ? cr.n > 0n : false);
      if (good) return mul(pow(c, up), atomExpr({ k: 'sum', e: rest, key: `(${key(rest)})` }, p));
      return atomExpr({ k: 'sum', e: base, key: `(${key(base)})` }, p);
    }
    return atomExpr({ k: 'sum', e: base, key: `(${key(base)})` }, p);
  }
  if (b && rCmp(b, R1) === 0) return ONE;
  if (isZero(base)) throw new Error('zero');
  // e^(ln 5 · x) = 5^x, and e^(2 ln x) = x²
  if (same(base, E) && up.terms.size === 1) {
    const t = parts(up)[0];
    const log = t.f.find(([a, q]) => a.k === 'fn' && a.name === 'ln' && rCmp(q, R1) === 0);
    if (log) return pow(log[0].arg, one(t.c, t.f.filter((x) => x !== log)));
  }
  if (up.terms.size > 1) {
    const plainPart = asRat(add(...terms(up).filter((t) => asRat(t))));
    if (plainPart?.n) return mul(pow(base, num(plainPart)), pow(base, sub(up, num(plainPart))));
  }
  // 4^x = 2^(2x), 8^x · 2^x = 2^(4x)
  if (b && b.n > 0n) {
    if (b.n === 1n) return pow(num(b.d), neg(up));
    const f = b.d === 1n ? primes(b.n) : [];
    if (f.length === 1 && f[0][1] > 1) return pow(num(f[0][0]), scale(up, rat(f[0][1])));
  }
  if (base.terms.size === 1) {
    const t = parts(base)[0];
    if (t.f.length === 1 && t.f[0][0].k === 'exp' && rCmp(t.c, R1) === 0) return pow(t.f[0][0].base, mul(t.f[0][0].up, scale(up, t.f[0][1])));
    if (t.f.length === 1 && t.c.n === 1n && t.c.d === 1n && rCmp(t.f[0][1], R1) !== 0 && t.f[0][0].k === 'const') return pow(atomExpr(t.f[0][0]), scale(up, t.f[0][1]));
  }
  return atomExpr({ k: 'exp', base, up, key: `[${key(base)}^${key(up)}]` });
}
export const sqrt = (e) => pow(e, num(HALF));

function denest(e) {
  const list = terms(e);
  const a = list.map(asRat).find(Boolean);
  if (!a) return null;
  const root = sub(e, num(a));
  const sq = asRat(mul(root, root));
  if (!sq) return null;
  const inner = asRat(sqrtOr(num(rAdd(rMul(a, a), rNeg(sq)))));
  if (!inner) return null;
  const x = rMul(rAdd(a, inner), HALF); const y = rMul(rAdd(a, rNeg(inner)), HALF);
  if (x.n < 0n || y.n < 0n) return null;
  return value(root) < 0 ? sub(sqrt(num(x)), sqrt(num(y))) : add(sqrt(num(x)), sqrt(num(y)));
}
const sqrtOr = (e) => { try { return sqrt(e); } catch { return PI; } };

// ---------- functions ----------

const sinOf = (twelfths) => { // sin of so many twelfths of π
  const t = ((twelfths % 24) + 24) % 24;
  if (t >= 12) return neg(sinOf(t - 12));
  if (t > 6) return sinOf(12 - t);
  return [ZERO, scale(sub(sqrt(num(6)), sqrt(num(2))), rat(1, 4)), num(1, 2), scale(sqrt(num(2)), HALF), scale(sqrt(num(3)), HALF), scale(add(sqrt(num(6)), sqrt(num(2))), rat(1, 4)), ONE][t];
};
const piPart = (e) => { if (isZero(e)) return R0; const t = parts(e); return t.length === 1 && t[0].f.length === 1 && t[0].f[0][0].k === 'const' && t[0].f[0][0].name === 'π' && rCmp(t[0].f[0][1], R1) === 0 ? t[0].c : null; };
const ODD = new Set(['sin', 'tan', 'asin', 'atan']);

export function fn(name, arg) {
  const r = asRat(arg);
  if (name === 'sqrt') return sqrt(arg);
  if (name === 'cot') return div(fn('cos', arg), fn('sin', arg));
  if (name === 'sec') return pow(fn('cos', arg), num(-1));
  if (name === 'csc') return pow(fn('sin', arg), num(-1));
  if (name === 'abs') { if (r) return num(rat(big(r.n), r.d)); const v = plainValue(arg); if (v !== null) return v < 0 ? neg(arg) : arg; if (alwaysPlus(arg)) return arg; if (firstNegative(arg)) return fn('abs', neg(arg)); if (arg.terms.size === 1 && rCmp(parts(arg)[0].c, R1) !== 0) { const c = parts(arg)[0].c; return scale(fn('abs', scale(arg, rDiv(R1, c))), c); } }
  if (name === 'sin' || name === 'cos' || name === 'tan') {
    const p = piPart(arg);
    if (p && 12n % p.d === 0n) {
      const t = Number((p.n * (12n / p.d)) % 24n);
      if (name === 'sin') return sinOf(t);
      if (name === 'cos') return sinOf(t + 6);
      return div(sinOf(t), sinOf(t + 6));
    }
    // sin(x + π) and other shifts by quarter turns
    const shift = terms(arg).map(piPart).find((x) => x && 2n % x.d === 0n);
    if (shift && arg.terms.size > 1) {
      const rest = sub(arg, scale(PI, shift)); const quarter = Number(((shift.n * (2n / shift.d)) % 4n + 4n) % 4n);
      if (name === 'sin') return [() => fn('sin', rest), () => fn('cos', rest), () => neg(fn('sin', rest)), () => neg(fn('cos', rest))][quarter]();
      if (name === 'cos') return [() => fn('cos', rest), () => neg(fn('sin', rest)), () => neg(fn('cos', rest)), () => fn('sin', rest)][quarter]();
      return quarter % 2 ? neg(div(fn('cos', rest), fn('sin', rest))) : fn('tan', rest);
    }
    const inner = inverseIn(arg);
    if (inner) {
      const [f, u] = inner; const other = () => sqrt(sub(ONE, mul(u, u)));
      const table = { asin: { sin: () => u, cos: other, tan: () => div(u, other()) }, acos: { cos: () => u, sin: other, tan: () => div(other(), u) }, atan: { tan: () => u, cos: () => pow(add(ONE, mul(u, u)), num(rat(-1, 2))), sin: () => mul(u, pow(add(ONE, mul(u, u)), num(rat(-1, 2)))) } };
      return table[f][name]();
    }
  }
  if (name === 'asin' || name === 'acos' || name === 'atan') {
    const f = { asin: 'sin', acos: 'cos', atan: 'tan' }[name];
    for (let t = name === 'acos' ? 0 : -6; t <= (name === 'acos' ? 12 : 6); t += 1) {
      if (name === 'atan' && Math.abs(t) === 6) continue;
      const angle = scale(PI, rat(t, 12));
      if (same(fn(f, angle), arg)) return angle;
    }
    if (name !== 'atan' && r && rCmp(rMul(r, r), R1) > 0) throw new Error('complex');
  }
  if (name === 'ln') {
    if (r) {
      if (r.n <= 0n) throw new Error('log');
      if (r.n === 1n && r.d === 1n) return ZERO;
      const list = [...primes(r.n).map(([p, k]) => [p, k]), ...primes(r.d).map(([p, k]) => [p, -k])];
      if (list.length !== 1 || list[0][1] !== 1) return add(...list.map(([p, k]) => scale(fn('ln', num(p)), rat(k))));
    } else if (arg.terms.size === 1) {
      const t = parts(arg)[0];
      if (t.c.n > 0n && t.f.every(([a]) => a.k === 'const' || a.k === 'prime' || a.k === 'exp') && !(t.f.length === 1 && t.f[0][0].name === 'π' && rCmp(t.f[0][1], R1) === 0 && rCmp(t.c, R1) === 0)) {
        return add(rCmp(t.c, R1) ? fn('ln', num(t.c)) : ZERO, ...t.f.map(([a, p]) => (a.k === 'exp' ? scale(mul(a.up, fn('ln', a.base)), p) : a.name === 'e' ? num(p) : scale(fn('ln', a.k === 'prime' ? num(a.n) : atomExpr(a)), p))));
      }
    }
  }
  if (firstNegative(arg)) { if (ODD.has(name)) return neg(fn(name, neg(arg))); if (name === 'cos') return fn(name, neg(arg)); }
  return atomExpr({ k: 'fn', name, arg, key: `${name}(${key(arg)})` });
}
const firstNegative = (e) => !isZero(e) && ordered(e)[0].c.n < 0n;
const inverseIn = (e) => { const t = parts(e); const a = t.length === 1 && rCmp(t[0].c, R1) === 0 && t[0].f.length === 1 && rCmp(t[0].f[0][1], R1) === 0 && t[0].f[0][0]; return a && ['asin', 'acos', 'atan'].includes(a.name) ? [a.name, a.arg] : null; };
export function log(arg, base) {
  const a = asRat(arg); const b = asRat(base);
  if (a && b && a.n > 0n && b.n > 0n) {
    const x = fn('ln', arg); const y = fn('ln', base);
    if (isZero(x)) return ZERO;
    if (isZero(y)) throw new Error('log');
    const [cx, rx] = content(x); const [cy, ry] = content(y);
    if (same(rx, ry)) return div(cx, cy);
  }
  return div(fn('ln', arg), fn('ln', base));
}

// ---------- looking inside ----------

export function letters(e, out = new Set()) {
  for (const t of parts(e)) for (const [a] of t.f) {
    if (a.k === 'sym') out.add(a.name);
    if (a.arg) letters(a.arg, out);
    if (a.e) letters(a.e, out);
    if (a.up) { letters(a.up, out); letters(a.base, out); }
  }
  return out;
}
export function value(e, env = {}) {
  let sum = 0;
  for (const t of parts(e)) {
    let v = rNum(t.c);
    for (const [a, p] of t.f) {
      let x;
      if (a.k === 'sym') { x = env[a.name]; if (x === undefined) return NaN; } else if (a.k === 'const') x = a.value; else if (a.k === 'prime') x = Number(a.n);
      else if (a.k === 'sum') x = value(a.e, env); else if (a.k === 'exp') x = value(a.base, env) ** value(a.up, env);
      else { const u = value(a.arg, env); x = a.name === 'ln' ? Math.log(u) : Math[a.name](u); }
      const up = rNum(p);
      v *= x < 0 && p.d % 2n === 1n && p.d > 1n ? (p.n % 2n ? -1 : 1) * Math.abs(x) ** up : x ** up;
    }
    sum += v;
  }
  return sum;
}
// a sum such as x² + 1 that is never below zero
const alwaysPlus = (e) => { const [x, more] = letters(e); const p = x && !more && ratPoly(e, x); return Boolean(p) && p.length === 3 && p[2].n > 0n && rCmp(rMul(p[1], p[1]), rMul(rat(4), rMul(p[2], p[0]))) < 0; };
const plainValue = (e) => (letters(e).size ? null : value(e));

// Puts something else in the place of a letter.
export function put(e, name, by) {
  if (!letters(e).has(name)) return e;
  return add(...parts(e).map((t) => t.f.reduce((out, [a, p]) => mul(out, pow(putAtom(a, name, by), num(p))), num(t.c))));
}
const putAtom = (a, name, by) => (a.k === 'sym' ? (a.name === name ? by : atomExpr(a)) : a.k === 'fn' ? fn(a.name, put(a.arg, name, by)) : a.k === 'sum' ? put(a.e, name, by) : a.k === 'exp' ? pow(put(a.base, name, by), put(a.up, name, by)) : a.k === 'prime' ? num(a.n) : atomExpr(a));
// Changes every atom with `change`, which gives an expression, or nothing to leave it.
export const swap = (e, change) => add(...parts(e).map((t) => t.f.reduce((out, [a, p]) => mul(out, change(a, p) ?? fromTerm(R1, [[a, p]])), num(t.c))));
export const factors = (e) => { const [t] = parts(e); return t ? [num(t.c), ...t.f.map(([a, p]) => ({ atom: a, p, e: a.k === 'prime' ? pow(num(a.n), num(p)) : atomExpr(a, p), base: a.k === 'prime' ? num(a.n) : a.k === 'sum' ? a.e : atomExpr(a) }))] : [ZERO]; };

// The numbers in front of x^0, x^1, x^2 and so on, or null when it is no polynomial in x.
export function poly(e, x) {
  const out = [];
  for (const t of parts(e)) {
    let up = 0;
    const rest = [];
    for (const [a, p] of t.f) {
      if (a.k === 'sym' && a.name === x) { if (!isInt(p) || p.n < 0n || p.n > 60n) return null; up = Number(p.n); } else { if (letters(atomExpr(a)).has(x)) return null; rest.push([a, p]); }
    }
    out[up] = add(out[up] ?? ZERO, one(t.c, rest));
  }
  for (let i = 0; i < out.length; i += 1) out[i] ??= ZERO;
  while (out.length && isZero(out.at(-1))) out.pop();
  return out;
}
export const fromPoly = (list, x) => add(...list.map((c, i) => mul(c, pow(sym(x), num(i)))));

// Top and bottom of a fraction, over one common bottom.
export function over(e) {
  const bottoms = new Map();
  for (const t of parts(e)) for (const [a, p] of t.f) if (p.n < 0n && a.k !== 'prime') { const had = bottoms.get(a.key); if (!had || rCmp(p, had[1]) < 0) bottoms.set(a.key, [a, p]); }
  let bottom = ONE;
  for (const [a, p] of bottoms.values()) bottom = mul(bottom, a.k === 'sum' && isInt(p) ? pow(a.e, num(rNeg(p))) : fromTerm(R1, [[a, rNeg(p)]]));
  let top = ZERO;
  for (const t of parts(e)) {
    let x = one(t.c, t.f.filter(([, p]) => p.n > 0n).concat(t.f.filter(([a, p]) => p.n < 0n && a.k === 'prime')).sort((m, n) => (m[0].key < n[0].key ? -1 : 1)));
    for (const [a, p] of bottoms.values()) {
      const mine = t.f.find(([y]) => y.key === a.key);
      const left = rAdd(rNeg(p), mine && mine[1].n < 0n ? mine[1] : R0);
      if (left.n) x = mul(x, a.k === 'sum' && isInt(left) ? pow(a.e, num(left)) : fromTerm(R1, [[a, left]]));
    }
    top = add(top, x);
  }
  return [top, bottom];
}

// ---------- polynomials with plain numbers ----------

export const ratPoly = (e, x) => { const p = poly(e, x); const out = p?.map(asRat); return out && out.every(Boolean) ? out : null; };
const trim = (p) => { while (p.length && !p.at(-1).n) p.pop(); return p; };
export function polyDivide(a, b) {
  const rest = [...a]; const out = [];
  while (rest.length >= b.length) {
    const c = rDiv(rest.at(-1), b.at(-1)); const at = rest.length - b.length;
    out[at] = c;
    b.forEach((y, i) => { rest[at + i] = rAdd(rest[at + i], rNeg(rMul(c, y))); });
    rest.pop(); trim(rest);
  }
  for (let i = 0; i < out.length; i += 1) out[i] ??= R0;
  return [out, trim(rest)];
}
export function polyGcd(a, b) { while (b.length) [a, b] = [b, polyDivide(a, b)[1]]; return a.map((c) => rDiv(c, a.at(-1))); }
export const toExpr = (p, x) => fromPoly(p.map((c) => num(c)), x);

// Cancels what top and bottom share.
export function simplify(e) {
  let out = e;
  out = shorter(out, trig(out));
  const [top, bottom] = over(out);
  if (!same(bottom, ONE)) {
    let n = top; let d = bottom;
    const names = [...letters(add(mul(top, sym('?')), bottom))].filter((x) => x !== '?');
    const a = names.length === 1 && ratPoly(n, names[0]); const b = names.length === 1 && ratPoly(d, names[0]);
    if (isZero(n)) return ZERO;
    if (a && b) {
      const g = polyGcd(a, b);
      n = toExpr(polyDivide(a, g)[0], names[0]); d = toExpr(polyDivide(b, g)[0], names[0]);
    } else { const q = divideExact(n, d); if (q) { n = q; d = ONE; } else { const back = divideExact(d, n); if (back) { n = ONE; d = back; } } }
    const [cn, rn] = content(n); const [cd, rd] = content(d);
    const made = mul(div(cn, cd), rn.terms.size > 1 && rd.terms.size > 1 ? mul(rn, pow(rd, num(-1))) : div(rn, rd));
    out = made;
    if (n.terms.size + d.terms.size < 40) out.over = scaleBoth(n, d);
  }
  return out;
}
// Whole numbers above and below: (x/2)/(x + 1) is x/(2x + 2), kept as [x, 2(x + 1)].
function scaleBoth(n, d) {
  const [cn, rn] = content(n); const [cd, rd] = content(d);
  const c = div(cn, cd);
  const [t, b] = over(c);
  const under = parts(t)[0]?.c.d ?? 1n;
  return [mul(scale(t, rat(under)), rn), mul(scale(b, rat(under)), rd)];
}
const shorter = (a, b) => (b && b.terms.size < a.terms.size ? b : a);
// sin² + cos² = 1, used only when it makes the sum shorter
function trig(e) {
  let best = e;
  for (const [from, to] of [['sin', 'cos'], ['cos', 'sin']]) {
    const next = swap(e, (a, p) => (a.name === from && a.k === 'fn' && isInt(p) && p.n >= 2n && p.n < 9n ? mul(pow(sub(ONE, pow(fn(to, a.arg), num(2))), num(p.n / 2n)), p.n % 2n ? fn(from, a.arg) : ONE) : null));
    best = shorter(best, next);
  }
  const wide = swap(e, (a, p) => (a.name === 'tan' && a.k === 'fn' ? mul(pow(fn('sin', a.arg), num(p)), pow(fn('cos', a.arg), num(rNeg(p)))) : null));
  if (wide.terms.size <= e.terms.size && !same(wide, e)) { const [t, b] = over(wide); const again = div(trigOnce(t), trigOnce(b)); best = shorter(best, again); }
  const [t, b] = over(e);
  if (!same(b, ONE)) best = shorter(best, div(trigOnce(t), trigOnce(b)));
  return best;
}
function trigOnce(e) {
  let best = e;
  for (const [from, to] of [['sin', 'cos'], ['cos', 'sin']]) best = shorter(best, swap(e, (a, p) => (a.name === from && a.k === 'fn' && isInt(p) && p.n >= 2n && p.n < 9n ? mul(pow(sub(ONE, pow(fn(to, a.arg), num(2))), num(p.n / 2n)), p.n % 2n ? fn(from, a.arg) : ONE) : null)));
  return best;
}
// a divided by b when nothing is left over, with any number of letters.
export function divideExact(a, b) {
  let rest = a; let out = ZERO;
  if (isZero(b)) return null;
  const lead = (e) => parts(e).reduce((m, t) => (m && compare(m, t) <= 0 ? m : t), null);
  const lb = lead(b); const inv = pow(one(lb.c, lb.f), num(-1));
  for (let i = 0; i < 60 && !isZero(rest); i += 1) {
    const l = lead(rest); const q = mul(one(l.c, l.f), inv);
    if (parts(q).some((t) => t.f.some(([atom, p]) => p.n < 0n && atom.k !== 'prime' && atom.k !== 'const'))) return null;
    out = add(out, q); rest = sub(rest, mul(q, b));
  }
  return isZero(rest) ? out : null;
}

// ---------- writing it down ----------

const UP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' };
const upper = (n) => String(n).replace(/./g, (c) => UP[c]);
const rank = (a) => ({ prime: 0, const: 1, sym: 2, sum: 3, exp: 4, fn: 5 }[a.k]);
const degree = (t) => t.f.reduce((s, [a, p]) => s + (a.k === 'sym' || a.k === 'sum' ? rNum(p) : 0), 0);
const compare = (a, b) => degree(b) - degree(a) || (termKey(a.f.filter(([x]) => x.k === 'sym')) < termKey(b.f.filter(([x]) => x.k === 'sym')) ? -1 : termKey(a.f.filter(([x]) => x.k === 'sym')) > termKey(b.f.filter(([x]) => x.k === 'sym')) ? 1 : 0)
  || b.f.length - a.f.length || (termKey(a.f) < termKey(b.f) ? -1 : 1);
const ordered = (e) => { const list = parts(e).sort(compare); const pos = list.findIndex((t) => t.c.n > 0n); return pos > 0 && list.length === 2 && list.every((t) => degree(t) === 0) ? [list[1], list[0]] : list; };
const NAMES = { asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹' };

function atomText(a, p) {
  if (a.k === 'prime' || (p.n !== p.d && p.d === 2n && (a.k === 'sym' || a.k === 'sum' || a.k === 'const' || a.k === 'fn'))) {
    const under = a.k === 'prime' ? String(a.n ** p.n) : null;
    if (p.d === 2n || (p.d === 3n && a.k === 'prime')) {
      const mark = p.d === 2n ? '√' : '∛';
      if (under) return mark + under;
      const inside = atomText(a, rat(p.n));
      return `${mark}${/^[\p{L}π]$/u.test(inside) ? inside : `(${strip(inside)})`}`;
    }
  }
  const body = a.k === 'prime' ? String(a.n) : a.k === 'fn' ? (a.name === 'abs' ? `|${text(a.arg)}|` : `${NAMES[a.name] ?? a.name}${/^(?:[\p{L}π]|\d+)$/u.test(text(a.arg)) ? ` ${text(a.arg)}` : `(${text(a.arg)})`}`) : a.k === 'sum' ? `(${text(a.e)})` : a.k === 'exp' ? `${wrapBase(a.base)}^${wrapUp(text(a.up))}` : a.name;
  if (rCmp(p, R1) === 0) return body;
  if (isInt(p)) return a.k === 'fn' && a.name !== 'abs' && p.n > 0n && !NAMES[a.name] ? body.replace(a.name, a.name + upper(p.n)) : `${body}${upper(p.n)}`;
  return `${body}^(${rKey(p)})`;
}
const wrapBase = (e) => { const s = text(e); return /^[\p{L}\d]+$/u.test(s) ? s : `(${s})`; };
const wrapUp = (s) => (/^(?:\p{L}|\d+)$/u.test(s) ? s : `(${s})`);
const strip = (s) => (/^\([^()]*\)$/.test(s) ? s.slice(1, -1) : s);

function join(list) { // factors side by side
  const roots = list.filter(([a, p]) => a.k === 'prime' && p.d === 2n);
  let out = list.filter((x) => !roots.includes(x)).sort((x, y) => rank(x[0]) - rank(y[0]) || (x[0].key < y[0].key ? -1 : 1)).map(([a, p]) => atomText(a, p));
  if (roots.length) out = [`√${roots.reduce((m, [a]) => m * a.n, 1n)}`, ...out];
  return out.reduce((s, x) => s + (s && /[\p{L}π\d⁰-⁹²³¹)]$/u.test(s) && /^(?:sin|cos|tan|ln|\d)/.test(x) ? ' ' : '') + x, '');
}
export const grouped = (n) => { const s = String(n); const m = s.replace('-', ''); return m.length < 5 ? s : `${s.startsWith('-') ? '-' : ''}${m.length > 15 ? m : m.replace(/(\d+)(\d{3})$/, (_, a, b) => `${a.replace(/\B(?=(\d{2})+$)/g, ',')},${b}`)}`; };
function termText(t) { // without the sign
  const c = rat(big(t.c.n), t.c.d);
  const topF = t.f.filter(([, p]) => p.n > 0n); const lowF = t.f.filter(([, p]) => p.n < 0n).map(([a, p]) => [a, rNeg(p)]);
  const letters_ = join(topF);
  const top = c.n === 1n && letters_ ? letters_ : `${t.f.length ? c.n : grouped(c.n)}${letters_ && /^\d/.test(letters_) ? ' · ' : /^(?:sin|cos|tan|ln)/.test(letters_) ? ' ' : ''}${letters_}`;
  const low = `${c.d === 1n && lowF.length ? '' : t.f.length ? c.d : grouped(c.d)}${join(lowF)}`;
  if (low === '1' || low === '') return top;
  if (/(?:sin|cos|tan|ln)[⁰-⁹²³¹⁻]* \S+$/.test(top)) return `(${top})/${low}`;
  const lowParts = (c.d === 1n ? 0 : 1) + lowF.length;
  return `${top}/${lowParts > 1 ? `(${low})` : low}`;
}
export function text(e) {
  if (isZero(e)) return '0';
  if (e.over && e.terms.size > 1) {
    const [n, d] = e.over; const a = plainText(n); const b = plainText(d);
    if (b !== '1') return `${n.terms.size > 1 ? `(${a})` : a}/${d.terms.size > 1 || /[^\d\p{L}]/u.test(b) ? `(${b})` : b}`;
  }
  return plainText(e);
}
// ln 2 + ln 5 is written ln 10
function joinLogs(e) {
  const logs = parts(e).filter((t) => t.f.length === 1 && t.f[0][0].name === 'ln' && isInt(t.c) && rCmp(t.f[0][1], R1) === 0 && asRat(t.f[0][0].arg));
  if (logs.length < 2) return e;
  const all = logs.reduce((m, t) => rMul(m, rPow(asRat(t.f[0][0].arg), t.c.n)), R1);
  const joined = atomExpr({ k: 'fn', name: 'ln', arg: num(all), key: `ln(${rKey(all)})` });
  return logs.length === e.terms.size ? joined : add(sub(e, add(...logs.map((t) => one(t.c, t.f)))), joined);
}
function plainText(input) {
  const e = joinLogs(input);
  return ordered(e).map((t, i) => `${t.c.n < 0n ? (i ? ' − ' : '−') : i ? ' + ' : ''}${termText(t)}`).join('');
}
// 7/3 -> "7/3, which is about 2.3333"
export const decimal = (v, places = 4) => {
  if (!Number.isFinite(v)) return '';
  const small = v !== 0 && Math.abs(v) < 0.01;
  return (small ? Number(v.toPrecision(4)) : Number(v.toFixed(places))).toLocaleString('en-IN', { maximumFractionDigits: small ? 12 : places }).replace(/^-/, '−');
};
export function withDecimal(e) {
  const s = text(e);
  if (letters(e).size) return s;
  const r = asRat(e);
  if (r && isInt(r)) return s;
  const v = value(e);
  if (r) { const d = decimal(v); if (rCmp(rFrom(String(Number(v.toFixed(4)))), r) === 0) return r.d === 2n || r.d <= 100n ? `${s} = ${d}` : d; }
  return `${s}, which is about ${decimal(v)}`;
}
