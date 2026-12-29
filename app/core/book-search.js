// Finds the place in a book that answers a question. It only ever quotes: every answer is the book's own
// sentences with their page. No brain, no internet, and it says so when the book does not have it.

export const STOP = new Set(`a an the of in on at to for from by with without and or but if then than as is are was were be been being am do does did done doing have has had having can could will would shall should may might must
i me my we us our you your he him his she her hers it its they them their this that these those there here what which who whom whose when where why how much many
tell say says said explain describe define give show find know mean means meaning according book chapter page author text please about into over under again also just only very more most some any such not no nor so too own same other each few both all
kya kaun kab kahan kahaan kyun kyu kyon kaise kaisa kaisi kitna kitne kitni hai hain tha thi the ho hota hoti hote ka ki ke ko se me mein main par pe aur ya yeh ye woh wo is us iska uska iske uske batao bata samjhao do kitab kitaab kis kisne kisko kisi liye matlab
क्या कौन कब कहाँ कहां क्यों कैसे कैसा कैसी कितना कितने कितनी है हैं था थी थे हो होता होती होते का की के को से में मैं पर और या यह ये वह वो इस उस इसका उसका बताओ बताइए समझाओ दो किताब पुस्तक अध्याय किस किसने लिए मतलब ने भी तो ही`.split(/\s+/));

const fold = (s) => (/^[\x20-\x7e]*$/.test(s) ? s.toLowerCase() : foldAll(s));
const foldAll = (s) => s.normalize('NFKD').replace(/(?<=[a-z])[\u0300-\u036f]+/giu, '').normalize('NFC').toLowerCase().replace(/[’‘]/g, "'");
const ROOTS = [[/ies$/, 'y'], [/(ss|sh|ch|x|z)es$/, '$1'], [/([^su])s$/, '$1'], [/(?<=[a-z]{3})(?:ational|ation|ations)$/, 'ate'], [/(?<=[a-z]{4})(?:ing|edly|ed)$/, ''], [/(?<=[a-z]{4})ly$/, ''], [/(?<=[a-z]{3})e$/, '']];
const roots = new Map();
// "studies", "studied" and "study" count as one word. Only for English.
export function root(word) {
  let r = roots.get(word);
  if (r !== undefined) return r;
  r = word.replace(/'s$|'$/, '');
  if (/^[a-z]{4,}$/.test(r)) { for (const [from, to] of ROOTS) r = r.replace(from, to); r = r.replace(/([bdgkmnprt])\1$/, '$1').replace(/(?<=[a-z]{2})i$/, 'y'); }
  if (roots.size > 60000) roots.clear();
  roots.set(word, r);
  return r;
}
export const words = (text) => fold(text).match(/[\p{L}\p{M}\p{N}]+(?:'[\p{L}]+)?/gu) ?? [];
export const keyWords = (text) => words(text).filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w)));

const SHORT = /(?:^|[\s(])(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|etc|Fig|No|Vol|pp?|cf|e\.g|i\.e|approx|Gen|Col|Capt|Lt|[A-Z])\.$/;
export function sentences(text) {
  const out = [];
  for (const block of text.split('\n')) {
    let from = 0;
    for (const m of block.matchAll(/[.!?।॥]+["'”’)\]]*(?=\s+["'“‘([]?[\p{Lu}\p{Lo}\d•*])/gu)) {
      const end = m.index + m[0].length;
      if (m[0][0] === '.' && SHORT.test(block.slice(Math.max(0, end - 9), end))) continue;
      out.push(block.slice(from, end).trim());
      from = end;
    }
    const rest = block.slice(from).trim();
    if (rest) out.push(rest);
  }
  return out;
}

const SAME = 0.72; // this close in meaning counts as found
const LIKE = 0.6; // how much the meaning counts beside the words themselves
const OWN = 0.6; // how much words in the very same sentence count
const PAGE = 1.2; // how much the whole page counts beside the sentence
const BEFORE = 2; // a sentence is judged together with its neighbours, which often hold the subject's name
const AFTER = 4;

export function createIndex(pages) {
  const text = []; const page = []; const posts = new Map(); const spelling = new Map(); const length = [];
  pages.forEach((p, at) => {
    length.push(p.length);
    for (const s of sentences(p)) {
      const id = text.length;
      text.push(s); page.push(at);
      for (const w of words(s)) {
        if (STOP.has(w)) continue;
        const r = root(w);
        let list = posts.get(r);
        if (!list) { posts.set(r, list = []); spelling.set(r, w); }
        list.push(id);
      }
    }
  });
  return { text, page, posts, spelling, length, count: text.length };
}

// ---------- spelling ----------

function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i); let old = [];
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], old[j - 2] + 1);
    }
    old = row; row = next;
  }
  return row[b.length];
}
// The nearest word that is really in the book, for a slip of the finger or a name heard wrongly.
function nearest(index, r) {
  if (r.length < 5 || /\d/.test(r)) return null;
  const most = r.length > 7 ? 2 : 1;
  let best = null;
  for (const [word, list] of index.posts) {
    if (word[0] !== r[0] && r.length < 7) continue;
    const d = slips(r, word, most);
    if (d <= most && (!best || d < best.d || (d === best.d && list.length > best.n))) best = { word, d, n: list.length };
  }
  return best?.word ?? null;
}

// ---------- asking ----------

const KIND = [['when', /^(?:when|in (?:which|what) year|what year|since when)\b|\b(?:kab|kis saal)\b|कब/iu], ['who', /^(?:who|whom|whose)\b|\b(?:kaun|kisne)\b|कौन|किसने/iu], ['count', /^how (?:many|much|long|far|old|tall|big|fast)\b|\bkitn[aei]\b|कितन/iu], ['why', /^why\b|\bkyu?o?n?\b|क्यों/iu],
  ['what', /^(?:(?:please )?(?:tell me |explain )?(?:what|which)(?:'s| is| are| was| were| does| do)?|define|explain|describe|meaning of)\b|\b(?:kya (?:hai|hain|hota|hoti)|matlab)\b|क्या/iu]];
const FITS = { when: /\b(?:1\d{3}|20\d\d|\d+(?:st|nd|rd|th) century|january|february|march|april|may|june|july|august|september|october|november|december)\b/i, who: /(?<=[\p{Ll},;] )\p{Lu}\p{Ll}+/u, count: /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million)\b/i, why: /\b(?:because|since|therefore|due to|so that|in order to|reason|caused?|as a result)\b/i };
export const asksItself = (s) => /\?["'”’)]*$/.test(s) || /^(?:\d+[.)]\s*)?(?:what|how|why|describe|explain|discuss|which|who|compare|identify|list|define|name|state|outline|give)\b[^.]*[.?]?$/i.test(s);

// Gives { found, sure, passages: [{ page, text }], changed, missing }. `within` limits it to some pages.
export function search(index, question, { within = null, most = 4, meaning = null } = {}) {
  const asked = [...new Set(keyWords(question).map(root))];
  const changed = []; const missing = [];
  const terms = [];
  for (const r of asked) {
    let use = r;
    if (!index.posts.has(r)) {
      const near = nearest(index, r);
      if (!near) { missing.push(r); terms.push({ r, idf: Math.log(1 + index.count), list: [] }); continue; }
      changed.push([r, index.spelling.get(near)]);
      use = near;
    }
    const list = index.posts.get(use);
    terms.push({ r: use, list, idf: Math.log(1 + (index.count - list.length + 0.5) / (list.length + 0.5)) });
  }
  const all = terms.reduce((sum, t) => sum + t.idf, 0);
  const said = (r) => words(question).find((w) => root(w) === r) ?? r;
  const lost = missing.map(said);
  if (!all || !terms.some((t) => t.list.length)) return { found: false, sure: 0, passages: [], changed, missing: lost };

  // How well each sentence and its neighbours cover the question.
  const score = new Map(); const hits = new Map(); const pageScore = new Map();
  const usual = index.length.reduce((a, b) => a + b, 0) / (index.length.length || 1) || 1;
  terms.forEach((t, n) => {
    const near = new Map(); const onPage = new Map();
    for (const s of t.list) {
      if (within && (index.page[s] < within[0] || index.page[s] > within[1])) continue;
      // A heading that names the subject says what the whole page is about.
      onPage.set(index.page[s], (onPage.get(index.page[s]) ?? 0) + (index.text[s].length < 60 ? 2 : 1));
      const own = hits.get(s) ?? 0; hits.set(s, own | (1 << Math.min(n, 30)));
      for (let w = s - AFTER; w <= s + BEFORE; w += 1) if (w >= 0 && w < index.count) near.set(w, (near.get(w) ?? 0) + (w === s ? 1 : 0.55));
    }
    for (const [w, tf] of near) { const x = score.get(w) ?? { sum: 0, cover: 0 }; x.sum += t.idf * (tf * 2.2) / (tf + 1.2); x.cover += t.idf; score.set(w, x); }
    for (const [p, tf] of onPage) pageScore.set(p, (pageScore.get(p) ?? 0) + t.idf * (tf * 2.2) / (tf + 1.2 * (0.4 + 0.6 * index.length[p] / usual)));
  });
  // Places that say it in other words. `meaning` tells how close each place in the book is to the question.
  const alike = meaning ? meaning(question) : null;
  let like = null;
  if (alike) {
    const order = [...alike.keys()].filter((i) => !within || (index.page[i] >= within[0] && index.page[i] <= within[1])).sort((a, b) => alike[b] - alike[a]).slice(0, 80);
    for (const w of order) if (!score.has(w)) score.set(w, { sum: 0, cover: 0 });
    const best = alike[order[0]] ?? 0; const base = alike[order.at(-1)] ?? 0;
    like = { of: (w) => Math.max(0, (alike[w] - base) / (best - base || 1)), order: new Set(order), best };
  }
  const kind = KIND.find(([, re]) => re.test(question.trim()))?.[0];
  const phrase = keyWords(question).join(' ');
  // Two words that stand side by side in the question, such as a name of two words, should stand so in the book too.
  const spoken = fold(question).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const pairs = spoken.slice(1).flatMap((b, i) => (STOP.has(b) || STOP.has(spoken[i]) ? [] : [`${spoken[i]} ${b}`]));
  const topic = terms.filter((t) => t.list.length);
  const about = kind === 'who' && /^(?:who(?:'s| is| was| are| were)|(?:.+ )?(?:kaun|कौन))\b|कौन/iu.test(question.trim()) && topic.length && topic.length <= 3 ? topic : null;
  // Names in the book can carry accents, so the letters are compared without them.
  const names = about?.map((t) => t.r).join('|');
  const person = about && new RegExp(`(?:${names})\\w*(?: [a-z]+)?,? (?:(?:is|was|are|were) (?:an?|the|one|his|her)|(?:an?|the|who|whose|son|daughter|wife) )|(?:his|her|their|the|an?|old|young|little|'s) (?:\\w+ )?(?:son|daughter|wife|husband|brother|sister|father|mother|friend|cousin|aunt|uncle|niece|nephew|servant|king|general|minister|captain|adjutant|secretary|scientist|professor)[, ]+(?:\\w+ )?(?:${names})\\b`);
  const first = about ? Math.min(...about.map((t) => index.page[t.list[0]])) : -1;
  const ranked = [];
  for (const [w, { sum, cover }] of score) {
    let value = sum * (0.35 + 0.65 * (cover / all)) + PAGE * (pageScore.get(index.page[w]) ?? 0);
    const mask = hits.get(w);
    if (!mask) value *= 0.7;
    ranked.push([w, value, cover / all]);
  }
  ranked.sort((a, b) => b[1] - a[1]);
  // The best few get a closer look.
  const few = ranked.slice(0, about ? 3000 : 60);
  if (like) few.push(...ranked.slice(few.length).filter(([w]) => like.order.has(w)));
  const top1 = few[0]?.[1] || 1;
  const close = few.map(([w, value, cover]) => {
    const s = index.text[w]; let v = like ? (value / top1) + LIKE * like.of(w) : value;
    // Words that stand together in one sentence say more than the same words spread over five.
    const mask = hits.get(w) ?? 0;
    v *= 1 + OWN * terms.reduce((sum, t, n) => sum + (mask & (1 << Math.min(n, 30)) ? t.idf : 0), 0) / all;
    if (/^(?:this|these|it|they|he|she|such)\b/i.test(s)) v *= 0.88;
    const low = s.toLowerCase();
    if (asksItself(s)) v *= 0.55;
    if (s.split(' ').length < 6) v *= 0.8; // a heading
    if ((s.match(/[=|<>{}[\]_\\#$]/g)?.length ?? 0) > s.length * 0.03) v *= 0.6; // code or a table
    if (kind && FITS[kind]?.test(s)) v *= 1.15;
    if (kind === 'what' && topic.length <= 3) {
      const start = words(s).slice(0, topic.length + 5);
      const at = start.findIndex((x) => ['is', 'are', 'was', 'were', 'refers', 'means', 'called', 'describes'].includes(x));
      if (at > 0 && topic.every((t) => start.slice(0, at).some((x) => root(x) === t.r))) v *= start.slice(0, at).filter((x) => !STOP.has(x)).length === topic.length ? 2.2 : 1.3;
    }
    // "Who is X?": where the book introduces X, such as "X, a young officer" or "X was the son of".
    if (kind === 'who' && person) {
      if (person.test(fold(s))) v *= 1.8;
      v *= 1 + 0.35 * (1 - index.page[w] / index.length.length);
      if (index.page[w] === first) v *= 1.2;
    }
    if (phrase.length > 6 && low.includes(phrase)) v *= 1.12;
    if (pairs.length) { const plain = fold(low); v *= 1 + 0.3 * (pairs.filter((x) => plain.includes(x)).length / pairs.length); }
    return [w, v, cover];
  }).sort((a, b) => b[1] - a[1]);
  if (!close.length) return { found: false, sure: 0, passages: [], changed, missing: lost };

  const passages = []; const used = new Set();
  for (const [w, value, cover] of close) {
    if (passages.length >= most) break;
    if (used.has(w) || passages.some((p) => p.page === index.page[w])) continue;
    if (passages.length && value < close[0][1] * 0.45) break;
    passages.push({ page: index.page[w], at: w, value, cover, text: around(index, w, hits, used) });
  }
  // A novel seldom says who someone is in one line. Then the place where the name first comes up helps most.
  if (about && !person.test(fold(passages[0].text))) {
    const at = Math.min(...about.at(-1).list.filter((x) => !within || (index.page[x] >= within[0] && index.page[x] <= within[1])));
    if (!used.has(at)) { passages.unshift({ page: index.page[at], at, value: passages[0].value, cover: 1, text: around(index, at, hits, used) }); passages.splice(most); }
  }
  const top = passages[0];
  return { found: top.cover >= 0.5 || (alike?.[top.at] ?? 0) >= SAME, sure: top.cover, passages, changed, missing: lost, kind, ...(about && { first, pages: new Set(about.at(-1).list.map((x) => index.page[x])).size }) };
}

// The best few places by their words and by their meaning, each with some text around it, for a second look.
export function places(index, question, { within = null, meaning = null, most = 16 } = {}) {
  const byWords = search(index, question, { within, most }).passages.map((p) => p.at);
  const alike = meaning?.(question);
  const byMeaning = alike ? [...alike.keys()].filter((i) => alike[i] > 0 && (!within || (index.page[i] >= within[0] && index.page[i] <= within[1]))).sort((a, b) => alike[b] - alike[a]).slice(0, 120) : [];
  const used = new Set(); const out = [];
  const add = (at) => {
    if (at === undefined || used.has(at) || out.length >= most) return;
    let from = at; let to = at; let size = index.text[at].length;
    while (size < 400) {
      const down = to + 1 < index.count && index.page[to + 1] === index.page[at]; const up = from > 0 && index.page[from - 1] === index.page[at];
      if (down && (to - at <= 2 * (at - from) || !up)) { to += 1; size += index.text[to].length; } else if (up) { from -= 1; size += index.text[from].length; } else break;
    }
    for (let i = from; i <= to; i += 1) used.add(i);
    out.push({ page: index.page[at], at, text: index.text.slice(from, to + 1).join(' ') });
  };
  for (let i = 0; i < 120 && out.length < most; i += 1) { add(byWords[i]); add(byMeaning[i]); }
  return out;
}

// The sentence, with the next ones while they stay on the subject and on the page or the one after it.
function around(index, at, hits, used) {
  const take = [at]; let size = index.text[at].length;
  const wants = asksItself(index.text[at]) || index.text[at].split(' ').length < 6 ? 3 : 2;
  for (let i = at + 1; i <= at + wants && i < index.count; i += 1) {
    const s = index.text[i];
    if (index.page[i] !== index.page[at] || asksItself(s) || size + s.length > 520) break;
    if (s.length < 80 && !/[.!?।:;,]['"’”)]*$/.test(s)) break; // the next heading
    if (i > at + 1 && !hits.has(i) && size > 200) break;
    take.push(i); size += s.length;
  }
  if (take.length === 1 && index.text[at].length < 60 && at > 0 && index.page[at - 1] === index.page[at]) take.unshift(at - 1);
  for (const i of take) used.add(i);
  return take.map((i) => index.text[i]).join(' ');
}
