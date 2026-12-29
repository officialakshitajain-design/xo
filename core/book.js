// XO as a reader of the person's own books: answers with the page, chapters in short, lessons and quizzes.
// Everything it says is quoted from the book. It has no brain and no internet, and says so when the book does not have it.
// The design and its limits are in docs/books.md.

import { places, search } from './book-search.js';
import { bookQuestions, keyPoints, lessonPoints, mainWords } from './book-study.js';
import { pageIndex, pageName } from './book-text.js';
import { readBook } from './book-words.js';

const OPEN_FOR = 3 * 36e5; // a question without "in the book" means the book for this long after the last one
const button = (label, say = label) => ({ label, say });
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
const HINDI = /[\u0900-\u097f]/;

export function createLibrarian({ shelf, teacher, now = () => Date.now(), random = Math.random }) {
  const answer = (text, more = {}) => ({ type: 'book', by: 'book', text, ...more });
  const noBook = () => answer('I have no book yet. Choose one, a PDF, EPUB or text file, and I will read all of it on this device.', { openBooks: true });

  // The book being read, or the last one used.
  async function pick() {
    const books = await shelf.list();
    const open = await shelf.current();
    const meta = books.find((b) => b.id === open?.id) ?? books.filter((b) => b.pagesRead).at(-1);
    return meta ? { meta, open: open?.id === meta.id ? open : null } : null;
  }
  const keep = (meta, more = {}) => shelf.setCurrent({ id: meta.id, when: now(), ...more });
  const soFar = (meta) => (meta.done ? '' : `\n\nI have read ${meta.pagesRead.toLocaleString('en-IN')} of ${meta.count.toLocaleString('en-IN')} pages so far.`);
  const link = (meta, book, pages) => ({ book: meta.id, pages: [...new Set(pages)].slice(0, 4).map((i) => ({ index: i, name: pageName(book, i) })) });

  const nameOf = (c) => (c.n !== null && c.n !== undefined && !/^(?:chapter|unit|lesson|अध्याय|पाठ|\d)|, /iu.test(c.title) ? `${c.n}. ${c.title}` : c.title);
  const say = (c, all) => (c.n !== null && c.n !== undefined && all.filter((x) => x.n === c.n).length === 1 ? `chapter ${c.n} of the book` : `the chapter called "${c.title}"`);

  // Which pages are meant. Gives { range, title, c }, { problem } or null for the whole book.
  function place(want, book, open) {
    const last = book.pages.length - 1;
    const all = book.chapters;
    if (want.pages) {
      const from = pageIndex(book, want.pages[0]); const to = pageIndex(book, want.pages[1]) ?? last;
      if (from === null || from > last) return { problem: answer(`This book's last page is ${pageName(book, last)}.`) };
      const end = Math.min(to, last);
      return { range: [from, end], title: from === end ? `Page ${pageName(book, from)}` : `Pages ${pageName(book, from)} to ${pageName(book, end)}` };
    }
    if (want.this) { const c = all.find((x) => x.from === open?.chapter); if (!c) return null; want = { ...want, chapterNamed: true, topic: c.title }; }
    const at = (c) => ({ range: [c.from, c.to], title: nameOf(c), c });
    if (want.chapterNamed) {
      const exact = all.find((x) => x.title === want.topic);
      if (exact) return at(exact);
      const words = want.topic.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
      const c = all.map((x) => ({ x, n: words.filter((w) => x.title.toLowerCase().includes(w)).length })).sort((a, b) => b.n - a.n)[0];
      return c?.n ? at(c.x) : { problem: null };
    }
    if (want.chapter === undefined) return null;
    if (!all.length) return { problem: answer(`I could not see where the chapters of this book start, so ask for pages instead, such as "summarise pages 10 to 30".`) };
    if (typeof want.chapter === 'string') {
      const here = all.findIndex((c) => c.from === open?.chapter);
      const i = want.chapter === 'last' ? all.length - 1 : here < 0 ? 0 : here + (want.chapter === 'next' ? 1 : -1);
      return all[i] ? at(all[i]) : { problem: answer(want.chapter === 'next' ? 'That was the last chapter.' : 'That was the first chapter.') };
    }
    const numbered = all.filter((c) => c.n !== null && c.n !== undefined);
    let same = numbered.filter((c) => c.n === want.chapter);
    const parts = [...new Set(numbered.map((c) => c.part).filter(Boolean))];
    if (want.part && parts[want.part - 1]) same = same.filter((c) => c.part === parts[want.part - 1]);
    else if (!same.length && !numbered.length && all[want.chapter - 1]) same = [all[want.chapter - 1]];
    if (same.length === 1) return at(same[0]);
    if (same.length) return { problem: answer(`This book has ${same.length} chapters with the number ${want.chapter}. Which one?`, { tries: same.slice(0, 8).map((c) => button(c.part ?? c.title, `${{ quiz: 'Quiz me on', teach: 'Teach me' }[want.do] ?? 'Summarise'} the chapter called "${c.title}"`)) }) };
    return { problem: answer(`I found no chapter ${want.chapter}. ${numbered.length ? `They go from ${Math.min(...numbered.map((c) => c.n))} to ${Math.max(...numbered.map((c) => c.n))}.` : `The book has ${all.length} parts with names instead of numbers.`}`, { tries: [button('Show the chapters', 'Show the chapters of the book')] }) };
  }

  const nextTo = (book, spot) => {
    const more = spot?.c && book.chapters[book.chapters.indexOf(spot.c) + 1];
    return { it: spot?.c ? say(spot.c, book.chapters) : spot ? `${spot.title.toLowerCase()} of the book` : 'the book', more };
  };

  function summary(meta, book, index, spot) {
    const last = book.pages.length - 1;
    const range = spot?.range ?? [0, last];
    const size = range[1] - range[0] + 1;
    const points = keyPoints(index, range, spot ? Math.min(8, Math.max(3, Math.round(size / 3) + 2)) : 10);
    const { it, more } = nextTo(book, spot);
    if (!points.length) return answer(`${spot?.title ?? meta.title} has too little plain text to pick from.`, link(meta, book, [range[0]]));
    const words = mainWords(index, range);
    const head = spot ? `${spot.title}${spot.c ? ` (pages ${pageName(book, range[0])} to ${pageName(book, range[1])})` : ''}` : `${meta.title}: ${book.pages.length.toLocaleString('en-IN')} pages${book.chapters.length ? `, ${book.chapters.length.toLocaleString('en-IN')} chapters` : ''}`;
    return answer(`${head}\n${words.length > 2 ? `Mostly about: ${list(words)}.\n` : ''}\nThe key sentences, in the book's own words:\n\n${points.map((p) => `• ${p.text} (page ${pageName(book, p.page)})`).join('\n')}${soFar(meta)}`, {
      book: meta.id, tries: [button('Quiz me on this', `Quiz me on ${it}`), ...(spot ? [button('Teach me step by step', `Teach me ${it}`)] : []), ...(more ? [button('Next chapter')] : []), ...(!spot && book.chapters.length ? [button('Show the chapters', 'Show the chapters of the book')] : [])],
    });
  }

  // A small model on the device, when it is there, puts the best few places in order. It cannot add or change a word.
  const ORDER = 0.05; // the first order still counts a little
  const CLEAR = 0.5; // this close is an answer
  async function lookAgain(r, index, question, within, meaning) {
    if (!shelf.compare || r.first !== undefined || HINDI.test(question)) return r;
    const some = places(index, question, { within, meaning });
    const close = some.length > 1 ? await shelf.compare(question, some.map((p) => p.text)).catch(() => null) : null;
    if (!close) return r;
    const all = some.map((p, i) => ({ ...p, value: close[i] + ORDER * (1 - i / some.length) })).sort((a, b) => b.value - a.value);
    const passages = all.filter((p, i) => all.findIndex((x) => x.page === p.page) === i && p.value > all[0].value * 0.7).slice(0, 4);
    return { ...r, passages, found: r.found || passages[0].value > CLEAR };
  }

  async function ask(meta, book, index, want, spot) {
    const within = spot?.range ?? null;
    const meaning = await (await shelf.open(meta.id)).meaning;
    const r = await lookAgain(search(index, want.question, { within, meaning }), index, want.question, within, meaning);
    const first = r.passages[0];
    const heard = r.changed.length ? `I took ${list(r.changed.map(([from, to]) => `"${from}" as "${to}"`))}.\n\n` : '';
    const where = spot ? spot.title : meta.title;
    if (!first) {
      const script = HINDI.test(want.question) !== HINDI.test(book.pages.slice(0, 40).join(' '));
      return { sure: 0, out: answer(`${r.missing.length ? `${where} never uses ${list(r.missing.slice(0, 3).map((w) => `"${w}"`))}.` : `I found nothing on that in ${where}.`}${script ? ' I look for your words as they are, so ask with words from the book\'s own language.' : ' Try the word the book would use.'}${soFar(meta)}`, { book: meta.id, offerSearch: want.question }) };
    }
    const more = r.passages.slice(1);
    const lines = [];
    if (!r.found) lines.push(`I could not find a clear answer in ${where}. This is the closest I found.`);
    else if (r.missing.length) lines.push(`The book never uses ${list(r.missing.map((w) => `"${w}"`))}, so this may not be the answer.`);
    if (r.first !== undefined && r.first >= 0 && r.pages > 5) lines.push(`The name first comes up on page ${pageName(book, r.first)} and is on ${r.pages.toLocaleString('en-IN')} pages.`);
    lines.push(`Page ${pageName(book, first.page)}:\n${first.text}`);
    if (more[0] && more[0].value > first.value * 0.6) lines.push(`Page ${pageName(book, more[0].page)}:\n${more[0].text}`);
    const others = more.slice(1).map((p) => pageName(book, p.page));
    if (others.length) lines.push(`Also see page${others.length > 1 ? 's' : ''} ${list(others)}.`);
    return { sure: r.found && !r.missing.length ? r.sure : 0, out: answer(heard + lines.join('\n\n') + soFar(meta), { ...link(meta, book, r.passages.map((p) => p.page)), mark: first.text, source: meta.title }) };
  }

  async function run(want, said) {
    if (want.do === 'list') return (await shelf.list()).length ? answer('Here are your books.', { openBooks: true }) : noBook();
    if (want.do === 'open') {
      const has = (await shelf.list()).length;
      return answer(has ? 'Choose the next book, or open one you have.' : 'Yes. Choose the file, a PDF, EPUB or text file. I read all of it on this device, even 1,000 pages, and then you can ask me anything in it.', { openBooks: true });
    }
    const found = await pick();
    if (!found) return want.clear ? noBook() : null;
    const { meta, open } = found;
    if (want.do === 'close') { await shelf.setCurrent(null); return answer(`I closed ${meta.title}. Say "in the book" with a question to use it again.`); }
    if (!meta.pagesRead) return answer(`I have not read any page of ${meta.title} yet.`, { openBooks: true });
    const { book, index } = await shelf.open(meta.id);
    const spot = place(want, book, open);
    if (spot && 'problem' in spot) {
      await keep(meta, open);
      if (spot.problem) return spot.problem;
      return (await ask(meta, book, index, { question: want.topic }, null)).out;
    }
    if (spot && want.chapterNamed) want = { ...want, topic: undefined };
    await keep(meta, { chapter: spot?.c?.from ?? open?.chapter });

    if (want.do === 'chapters') {
      const all = book.chapters;
      if (!all.length) return answer('I could not see where the chapters of this book start. You can ask for pages, such as "summarise pages 10 to 30".', { book: meta.id });
      const shown = all.slice(0, 40);
      return answer(`${meta.title} has ${all.length.toLocaleString('en-IN')} chapters.\n\n${shown.map((c) => `• ${nameOf(c)}, page ${pageName(book, c.from)}`).join('\n')}${all.length > shown.length ? `\n\nThe other ${all.length - shown.length} are on the Books screen.` : ''}`, { book: meta.id, tries: [button('Summarise the book'), ...([button('Start with the first', `Summarise ${say(shown[0], all)}`)])] });
    }
    if (want.do === 'page') {
      const i = pageIndex(book, want.page);
      if (i === null || i >= book.pages.length) return answer(`This book's last page is ${pageName(book, book.pages.length - 1)}.`, { book: meta.id });
      return answer(`Opening page ${want.page}.`, { ...link(meta, book, [i]), show: i });
    }
    if (want.do === 'find') {
      const word = want.topic.toLowerCase();
      const pages = book.pages.flatMap((p, i) => (p.toLowerCase().includes(word) ? [i] : []));
      if (!pages.length) return (await ask(meta, book, index, { question: want.topic }, null)).out;
      const names = pages.slice(0, 30).map((i) => pageName(book, i));
      return answer(`"${want.topic}" is on ${pages.length.toLocaleString('en-IN')} page${pages.length > 1 ? 's' : ''}: ${list(names)}${pages.length > 30 ? ', and more' : ''}.${soFar(meta)}`, { ...link(meta, book, pages), mark: want.topic });
    }
    if (want.topic) return (await ask(meta, book, index, { question: want.topic }, spot)).out; // the parts about one subject
    if (want.do === 'summary') return summary(meta, book, index, spot);
    if (want.do === 'quiz' || want.do === 'teach') {
      const range = spot?.range ?? [0, book.pages.length - 1];
      const name = (i) => pageName(book, i);
      const title = spot?.title ?? meta.title;
      const qs = bookQuestions(index, range, name, { count: Math.min(want.count || (want.do === 'quiz' ? 5 : 4), 20), random });
      const points = lessonPoints(index, range, name, Math.min(8, Math.max(3, range[1] - range[0] + 1)));
      if (!points.length || (want.do === 'quiz' && !qs.length)) return answer(`${title} has too little plain text to make fair questions from.`, { book: meta.id });
      return teacher.open({ title, points, qs, source: title === meta.title ? title : `${meta.title}: ${title}` }, want.do === 'quiz');
    }
    const q = HINDI.test(want.question) && said && !HINDI.test(book.pages.slice(0, 40).join(' ')) ? said(want.question) : want.question;
    return (await ask(meta, book, index, { question: q }, spot)).out;
  }

  return {
    // A message that is clearly about a book. Null for anything else. `said` writes Hindi letters in English ones.
    async command(text, said = null) {
      const want = readBook(text);
      if (!want) return null;
      if (!want.clear) { const open = await shelf.current(); if (!open || now() - open.when > OPEN_FOR) return null; }
      return run(want, said);
    },
    // A plain question while a book is open. It answers only when the book really covers it.
    async maybe(text) {
      const open = await shelf.current();
      if (!open || now() - open.when > OPEN_FOR) return null;
      const found = await pick();
      if (!found?.meta.pagesRead || !found.open) return null;
      const { book, index } = await shelf.open(found.meta.id);
      const { sure, out } = await ask(found.meta, book, index, { question: text }, null);
      if (sure < 0.75) return null;
      await keep(found.meta, open);
      return { ...out, offerSearch: text };
    },
    // The name of the book that is open now, or null.
    async openTitle() {
      const open = await shelf.current();
      if (!open || now() - open.when > OPEN_FOR) return null;
      const found = await pick();
      return found?.open && found.meta.pagesRead ? found.meta.title : null;
    },
    isCommand: (text) => Boolean(readBook(text)?.clear),
  };
}
