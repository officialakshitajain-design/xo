// Asking for a picture, a video, notes, a logo and a new game in the chat, and getting the real thing, at each size.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

const SIZES = { phone: { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }, tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true }, laptop: { viewport: { width: 1440, height: 900 } } };
let browser; let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

// A made-up article, so that the test needs no internet.
const PAGE = { en: ['Gravity', 'Gravity is a force that pulls objects toward each other. It gives weight to everything on Earth.\n\n== History ==\nIsaac Newton published his law of gravitation in 1687.'], hi: ['गुरुत्वाकर्षण', 'गुरुत्वाकर्षण एक बल है जो वस्तुओं को एक दूसरे की ओर खींचता है।\n\n== इतिहास ==\nन्यूटन ने 1687 में गुरुत्वाकर्षण का नियम प्रकाशित किया।'] };
async function start(device) {
  const context = await browser.newContext({ locale: 'en-IN', serviceWorkers: 'block', acceptDownloads: true, ...SIZES[device] });
  await quiet(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = []; const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route(/^https:\/\/(en|hi)\.wikipedia\.org\/w\/api\.php/, (route) => {
    const site = route.request().url().match(/\/\/(\w+)/)[1]; const [title, extract] = PAGE[site];
    outside.push(route.request().url());
    return route.fulfill({ json: { query: { pages: [{ pageid: 7, index: 1, title, extract, langlinks: [{ lang: 'hi', title: PAGE.hi[0] }] }] } }, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  const say = async (text) => { await page.fill('.composer textarea', text); await page.keyboard.press('Enter'); };
  const wide = async () => assert.equal(await page.evaluate(() => document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth), 0, 'too wide');
  const save = async (name) => { const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.create').getByRole('button', { name }).last().click()]); return { name: download.suggestedFilename(), bytes: fs.readFileSync(await download.path()) }; };
  return { context, page, errors, outside, say, wide, save, status: page.locator('.create [role=status]').first() };
}
const done = async (t) => { assert.deepEqual(t.errors, []); await t.context.close(); };
const inks = (page) => page.locator('canvas.made').first().evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 4000) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return s.size; });

for (const device of Object.keys(SIZES)) {
  test(`${device}: a picture from the chat, changed twice, then saved`, async () => {
    const t = await start(device);
    await t.say('draw a tiger in the forest');
    await t.status.filter({ hasText: 'Done.' }).waitFor();
    assert.ok(await inks(t.page) > 25);
    await t.page.getByLabel('What to change').fill('add two birds');
    await t.page.getByRole('button', { name: 'Change', exact: true }).click();
    await t.page.getByRole('button', { name: 'Night' }).click();
    const words = await t.page.getByLabel('What should I draw?').inputValue();
    assert.match(words, /tiger/); assert.match(words, /two birds/); assert.match(words, /night/);
    await t.status.filter({ hasText: 'Done.' }).waitFor();
    await t.wide();
    await t.page.getByRole('button', { name: 'Share or save' }).click();
    const file = await t.save(/save|download/i);
    assert.match(file.name, /^xo-picture.*\.png$/);
    assert.equal(file.bytes.subarray(1, 4).toString(), 'PNG');
    await done(t);
  });

  test(`${device}: handwritten notes with their source, saved as a PDF`, async () => {
    const t = await start(device);
    await t.say('create handwritten notes on gravity');
    await t.page.getByRole('link', { name: /Wikipedia: Gravity/ }).waitFor();
    assert.ok(await inks(t.page) > 5);
    await t.wide();
    await t.page.getByRole('button', { name: 'Save as PDF' }).click();
    const file = await t.save(/save|download/i);
    assert.match(file.name, /^xo-notes-gravity.*\.pdf$/);
    assert.equal(file.bytes.subarray(0, 5).toString(), '%PDF-');
    assert.ok(!t.outside.some((u) => /draw|notes|create/i.test(decodeURIComponent(u))), 'only the subject is looked up');
    await done(t);
  });
}

test('phone: a video with music, words and the right shape', async () => {
  const t = await start('phone');
  await t.say('make a video about diwali for Riya');
  const video = t.page.locator('video.made');
  await video.waitFor({ timeout: 120000 });
  const facts = await video.evaluate(async (v) => { if (v.readyState < 1) await new Promise((r) => { v.onloadedmetadata = r; }); return [v.videoWidth, v.videoHeight, v.duration]; });
  assert.equal(facts[0] / facts[1], 9 / 16);
  assert.ok(facts[2] > 10 && facts[2] < 20, `${facts[2]} s`);
  assert.match(await t.page.getByLabel('Words on the screen').inputValue(), /Riya/);
  await t.page.getByText('XO wrote the music').waitFor();
  await done(t);
});

test('phone: notes in Hindi, and the person\'s own words by hand', async () => {
  const t = await start('phone');
  await t.say('गुरुत्वाकर्षण पर हाथ से लिखे नोट्स बना दो');
  await t.page.getByRole('link', { name: /Hindi Wikipedia/ }).waitFor();
  await t.page.getByText('Change the words, or write your own').click();
  await t.page.getByLabel(/One point on each line/).fill('My day\n- Wake up <b>early');
  await t.page.getByRole('button', { name: 'Write this by hand' }).click();
  await t.page.getByRole('img', { name: 'Page 1 of the notes on My day' }).waitFor();
  await done(t);
});

test('phone: a logo, and a new game that can be changed by words', async () => {
  const t = await start('phone');
  await t.say('make a logo for my cafe called Chai Point');
  await t.page.getByRole('button', { name: 'Logo 6 for Chai Point' }).waitFor();
  await t.page.getByRole('button', { name: 'Logo 2 for Chai Point' }).click();
  await t.page.getByRole('button', { name: 'Share or save' }).click();
  assert.match((await t.save(/save|download/i)).name, /^xo-logo-chai-point\.png$/);
  await t.page.locator('#nav').getByRole('button', { name: 'Chat' }).click();
  await t.say('ludo game banao jisme sher aam khata hai');
  const frame = t.page.frameLocator('.stage iframe').frameLocator('iframe');
  await frame.getByRole('button', { name: 'Play' }).waitFor();
  await t.page.getByText('I can\'t make ludo').waitFor();
  assert.match(await frame.locator('#card').textContent(), /You are the tiger. Take mangoes/);
  const first = await frame.locator('h1').textContent();
  const change = async (w) => { await t.page.getByLabel('What to change').fill(w); await t.page.getByRole('button', { name: 'Change', exact: true }).click(); };
  await change('change the tiger to a lion');
  await frame.getByText('You are the lion').waitFor();
  await change('call it Aam Attack');
  await frame.getByRole('heading', { name: 'Aam Attack' }).waitFor();
  assert.ok(first);
  await done(t);
});
