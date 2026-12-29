// Reads maths the way people type it, say it or copy it from a book (LaTeX), into an exact expression.
// Text is never run as code.

import { add, div, E, fn, HALF, isInt, asRat, letters, log, mul, neg, num, PI, pow, rat, rFrom, sub, sym } from './maths-exact.js';

const SUPER = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9, '⁻': '-', 'ⁿ': 'n', 'ˣ': 'x', '⁺': '+' };
const HALVES = { '½': '(1/2)', '⅓': '(1/3)', '⅔': '(2/3)', '¼': '(1/4)', '¾': '(3/4)', '⅕': '(1/5)', '⅛': '(1/8)' };
const FUNCTIONS = { sin: 'sin', sine: 'sin', cos: 'cos', cosine: 'cos', tan: 'tan', tangent: 'tan', cot: 'cot', sec: 'sec', cosec: 'csc', csc: 'csc', arcsin: 'asin', asin: 'asin', arccos: 'acos', acos: 'acos', arctan: 'atan', atan: 'atan', ln: 'ln', log: 'log', sqrt: 'sqrt', cbrt: 'cbrt', abs: 'abs', exp: 'exp' };
const INVERSE = { sin: 'asin', cos: 'acos', tan: 'atan' };

// The matching close of a bracket at `at`.
function closing(s, at, open = '{', close = '}') { let d = 0; for (let i = at; i < s.length; i += 1) { if (s[i] === open) d += 1; else if (s[i] === close) { d -= 1; if (!d) return i; } } return -1; }
function latex(s) {
  s = s.replace(/\\[dt]frac/g, '\\frac').replace(/\\(?:left|right|displaystyle|,|;|!|:|quad|qquad|mathrm|operatorname|bigg?[lr]?|Bigg?[lr]?)(?![a-z])/g, ' ').replace(/\\frac\s*(\d)\s*(\d)/g, '\\frac{$1}{$2}').replace(/\\frac\s*(\d|\\pi)\s*\{/g, '\\frac{$1}{').replace(/\\text\s*\{([^{}]*)\}/g, ' $1 ');
  for (let guard = 0; guard < 60; guard += 1) {
    const at = s.lastIndexOf('\\frac');
    if (at < 0) break;
    const a = s.indexOf('{', at); const b = closing(s, a); if (b > 0 && /^\s*[a-z\d]/i.test(s.slice(b + 1))) { s = s.slice(0, b + 1) + s.slice(b + 1).replace(/^\s*([a-z\d])/i, '{$1}'); continue; } const c = b < 0 ? -1 : s.indexOf('{', b); const d = c < 0 ? -1 : closing(s, c);
    if (a < 0 || d < 0) return s;
    // 2\frac{1}{3} is a mixed number, two and a third
    const mixed = /(?:^|[^\d.\w}^)])(\d+)\s*$/.exec(s.slice(0, at)); const top = s.slice(a + 1, b); const low = s.slice(c + 1, d);
    const plain = mixed && /^\d+$/.test(top.trim()) && /^\d+$/.test(low.trim());
    s = plain ? `${s.slice(0, at).replace(/\d+\s*$/, '')}(${mixed[1]}+(${top})/(${low}))${s.slice(d + 1)}` : `${s.slice(0, at)}((${top})/(${low}))${s.slice(d + 1)}`;
  }
  for (let guard = 0; guard < 60; guard += 1) {
    const m = /\\sqrt\s*(?:\[([^\]]+)\])?\s*(\{|[a-z\d])/.exec(s);
    if (!m) break;
    const from = m.index + m[0].length - 1; const to = s[from] === '{' ? closing(s, from) : from;
    if (to < 0) return s;
    const inside = s[from] === '{' ? s.slice(from + 1, to) : s[from];
    s = `${s.slice(0, m.index)}${m[1] ? `((${inside})^(1/(${m[1]})))` : `sqrt(${inside})`}${s.slice(to + 1)}`;
  }
  return s.replace(/\^\s*\{?\s*\\circ\s*\}?/g, '°').replace(/\\(?:cdot|times|ast)/g, '*').replace(/\\div/g, '/').replace(/\\(?:leq?|leqslant)(?![a-z])/g, '≤').replace(/\\(?:geq?|geqslant)(?![a-z])/g, '≥').replace(/\\neq?/g, '≠').replace(/\\lt(?![a-z])/g, '<').replace(/\\gt(?![a-z])/g, '>').replace(/\\infty/g, '∞').replace(/\\pi/g, ' π ').replace(/\\pm/g, '±')
    .replace(/\\(theta|alpha|beta|gamma|lambda|phi)/g, (_, n) => ({ theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', phi: 'φ' }[n])).replace(/\\(lfloor|rfloor|lceil|rceil)/g, ' ? ').replace(/\\[lr]?vert|\\mid/g, '|').replace(/\\%/g, '%').replace(/\\([a-z]+)/gi, ' $1 ').replace(/\\/g, ' ').replace(/[{]/g, '(').replace(/[}]/g, ')');
}
const SPOKEN = [
  [/\b(?:the )?cube root (?:of )?|∛/gi, ' cbrt '], [/\b(?:the )?(?:square |sq )?root (?:of )?|\bunder root (?:of )?|√/gi, ' sqrt '], [/(?<=\d)\s+x\s+(?=\d)/gi, ' * '],
  [/\s*\b(?:whole )?squared?\b(?! root)|\s+(?:ka|का) (?:square|varg|वर्ग)\b/gi, '^2 '], [/\s*\bcubed?\b/gi, '^3 '], [/\s*\b(?:raised )?to the power (?:of )?|\s*\b(?:ki )?power\b|\s*\*\*\s*/gi, '^'], [/\bto the (\d+)(?:th|st|nd|rd)\b(?: power)?/gi, '^$1'],
  [/\bplus\b|\bjod\b/gi, '+'], [/\bminus\b/gi, '-'], [/\b(?:times|multiplied by|multiply by|into|guna)\b/gi, '*'], [/\b(?:divided by|divide by|over|upon|batta)\b/gi, '/'], [/\b(?:is equal to|equal to|equals|barabar)\b/gi, '='],
  [/\b(?:is )?(?:less than or equal to|at most)\b|<=|=</gi, '≤'], [/\b(?:is )?(?:greater than or equal to|at least)\b|>=/gi, '≥'], [/\b(?:is )?(?:less|smaller) than\b/gi, '<'], [/\b(?:is )?(?:greater|more|bigger) than\b/gi, '>'], [/!=/g, '≠'],
  [/\bdegrees?\b|\bdeg\b/gi, '°'], [/\bpi\b/gi, ' π '], [/\btheta\b/gi, 'θ'], [/\balpha\b/gi, 'α'], [/\bbeta\b/gi, 'β'], [/\binfinity\b|\binf\b/gi, '∞'], [/\b(\d+)\s*(?:choose)\s*(\d+)\b/gi, 'choose($1,$2)'], [/\b(\d+)\s*C\s*(\d+)\b/g, 'choose($1,$2)'], [/\b(\d+)\s*P\s*(\d+)\b/g, 'arrange($1,$2)'], [/\bfactorial (?:of )?(\d+)\b/gi, '($1)!'], [/(\d+) factorial\b/gi, '($1)!'],
  [/\b(sin|cos|tan)\s*(?:inverse|\^\s*\(?-1\)?|⁻¹)\s*/gi, ' arc$1 '],
];
// One figure is all that ^ and _ take in LaTeX: 5^65^w is 5⁶ × 5^w, and \log_28 is the log of 8 with base 2.
export const oneFigure = (input) => (/[$\\]/.test(input) ? String(input).replace(/\^(\d)(\d+)(?=\^)/g, '^{$1} $2').replace(/\\log_(\d)(?=\d)/g, '\\log_{$1} ').replace(/(\\log(?:_\{?\w+\}?)?)\s*(\d+)\s*(\\sqrt\s*(?:\{\w+\}|\w))/g, '$1 ($2*$3)') : String(input));
export function tidy(input) {
  input = oneFigure(input); let s = String(input).normalize('NFC').replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966).replace(/[−–—]/g, '-').replace(/[’′]/g, "'").replace(/\$/g, ' ');
  s = s.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿˣ]+)/g, (m) => `^(${[...m].map((c) => SUPER[c]).join('')})`).replace(/(\d)?([½⅓⅔¼¾⅕⅛])/g, (_, n, h) => (n ? `(${n}+${HALVES[h]})` : HALVES[h]));
  if (s.includes('\\')) s = latex(s);
  s = s.replace(/\{/g, '(').replace(/\}/g, ')');
  for (const [from, to] of SPOKEN) s = s.replace(from, to);
  return s.replace(/[×·∙⋅•]/g, '*').replace(/÷/g, '/').replace(/(\d),(?=\d{2,3}(?:\D|$)|\d{2},\d)/g, '$1').replace(/\s+/g, ' ').trim();
}

function tokens(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    const space = i > 0 && s[i - 1] === ' ';
    let m;
    if (rest[0] === ' ') { i += 1; continue; }
    if ((m = /^\d+(?:\.\d+)?|^\.\d+/.exec(rest))) out.push({ t: 'num', v: m[0], space });
    else if ((m = /^(?:choose|arrange|mod)\b/i.exec(rest))) out.push({ t: 'fn', v: m[0].toLowerCase(), space });
    else if ((m = /^\p{L}+/u.exec(rest))) {
      const word = m[0]; const low = word.toLowerCase();
      if (FUNCTIONS[low]) out.push({ t: 'fn', v: FUNCTIONS[low], space });
      else {
        // "xsinx" and "xy": letters side by side, with a function name inside
        const f = /^(.*?)(arcsin|arccos|arctan|cosec|sin|cos|tan|cot|sec|csc|ln|log|sqrt)(.*)$/.exec(low);
        if (f && f[1].length < 3 && f[3].length < 3) { for (const c of f[1]) out.push({ t: 'let', v: c, space }); out.push({ t: 'fn', v: FUNCTIONS[f[2]], space }); for (const c of f[3]) out.push({ t: 'let', v: c }); }
        else if (word.length > 3 || (word.length > 1 && /^(?:is|if|of|to|in|as|at|by|or|and|the|for|how|are|find|all|hai|ka|ki|ko|me|se|cm|km|kg|rs|no|so|an|we|it|do|be|on|my|its|was|has|per|can|two|one|six|ten|aur|kya|let|sum|day|min|sec|set|am|pm|gm|ml|he|she|any|get)$/i.test(word))) return null;
        else for (const c of word) out.push({ t: 'let', v: c, space });
      }
    } else if ((m = /^[-+*/^()|!°%,_[\]']/.exec(rest))) out.push({ t: m[0], space });
    else return null;
    i += m[0].length;
  }
  return out;
}

const factorial = (n) => { if (n < 0n || n > 1000n) throw new Error('too big'); let out = 1n; for (let k = 2n; k <= n; k += 1n) out *= k; return out; };
export const choose = (n, k) => { n = BigInt(n); k = BigInt(k); if (k < 0n || k > n) return 0n; if (k > n - k) k = n - k; let out = 1n; for (let i = 1n; i <= k; i += 1n) out = (out * (n - k + i)) / i; return out; };

// One expression, or null when it is not maths all the way through.
export function read(input) {
  const list = tokens(tidy(input));
  if (!list?.length || list.length > 300) return null;
  let at = 0; let bars = 0;
  const peek = () => list[at]?.t;
  const eat = (t) => { if (peek() !== t) throw new SyntaxError(t); at += 1; };
  const whole = (e) => { const r = asRat(e); if (!r || !isInt(r)) throw new SyntaxError('whole'); return r.n; };
  function sum() {
    let out = product();
    while (peek() === '+' || peek() === '-') { const minus = peek() === '-'; at += 1; const next = product(); out = minus ? sub(out, next) : add(out, next); }
    return out;
  }
  const starts = () => ['num', 'let', 'fn', '(', '['].includes(peek()) && list[at].v !== 'mod' || (peek() === '|' && !bars);
  function product() {
    let out = joined();
    while (['*', '/'].includes(peek()) || list[at]?.v === 'mod' || (starts() && !(peek() === 'num' && list[at - 1].t === 'num'))) {
      if (starts()) { out = mul(out, joined()); continue; }
      const op = list[at].v === 'mod' ? 'mod' : peek(); at += 1;
      if (op === 'mod') { const a = whole(out); const b = whole(joined()); out = num(((a % b) + b) % b); continue; }
      const next = joined(op === '/' && Boolean(asRat(out)));
      out = op === '*' ? mul(out, next) : div(out, next);
    }
    return out;
  }
  // 2x, 3(x + 1), x sin x. "1/2x" is half of x, but in "4x/2x" and "1/xy" everything after the slash is below.
  function joined(afterSlash = false) {
    if (peek() === '-' || peek() === '+') { const minus = peek() === '-'; at += 1; const next = joined(afterSlash); return minus ? neg(next) : next; }
    const first = peek();
    let out = power();
    while (starts() && !(afterSlash && first === 'num') && !(peek() === 'num' && list[at - 1].t === 'num')) out = mul(out, power());
    return out;
  }
  function power() {
    const base = postfix();
    if (peek() !== '^') return base;
    at += 1;
    return finish(pow(base, exponent()));
  }
  const exponent = () => { if (peek() === '-') { at += 1; return neg(exponent()); } if (peek() === '+') at += 1; const b = postfix(); if (peek() === '^') { at += 1; return pow(b, exponent()); } return b; };
  const finish = (e) => { while (peek() === '!' || peek() === '%' || peek() === '°') { if (peek() === '!') e = num(factorial(whole(e))); else e = mul(e, peek() === '%' ? num(1, 100) : mul(PI, num(1, 180))); at += 1; } return e; };
  const postfix = () => finish(primary());
  function primary() {
    const t = list[at];
    if (!t) throw new SyntaxError('end');
    at += 1;
    if (t.t === 'num') return num(rFrom(t.v));
    if (t.t === 'let') return t.v === 'π' ? PI : t.v === 'e' ? E : sym(t.v);
    if (t.t === '(' || t.t === '[') { const held = bars; bars = 0; const e = sum(); bars = held; if (peek() !== ')' && peek() !== ']') throw new SyntaxError(')'); at += 1; return e; }
    if (t.t === '|') { bars += 1; const e = sum(); eat('|'); bars -= 1; return fn('abs', e); }
    if (t.t !== 'fn') throw new SyntaxError(t.t);
    return call(t.v);
  }
  function call(name) {
    if (name === 'choose' || name === 'arrange') { eat('('); const n = whole(sum()); eat(','); const k = whole(sum()); eat(')'); return num(name === 'choose' ? choose(n, k) : k > n ? 0n : factorial(n) / factorial(n - k)); }
    let up = null; let base = null;
    if (peek() === '_') { at += 1; base = primary(); }
    if (peek() === '^') { at += 1; up = exponent(); }
    if (peek() === '_') { at += 1; base = primary(); }
    let arg;
    if (peek() === '(' || peek() === '[') {
      arg = postfix();
      if (name === 'sqrt' || name === 'cbrt') return peek() === '^' ? (at += 1, pow(pow(arg, num(name === 'sqrt' ? HALF : rat(1, 3))), exponent())) : pow(arg, num(name === 'sqrt' ? HALF : rat(1, 3)));
      if (peek() === '^') { at += 1; const p = exponent(); return pow(apply(name, arg, base), up ? mul(up, p) : p); }
    } else if (name === 'sqrt' || name === 'cbrt') { arg = peek() === '-' ? (at += 1, neg(postfix())) : peek() === 'num' ? postfix() : power(); return pow(arg, num(name === 'sqrt' ? HALF : rat(1, 3))); }
    else {
      // sin 2x cos x: the argument runs until a sign or the next function
      const minus = peek() === '-'; if (minus) at += 1;
      arg = power();
      while (['num', 'let', '('].includes(peek()) && !(peek() === 'num' && list[at - 1].t === 'num')) arg = mul(arg, power());
      if (peek() === '/' && list[at - 1].t === 'num' && list[at + 1]?.t === 'num' && !['let', '(', '^'].includes(list[at + 2]?.t)) { at += 1; arg = div(arg, power()); }
      if (peek() === '/' && ['num'].includes(list[at + 1]?.t) && list[at - 1].t === 'let') { at += 1; arg = div(arg, power()); }
      if (minus) arg = neg(arg);
    }
    if (up && asRat(up) && asRat(up).n === -1n && asRat(up).d === 1n && INVERSE[name]) return fn(INVERSE[name], arg);
    const out = apply(name, arg, base);
    return up ? pow(out, up) : out;
  }
  const apply = (name, arg, base) => (name === 'log' ? log(arg, base ?? num(10)) : name === 'exp' ? pow(E, arg) : fn(name, arg));
  try {
    const e = sum();
    return at === list.length ? e : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

const SIGNS = { '=': '=', '<': '<', '>': '>', '≤': '≤', '≥': '≥' };
// "2x + 5 = 15" -> { left, sign, right }. Also "1 < x + 2 < 5" as two of them.
export function readEquation(input) {
  const s = tidy(input);
  const cut = s.split(/([=<>≤≥])/);
  if (cut.length !== 3 && cut.length !== 5) return null;
  const sides = cut.filter((_, i) => i % 2 === 0).map((x) => read(x));
  if (sides.some((x) => !x)) return null;
  const out = []; for (let i = 0; i + 1 < sides.length; i += 1) out.push({ left: sides[i], sign: SIGNS[cut[2 * i + 1]], right: sides[i + 1] });
  return out;
}
// Several, split by commas, "and", "aur" or new lines.
export function readEquations(input) {
  const list = String(input).split(/\s*(?:,(?!\d{3}\b)|;|\n|\\\\|&&|\band\b|\baur\b|और|तथा)\s*/iu).filter((x) => x.trim());
  if (!list.length || list.length > 6) return null;
  const out = [];
  for (const part of list) { const got = readEquation(part); if (!got) return null; out.push(...got); }
  return out;
}
export { letters };
