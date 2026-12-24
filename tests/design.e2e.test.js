// Making and checking graphics in a real browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
let browser;
let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

async function start(viewport, options = {}) {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata', locale: 'en-IN', serviceWorkers: 'block', viewport, ...options });
  const page = await context.newPage();
  const errors = [];
  const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !/^(?:blob|data):/.test(r.url())) outside.push(r.url()); });
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  const say = async (text) => { await page.fill('.composer textarea', text); await page.keyboard.press('Enter'); };
  const part = async (name) => { await page.locator('#nav').getByRole('button', { name: 'Edit' }).click(); await page.locator('.tabs').getByRole('button', { name, exact: true }).click(); };
  const shot = (name) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false });
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('main').scrollWidth <= document.querySelector('main').clientWidth), 'nothing is wider than the screen');
  return { context, page, errors, outside, say, part, shot, fits };
}
// A photo with a bright subject on the right, made in the browser.
const picture = (page, w, h, type = 'image/jpeg') => page.evaluate(async ([w, h, type]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#31545c'); g.addColorStop(1, '#17262b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) { x.fillStyle = `hsla(${180 + (i % 30)} 30% ${20 + (i % 25)}% / .5)`; x.fillRect((i * 97) % w, (i * 61) % h, w / 40, h / 60); }
  x.fillStyle = '#e88b3c'; x.beginPath(); x.arc(w * 0.72, h * 0.45, h * 0.18, 0, 7); x.fill();
  return c.toDataURL(type, 0.92).split(',')[1];
}, [w, h, type]).then((b) => ({ name: 'photo.jpg', mimeType: type, buffer: Buffer.from(b, 'base64') }));

test('iPad: from a sentence in the chat to a saved graphic, asking first', async () => {
  const { context, page, errors, outside, say, shot, fits } = await start({ width: 820, height: 1180 });
  await say('make an instagram post for our Diwali sale, flat 30% off on all lehengas from 5 to 9 November at Riya Studio, Jaipur @riya.studio');
  await page.getByRole('button', { name: 'See the designs' }).click();
  await page.waitForSelector('.designs button[aria-pressed=true]');
  assert.equal(await page.getByLabel('Main words').inputValue(), 'Diwali sale');
  const count = await page.locator('.designs button').count();
  assert.ok(count >= 4, `${count}`);
  assert.equal(await page.locator('.designs button').first().getAttribute('aria-label'), 'Festive, Peacock');
  await fits();
  await shot('design-form');
  await page.locator('.designs').scrollIntoViewIfNeeded();
  await shot('design-choices');
  await page.locator('.designs button').nth(1).click();
  const big = page.locator('canvas.photo');
  assert.deepEqual(await big.evaluate((c) => [c.width, c.height]), [1080, 1350]);
  const before = await big.evaluate((c) => c.toDataURL());
  await page.locator('.swatches').getByRole('button', { name: 'Peacock' }).click();
  assert.notEqual(await big.evaluate((c) => c.toDataURL()), before);
  let downloads = 0; page.on('download', () => { downloads += 1; });
  await page.getByRole('button', { name: 'Share or save', exact: true }).click();
  await page.waitForSelector('.permission');
  assert.equal(downloads, 0, 'nothing is saved before the permission card');
  await shot('design-large');
  const waiting = page.waitForEvent('download');
  await page.locator('.permission').getByRole('button', { name: 'Allow', exact: true }).click();
  const file = await waiting;
  assert.match(file.suggestedFilename(), /^xo-\w+-post\.png$/);
  const bytes = fs.readFileSync(await file.path());
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1080, 1350]);
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, [], 'nothing leaves the device');
  // The name is remembered for the next graphic.
  await page.reload(); await page.waitForSelector('html[data-ready=yes]');
  await page.locator('#nav').getByRole('button', { name: 'Edit' }).click(); await page.locator('.tabs').getByRole('button', { name: 'Design' }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === '@riya.studio'));
  await context.close();
});

test('phone: a photo, two inks, another subject, a story, and Hindi', async () => {
  const { context, page, errors, outside, part, shot, fits } = await start({ width: 393, height: 852 }, { deviceScaleFactor: 2 });
  await part('Design');
  await page.getByLabel('Main words').fill('शादी का निमंत्रण');
  await page.locator('input[type=file]').setInputFiles(await picture(page, 2400, 1800));
  await page.waitForSelector('.subject');
  await page.getByRole('button', { name: 'Make designs' }).click();
  await page.waitForSelector('.designs button[aria-pressed=true]');
  const first = () => page.locator('canvas.photo').evaluate((c) => c.toDataURL('image/jpeg', 0.3));
  await page.getByRole('button', { name: /^Calm|^Gallery/ }).first().click();
  const natural = await first();
  await page.getByLabel('Print the photo in two colours').check();
  await page.waitForFunction((old) => document.querySelector('canvas.photo') && document.querySelector('canvas.photo').toDataURL('image/jpeg', 0.3) !== old, natural);
  await page.locator('.subject').click({ position: { x: 20, y: 20 } });
  await page.waitForSelector('.designs button[aria-pressed=true]');
  await shot('design-phone-photo');
  await page.getByLabel('Shape').selectOption('story');
  await page.waitForFunction(() => document.querySelector('canvas.photo')?.height === 1920);
  const name = async () => page.locator('.designs').evaluate((d) => [...d.children].map((b) => b.getAttribute('aria-label')).join());
  const old = await name();
  await page.getByRole('button', { name: 'More ideas' }).click();
  await page.waitForFunction((o) => [...document.querySelectorAll('.designs button')].map((b) => b.getAttribute('aria-label')).join() !== o, old);
  await fits();
  await page.locator('.designs').scrollIntoViewIfNeeded();
  await shot('design-phone');
  assert.deepEqual(errors, []); assert.deepEqual(outside, []);
  await context.close();
});

test('fonts: English and Hindi use XO\'s own fonts, and drawing matches the measured place', async () => {
  const { context, page } = await start({ width: 820, height: 1180 });
  const off = await page.evaluate(async () => {
    const g = await import('./adapters/graphic.js'); const { makeDesigns } = await import('./core/design.js'); const { cleanContent } = await import('./core/design-words.js');
    await g.loadFonts();
    const worst = [];
    for (const headline of ['Slow mornings, strong coffee', 'दिवाली की हार्दिक शुभकामनाएँ']) for (const d of makeDesigns({ content: cleanContent({ headline, details: 'शाम 7 बजे\n₹499 only' }), measure: g.measure })) {
      for (const t of d.items.filter((i) => i.type === 'text')) {
        const c = g.paint(document.createElement('canvas'), { ...d, bg: '#ffffff', items: [{ ...t, fill: '#000000' }] });
        const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let [x0, x1, y0, y1] = [c.width, 0, c.height, 0];
        for (let y = 0; y < c.height; y += 1) for (let x = 0; x < c.width; x += 1) if (px[(y * c.width + x) * 4] < 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const slip = Math.max(Math.abs(x0 - t.x - g.measure(t.text, t.font).left * t.size), Math.abs(x1 - x0 - t.w), Math.abs(y0 - (t.y - t.up)), Math.abs(y1 - (t.y + t.down)));
        worst.push([Math.round(slip), t.font, t.text]);
      }
    }
    return worst.sort((a, b) => b[0] - a[0])[0];
  });
  assert.ok(off[0] <= 5, `${off}`);
  assert.equal(await page.evaluate(() => [...document.fonts].filter((f) => f.family.replaceAll('"', '').startsWith('XO ') && f.status === 'loaded').length), 7);
  await context.close();
});

test('laptop: checks a graphic, marks the problems, and is honest about its limits', async () => {
  const { context, page, errors, outside, say, shot, fits } = await start({ width: 1366, height: 768 });
  await say('check my poster');
  await page.getByRole('button', { name: 'Choose the graphic' }).click();
  const bad = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1080, 1350); x.fillStyle = '#111111'; x.font = '700 130px Arial'; x.fillText('Winter sale', 90, 220);
    x.font = '36px Arial'; x.fillText('Twelve Lake Road, Udaipur', 90, 1200); x.fillStyle = '#c4c6c8'; x.fillText('Everything in the shop is less today', 90, 330);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({ name: 'poster.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(bad, 'base64') });
  await page.waitForSelector('.fixes');
  assert.deepEqual(await page.locator('.fixes strong').allInnerTexts(), ['One line is hard to read']);
  assert.match(await page.locator('.fixes').innerText(), /hard to read/);
  assert.ok(await page.getByRole('heading', { name: 'What I cannot judge' }).isVisible());
  await fits();
  await shot('design-check');
  await page.locator('input[type=file]').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') });
  await page.getByText('XO could not open that as a photo.').waitFor();
  assert.deepEqual(errors, []); assert.deepEqual(outside, []);
  await context.close();
});

test('people get a clear answer when something cannot work', async () => {
  const { context, page, part } = await start({ width: 820, height: 1180 });
  await part('Design');
  await page.getByRole('button', { name: 'Make designs' }).click();
  await page.getByText('Write the main words first.').waitFor();
  await page.getByLabel('Main words').fill('word '.repeat(50));
  await page.getByRole('button', { name: 'Make designs' }).click();
  await page.getByText('The main words can have up to 160 letters.').waitFor();
  await page.getByLabel('Main words').fill('Hello');
  await page.locator('input[type=file]').setInputFiles(await picture(page, 160, 160));
  await page.waitForSelector('.subject');
  await page.getByRole('button', { name: 'Make designs' }).click();
  await page.getByText('That photo is too small').waitFor();
  await context.close();
});
