// Summaries and questions made only from a book's own sentences, each with its page. Nothing is reworded, so nothing is made up.

import { asksItself, root, STOP, words } from './book-search.js';

const LOOSE = /^(?:["“'‘]?(?:he|she|it|they|this|these|those|that|his|her|their|its|him|them|such|there|here|then|thus|so|but|and|or|however|also|moreover|furthermore|in addition|additionally|for example|for instance|as a result|therefore|yes|no|oh|ah|well|i|we|you|my|our)\b|\d+[.)]|[•*–—-])/i;
const JUNK = /https?:|www\.|©|copyright|isbn|all rights reserved|\b(?:figure|fig\.|table|see (?:page|section|chapter)|click|download)\b|[|=<>{}\\_]{1}|\.{4}|(?:\d[\d.,]*\s+){4}/i;
const DEFINES = /\b(?:is|are|was|were) (?:the|a|an|called|known|defined)\b|\b(?:refers to|means|consists of|is caused by|results in|because)\b/i;
const pagesWith = (index, r) => { index.pagesWith ??= new Map(); let n = index.pagesWith.get(r); if (n === undefined) { n = new Set((index.posts.get(r) ?? []).map((s) => index.page[s])).size; index.pagesWith.set(r, n); } return n; };

function inRange(index, [from, to]) {
  let low = 0; let high = index.count; // pages only go up, so the first sentence is found by halving
  while (low < high) { const mid = (low + high) >> 1; if (index.page[mid] < from) low = mid + 1; else high = mid; }
  const out = [];
  for (let i = low; i < index.count && index.page[i] <= to; i += 1) out.push(i);
  return out;
}

// The words that set these pages apart from the rest of the book.
const MANY = 3000; // sentences. For more than that, every second or third one is enough, and a phone stays quick.
const some = (ids, most) => (ids.length <= most ? ids : ids.filter((_, i) => i % Math.ceil(ids.length / most) === 0));
function weigh(index, all) {
  const ids = some(all, MANY);
  const count = new Map();
  for (const i of ids) for (const w of new Set(words(index.text[i]).filter((x) => !STOP.has(x) && !x.includes("'")).map(root))) if (index.posts.has(w) && w.length > 2 && !/^\d+$/.test(w)) count.set(w, (count.get(w) ?? 0) + 1);
  const pages = index.length.length;
  const weight = new Map();
  for (const [w, n] of count) if (n > 1) weight.set(w, Math.sqrt(n) * Math.log(1 + pages / pagesWith(index, w)));
  return weight;
}

// The sentences that carry the most of what these pages are about, spread over all of them.
export function keyPoints(index, range, most = 6) {
  const ids = inRange(index, range);
  if (!ids.length) return [];
  const weight = weigh(index, ids);
  const picked = [];
  const groups = Math.min(most, Math.max(1, ids.length));
  for (let g = 0; g < groups; g += 1) {
    const part = some(ids.slice(Math.floor((g * ids.length) / groups), Math.floor(((g + 1) * ids.length) / groups)), Math.ceil(MANY / groups));
    let best = null;
    for (const i of part) {
      const s = index.text[i];
      const all = words(s);
      if (all.length < 8 || all.length > 48 || !/[.!।]["'”’)]*$/.test(s) || !/^["“'‘(]?[\p{Lu}\p{Lo}]/u.test(s) || JUNK.test(s) || asksItself(s)) continue;
      const own = new Set(all.map(root));
      let sum = 0; for (const w of own) sum += weight.get(w) ?? 0;
      let value = sum / (own.size + 6);
      if (LOOSE.test(s)) value *= 0.6;
      if (/^["“‘]/.test(s)) value *= 0.7;
      if (DEFINES.test(s)) value *= 1.2;
      for (const p of picked) { let same = 0; for (const w of own) if (p.own.has(w)) same += 1; if (same > own.size * 0.6) value *= 0.3; if (index.text[p.i] === s) value = -1; }
      if (value > (best?.value ?? 0)) best = { i, value, own };
    }
    if (best) picked.push(best);
  }
  return picked.map(({ i }) => ({ at: i, page: index.page[i], text: index.text[i] }));
}

// What these pages are about, in a few of their own words.
export function mainWords(index, range, most = 6) {
  const ids = inRange(index, range);
  const weight = weigh(index, ids);
  return [...weight].sort((a, b) => b[1] ** 2 / Math.log(1 + index.length.length / pagesWith(index, b[0])) - a[1] ** 2 / Math.log(1 + index.length.length / pagesWith(index, a[0]))).slice(0, most * 2).map(([r]) => index.spelling.get(r)).filter((w) => w.length > 3 && !/(?:ed|ing|ly)$/.test(w)).slice(0, most);
}

// The key sentence with the next one, which often explains it.
export const lessonPoints = (index, range, name, most = 6) => keyPoints(index, range, most).map(({ at, page, text }) => {
  const next = index.text[at + 1];
  return `${text}${next && index.page[at + 1] === page && next.length < 260 && !asksItself(next) && !JUNK.test(next) && /[.!।]["'”’)]*$/.test(next) ? ` ${next}` : ''} (page ${name(page)})`;
});

const shuffle = (list, r) => { const out = [...list]; for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const TITLES = /^(?:The|This|That|These|Those|And|But|His|Her|When|Then|There|What|Yes|Monsieur|Mademoiselle|Madame|Prince|Princess|Count|Countess|General|Chapter|Figure|Table|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/;
const NAME = /(?<=[\p{Ll},;(] )\p{Lu}\p{Ll}{2,}(?: \p{Lu}\p{Ll}{2,})*/gu;
// A word used as a thing: after "the" or "of", and before a stop or a small word. Verbs and most adjectives fail this.
const THING = /(?<=\b(?:the|a|an|of|and|its|their|this|by|as|into|called|or|in|for|from) )\p{Ll}{5,}(?=[.,;:)]| (?:is|are|was|were|of|and|or|that|which|can|from|by|in|to|has|have)\b)/gu;

// Questions with one name, year or key word of the book left out. The wrong choices are the same kind of word from
// the same pages. Each question says which page to check.
export function bookQuestions(index, range, name, { count = 5, random = Math.random } = {}) {
  const ids = inRange(index, range);
  const weight = weigh(index, ids);
  const things = new Map(); const names = new Map();
  for (const i of some(ids, MANY)) {
    if (!/[.!।]$/.test(index.text[i]) || asksItself(index.text[i])) continue;
    for (const [w] of index.text[i].matchAll(THING)) if (weight.has(root(w)) && !/(?:ing|ed|ly)$/.test(w)) things.set(w, (things.get(w) ?? 0) + 1);
    for (const [w] of index.text[i].matchAll(NAME)) if (!TITLES.test(w)) names.set(w, (names.get(w) ?? 0) + 1);
  }
  const heavy = [...things.keys()].sort((a, b) => weight.get(root(b)) - weight.get(root(a)));
  const known = [...names].filter(([, n]) => n > 1).map(([w]) => w);
  const out = []; const used = new Set();
  for (const { page, text } of shuffle(keyPoints(index, range, count * 5), random)) {
    if (out.length >= count) break;
    if (/^["“‘]/.test(text) || (text.match(/[“"]/g)?.length ?? 0) % 2 !== (text.match(/”/g)?.length ?? 0) % 2 || LOOSE.test(text) || /^[^.]{1,40}:/.test(text)) continue;
    const low = text.toLowerCase();
    const free = (w) => !low.includes(w.toLowerCase()) && !low.includes(root(w.toLowerCase()));
    const year = /(?<![\d,.])(1\d{3}|20\d\d)(?![\d,]|\.\d)/.exec(text)?.[0];
    const who = [...text.matchAll(NAME)].map((m) => m[0]).find((w) => names.has(w) && text.split(w).length === 2);
    const what = [...new Set([...text.matchAll(THING)].map((m) => m[0]))].filter((w) => things.has(w) && low.split(root(w)).length === 2).sort((a, b) => weight.get(root(b)) - weight.get(root(a)))[0];
    let right; let wrong = [];
    if (year && text.split(year).length === 2) { right = year; wrong = [-23, -12, -7, 9, 14, 21].map((d) => String(Number(year) + d)); }
    if (!right && who) { wrong = known.filter((w) => free(w) && w.includes(' ') === who.includes(' ') && !who.split(' ').some((x) => w.includes(x))); if (wrong.length > 1) right = who; }
    if (!right && what) { wrong = heavy.slice(0, 60).filter((w) => free(w) && w.endsWith('s') === what.endsWith('s') && root(w) !== root(what)); if (wrong.length > 1) right = what; }
    if (!right || used.has(right)) continue;
    used.add(right);
    const at = text.indexOf(right);
    // Words with the same ending make the choice about the meaning, not the grammar.
    const alike = shuffle(wrong, random).sort((a, b) => Number(b.slice(-3) === right.slice(-3)) - Number(a.slice(-3) === right.slice(-3)));
    out.push({ kind: 'choice', ask: `Fill the gap: ${text.slice(0, at)}_____${text.slice(at + right.length)}`, options: [right, ...alike.slice(0, 2)], hint: `The answer is on page ${name(page)}.`, why: `Page ${name(page)}: ${text}` });
  }
  return out;
}
