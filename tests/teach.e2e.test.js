// A whole lesson in the real app, by tapping and by typing, on a phone, a tablet and a laptop.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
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

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`${size}: a lesson, being stuck, a quiz, and going on after the app was closed`, { timeout: 60000 }, async () => {
    const context = await browser.newContext({ viewport, hasTouch: size !== 'laptop' });
    await quiet(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const load = async () => { await page.goto(`${server.url}/xo/`); await page.waitForSelector('html[data-ready=yes]'); };
    await load();
    const last = page.locator('.message.assistant').last();
    const sees = (re) => page.waitForFunction(([s, f]) => new RegExp(s, f).test([...document.querySelectorAll('.message.assistant')].at(-1)?.textContent ?? ''), [re.source, re.flags], { timeout: 8000 }).catch(async () => assert.match(await last.textContent(), re));
    const say = async (text, re) => { await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click(); await sees(re); };
    const tap = async (name, re) => { await page.locator('.offer.lesson').getByRole('button', { name, exact: true }).click(); await sees(re); };
    const shot = async (name) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOTS, `teach-${size}-${name}.png`) }); } };

    await say('teach me photosynthesis', /step 1 of 4/);
    await tap("I don't understand", /tiny kitchen/);
    await shot('stuck');
    await tap('I get it now', /step 2 of 4/);
    assert.equal(await page.locator('.offer.lesson').count(), 1, 'only the newest part has buttons');

    await say('mera test lo', /Question 1 of 4/);
    await shot('question');
    await load();
    await page.waitForSelector('.offer.lesson button');
    await say('pata nahi', /The answer is.*Question 2/s);

    await say('quiz me on percentages', /What is \d+% of \d+\?/);
    const [, percent, of] = /What is (\d+)% of (\d+)\?/.exec(await last.textContent());
    await say('1', /Not quite.*Hint/s);
    await shot('wrong');
    await say(String((percent * of) / 100), /now it is right.*Question 2/s);
    await say('15% of 200', /= 30/);
    await say('मुझे गुरुत्वाकर्षण सिखाओ', /Gravity, step 1/);
    await say('teach me science', /Pick one/);
    await shot('subjects');
    await tap('The solar system', /step 1 of/);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(wide <= 0, `the page is ${wide}px too wide`);
    assert.deepEqual(errors, []);
    await context.close();
  });
}
