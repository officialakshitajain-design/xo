// Hindi typed in English letters, turned into Hindi letters so a voice can say it properly.
// "Aaj main aapko 3 simple tips bataungi" becomes "आज मैं आपको 3 simple tips बताऊंगी". English words stay as they are.
import { ENGLISH, EXTRA, HINDI, VERBS } from './hinglish-words.js';

const C = { क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'f', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l' };
const M = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
const V = { अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e' };

// How people would usually type a Hindi word. The unspoken "a" is left out: कमरा is "kamraa", not "kamaraa".
export function toLatin(word) {
  const text = word.normalize('NFD').replace(/\u093c/g, '').normalize('NFC').replace(/ज्ञ/g, 'ग्य');
  const units = [];
  for (const c of text) {
    const last = units.at(-1);
    if (C[c]) units.push({ c: C[c], v: 'a', own: true });
    else if (V[c]) units.push({ c: '', v: V[c] });
    else if (M[c] && last) { last.v = M[c]; last.own = false; }
    else if (c === '्' && last) { last.v = ''; last.own = false; }
    else if ((c === 'ं' || c === 'ँ') && last) last.n = 'n';
    else if (c === 'ः' && last) last.n = 'h';
  }
  for (let i = units.length - 1; i > 0; i -= 1) {
    const u = units[i];
    if (!u.own || u.n) continue;
    const next = units[i + 1];
    if (!next ? units[i - 1].v !== '' || i > 1 : units[i - 1].v !== '' && next.v !== '' && next.c) u.v = '';
  }
  return units.map((u) => u.c + u.v + (u.n ?? '')).join('');
}

// People spell the same word many ways. The key is what those spellings share.
export function keyOf(latin) {
  return latin.toLowerCase().replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/x/g, 'ksh').replace(/q|ck/g, 'k').replace(/c(?!h)/g, 'k').replace(/z/g, 'j').replace(/chh/g, 'ch')
    .replace(/a{2,}/g, 'a').replace(/ee+|ii+|ie(?=.)/g, 'i').replace(/oo+|uu+|ou/g, 'u').replace(/ei|ey(?=$|[^aeiou])/g, 'e').replace(/ay(?=$|[^aeiou])/g, 'ai')
    .replace(/([iu])y(?=[aeiou])/g, '$1').replace(/aye/g, 'ae').replace(/([^aeiou])\1/g, '$1').replace(/m(?=[pb])/g, 'n');
}
const looser = (key) => key.replace(/n(?=[^aeiou]|$)/g, '').replace(/h(?=[^aeiou]|$)/g, '').replace(/ai/g, 'e').replace(/au/g, 'o');

const ENDS = 'ना नी ने ता ती ते ा ी े ो ें ूं ूंगा ूंगी ेगा ेगी ेंगे ेंगी ोगे ोगी िए िये िएगा कर ाना ाओ'.split(' ');
const AFTER_VOWEL = { 'ा': 'या', 'ी': 'ई', 'े': 'ए', 'ो': 'ओ', 'ें': 'एं', 'ूं': 'ऊं', 'ूंगा': 'ऊंगा', 'ूंगी': 'ऊंगी', 'ेगा': 'एगा', 'ेगी': 'एगी', 'ेंगे': 'एंगे', 'ेंगी': 'एंगी', 'ोगे': 'ओगे', 'ोगी': 'ओगी', 'िए': 'इए', 'िये': 'इये', 'िएगा': 'इएगा' };
export function formsOf(stem) {
  const open = /[ा-ौअ-औ]$/.test(stem);
  return ENDS.filter((e) => !open || !/^ा[नओ]/.test(e)).map((e) => stem + (open ? AFTER_VOWEL[e] ?? e : e));
}

let words = null;
function open() {
  if (words) return words;
  const hindi = new Map();
  const loose = new Map();
  const seen = new Map();
  const add = (word, score, latin = toLatin(word)) => {
    if ((seen.get(`${word} ${latin}`) ?? -1) >= score) return;
    seen.set(`${word} ${latin}`, score);
    const entry = { word, score, latin };
    const key = keyOf(latin);
    for (const [map, k] of [[hindi, key], [loose, looser(key)]]) { if (map.has(k)) map.get(k).push(entry); else map.set(k, [entry]); }
  };
  // Each line is a little rarer than the one before it: 7.5, 7.25, 7 and so on, on a scale of tens.
  const lines = (text, each) => text.split('\n').forEach((line, i) => { if (line) line.split(' ').forEach((w) => each(w, 7.5 - i * 0.25)); });
  lines(HINDI, (w, score) => {
    const latin = toLatin(w);
    add(w, score, latin);
    // कहना is said and typed "kehna", पहले "pehle".
    if (latin.startsWith('ham') && w.startsWith('हम')) add(w, score, latin.replace('ham', 'hum'));
    if (/[^a]ah(?=[^aeiou]|$)/.test(latin)) add(w, score, latin.replace(/([^a])ah(?=[^aeiou]|$)/, '$1eh'));
  });
  lines(VERBS, (stem, score) => formsOf(stem).forEach((w) => {
    add(w, score - 1);
    const latin = toLatin(w);
    if (/[^a]ah(?=[^aeiou])/.test(latin)) add(w, score - 1, latin.replace(/([^a])ah/, '$1eh'));
  }));
  lines(EXTRA, (pair, score) => { const [latin, word] = pair.split('='); add(word, score, latin); });
  const english = new Map();
  lines(ENGLISH, (w, score) => english.set(w, score));
  words = { hindi, loose, english };
  return words;
}

// How far a typed word is from the usual spelling. A long "aa" that was typed is meant; a short one may stand for either.
function apart(typed, usual) {
  if (typed === usual) return 0;
  const squash = (s) => s.replace(/ee/g, 'I').replace(/oo/g, 'U').replace(/aa/g, 'A').replace(/w/g, 'v').replace(/ph/g, 'f').replace(/z/g, 'j');
  const a = squash(typed); const b = squash(usual);
  let row = Array.from({ length: b.length + 1 }, (_, i) => i * 0.8);
  const cost = (x, y) => (x === y ? 0 : 'aA iI uU'.includes(y + x) && x !== y ? 1.1 : 'Aa Ii Uu'.includes(y + x) ? 0.25 : 1);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i * 0.8];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 0.8, next[j - 1] + 0.8, row[j - 1] + cost(a[i - 1], b[j - 1]));
    row = next;
  }
  return row[b.length];
}

function hindiFor(typed) {
  const { hindi, loose } = open();
  const low = typed.toLowerCase();
  const best = (list, less) => list?.map((e) => ({ word: e.word, score: e.score - apart(low, e.latin) * 1.3 - less })).sort((a, b) => b.score - a.score)[0];
  const key = keyOf(low);
  const near = best(hindi.get(key), 0);
  const far = low.length > 2 ? best(loose.get(looser(key)), 0.8) : null;
  return far && (!near || far.score > near.score) ? far : near ?? null;
}

// A word nobody listed, such as a name, spelled out letter by letter.
const LETTERS = [['ksh', 'क्ष'], ['chh', 'छ'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'], ['gy', 'ज्ञ'], ['ck', 'क'], ['b', 'ब'], ['c', 'क'], ['d', 'द'], ['f', 'फ'], ['g', 'ग'], ['h', 'ह'], ['j', 'ज'], ['k', 'क'], ['l', 'ल'], ['m', 'म'], ['n', 'न'], ['p', 'प'], ['q', 'क'], ['r', 'र'], ['s', 'स'], ['t', 'त'], ['v', 'व'], ['w', 'व'], ['x', 'क्स'], ['y', 'य'], ['z', 'ज़']];
const SOUNDS = [['aa', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ee', 'ई', 'ी'], ['ii', 'ई', 'ी'], ['oo', 'ऊ', 'ू'], ['uu', 'ऊ', 'ू'], ['a', 'अ', ''], ['i', 'इ', 'ि'], ['u', 'उ', 'ु'], ['e', 'ए', 'े'], ['o', 'ओ', 'ो']];
export function spell(typed) {
  const text = typed.toLowerCase().replace(/[^a-z]/g, '');
  let out = '';
  let after = false; // a consonant is waiting for its vowel
  for (let i = 0; i < text.length;) {
    const sound = SOUNDS.find(([s]) => text.startsWith(s, i));
    if (sound) {
      const end = i + sound[0].length === text.length;
      const long = end && i > 0 ? { a: ['आ', 'ा'], i: ['ई', 'ी'], u: ['उ', 'ु'] }[sound[0]] : null;
      out += after ? long?.[1] ?? sound[2] : long?.[0] ?? sound[1];
      after = false;
      i += sound[0].length;
    } else {
      const [latin, letter] = LETTERS.find(([s]) => text.startsWith(s, i));
      const next = text[i + latin.length];
      if (latin === 'n' && !after && out && next && !'aeiouyh'.includes(next)) { out += 'ं'; after = false; } else { out += (after ? '्' : '') + letter; after = true; }
      i += latin.length;
    }
  }
  return out;
}

const THAT = /((?:^|\s)(?:है|हैं|हूँ|हूं|था|थी|थे|हो|कहा|कहते|कहता|कहती|बोला|बताया|पता|लगता|लगा|लगे|सोचा|चाहते|चाहता|चाहती|मतलब|बात|जब|इतना|इतनी|इतने|क्यों|क्यूँ),?\s)की(?=\s)/gu;
const STAY = 0.9; // how much easier it is to go on in the same language than to change it
// The most likely run of languages through the whole sentence.
function split(typed) {
  let score = { hi: 0, en: 0.6 };
  const back = [];
  for (const w of typed) {
    const from = {}; const next = {};
    for (const l of ['hi', 'en']) {
      const o = l === 'hi' ? 'en' : 'hi';
      from[l] = score[l] + STAY >= score[o] ? l : o;
      next[l] = Math.max(score[l] + STAY, score[o]) + (w.fixed ? (l === 'hi' ? 6 : 0) : w[l]);
    }
    back.push(from); score = next;
  }
  let l = score.hi >= score.en ? 'hi' : 'en';
  const langs = [];
  for (let i = typed.length - 1; i >= 0; i -= 1) { langs[i] = l; l = back[i][l]; }
  return langs;
}
// Reads one sentence. Gives the words with each Hindi one in Hindi letters, and says whether the sentence is Hindi at all.
export function readHinglish(sentence) {
  const parts = sentence.split(/([A-Za-z]+(?:'[A-Za-z]+)?)/);
  const { english } = open();
  const typed = [];
  parts.forEach((p, i) => {
    if (i % 2 === 0) { if (/[\u0900-\u097f]/.test(p)) typed.push({ fixed: true }); return; }
    const low = p.toLowerCase();
    const found = hindiFor(p);
    const en = english.get(low) ?? english.get(low.replace(/'.*$/, '')) ?? english.get(low.replace(/(?:s|ed|ing|er|ly)$/, ''));
    const name = /^\p{Lu}/u.test(p) && i > 1;
    const abbreviation = /^[A-Z]{2,}$/.test(p);
    typed.push({ i, found, en: abbreviation ? 9 : en ?? (name ? 2.4 : 0.8), hi: abbreviation ? 0 : found ? Math.max(found.score - (en >= 4.5 && found.score < en - 0.5 ? 0.7 : 0), 0) : 1.2 });
  });
  let langs = split(typed);
  const count = (which) => langs.filter((x) => x === which).length;
  const sure = typed.filter((w, i) => langs[i] === 'hi' && (w.fixed || (w.found && w.hi > w.en + 1))).length;
  if (!count('hi') || (sure < 2 && sure < typed.length * 0.4)) return { hindi: false, text: sentence };
  // Now that it is Hindi, a short word that is both, such as "do" or "to", is more likely Hindi.
  langs = split(typed.map((w) => (w.found?.score >= 5 ? { ...w, hi: w.hi + 1 } : w)));
  typed.forEach((w, i) => { if (!w.fixed && langs[i] === 'hi') parts[w.i] = w.found && w.found.score > 0.5 ? w.found.word : spell(parts[w.i]); });
  // "ki" is two words in Hindi. After a verb or "so much" it means "that".
  return { hindi: true, text: parts.join('').replace(THAT, '$1कि') };
}
