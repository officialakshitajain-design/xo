// Scheduling a reel in a real browser, with the real script running on stand-ins for Google and Meta.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { fakeGoogle } from './fake-google.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
const ADDRESS = `https://script.google.com/macros/s/${'A'.repeat(40)}/exec`;
let browser;
let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

test('set up, schedule a reel, cancel it, schedule again, and see it posted', async () => {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata', locale: 'en-IN', serviceWorkers: 'block', viewport: { width: 360, height: 780 }, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
  let g = null;
  const checks = [];
  // Like Google: no answer to a permission check.
  await context.route('https://script.google.com/**', (route) => {
    if (route.request().method() === 'OPTIONS') { checks.push(1); return route.fulfill({ status: 405 }); }
    const result = g.post(route.request().postData());
    return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: result });
  });
  const go = (name) => page.locator('#nav').getByRole('button', { name }).click();
  const card = () => page.locator('.permission').last();
  const press = (name) => card().getByRole('button', { name, exact: true }).click();
  const shot = async (name) => { if (SHOTS) { await page.waitForTimeout(200); await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); } };
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');

  await go('Settings');
  await page.getByText('Set up the posting script').click();
  const script = await page.getByLabel('Script', { exact: true }).inputValue();
  assert.match(script, /function tick\(\)/);
  assert.match(await page.getByLabel('Settings file').inputValue(), /drive\.file/);
  g = fakeGoogle({ code: script.match(/PAIRING = '(\w+)'/)[1] });
  await page.getByText('Know this first').scrollIntoViewIfNeeded();
  await shot('poster-setup');
  await page.getByLabel('Web app address').fill(ADDRESS);
  await page.getByRole('button', { name: 'Connect and check' }).click();
  await page.getByText('It posts on @tea.house').waitFor();

  await go('Posts');
  await page.getByText('No reel is waiting.').waitFor();
  await page.getByLabel('Topic').fill('ginger tea');
  await page.getByLabel('Caption', { exact: true }).fill('Ginger tea <b>at home</b>');
  const when = new Date(Date.now() + 330 * 60000 + 3 * 3600000).toISOString().slice(0, 16);
  await page.getByLabel('Planned for (optional)').fill(when);
  await page.getByRole('button', { name: 'Save to my plan' }).click();

  const schedule = async () => {
    await page.getByText('Post or schedule').click();
    const pick = page.getByLabel('Photo or video for ginger tea');
    await pick.setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
    assert.ok(await page.getByRole('button', { name: 'Post by itself' }).isDisabled(), 'photos cannot');
    await pick.setInputFiles({ name: 'tea.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(5 * 1024 * 1024, 7) });
    await page.getByRole('button', { name: 'Post by itself' }).click();
    await page.getByText(/Post this reel on @tea\.house on/).waitFor();
    assert.ok(await card().getByText(/Always allow/).isHidden());
  };
  await schedule();
  await shot('poster-card');
  assert.equal(g.sessions.length, 0, 'nothing leaves the device before Allow');
  await press("Don't allow");
  assert.equal(g.sessions.length, 0);
  await page.getByRole('button', { name: 'Post by itself' }).click();
  await press('Allow');
  await page.getByText(/Scheduled by XO/).waitFor();
  await page.getByRole('button', { name: 'Cancel Ginger tea' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Edit ginger tea' }).count(), 0);
  await shot('poster-waiting');
  await go('Paper');
  await page.getByText('Instagram: ginger tea').waitFor();

  await go('Posts');
  await page.getByRole('button', { name: 'Cancel Ginger tea' }).click();
  await press('Allow');
  await page.getByText(/^Planned ·/).waitFor();
  g.pass(5);
  assert.deepEqual(g.files, {});

  await schedule();
  await card().getByLabel('Caption', { exact: true }).fill('Ginger tea in five minutes');
  await press('Allow');
  await page.getByText(/Scheduled by XO/).waitFor();
  g.pass(200);
  assert.deepEqual(g.posted.map((p) => p.caption), ['Ginger tea in five minutes']);
  await go('Tasks');
  await go('Posts');
  await page.getByText('Posted (1)').waitFor();

  const saved = await page.evaluate(async () => { const { openStore } = await import('./adapters/store.js'); return (await openStore()).backup(); });
  assert.ok(!saved.includes(script.match(/PAIRING = '(\w+)'/)[1]) && !saved.includes(ADDRESS), 'the address and code are not in a backup');
  assert.deepEqual(checks, []);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(over <= 0, `page is ${over}px too wide`);
  assert.deepEqual(errors.filter((e) => !/ERR_REQUEST_RANGE|Failed to load resource/.test(e)), []);
  await context.close();
});
