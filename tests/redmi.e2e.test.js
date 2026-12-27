// XO as Chrome on an Android phone sees it. Links to phone apps are only written down, since no phone is attached.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

let browser;
let server;
before(async () => {
  server = await serve();
  browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.close(); });

async function start() {
  const context = await browser.newContext({ viewport: { width: 393, height: 753 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.75, userAgent: 'Mozilla/5.0 (Linux; Android 14; Redmi) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' });
  await quiet(context);
  await context.route('**/adapters/runner.js', (route) => route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(new URL('../app/adapters/runner.js', import.meta.url), 'utf8').replaceAll('win.location.href =', 'window.went =') }));
  await context.addInitScript(() => {
    window.open = (link) => { window.went = link; return {}; };
    Object.defineProperty(navigator, 'contacts', { value: { select: async (what) => { window.wanted = what; return window.nobody ? [] : [{ tel: ['098765 00000'] }]; } } });
    window.SpeechRecognition = class { start() { window.mic = this; } stop() { this.onend?.(); } abort() { this.onend?.(); } };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  return {
    context, page, errors,
    say: async (text) => { await page.evaluate(() => { window.went = ''; }); await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).tap(); },
    went: async (part) => { await page.waitForFunction((p) => window.went?.includes(p), part); return page.evaluate(() => window.went); },
  };
}

test('phone apps open from one tap on Send', async () => {
  const { say, went, errors, context } = await start();
  await say('व्हाट्सएप खोलो');
  assert.match(await went('intent://'), /package=com\.whatsapp;/);
  await say('open Notes');
  await went('https://keep.google.com/');
  await say('whatsapp Riya on 9876543210 saying hello');
  await went('https://wa.me/919876543210?text=hello');
  assert.deepEqual(errors, []);
  await context.close();
});

test('a missing number: picking the person from the phone starts the call, and XO knows them next time', async () => {
  const { page, say, went, errors, context } = await start();
  await say('मम्मी को कॉल करो');
  await page.evaluate(() => { window.nobody = true; });
  await page.getByRole('button', { name: 'Choose from my contacts' }).tap();
  await page.getByRole('button', { name: 'Choose from my contacts' }).waitFor(); // closed without choosing: nothing happens
  assert.equal(await page.evaluate(() => window.went), '');
  await page.evaluate(() => { window.nobody = false; });
  await page.getByRole('button', { name: 'Choose from my contacts' }).tap();
  await went('tel:+919876500000');
  assert.deepEqual(await page.evaluate(() => window.wanted), ['tel'], 'XO asks for the number and nothing else');
  assert.equal(await page.getByRole('button', { name: 'Choose from my contacts' }).count(), 0);
  await say('call mom');
  await went('tel:+919876500000');
  assert.deepEqual(errors, []);
  await context.close();
});

test('spoken words are sent by themselves when the phone stops listening', async () => {
  const { page, went, errors, context } = await start();
  await page.getByRole('button', { name: 'Talk', exact: true }).tap();
  await page.waitForFunction(() => Boolean(window.mic));
  assert.equal(await page.evaluate(() => window.mic.continuous), false);
  await page.evaluate(() => { const r = [{ transcript: 'यूट्यूब पर लोफी म्यूजिक चलाओ' }]; r.isFinal = true; window.mic.onresult({ results: [r] }); window.mic.onend(); });
  await went('https://www.youtube.com/results');
  assert.deepEqual(errors, []);
  await context.close();
});
