// Turns a written script into short pieces a voice can read: only what is said, with numbers, prices, times and short forms
// written out as words, and Hinglish in Hindi letters. It changes how things are written, never what they say.
import { readHinglish } from './hinglish.js';

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '0 0 twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const HINDI = 'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरेसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
const two = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));

// Whole numbers, counted in lakh and crore, or in millions when the number was written that way.
export function numberWords(value, hi = false, millions = false) {
  let n = Math.trunc(Number(value));
  if (!Number.isSafeInteger(n) || n < 0) return String(value);
  if (n < 100) return hi ? HINDI[n] : two(n);
  const steps = hi ? [[1e7, 'करोड़'], [1e5, 'लाख'], [1000, 'हज़ार'], [100, 'सौ']] : millions ? [[1e9, 'billion'], [1e6, 'million'], [1000, 'thousand'], [100, 'hundred']] : [[1e7, 'crore'], [1e5, 'lakh'], [1000, 'thousand'], [100, 'hundred']];
  const out = [];
  for (const [size, name] of steps) if (n >= size) { out.push(numberWords(Math.floor(n / size), hi, millions), name); n %= size; }
  if (n) out.push(...(!hi && out.length ? ['and'] : []), hi ? HINDI[n] : two(n));
  return out.join(' ');
}
export function yearWords(n, hi) {
  if (hi) return n >= 1100 && n < 2000 ? `${HINDI[Math.floor(n / 100)]} सौ${n % 100 ? ` ${HINDI[n % 100]}` : ''}` : numberWords(n, true);
  if (n >= 2000 && n < 2010) return `two thousand${n % 100 ? ` and ${two(n % 100)}` : ''}`;
  return `${two(Math.floor(n / 100))} ${n % 100 === 0 ? 'hundred' : n % 100 < 10 ? `oh ${ONES[n % 100]}` : two(n % 100)}`;
}
const ORDER = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const orderWords = (n) => numberWords(n).replace(/[a-z]+$/, (w) => ORDER[w] ?? (w.endsWith('y') ? `${w.slice(0, -1)}ieth` : `${w}th`));

function amount(raw, hi) {
  const plain = raw.replace(/,/g, '');
  const [whole, part] = plain.split('.');
  const words = numberWords(whole, hi, /^\d{1,3}(?:,\d{3}){2,}/.test(raw));
  if (!part) return words;
  if (hi && part === '5' && Number(whole) > 2) return `साढ़े ${words}`;
  if (hi && plain === '1.5') return 'डेढ़';
  if (hi && plain === '2.5') return 'ढाई';
  return `${words} ${hi ? 'दशमलव' : 'point'} ${[...part].map((d) => numberWords(d, hi)).join(' ')}`;
}

const NUM = '\\d+(?:,\\d{2,3})*(?:\\.\\d+)?';
const SIZE = { k: ['thousand', 'हज़ार'], thousand: ['thousand', 'हज़ार'], lakh: ['lakh', 'लाख'], lakhs: ['lakh', 'लाख'], crore: ['crore', 'करोड़'], crores: ['crore', 'करोड़'], cr: ['crore', 'करोड़'], m: ['million', 'मिलियन'], mn: ['million', 'मिलियन'], million: ['million', 'मिलियन'], billion: ['billion', 'बिलियन'], bn: ['billion', 'बिलियन'] };
const MONEY = { '₹': ['rupees', 'रुपये'], rs: ['rupees', 'रुपये'], inr: ['rupees', 'रुपये'], $: ['dollars', 'डॉलर'], '€': ['euros', 'यूरो'], '£': ['pounds', 'पाउंड'] };
const UNITS = { kg: ['kilos', 'किलो'], kgs: ['kilos', 'किलो'], g: ['grams', 'ग्राम'], gm: ['grams', 'ग्राम'], km: ['kilometres', 'किलोमीटर'], kms: ['kilometres', 'किलोमीटर'], cm: ['centimetres', 'सेंटीमीटर'], mm: ['millimetres', 'मिलीमीटर'], ml: ['millilitres', 'मिलीलीटर'], ltr: ['litres', 'लीटर'], hrs: ['hours', 'घंटे'], hr: ['hour', 'घंटा'], mins: ['minutes', 'मिनट'], min: ['minutes', 'मिनट'], secs: ['seconds', 'सेकंड'], sec: ['seconds', 'सेकंड'], gb: ['G B', 'जीबी'], mb: ['M B', 'एमबी'], '°c': ['degrees', 'डिग्री'], '°': ['degrees', 'डिग्री'] };
const one = (raw, words) => (raw === '1' ? words.replace(/s$/, '') : words);

function numbers(text, hi) {
  const l = hi ? 1 : 0;
  const pick = (table, key) => table[key.toLowerCase().replace(/\.$/, '')][l];
  const re = (s, flags = 'giu') => new RegExp(s, flags);
  return text
    .replace(/(\d)(?:\s?[–—-]\s?)(?=\d)(?![\d-]*-\d{4,})/g, hi ? '$1 से ' : '$1 to ')
    .replace(re(`(₹|\\brs\\.?|\\binr|\\$|€|£)\\s?(${NUM})(?:\\s?(k|lakhs?|crores?|cr|mn?|million|bn|billion|thousand)\\b)?(?:\\s?/-)?`), (_, sign, n, size) => `${amount(n, hi)}${size ? ` ${pick(SIZE, size)}` : ''} ${one(n + (size ?? ''), pick(MONEY, sign))}`)
    .replace(re(`(${NUM})\\s?%`), (_, n) => `${amount(n, hi)} ${hi ? 'प्रतिशत' : 'percent'}`)
    .replace(/\b24\s?[/x]\s?7\b/gi, hi ? 'चौबीसों घंटे' : 'twenty-four seven')
    .replace(/\b(\d{1,2}):(\d{2})\s?(?:([ap])\.?m\b\.?)?/gi, (all, h, m, half) => {
      if (Number(h) > 24 || Number(m) > 59) return all;
      if (hi) return `${numberWords(h, true)} बजकर ${numberWords(m, true)} मिनट`.replace(/^(\S+) बजकर तीस मिनट$/, (_, x) => (x === 'एक' ? 'डेढ़ बजे' : x === 'दो' ? 'ढाई बजे' : `साढ़े ${x} बजे`)).replace(/^(\S+) बजकर शून्य मिनट$/, '$1 बजे');
      return `${numberWords(h)}${Number(m) ? ` ${Number(m) < 10 ? 'oh ' : ''}${numberWords(m)}` : half ? '' : ' o\'clock'}${half ? ` ${half.toUpperCase()}.M.` : ''}`;
    })
    .replace(/(बजे)\s*(?:बजे|baje)/giu, '$1')
    .replace(/\b(\d{1,2})\s?([ap])\.?m\b\.?/gi, (_, h, half) => (hi ? `${numberWords(h, true)} बजे` : `${numberWords(h)} ${half.toUpperCase()}.M.`))
    .replace(re(`(${NUM})\\s?(k|lakhs?|crores?|cr|mn|million|bn|billion)\\b(\\+)?`), (_, n, size) => `${amount(n, hi)} ${pick(SIZE, size)}`)
    .replace(re(`(${NUM})\\s?(${Object.keys(UNITS).join('|')})(?![\\p{L}])`), (_, n, unit) => `${amount(n, hi)} ${one(n, pick(UNITS, unit))}`)
    .replace(/\b(\d{1,3})(?:st|nd|rd|th)\b/gi, (_, n) => (hi ? numberWords(n, true) : orderWords(n)))
    .replace(/\b(\d+)x\b/gi, (_, n) => `${numberWords(n, hi)} ${hi ? 'गुना' : 'times'}`)
    .replace(/(?:\+91[\s-]?)?\b\d(?:[\s-]?\d){6,}\b(?![,.]\d)/g, (n) => n.replace(/\D/g, '').match(/.{1,5}/g).map((part) => [...part].map((d) => numberWords(d, hi)).join(' ')).join(', '))
    .replace(/(?<![\d,.])(1[1-9]\d\d|20\d\d)(?![\d,]|\.\d)(?!\s+(?:rupees|rupaye|rupay|people|log|times|रुपये|लोग))/gi, (n) => yearWords(Number(n), hi))
    .replace(re(NUM), (n) => amount(n, hi))
    .replace(/(\p{L})\+/gu, hi ? '$1 से ज़्यादा' : '$1 plus');
}

// Short forms said letter by letter. Others in capitals, such as NASA or STOP, are read as words.
const LETTERS = new Set('AI UK US USA UAE EU UN TV PC CEO CFO HR PR IT UPI GST EMI ATM PDF OTP PAN SIP API GPT SEO DM DMS DIY FAQ CTA BTS GRWM OOTD ID VIP CV MBA IIT IIM NRI HD UI UX USB SMS QR RBI SBI BJP IPL ODI NGO EV AC DJ MRP COD KYC NEET JEE UPSC SSC CBSE GDP CSR ROI B2B B2C D2C SPF LED FD PF SUV BMI IQ PG TBH FYI ASMR POV 4K'.split(' '));
const SAID = { A: 'ए', B: 'बी', C: 'सी', D: 'डी', E: 'ई', F: 'एफ', G: 'जी', H: 'एच', I: 'आई', J: 'जे', K: 'के', L: 'एल', M: 'एम', N: 'एन', O: 'ओ', P: 'पी', Q: 'क्यू', R: 'आर', S: 'एस', T: 'टी', U: 'यू', V: 'वी', W: 'डब्ल्यू', X: 'एक्स', Y: 'वाई', Z: 'ज़ेड' };
function shortForms(text, hi) {
  const letters = text.match(/\p{L}/gu) ?? [];
  const shouting = letters.length > 12 && letters.filter((c) => /\p{Lu}/u.test(c)).length > letters.length * 0.7;
  return text.replace(/\b([A-Z][A-Z0-9&]{1,14})(s)?\b/g, (all, word, many) => {
    if ((!LETTERS.has(word) || (shouting && /^(?:IT|US|ID|AC|PR)$/.test(word))) && !(word.length <= 3 && !/[AEIOUY]/.test(word))) return all.toLowerCase();
    return [...word].filter((c) => c !== '&').map((c) => (/\d/.test(c) ? numberWords(c, hi) : hi ? SAID[c] : c)).join(' ') + (many && !hi ? '\'s' : '');
  });
}

const SIGNS = [[/&/g, ' and ', ' और '], [/@([\w.]+)/g, (_, n) => `at ${n.replace(/[._]+(?=\w)/g, ' ')}`, (_, n) => `एट ${n.replace(/[._]+(?=\w)/g, ' ')}`], [/\s\+\s/g, ' plus ', ' और '], [/\s=\s/g, ' equals ', ' यानी ']];
const HINT = /^\s*(?:\*+\s*)?(?:show|visuals?|on[- ]?screen(?: text)?|text on screen|caption|captions|hashtags?|music|sfx|sound|b-?roll|camera|shot type|cut to|scene description|about \d+ seconds|other first lines to try|for the trial.*|title|thumbnail)\s*(?:\*+)?\s*:/i;
const LABEL = /^\s*(?:\*+\s*)?(?:(?:hook|intro|outro|end|ending|body|cta|call to action|point|shot|scene|part|step(?= ?\d+ ?[:.)-])|voice ?-?over|vo|v\.o\.?|narrator|narration|speaker|say|me|main|anchor)\s*\d*\s*(?:\([^)]*\))?)\s*(?:\*+)?\s*[:–—-]\s*(?:\*+)?\s*/i;
const TIMES = /^\s*[[(]?\d{1,2}:\d{2}\s*(?:to|[-–—])\s*\d{1,2}:\d{2}[\])]?\s*/i;

// Keeps what a person would say aloud, and leaves out stage directions, labels, hashtags and links.
export function spokenLines(script) {
  const text = String(script ?? '').normalize('NFC').replace(/\r/g, '').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'");
  // XO's own scripts mark every spoken line with Say: "...".
  const said = [...text.matchAll(/^\s*say:\s*"([^\n]+)"\s*$/gim)].map((m) => m[1]);
  if (said.length > 1) return said;
  const lines = [];
  let skipping = false;
  for (const raw of text.split('\n')) {
    if (!raw.trim()) { if (lines.length && lines.at(-1) !== '') lines.push(''); skipping = false; continue; }
    if (HINT.test(raw)) { skipping = /:\s*$/.test(raw); continue; }
    if (skipping || /^\s*(?:#{1,6}\s|(?:#[\p{L}\p{M}\p{N}_]+\s*)+$|[-=*_]{3,}\s*$)/u.test(raw)) continue;
    const timed = TIMES.test(raw);
    let line = raw.replace(TIMES, '').replace(LABEL, '');
    if (timed && /^(?:hook|intro|outro|end|ending|(?:point|shot|scene|part|step)\s*\d+)\s*$/i.test(line)) continue;
    line = line.replace(/^\s*(?:[-•*▪►✅👉]\s+|\d{1,2}[.)]\s+)/u, '').replace(/\[[^\]]*\]|\((?:music|pause|smil\w*|laugh\w*|beat|whisper\w*|cut|sfx|sound|visual|b-?roll|show|text|zoom|hold|point)[^)]*\)/gi, ' ')
      .replace(/https?:\/\/\S+|www\.\S+/gi, ' ').replace(/(?:^|\s)#[\p{L}\p{M}\p{N}_]+/gu, ' ').replace(/[*_~`]+/g, '').replace(/\p{Extended_Pictographic}|[\u200d\ufe0f\u20e3]/gu, ' ')
      .replace(/\s+/g, ' ').trim().replace(/^"(.*)"$/, '$1');
    if (/[\p{L}\p{N}]/u.test(line)) lines.push(line);
  }
  while (lines.at(-1) === '') lines.pop();
  return lines;
}

const MOST = 190; // the voice stays steady up to about this many letters at once
function pieces(line) {
  const sentences = line.replace(/(?<=\b(?:Mr|Mrs|Ms|Dr|Prof|St|vs|No|Rs))\./g, '\u0001').split(/(?<=[.!?।…]["')]?)\s+(?=\S)/u).map((s) => s.replace(/\u0001/g, '.'));
  return sentences.flatMap((s) => {
    if (s.length <= MOST) return [s];
    const parts = [];
    let now = '';
    for (const bit of s.split(/(?<=[,;:—–])\s+|\s+(?=(?:and|but|because|so|और|लेकिन|क्योंकि|aur|lekin|kyunki)\s)/u)) {
      if (now && now.length + bit.length > MOST) { parts.push(now); now = bit; } else now = now ? `${now} ${bit}` : bit;
    }
    parts.push(now);
    return parts.flatMap((p) => (p.length <= MOST * 1.4 ? [p] : p.match(new RegExp(`.{1,${MOST}}(?:\\s|$)`, 'gu')) ?? [p]).map((x) => x.trim()));
  }).filter((s) => /[\p{L}\p{N}]/u.test(s));
}

const OTHER = { Tamil: /[\u0b80-\u0bff]/, Telugu: /[\u0c00-\u0c7f]/, Bengali: /[\u0980-\u09ff]/, Gujarati: /[\u0a80-\u0aff]/, Punjabi: /[\u0a00-\u0a7f]/, Kannada: /[\u0c80-\u0cff]/, Malayalam: /[\u0d00-\u0d7f]/, Odia: /[\u0b00-\u0b7f]/, Urdu: /[\u0600-\u06ff]/, Chinese: /[\u3400-\u9fff]/, Russian: /[\u0400-\u04ff]/ };
export const cannotRead = (text) => Object.keys(OTHER).find((name) => OTHER[name].test(text)) ?? '';

export function sayable(piece, language = 'auto') {
  const read = language === 'en' && !/[\u0900-\u097f]/.test(piece) ? { hindi: false, text: piece } : readHinglish(piece);
  const hi = read.hindi || /[\u0900-\u097f]/.test(read.text);
  let text = read.text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966));
  text = numbers(shortForms(text, hi), hi);
  for (const [sign, en, hindi] of SIGNS) text = text.replace(sign, hi ? hindi : en);
  text = text.replace(/\bw\/\s?/gi, 'with ').replace(/\betc\b\.?/gi, hi ? 'वगैरह' : 'et cetera').replace(/\s?\/\s?/g, hi ? ' या ' : ' or ').replace(/\s*[–—]\s*|\s+-+\s+/g, ', ').replace(/…|\.{2,}/g, hi ? ',' : '...').replace(/[()<>{}[\]|\\^"]/g, ' ').replace(/([!?])[!?]+/g, '$1').replace(/।/g, '.').replace(/\s+([,.!?;:])/g, '$1').replace(/\s+/g, ' ').replace(/^[\s,.;:]+/, '').trim();
  if (!/[.!?,;:]$/.test(text)) text += '.';
  return { text, lang: hi ? 'hi' : 'en' };
}

// The whole script as [{ text, lang, pause, line }]. `pause` is the quiet after it, in seconds, and `line` the line it came from.
export function readScript(script, { language = 'auto', lines = null } = {}) {
  const all = lines ?? spokenLines(script);
  const out = [];
  let number = 0;
  all.forEach((line) => {
    if (!line) { if (out.length) out.at(-1).pause = 0.65; return; }
    const parts = pieces(line);
    parts.forEach((p, i) => { const said = sayable(p, language); if (/[\p{L}]/u.test(said.text)) out.push({ ...said, pause: i === parts.length - 1 ? 0.42 : /[,;:]$/.test(said.text) ? 0.12 : 0.3, line: number }); });
    number += 1;
  });
  if (out.length) out.at(-1).pause = 0;
  return out;
}

// A fair guess before anything is made. People and this voice both say about 14 letters a second.
export const guessSeconds = (parts, speed = 1) => parts.reduce((sum, p) => sum + p.text.length / (p.lang === 'hi' ? 13 : 14.5) / speed + p.pause, 0);
