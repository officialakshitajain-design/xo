// Turns the plain text of an encyclopedia article into short points under headings, for notes and lessons.
// The sentences stay the article's own, so XO adds nothing that the source does not say.
const SKIP = /^(?:see also|references?|external links?|further reading|notes?|bibliography|sources?|gallery|citations?|footnotes|works cited|in popular culture|literature|etymology|इन्हें भी देखें|सन्दर्भ|संदर्भ|बाहरी कड़ियाँ|बाहरी कड़ियां|टिप्पणी)$/iu;
const SHORT = /(?:\b(?:Dr|Mr|Mrs|Ms|St|Prof|vs|etc|e\.g|i\.e|c|ca|No|Fig|approx|Jr|Sr|Inc|Ltd|U\.S|U\.K)|\b\p{Lu}|डॉ)\.$/u;
// Starts that point back at a sentence which may not be in the notes.
const LEANS = /^(?:however|therefore|thus|this|these|those|it|they|he|she|its|their|his|her|such|also|but|and|or|in addition|for example|for instance|moreover|furthermore|similarly|then|here|there|another|both|यह|ये|वह|वे|इस|इन|उस|इसके|इसका|इसकी|इनके|लेकिन|परन्तु|परंतु|अतः)\b/iu;
const LEANS_HI = /^(?:यह|ये|वह|वे|इस|इन|उस|इसके|इसका|इसकी|इनके|इसे|इसमें|लेकिन|परन्तु|परंतु|अतः)(?=\s)/u;

export function sentences(text) {
  const out = [];
  let from = 0;
  for (const m of text.matchAll(/[.!?।](?:["”’)]*)\s+/gu)) {
    const piece = text.slice(from, m.index + m[0].trimEnd().length);
    if (SHORT.test(piece)) continue;
    out.push(piece.trim());
    from = m.index + m[0].length;
  }
  if (text.slice(from).trim()) out.push(text.slice(from).trim());
  return out;
}
export const tidyFact = (s) => s
  .replace(/\s*\((?:[^()]|\([^()]*\))*\)/g, '') // sayings, dates and other names in brackets
  .replace(/\[[^\]]*\]/g, '').replace(/\s+([,.;:।])/g, '$1').replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
const usable = (s, most) => s.length >= 25 && s.length <= most && !/[{}\\=<>|]|displaystyle|https?:/.test(s) && /[.!?।]["”’)]*$/u.test(s) && /^[\p{Lu}\p{Lo}\d"“]/u.test(s);

// `most` is the longest sentence kept, except that the first one, which says what the thing is, may be longer. Long ones are left out, never cut, so none changes its meaning.
export function readArticle(text, { title = '', most = 230, intro = 5, perSection = 3, sections = 8 } = {}) {
  const parts = String(text ?? '').split(/\n(?=={2,}[^=])/);
  const pick = (body, n, first = most) => {
    const kept = [];
    let before = false; // was the sentence just before this one kept?
    for (const raw of body.split(/\n+/).flatMap(sentences)) {
      const s = tidyFact(raw);
      const ok = usable(s, kept.length || before ? most : first) && (before || !(LEANS.test(s) || LEANS_HI.test(s)));
      if (ok && !kept.includes(s)) kept.push(s);
      before = ok;
      if (kept.length === n) break;
    }
    return kept;
  };
  const points = pick(parts[0] ?? '', intro, 420);
  const found = [];
  let skipping = 0; // the level of a heading that is left out, with everything under it
  for (const part of parts.slice(1)) {
    const m = part.match(/^(={2,})\s*(.+?)\s*\1\s*\n?([\s\S]*)$/);
    if (!m) continue;
    const level = m[1].length;
    if (skipping && level > skipping) continue;
    skipping = SKIP.test(m[2].trim()) ? level : 0;
    if (skipping) continue;
    const list = pick(m[3], perSection);
    if (list.length) found.push({ title: m[2].trim(), points: list, level });
  }
  // Main headings first, in the order of the article.
  const main = found.filter((s) => s.level === 2);
  const chosen = new Set([...main, ...found.filter((s) => s.level > 2)].slice(0, sections));
  return { title, points, sections: found.filter((s) => chosen.has(s)).map(({ title: t, points: p }) => ({ title: t, points: p })) };
}
