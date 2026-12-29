// Reading, searching and summing up a book of 1,100 pages, without a screen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { createAgent } from '../app/core/agent.js';
import { createGate } from '../app/core/gate.js';
import { createIndex, search } from '../app/core/book-search.js';
import { bookQuestions, keyPoints } from '../app/core/book-study.js';
import { finishBook, pageIndex, pageName } from '../app/core/book-text.js';
import { readBook } from '../app/core/book-words.js';
import { createLibrarian } from '../app/core/book.js';
import { createMeaning, unpackMeaning } from '../app/core/meaning.js';
import { createTeacher } from '../app/core/teach.js';
import { pageWords, PER, town, year } from './make-book.js';

const COUNT = 1100;
// Lines are [words, letter size, starts a new block]. Every page has a running title and its number.
const raw = (from = 1) => Array.from({ length: COUNT }, (_, i) => [['The Long Atlas of Towns', 9, 1], ...(i % PER === 0 ? [[`Chapter ${i / PER + 1}`, 20, 1]] : []), [pageWords(i).slice(0, 3).join(' '), 11, 1], [pageWords(i).slice(3).join(' '), 11, 1], [String(i + from), 9, 1]]);
const book = finishBook(raw(), {});
const index = createIndex(book.pages);

test('running titles and page numbers go, and chapters are found from headings', () => {
  assert.equal(book.pages.length, COUNT);
  assert.equal(book.chapters.length, COUNT / PER);
  assert.deepEqual([book.chapters[2].n, book.chapters[2].from, book.chapters[2].to], [3, 50, 74]);
  assert.ok(!book.pages.some((p) => p.includes('The Long Atlas of Towns')));
  assert.ok(!/\b500\b/.test(book.pages[499]));
  // Every word of the page itself is still there, also where the author says the same thing again.
  for (const i of [0, 499, 912]) assert.ok(book.pages[i].replace(/\s+/g, ' ').endsWith(pageWords(i).join(' ')), book.pages[i]);
});

test('the number printed on the page is the one people use', () => {
  const later = finishBook(raw(-11), {}); // 12 pages come before page 1
  assert.equal(pageName(later, 111), '100');
  assert.equal(pageIndex(later, 100), 111);
});

test('a fact on any page is found, with that page first', () => {
  let right = 0; const missed = [];
  for (let i = 3; i < COUNT; i += 11) { const r = search(index, `When was ${town(i)} founded?`); if (r.passages[0]?.page === i && r.passages[0].text.includes(String(year(i)))) right += 1; else missed.push(town(i)); }
  assert.ok(right >= 98, `${right} of 100, missed ${missed}`);
});

test('what the book does not have is said, not made up', () => {
  const r = search(index, 'What is a helicopter?');
  assert.ok(!r.found || r.missing.includes('helicopter'));
  assert.ok(!r.passages.length || r.missing.length);
});

test('a summary and a quiz use only sentences of that part of the book', () => {
  const part = book.pages.slice(50, 75).join(' ').replace(/\s+/g, ' ');
  const points = keyPoints(index, [50, 74], 6);
  assert.ok(points.length >= 3);
  for (const p of points) { assert.ok(p.page >= 50 && p.page <= 74); assert.ok(part.includes(p.text), p.text); }
  const qs = bookQuestions(index, [50, 74], (i) => pageName(book, i), { count: 5, random: () => 0.4 });
  assert.ok(qs.length >= 3);
  for (const q of qs) { assert.match(q.why, /page (?:5[1-9]|6\d|7[0-5])\b/i); assert.equal(new Set(q.options ?? [1]).size, (q.options ?? [1]).length); }
});

test('sentences about books are understood, in English, Hinglish and Hindi, and others are left alone', () => {
  const is = (text, want) => { const got = readBook(text); for (const [k, v] of Object.entries(want)) assert.deepEqual(got?.[k], v, `${text}: ${k}`); };
  is('Read this book', { do: 'open' });
  is('can you study a 1000 page book', { do: 'open' });
  is('Summarise chapter 3 of the book', { do: 'summary', chapter: 3 });
  is('chapter 5 ka summary do', { do: 'summary', chapter: 5 });
  is('summarise pages 10 to 30', { do: 'summary', pages: [10, 30] });
  is('Quiz me on the book', { do: 'quiz' });
  is('book ke chapters dikhao', { do: 'chapters' });
  is('किताब का सारांश दो', { do: 'summary' });
  is('open page 412', { do: 'page', page: 412 });
  for (const other of ['book a cab to the airport', 'remind me to return the library book tomorrow', 'open youtube', 'add task read 20 pages', 'whatsapp Riya bring my book']) assert.ok(!readBook(other)?.clear, other);
});

function setup(meta = {}, more = {}) {
  let current = null; let saved = null; let clock = 1e12;
  const one = { id: 'a', title: 'The Long Atlas of Towns', count: COUNT, pagesRead: COUNT, done: true, ...meta };
  const teacher = createTeacher({ load: async () => saved, save: async (s) => { saved = s; }, now: () => clock, random: () => 0.3 });
  const shelf = { list: async () => [one], current: async () => current, setCurrent: async (x) => { current = x; }, open: async () => ({ book, index }), ...more };
  return { books: createLibrarian({ shelf, teacher, now: () => clock }), teacher, later: (h) => { clock += h * 36e5; } };
}

test('in the chat: ask, sum up, quiz, next chapter, and plain questions while the book is open', async () => {
  const { books, teacher, later } = setup();
  assert.equal(await books.maybe(`When was ${town(777)} founded?`), null, 'no book is open yet');
  const out = await books.command('summarise chapter 4 of the book');
  assert.match(out.text, /Chapter 4 \(pages 76 to 100\)/);
  assert.match((await books.command('next chapter')).text, /Chapter 5 /);
  const plain = await books.maybe(`When was ${town(777)} founded?`);
  assert.ok(plain.text.includes(`Page 778:`) && plain.text.includes(String(year(777))));
  assert.equal(plain.pages[0].index, 777);
  assert.equal(await books.maybe('who won the cricket world cup in 1983'), null);
  const quiz = await books.command('quiz me on chapter 4 of the book');
  assert.match(quiz.text, /Question 1 of/);
  assert.ok(quiz.fromBook);
  assert.ok((await teacher.follow("I don't know")).fromBook);
  assert.match((await books.command('summarise chapter 99 of the book')).text, /no chapter 99.*1 to 44/s);
  later(4);
  assert.equal(await books.maybe(`When was ${town(777)} founded?`), null, 'after some hours a plain question is a plain question again');
});

test('the small model may only change the order: every word shown is still the book\'s own', async () => {
  const seen = [];
  const { books } = setup({}, { compare: async (question, passages) => { seen.push(...passages); return passages.map((p) => (p.includes(town(500)) ? 0.9 : 0.1)); } });
  const out = await books.command(`in the book, which town came after ${town(499)}?`);
  assert.ok(seen.length > 1 && seen.length <= 16, String(seen.length));
  const all = book.pages.join(' ').replace(/\s+/g, ' ');
  for (const p of seen) assert.ok(all.includes(p), p);
  const broken = setup({}, { compare: async () => { throw new Error('gone'); } });
  assert.match((await broken.books.command(`in the book, when was ${town(499)} founded?`)).text, new RegExp(String(year(499))));
  assert.ok(out.text.includes('Page '));
});

test('words that mean the same are close', async () => {
  const file = fs.readFileSync(new URL('../app/vendor/meaning.bin', import.meta.url));
  const words = createMeaning(unpackMeaning(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)));
  const texts = ['Mitochondria produce the ATP that powers every cell.', 'The king signed the treaty in the spring.', 'Merchants sold cotton in the harbour.'];
  const near = words.near(await words.table(texts, [0, 1, 2]), 'which part of the cell makes energy');
  assert.ok(near[0] > near[1] + 0.2 && near[0] > near[2] + 0.2, [...near].join());
});

test('a book that is still being read says so', async () => {
  const { books } = setup({ pagesRead: 300, done: false });
  assert.match((await books.command('summarise chapter 4 of the book')).text, /300 of 1,100 pages so far/);
});

test('"read this book" opens the books, while a voiceover stays a voiceover', () => {
  assert.equal(readBook('read this book')?.do, 'open');
  for (const t of ['read this book aloud', 'voiceover for my book trailer']) assert.ok(!readBook(t)?.clear, t);
});

test('a question XO cannot answer points to the open book, and only then', async () => {
  const { books, later } = setup();
  const agent = createAgent({ gate: createGate({ run() {} }), getBrain: async () => null, books });
  assert.equal((await agent.handle('who is the fastest swimmer in Ohio')).tries, undefined, 'no book is open');
  await books.command('summarise chapter 4 of the book');
  const r = await agent.handle('who is the fastest swimmer in Ohio');
  assert.match(r.text, /The Long Atlas of Towns/);
  assert.equal(readBook(r.tries[0].say)?.do, 'ask');
  assert.equal(r.offerSearch, 'who is the fastest swimmer in Ohio');
  later(4);
  assert.equal((await agent.handle('who is the fastest swimmer in Ohio')).tries, undefined, 'it was open too long ago');
});
