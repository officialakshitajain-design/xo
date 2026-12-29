// Finds out which maths a message asks for, works it out and shows the steps. Returns null for anything that is not maths.
// { text, value } where `value` is the exact answer or answers, for tests and for marking.

import { add, asRat, decimal, div, grouped, isInt, isZero, letters, mul, num, PI, put, same, scale, simplify, sqrt, sub, sym, text, value, withDecimal, ZERO, rat, neg } from './maths-exact.js';
import { oneFigure, read, readEquation, readEquations, tidy } from './maths-read.js';
import { attempt, factor, inequality, pieceText, solveMany, solveOne } from './maths-solve.js';
import { readStory } from './maths-words.js';
import { antiderivative, definite, derivative, limit, turning } from './maths-calculus.js';
import { formula } from './maths-formulas.js';
import { shapeProblem } from './maths-shapes.js';
import { average, common, determinant, divisors, inverse, isPrime, matrix, matrixText, numbers, primeText, product, sequence } from './maths-lists.js';

const pretty = (s) => s.replace(/1\/cos² (\S+)/g, 'sec² $1').replace(/1\/cos²\(([^()]*)\)/g, 'sec²($1)');
const say = (head, steps, tail, v) => ({ text: pretty([head, ...(steps ?? []).filter(Boolean), tail].filter(Boolean).join('\n')), value: v });
const show = (e) => pretty(withDecimal(e));
const pick = (list) => (['x', 'y', 'z', 't', 'θ', 'n', 'a', 'b', 'm', 'k'].find((n) => list.includes(n)) ?? list[0]);
const lettersIn = (list) => [...new Set(list.flatMap((q) => [...letters(q.left), ...letters(q.right)]))].sort();
const degrees = (s) => /°|\bdeg/i.test(s);

// ---------- cutting the request away from the maths ----------

const POLITE = /^(?:(?:hey|ok|okay|so|please|pls|kindly|xo|can you|could you|will you|help me|help me to|i want to|i need to|mujhe|bhai|yaar|zara|jara|now|exactly|and|then|to)[\s,]+)+/i;
const TAIL = /[\s,.]*(?:(?:please|pls|for me|step by step|with steps?|show (?:the |all )?(?:steps|working)|bhai|yaar|na|quickly|exactly|completely|fully)[\s.!?]*)+$|(?<![\d)])!+$|[\s.?।,;:]+$/iu;
const EXTRA = /[\s.]*(?:(?:express|write|give|enter|leave|round) (?:your |the )?(?:final )?(?:answer|answers|result|it)\b.*|your answer should.*|(?:list|separate) (?:your|the|all|them)\b.*|assume .*|apna (?:antim )?uttar\b.*|where \S+ (?:is|are) (?:a |an )?(?:positive |real |non-?zero )*(?:number|constant|integer)s?.*)$/is;
const KARO = '(?:\\s+(?:karo|kar do|kardo|kare|karein|kijiye|kariye|kar|nikalo|nikaalo|nikal do|nikaliye|batao|bata do|bataiye|gyat kijiye|gyat karo|find karo|kya hai|kya hoga|kya hogi|kitna hai|kitna hoga|hai|do|करो|कर दो|कीजिए|करें|निकालो|निकालिए|निकाल दो|बताओ|बताइए|ज्ञात कीजिए|ज्ञात करो|क्या है|क्या होगा|क्या होगी|कितना है|दो))*';
const strip = (input) => {
  let s = String(input).normalize('NFC').replace(/\s+/g, ' ').trim().replace(EXTRA, '');
  for (let i = 0; i < 3; i += 1) s = s.replace(POLITE, '').replace(TAIL, '');
  return s.trim();
};
const V = '(?:(?:the |its )?(?:value|answer|result|maan|ans|मान|वैल्यू|हल) (?:of|for|ka|ki) )?';
const ASK = new RegExp(`^(?:(?:what(?:'s| is| are| does| will be)?|find|calculate|compute|evaluate|work out|determine|tell me|give me|get|ज्ञात करो|निकालो|बताओ)(?: the)?(?: exact| numerical| approximate| real)*(?: value(?:s)?)?(?: of| for)?\\s+)+`, 'i');
const bare = (s) => s.replace(ASK, '').replace(new RegExp(`^${V}`, 'i'), '').replace(new RegExp(`(?:\\s+(?:ka|ki|ke|को|का|की|के|ko))?(?:\\s+(?:value|maan|answer|jawab|hal|मान|वैल्यू|उत्तर|जवाब|हल))?${KARO}$`, 'iu'), '').replace(/\s+(?:equals?|is what|=)$/i, '').replace(/^(?:of|for|the)\s+/i, '').replace(/\s*=\s*\??$/, '').trim();
// "differentiate X", "X ka derivative", "X का अवकलन करो": gives X
const asks = (s, words) => {
  const before = new RegExp(`^(?:(?:find|what(?:'s| is)|calculate|compute|evaluate|determine|get|tell me|give me)\\s+)?(?:the\\s+)?(?:${words})\\s*(?:of|for|the|on)?\\s*[:=]?\\s*(.+)$`, 'iu').exec(s);
  if (before) return before.at(-1).replace(new RegExp(`${KARO}$`, 'iu'), '');
  return new RegExp(`^(.+?)\\s+(?:ka|ki|ke|ko|का|की|के|को)?\\s*(?:${words})${KARO}$`, 'iu').exec(s)?.[1] ?? null;
};
const cleanFn = (s) => s.replace(/^(?:the\s+)?(?:function|expression|equation|curve|polynomial)\s+/i, '').replace(/^(?:[a-z]\s*\(\s*([a-z])\s*\)|y)\s*=\s*/i, '').replace(/\s*(?:\bdx\b|with respect to [a-z]|w\.?r\.?t\.? [a-z])\s*$/i, '').trim();
const maths = (s) => { const e = read(cleanFn(s)); return e; };
const about = (s) => /(?:with respect to|w\.?r\.?t\.?)\s+([a-z])\b/i.exec(s)?.[1];
const looksMaths = (s) => /[\d²³√πθ∫^]|\b(?:sin|cos|tan|log|ln|root|sec|cot|cosec|pi|e\^|matrix|squared?|cubed?|half)\b|\b[a-z]\b/i.test(s);

// ---------- one kind of question each ----------

const angle = (e, deg) => { if (!deg) return text(e); const d = simplify(scale(simplify(div(e, PI)), rat(180))); return letters(d).size ? text(e) : asRat(d) ? `${text(d)}°` : `${decimal((value(e) * 180) / Math.PI, 2)}°`; };
function equation(list, given, original) {
  const names = lettersIn(list); if (!names.length) { if (list.length > 1) return null; const { left, right, sign } = list[0]; const [a, b] = [value(left), value(right)]; const ok = sign === '=' ? Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a)) : sign === '<' ? a < b : sign === '>' ? a > b : sign === '≤' ? a <= b : a >= b; return say(ok ? 'Yes, that is right.' : `No. The left side is ${show(simplify(left))} and the right side is ${show(simplify(right))}.`); }
  if (names.includes('i')) return null; // an imaginary number, not a letter to find
  if (list.some((q) => q.sign !== '=')) {
    const equal = list.filter((q) => q.sign === '='); // "x² = 4, where x > 0": solve it, then keep what fits
    if (equal.length) {
      if (equal.length > 1 || names.length !== 1) return null; const got = attempt(() => solveOne(equal[0], names[0])); if (!got?.exact.length || got.about.length || got.wave) return null; const rest = list.filter((q) => q.sign !== '=');
      const fits = got.exact.filter((v) => rest.every((q) => { const d = value(put(q.left, names[0], v)) - value(put(q.right, names[0], v)); return q.sign === '<' ? d < -1e-9 : q.sign === '>' ? d > 1e-9 : q.sign === '≤' ? d < 1e-9 : d > -1e-9; }));
      return fits.length ? say(`${names[0]} = ${fits.map(show).join(`  or  ${names[0]} = `)}`, got.steps.slice(0, 5), got.exact.length > fits.length ? 'I left out the answers that do not fit the extra condition.' : null, fits) : say('No answer fits both conditions.');
    }
    if (names.length !== 1) return null;
    const got = inequality(list, names[0]); if (!got) return null;
    if (!got.pieces.length) return say(`No value of ${names[0]} makes this true.`);
    return say(got.pieces.map((p) => pieceText(p, names[0])).join('  or  '), [], null, got.pieces);
  }
  if (list.length > 1) {
    if (list.length < names.length && !given) return null;
    const got = attempt(() => solveMany(list, names)); if (!got) return null;
    if (got.none) return say('These have no common solution. No numbers fit all of them.', [], null, []);
    if (got.many) return say('These have endlessly many solutions, because one of them says nothing new.');
    return say(got.sets.map((s) => names.map((n) => `${n} = ${show(s[n])}`).join(', ')).join('\nor ') + '.', got.put ? [`From one of them, ${got.put}. Put that into the other.`] : [], 'I put the answer back in, and it fits.', got.sets);
  }
  const x = given ?? (names.length === 1 ? names[0] : pick(names)); if (!names.includes(x)) return null;
  if (names.length > 1 && !given) return null;
  const got = attempt(() => solveOne(list[0], x)); if (!got) return null;
  if (got.all) return say(`Every value of ${x} works. Both sides are always the same.`);
  if (names.length > 1) return got.exact.length ? say(`${x} = ${got.exact.map(text).join(`  or  ${x} = `)}`, [], null, got.exact) : null;
  const deg = degrees(original) || got.wave; const lines = got.steps.slice(0, 7);
  if (!got.exact.length && !got.about.length) return say(`No real number solves this.${got.complex ? ` With imaginary numbers: ${got.complex}.` : ''}`, lines, null, []);
  if (got.wave) return say(`${x} = ${got.exact.map((r) => `${angle(r, true)}${isZero(r) ? '' : ` (${text(r)})`}`).join(', ')}`, lines, `Each one comes again after every ${angle(got.wave, true)}.`, got.exact);
  const shown = [...got.exact.map((r) => ({ v: value(r), s: deg ? angle(r, true) : show(r) })), ...got.about.map((v) => ({ v, s: `about ${decimal(v, 6)}` }))].sort((a, b) => a.v - b.v);
  const notes = [...lines, linear(list[0], x), got.dropped ? 'One more came out on the way, but it does not fit the question, so I left it out.' : '', got.partly ? 'There is no neat formula for this. I looked between −60 and 60.' : got.about.length ? 'There is no neat formula for this, so it is rounded.' : 'I put it back into the question, and it fits.'];
  return say(shown.map((r) => `${x} ${r.s.startsWith('about') ? 'is' : '='} ${r.s}`).join('  or  '), [], notes.filter(Boolean).join('\n'), [...got.exact, ...got.about]);
}
function linear({ left, right }, x) { // the middle step of a straight equation
  const e = sub(left, right); const c = attempt(() => simplify(sub(put(e, x, num(1)), put(e, x, ZERO)))); if (!c || isZero(c) || !same(simplify(sub(e, mul(c, sym(x)))), simplify(put(e, x, ZERO)))) return '';
  const b = neg(simplify(put(e, x, ZERO))); return same(c, num(1)) ? '' : `Bring ${x} to one side: ${text(mul(c, sym(x)))} = ${text(b)}. Then divide by ${text(c)}.`;
}
const HOW = { parts: 'by parts', fractions: 'split into simpler fractions', trig: 'turned the product into a sum' };
const howText = (how) => (how ?? []).map((h) => (h.startsWith('swap:') ? (h.includes('ů') ? '' : `put u = ${h.slice(5)}`) : HOW[h])).filter(Boolean).slice(0, 3).join(', ');
const edge = (s) => (/^[+]?\s*(?:∞|infinity|inf)$/i.test(s.trim()) ? 'max' : /^[-−]\s*(?:∞|infinity|inf)$/i.test(s.trim()) ? 'min' : read(s));
const edgeText = (v) => (v === 'max' ? '∞' : v === 'min' ? '−∞' : text(v));

function calculus(s) {
  // derivative
  let m = /^(?:find |what is |calculate )?(?:d|∂)\s*\/\s*d\s*([a-z])\s*(?:of\s+)?(.+)$/i.exec(s) ?? /^(?:find |what is )?\\frac\s*\{d\}\s*\{d\s*([a-z])\}\s*(.+)$/i.exec(s);
  let inner = m ? m[2] : asks(s, "(?:first |second |third )?(?:derivatives?|differentiation|differential)|differentiate|diff|avkalan|अवकलन|डेरिवेटिव|डिफरेंशिएट|डिफरेंशिएशन");
  if (inner && !/\b(?:rate|gear|between)\b/i.test(inner)) {
    const at = /\s+(?:at|when|for)\s+(?:the point\s+)?([a-z])\s*=\s*(.+)$/i.exec(inner); if (at) inner = inner.slice(0, at.index);
    const e = maths(inner); if (e) {
      const x = m?.[1] ?? about(s) ?? pick([...letters(e)]) ?? 'x'; const times = /\bsecond\b|double/i.test(s) ? 2 : /\bthird\b/i.test(s) ? 3 : 1;
      let d = e; const steps = []; for (let i = 0; i < times; i += 1) { d = attempt(() => derivative(d, x)); if (!d) return null; if (times > 1) steps.push(`${i + 1}${['st', 'nd', 'rd'][i]}: ${text(d)}`); }
      if (at) { const v = attempt(() => simplify(put(d, x, read(at[2])))); return v && say(`At ${x} = ${at[2]} the slope is ${show(v)}`, [`The derivative is ${text(d)}.`], null, v); }
      return say(`d/d${x} (${text(e)}) = ${text(d)}`, times > 1 ? steps : [], null, d);
    }
  }
  // integral
  m = /^(?:(?:find|evaluate|calculate|solve|compute|what is)\s+)?(?:the\s+)?(?:∫|\\int)\s*(?:_\s*(\{[^{}]*\}|\S)\s*\^\s*(\{(?:[^{}]|\{[^{}]*\})*\}|\S))?\s*(.+)$/i.exec(s);
  inner = m ? m[3] : asks(s, 'integral|integration|integrate|antiderivative|(?:the )?area under(?: the)?(?: curve)?(?: of)?|samakalan|समाकलन|इंटीग्रेशन|इंटीग्रेट|इंटीग्रल');
  if (inner) {
    let from = m?.[1]?.replace(/^\{|\}$/g, ''); let to = m?.[2]?.replace(/^\{|\}$/g, '');
    const b = /[\s,]+(?:from|between|limits?)\s+(?:[a-z]\s*=\s*)?(.+?)\s+(?:to|and|se)\s+(?:[a-z]\s*=\s*)?(.+?)(?:\s+tak)?$/i.exec(inner) ?? /\s+(\S+) se (\S+) tak$/i.exec(inner); if (b) { [, from, to] = b; inner = inner.slice(0, b.index); }
    const x = /\bd\s?([a-zθ])\s*$/.exec(inner)?.[1]; const e = maths(inner.replace(/[\s*]*\bd\s?[a-zθ]\s*$/, '').replace(/(?<=[\d)])d[a-z]$/, ''));
    if (e) {
      const v = x ?? about(s) ?? pick([...letters(e)]) ?? 'x';
      if (from !== undefined && to !== undefined) {
        const [a, z] = [edge(from), edge(to)]; if (!a || !z) return null;
        const got = attempt(() => definite(e, v, a, z)); if (!got) return say('I can\'t work out this area. The curve may shoot up without end inside these limits.');
        const head = `∫ from ${edgeText(a)} to ${edgeText(z)} of ${text(e)} d${v}`;
        if (got.endless) return say(`${head} has no value. The area grows without end.`);
        if (got.about !== undefined) return say(`${head} is about ${decimal(got.about, 6)}`, ['There is no neat formula for it, so I measured the area with many thin strips.'], null, got.about);
        return say(`${head} = ${show(got.e)}`, [got.F && `An antiderivative is F(${v}) = ${text(got.F)}${howText(got.how) ? ` (${howText(got.how)})` : ''}.`, got.F && `Then F(${edgeText(z)}) − F(${edgeText(a)}).`], 'I measured the area as well, and it agrees.', got.e);
      }
      const got = attempt(() => antiderivative(e, v)); if (!got) return say('I can\'t find a formula for this integral. It may not have one. With limits, such as "from 0 to 1", I can measure the area.');
      return say(`∫ ${text(e)} d${v} = ${text(got.e)} + C`, [howText(got.how) && `How: ${howText(got.how)}.`], 'I took the derivative of this, and it gives the question back.', got.e);
    }
  }
  // limit
  m = /^(?:(?:find|evaluate|calculate|compute|what is|solve)\s+)?(?:the\s+)?(?:limit|\\?lim)\s*(?:of\s+)?(?:_\s*\{?|as\s+)?\s*([a-zθ])\s*(?:→|->|\\to|\\rightarrow|tends to|approaches|goes to|to)\s*([^\s},]+|\S+\s*[/]\s*\S+)\s*\}?[\s,]*(?:of\s+)?(.+)$/i.exec(s);
  let at = m?.[2]; let x = m?.[1]; inner = m?.[3];
  if (!m) { m = /^(?:(?:find|evaluate|calculate|compute|what is)\s+)?(?:the\s+)?(?:limit|lim)\s+(?:of\s+)?(.+?)[\s,]+(?:as|when|jab)\s+([a-zθ])\s*(?:→|->|tends to|approaches|goes to|to)\s*(.+)$/i.exec(s); if (m) [, inner, x, at] = m; }
  if (m) {
    const side = /(?:\^\s*\{?\s*([+-])\s*\}?|([+-]))$/.exec(at) ?? null; const e = maths(inner); const a = edge(side ? at.slice(0, side.index) : at); if (!e || !a) return null;
    const got = attempt(() => limit(e, x, a, side ? ((side[1] ?? side[2]) === '+' ? 1 : -1) : 0)); if (!got) return say('I can\'t find this limit. It may not settle on one number.');
    const head = `The limit as ${x} → ${edgeText(a)}`;
    if (got.none) return say(`${head} does not exist. From the left and from the right it goes to different places.`);
    if (got.endless) return say(`${head} is ${got.endless > 0 ? '∞' : '−∞'}. It grows without end.`);
    return got.e ? say(`${head} is ${show(got.e)}`, got.steps, null, got.e) : say(`${head} is about ${decimal(got.about)}`, ['Found by trying closer and closer numbers.'], null, got.about);
  }
  // highest and lowest
  inner = asks(s, '(?:maximum|minimum|max|min|highest|lowest|greatest|least|smallest|largest)(?:\\s*(?:and|&|or|,|aur)\\s*(?:maximum|minimum|max|min|lowest|smallest|least))?(?: (?:values?|points?))?|(?:maxima|minima)(?:\\s*(?:and|aur|&)\\s*(?:maxima|minima))?|turning points?|critical points?|stationary points?|vertex');
  if (inner && /[a-z]/i.test(inner)) {
    const e = maths(inner); if (e && letters(e).size === 1) {
      const [v] = letters(e); const got = attempt(() => turning(e, v)); if (!got) return null;
      const want = /max|high|great|larg/i.test(s) && !/min|low|least|small/i.test(s) ? 'highest' : /min|low|least|small/i.test(s) && !/max|high|great|larg/i.test(s) ? 'lowest' : null;
      const list = want ? got.list.filter((p) => p.kind === want) : got.list; if (!list.length) return say(`It has no ${want ?? 'turning'} point.`, [`The derivative is ${text(got.d)}.`]);
      return say(list.map((p) => `${p.kind === 'highest' ? 'Highest near there' : p.kind === 'lowest' ? 'Lowest near there' : 'Flat for a moment'}: ${show(p.y)}, at ${v} = ${show(p.x)}`).join('\n'), [`The derivative is ${text(got.d)}. It is 0 at these places.`], null, list.length === 1 ? list[0].y : list.map((p) => p.y));
    }
  }
  return null;
}

const LIST_WORDS = [['mean', 'mean|average|avg|ausat|औसत|माध्य|एवरेज|arithmetic mean'], ['median', 'median|madhyika|माध्यिका'], ['mode', 'mode|bahulak|बहुलक'], ['range', 'range'], ['variance', 'variance|प्रसरण'], ['sd', 'standard deviation|std\\.?(?: dev(?:iation)?)?|s\\.?d\\.?|मानक विचलन'], ['hcf', 'h\\.?c\\.?f\\.?|g\\.?c\\.?d\\.?|g\\.?c\\.?f\\.?|(?:highest|greatest) common (?:factor|divisor)|महत्तम समापवर्तक|म\\.?स\\.?|mahattam samapvartak|एचसीएफ'], ['lcm', 'l\\.?c\\.?m\\.?|(?:least|lowest) common (?:multiple|denominator)|लघुत्तम समापवर्त्य|ल\\.?स\\.?|laghuttam samapvartya|एलसीएम']];
const NTH = '(\\d{1,6})\\s*(?:st|nd|rd|th|va|van|वां|वाँ)';
function lists(s) {
  for (const [kind, words] of LIST_WORDS) {
    const inner = asks(s, words); const list = inner && numbers(inner.replace(/^(?:of |the |these |numbers?:? |data:? |values?:? |following |set:? )+/i, ''));
    if (!list) continue;
    const got = kind === 'hcf' || kind === 'lcm' ? common(kind, list) : average(kind, list.map((e) => simplify(e)));
    return got && say(got.text, got.steps, null, got.v);
  }
  let m = new RegExp(`^(?:is\\s+)?(\\d{1,16})\\s+(?:is\\s+)?(?:an?\\s+)?prime(?: number)?(?:\\s+(?:hai|or not|hai kya|hai ya nahi))*$|^(?:kya\\s+)?(\\d{1,16}) (?:ek )?(?:prime(?: number)?|abhajya(?: sankhya)?|अभाज्य(?: संख्या)?)\\s*(?:hai|है)?(?: kya)?$`, 'iu').exec(s);
  if (m) { const n = BigInt(m[1] ?? m[2]); return n < 2n ? say(`No. ${n} is not a prime. Primes start at 2.`) : isPrime(n) ? say(`Yes, ${grouped(n)} is a prime number. Only 1 and ${n} divide it.`) : say(`No. ${grouped(n)} = ${primeText(n)}`); }
  m = asks(s, 'prime factors?|prime factori[sz]ation|abhajya gunankhand|अभाज्य गुणनखंड'); if (m && /^\d{1,16}$/.test(m.replace(/,/g, ''))) { const n = BigInt(m.replace(/,/g, '')); return n > 1n ? say(`${grouped(n)} = ${primeText(n)}`) : null; }
  m = asks(s, '(?:all )?(?:the )?(?:positive )?(?:factors|divisors)|gunankhand|गुणनखंड'); if (m && /^\d{1,12}$/.test(m)) { const l = divisors(BigInt(m)); return say(`${m} has ${l.length} factors: ${l.slice(0, 60).join(', ')}${l.length > 60 ? ' and more' : ''}`, [], null, num(l.length)); }
  m = /^how many (?:distinct |different )?(?:positive )?(?:whole[- ]number )?(?:factors|divisors) (?:does|are there of|of) (?:the number )?(\d{1,12})(?: have)?$/i.exec(s.replace(/\$/g, '')); if (m) { const l = divisors(BigInt(m[1])); return say(`${m[1]} has ${l.length} factors: ${l.slice(0, 60).join(', ')}`, [], null, num(l.length)); }
  m = /^(?:convert\s+)?(\d+) (?:to|in|into|ko) (binary|hex(?:adecimal)?|octal)(?: (?:me|mein)? ?(?:convert|badlo).*)?$/i.exec(s); if (m) return say(`${m[1]} in ${m[2].toLowerCase()} is ${BigInt(m[1]).toString({ b: 2, h: 16, o: 8 }[m[2][0].toLowerCase()]).toUpperCase()}`);
  m = /^(?:convert\s+)?(?:binary )?([01]{2,60}) (?:binary )?(?:to|in|into) decimal$/i.exec(s); if (m) return say(`${m[1]} in decimal is ${BigInt(`0b${m[1]}`)}`);
  // sequences
  m = /^(?:sum of|add)(?: the)? first (\d{1,7}) (natural|odd|even|whole|positive) (?:numbers|integers)$/i.exec(s) ?? /^(?:pehle|pahle) (\d{1,7}) (natural|odd|even|prakritik) (?:numbers|sankhya\w*) ka (?:sum|yog|jod)$/i.exec(s);
  if (m) { const n = Number(m[1]); const odd = /odd/i.test(m[2]); const even = /even/i.test(m[2]); const v = odd ? num(n * n) : even ? num(n * (n + 1)) : num(BigInt(n) * BigInt(n + 1), 2n); return say(`The sum is ${show(v)}`, [odd ? `The first n odd numbers add up to n²: ${n}²` : even ? `n(n + 1) = ${n} × ${n + 1}` : `n(n + 1)/2 = ${n} × ${n + 1} ÷ 2`], null, v); }
  const seq = /((?:[-−]?\d+(?:\.\d+)?(?:\/\d+)?\s*,\s*){2,}[-−]?\d+(?:\.\d+)?(?:\/\d+)?)/.exec(s); const rest = seq && s.replace(seq[0], ' ').replace(/[.…]{2,}/g, ' ');
  if (seq && !/,\s*[a-z]\s*,/.test(s) && /\b(?:next|nth|sequence|series|a\.?p\.?|g\.?p\.?|progression|term|pattern)\b|अगल|पद|agl[aie]/i.test(rest)) {
    if (/how many|kitne|\b(?:stones?|largest|smallest|between|first term (?:greater|less)|negative|integers? (?:in|are|belong))\b/i.test(rest) && !/sum/i.test(rest)) return null; const list = numbers(seq[0]); const q = list && sequence(list); if (!q) return null; if (/\d/.test(rest) && !new RegExp(NTH, 'i').test(rest) && !/(\d{1,6}) (?:terms|pad)/i.test(rest)) return null;
    const rule = q.kind === 'add' ? `Each one is ${text(q.d)} more than the one before.` : q.kind === 'times' ? `Each one is ${text(q.d)} times the one before.` : q.kind === 'pair' ? 'Each one is the two before it, added.' : `The steps between them grow by ${text(q.d)} each time.`;
    const nth = new RegExp(NTH, 'i').exec(rest); const total = /\bsum\b|total|yog|योग/i.test(rest) && /(?:first |pehle )?(\d{1,6}) (?:terms|pad)/i.exec(rest);
    if (total && q.sum) { const v = q.sum(Number(total[1])); return say(`The first ${total[1]} terms add up to ${show(v)}`, [rule, q.kind === 'add' ? 'Sum = n/2 × (2a + (n − 1)d)' : 'Sum = a(rⁿ − 1)/(r − 1)'], null, v); }
    if (/\bsum\b/i.test(rest) && q.forever) return say(`All of them together add up to ${show(q.forever)}`, [rule, 'Sum = a/(1 − r)'], null, q.forever);
    if (/\bsum\b/i.test(rest)) return null;
    if (nth) { const v = q.term(Number(nth[1])); return say(`Term ${nth[1]} is ${show(v)}`, [rule], null, v); }
    if (/\bnth\b/i.test(rest) && q.kind === 'add') return say(`Term n is ${text(add(q.a, mul(sub(sym('n'), num(1)), q.d)))}`, [rule]);
    const v = q.term(list.length + 1); return say(`Next comes ${show(v)}`, [rule], null, v);
  }
  // matrices
  m = /(?:determinant|det|inverse|multiply|product|transpose)/i.exec(s); const ms = m && [...s.matchAll(/\[\s*\[.*?\]\s*\]|\[[^[\]]*;[^[\]]*\]/g)].map((x) => matrix(x[0]));
  if (ms?.length && ms.every(Boolean)) {
    const k = m[0].toLowerCase();
    if (k.startsWith('det')) { const d = determinant(ms[0]); return d && say(`Determinant = ${show(d)}`, [], null, d); }
    if (k === 'inverse') { const d = inverse(ms[0]); return !d ? null : d.none ? say('This matrix has no inverse, because its determinant is 0.') : say(`The inverse is\n${matrixText(d.m)}`, [`The determinant is ${text(d.d)}.`]); }
    if (k === 'transpose') return say(matrixText(ms[0][0].map((_, j) => ms[0].map((r) => r[j]))));
    if (ms.length === 2) { const p = product(...ms); return p ? say(`The product is\n${matrixText(p)}`) : say('These two can\'t be multiplied. The first needs as many columns as the second has rows.'); }
  }
  return null;
}

const PAIR = /\(\s*([^(),]+)\s*,\s*([^(),]+)\s*\)/g;
const PLAIN_POINTS = new Set(('a an the what is are of for find calculate compute determine give tell me please how many units long length line segment straight that which passes passing passes through goes going and with has have having whose endpoints endpoint points point ends at from to between joining joins connecting coordinates coordinate slope gradient distance midpoint mid equation in slope intercept form simplest radical express your answer as an ordered pair common fraction simplified passing contains containing containing '
  + 'bindu binduo binduon bindu se hokar jaane jane wali rekha ka ki ke samikaran nikalo batao gyat kijiye kya hai doori duri beech bich madhya aur ko milane jodne dhalaan dhal hoga hogi').split(' '));
function points(s) {
  const got = [...s.matchAll(PAIR)].map((m) => [read(m[1]), read(m[2])]); if (got.length !== 2 || got.flat().some((e) => !e)) return null;
  const [[a, b], [c, d]] = got; const rest = s.replace(PAIR, ' '); if (/\bsum of the coord|\bcurve\b|\bplotted\b|\b(?:intersect|cross|meet)\w*\b|-?axis\b|midpoint of .*what (?:is|are) the coord|is the midpoint/i.test(rest)) return null;
  if (got.flat().some((e) => letters(e).size) || (/[a-z]/i.test(rest) && !rest.toLowerCase().replace(/\\[a-z]+/g, ' ').match(/[a-z]+/g).every((w) => PLAIN_POINTS.has(w)))) return null;
  if (/\bdistance\b|\bdoori\b|दूरी|\blong\b|\blength\b/i.test(rest)) { const v = simplify(sqrt(add(mul(sub(c, a), sub(c, a)), mul(sub(d, b), sub(d, b))))); return say(`Distance = ${show(v)}`, [`√((${text(c)} − ${text(a)})² + (${text(d)} − ${text(b)})²)`], null, v); }
  if (/\bmid-?point\b|मध्य ?बिंदु/i.test(rest)) { const v = [simplify(div(add(a, c), num(2))), simplify(div(add(b, d), num(2)))]; return say(`Midpoint = (${v.map(text).join(', ')})`, [], null, v); }
  if (/\b(?:slope|gradient|line|equation)\b/i.test(rest)) {
    if (same(a, c)) return say(`The line goes straight up: x = ${text(a)}. It has no slope.`);
    const m = simplify(div(sub(d, b), sub(c, a))); if (/slope|gradient/i.test(rest) && !/equation/i.test(rest)) return say(`Slope = ${show(m)}`, [`(${text(d)} − ${text(b)}) ÷ (${text(c)} − ${text(a)})`], null, m);
    return say(`y = ${text(simplify(add(mul(m, sym('x')), sub(b, mul(m, a)))))}`, [`The slope is ${text(m)}.`]);
  }
  return null;
}

function percent(s) {
  const N = '([\\d.,]+)'; const r = (x) => read(x.replace(/,/g, ''));
  let m = new RegExp(`^(?:what|kitna|kitne|how many) (?:percent(?:age)?|%) (?:of|is) ${N} (?:is|of) ${N}$`, 'i').exec(s); const of = m && / of [\d.,]+ is /i.test(s);
  let part; let whole; if (m) [part, whole] = of ? [m[2], m[1]] : [m[1], m[2]];
  if (!m) { m = new RegExp(`^${N} is (?:what|how many|how much) (?:percent(?:age)?|%) of ${N}$`, 'i').exec(s) ?? new RegExp(`^${N} (?:out of|as a percent(?:age)? of) ${N}(?: (?:as a |in |ka )?(?:percent(?:age)?|%))?$`, 'i').exec(s) ?? new RegExp(`^${N}[, ]+${N} (?:ka|का) (?:kitna|kitne|कितना|कितने) (?:percent|pratishat|%|प्रतिशत|परसेंट)(?: (?:hai|h|hota hai|है))?$`, 'iu').exec(s); if (m) [, part, whole] = m; }
  if (m) { if (!value(r(whole))) return null; const v = simplify(mul(div(r(part), r(whole)), num(100))); return say(`${part} is ${show(v).replace(/,? which is about (\S+)$/, '% (about $1%)').replace(/^([^%]*)$/, '$1%')} of ${whole}`, [`${part} ÷ ${whole} × 100`], null, v); }
  if (!m) { m = new RegExp(`^${N} (?:ka|का) ${N} (?:kitna|kitne|कितना|कितने) (?:percent|pratishat|%|प्रतिशत|परसेंट)(?: (?:hai|h|hota hai|होता है|है))?$`, 'iu').exec(s); if (m) { [, whole, part] = m; const v = simplify(mul(div(r(part), r(whole)), num(100))); return say(`${part} is ${decimal(value(v))}% of ${whole}`, [`${part} ÷ ${whole} × 100`], null, v); } }
  m = new RegExp(`^(?:the )?percent(?:age)? (?:change|increase|decrease|difference|badlav) (?:from|between) ${N} (?:to|and) ${N}$`, 'i').exec(s); if (m) { const v = simplify(mul(div(sub(r(m[2]), r(m[1])), r(m[1])), num(100))); const up = value(v) >= 0; return say(`It ${up ? 'went up' : 'went down'} by ${decimal(Math.abs(value(v)))}%`, [`Difference ${text(sub(r(m[2]), r(m[1])))}, divided by the old value ${m[1]}, times 100.`], null, v); }
  m = new RegExp(`^(increase|decrease|reduce) ${N} by ${N} ?(?:%|percent)$`, 'i').exec(s); if (m) { const k = /inc/i.test(m[1]) ? 1 : -1; const part2 = simplify(div(mul(r(m[2]), r(m[3])), num(100))); const v = add(r(m[2]), scale(part2, rat(k))); return say(show(v), [`${m[3]}% of ${m[2]} is ${show(part2)}. ${k > 0 ? 'Add' : 'Take away'} it.`], null, v); }
  m = new RegExp(`^${N} is ${N} ?(?:%|percent) of (?:what|which)(?: number)?$`, 'i').exec(s); if (m) { const v = simplify(div(mul(r(m[1]), num(100)), r(m[2]))); return say(show(v), [`${m[1]} × 100 ÷ ${m[2]}`], null, v); }
  return null;
}

function algebra(s, original) {
  let inner = asks(s, 'factori[sz]e|factors?(?: of)?|factori[sz]ation|gunankhand|गुणनखंड|gunankhan');
  if (inner) { const e = maths(inner); if (e && letters(e).size) { const f = attempt(() => factor(simplify(e))); if (!f) return null; return f.changed ? say(`${text(simplify(e))} = ${f.text}`, [], 'Multiply it out, and you get the question back.', e) : say(`${text(e)} can't be split into smaller factors with whole numbers.`); } if (e && asRat(e) && isInt(asRat(e)) && asRat(e).n > 1n) return say(`${text(e)} = ${primeText(asRat(e).n)}`); }
  inner = asks(s, 'expand|multiply out|simplify|simplified form|reduce|saral|सरल|rationali[sz]e(?: the denominator)?(?: of)?|विस्तार'); if (inner) { const e = maths(inner); if (e) { const v = attempt(() => simplify(e)); return v && say(`${neat(inner)} = ${show(v)}`, [], null, v); } }
  // "for x", "x ki value", "find x if ..."
  let given = null; let body = s;
  let m = /^(?:(?:find|what is|calculate|determine|get|compute|evaluate|solve for)(?: the)?(?: values?(?: of)?)? |(?:for )?what (?:real |positive )?values? (?:of|for) )([a-zθ])(?: (?:is|are|does|will|satisf(?:y|ies)))*[\s,]*(?:if|when|given(?: that)?|such that|where|in|from|for which|so that|that|satisfy|:)?\s+(.+)$/i.exec(s); if (m && /[=<>≤≥]|\\[lg]e|\bequal/.test(m[2])) [, given, body] = m;
  m = !given && /^(?:solve|hal karo|हल करो)?\s*(.+?)[\s,]+(?:for|(?:me|mein|se|में|से)) ([a-zθ])(?: (?:ka|ki|का|की) (?:value|maan|मान|वैल्यू))?$/iu.exec(body.replace(new RegExp(`${KARO}$`, 'iu'), '')); if (m && /[=<>]/.test(m[1])) [, body, given] = m;
  m = !given && /^(?:agar |if |given |यदि |अगर |yadi )?(.+?)[\s,]+(?:(?:to|then|तो|toh)[\s,]+)?(?:(?:find|what is|what's|then)(?: the)?(?: value of)? )?([a-zθ])(?: (?:ka|ki|का|की) (?:value|maan|मान|वैल्यू))?$/iu.exec(body.replace(new RegExp(`${KARO}$`, 'iu'), '')); if (m && /[=<>]/.test(m[1])) [, body, given] = m;
  const verb = /^(?:solve|hal karo|हल करो|find|what|for what|agar|if|yadi|यदि|अगर)\b|\b(?:solve|hal|हल|roots?|solutions?|zeros?)\b/iu.test(s);
  body = body.replace(/^(?:(?:solve|find|what (?:is|are)|determine|calculate)\s+)?(?:the )?(?:(?:following |quadratic |linear |simultaneous |system of |given )*equations?(?: of)?:?\s*|inequality\s*:?\s*|(?:real )?(?:roots?|solutions?|zeros?|zeroes)(?: of| to)?(?: the)?(?: quadratic)?(?: equation| polynomial)?\s+)?/i, '').replace(/^(?:solve|hal karo|हल करो|let|given|agar|if|yadi|यदि|अगर)\s+/iu, '').replace(new RegExp(`(?:\\s+(?:ko|को|ka|का))?(?:\\s+(?:solve|hal|हल|सॉल्व|root|roots))?${KARO}$`, 'iu'), '').replace(/\s*,?\s+for\s+all\s+.*$/i, '').trim();
  // two known letters and a question: "if x = 2 and y = 3, find x² + y"
  m = /^(?:agar |if |given (?:that )?|let |yadi |when |यदि |अगर |suppose )?(.+?)[\s,.]+(?:(?:to|then|toh|तो)[\s,]+)?(?:find|what is|what's|then|evaluate|compute|calculate|(?:what|find) (?:is )?the value of|determine)(?: the)?(?: value)?(?: of)?\s+(.+)$/iu.exec(s) ?? /^(?:find|what is|evaluate|compute|calculate)(?: the)?(?: value)?(?: of)?\s+(.+?)[\s,]+(?:if|when|for|at|given(?: that)?|where)\s+(.+)$/i.exec(s);
  if (m) {
    const swapped = /^(?:find|what is|evaluate|compute|calculate)/i.test(s) && !/^(?:if|given|let|when)/i.test(s); const [facts, want] = swapped ? [m[2], m[1]] : [m[1], m[2]];
    const known = attempt(() => readEquations(facts.replace(/^that\s+/i, ''))); const e = attempt(() => read(want.replace(TAIL, '')));
    if (known?.every((q) => q.sign === '=') && e && letters(e).size && [...letters(e)].every((n) => lettersIn(known).includes(n))) {
      const easy = known.every((q) => letters(q.left).size === 1 && asRat(simplify(q.right)) !== null && read([...letters(q.left)][0]) && same(q.left, sym([...letters(q.left)][0])));
      let v = null;
      if (easy) v = attempt(() => simplify(known.reduce((x, q) => put(x, [...letters(q.left)][0], q.right), e)));
      else { const names = lettersIn(known); const sets = names.length === 1 && known.length === 1 ? attempt(() => { const g = solveOne(known[0], names[0]); return g && !g.wave && !g.about.length && g.exact.length ? g.exact.map((r) => ({ [names[0]]: r })) : null; }) : attempt(() => solveMany(known, names))?.sets; const all = sets?.map((k) => attempt(() => simplify(names.reduce((x, n) => put(x, n, k[n]), e)))); if (all?.length && all.every((k) => k && same(k, all[0]))) [v] = all; if (!v && known.length === 1) { const ratio = attempt(() => simplify(div(sub(known[0].left, ZERO), e))); if (ratio && asRat(ratio)) v = simplify(div(known[0].right, ratio)); } }
      if (v && !letters(v).size) return say(`${text(e)} = ${show(v)}`, [easy ? 'I put the numbers in the place of the letters.' : ''], null, v);
    }
  }
  if (/[=<>≤≥]|\\[lg]e|\bequals?\b|barabar|\bless than\b|\bgreater than\b/i.test(body)) {
    const list = attempt(() => readEquations(body.replace(/^(?:the )?(?:equation|inequality)\s+/i, '')));
    if (list && (verb || given || lettersIn(list).length <= 2)) {
      // "x = 5" alone is not a question, and "rent = 12000" is not maths
      if (!verb && !given && list.length === 1 && (/^\s*[a-z]\s*=\s*[-\d.,/]+\s*$/i.test(body) || !/\d/.test(body))) return null;
      return equation(list, given, original);
    }
    return null;
  }
  if (/\b(?:roots?|zeros?|zeroes|solve|solutions?|hal)\b/i.test(s) && !/\b(?:square|cube|under) root/i.test(s)) { const e = maths(body); if (e && letters(e).size === 1) return equation([{ left: e, sign: '=', right: ZERO }], null, original); }
  return null;
}

// A sum with roots, powers, sines and so on. Plain sums stay with the everyday calculator.
function number(s, original) {
  const inner = bare(s); if (!/\d|π|\bpi\b|\be\b/.test(inner)) return null;
  let t = inner.replace(/^(?:the )?(?:sum|product|difference|quotient) of (.+?) and (.+)$/i, (x, a, b) => { const op = /^(?:the )?(\w)/i.exec(x.replace(/^the /i, ''))[1].toLowerCase(); return `(${a}) ${{ s: '+', p: '*', d: '-', q: '/' }[op]} (${b})`; });
  t = t.replace(/^(?:the )?(square|cube) of (.+)$/i, (_, k, a) => `(${a})^${/sq/i.test(k) ? 2 : 3}`).replace(/^(.+?) (?:ka|का) (square|cube|वर्ग|घन|varg|ghan)$/iu, (_, a, k) => `(${a})^${/^(?:square|वर्ग|varg)$/iu.test(k) ? 2 : 3}`).replace(/^(.+?) (?:ka|का) (?:square root|root|vargmool|वर्गमूल)$/iu, 'sqrt($1)').replace(/^(.+?) (?:ka|का) (?:cube root|ghanmool|घनमूल)$/iu, 'cbrt($1)').replace(/^(?:the )?reciprocal of (.+)$/i, '1/($1)').replace(/(\d+\s*\/\s*\d+|\\d?frac\{\d+\}\{\d+\}|\bhalf|\d+%)\s+of\s+/gi, (_, a) => `(${/half/i.test(a) ? '1/2' : a})*`);
  // "sin 30" means 30 degrees unless π is there
  const inDegrees = !/°|circ|π|\bpi\b|\bdeg/i.test(t) && /\b(?:sin|cos|tan|cot|sec|cosec|csc)\b/i.test(t);
  if (inDegrees) t = t.replace(/\b((?:sin|cos|tan|cot|sec|cosec|csc)(?:\s*\^\s*\d+|[²³])?\s*\(?\s*[-−]?\d+(?:\.\d+)?)(?![\d.]|\s*[)]?\s*°)/gi, '$1°');
  const e = read(t); if (!e) return null;
  if (letters(e).has('i')) return null;
  if (letters(e).size) return /^\s*[a-zθ]\s*$|=/i.test(t) || !/[-+*/^²³(√]|\b(?:sin|cos|tan|ln|log)\b/i.test(t) || !/\d|sin|cos|tan|²|³/.test(t) ? null : say(`${neat(t)} = ${show(simplify(e))}`, [], null, simplify(e));
  const v = simplify(e);
  const n = value(v); if (!Number.isFinite(n) && !asRat(v)) return null;
  const plain = /^[\d\s.,+\-*/×÷−%()]+$/.test(tidy(t)); const r = asRat(v);
  if (plain && !(r && !isInt(r) && /\//.test(t) && !/\./.test(t) && r.d !== 1n)) return null;
  if (/^\s*[\d.,%]+\s*$/.test(t)) return null;
  if (plain && /^\s*\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*\d{2,4})?\s*$/.test(t)) return null; // a date
  return say(`${neat(t)} = ${show(v)}`, [], inDegrees && t.includes('°') ? 'I read the angle in degrees.' : null, v);
}
const neat = (t) => tidy(t).replace(/\s*([+/=-])\s*/g, ' $1 ').replace(/\*/g, ' × ').replace(/\^\((\w+)\)|\^(\d+)/g, (_, a, b) => ((a ?? b).match(/^\d+$/) ? (a ?? b).replace(/./g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]) : `^(${a})`)).replace(/ - /g, ' − ').replace(/^ − /, '−').replace(/\bsqrt\s*\((\d+)\)|\bsqrt (\d+)/g, (_, a, b) => `√${a ?? b}`).replace(/\bsqrt\b/g, '√').replace(/\bcbrt\b/g, '∛').replace(/choose\((\d+),(\d+)\)/g, '$1C$2').replace(/arrange\((\d+),(\d+)\)/g, '$1P$2').replace(/ \/ /g, '/').replace(/\s+/g, ' ').trim().replace(/\(\(([^()]+)\)\/\(([^()]+)\)\)/g, (_, a, b) => { const p = (x) => (/^\s*[\w.√π]+\s*$|^\s*sqrt\s*\w+\s*$/.test(x) ? x.trim() : `(${x.trim()})`); return `${p(a)}/${p(b)}`; }).replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');

// ---------- short stories ----------

const HOW_MANY = /\b(?:how (?:many|much|far|long|old|tall|deep|big|high)|kitn[aeiy]\w*|what (?:is|was|will be|are|were) the (?:total|sum|difference|cost|price|number|amount|weight|length|distance)|find the (?:total|number|cost))\b|कितन|कितऩ/iu;
const YEAR = /(?:^|[^₹$\d.,])(?:1[89]|20)\d\d(?![\d,.%])/;
const MONEY_YEAR = /(?:₹|\$|\brs\.? ?|rupees? ?)(?:1[89]|20)\d\d/i;
/** Cheap check, before the network is loaded: two or more numbers and a "how many". */
export const looksLikeStory = (input) => { const t = String(input); if (t.length > 900 || !HOW_MANY.test(t)) return false; const { numbers: list } = readStory(t); return list.length >= 2 && list.length <= 6 && !(/\b(?:in|since|from|year|mein|between|saal|sal) (?:1[89]|20)\d\d\b/i.test(t) && YEAR.test(t) && !MONEY_YEAR.test(t)); };
const SURE = 0.9;
// Stories that ask for more than plus, minus, times and divide: choices, unit changes the story does not spell out, sizes of squares and digits.
const NOT_A_SUM = /\b(?:how many|kitn\w+|in) (?:different|distinct|possible|ways|alag|bhinn|tarah|tareeq\w*|tarike)\b|कितने (?:अलग|भिन्न|तरीक|प्रकार)|\b(?:cubic|decades?|diagonal|vikarn|digits?|ank ek|perfect square|probab\w+|prime|square root|cube root|north|south|east|west|consecutive)\b|\\(?:frac|sqrt|le|ge|text)|\$\s*[a-z]\b|\$`/i;
const MIXED_MONEY = (t) => /[$₹]|\b(?:dollars?|rupees?|rupaye)\b|रुपय|रुपए/i.test(t) && /\b(?:cents?|paise|paisa)\b|पैसा|\d पैसे/i.test(t) && !/(?:how many|how much|kitn\w*) (?:cents|paise|paisa)/i.test(t);
// "3 pizzas for $8 each ... for the three pizzas": the same three, said twice.
const saidTwice = (t) => /\b(?:the|these|those|all) (?:two|three|four|five|six|seven|eight|nine|ten|\d+)\b/i.test(t);
/** The network reads the story and picks the sum. Plain arithmetic works it out. Null when it is not sure enough. */
export async function solveStory(input) {
  if (!looksLikeStory(input) || NOT_A_SUM.test(input) || MIXED_MONEY(String(input))) return null;
  const { judgeStory } = await import('./maths-words-net.js'); const got = await judgeStory(input); if (!got || got.sure < SURE || got.doubt || (new Set(got.used).size < got.used.length && saidTwice(input))) return null;
  if (!Number.isInteger(got.value) && got.used.every(Number.isInteger) && !/\b(?:how much|average|ausat|hours?|ghant\w*|km|kg|litres?|liters?|cost|price)\b|रुपय|₹|\$|औसत|कितन[ाी]|घंट|kitn[ai]\b/i.test(input)) return null; // two thirds of a biscuit
  const n = (v) => (v < 0 ? `(${decimal(v, 4)})` : decimal(v, 4)); const v = got.value; const sign = /₹|rupee|rupay|rupye|रुपये|रुपए|\brs\b/i.test(input) && /how much|kitn[aei]* (?:paise|paisa|rupaye|rupye|rupay|kharch|bill)|money|cost|price|कितने (?:रुपये|पैसे|रुपए)|कितना (?:खर्च|पैसा)/i.test(input) ? '₹' : '';
  return say(`${sign}${decimal(v, 2)}`, [got.sum(n)], 'I picked this sum from your story, so check that it is the one you meant.', v);
}

// ---------- the same question in other words ----------

const KIJIYE = '(?:\\s*(?:gy?a+t|gyaat|nikaliye|hal|saral|ganna|vyakt|find)?\\s*(?:kijiye|kijie|karein|karen|karo|kya hai|kya hoga|kitna hai|kitna hoga|kitni hai|kitni hogi|kitna|kiske barabar hai|hai|batao|nikalo|nikaliye))*';
const AGAIN = [
  [/\bthe following (?:expression|equation|system|inequality|sum)s?\b\s*[:.]?|\bnimn(?:alikhit)?(?: ko)?\b\s*:?/gi, ' '],
  [/\bthe (?:value of the )?expression (?=[^a-z]|[a-z]\b)/gi, ' '],
  [new RegExp(`^(?:yadi|agar)\\s+(.+?)(?:\\s+(?:hai|ho))?\\s*,?\\s+(?:to|toh|tab)\\s+(.+?)(?:\\s+(?:ka maan|ki value|ka value|ka mulya))?${KIJIYE}$`, 'i'), 'if $1, find $2'],
  [new RegExp(`^([a-z])\\s+(?:ke liye|ke kin[^=<>]*?ke liye|ke kis[^=<>]*?par|ka maan)[^=<>:]*?(?:kijiye|karein|hai ki)?\\s*:?\\s+([^a-z]*[a-z(|\\\\√\\d][^:]*[=<>≤≥].*?)(?:\\s+(?:satya|santusht)\\b.*)?$`, 'i'), 'solve $2 for $1'],
  [new RegExp(`^(?:[a-z]+\\s+(?:kijiye|karein)\\s*(?:aur [^:]*?(?:kijiye|karein))?\\s*:?|maan gya+t kijiye:?)\\s*(.+)$`, 'i'), (m, a) => (/^vista/i.test(m) ? `expand ${a}` : /^saral/i.test(m) ? `simplify ${a}` : /^gunan/i.test(m) ? `factor ${a}` : /^hal/i.test(m) ? `solve ${a}` : a)],
  [new RegExp(`^(.+?)\\s*[.]?\\s+(?:ka maan|ki value|ka mulya)(?!\\w)${KIJIYE}$`, 'i'), '$1'],
];
const reword = (s) => { let t = s.replace(/\\leq?(?![a-z])/g, '≤').replace(/\\geq?(?![a-z])/g, '≥').replace(/\b(ke liye)\s+(?:(?:yeh|vah|nimn|samikaran|asamika|satya|hai|ki|ko)\s+)+/gi, '$1 ').replace(/[.,;]\s*(\$+|\\\]|\\\))/g, '$1').replace(/\$+/g, ' ').replace(/\\[[\]()]/g, ' ').replace(/\\(?:begin|end)\{(?:align|equation|gather)\*?\}/g, ' ').replace(/(?<!\\)&/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s*[.?]+$/, ''); for (const [a, b] of AGAIN) t = t.replace(a, b).replace(/\s+/g, ' ').trim(); return t; };
// "f(x) = x² + 1, find f(3)" and "f(g(2))"
function rules(s) {
  const t = s.replace(/\\left|\\right/g, '').replace(/\$+/g, ' '); const defs = [...t.matchAll(/\b([fghpq])\s*\(\s*([a-z])\s*\)\s*=\s*(.+?)(?=\s*(?:,|;|\.(?!\d)|\band\b|\baur\b|\bhai\b|\bwhat\b|\bfind\b|\bthen\b|\bcompute\b|\bto\b|$))/gi)]; if (!defs.length || new Set(defs.map((d) => d[1])).size !== defs.length) return null;
  const f = Object.fromEntries(defs.map((d) => [d[1], { x: d[2], e: attempt(() => read(d[3])) }])); if (Object.values(f).some((d) => !d.e || [...letters(d.e)].some((n) => n !== d.x))) return null;
  const rest = defs.reduce((r, d) => r.replace(d[0], ' '), t); const calls = rest.match(/\b[fghpq]\s*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g); if (calls?.length !== 1 || /[=<>]|\b(?:if|inverse|domain|range|sum|all|how many|smallest|largest|constant|coefficient|degree|remainder|roots?|times|product|difference)\b/i.test(rest.replace(/^\s*(?:if|let|given|suppose)\b/i, ''))) return null;
  const work = (c) => { const m = /^([fghpq])\s*\((.*)\)$/.exec(c.trim()); if (m && f[m[1]]) return simplify(put(f[m[1]].e, f[m[1]].x, work(m[2]))); const e = read(c); if (!e || [...letters(e)].some((n) => 'fghpq'.includes(n))) throw new TypeError('letters'); return e; };
  const left = rest.replace(calls[0], ' '); if (/\d|[+*/^]/.test(left)) return null; if (/^[fghpq]\s*\(\s*[a-z]\s*\)$/.test(calls[0].trim())) return null; const v = work(calls[0]); return say(`${calls[0].replace(/\s+/g, '')} = ${show(v)}`, [`Put ${text(attempt(() => work(calls[0].trim().slice(2, -1))) ?? sym('x'))} in place of ${f[calls[0][0]].x} in ${calls[0][0]}(${f[calls[0][0]].x}) = ${text(f[calls[0][0]].e)}.`], null, v);
}

const ASKED_LAST = /^(.*?)((?:=|\bequals?(?: to)?\b|\bbarabar\b|बराबर)\s*(?:hai\s*)?-?\d+(?:\.\d+)?)\s+([a-z])\s+((?:ka |ki |का |की )?(?:maan |value |मान |वैल्यू )?(?:nikalo|nikaalo|nikal do|nikaliye|batao|bata do|bataiye|find karo|solve karo|kya hai|kya hoga|kitna hai|kitna hoga|निकालो|निकालिए|बताओ|बताइए|क्या है|कितना है).*)$/iu;
export function solveMaths(input) {
  // "2x + 3 = 11 x nikalo": spoken without a comma, the last letter is what to find, not part of the 11.
  const original = oneFigure(input).trim().replace(ASKED_LAST, (all, a, b, l) => (new RegExp(`(?<![a-z])${l}(?![a-z])`, 'i').test(a) ? `find ${l} if ${a}${b.replace('बराबर', '=')}` : all)); if (!original || original.length > 700) return null;
  const s = strip(original); const words = () => formula(original) ?? shapeProblem(original); if (!looksMaths(s) || s.length > 500) return words();
  try {
    const rule = attempt(() => rules(original)); if (rule) return rule;
    if (/(?:^|[^a-z\\])i(?![a-z])/.test(original.replace(/\bi (?=[a-z]{2,})/g, ' ')) && /[-+*/^\d)}]\s*i(?![a-z])|(?<![a-z\\])i\s*[-+*^)}]/.test(original) || /\\(?:cdots|ldots|dots)\b|[.…]{3}/.test(original) && !/,\s*(?:\\[lc]?dots|\.{3}|…)|sum|series|sequence/i.test(original) || /\\?(?:cot|sec|csc)\s*\^\s*\{?-1/.test(original)) return null;
    // An imaginary number, a rule for f, or a guess at letters from a picture: not something these rules can read.
    if (/\d\s?i\b(?!n)|\bf\s*\([^()]*\)[^=]*=[^=]*\bf\s*\(|\bcomplex\b/i.test(s)) return words();
    const all = (x) => calculus(x) ?? points(x) ?? lists(x) ?? percent(x) ?? algebra(x, x) ?? number(x, x);
    const first = calculus(s) ?? points(s) ?? lists(s) ?? percent(s) ?? algebra(s, original) ?? number(s, original) ?? words(); if (first) return first;
    const other = strip(reword(original)); return other !== s && looksMaths(other) ? all(other) : null;
  } catch (error) {
    if (error instanceof TypeError || error instanceof ReferenceError || error instanceof RangeError) return null;
    return { zero: say('That has no answer, because it divides by zero.'), complex: say('That has no real answer. The even root of a negative number is imaginary.'), log: say('That has no answer. A log needs a number above 0.'), 'too big': say('That number is too big for me to write out.') }[error.message] ?? null;
  }
}
