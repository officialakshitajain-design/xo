// The Books screen: choose a file, watch it being read, open a page. Reading goes on while the person uses other screens.
import { openBook } from '../adapters/book-read.js';
import { createBookStore, PART } from '../adapters/book-store.js';
import { createPageReader } from '../adapters/read-words.js';
import { getSecondLook, secondLook } from '../adapters/second-look.js';
import { wordMeaning } from '../adapters/meaning.js';
import { createIndex, sentences } from '../core/book-search.js';
import { finishBook, pageIndex, pageName, readable } from '../core/book-text.js';
import { el } from './dom.js';

const number = (n) => n.toLocaleString('en-IN');
const letters = (lines) => lines.reduce((n, [t]) => n + t.length, 0);
const FEW = 25; // letters. A page with fewer is a picture, or empty.
const time = (ms) => { const min = Math.round(ms / 6e4); return min < 1 ? 'less than a minute' : min < 60 ? `about ${min} minute${min > 1 ? 's' : ''}` : `about ${Math.floor(min / 60)} h ${min % 60} min`; };

export function createBooks({ settings, command, tell, log, onError }) {
  const store = createBookStore();
  let job = null; // the book being read now: { meta, raw, stop, text, part }
  let kept = null; // the one book held in memory: { key, book, index }
  let redraw = () => {};

  const shelf = {
    list: async () => (await store.all()).map((b) => (job?.meta.id === b.id ? job.meta : b)), // the one being read is newer in memory
    current: () => settings.get('book', null),
    compare: secondLook,
    setCurrent: (open) => settings.set('book', open),
    async open(id) {
      const meta = job?.meta.id === id ? job.meta : await store.get(id);
      const key = `${id}:${meta.pagesRead}`;
      if (kept?.key === key) return kept;
      kept = null; // the last one leaves memory first
      const raw = job?.meta.id === id ? job.raw : await store.pages(id);
      const book = finishBook(raw, meta);
      book.count = book.pages.length;
      const index = createIndex(book.pages);
      // Which places say nearly the same as a question. It takes a moment, so it is made beside the rest.
      const meaning = job ? null : (async () => {
        const words = await wordMeaning();
        if (!words) return null;
        const rows = await words.table(index.text, index.page, () => new Promise((r) => { setTimeout(r, 0); }));
        return (question) => words.near(rows, question);
      })().catch(() => null);
      kept = { key, book, index, meaning };
      return kept;
    },
  };

  // ---------- reading ----------

  async function keepAwake(run) {
    let lock = null;
    const hold = async () => { if (!document.hidden) lock = await navigator.wakeLock?.request('screen').catch(() => null); };
    await hold();
    document.addEventListener('visibilitychange', hold);
    try { return await run(); } finally { document.removeEventListener('visibilitychange', hold); lock?.release?.().catch(() => {}); }
  }

  const progress = (done, all, since, from, what) => {
    const spent = performance.now() - since;
    job.part = done / all;
    job.text = `${what} ${number(done)} of ${number(all)}${done - from > 8 && spent > 3000 ? `, ${time((spent / (done - from)) * (all - done))} left` : ''}`;
    redraw();
  };

  async function read(file) {
    if (job) throw new Error('I am still reading the other book. Wait for it, or stop it first.');
    job = { meta: { id: `${file.name}|${file.size}`, title: file.name }, raw: [], stop: false, text: 'Opening the file…', part: 0 };
    redraw();
    let source; let failed = null;
    try {
      await navigator.storage?.persist?.().catch(() => {});
      source = await openBook(file);
      await keepAwake(() => readAll(source));
    } catch (error) { failed = error; } finally {
      await source?.close().catch(() => {});
      const { meta, stop } = job;
      job = null;
      redraw();
      if (failed) onError(failed.name === 'QuotaExceededError' ? new Error('This device has no room left for the book. Delete some files or an older book, and choose it again.') : failed);
      else if (!stop) await finished(meta);
    }
  }

  async function readAll(source) {
    const old = await store.get(job.meta.id);
    const { title, count, outline, labels, counted = false } = source;
    if (!count) throw new Error('I found no pages in that file.');
    const meta = old && old.count === count ? old : { id: job.meta.id, at: new Date().toISOString(), title, count, outline, labels, counted, pagesRead: 0, bytes: 0, scanAt: 0, done: false };
    job.meta = meta;
    await shelf.setCurrent({ id: meta.id, when: Date.now() });
    if (meta.done) return;
    job.raw = old === meta ? await store.pages(meta.id) : [];
    const { raw } = job;
    const save = async (first) => { meta.sizes ??= []; meta.sizes[first / PART] = await store.savePart(meta.id, first, raw.slice(first, first + PART)); meta.bytes = meta.sizes.reduce((a, b) => a + (b ?? 0), 0); await store.put(meta); };

    // 1. The words that are in the file.
    let since = performance.now(); let from = raw.length;
    for (let i = raw.length; i < count; i += 1) {
      if (job.stop) return;
      raw.push(await source.read(i));
      if (raw.length % PART === 0 || raw.length === count) { meta.pagesRead = raw.length; await save(i - (i % PART)); await source.rest(); }
      if (i % 10 === 0) progress(i, count, since, from, 'Reading page');
    }

    // 2. Pages that are only pictures. This is much slower, so it is done only when a good part of the book is like that.
    const pictures = raw.flatMap((lines, i) => (letters(lines) < FEW ? [i] : []));
    if (source.picture && (meta.scan || pictures.length >= Math.max(3, count * 0.2) || pictures.length === count)) {
      const todo = pictures.filter((i) => i >= meta.scanAt);
      meta.scan ??= pictures.length;
      meta.pagesRead = count - todo.length;
      await store.put(meta);
      job.text = 'These pages are pictures, so I read them one by one. Getting ready…'; job.part = 0; redraw();
      const eyes = await createPageReader();
      try {
        since = performance.now(); from = meta.scan - todo.length;
        for (let n = 0; n < todo.length; n += eyes.many) {
          if (job.stop) return;
          const now = todo.slice(n, n + eyes.many);
          // The picture is copied, because the next page is drawn while this one is read.
          const views = [];
          for (const i of now) views.push(await createImageBitmap(await source.picture(i)).then(toCanvas));
          const lines = await Promise.all(views.map((view, k) => eyes.read(view, k)));
          now.forEach((i, k) => { raw[i] = lines[k]; });
          views.forEach((v) => { v.width = 1; });
          meta.pagesRead = count - todo.length + n + now.length;
          meta.scanAt = now.at(-1) + 1;
          const part = (i) => i - (i % PART);
          if (part(now[0]) !== part(todo[n + now.length] ?? -PART)) for (const p of new Set(now.map(part))) await save(p);
          if (n % 20 < eyes.many) await source.rest();
          progress(from + n + now.length, meta.scan, since, from, 'Reading scanned page');
        }
      } finally { await eyes.close(); }
    }
    if (!raw.some((lines) => letters(lines) >= FEW)) { await store.remove(meta.id); throw new Error('I found no words I can read in that file.'); }
    const book = finishBook(raw, meta);
    const sample = book.pages.filter((p) => p.length > 200).filter((_, i, all) => i % Math.ceil(all.length / 30) === 0);
    meta.garbled = sample.length > 0 && sample.filter((p) => readable(p) < 0.6).length > sample.length * 0.5;
    meta.chapters = book.chapters.length;
    meta.pagesRead = count; meta.done = true;
    await store.put(meta);
  }
  function toCanvas(bitmap) { const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height; c.getContext('2d').drawImage(bitmap, 0, 0); bitmap.close(); return c; }

  async function finished(meta) {
    await shelf.setCurrent({ id: meta.id, when: Date.now() });
    await log({ decision: 'commanded', kind: 'read_book', title: `Read ${meta.title}`, worked: true });
    const notes = [meta.counted && 'This kind of file has no fixed pages, so I count about 300 words as one page.', meta.scan && 'The pages were scanned, so some letters may be read wrongly. I can read English letters only.',
      meta.garbled && 'Many words in this file do not come out as real words. It may use an old font or a poor scan, so my answers from it will be weak.'].filter(Boolean);
    shelf.open(meta.id).catch(() => {}); // so that the first answer is quick
    getSecondLook().catch(() => {});
    await tell({ type: 'book', by: 'book', book: meta.id, text: `I have read all ${number(meta.count)} pages of ${meta.title}${meta.chapters ? ` and found ${number(meta.chapters)} chapters` : ''}. Ask me anything in it, and I show you the page.${notes.length ? `\n\n${notes.join(' ')}` : ''}`,
      tries: [{ label: 'Summarise the book', say: 'Summarise the book' }, ...(meta.chapters ? [{ label: 'Show the chapters', say: 'Show the chapters of the book' }] : []), { label: 'Quiz me', say: 'Quiz me on the book' }] });
  }

  // ---------- screens ----------

  function chooser() {
    const input = el('input', { type: 'file', accept: '.pdf,.epub,.txt,application/pdf,application/epub+zip,text/plain', onchange: () => { const [file] = input.files; if (file) read(file).catch(onError); input.value = ''; } });
    return el('label', { class: 'file first' }, el('span', {}, 'Choose a book: PDF, EPUB or text'), input);
  }

  async function list() {
    const area = el('div', { class: 'books' });
    const page = el('div', { class: 'page' }, el('h1', {}, 'Books'), el('p', {}, 'Give me a book, even one of 1,000 pages. I read it on this device, and then I answer with the page, sum up chapters and ask you questions.'), area);
    let timer = 0;
    const draw = async () => {
      const books = (await store.all()).reverse();
      const reading = job && el('section', { class: 'reading', 'aria-label': 'Reading' }, el('strong', {}, job.meta.title), el('progress', { max: 1, value: job.part }), el('p', { class: 'note', role: 'status' }, job.text),
        el('p', { class: 'note' }, 'Keep XO open and the screen on. You can use other parts of XO meanwhile.'), el('button', { type: 'button', onclick: () => { job.stop = true; job.text = 'Stopping…'; redraw(); } }, 'Stop'));
      const use = (meta, say) => async () => { try { await shelf.setCurrent({ id: meta.id, when: Date.now() }); await command(say); } catch (error) { onError(error); } };
      const row = (meta) => {
        const mine = job?.meta.id === meta.id;
        const chapters = el('div');
        const sure = el('button', { type: 'button', class: 'quiet', disabled: mine, onclick: async () => {
          if (!sure.dataset.sure) { sure.dataset.sure = '1'; sure.textContent = 'Tap again to delete'; return; }
          await store.remove(meta.id);
          if ((await shelf.current())?.id === meta.id) await shelf.setCurrent(null);
          kept = null;
          await draw();
        } }, 'Delete');
        return el('li', {}, el('strong', {}, meta.title),
          el('small', {}, `${number(meta.count)} pages${meta.chapters ? `, ${number(meta.chapters)} chapters` : ''}, ${Math.max(0.1, meta.bytes / 1e6).toFixed(1)} MB on this device${meta.done || mine ? '' : `. Read up to now: ${number(meta.pagesRead)}. Choose the same file again to go on.`}`),
          meta.pagesRead > 0 && el('div', { class: 'wrap' }, el('button', { type: 'button', class: 'primary', onclick: use(meta, '') }, 'Ask it'), el('button', { type: 'button', onclick: use(meta, 'Summarise the book') }, 'Summarise'), el('button', { type: 'button', onclick: use(meta, 'Quiz me on the book') }, 'Quiz me'),
            meta.chapters > 0 && el('button', { type: 'button', onclick: async () => {
              if (chapters.childElementCount) { chapters.replaceChildren(); return; }
              const { book } = await shelf.open(meta.id);
              chapters.replaceChildren(el('ul', { class: 'list chapters' }, book.chapters.map((c) => el('li', {}, el('button', { type: 'button', class: 'link', onclick: use(meta, `Summarise the chapter called "${c.title}"`) }, c.title), el('small', {}, `page ${pageName(book, c.from)}`)))));
            } }, 'Chapters'), el('button', { type: 'button', onclick: () => open({ book: meta.id, page: 0 }) }, 'Read'), sure), chapters);
      };
      area.replaceChildren(reading || chooser(), books.length ? el('ul', { class: 'list shelf' }, books.map(row)) : el('p', { class: 'empty' }, 'No books yet.'),
        el('p', { class: 'note' }, 'Books stay on this device and are not part of a backup, but answers from them are in your chat, which is. I keep the words, not the file, so keep your copy.'));
    };
    redraw = () => {
      if (!page.isConnected) return;
      const status = area.querySelector('.reading .note');
      // Only the numbers change while it reads, so an open list of chapters stays open.
      if (job && status) { status.textContent = job.text; area.querySelector('.reading progress').value = job.part; return; }
      clearTimeout(timer); timer = setTimeout(() => draw().catch(onError), 0);
    };
    await draw();
    return page;
  }

  let openPage = null; // set by main.js, which can change the screen
  const open = (options) => openPage(options);

  async function reader({ book: id, page: at, mark = '' }) {
    const meta = await store.get(id);
    if (!meta) return list();
    const { book } = await shelf.open(id);
    let i = Math.min(Math.max(0, at), book.pages.length - 1);
    const title = el('h1', {});
    const text = el('div', { class: 'book-page' });
    const go = el('input', { type: 'number', inputMode: 'numeric', min: 1, 'aria-label': 'Go to page', placeholder: 'Page' });
    const back = el('button', { type: 'button', onclick: () => turn(i - 1) }, 'Page before');
    const on = el('button', { type: 'button', onclick: () => turn(i + 1) }, 'Next page');
    const marked = mark ? sentences(mark) : [];
    const paragraph = (p) => {
      const parts = [p];
      for (const m of marked) for (let k = 0; k < parts.length; k += 1) {
        const from = typeof parts[k] === 'string' ? parts[k].toLowerCase().indexOf(m.toLowerCase()) : -1;
        if (from >= 0) { const s = parts[k]; parts.splice(k, 1, s.slice(0, from), el('mark', {}, s.slice(from, from + m.length)), s.slice(from + m.length)); }
      }
      return el('p', {}, parts);
    };
    const turn = (to) => {
      i = Math.min(Math.max(0, to), book.pages.length - 1);
      const name = pageName(book, i);
      title.textContent = `Page ${name}`;
      back.disabled = i === 0; on.disabled = i === book.pages.length - 1;
      const c = book.chapters.findLast((x) => x.from <= i);
      text.replaceChildren(el('p', { class: 'note' }, `${meta.title}${c ? ` · ${c.title}` : ''}${book.printed !== null && String(i + 1) !== name ? ` · page ${i + 1} in the file` : ''}`), ...(book.pages[i] ? book.pages[i].split('\n').map(paragraph) : [el('p', { class: 'empty' }, 'There are no words on this page.')]));
      (text.querySelector('mark') ?? title).scrollIntoView?.({ block: 'center' });
    };
    turn(i);
    const page = el('div', { class: 'page' }, el('button', { type: 'button', class: 'quiet', onclick: () => open({}) }, 'All books'), title, text,
      el('form', { class: 'inline', onsubmit: (e) => { e.preventDefault(); const to = pageIndex(book, Number(go.value)); if (to !== null) turn(to); go.value = ''; } }, back, go, on));
    queueMicrotask(() => requestAnimationFrame(() => text.querySelector('mark')?.scrollIntoView({ block: 'center' })));
    return page;
  }

  return { shelf, busy: () => Boolean(job), setOpener: (run) => { openPage = run; }, screen: async (options = {}) => (options?.book ? reader(options) : list()) };
}
