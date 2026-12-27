// Lays out notes on lined paper as if written by hand. It gives plain data; adapters/hand.js draws it.
export const PAPER = { width: 1240, height: 1754, top: 236, line: 58, left: 176, right: 1168, bottom: 1640 };
export const PENS = { blue: ['#1d3fa3', '#b3202a'], black: ['#23252b', '#1d3fa3'], purple: ['#5a2d91', '#0f766e'] };
const isHindi = (s) => /[\u0900-\u097f]/.test(s);

// Words worth a second look: what is being explained, and figures.
function marks(text, title) {
  const spots = [];
  const name = title && text.toLowerCase().indexOf(title.toLowerCase());
  if (title && name >= 0 && name < 40) spots.push([name, name + title.length]);
  for (const m of text.matchAll(/\b\d[\d,.]*(?:\s?(?:%|°C|km|kg|m\/s|million|billion|years))/giu)) spots.push([m.index, m.index + m[0].length]);
  return spots.slice(0, 2);
}

// measure(text, size) gives the width. notes: { title, points, sections, example, source }.
export function layNotes(notes, measure) {
  const p = PAPER;
  const pages = [];
  let page = null;
  let row = 0;
  const y = () => p.top + row * p.line;
  const turn = () => { page = { items: [], number: pages.length + 1 }; pages.push(page); row = 0; };
  const room = (rows) => { if (!page || y() + (rows - 1) * p.line > p.bottom) turn(); };
  const size = (s, big = 1) => (isHindi(s) ? 38 : 47) * big;
  const wrap = (text, s, width) => {
    const lines = [];
    let line = [];
    let from = 0;
    for (const m of text.matchAll(/\S+/g)) {
      const next = [...line, { text: m[0], at: m.index }];
      if (line.length && measure(next.map((w) => w.text).join(' '), s) + line.length * measure(' ', s) * 0.12 > width) { lines.push(line); line = [{ text: m[0], at: m.index }]; } else line = next;
      from = m.index;
    }
    if (line.length || !from) lines.push(line);
    return lines;
  };
  const write = (text, { ink = 0, big = 1, indent = 0, bullet = '', under = false, spots = [], box = false } = {}) => {
    const s = size(text, big);
    const lines = wrap(text, s, p.right - p.left - indent);
    if (lines.length < 5) room(lines.length);
    lines.forEach((line, i) => {
      room(1);
      if (bullet && i === 0) page.items.push({ type: 'bullet', x: p.left + indent - 30, y: y() - s * 0.24, kind: bullet, ink: 1 });
      let x = p.left + indent;
      const from = x;
      for (const word of line) {
        const w = measure(word.text, s);
        const marked = spots.some(([a, b]) => word.at < b && word.at + word.text.length > a);
        if (marked) page.items.push({ type: 'mark', x: x - 5, y: y() - s * 0.62, w: w + 12, h: s * 0.72 });
        page.items.push({ type: 'word', text: word.text, x, y: y(), size: s, ink });
        x += w + measure(' ', s) * 1.12;
      }
      if (under) page.items.push({ type: 'line', x: from - 4, y: y() + s * 0.2, w: x - from, ink: 1, twice: under === 2 });
      row += 1;
    });
    if (box) { /* the frame is drawn by the caller */ }
  };
  turn();
  const s = size(notes.title, 1.65);
  const wide = Math.min(1, (p.right - p.left) / Math.max(1, measure(notes.title, s)));
  const x = p.left + Math.max(0, (p.right - p.left - 60 - measure(notes.title, s * wide)) / 2);
  page.items.push({ type: 'title', text: notes.title, x, y: p.top - 74, size: s * wide, ink: 1, w: measure(notes.title, s * wide) });
  for (const text of notes.points) write(text, { bullet: 'dot', indent: 34, spots: marks(text, notes.title) });
  (notes.sections ?? []).forEach((section, i) => {
    if (row > 0) row += 1;
    room(3);
    write(`${i + 1}. ${section.title}`, { ink: 1, big: 1.14, under: 1 });
    for (const text of section.points) write(text, { bullet: 'arrow', indent: 40, spots: marks(text, '') });
  });
  if (notes.example) {
    row += 1;
    const lines = wrap(notes.example, size(notes.example), p.right - p.left - 40).length;
    room(lines + 1);
    page.items.push({ type: 'box', x: p.left - 14, y: y() - p.line * 0.95, w: p.right - p.left + 22, h: (lines + 1) * p.line + 20 });
    write(isHindi(notes.example) ? 'उदाहरण' : 'Example', { ink: 1, indent: 14 });
    write(notes.example, { indent: 14 });
  }
  return pages;
}

// What the person typed themselves: the first line is the title, "1." or "#" lines are headings, the rest are points.
export function readOwnNotes(text) {
  const lines = String(text).split('\n').map((l) => l.trim()).filter(Boolean);
  const out = { title: (lines.shift() ?? '').replace(/^#+\s*/, ''), points: [], sections: [] };
  for (const line of lines) {
    const head = line.match(/^(?:#+|\d{1,2}[.)])\s*(.+)$/);
    if (head) out.sections.push({ title: head[1], points: [] }); else (out.sections.at(-1) ?? out).points.push(line.replace(/^[-•*→]\s*/, ''));
  }
  return out;
}
export const notesText = (n) => [n.title, ...n.points.map((x) => `- ${x}`), ...(n.sections ?? []).flatMap((s, i) => [`${i + 1}. ${s.title}`, ...s.points.map((x) => `- ${x}`)])].join('\n');
