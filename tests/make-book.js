// Makes test books of any length, so that no real book has to be kept with XO: a PDF with real text, a PDF of pictures, and an EPUB.
const NAMES = ['Arvend', 'Belmora', 'Corvessa', 'Dunmere', 'Eskeral', 'Farholt', 'Gildane', 'Hestova', 'Ilmarsh', 'Jorvell'];
const GOODS = ['copper', 'barley', 'indigo', 'timber', 'pepper', 'marble', 'cotton', 'silver', 'saffron', 'leather'];
const RIVERS = ['northern', 'southern', 'eastern', 'western', 'upper', 'lower', 'hidden'];
export const PER = 25; // pages in a chapter

// Page `i` of the book. Each town has its own founding year, so every page holds one fact found nowhere else.
export const town = (i) => `${NAMES[i % 10]}${['ton', 'ville', 'pur', 'gate', 'ford', 'mouth', 'field', 'bridge', 'haven', 'wick'][Math.floor(i / 10) % 10]}${['', ' Major', ' Minor', ' Old', ' New', ' Upper', ' Lower', ' East', ' West', ' North', ' South'][Math.floor(i / 100)]}`;
export const year = (i) => 1000 + ((i * 7) % 900);
export function pageWords(i) {
  const g = GOODS[(i * 3) % 10]; const h = GOODS[(i * 7 + 1) % 10]; const r = RIVERS[i % 7];
  return [
    `The town of ${town(i)} was founded in ${year(i)} by traders who followed the ${r} river.`,
    `Its people sold ${g} and bought ${h}, because the hills around it gave them very little else to live on.`,
    `Every spring the market filled the main square, and travellers wrote that the noise could be heard from the far bank.`,
    `A flood damaged the old bridge twice, but the council repaired it with stone from the ${RIVERS[(i + 3) % 7]} quarry.`,
    `Today the museum keeps the first ${g} ledger, which shows how carefully the merchants counted what they owed.`,
  ];
}
const wrap = (text, n = 78) => text.split(' ').reduce((lines, w) => { if (`${lines.at(-1)} ${w}`.length > n) lines.push(w); else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim(); return lines; }, ['']);
const esc = (s) => s.replace(/[\\()]/g, '\\$&');

function pdf(objects, info = '') {
  const parts = [Buffer.from('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n', 'latin1')]; const at = []; let size = parts[0].length;
  const add = (b) => { const x = Buffer.isBuffer(b) ? b : Buffer.from(b, 'latin1'); parts.push(x); size += x.length; };
  objects.forEach((o, i) => { at[i] = size; add(`${i + 1} 0 obj\n`); for (const x of [o].flat()) add(x); add('\nendobj\n'); });
  const start = size;
  add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${info} >>\nstartxref\n${start}\n%%EOF`);
  return Buffer.concat(parts);
}
const stream = (dict, data) => [`<< ${dict} /Length ${data.length} >>\nstream\n`, data, '\nendstream'];

// Without an outline XO has to find the chapters by their headings, as in many real files.
export function textPdf(count, { outline = false } = {}) {
  const objects = ['', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const kids = [];
  for (let i = 0; i < count; i += 1) {
    const chapter = i % PER === 0 ? `Chapter ${i / PER + 1}` : null;
    let y = 700; const out = [`BT /F1 9 Tf 72 760 Td (The Long Atlas of Towns) Tj ET`, `BT /F1 9 Tf 300 40 Td (${i + 1}) Tj ET`];
    if (chapter) { out.push(`BT /F1 20 Tf 72 ${y} Td (${chapter}) Tj ET`); y -= 40; }
    for (const p of [pageWords(i).slice(0, 3), pageWords(i).slice(3)]) { for (const line of wrap(p.join(' '))) { out.push(`BT /F1 11 Tf 72 ${y} Td (${esc(line)}) Tj ET`); y -= 14; } y -= 14; }
    objects.push(stream('', Buffer.from(out.join('\n'), 'latin1')));
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length} 0 R >>`);
    kids.push(objects.length);
  }
  let marks = '';
  if (outline) {
    const root = objects.length + 1; const n = Math.ceil(count / PER);
    objects.push(`<< /Type /Outlines /First ${root + 1} 0 R /Last ${root + n} 0 R /Count ${n} >>`);
    for (let c = 0; c < n; c += 1) objects.push(`<< /Title (Chapter ${c + 1}: The ${RIVERS[c % 7]} country) /Parent ${root} 0 R /Dest [${kids[c * PER]} 0 R /Fit] ${c ? `/Prev ${root + c} 0 R` : ''} ${c < n - 1 ? `/Next ${root + c + 2} 0 R` : ''} >>`);
    marks = `/Outlines ${root} 0 R`;
  }
  objects[0] = `<< /Type /Catalog /Pages 2 0 R ${marks} >>`;
  objects[1] = `<< /Type /Pages /Count ${count} /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] >>`;
  objects.push('<< /Title (The Long Atlas of Towns) >>');
  return pdf(objects, `/Info ${objects.length} 0 R`);
}

// Pages that are only pictures, as a scanner makes them. `pictures` are JPEG files of 1240 by 1754 dots.
export function scannedPdf(pictures) {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '']; const kids = [];
  for (const data of pictures) {
    objects.push(stream('/Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', data));
    const image = objects.length;
    objects.push(stream('', Buffer.from('q 595 0 0 842 0 0 cm /I Do Q')));
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I ${image} 0 R >> >> /Contents ${objects.length} 0 R >>`);
    kids.push(objects.length);
  }
  objects[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] >>`;
  return pdf(objects);
}

// A zip without packing, which is all an EPUB needs.
export function epub(chapters, { locked = false } = {}) {
  const page = (body) => `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body>${body}</body></html>`;
  const files = { mimetype: 'application/epub+zip', 'META-INF/container.xml': '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>',
    'OPS/nav.xhtml': page(`<nav epub:type="toc"><ol>${chapters.map((c, i) => `<li><a href="c${i}.xhtml#top">${c.title}</a></li>`).join('')}</ol></nav>`),
    'OPS/book.opf': `<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Towns to go</dc:title></metadata><manifest><item id="n" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>${chapters.map((_, i) => `<item id="c${i}" href="c${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${chapters.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>` };
  if (locked) files['META-INF/encryption.xml'] = '<encryption><CipherReference URI="OPS/c0.xhtml"/></encryption>';
  chapters.forEach((c, i) => { files[`OPS/c${i}.xhtml`] = page(`<section id="top"><h2>${c.title}</h2>${c.text.map((t) => `<p>${t}</p>`).join('')}<script>alert(1)</script></section>`); });
  const parts = []; const list = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name); const data = Buffer.from(text); const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(n.length, 26);
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(data.length, 24); entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(head, n, data); list.push(entry, n); at += 30 + n.length + data.length;
  }
  const table = Buffer.concat(list); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length / 2, 8); end.writeUInt16LE(list.length / 2, 10); end.writeUInt32LE(table.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, table, end]);
}
