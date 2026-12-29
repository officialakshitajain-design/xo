// Short stories with a sum in them: "Rahul had 12 mangoes, he ate 5. How many are left?"
// Every sum the numbers allow is tried, and a small network says which one the story asks for.
// This file reads the story and lists the sums. maths-words-net.js judges them.
import { FIGURES, spell } from './hindi.js';

// One spelling for a word in English, Hindi letters or Hindi typed in English letters.
export const fold = (w) => {
  let s = w.replace(/aa/g, 'a').replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u').replace(/w/g, 'v').replace(/ph/g, 'f').replace(/z/g, 'j').replace(/([kgcjtdbs])h/g, '$1').replace(/(.)\1/g, '$1').replace(/[’']s?$/, '');
  if (s.length > 4) s = s.replace(/(?:ing|ed|es|en|on|an)$/, '');
  if (s.length > 3) s = s.replace(/[seaoiun]$/, '');
  return s;
};

const UNITS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export const SAID = new Map([...UNITS.map((w, i) => [w, i]), ...TENS.map((w, i) => [w, 20 + 10 * i]),
  ...Object.entries({ ek: 1, teen: 3, tin: 3, char: 4, chaar: 4, panch: 5, paanch: 5, pach: 5, chhah: 6, chah: 6, chhe: 6, chhai: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10, dus: 10, gyarah: 11, barah: 12, bees: 20, bis: 20, tees: 30, pachas: 50, pachaas: 50, twice: 2, double: 2, doubled: 2, dugna: 2, duguna: 2, duguni: 2, dugni: 2, thrice: 3, triple: 3, tripled: 3, tiguna: 3, tigna: 3, tiguni: 3, dozen: 12, darjan: 12, half: 0.5, adha: 0.5, aadha: 0.5, adhe: 0.5, aadhe: 0.5, adhi: 0.5, aadhi: 0.5, quarter: 0.25, chauthai: 0.25, sau: 100 })]);
SAID.delete('zero');

// "do sau pachas" is 250 and "two thousand five hundred" is 2500. Only whole phrases with a sau, hazaar, hundred and so on in them.
const SCALE = [[/^(?:sau|hundred)$/, 100], [/^(?:ha[jz]a+r|thousand)$/, 1e3], [/^la(?:kh|c)s?$/, 1e5], [/^(?:karod|kar+or|crores?)$/, 1e7], [/^millions?$/, 1e6]];
const scaleOf = (w) => SCALE.find(([re]) => re.test(w))?.[1];
const PART = { dedh: 1.5, dedha: 1.5, dhai: 2.5, dhaai: 2.5, adhai: 2.5 }; const ALSO = { sava: 0.25, sadhe: 0.5, saadhe: 0.5, sade: 0.5, paune: -0.25 };
const FOLDED = new Map([...FIGURES].filter(([, n]) => n > 2).map(([w, n]) => [fold(spell(w)), n]));
const small = (w) => (/^\d+(?:\.\d+)?$/.test(w) ? Number(w) : w === 'do' ? 2 : PART[w] ?? (/^(?:twice|double\w*|thrice|triple\w*|half|quarter|dozen|d[au]r?jan|[at]+dh.*|d[iu]g?un.*|t[i]g[u]?n.*|chauthai)$/.test(w) ? undefined : SAID.get(w) ?? FOLDED.get(fold(w))));
export function countWords(input) {
  const parts = input.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(?=[a-z])/g, '$1 ').split(/(\s+)/); if (!parts.some((w) => scaleOf(w.replace(/[.,!?;]+$/, '')))) return input;
  const bare = parts.map((w) => w.replace(/[.,!?;]+$/, '')); const out = [];
  for (let i = 0; i < parts.length; i += 2) {
    // take the longest run of number words that has a scale word in it
    let at = i; let total = 0; let part = null; let scales = 0; let add = 0; let end = i - 1; let last = Infinity;
    for (; at < parts.length; at += 2) {
      const w = bare[at]; const scale = scaleOf(w);
      if (scale) { if (scale === 100 && (part ?? 1) < 100) { part = ((part ?? 1) + add) * 100; } else if (scale > 100 && scale < last) { total += ((part ?? 1) + add) * scale; part = null; last = scale; } else break; add = 0; scales += 1; end = at; }
      else if (ALSO[w] !== undefined && add === 0 && (part === null || scales)) { const n = small(bare[at + 2] ?? ''); if (!n && !scaleOf(bare[at + 2] ?? '')) break; add = ALSO[w]; }
      else if (w === 'and' && scales && small(bare[at + 2] ?? '') && !/^\d/.test(bare[at + 2])) continue;
      else { const n = small(w); if (n === undefined || add && part !== null) break; if (/^\d/.test(w) && at > i && (n < 10 || !/^\d/.test(bare[i]))) break; if (w === 'do' && !scaleOf(bare[at + 2] ?? '')) break; if (part === null) part = n; else if (part >= 100 && part % 100 === 0 && n < 100) part += n; else if (part >= 20 && part < 100 && part % 10 === 0 && n < 10 && !/^\d/.test(w)) part += n; else if (part % 100 >= 20 && part % 10 === 0 && n < 10 && !/^\d/.test(w)) part += n; else break; if (scales || at === i) end = Math.max(end, scales ? at : end); }
      if (/[.,!?;]$/.test(parts[at])) { at += 2; break; }
    }
    if (scales && end >= i) { const n = Number((total + (part ?? 0)).toPrecision(12)); out.push(String(n) + (/[.,!?;]+$/.exec(parts[end])?.[0] ?? ''), parts[end + 1] ?? ''); i = end; } else out.push(parts[i], parts[i + 1] ?? '');
  }
  return out.join('');
}

const ASKS = /^(?:how|what|find|calculate|kitn[aeiy]*|kitane|kitani|kya|kia|kaun|konsa|which|batao|bataiye|bataie|btao)$/;
const EACH = /^(?:each|every|per|har|harek|pratyek|prati|apiece|ek-ek|pratiek)$/;

// What the words near a number say happened to it. English, and Hindi in English letters.
const HAPPENS = Object.entries({
  left: 'left remain remaining remains bache bacha bachi bachey bach shesh baki baaki bachenge bachega bachegi',
  lose: 'gave give gives lost lose loses ate eat eats eaten sold sell sells spent spend spends used use broke broken flew died took removed donated threw away dropped fell paid pay cut burned melted shared di die diye diya de dedi dedo khaya khaye khayi khaa kha khali becha beche bechi bech kharch kharcha kho khoye khoya kho gaye gaya gir toot tut tute toote phate ud mar nikale nikala baant bant bata utre utar utara utari utri chale chala chhod hataye hata utare istemal prayog fat phat',
  gain: 'bought buy buys got get gets found find received receive picked collected collect earned earn earns won added add adds joined arrived came made make baked grew planted plant harvested caught borrowed saved gathered kharide kharida kharidi kharidin khareeda khareede khareedi liye liya li le mile mila mili milin paye paya jode joda jodi aaye aaya aayi aa aae jeete jeeta jiti kamaye kamaya kamae banaye banaya banayi banae banai lagaye lagae ugaye ugai tode todi ikattha ekatrit jama dale dala daali chadhe chadha chadhi boarded baithe rakhe rakha rakhi',
  have: 'had has have there were was are contains tha the thi thin hai hain h pas paas',
  each: 'each every per apiece har harek pratyek prati barabar equally equal saman',
  over: 'more extra additional older taller longer farther heavier zyada jyada jyaada zyaada adhik bada badi lamba mehnga',
  under: 'less fewer younger shorter lighter cheaper lower kam chhota chhoti sasta',
  total: 'total altogether sum combined together kul milakar poora poore sabhi sab',
  need: 'need needs needed require required chahiye chahie wants',
  times: 'times twice double thrice triple guna gune guni dugna dugni tiguna',
}).flatMap(([k, l]) => l.split(' ').map((w) => [w, k]));
const DOES = new Map([...HAPPENS].reverse().flatMap(([w, k]) => [[w, k], [fold(w), k]]).filter(([w]) => w.length > 1));
const KINDS = ['', ...new Set(DOES.values())];
export const doing = (w) => Math.max(0, KINDS.indexOf(DOES.get(w.raw) ?? DOES.get(w.w) ?? (EACH.test(w.raw) ? 'each' : '')));

/** The numbers of a story, each with the words around it, and the words of the question. */
export function readStory(input) {
  let t = String(input).normalize('NFC').replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d)).replace(/[।]/g, ' . ');
  t = countWords(spell(t).toLowerCase().replace(/(\d),(?=\d{2,3}\b)/g, '$1').replace(/₹\s*/g, ' rupees ')).replace(/₹|\brs\.?(?=\s*\d)|\binr\b|\$|€|£/g, ' rupees ').replace(/(\d)\s*\/-/g, '$1 ');
  t = t.replace(/(\d)([a-z])/g, '$1 $2').replace(/(\d+)\s*\/\s*(\d+)/g, (_, a, b) => (+b ? String(+a / +b) : _)).replace(/%/g, ' percent ').replace(/\b(\d+) (?:dozens?|darjan)\b/g, (_, n) => String(12 * n)).replace(/\bdo (?=[a-z]+ (?:hai|the|thi|di|de|li|le|kha|aur)\b)/g, '2 ');
  t = t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[- ](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => SAID.get(a) + SAID.get(b)).replace(/([.!?,;])(?=\s|$)/g, ' $1 ');
  const raw = t.match(/\d+(?:\.\d+)?|[a-z][a-z'’]*|[.!?,;]/g) ?? [];
  const words = []; const numbers = []; let clause = 0; let sentence = 0; let asked = -1;
  raw.forEach((w) => {
    if (/^[.!?]$/.test(w)) { sentence += 1; clause += 1; return; }
    if (/^[,;]$/.test(w) || /^(?:but|then|lekin|phir|fir|parantu|yadi|agar|if)$/.test(w)) { clause += 1; if (/^[,;]$/.test(w)) return; }
    const value = /^\d/.test(w) ? Number(w) : SAID.get(w);
    const at = words.length; if (ASKS.test(w)) asked = clause;
    words.push({ w: value === undefined ? fold(w) : '#', raw: w, clause, sentence, value });
    if (value !== undefined) numbers.push({ value, at, clause, sentence, said: !/^\d/.test(w) });
  });
  if (asked < 0) asked = clause - 1;
  // "1 shop", "one day": mostly not part of the sum
  const real = numbers.filter((n) => n.value !== 1 || /^(?:mor|aur|anoder|les|kam)$/.test(words[n.at + 1]?.w ?? ''));
  return { words, numbers: real.length > 1 ? real : numbers, asked };
}

export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ (h >>> 13)) >>> 15; };

// The shapes a sum can take. a, b, c, d are places for the numbers; `same` lists places that may be swapped.
const S = (id, n, fits, make, roles, links) => ({ id, n, fits, make, roles, links });
const up = (...i) => i.every((x, k) => !k || i[k - 1] < x);
const SHAPES = [
  S('a+b', 2, (a, b) => up(a, b), (a, b) => a + b, ['+', '+'], [[0, 1, '+']]),
  S('a-b', 2, () => true, (a, b) => a - b, ['+', '-'], [[0, 1, '-']]),
  S('a*b', 2, (a, b) => up(a, b), (a, b) => a * b, ['*', '*'], [[0, 1, '*']]),
  S('a/b', 2, () => true, (a, b) => a / b, ['n', '/'], [[0, 1, '/']]),
  S('up a/b', 2, () => true, (a, b) => (a % b ? Math.ceil(a / b) : NaN), ['n', '/'], [[0, 1, '/']]),
  S('a%b', 2, () => true, (a, b) => (b > 1 && a > b && a % b ? a % b : NaN), ['n', '/'], [[0, 1, '/']]),
  S('a+b+c', 3, up, (a, b, c) => a + b + c, ['+', '+', '+'], [[0, 1, '+'], [1, 2, '+'], [0, 2, '+']]),
  S('a+b-c', 3, (a, b) => a < b, (a, b, c) => a + b - c, ['+', '+', '-'], [[0, 1, '+'], [0, 2, '-'], [1, 2, '-']]),
  S('a-b-c', 3, (a, b, c) => b < c, (a, b, c) => a - b - c, ['+', '-', '-'], [[0, 1, '-'], [0, 2, '-'], [1, 2, '+']]),
  S('a*b*c', 3, up, (a, b, c) => a * b * c, ['*', '*', '*'], [[0, 1, '*'], [1, 2, '*'], [0, 2, '*']]),
  S('a*b/c', 3, (a, b) => a < b, (a, b, c) => (a * b) / c, ['*n', '*n', '/'], [[0, 1, '*'], [0, 2, '/'], [1, 2, '/']]),
  S('a/b/c', 3, (a, b, c) => b < c, (a, b, c) => a / b / c, ['n', '/', '/'], [[0, 1, '/'], [0, 2, '/'], [1, 2, '*']]),
  S('a*b+c', 3, (a, b) => a < b, (a, b, c) => a * b + c, ['+*', '+*', '+'], [[0, 1, '*'], [0, 2, '+'], [1, 2, '+']]),
  S('a*b-c', 3, (a, b) => a < b, (a, b, c) => a * b - c, ['+*', '+*', '-'], [[0, 1, '*'], [0, 2, '-'], [1, 2, '-']]),
  S('c-a*b', 3, (a, b) => a < b, (a, b, c) => c - a * b, ['-*', '-*', '+'], [[0, 1, '*'], [2, 0, '-'], [2, 1, '-']]),
  S('(a+b)*c', 3, (a, b) => a < b, (a, b, c) => (a + b) * c, ['*+', '*+', '*'], [[0, 1, '+'], [0, 2, '*'], [1, 2, '*']]),
  S('(a-b)*c', 3, () => true, (a, b, c) => (a - b) * c, ['*+', '*-', '*'], [[0, 1, '-'], [0, 2, '*'], [1, 2, '*']]),
  S('(a+b)/c', 3, (a, b) => a < b, (a, b, c) => (a + b) / c, ['n+', 'n+', '/'], [[0, 1, '+'], [0, 2, '/'], [1, 2, '/']]),
  S('(a-b)/c', 3, () => true, (a, b, c) => (a - b) / c, ['n+', 'n-', '/'], [[0, 1, '-'], [0, 2, '/'], [1, 2, '/']]),
  S('a/b+c', 3, () => true, (a, b, c) => a / b + c, ['+n', '+/', '+'], [[0, 1, '/'], [0, 2, '+'], [1, 2, '+']]),
  S('a/b-c', 3, () => true, (a, b, c) => a / b - c, ['+n', '+/', '-'], [[0, 1, '/'], [0, 2, '-'], [1, 2, '-']]),
  S('c-a/b', 3, () => true, (a, b, c) => c - a / b, ['-n', '-/', '+'], [[0, 1, '/'], [2, 0, '-'], [2, 1, '-']]),
  S('a/(b+c)', 3, (a, b, c) => b < c, (a, b, c) => a / (b + c), ['n', '/+', '/+'], [[0, 1, '/'], [0, 2, '/'], [1, 2, '+']]),
  S('a/(b-c)', 3, () => true, (a, b, c) => a / (b - c), ['n', '/+', '/-'], [[0, 1, '/'], [0, 2, '/'], [1, 2, '-']]),
  S('a+b+c+d', 4, up, (a, b, c, d) => a + b + c + d, ['+', '+', '+', '+'], [[0, 1, '+'], [1, 2, '+'], [2, 3, '+']]),
  S('a+b+c-d', 4, (a, b, c) => up(a, b, c), (a, b, c, d) => a + b + c - d, ['+', '+', '+', '-'], [[0, 1, '+'], [1, 2, '+'], [0, 3, '-']]),
  S('a+b-c-d', 4, (a, b, c, d) => a < b && c < d, (a, b, c, d) => a + b - c - d, ['+', '+', '-', '-'], [[0, 1, '+'], [0, 2, '-'], [0, 3, '-'], [2, 3, '+']]),
  S('a-b-c-d', 4, (a, b, c, d) => up(b, c, d), (a, b, c, d) => a - b - c - d, ['+', '-', '-', '-'], [[0, 1, '-'], [0, 2, '-'], [0, 3, '-'], [1, 2, '+']]),
  S('a*b+c*d', 4, (a, b, c, d) => a < b && c < d && a < c, (a, b, c, d) => a * b + c * d, ['+*', '+*', '+*', '+*'], [[0, 1, '*'], [2, 3, '*'], [0, 2, '+']]),
  S('a*b-c*d', 4, (a, b, c, d) => a < b && c < d, (a, b, c, d) => a * b - c * d, ['+*', '+*', '-*', '-*'], [[0, 1, '*'], [2, 3, '*'], [0, 2, '-']]),
  S('a*b+c-d', 4, (a, b) => a < b, (a, b, c, d) => a * b + c - d, ['+*', '+*', '+', '-'], [[0, 1, '*'], [2, 3, '-'], [0, 2, '+']]),
  S('a*b+c+d', 4, (a, b, c, d) => a < b && c < d, (a, b, c, d) => a * b + c + d, ['+*', '+*', '+', '+'], [[0, 1, '*'], [2, 3, '+'], [0, 2, '+']]),
  S('d-a*b-c', 4, (a, b) => a < b, (a, b, c, d) => d - a * b - c, ['-*', '-*', '-', '+'], [[0, 1, '*'], [3, 2, '-'], [3, 0, '-']]),
  S('(a+b+c)*d', 4, (a, b, c) => up(a, b, c), (a, b, c, d) => (a + b + c) * d, ['*+', '*+', '*+', '*'], [[0, 1, '+'], [1, 2, '+'], [0, 3, '*']]),
  S('(a+b+c)/d', 4, (a, b, c) => up(a, b, c), (a, b, c, d) => (a + b + c) / d, ['n+', 'n+', 'n+', '/'], [[0, 1, '+'], [1, 2, '+'], [0, 3, '/']]),
  S('(a+b-c)/d', 4, (a, b) => a < b, (a, b, c, d) => (a + b - c) / d, ['n+', 'n+', 'n-', '/'], [[0, 1, '+'], [0, 2, '-'], [0, 3, '/']]),
  S('(a*b-c)/d', 4, (a, b) => a < b, (a, b, c, d) => (a * b - c) / d, ['n+*', 'n+*', 'n-', '/'], [[0, 1, '*'], [0, 2, '-'], [0, 3, '/']]),
  S('(a+b)*c-d', 4, (a, b) => a < b, (a, b, c, d) => (a + b) * c - d, ['+*+', '+*+', '+*', '-'], [[0, 1, '+'], [0, 2, '*'], [2, 3, '-']]),
  S('(a+b)*c*d', 4, (a, b, c, d) => a < b && c < d, (a, b, c, d) => (a + b) * c * d, ['*+', '*+', '*', '*'], [[0, 1, '+'], [0, 2, '*'], [2, 3, '*']]),
  S('a*b*c*d', 4, up, (a, b, c, d) => a * b * c * d, ['*', '*', '*', '*'], [[0, 1, '*'], [1, 2, '*'], [2, 3, '*']]),
  S('a*b*c+d', 4, (a, b, c) => up(a, b, c), (a, b, c, d) => a * b * c + d, ['+*', '+*', '+*', '+'], [[0, 1, '*'], [1, 2, '*'], [0, 3, '+']]),
  S('a*b*c-d', 4, (a, b, c) => up(a, b, c), (a, b, c, d) => a * b * c - d, ['+*', '+*', '+*', '-'], [[0, 1, '*'], [1, 2, '*'], [0, 3, '-']]),
  S('a*b*c/d', 4, (a, b, c) => up(a, b, c), (a, b, c, d) => (a * b * c) / d, ['*n', '*n', '*n', '/'], [[0, 1, '*'], [1, 2, '*'], [0, 3, '/']]),
];
const ROLES = [...new Set(SHAPES.flatMap((s) => s.roles)), 'unused', 'sum'];
export function orders(n, k, use) { const at = []; const go = () => { if (at.length === k) { use(at); return; } for (let i = 0; i < n; i += 1) if (!at.includes(i)) { at.push(i); go(); at.pop(); } }; go(); }

export { ROLES, SHAPES };

// ---------- a second look at the sum that was picked ----------

const TIME = /^(?:second|minute|hour|day|week|month|year|din|dino|ghant|ghante|hapt|mahin|saal|sal|vars|minat|sekand)/; const WEIGHT = [/^(?:kilogram|kilo|kg|kigra)/, /^(?:gram|gm|g)$/, /^(?:tan|ton|tons|tonnes?)$/, /^(?:lit|ltr|l$)/, /^(?:mil+i ?lit|ml)/, /^(?:km|kilomi|kilome)/, /^(?:meter|metre|mitar|m$)/, /^(?:cm|sentim|centim)/, /^(?:mil$|mile)/, /^(?:rupe|rupay|rupy|rupa)/];
const DESCRIBES = /^(?:mor|jyad|adik|aur|anoder|kam|les|few|big|smal|cot|cote|bad|bade|red|blue|gren|lal|nil|pil|har|big|other|new|naye|different)/;
/** Is there anything in the story that speaks against this sum? A wrong answer is worse than none. */
export function doubt(input, shape, idx) {
  const { words, numbers, asked } = readStory(input); const used = idx.map((i) => numbers[i]); const ops = shape === 'sum' ? '+' : shape; const only = (re) => re.test(ops) && !/[*/%]/.test(ops);
  const noun = (q) => { if (words[q.at - 1]?.w === 'rup' || /^rupe/.test(words[q.at - 1]?.raw ?? '')) return 'rupee'; for (let i = q.at + 1; i < Math.min(words.length, q.at + 4); i += 1) { const w = words[i]; if (w.sentence !== q.sentence || w.value !== undefined) break; if (!DESCRIBES.test(w.w)) return w.raw; } return ''; };
  const names = used.map(noun); const kind = (w) => (TIME.test(w) ? 'time' : WEIGHT.findIndex((r) => r.test(w)) >= 0 ? `m${WEIGHT.findIndex((r) => r.test(w))}` : '');
  const question = words.filter((w) => w.clause === asked || w.clause === asked + 1).map((w) => w.raw).join(' '); const all = words.map((w) => w.raw).join(' ');
  const plus = /^[abcd+()]+$/.test(ops); const minus = /-/.test(ops); const times = /\*/.test(ops);
  if (plus && /\b(?:left|remain\w*|bach[aeiy]\w*|bachi\w*|shesh)\b/.test(question)) return true;
  if (plus && /\b(?:how (?:many|much) (?:more|fewer|less)|kitn\w+ (?:adhik|zyada|jyada|kam)\w*|difference|antar)\b/.test(question) && !/\bkul|total|altogether\b/.test(question)) return true;
  if (times && used.length === 2 && names[0] && fold(names[0]) === fold(names[1])) return true;
  if (only(/[+-]/)) {
    const kinds = names.map(kind); const known = new Set(kinds.filter(Boolean)); if (known.size > 1 || (known.has('time') && kinds.includes('') && names.every(Boolean))) return true;
    if (used.length <= 3 && /\b(?:each|every|per|apiece|har|harek|pratyek|prati)\b/.test(all) && !/\beach other\b/.test(all)) return true;
  }
  const tags = new Set(words.map((w) => KINDS[doing(w)])); const first = /\b(?:start|starts|started|beginning|originally|original|before|initially|shuru\w*|pehle|pahle|mul\w*|earlier|was|were)\b/.test(question);
  if (used.length === 2 && plus && tags.has('lose') && !tags.has('gain') && !tags.has('total') && !tags.has('over') && !first && !/\b(?:did|kiye|kie|kharch|in all|on)\b/.test(question)) return true;
  if (used.length === 2 && ops === 'a-b' && tags.has('gain') && !['lose', 'left', 'over', 'under', 'total', 'need'].some((k) => tags.has(k)) && /\b(?:now|ab)\b/.test(question) && !first) return true;
  return false;
}
