// The Voice tab at each size, with small stand-ins for the voice files and a tone instead of the voice.
// tests/voice.check.js uses the real voice.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

const SIZES = { phone: { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }, tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true }, laptop: { viewport: { width: 1440, height: 900 } } };
let browser; let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

const real = fs.readFileSync(new URL('../app/core/voices.js', import.meta.url), 'utf8');
const body = (file) => Buffer.from(`stand-in for ${file}`);
const small = real.replace(/\['([\w-]+\.bin)', \d+, '\w+'\]/g, (_, file) => `['${file}', ${body(file).length}, '${crypto.createHash('sha256').update(body(file)).digest('hex').slice(0, 32)}']`);
const worker = (slow) => `self.onmessage = async ({ data }) => {
  if (data.files || data.voice) { self.postMessage({ id: data.id }); return; }
  await new Promise((r) => setTimeout(r, ${slow}));
  const n = Math.round((0.4 + data.text.length / 14) * 44100 / data.speed);
  self.postMessage({ id: data.id, sound: Float32Array.from({ length: n }, (_, i) => 0.3 * Math.sin(i / 32) * Math.min(1, i / 4000, (n - i) / 4000)) });
};`;

async function start(device, { slow = 5, spoil = '', offline = false } = {}) {
  const context = await browser.newContext({ locale: 'en-IN', serviceWorkers: 'block', acceptDownloads: true, ...SIZES[device] });
  await quiet(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = []; const files = []; const state = { offline, spoil };
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/core/voices.js', (r) => r.fulfill({ contentType: 'text/javascript', body: small }));
  await page.route('**/adapters/voice-worker.js', (r) => r.fulfill({ contentType: 'text/javascript', body: worker(slow) }));
  await context.route('https://officialakshitajain-design.github.io/**', (r) => {
    const file = r.request().url().split('/').pop();
    files.push(file);
    if (state.offline) return r.abort('internetdisconnected');
    return r.fulfill({ body: file === state.spoil ? Buffer.from(body(file).toString().replace('stand', 'STAND')) : body(file), headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  const say = async (text) => { await page.fill('.composer textarea', text); await page.keyboard.press('Enter'); };
  const status = page.locator('.create [role=status]').first();
  return { context, page, errors, files, state, say, status, make: page.getByRole('button', { name: 'Make the voiceover' }) };
}

for (const device of Object.keys(SIZES)) {
  test(`${device}: a voiceover starts from the chat with no second button, plays, and is saved`, async () => {
    const t = await start(device);
    await t.say('Make a voiceover: Aaj main aapko 3 tips bataungi.');
    await t.status.filter({ hasText: /^Done: \d+ seconds/ }).waitFor();
    const player = t.page.getByLabel('Your voiceover');
    assert.ok(await player.evaluate(async (a) => { if (a.readyState < 1) await new Promise((r) => { a.onloadedmetadata = r; }); return a.duration; }) > 1);
    assert.equal(await t.page.evaluate(() => document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth), 0, 'too wide');
    assert.doesNotMatch(await t.page.locator('.create').innerText(), /\b(?:false|undefined|null|NaN)\b/);
    const [file] = await Promise.all([t.page.waitForEvent('download'), t.page.locator('.create').getByRole('button', { name: 'Share or save' }).click()]);
    assert.match(file.suggestedFilename(), /^xo-voiceover-aaj-main.*\.(m4a|wav)$/);
    assert.ok(fs.statSync(await file.path()).size > 10000);
    await t.page.getByText('Other files').click();
    const [wav] = await Promise.all([t.page.waitForEvent('download'), t.page.getByRole('button', { name: 'WAV, full quality' }).click()]);
    const bytes = fs.readFileSync(await wav.path());
    assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWAVE'); assert.equal(bytes.readUInt32LE(24), 44100);
    // The files are fetched once.
    const before = t.files.length;
    await t.page.getByRole('button', { name: 'Say it another way' }).click();
    await t.status.filter({ hasText: /^Done/ }).waitFor();
    assert.equal(t.files.length, before); assert.equal(new Set(t.files).size, before);
    assert.deepEqual(t.errors, []);
    await t.context.close();
  });
}

test('phone: a script XO wrote is read with one tap, and "make a voiceover" finds it too', async () => {
  const t = await start('phone');
  await t.say('write a reel script about coffee');
  await t.page.locator('.writing').getByRole('button', { name: 'Make the voiceover' }).click();
  await t.status.filter({ hasText: /^Done/ }).waitFor();
  const words = await t.page.getByLabel('What should I say?').inputValue();
  assert.match(words, /Show:/); // the script is shown whole, and only its Say lines are read
  await t.page.getByText('When each line starts').click();
  assert.equal(await t.page.locator('.times li').count(), 5);
  await t.page.locator('#nav').getByRole('button', { name: 'Chat' }).click();
  await t.say('ab iska voiceover bana do');
  await t.status.filter({ hasText: /^Done/ }).waitFor();
  assert.doesNotMatch(await t.page.getByLabel('What should I say?').inputValue(), /Show:/);
  assert.deepEqual(t.errors, []);
  await t.context.close();
});

test('phone: stopping, a lost connection, a changed file and a script it cannot read are all said plainly', async () => {
  const t = await start('phone', { slow: 600, offline: true });
  await t.say('make a voiceover: One. Two. Three. Four. Five. Six.');
  await t.status.filter({ hasText: 'I need the internet once' }).waitFor();
  t.state.offline = false; t.state.spoil = 'text-0.bin';
  await t.make.click();
  await t.status.filter({ hasText: 'did not arrive whole' }).waitFor();
  t.state.spoil = '';
  await t.make.click();
  await t.status.filter({ hasText: 'Reading it now' }).waitFor();
  await t.page.getByRole('button', { name: 'Stop', exact: true }).click();
  await t.status.filter({ hasText: 'Stopped.' }).waitFor();
  assert.equal(t.files.filter((f) => f === 'duration-0.bin').length, 2, 'what had arrived is not fetched again');
  await t.page.getByLabel('What should I say?').fill('வணக்கம்');
  await t.make.click();
  await t.status.filter({ hasText: 'not Tamil yet' }).waitFor();
  await t.page.getByLabel('What should I say?').fill('Hello again.');
  await t.make.click();
  await t.status.filter({ hasText: /^Done/ }).waitFor();
  await t.page.getByRole('button', { name: 'Remove the voice from this device' }).click();
  await t.page.getByText(/The first time, XO downloads the voice/).waitFor();
  assert.deepEqual(t.errors, []);
  await t.context.close();
});

test('phone: a video XO makes can speak its words', async () => {
  const t = await start('phone');
  await t.say('make a video about diwali for Riya with a voiceover');
  const video = t.page.locator('video.made');
  await video.waitFor({ timeout: 120000 });
  await t.page.getByText('The voice is made by a computer').waitFor();
  assert.equal(await t.page.locator('select:has(option[value=F3])').inputValue(), 'F3');
  assert.deepEqual(t.errors, []);
  await t.context.close();
});
