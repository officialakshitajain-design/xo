// Sets words: chooses line breaks and sizes, and works out where each line's ink really is.
// `measure(text, font)` gives the size of the ink for letters of size 1: { w, up, down, left }.
import { FONTS } from './design-styles.js';
import { isHindi } from './design-words.js';

// Words that look lost at the end of a line, so the break goes before them.
const LEANS = /^(?:a|an|the|of|in|on|at|to|for|by|and|or|with|from|your|our|my|is|&|₹|–|-|और|का|की|के|में|से|को|पर)$/iu;
const letters = (s) => [...s].length;

export function createType(measure) {
  const known = new Map();
  const ink = (text, font) => {
    const key = `${font}|${text}`;
    if (!known.has(key)) known.set(key, measure(text, font));
    return known.get(key);
  };
  const track = (text, font) => (isHindi(text) ? 0 : FONTS[font].track);
  const wide = (text, font) => ink(text, font).w + track(text, font) * Math.max(0, letters(text) - 1);
  const dressed = (text, font) => (FONTS[font].caps && !isHindi(text) ? text.toUpperCase() : text);

  // Splits words into exactly `count` lines of the most even length. Null if a line is too long.
  function split(words, font, count, most) {
    const n = words.length;
    const width = (i, j) => wide(words.slice(i, j).join(' '), font);
    const target = Math.min(most, wide(words.join(' '), font) / count);
    const best = Array.from({ length: count + 1 }, () => Array(n + 1).fill(null));
    best[0][0] = { cost: 0 };
    for (let line = 1; line <= count; line += 1) for (let j = line; j <= n; j += 1) for (let i = line - 1; i < j; i += 1) {
      const before = best[line - 1][i];
      if (!before) continue;
      const w = width(i, j);
      if (w > most + 1e-6) continue;
      let cost = before.cost + ((w - target) / target) ** 2;
      if (j < n && LEANS.test(words[j - 1])) cost += 0.35;
      if (j < n && /[,.:;!?।–]$/u.test(words[j - 1])) cost -= 0.12; // a pause is a good place to break
      if (j === n && count > 1 && w < target * 0.45) cost += 0.6; // a lonely last word
      if (!best[line][j] || cost < best[line][j].cost) best[line][j] = { cost, i };
    }
    if (!best[count][n]) return null;
    const lines = [];
    for (let line = count, j = n; line > 0; line -= 1) { const { i } = best[line][j]; lines.unshift(words.slice(i, j).join(' ')); j = i; }
    return { lines, cost: best[count][n].cost };
  }

  // Numbers stay with what they count, and short dates and prices never break.
  const wordsOf = (text) => text.replace(/(\d)\s+(?=\p{L}{2,}|%)/gu, '$1\u00a0').replace(/(₹)\s+(?=\d)/g, '$1').split(/[ \t\n]+/).filter(Boolean);

  function block(lines, font, size, { gap = 0.1, leading = 0 } = {}) {
    const marks = lines.map((l) => ink(l, font));
    // The step fits the tightest pair of lines in this text, so Hindi vowel signs never touch the line above.
    const pairs = marks.slice(1).map((m, i) => marks[i].down + m.up);
    const step = Math.max(leading, Math.max(0.6, ...pairs) + gap) * size;
    const up = marks[0].up * size;
    return { lines, font, size, step, up, down: marks.at(-1).down * size, height: up + step * (lines.length - 1) + marks.at(-1).down * size, width: Math.max(...lines.map((l) => wide(l, font))) * size };
  }

  return {
    ink, wide, dressed, block,
    track,
    // The best setting that fits the box: large, with even lines. Null when even the smallest does not fit.
    // `few` is for small words, which should take as few lines as they can.
    fit(raw, { font, width, height, max, min, lines = 4, gap, leading, few = false }) {
      if (!raw) return null;
      const words = wordsOf(dressed(raw, font));
      let best = null;
      for (let count = 1; count <= Math.min(lines, words.length); count += 1) {
        for (let size = max; size >= min - 0.01; size *= 0.97) {
          const made = split(words, font, count, width / size);
          if (!made) continue;
          const b = block(made.lines, font, size, { gap, leading });
          if (b.height > height) continue;
          const score = few ? Math.log(size) * 4 - count : Math.log(size) - made.cost * 0.9;
          if (!best || score > best.score) best = { score, b };
          break;
        }
      }
      return best?.b ?? null;
    },
    // Each line grows to the full width, like a printed poster. Chooses the breaks that fill the height best.
    fill(raw, { font, width, height, max, min, most = 5, gap = 0.09 }) {
      const words = wordsOf(dressed(raw, font));
      let best = null;
      for (let count = 1; count <= Math.min(most, words.length); count += 1) {
        // A comma at the end of a line is dropped: the break already does its work, and it would hang into the next line.
        const lines = split(words, font, count, Infinity).lines.map((l, i, all) => (i < all.length - 1 ? l.replace(/,$/, '') : l));
        const rows = lines.map((l) => { const m = ink(l, font); return { text: l, m, hang: /[,;\u0900-\u097f]/.test(l) ? m.down : 0, size: Math.min(max, width / wide(l, font)) }; });
        const sizes = rows.map((r) => r.size);
        const space = Math.min(...sizes) * gap * 1.6;
        const total = rows.reduce((s, r) => s + (r.m.up + r.hang) * r.size, 0) + space * (rows.length - 1);
        if (Math.min(...sizes) < min || total > height) continue;
        const uneven = Math.max(...sizes) / Math.min(...sizes);
        const cost = (1 - total / height) * 2 + Math.max(0, uneven - 1.9) * 0.8;
        if (!best || cost < best.cost) best = { cost, rows, space, height: total };
      }
      return best;
    },
  };
}
