// Turns what was read from a book file into clean pages: running titles and page numbers taken off, broken
// words joined, chapters found. A page starts as lines: [words, letter size, starts a new block (1) or not (0)].

const tidy = (s) => s.normalize('NFKC').replace(/[\u0000-\u0008\u000b-\u001f\u00ad\u200b\ufeff\ufffd]/g, '').replace(/[ \t\u00a0]+/g, ' ').trim();
const ROMAN = /^(?=[ivxlc])(?:xc|xl|l?x{0,3})?c{0,3}(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/i;
const VALUE = { i: 1, v: 5, x: 10, l: 50, c: 100 };
export const fromRoman = (s) => [...s.toLowerCase()].reduce((sum, c, i, all) => sum + (VALUE[c] < (VALUE[all[i + 1]] ?? 0) ? -VALUE[c] : VALUE[c]), 0);
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const HINDI = ['', 'pehla', 'dusra', 'teesra', 'chautha', 'paanchva', 'chhatha', 'saatva', 'aathva', 'nauva', 'dasva'];
const DIGITS = /[०-९]/g;

// 7, "7", "VII", "seven", "seventh" and "७" are the same number. Null for anything else.
export function toNumber(word) {
  const w = String(word ?? '').toLowerCase().trim().replace(DIGITS, (d) => d.charCodeAt(0) - 0x966);
  if (/^\d{1,4}(?:st|nd|rd|th)?$/.test(w)) return parseInt(w, 10);
  for (const list of [NUMBERS, ORDINALS, HINDI]) if (w && list.includes(w)) return list.indexOf(w);
  const [ten, one] = w.split(/[\s-]/);
  if (ten === 'twenty' && NUMBERS.indexOf(one) > 0) return 20 + NUMBERS.indexOf(one);
  return w && ROMAN.test(w) ? fromRoman(w) : null;
}

// ---------- from placed words to lines ----------

// `items` are pieces of text with their place: { str, x, y, size, end }, in reading order.
export function toLines(items) {
  const rows = [];
  let row = null;
  for (const { str, x, y, size, end } of items) {
    // A jump up or down is a new line, even when the file does not say so.
    if (row && str.trim() && Math.abs(y - row.y) > Math.max(3, (size || row.size) * 0.6)) { rows.push(row); row = null; }
    row ??= { text: '', size: 0, x, y };
    if (str.trim()) { if (!row.text) { row.x = x; row.y = y; } if (size > row.size || !row.size) row.size = size; }
    row.text += str;
    if (end) { rows.push(row); row = null; }
  }
  if (row) rows.push(row);
  const lines = rows.map((r) => ({ ...r, text: tidy(r.text) })).filter((r) => r.text);
  const steps = lines.slice(1).map((r, i) => lines[i].y - r.y).filter((d) => d > 0).sort((a, b) => a - b);
  const usual = steps[Math.floor(steps.length / 3)] ?? 0;
  const lefts = new Map(); // where most lines start, so an indented first line is seen as a new paragraph
  for (const r of lines) { const x = Math.round(r.x); lefts.set(x, (lefts.get(x) ?? 0) + 1); }
  const left = [...lefts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  return lines.map((r, i) => {
    const before = lines[i - 1];
    const step = before ? before.y - r.y : 0;
    const block = !before || step < -2 || step > usual * 1.35 || Math.abs(r.size - before.size) > 0.8
      || (r.x - left > r.size * 0.7 && r.x - left < r.size * 4 && before.x - left < r.size * 0.5);
    return [r.text, Math.round(r.size * 10) / 10, block ? 1 : 0];
  });
}

// ---------- whole book ----------

const shape = (s) => s.toLowerCase().replace(/\d+/g, '#').replace(/\b[ivxlc]+\b/g, '#').replace(/[^\p{L}\p{M}#]+/gu, ' ').trim();
const numberIn = (s) => { const m = /^(\d{1,4})\b(?!\s*[.)]\s*\p{L})|(?<![\d.,])\b(\d{1,4})$/u.exec(s); return m ? Number(m[1] ?? m[2]) : null; };

// Lines at the top or bottom that keep coming back are the running title, not the book's words.
function trimEdges(pages) {
  const seen = new Map();
  const edges = (lines) => [...new Set([0, 1, lines.length - 2, lines.length - 1])].filter((i) => i >= 0 && i < lines.length);
  pages.forEach((lines, p) => { for (const i of edges(lines)) { const key = shape(lines[i][0]); if (lines[i][0].length < 120) (seen.get(key) ?? seen.set(key, new Set()).get(key)).add(p); } });
  // A running title is also on a page close by. A sentence that the author uses again somewhere else is not.
  const comesBack = (key, p) => { const on = seen.get(key); return on?.size >= 3 && [1, 2].some((d) => on.has(p - d) || on.has(p + d)); };
  const votes = new Map();
  const numbers = pages.map((lines, p) => {
    const found = new Set();
    for (const i of edges(lines)) {
      const n = numberIn(lines[i][0]);
      const alone = /^[\s\-–—|[\]]*\d{1,4}[\s\-–—|[\]]*$/.test(lines[i][0]);
      if (n !== null && (alone || seen.get(shape(lines[i][0]))?.size >= 3)) found.add(n);
    }
    for (const n of found) votes.set(p - n, (votes.get(p - n) ?? 0) + 1);
    return found;
  });
  const [offset, count] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [];
  const printed = count >= Math.max(5, pages.length * 0.4) ? offset : null;
  const cut = pages.map((lines, p) => {
    const drop = new Set();
    for (const i of edges(lines)) {
      const text = lines[i][0];
      const isNumber = /^[\s\-–—|[\]]*(?:\d{1,4}|[ivxlc]{1,7})[\s\-–—|[\]]*$/i.test(text);
      const back = shape(text).length > 1 && comesBack(shape(text), p) && !/^#?$/.test(shape(text));
      const goesOn = i > 1 && i >= lines.length - 2 && !lines[i][2] && lines[i][1] === lines[i - 1][1]; // the end of a paragraph, not a footer
      const startsChapter = /^(?:chapter|book|part|unit|lesson|section|अध्याय|पाठ)\b/iu.test(text) && !/\d+$/.test(text.replace(/^\S+\s+\d+/, ''));
      if ((isNumber && (printed === null || numbers[p].has(p - printed) || /[ivxlc]/i.test(text))) || (back && !startsChapter && !goesOn)) drop.add(i);
    }
    return lines.filter((_, i) => !drop.has(i));
  });
  return { pages: cut, printed };
}

// Joins the lines of a block. "photo-" and "synthesis" become one word again.
function toText(lines) {
  let out = '';
  for (const [text, , block] of lines) {
    if (!out) out = text;
    else if (block) out += `\n${text}`;
    else if (/\p{Ll}[-‐]$/u.test(out) && /^\p{Ll}/u.test(text)) out = out.replace(/[-‐]$/, '') + text;
    else out += ` ${text}`;
  }
  return out;
}

const HEAD = /^(chapter|unit|lesson|book|part|अध्याय|पाठ|adhyay|path)\s+([\divxlc०-९]+|[a-z]+(?:[- ][a-z]+)?)\b\s*[:.\-–—]?\s*(.*)$/iu;
const BIG = /^(?:book|part)$/i;
const ALONE = /^(?:(?:first|second|third|fourth) )?(?:epilogue|prologue|appendix|interlude)\b[^.!?]{0,40}$/i; // holds chapters of its own, or is one

// Parts that hold nothing to study.
const EXTRA = /^(?:(?:front |back |half )?cover|(?:half[- ]?)?title(?: page)?|(?:table of |list of )?contents|copyright(?: page| notice)?|list of (?:figures|tables|illustrations)|dedication|imprint|(?:subject |author |general )?index|navigation)$/iu;
// Where some titles say "Chapter 4", a preface numbered "4. Bugs" is not meant by chapter 4.
const onlyChapters = (list) => { const says = /^(?:.*, )?(?:chapter|unit|lesson|अध्याय|पाठ)\b/iu; return list.filter((c) => c.n !== null && says.test(c.title)).length >= 3 ? list.map((c) => (says.test(c.title) ? c : { ...c, n: null })) : list; };

// Chapters from the file's own list, or from headings, or else from the biggest letters.
function findChapters(pages, outline, body) {
  const last = pages.length - 1;
  const close = (all) => { const list = onlyChapters(all.filter((c) => !EXTRA.test(c.title.trim()))).sort((a, b) => a.from - b.from); return list.map((c, i) => ({ title: c.title.slice(0, 120), n: c.n ?? null, part: c.part, from: c.from, to: Math.max(c.from, (list[i + 1]?.from ?? last + 1) - (list[i + 1] && list[i + 1].from > c.from ? 1 : 0)) })).map((c) => ({ ...c, to: Math.min(c.to, last) })); };
  const read = (title) => {
    const t = tidy(title);
    const m = HEAD.exec(t);
    if (m && toNumber(m[2]) !== null && !BIG.test(m[1])) return { title: t, n: toNumber(m[2]) };
    const plain = /^(\d{1,3})[.:)]?\s+(?=\p{L})/u.exec(t);
    return { title: t, n: plain ? Number(plain[1]) : null };
  };
  if (outline?.length >= 3) {
    const flat = outline.filter((o) => o.page >= 0 && o.page <= last && tidy(o.title));
    const depths = [...new Set(flat.map((o) => o.depth))].sort();
    // Parts hold the chapters in many books, so the level with numbered titles wins.
    const level = depths.find((d) => { const at = flat.filter((o) => o.depth === d); return at.length >= 3 && at.filter((o) => read(o.title).n !== null).length >= at.length * 0.4; }) ?? depths.find((d) => flat.filter((o) => o.depth === d).length >= 3) ?? depths[0];
    const made = close(flat.filter((o) => o.depth <= level && !(o.depth < level && flat.some((x) => x.depth === level && x.page >= o.page && x.page <= o.page + 3 && x !== o))).map((o) => ({ ...read(o.title), from: o.page })));
    if (made.length >= 3) return made;
  }
  const heads = [];
  let part = '';
  pages.forEach((lines, p) => {
    const all = lines.map(([t, size, block], i) => ({ m: t.length < 90 ? HEAD.exec(t) : null, i, size, block })).filter(({ m }) => m && toNumber(m[2]) !== null && !/[,;]$|\b(?:page|we|you|see|is|was)\b/i.test(m[3]));
    if (all.length > 3) return; // a page with many of them is the table of contents
    const here = all.filter((h) => h.block);
    const alone = lines.findIndex(([t, , block]) => block && ALONE.test(t));
    if (alone >= 0 && all.length < 3) { part = lines[alone][0].replace(/[:.]?\s*$/, ''); if (!here.length) heads.push({ title: part, n: null, part, from: p }); }
    for (const { m, i } of here) {
      if (BIG.test(m[1])) { part = lines[i][0].replace(/[:.]?\s*$/, ''); continue; }
      const next = lines[i + 1];
      const name = m[3] || (next && next[0].length < 70 && !HEAD.test(next[0]) && !/[.!?,;]$/.test(next[0]) && (next[1] > body + 0.8 || next[0] === next[0].toUpperCase()) ? next[0] : '');
      heads.push({ title: `${part ? `${part}, ` : ''}${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}${name ? `: ${name}` : ''}`, n: toNumber(m[2]), part, from: p });
    }
  });
  // What is left of the table of contents comes back later in the book as the real heading.
  const real = heads.filter((h, i) => !heads.some((x, j) => j > i && x.title.toLowerCase() === h.title.toLowerCase()));
  const whole = real.filter((h) => h.n !== null || !real.some((x) => x.n !== null && x.part === h.part)); // a part with chapters is not a chapter itself
  if (whole.length >= 3) return close(whole);
  const sizes = [...new Set(pages.flatMap((l) => l.map(([, s]) => s)))].filter((s) => s > body * 1.2).sort((a, b) => b - a);
  for (const size of sizes) {
    const big = pages.flatMap((lines, p) => lines.filter(([t, s, b]) => s >= size && b && t.length > 2 && t.length < 100 && /\p{L}{2}/u.test(t)).slice(0, 1).map(([t]) => ({ ...read(t), from: p })));
    if (big.length >= 4 && big.length <= Math.max(60, pages.length * 1.01)) return close(big);
  }
  return [];
}

const usualSize = (pages) => { const by = new Map(); for (const lines of pages) for (const [t, s] of lines) by.set(s, (by.get(s) ?? 0) + t.length); return [...by].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; };

// Gives { pages: [text], chapters: [{ title, n, from, to }], printed }. `printed` is how far the printed page
// numbers are behind the file's own count: a page's printed number is index - printed. Null when there are none.
export function finishBook(raw, { outline = null, labels = null } = {}) {
  const { pages, printed } = trimEdges(raw);
  let offset = printed;
  if (labels) { const votes = new Map(); labels.forEach((l, i) => { if (/^\d+$/.test(l)) votes.set(i - Number(l), (votes.get(i - Number(l)) ?? 0) + 1); }); const best = [...votes].sort((a, b) => b[1] - a[1])[0]; if (best && best[1] > labels.length * 0.5) offset = best[0]; }
  const chapters = findChapters(pages, outline, usualSize(pages));
  return { pages: pages.map(toText), chapters, printed: offset === -1 ? null : offset };
}

// The page's name as the reader knows it, and back.
export const pageName = (book, index) => (book.printed !== null && book.printed !== undefined && index - book.printed > 0 ? String(index - book.printed) : book.printed ? `${index + 1} of the file` : String(index + 1));
export const pageIndex = (book, number) => { const i = number + (book.printed ?? -1); return i >= 0 && i < book.pages.length ? i : null; };

// How much of a page reads like real words. Old Hindi fonts and bad scans give letters that mean nothing.
export function readable(text) {
  const words = text.split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (words.length < 20) return 1;
  const good = words.filter((w) => { const s = w.replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, ''); return /^[\p{L}\p{M}'’\-]+$/u.test(s) && (/[^\u0000-\u024f]/.test(s) || /[aeiouy]/i.test(s) || s.length < 4) && !/\p{Ll}\p{Lu}/u.test(s); });
  return good.length / words.length;
}
