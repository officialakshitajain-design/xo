// The video check in a real browser, from the chat to the repaired copy. Gemini is a stand-in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { NEWS, quiet } from './quiet.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
let browser;
let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

async function start(viewport) {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata', locale: 'en-IN', serviceWorkers: 'block', viewport });
  await quiet(context);
  const page = await context.newPage();
  const errors = [];
  const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !NEWS.test(r.url()) && !/^(?:blob|data):/.test(r.url())) outside.push(r); });
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  const check = async () => { await page.locator('#nav').getByRole('button', { name: 'Edit' }).click(); await page.locator('.tabs').getByRole('button', { name: 'Check', exact: true }).click(); };
  const shot = (name) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('main').scrollWidth <= document.querySelector('main').clientWidth), 'nothing is wider than the screen');
  const report = () => page.waitForSelector('.measured', { state: 'attached', timeout: 60000 });
  return { context, page, errors, outside, check, shot, fits, report };
}

// A reel with moving shapes, words and a tone, made in the browser.
async function makeReel(page, { seconds = 5, blank = 0, volume = 0.3, words = 0.6, name = 'my secret reel.webm', width = 720, height = 1280 } = {}) {
  const bytes = await page.evaluate(async (o) => {
    const lib = await import('./vendor/mediabunny.js');
    const canvas = new OffscreenCanvas(o.width, o.height); const ctx = canvas.getContext('2d');
    const output = new lib.Output({ format: new lib.WebMOutputFormat(), target: new lib.BufferTarget() });
    const video = new lib.CanvasSource(canvas, { codec: 'vp8', bitrate: 3e6 }); const audio = new lib.AudioBufferSource({ codec: 'opus', bitrate: 96000 });
    output.addVideoTrack(video); output.addAudioTrack(audio);
    await output.start();
    for (let i = 0; i < o.seconds * 30; i += 1) {
      ctx.fillStyle = i / 30 < o.blank ? '#000' : '#1f4e5a'; ctx.fillRect(0, 0, o.width, o.height);
      if (i / 30 >= o.blank) {
        for (let k = 0; k < 40; k += 1) { ctx.fillStyle = `hsl(${k * 9} 50% ${30 + (k % 5) * 8}%)`; ctx.fillRect((k * 97 + i * 6) % o.width, o.height * 0.15 + ((k * 61) % (o.height * 0.35)), 60, 40); }
        if (o.words) { ctx.fillStyle = '#fff'; ctx.font = '700 56px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Three easy steps', o.width / 2, o.height * o.words); }
      }
      await video.add(i / 30, 1 / 30);
    }
    const sound = new AudioBuffer({ length: 48000 * o.seconds, sampleRate: 48000 });
    sound.getChannelData(0).forEach((_, i, a) => { a[i] = Math.sin((i / 48000) * 2 * Math.PI * 440) * o.volume; });
    await audio.add(sound); await output.finalize();
    return Array.from(new Uint8Array(output.target.buffer));
  }, { seconds, blank, volume, words, width, height });
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'xo-')), name);
  fs.writeFileSync(file, Buffer.from(bytes));
  return file;
}
const titles = (page) => page.locator('.findings strong').allInnerTexts();

test('iPad: asks in the chat, finds the faults, repairs a copy, and the copy passes', async () => {
  const { context, page, errors, outside, check, shot, fits, report } = await start({ width: 820, height: 1180 });
  const file = await makeReel(page, { blank: 1, volume: 0.02 });
  await page.fill('.composer textarea', 'check my reel'); await page.keyboard.press('Enter');
  await page.locator('input[type=file]').setInputFiles(file);
  await report();
  const found = await titles(page);
  assert.ok(found.includes('Empty for the first 1 second'), found.join('; '));
  assert.ok(found.includes('It is far too quiet'), found.join('; '));
  await fits(); await shot('video-check-ipad');
  await page.getByRole('button', { name: 'Fix this in XO' }).click();
  await page.waitForFunction(() => document.querySelector('.clips input[type=number]')?.value === '1');
  assert.ok(Number(await page.getByLabel('Volume of the clips').inputValue()) > 500);
  await shot('video-check-fix');
  await page.getByRole('button', { name: 'Make video' }).click();
  await page.getByRole('heading', { name: 'Your new video' }).waitFor({ timeout: 90000 });
  const made = await page.locator('.page video').last().evaluate(async (v) => Array.from(new Uint8Array(await (await fetch(v.src)).arrayBuffer())));
  await check();
  await page.locator('input[type=file]').setInputFiles({ name: 'fixed.webm', mimeType: 'video/webm', buffer: Buffer.from(made) });
  await report();
  const now = await titles(page);
  assert.ok(!now.some((t) => /empty|quiet|distorted|nothing is heard/i.test(t)), now.join('; '));
  assert.deepEqual(errors, []); assert.deepEqual(outside.map((r) => r.url()), [], 'nothing leaves the device');
  await context.close();
});

test('phone: Gemini gets only what was shown, only after a yes, and its answer is plain text', async () => {
  const { context, page, errors, outside, check, shot, fits, report } = await start({ width: 393, height: 852 });
  const bodies = [];
  let answer = 'ready';
  await context.route('https://generativelanguage.googleapis.com/**', async (route) => { bodies.push(route.request().postDataJSON()); await route.fulfill({ contentType: 'text/event-stream', headers: { 'access-control-allow-origin': '*' }, body: `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: answer }] } }] })}\n\n` }); });
  await check();
  await page.locator('input[type=file]').setInputFiles(await makeReel(page, { words: 0.93 }));
  await report();
  assert.ok((await titles(page)).includes('Words are low, where Instagram puts its own'));
  await page.getByText('See what Instagram may cover').click();
  await page.locator('.video-report canvas').scrollIntoViewIfNeeded();
  await fits(); await shot('video-check-covered');
  const ask = page.getByRole('button', { name: 'Ask Gemini about the start and the story' });
  assert.equal(await ask.count(), 0, 'without a key, nothing about Gemini is shown');
  assert.equal(await page.locator('.video-report').getByText(/gemini|\bkey\b/i).count(), 0);
  await page.locator('#nav').getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Another brain for open questions').click();
  await page.getByRole('radio', { name: /Gemini/ }).check();
  await page.getByLabel('Gemini key (kept on this device)').fill('k-123');
  await page.getByRole('button', { name: 'Save and check' }).click();
  await page.getByText('Gemini is ready.').waitFor();
  await check();
  await page.locator('input[type=file]').setInputFiles(await makeReel(page, { words: 0.93 }));
  await report();
  await ask.click();
  await page.getByRole('button', { name: 'Send', exact: true }).waitFor();
  assert.equal(bodies.length, 1, 'only the key was checked');
  assert.equal(await page.locator('.sent img').count(), 8);
  await fits(); await shot('video-check-gemini');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await ask.waitFor();
  assert.equal(bodies.length, 1, 'nothing is sent after a no');

  answer = JSON.stringify({ start: '<img src=x onerror=alert(1)> The dish is clear. I give it 9/10.', story: 'Easy to follow.', keep: ['The colours'], change: [{ time: 2, what: 'Show the finished dish first.', how: 'Move it to the start.' }], unsure: 'The voice.' });
  await ask.click();
  await page.getByLabel(/What is it about/).fill('Tea for guests');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.locator('.opinion').waitFor();
  const shown = await page.locator('.opinion').innerText();
  assert.match(shown, /<img src=x/); assert.ok(!/9\/10/.test(shown)); assert.match(shown, /0:02: Show the finished dish first/);
  assert.equal(await page.locator('.opinion img').count(), 0);
  await shot('video-check-opinion');
  const parts = bodies[1].contents[0].parts;
  assert.deepEqual(parts.map((p) => p.inlineData?.mimeType ?? 'text'), [...Array(8).fill('image/jpeg'), 'text']);
  assert.ok(!JSON.stringify(bodies[1]).includes('secret') && !bodies[1].tools);
  assert.ok(JSON.stringify(bodies[1]).length < 600000);
  for (const p of parts.slice(0, 8)) { const b = Buffer.from(p.inlineData.data, 'base64'); assert.equal(b.readUInt16BE(0), 0xffd8); }

  // Again, this time with sound.
  await check();
  await page.locator('input[type=file]').setInputFiles(await makeReel(page));
  await report(); await ask.click();
  await page.getByLabel(/Also send the first 5 seconds of sound/).check();
  answer = 'I cannot help with that.';
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.getByText('Gemini did not give an answer XO can use. Try again.').waitFor();
  const wav = Buffer.from(bodies[2].contents[0].parts[8].inlineData.data, 'base64');
  assert.equal(wav.toString('latin1', 0, 4), 'RIFF'); assert.ok(Math.abs(wav.length - 44 - 5 * 32000) < 3300, `${wav.length}`);
  let crossed = 0; for (let i = 46; i < wav.length; i += 2) if (wav.readInt16LE(i) >= 0 !== wav.readInt16LE(i - 2) >= 0) crossed += 1;
  assert.ok(Math.abs(crossed / 10 - 440) < 12, `the tone is still 440: ${crossed / 10}`);
  assert.equal(bodies.length, 3);
  await page.locator('#nav').getByRole('button', { name: 'Memory' }).click();
  await page.getByText('Ask Gemini about a video, with sound').waitFor();
  assert.ok(outside.every((r) => r.url().startsWith('https://generativelanguage.googleapis.com/')));
  assert.deepEqual(errors, []);
  await context.close();
});

test('laptop: a good reel is not blamed, Stop works, and broken files get a clear answer', async () => {
  const { context, page, errors, outside, check, shot, fits, report } = await start({ width: 1366, height: 768 });
  await check();
  const input = page.locator('input[type=file]');
  await input.setInputFiles(await makeReel(page, { width: 1080, height: 1920 }));
  await report();
  assert.deepEqual(await titles(page), ['The file type may be refused']); // the test browser can only make WebM
  await fits(); await shot('video-check-laptop');
  await input.setInputFiles(await makeReel(page, { seconds: 12 }));
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByText('Stopped.').waitFor();
  await input.setInputFiles({ name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') });
  await page.locator('.video-report .problem').waitFor();
  // Leaving in the middle stops the work, and a graphic can still be checked.
  await input.setInputFiles(await makeReel(page, { seconds: 12 }));
  await page.locator('.tabs').getByRole('button', { name: 'Photo', exact: true }).click();
  await check();
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1080, 1350); x.fillStyle = '#111'; x.font = '700 130px Arial'; x.fillText('Winter sale', 90, 220); return c.toDataURL().split(',')[1]; });
  await page.locator('input[type=file]').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.getByRole('heading', { name: 'What I cannot judge' }).waitFor();
  assert.deepEqual(errors, []); assert.deepEqual(outside, []);
  await context.close();
});
