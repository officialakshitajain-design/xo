// A book of 1,000 pages in the real app, on a phone, a tablet and a laptop. Also other kinds of files, and files that cannot be read.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { epub, pageWords, scannedPdf, textPdf, town, year } from './make-book.js';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
const SIZES = { phone: { width: 393, height: 852 }, tablet: { width: 820, height: 1180 }, laptop: { width: 1440, height: 900 } };
let browser;
let server;
before(async () => {
  server = await serve();
  browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.close(); });

const pdfFile = (buffer, name = 'atlas.pdf') => ({ name, mimeType: 'application/pdf', buffer });

async function open(viewport, options = {}) {
  const context = await browser.newContext({ viewport, hasTouch: viewport.width < 1000, ...options });
  await quiet(context);
  await context.route(/huggingface\.co/, (route) => route.abort()); // answers must also work without the small model
  const page = await context.newPage();
  const errors = []; const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !/^(?:blob|data):/.test(r.url())) outside.push(r); });
  const load = async () => { await page.goto(`${server.url}/xo/`); await page.waitForSelector('html[data-ready=yes]'); };
  await load();
  const last = page.locator('.message.assistant').last();
  const sees = (re, timeout = 10000) => page.waitForFunction(([s, f]) => new RegExp(s, f).test([...document.querySelectorAll('.message.assistant')].at(-1)?.textContent ?? ''), [re.source, re.flags], { timeout }).catch(async () => assert.match(await last.textContent(), re));
  const say = async (text, re) => { await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click(); if (re) await sees(re); };
  const toBooks = async () => { await say('read this book'); await page.waitForSelector('.books input[type=file]'); };
  const choose = async (file) => page.locator('.books input[type=file]').setInputFiles(file);
  const toChat = () => page.getByRole('button', { name: 'Chat', exact: true }).click();
  const fits = async () => { const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, `the page is ${wide}px too wide`); };
  const shot = async (name) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOTS, `book-${name}.png`) }); } };
  return { context, page, errors, outside, load, last, sees, say, toBooks, choose, toChat, fits, shot };
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`${size}: 1,000 pages are read, asked, summed up, quizzed, opened, kept after closing, and deleted`, { timeout: 120000 }, async () => {
    const x = await open(viewport); const { page } = x;
    await x.toBooks();
    await x.fits();
    await x.choose(pdfFile(textPdf(1000, { outline: size === 'tablet' })));
    await page.waitForSelector('.reading');
    await x.shot(`${size}-reading`);
    await page.waitForSelector('.reading', { state: 'detached', timeout: 90000 });
    await x.shot(`${size}-shelf`);
    await x.fits();
    await x.toChat();
    await x.sees(/I have read all 1,000 pages of The Long Atlas of Towns and found 40 chapters/);

    await x.say(`When was ${town(912)} founded?`, new RegExp(`Page 913:.*${year(912)}`, 's'));
    await x.shot(`${size}-answer`);
    await page.locator('.offer').last().getByRole('button', { name: 'See page 913' }).click();
    await page.waitForFunction(() => /Page 913/.test(document.querySelector('h1')?.textContent ?? ''));
    assert.match(await page.locator('.book-page mark').first().textContent(), new RegExp(town(912)));
    assert.equal((await page.locator('.book-page > p:not(.note)').allTextContents()).join(' '), pageWords(912).join(' '), 'no word of the page is lost');
    await x.shot(`${size}-page`);
    await x.fits();
    await page.getByRole('button', { name: 'Next page' }).click();
    assert.match(await page.locator('.book-page').textContent(), new RegExp(town(913)));

    await x.load(); // the app was closed and opened again
    await x.say('summarise chapter 20 of the book', /Chapter 20.*pages 476 to 500/s);
    await x.shot(`${size}-summary`);
    await x.say('quiz me on chapter 20 of the book', /Question 1 of/);
    await x.shot(`${size}-quiz`);
    await x.say("I don't know", /page (?:4[789]\d|500)/i);
    await x.say('stop', /we stop here/);
    await x.fits();

    await x.toBooks();
    const gone = page.getByRole('button', { name: 'Delete', exact: true });
    await gone.click();
    await page.getByRole('button', { name: 'Tap again to delete' }).click();
    await page.waitForFunction(() => /No books yet/.test(document.querySelector('.books')?.textContent ?? ''));
    const left = await page.evaluate(() => new Promise((resolve) => { const r = indexedDB.open('xo-books'); r.onsuccess = () => { const q = r.result.transaction('parts').objectStore('parts').count(); q.onsuccess = () => resolve(q.result); }; }));
    assert.equal(left, 0, 'the words are gone too');
    assert.deepEqual(x.outside.filter((r) => /atlas|towns/i.test(r.url() + (r.postData() ?? ''))).map((r) => r.url()), [], 'nothing from the book goes out');
    assert.deepEqual(x.errors, []);
    await x.context.close();
  });
}

test('reading can be stopped, goes on where it was, and answers from the pages it has', { timeout: 90000 }, async () => {
  const x = await open(SIZES.phone); const { page } = x;
  const cdp = await x.context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 }); // slow enough to stop in the middle
  const file = pdfFile(textPdf(1000));
  await x.toBooks();
  await x.choose(file);
  await page.waitForFunction(() => Number(/Reading page ([\d,]+)/.exec(document.querySelector('.reading')?.textContent ?? '')?.[1].replace(',', '')) > 120, null, { timeout: 30000 });
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.waitForSelector('.reading', { state: 'detached' });
  await page.waitForFunction(() => /Read up to now: \d+/.test(document.querySelector('.shelf')?.textContent ?? ''));
  const read = Number(/Read up to now: (\d+)/.exec(await page.locator('.shelf').textContent())[1]);
  assert.ok(read >= 100 && read < 1000, String(read));
  await x.toChat();
  await x.say(`When was ${town(60)} founded?`, new RegExp(`${year(60)}.*of 1,000 pages so far`, 's'));
  await x.load();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await x.toBooks();
  await x.choose(file);
  const from = Number((await (await page.waitForFunction(() => /Reading page ([\d,]+)/.exec(document.querySelector('.reading')?.textContent ?? '')?.[1])).jsonValue()).replace(',', ''));
  assert.ok(from >= read - 1, `went on from ${from}, had ${read}`);
  await page.waitForSelector('.reading', { state: 'detached', timeout: 60000 });
  await x.toChat();
  await x.sees(/I have read all 1,000 pages/);
  await x.say(`When was ${town(990)} founded?`, new RegExp(String(year(990))));
  assert.deepEqual(x.errors, []);
  await x.context.close();
});

test('scanned pages are read as pictures', { timeout: 110000 }, async () => {
  const x = await open(SIZES.phone); const { page } = x;
  const pictures = [];
  for (let i = 0; i < 4; i += 1) {
    pictures.push(Buffer.from(await page.evaluate(([text, n]) => {
      const c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const p = c.getContext('2d');
      p.fillStyle = '#efece4'; p.fillRect(0, 0, 1240, 1754); p.fillStyle = '#2b2a28'; p.font = '30px serif'; let y = 220; let line = '';
      for (const w of text.split(' ')) { if (p.measureText(`${line} ${w}`).width > 940) { p.fillText(line, 150, y); y += 46; line = w; } else line = `${line} ${w}`.trim(); }
      p.fillText(line, 150, y); p.fillText(String(n), 610, 1660);
      return c.toDataURL('image/jpeg', 0.7).split(',')[1];
    }, [pageWords(i + 30).join(' '), i + 1]), 'base64'));
  }
  await x.toBooks();
  await x.choose(pdfFile(scannedPdf(pictures), 'old scan.pdf'));
  await page.waitForSelector('.reading', { state: 'detached', timeout: 90000 });
  await x.toChat();
  await x.sees(/read all 4 pages of old scan.*scanned/s);
  await x.say(`in the book, when was ${town(32)} founded?`, new RegExp(`Page 3:.*${year(32)}`, 's'));
  await x.load(); // a short scanned book is really kept
  await x.say(`in the book, when was ${town(33)} founded?`, new RegExp(String(year(33))));
  assert.deepEqual(x.errors, []);
  await x.context.close();
});

test('EPUB and text files work, and a file that cannot be read gets a clear reason', { timeout: 60000 }, async () => {
  const x = await open(SIZES.phone); const { page } = x;
  const chapters = Array.from({ length: 12 }, (_, c) => ({ title: `Chapter ${c + 1}: ${town(c)}`, text: Array.from({ length: 30 }, (__, i) => pageWords(c * 30 + i).join(' ')) }));
  const notice = page.locator('#notice');
  const bad = async (file, re) => { await x.choose(file); await page.waitForFunction(([s]) => new RegExp(s).test(document.querySelector('#notice')?.textContent ?? ''), [re.source]).catch(async () => assert.match(await notice.textContent(), re)); await page.waitForSelector('.books input[type=file]'); };
  await x.toBooks();
  await bad(pdfFile(Buffer.from('%PDF-1.7 broken')), /could not open that PDF/);
  await bad({ name: 'novel.mobi', mimeType: 'application/octet-stream', buffer: Buffer.from('BOOKMOBI\0\0\0') }, /Save this one as a PDF first/);
  await bad({ name: 'shop.epub', mimeType: 'application/epub+zip', buffer: epub(chapters, { locked: true }) }, /locked by the shop/);
  await bad({ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.from('  \n ') }, /no words/);
  await x.choose({ name: 'towns.epub', mimeType: 'application/epub+zip', buffer: epub(chapters) });
  await x.toChat();
  await x.sees(/pages of Towns to go and found 12 chapters/);
  await x.say('summarise chapter 7 of the book', new RegExp(`Chapter 7: ${town(6)}`));
  await x.toBooks();
  await x.choose({ name: 'my notes.txt', mimeType: 'text/plain', buffer: Buffer.from(Array.from({ length: 90 }, (_, i) => pageWords(i).join('\n')).join('\n\n')) });
  await x.toChat();
  await x.sees(/pages of my notes/);
  await x.say(`When was ${town(44)} founded?`, new RegExp(String(year(44))));
  assert.deepEqual(x.errors, []);
  await x.context.close();
});

test('after the first book, others can be read with no internet', { timeout: 60000 }, async () => {
  const x = await open(SIZES.phone); const { page } = x;
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await x.load();
  await x.toBooks();
  await x.choose(pdfFile(textPdf(3), 'first.pdf')); // the reader for PDFs, 2 MB, comes with the first one
  await x.toChat();
  await x.sees(/read all 3 pages/);
  await x.context.setOffline(true);
  await x.toBooks();
  await x.choose(pdfFile(textPdf(120)));
  await x.toChat();
  await x.sees(/read all 120 pages/);
  await x.say(`When was ${town(100)} founded?`, new RegExp(`Page 101:.*${year(100)}`, 's'));
  await x.context.close();
});
