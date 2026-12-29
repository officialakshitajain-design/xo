// Opens a PDF, EPUB or text file on this device and gives its pages one at a time. Nothing is sent anywhere.
// A page is a list of lines: see core/book-text.js. PDFs are read by Mozilla's pdf.js (Apache licence) in vendor/.
// Only the part of the file that is needed is taken from storage, so a book of several hundred MB does not fill the memory.

import { toLines } from '../core/book-text.js';

const at = (file) => new URL(`../vendor/${file}`, import.meta.url).href;
const PAGE = 1900; // letters on a page, for files that have no pages of their own
const SCAN = 200 / 72; // a page that is read as a picture gets 200 dots to the inch
const bad = (message) => { throw new Error(message); };

export async function openBook(file) {
  const start = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const head = String.fromCharCode(...start);
  if (head.includes('%PDF-')) return openPdf(file);
  if (head.startsWith('PK')) return openEpub(file);
  if (/\.(?:docx?|mobi|azw3?|kfx|djvu|cbz|rtf|odt|pages)$/i.test(file.name) || head.startsWith('{\\rtf') || start.subarray(0, 200).some((c) => c === 0) && !(start[0] >= 0xfe && start[1] >= 0xfe)) bad('I can read PDF, EPUB and text files. Save this one as a PDF first, and choose it again.');
  return openText(file);
}
const nameOf = (file) => file.name.replace(/\.[^.]+$/, '').replace(/[_+]+/g, ' ').replace(/\s+/g, ' ').trim() || 'My book';

// ---------- PDF ----------

async function openPdf(file) {
  const pdf = await import('../vendor/pdf.js').catch(() => bad('XO could not load its book reader. Connect to the internet once and try again.'));
  pdf.GlobalWorkerOptions.workerSrc = at('pdf-worker.js');
  const range = new pdf.PDFDataRangeTransport(file.size, null);
  let broken = null;
  range.requestDataRange = (from, to) => { file.slice(from, to).arrayBuffer().then((data) => range.onDataRange(from, new Uint8Array(data)), (error) => { broken = error; task.destroy(); }); };
  const task = pdf.getDocument({ range, disableAutoFetch: true, disableStream: true, rangeChunkSize: 1 << 18, wasmUrl: at(''), isEvalSupported: false, verbosity: 0 });
  let doc;
  try { doc = await task.promise; } catch (error) {
    if (error.name === 'PasswordException') bad('This PDF is locked with a password. Save a copy without the password and choose that one.');
    bad('I could not open that PDF. The file may be damaged or not fully downloaded.');
  }

  async function outline() {
    const list = await doc.getOutline().catch(() => null);
    if (!list) return null;
    const out = [];
    const walk = async (items, depth) => {
      for (const { title, dest, items: inner } of items) {
        if (out.length > 3000) return;
        const to = typeof dest === 'string' ? await doc.getDestination(dest).catch(() => null) : dest;
        const page = to?.[0] && typeof to[0] === 'object' ? await doc.getPageIndex(to[0]).catch(() => -1) : Number.isInteger(to?.[0]) ? to[0] : -1;
        out.push({ title, page, depth });
        if (depth < 2 && inner?.length) await walk(inner, depth + 1);
      }
    };
    await walk(list, 0);
    return out;
  }

  const meta = await doc.getMetadata().catch(() => null);
  const title = String(meta?.info?.Title ?? '').trim();
  let canvas = null;
  return {
    title: title.length > 3 && !/^(?:untitled|about:|https?:|file:|microsoft word|document\d*|.*\.(?:docx?|indd|pdf|qxd|tex|dvi))\b/i.test(title) ? title.slice(0, 120) : nameOf(file),
    count: doc.numPages,
    outline: await outline(),
    labels: await doc.getPageLabels().catch(() => null),
    async read(i) {
      const page = await doc.getPage(i + 1).catch((error) => { throw broken ?? error; });
      const { items } = await page.getTextContent();
      page.cleanup();
      return toLines(items.filter((x) => x.str !== undefined).map((x) => ({ str: x.str, x: x.transform[4], y: x.transform[5], size: x.height, end: x.hasEOL })));
    },
    // The page as a picture, for scanned books. One canvas is used again and again.
    async picture(i) {
      const page = await doc.getPage(i + 1);
      const own = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(1700, Math.max(1000, own.width * SCAN)) / own.width });
      canvas ??= document.createElement('canvas');
      canvas.width = Math.round(viewport.width); canvas.height = Math.round(Math.min(viewport.height, 3400));
      await page.render({ canvas, viewport, background: '#fff' }).promise;
      page.cleanup();
      return canvas;
    },
    rest: () => doc.cleanup().catch(() => {}), // gives back fonts and pictures that are no longer needed
    async close() { if (canvas) canvas.width = 0; await task.destroy(); },
  };
}

// ---------- files without pages ----------

const blocks = (list) => {
  const pages = [[]]; let size = 0; const starts = [];
  list.forEach(({ text, big }, i) => {
    // A very long paragraph is divided between sentences.
    for (const piece of text.length > PAGE ? text.match(/[\s\S]{1,1500}(?:[.!?।]["'”’)]*\s+|$)|[\s\S]{1,1900}/g) : [text]) {
      if (size && size + piece.length > PAGE) { pages.push([]); size = 0; }
      starts[i] ??= pages.length - 1;
      pages.at(-1).push([piece.trim(), big ? 16 : 10, 1]); size += piece.length;
    }
  });
  return { pages, starts };
};
const ready = (title, { pages }, outline = null) => ({ title, count: pages.length, outline, labels: null, counted: true, read: async (i) => pages[i], rest: async () => {}, close: async () => {} });

async function openText(file) {
  if (file.size > 40e6) bad('That text file is too big for one book.');
  const data = await file.arrayBuffer();
  const two = new Uint8Array(data, 0, Math.min(2, data.byteLength));
  let text;
  try { text = new TextDecoder(two[0] === 0xff && two[1] === 0xfe ? 'utf-16le' : two[0] === 0xfe && two[1] === 0xff ? 'utf-16be' : 'utf-8', { fatal: true }).decode(data); } catch { text = new TextDecoder('windows-1252').decode(data); }
  const parts = text.replace(/\r\n?/g, '\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) bad('That file has no words in it.');
  // Lines of poems and lists stay apart. Lines that were only cut to fit are joined.
  const list = parts.map((p) => { const lines = p.split('\n').map((l) => l.trim()); const long = lines.filter((l) => l.length > 45).length >= (lines.length - 1) * 0.6; return { text: long ? lines.join(' ') : lines.join('\n'), big: false }; });
  return ready(nameOf(file), blocks(list.flatMap((b) => b.text.split('\n').map((t) => ({ ...b, text: t }))).filter((b) => b.text)));
}

// ---------- EPUB, which is a zip of web pages ----------

async function openZip(file) {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 66000)).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) bad('I could not open that file. It may be damaged or not fully downloaded.');
  const from = tail.getUint32(end + 16, true);
  const list = new DataView(await file.slice(from, from + tail.getUint32(end + 12, true)).arrayBuffer());
  const entries = new Map();
  for (let p = 0; p + 46 <= list.byteLength && list.getUint32(p, true) === 0x02014b50;) {
    const [name, extra, note] = [28, 30, 32].map((o) => list.getUint16(p + o, true));
    entries.set(new TextDecoder().decode(new Uint8Array(list.buffer, p + 46, name)), { how: list.getUint16(p + 10, true), size: list.getUint32(p + 20, true), at: list.getUint32(p + 42, true) });
    p += 46 + name + extra + note;
  }
  return {
    has: (name) => entries.has(name),
    async text(name) {
      const entry = entries.get(name) ?? bad('This EPUB has a part missing.');
      const local = new DataView(await file.slice(entry.at, entry.at + 30).arrayBuffer());
      const start = entry.at + 30 + local.getUint16(26, true) + local.getUint16(28, true);
      const data = file.slice(start, start + entry.size);
      return entry.how === 0 ? data.text() : new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    },
  };
}
const join = (base, path) => { const out = base.split('/').slice(0, -1); for (const part of decodeURIComponent(path).split('/')) if (part === '..') out.pop(); else if (part && part !== '.') out.push(part); return out.join('/'); };
const parse = (text, type) => new DOMParser().parseFromString(text, type);
const BLOCK = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th,dt,dd,figcaption,div,section';

async function openEpub(file) {
  const zip = await openZip(file);
  if (!zip.has('META-INF/container.xml')) bad('I can read PDF, EPUB and text files. Save this one as a PDF first, and choose it again.');
  if (zip.has('META-INF/encryption.xml') && /content\.opf|x?html/i.test(await zip.text('META-INF/encryption.xml'))) bad('This EPUB is locked by the shop it came from, so no other app can read it.');
  const main = parse(await zip.text('META-INF/container.xml'), 'text/xml').getElementsByTagNameNS('*', 'rootfile')[0]?.getAttribute('full-path') ?? bad('This EPUB has a part missing.');
  const book = parse(await zip.text(main), 'text/xml');
  const items = new Map([...book.getElementsByTagNameNS('*', 'item')].map((i) => [i.getAttribute('id'), i]));
  const list = []; const places = new Map();
  for (const ref of book.getElementsByTagNameNS('*', 'itemref')) {
    const href = items.get(ref.getAttribute('idref'))?.getAttribute('href');
    const name = href && join(main, href);
    if (!name || !zip.has(name)) continue;
    const page = parse(await zip.text(name), 'text/html');
    page.querySelectorAll('script,style,nav,svg,rt').forEach((n) => n.remove());
    places.set(name, list.length);
    for (const node of page.body.querySelectorAll(BLOCK)) {
      for (let n = node; n && n !== page.body; n = n.parentElement) if (n.id && !places.has(`${name}#${n.id}`)) places.set(`${name}#${n.id}`, list.length);
      if (node.querySelector(BLOCK)) continue; // its own parts come next
      const text = node.textContent.replace(/\s+/g, ' ').trim();
      if (text) list.push({ text, big: /^H[1-3]$/.test(node.tagName) });
    }
  }
  if (!list.length) bad('I found no words in that EPUB. Its pages may be pictures.');
  const made = blocks(list);
  // The table of contents, in the newer or the older way.
  let outline = [];
  const nav = [...items.values()].find((i) => /\bnav\b/.test(i.getAttribute('properties') ?? '')) ?? [...items.values()].find((i) => i.getAttribute('media-type') === 'application/x-dtbncx+xml');
  const navName = nav && join(main, nav.getAttribute('href'));
  if (navName && zip.has(navName)) {
    const doc = parse(await zip.text(navName), /ncx/.test(nav.getAttribute('media-type')) ? 'text/xml' : 'text/html');
    const links = doc.querySelector('nav') ? [...doc.querySelector('nav').querySelectorAll('a[href]')].map((a) => { let depth = -1; for (let n = a; n; n = n.parentElement) if (n.tagName === 'OL') depth += 1; return [a.textContent, a.getAttribute('href'), depth]; })
      : [...doc.getElementsByTagNameNS('*', 'navPoint')].map((n) => { let depth = 0; for (let up = n.parentElement; up?.localName === 'navPoint'; up = up.parentElement) depth += 1; return [n.getElementsByTagNameNS('*', 'text')[0]?.textContent ?? '', n.getElementsByTagNameNS('*', 'content')[0]?.getAttribute('src') ?? '', depth]; });
    outline = links.map(([title, href, depth]) => { const [path, id] = href.split('#'); const name = path ? join(navName, path) : navName; const spot = places.get(`${name}#${id}`) ?? places.get(name); return { title: title.replace(/\s+/g, ' ').trim(), page: spot === undefined ? -1 : made.starts[Math.min(spot, list.length - 1)], depth: Math.max(0, depth) }; });
  }
  const title = book.getElementsByTagNameNS('*', 'title')[0]?.textContent.trim();
  return ready(title?.slice(0, 120) || nameOf(file), made, outline);
}
