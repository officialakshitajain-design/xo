// Questions XO can answer by itself, with no brain and no internet:
// sums, percentages, loan payments, units, dates, times and a few bits of fun.

import { findWhen } from './when.js';

const number = (n) => (Number.isFinite(n) ? n.toLocaleString('en-IN', { maximumFractionDigits: 4 }) : '');
const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const toNumber = (s) => Number(String(s).replace(/,/g, ''));
const ASK = /^(?:(?:hey|ok|please|so)\s+)*(?:what(?:'s| is| are| does| will be)?|how much(?: is| are)?|calculate|compute|solve|find|tell me|convert|kitna (?:hua|hoga|hota hai))\s+/i;
const TAIL = /\s*(?:equals?|kitna (?:hota hai|hua|hai)|is what|=)?\s*[?.!]*$/i;

// ---------- sums ----------

const WORDS = [[/\b(?:plus|add(?:ed to)?)\b/gi, '+'], [/\bminus\b/gi, '-'], [/\b(?:times|multiplied by|multiply by|into)\b/gi, '*'], [/\b(?:divided by|divide by|by)\b/gi, '/'],
  [/\b(?:to the power(?: of)?|power)\b/gi, '^'], [/\bsquared\b/gi, '^2'], [/\bpercent\b/gi, '%'], [/%\s*of\b/gi, '% *'], [/(?<=\d)\s*[x×]\s*(?=[\d(])/gi, '*'], [/÷/g, '/'], [/[−–]/g, '-'], [/(?<=\d),(?=\d)/g, '']];

// A tiny calculator that reads the sum piece by piece. Text is never run as code.
// With `as` set to BigInt, every digit of a long whole number is right.
function calculate(sum, as = Number) {
  const parts = sum.match(/\d+(?:\.\d+)?|[-+*/^%()]/g) ?? [];
  let at = 0;
  const value = () => {
    const part = parts[at];
    let n;
    if (part === '(') { at += 1; n = add(); if (parts[at] !== ')') return NaN; at += 1; } else { n = /^\d/.test(part ?? '') ? as(part) : NaN; at += 1; }
    while (parts[at] === '%') { n /= 100; at += 1; }
    return n;
  };
  const power = () => {
    if (parts[at] === '-') { at += 1; return -power(); } // -2^2 is -4
    const n = value();
    if (parts[at] !== '^') return n;
    at += 1;
    return n ** power();
  };
  const multiply = () => {
    let n = power();
    while (parts[at] === '*' || parts[at] === '/') { const op = parts[at]; at += 1; const next = power(); n = op === '*' ? n * next : n / next; }
    return n;
  };
  function add() {
    let n = multiply();
    while (parts[at] === '+' || parts[at] === '-') { const op = parts[at]; at += 1; const next = multiply(); n = op === '+' ? n + next : n - next; }
    return n;
  }
  const result = add();
  return at === parts.length ? result : NaN;
}

function sum(text) {
  let s = text.replace(ASK, '').replace(TAIL, '');
  for (const [from, to] of WORDS) s = s.replace(from, to);
  if (!/^[\d\s.+\-*/^%()]+$/.test(s) || !/\d\s*%?\s*[-+*/^]|%/.test(s)) return null;
  if (/^\s*\+?[\d\s-]{8,}$/.test(s) && !/\s[-+]\s/.test(s)) return null; // a phone number
  if (/^\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\s*$/.test(s)) return null; // a date
  // "250 + 18%" means 18% of 250 more, as on any shop calculator.
  const added = s.match(/^\s*(\d+(?:\.\d+)?)\s*([-+])\s*(\d+(?:\.\d+)?)\s*%\s*$/);
  const result = added ? Number(added[1]) * (1 + ((added[2] === '+' ? 1 : -1) * Number(added[3])) / 100) : calculate(s);
  if (Number.isNaN(result)) return null;
  if (!Number.isFinite(result)) return s.includes('/') ? 'That has no answer, because it divides by zero.' : null;
  const long = Math.abs(result) > Number.MAX_SAFE_INTEGER && /^[\d\s+\-*^()]+$/.test(s) && !/\^\s*\(?-/.test(s) ? calculate(s, BigInt) : null;
  return `${s.trim().replace(/\s*([-+*/^])\s*/g, ' $1 ').replace(/\*/g, '×').replace(/ \/ /g, ' ÷ ')} = ${long === null ? number(result) : long.toLocaleString('en-IN')}`;
}

function money(text) {
  let m = text.match(/^(?:(?:what(?:'s| is| will be)|calculate|find|tell me|how much is)\s+)?(?:the\s+|my\s+)?(?:monthly\s+)?emi\b.*?₹?\s*([\d,.]+)\s*(lakhs?|lacs?|crores?|k)?\b.*?([\d.]+)\s*(?:%|percent).*?([\d.]+)\s*(years?|yrs?|saal|months?|mahine)/i);
  if (m) {
    const amount = toNumber(m[1]) * ({ l: 1e5, c: 1e7, k: 1e3 }[m[2]?.[0].toLowerCase()] ?? 1);
    const months = Number(m[4]) * (/^m/i.test(m[5]) ? 1 : 12);
    const rate = Number(m[3]) / 1200;
    const emi = rate ? (amount * rate * (1 + rate) ** months) / ((1 + rate) ** months - 1) : amount / months;
    if (!(emi > 0) || !Number.isFinite(emi)) return null;
    return `About ${rupees(emi)} a month for ${number(months)} months. You would pay ${rupees(emi * months)} in all, of which ${rupees(emi * months - amount)} is interest. Your bank's fees may add to this.`;
  }
  m = text.match(/^(?:please\s+)?split\s+₹?\s*([\d,.]+)\s+(?:between|among|by|in(?:to)?)\s+(\d+)/i);
  return m && Number(m[2]) > 0 ? `${number(toNumber(m[1]) / Number(m[2]))} each.` : null;
}

// ---------- units ----------

const UNITS = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inch: 0.0254, foot: 0.3048, yard: 0.9144, mile: 1609.344 },
  weight: { mg: 1e-6, g: 0.001, kg: 1, ounce: 0.028349523125, pound: 0.45359237, tola: 0.0116638 },
  volume: { ml: 0.001, litre: 1, cup: 0.24, gallon: 3.785411784 },
  time: { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800 },
};
const NAMES = { millimetre: 'mm', millimeter: 'mm', centimetre: 'cm', centimeter: 'cm', metre: 'm', meter: 'm', kilometre: 'km', kilometer: 'km', kms: 'km', inches: 'inch', feet: 'foot', ft: 'foot', mi: 'mile', gram: 'g', gm: 'g', kilo: 'kg', kilogram: 'kg', kgs: 'kg', oz: 'ounce', lb: 'pound', lbs: 'pound', liter: 'litre', l: 'litre', millilitre: 'ml', milliliter: 'ml', sec: 'second', min: 'minute', hr: 'hour' };
const unit = (word) => {
  const w = word.toLowerCase();
  const known = (x) => NAMES[x] ?? (Object.values(UNITS).some((u) => Object.hasOwn(u, x)) ? x : null);
  return known(w) ?? known(w.replace(/s$/, ''));
};

function units(text) {
  const s = text.replace(ASK, '').replace(TAIL, '');
  let m = s.match(/^(-?[\d,.]+)\s*(?:°|degrees?\s*)?\s*(c|celsius|f|fahrenheit)\s+(?:to|in|into)\s+(?:°|degrees?\s*)?(c|celsius|f|fahrenheit)$/i);
  if (m) {
    const n = toNumber(m[1]);
    const from = m[2][0].toLowerCase();
    if (from === m[3][0].toLowerCase()) return null;
    return from === 'c' ? `${number(n)}°C = ${number((n * 9) / 5 + 32)}°F` : `${number(n)}°F = ${number(((n - 32) * 5) / 9)}°C`;
  }
  m = s.match(/^([\d,.]+)\s*([a-z]+)\s+(?:to|in|into|=)\s+([a-z]+)$/i);
  const other = !m && text.match(/^how many\s+([a-z]+)\s+(?:are\s+)?(?:in|is)\s+(?:an?\s+)?([\d,.]+)?\s*([a-z]+)[?.]*$/i);
  const [n, from, to] = m ? [toNumber(m[1]), m[2], m[3]] : other ? [other[2] ? toNumber(other[2]) : 1, other[3], other[1]] : [];
  const a = from && unit(from);
  const b = to && unit(to);
  const kind = a && b && Object.values(UNITS).find((u) => Object.hasOwn(u, a) && Object.hasOwn(u, b));
  return kind && Number.isFinite(n) ? `${number(n)} ${from} = ${number((n * kind[a]) / kind[b])} ${to}` : null;
}

// ---------- dates and times ----------

const FESTIVALS = { christmas: [11, 25], 'new year': [0, 1], 'republic day': [0, 26], 'independence day': [7, 15], 'valentines day': [1, 14], 'gandhi jayanti': [9, 2] };
const long = (d) => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function dates(text, now) {
  const s = text.replace(/[?.!]+$/, '').replace(/'/g, '').trim();
  if (/^(?:whats?(?: is)? the time(?: now| right now)?|what time is it(?: now| right now)?|time|current time|(?:abhi\s+)?(?:kitne baje (?:hain|hai)|kya time (?:hua )?hai|time kya (?:hua )?hai)(?: abhi)?)$/i.test(s)) {
    return `It is ${now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}.`;
  }
  if (/^(?:whats?(?: is)? (?:the |todays )?(?:date|day)(?: is it)?(?: today)?|(?:what|which) day is (?:it|today)(?: today)?|todays date|date|aaj (?:kya|kaunsa|konsa) (?:din|date|tarikh|tareekh) hai|aaj ki (?:date|tarikh|tareekh)(?: kya hai)?)$/i.test(s)) {
    return `Today is ${long(now)}.`;
  }
  const next = s.match(/^(?:what(?:s| is)?|which) (?:is )?(?:the )?(?:date|day)(?: (?:is|will))?(?: it| be)?(?: on)? (tomorrow|yesterday)$|^kal (?:kya|kaunsa|kaunsi|konsa|kaun ?s[ai]) (?:din|date|tarikh|tareekh|day) (?:hai|hoga|hogi)$/i);
  if (next) {
    const back = /yesterday/i.test(next[1] ?? '');
    return `${back ? 'Yesterday was' : 'Tomorrow is'} ${long(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (back ? -1 : 1)))}.`;
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const find = (words) => {
    const day = FESTIVALS[words.toLowerCase().replace(/^the\s+/, '')];
    if (day) { const d = new Date(now.getFullYear(), ...day); if (d < today) d.setFullYear(d.getFullYear() + 1); return d; }
    const { date, rest } = findWhen(words, now);
    return date && !rest ? new Date(date.getFullYear(), date.getMonth(), date.getDate()) : null;
  };
  let m = s.match(/^how many days (?:are )?(?:left )?(?:until|till|to|before|for) (.+)$/i) || s.match(/^(.+?) (?:mein|me|tak) kitne din (?:hain|hai|bache hain|baki hain)$/i);
  if (m) {
    const day = find(m[1]);
    if (!day) return null;
    const left = Math.round((day - today) / 864e5);
    return left === 0 ? 'That is today.' : `${left} day${left === 1 ? '' : 's'}, until ${long(day)}.`;
  }
  m = s.match(/^(?:what|which) day (?:is|will be|falls on)(?: on)? (.+)$/i);
  const day = m && find(m[1]);
  return day ? `${long(day)}.` : null;
}

// ---------- fun ----------

const JOKES = ['Why did the phone wear glasses? It lost its contacts.', 'I told my laptop I needed a break. It froze.', 'Why was the maths book sad? It had too many problems.', 'Why did the scarecrow win a prize? He was outstanding in his field.', 'My alarm and I have an agreement. It rings, and I ignore it.'];
const pick = (list, random) => list[Math.floor(random() * list.length)];

function fun(text, random) {
  const s = text.replace(/[?.!]+$/, '');
  if (/^(?:tell me (?:a|another) joke|(?:another )?joke|(?:koi |ek )?joke sunao|make me laugh)$/i.test(s)) return pick(JOKES, random);
  if (/^(?:flip|toss) a coin$/i.test(s)) return pick(['Heads.', 'Tails.'], random);
  if (/^roll (?:a|the) dic?e$/i.test(s)) return `You got ${pick([1, 2, 3, 4, 5, 6], random)}.`;
  return null;
}

export function quickAnswer(input, now = new Date(), random = Math.random) {
  const text = String(input).trim().replace(/’/g, "'").replace(/\s+/g, ' ');
  if (!text || text.length > 200) return null;
  return dates(text, now) ?? money(text) ?? units(text) ?? sum(text) ?? fun(text, random);
}
