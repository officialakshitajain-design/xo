// What XO notices, in the real app, with a history put into its storage first.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
const NOW = new Date('2026-12-27T21:00:00+05:30');
const SIZES = { tablet: { width: 820, height: 1180 }, phone: { width: 393, height: 852 } };
let browser;
let server;
before(async () => {
  server = await serve();
  browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.close(); });

const at = (days, h, m = 0) => new Date(NOW.getTime() - days * 864e5 - (21 - h) * 36e5 + m * 6e4).toISOString();
const row = (table, id, value) => ({ table, row: { id, ...value } });
const opened = (app, when) => row('log', `${app}${when}`, { kind: 'open_app', params: { app }, title: `Open ${app}`, decision: 'allowed', worked: true, at: when });
const HISTORY = [
  ...[1, 2, 3, 4, 6, 7].map((d) => opened('youtube', at(d, 20, 50 + d))),
  ...[1, 2, 3, 4].flatMap((d) => [opened('gmail', at(d, 10, d * 20)), opened('whatsapp', at(d, 10, d * 20 + 5))]),
  row('log', 'riya', { kind: 'whatsapp', params: { to: 'Riya', phone: '+919876543210', message: 'I will be late', when: null }, title: 'Prepare', decision: 'allowed', worked: true, at: at(0, 20, 30) }),
  row('tasks', 't1', { title: 'call the bank', done: false, at: at(12, 9) }),
  ...[3, 4].map((d) => row('tasks', `n${d}`, { title: `thing ${d}`, done: true, at: at(d, 9) })),
];

async function start(size, history) {
  const context = await browser.newContext({ viewport: SIZES[size], hasTouch: true, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata' });
  await quiet(context);
  await context.addInitScript(() => { window.opened = []; window.open = (link) => { window.opened.push(link); return {}; }; });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.clock.install({ time: NOW });
  const load = async () => { await page.goto(`${server.url}/xo/`); await page.waitForSelector('html[data-ready=yes]'); };
  await load();
  if (history) {
    await page.evaluate((rows) => new Promise((done, fail) => {
      const request = indexedDB.open('xo');
      request.onsuccess = () => {
        const change = request.result.transaction(['log', 'tasks'], 'readwrite');
        for (const r of rows) change.objectStore(r.table).put(r.row);
        change.oncomplete = done;
        change.onerror = fail;
      };
    }), history);
    await load();
  }
  const say = async (text) => { await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click(); };
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
  const saved = () => page.evaluate(() => new Promise((done) => { const r = indexedDB.open('xo'); r.onsuccess = () => { const all = r.result.transaction('messages').objectStore('messages').getAll(); all.onsuccess = () => done(all.result.map((m) => m.content)); }; }));
  return { context, page, errors, load, say, shot, saved, strip: page.locator('.noticed'), last: page.locator('.message.assistant').last() };
}

for (const size of Object.keys(SIZES)) {
  test(`${size}: one remark with its evidence, a tap does it, and closing it keeps it closed`, async () => {
    const { page, strip, load, shot, errors, context } = await start(size, HISTORY);
    await strip.getByText('It is about your time for YouTube.').waitFor();
    await strip.getByRole('button', { name: 'Why?' }).click();
    await strip.getByText('You opened YouTube on 6 of the last 8 days').waitFor();
    await shot(`insight-${size}-remark`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(await page.evaluate(() => window.opened), [], 'a remark does nothing by itself');
    await load();
    await page.waitForTimeout(300);
    assert.ok(await strip.isHidden(), 'said once, not on every visit');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('a tap on the remark counts as saying it, and keeps what was half typed', async () => {
  const { page, strip, context } = await start('tablet', HISTORY);
  await strip.waitFor();
  await page.getByLabel('Message to XO').fill('half a thou');
  await strip.getByRole('button', { name: 'Open YouTube' }).click();
  await page.locator('.message.user', { hasText: 'open YouTube' }).waitFor();
  assert.ok(await strip.isHidden());
  assert.equal(await page.getByLabel('Message to XO').inputValue(), 'half a thou');
  await context.close();
});

test('what XO noticed: shown with proof, not saved in the chat, and "how did you know?"', async () => {
  const { page, say, last, saved, shot, context, errors } = await start('tablet', HISTORY);
  await say('What have you noticed about me?');
  await last.getByText('It has waited 12 days.').waitFor();
  assert.match(await last.textContent(), /6 of the last 8 days/);
  await page.locator('.offer').getByRole('button', { name: 'Remind me tomorrow' }).waitFor();
  await shot('insight-tablet-report');
  await say('how did you know?');
  await page.getByText('No magic. I just count.').waitFor();
  assert.ok(!(await saved()).some((c) => /12 days|6 of the last/.test(c)));
  assert.deepEqual(errors, []);
  await context.close();
});

test('"usko bolo" goes to the last person, and says so', async () => {
  const { page, say, shot, context } = await start('tablet', HISTORY);
  await say('usko bolo ki main pahunch gayi');
  await page.getByText('I take that to mean Riya.').waitFor();
  await page.waitForFunction(() => window.opened.length === 1);
  const sent = () => page.evaluate(() => decodeURIComponent(window.opened.at(-1)));
  assert.match(await sent(), /919876543210.*main pahunch gayi/);
  assert.equal(await page.getByRole('button', { name: 'Allow' }).count(), 0);
  await say('Vivek ko bhi');
  await page.waitForFunction(() => window.opened.length === 2);
  assert.match(await sent(), /main pahunch gayi/);
  assert.doesNotMatch(await sent(), /919876543210/, 'the first number is not used for someone else');
  await say('call her');
  await page.getByText('Who do you mean, Vivek or Riya?').waitFor();
  await shot('insight-tablet-her');
  await page.locator('.offer').getByRole('button', { name: 'Riya', exact: true }).click();
  await page.locator('.message.user', { hasText: /^Riya$/ }).waitFor();
  await page.getByText(/Call Riya|Called Riya/i).first().waitFor();
  await context.close();
});

test('Memory lists it all, and the switch turns it off for good', async () => {
  const { page, say, last, load, strip, shot, context, errors } = await start('tablet', HISTORY);
  await page.locator('#nav').getByRole('button', { name: 'Memory' }).click();
  await page.getByText('What XO has noticed').waitFor();
  await page.getByText(/6 of the last 8 days/).waitFor();
  await shot('insight-tablet-memory');
  await page.getByLabel(/Notice my habits/).uncheck();
  await page.getByText(/6 of the last 8 days/).waitFor({ state: 'detached' });
  await page.clock.setFixedTime(new Date(NOW.getTime() + 864e5));
  await load();
  await page.waitForTimeout(300);
  assert.ok(await strip.isHidden());
  await say('what have you noticed about me');
  await last.getByText('You told me to stop noticing').waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('a new device says nothing until it has something', async () => {
  const { page, strip, say, last, context } = await start('phone');
  await page.waitForTimeout(300);
  assert.ok(await strip.isHidden());
  await say('what have you noticed about me');
  await last.getByText('Not enough yet').waitFor();
  await context.close();
});
