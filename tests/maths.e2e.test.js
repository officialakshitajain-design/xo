// Maths in the real app, typed as people type it, on a phone, a tablet and a laptop, and with the internet off.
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
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`${size}: equations, calculus, interest and a story, then a lesson, with no internet`, { timeout: 90000 }, async () => {
    const context = await browser.newContext({ viewport, hasTouch: size !== 'laptop' });
    await quiet(context);
    const page = await context.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${server.url}/xo/`); await page.waitForSelector('html[data-ready=yes]');
    const last = page.locator('.message.assistant').last();
    const say = async (text, re) => {
      await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click();
      await page.waitForFunction(([s, f]) => new RegExp(s, f).test([...document.querySelectorAll('.message.assistant')].at(-1)?.textContent ?? ''), [re.source, re.flags], { timeout: 15000 }).catch(async () => assert.fail(`"${text}" gave: ${await last.textContent()}`));
    };
    const shot = async (name) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOTS, `maths-${size}-${name}.png`) }); } };
    await say('solve x^2 - 5x + 6 = 0', /x = 2 {2}or {2}x = 3/);
    await say('x^2 sin x ka derivative nikalo', /x² cos x \+ 2x sin x|2x sin x \+ x² cos x/);
    await say('5000 rupaye par 8% ki dar se 2 saal ka byaj kitna hoga', /₹800/);
    await shot('sums');
    await page.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true)).catch(() => {});
    await page.waitForTimeout(1500); await context.setOffline(true);
    await say('Neha ke paas 45 toffee thi, usne 18 apne dost ko di. Ab uske paas kitni toffee bachi?', /27.*45 − 18 = 27/s);
    await say('राहुल के पास 8 पेंसिलें हैं। सोनू के पास 7 पेंसिलें हैं। दोनों के पास कुल कितनी पेंसिलें हैं?', /15.*8 \+ 7 = 15/s);
    await shot('stories');
    await say('teach me trigonometry', /step 1 of/);
    await say('quiz me on derivatives', /What is the slope/);
    await shot('quiz');
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(wide <= 0, `the page is ${wide}px too wide`); assert.deepEqual(errors, []);
    await context.close();
  });
}
