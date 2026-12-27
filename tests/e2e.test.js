// Runs the real app in a real browser, at the size of each device.
// Opening other apps is recorded instead of done, so tests never leave XO.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
const DEVICES = {
  phone: { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 15; Redmi) AppleWebKit/537.36 Chrome/143 Mobile Safari/537.36' },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15' },
  laptop: { viewport: { width: 1440, height: 900 } },
};
let browser;
let server;
before(async () => {
  server = await serve();
  browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.close(); });

async function start(device = 'phone', options = {}) {
  const context = await browser.newContext({ ...DEVICES[device], timezoneId: 'Asia/Kolkata', acceptDownloads: true, ...options });
  await quiet(context);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.addInitScript(() => { window.opened = []; window.open = (link) => { window.opened.push(link); return {}; }; });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  const say = async (text) => { await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click(); };
  const go = (name) => page.locator('#nav').getByRole('button', { name }).click();
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
  return { context, page, errors, say, go, shot, opened: () => page.evaluate(() => window.opened) };
}

for (const device of Object.keys(DEVICES)) {
  test(`${device}: does what is said at once, with no second button`, async () => {
    const { page, say, opened, errors, context, shot } = await start(device);
    await shot(`${device}-welcome`);
    await say('youtube pe lofi music search karo');
    const card = page.locator('.permission').last();
    await card.getByText('Done', { exact: true }).waitFor();
    assert.deepEqual(await opened(), ['https://www.youtube.com/results?search_query=lofi%20music']);
    assert.deepEqual(await card.getByRole('button').allInnerTexts(), ['Do it again']);
    await say('gmail kholo');
    await page.getByRole('heading', { name: 'Open Gmail' }).waitFor();
    if (device !== 'phone') assert.equal((await opened()).length, 2); // an Android phone opens the app itself
    assert.equal(await page.getByRole('button', { name: /^(?:Allow|Don't allow|Yes|OK|Accept)/ }).count(), 0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `page is ${overflow}px too wide`);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('WhatsApp: opens at once with the full text, shows who it goes to, and remembers the number', async () => {
  const { page, say, go, opened, context, shot } = await start('phone');
  await say('whatsapp riya on 9876543210 saying I will be late');
  const card = page.locator('.permission').last();
  await card.getByText('Message: I will be late').waitFor();
  await shot('phone-done');
  assert.deepEqual(await opened(), ['https://wa.me/919876543210?text=I%20will%20be%20late']);
  await say('whatsapp riya saying hi');
  await page.locator('.permission').nth(1).getByText(/919876543210/).waitFor();
  assert.equal((await opened())[1], 'https://wa.me/919876543210?text=hi');

  // A call to somebody without a number is the one thing that needs a detail.
  await say('call Meera');
  const ask = page.locator('.permission').last();
  await ask.getByLabel('Phone number').fill('123');
  assert.ok(await ask.getByRole('button', { name: 'Call', exact: true }).isDisabled());
  await ask.getByLabel('Phone number').fill('98765 43211');
  await shot('phone-question');
  await ask.getByRole('button', { name: 'No', exact: true }).click();
  await go('Memory');
  await page.getByText('Riya: +919876543210').waitFor();
  await page.getByText('Done', { exact: true }).first().waitFor();
  await shot('phone-memory');
  await context.close();
});

test('tasks: add, hand to ChatGPT, finish, and survive a restart', async () => {
  const { page, say, go, opened, context, shot } = await start('tablet');
  await say('add task Edit the Diwali reel');
  await page.getByText('Added to your tasks').waitFor();
  await say('add task Compare two term insurance plans');
  await page.getByText('Added to your tasks: Compare two term insurance plans').waitFor();
  await go('Tasks');
  await page.getByLabel('Give this task to').first().selectOption('chatgpt');
  await page.locator('.permission').getByText('Done', { exact: true }).waitFor();
  await shot('tablet-tasks');
  assert.deepEqual(await opened(), ['https://chatgpt.com/?q=Compare%20two%20term%20insurance%20plans']);
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Compare two term insurance plans');
  await page.getByRole('checkbox', { name: 'Edit the Diwali reel' }).check();
  await page.getByRole('heading', { name: 'Done' }).waitFor();
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  await go('Tasks');
  assert.ok(await page.getByRole('checkbox', { name: 'Edit the Diwali reel' }).isChecked());
  await context.close();
});

test('reminder: a calendar file has the right time in India', async () => {
  const { page, say, context } = await start('tablet', { serviceWorkers: 'block' });
  // A guess is a question first, where the way to add it can be changed too.
  await page.route('**/core/tiny.js', (route) => route.fulfill({ contentType: 'text/javascript', body: "export const sortSentence = () => ({ kind: 'reminder', name: '', text: 'rent', when: '5 jan at 10 am', sure: 0.4 });" }));
  await say('hmm rent blue lamps 5 jan at 10 am');
  const card = page.locator('.permission').last();
  await card.getByLabel('Add it with').selectOption('file');
  const [download] = await Promise.all([page.waitForEvent('download'), card.locator('button.primary').click()]);
  assert.match(fs.readFileSync(await download.path(), 'utf8'), /DTSTART:\d{4}0105T043000Z/);
  await context.close();
});

test('opens and works with no internet', async () => {
  const { page, say, context } = await start('phone');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  assert.ok(await page.evaluate(() => crossOriginIsolated), 'the model can use several processor cores');
  await context.setOffline(true);
  server.close();
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  await say('add task works offline');
  await page.getByText('Added to your tasks: works offline').waitFor();
  await context.close();
  server = await serve();
});

test('Gemini (stand-in): what a brain suggests is done once, and the key stays out of a backup', async () => {
  const { page, say, go, opened, context } = await start('laptop', { serviceWorkers: 'block' });
  let sent;
  await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
    sent = route.request();
    if (sent.method() === 'OPTIONS') { await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }); return; }
    const withTools = sent.postDataJSON().tools;
    const parts = withTools ? [{ text: 'I can set that up. <img src=x onerror=alert(1)>' }, { functionCall: { name: 'search', args: { query: 'SIP calculator' } } }] : [{ text: 'ready' }];
    await route.fulfill({ status: 200, contentType: 'text/event-stream', headers: { 'access-control-allow-origin': '*' }, body: `data: ${JSON.stringify({ candidates: [{ content: { parts } }] })}\n\n` });
  });
  await go('Settings');
  await page.getByText('Another brain for open questions').click();
  await page.getByRole('radio', { name: /Gemini/ }).check();
  await page.getByLabel('Gemini key').fill('test-key-123');
  await page.getByRole('button', { name: 'Save and check' }).click();
  await page.getByText('Gemini is ready.').waitFor();
  await go('Chat');
  await say('remember that I am new to investing');
  await page.getByText('I will remember').waitFor();
  await say('I want to start a SIP, help me');
  await page.locator('.permission').waitFor();
  assert.equal((await opened()).length, 1);
  assert.equal(await page.locator('.feed img').count(), 0);
  assert.match(sent.postData(), /new to investing/);
  await go('Settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
  const backup = fs.readFileSync(await download.path(), 'utf8');
  assert.ok(!backup.includes('test-key-123') && backup.includes('new to investing'));

  const other = await start('tablet');
  await other.go('Settings');
  await other.page.getByLabel('Restore a backup').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await other.page.getByText(/Restored \d+ items/).waitFor();
  await other.go('Memory');
  await other.page.getByText('I am new to investing').waitFor();
  await other.context.close();
  await context.close();
});

// Makes a clip with a tone inside the browser. The colour and the pitch tell the clips apart.
async function makeClip(page, name, { hue, seconds, pitch, width = 1280, height = 720, fps = 24, rate = 48000 }) {
  const bytes = await page.evaluate(async (o) => {
    const lib = await import('./vendor/mediabunny.js');
    const canvas = new OffscreenCanvas(o.width, o.height);
    const ctx = canvas.getContext('2d');
    const output = new lib.Output({ format: new lib.WebMOutputFormat(), target: new lib.BufferTarget() });
    const video = new lib.CanvasSource(canvas, { codec: 'vp8', bitrate: 2e6 });
    const audio = new lib.AudioBufferSource({ codec: 'opus', bitrate: 96000 });
    output.addVideoTrack(video);
    output.addAudioTrack(audio);
    await output.start();
    for (let i = 0; i < o.seconds * o.fps; i += 1) {
      ctx.fillStyle = `hsl(${o.hue} 60% 45%)`; ctx.fillRect(0, 0, o.width, o.height);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(o.width / 2, o.height / 4, 20 + (i % 50), 0, 7); ctx.fill();
      await video.add(i / o.fps, 1 / o.fps);
    }
    const sound = new AudioBuffer({ length: o.rate * o.seconds, sampleRate: o.rate });
    sound.getChannelData(0).forEach((_, i, a) => { a[i] = Math.sin((i / o.rate) * 2 * Math.PI * o.pitch) * 0.3; });
    await audio.add(sound);
    await output.finalize();
    return Array.from(new Uint8Array(output.target.buffer));
  }, { hue, seconds, pitch, width, height, fps, rate });
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'xo-')), name);
  fs.writeFileSync(file, Buffer.from(bytes));
  return file;
}

// Reads a finished video back: its length, and the colour and pitches at some moments.
const inspect = (page, bytes, times) => page.evaluate(async ({ data, times }) => {
  const lib = await import('./vendor/mediabunny.js');
  const input = new lib.Input({ source: new lib.BlobSource(new Blob([new Uint8Array(data)])), formats: lib.ALL_FORMATS });
  const video = await input.getPrimaryVideoTrack();
  const audio = await input.getPrimaryAudioTrack();
  const colours = [];
  for await (const s of new lib.VideoSampleSink(video).samplesAtTimestamps(times)) {
    const c = new OffscreenCanvas(s.displayWidth, s.displayHeight).getContext('2d');
    s.draw(c, 0, 0);
    const at = (x, y) => [...c.getImageData(Math.floor(x * s.displayWidth), Math.floor(y * s.displayHeight), 1, 1).data.slice(0, 3)];
    const row = c.getImageData(0, Math.floor(0.68 * s.displayHeight), s.displayWidth, Math.floor(0.16 * s.displayHeight)).data; // one or two lines of caption
    let white = 0;
    for (let i = 0; i < row.length; i += 4) if (row[i] > 225 && row[i + 1] > 225 && row[i + 2] > 225) white += 1;
    colours.push({ corner: at(0.05, 0.05), caption: white > 5 });
    s.close();
  }
  const pitches = [];
  if (audio) {
    const all = [];
    let rate = 0;
    for await (const s of new lib.AudioSampleSink(audio).samples()) {
      rate = s.sampleRate;
      const d = new Float32Array(s.numberOfFrames);
      s.copyTo(d, { planeIndex: 0, format: 'f32-planar' });
      const at = Math.max(0, Math.round(s.timestamp * rate));
      d.forEach((v, i) => { all[at + i] = v; });
      s.close();
    }
    const strength = (t, f) => {
      let x = 0; let y = 0; const n = rate / 5;
      for (let i = 0; i < n; i += 1) { const v = all[Math.round(t * rate) + i] ?? 0; x += v * Math.cos((i / rate) * 2 * Math.PI * f); y += v * Math.sin((i / rate) * 2 * Math.PI * f); }
      return Number(((2 * Math.hypot(x, y)) / n).toFixed(3));
    };
    for (const t of times) pitches.push({ 440: strength(t, 440), 880: strength(t, 880), 1320: strength(t, 1320) });
  }
  return { seconds: await input.computeDuration(), codec: video.codec, sound: audio?.codec, width: await video.getDisplayWidth(), height: await video.getDisplayHeight(), colours, pitches };
}, { data: [...bytes], times });

const saveMade = async (page, button) => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()]);
  return { name: download.suggestedFilename(), bytes: fs.readFileSync(await download.path()) };
};
const madeVideo = async (page, text) => page.getByText(text).waitFor({ timeout: 90000 }).catch(async (e) => { throw new Error(`${e.message}\nThe page showed: ${await page.locator('main').innerText()}`); });
const openVideos = async (page, go, files) => {
  await go('Edit');
  await page.getByRole('button', { name: 'Video', exact: true }).click();
  await page.getByLabel('Choose one or more videos').setInputFiles(files);
};

test('video: trims, makes vertical, adds a caption and keeps the sound', async () => {
  const { page, go, context, shot, errors } = await start('tablet', { userAgent: undefined });
  const clip = await makeClip(page, 'clip.webm', { hue: 210, seconds: 4, pitch: 440 });
  await openVideos(page, go, clip);
  await page.getByLabel('Start (seconds)').fill('1');
  await page.getByLabel('End (seconds)').fill('3');
  await page.getByLabel('Captions').fill('My first reel, made with XO');
  await page.getByRole('button', { name: 'Make video' }).click();
  await madeVideo(page, /2\.0 seconds, 720 × 1280/);
  await shot('tablet-video');
  const { name, bytes } = await saveMade(page, 'Share to Edits or save');
  assert.match(name, /^clip-xo\.(mp4|webm)$/);
  const facts = await inspect(page, bytes, [0.5, 1.5]);
  assert.ok(Math.abs(facts.seconds - 2) < 0.1, `lasts ${facts.seconds}`);
  assert.ok(facts.pitches.every((p) => p[440] > 0.2), JSON.stringify(facts.pitches));
  assert.ok(facts.colours.every((c) => c.caption));
  assert.deepEqual(errors, []);
  await context.close();
});

test('video: joins clips in order, with music, timed captions, colour and soft cuts', async () => {
  const { page, go, context, shot, errors } = await start('phone', { userAgent: undefined });
  const blue = await makeClip(page, 'blue.webm', { hue: 220, seconds: 3, pitch: 440 });
  const green = await makeClip(page, 'green.webm', { hue: 120, seconds: 3, pitch: 880, width: 640, height: 480, fps: 30 });
  const song = await makeClip(page, 'song.webm', { hue: 0, seconds: 2, pitch: 1320, width: 64, height: 64 });
  await openVideos(page, go, [green, blue]);
  await page.getByRole('button', { name: 'Move blue.webm earlier' }).click();
  await page.getByLabel('Shape').selectOption('square');
  await page.getByLabel('Fade softly between clips').check();
  await page.getByLabel('Captions').fill('0:01-0:02 First\n0:04 Second');
  await page.getByText('Music and sound').click();
  await page.getByLabel('Music from this device').setInputFiles(song);
  await page.locator('summary', { hasText: /^Colour$/ }).click();
  await page.getByRole('button', { name: 'Black and white' }).click();
  await page.getByText('Black and white. Move').waitFor();
  await shot('phone-video-join');
  await page.getByRole('button', { name: 'Make video' }).click();
  await madeVideo(page, /6\.0 seconds, 1280 × 1280/);
  const { bytes } = await saveMade(page, 'Share to Edits or save');
  const facts = await inspect(page, bytes, [0.5, 1.5, 2.6, 2.99, 3.5, 4.5]);
  console.log('joined video:', JSON.stringify(facts));
  assert.ok(Math.abs(facts.seconds - 6) < 0.1);
  for (const { corner: [r, g, b] } of facts.colours) assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 10, 'not black and white');
  assert.ok(facts.colours[3].corner[0] < 30, 'no dip at the join');
  assert.deepEqual(facts.colours.map((c) => c.caption), [false, true, false, false, false, true]);
  assert.ok(facts.pitches[0][440] > 0.2 && facts.pitches[0][880] < 0.02, 'first clip is not first');
  assert.ok(facts.pitches[4][880] > 0.2 && facts.pitches[4][440] < 0.02, 'second clip is not second');
  assert.ok(facts.pitches.every((p, i) => i === 3 || i === 1 || p[1320] > 0.05), 'music is missing, or does not repeat');
  assert.deepEqual(errors, []);
  await context.close();
});

test('video: Stop works, and a second video can be made after it', async () => {
  const { page, go, context, errors } = await start('laptop');
  const clip = await makeClip(page, 'clip.webm', { hue: 210, seconds: 8, pitch: 440 });
  await openVideos(page, go, clip);
  await page.getByRole('button', { name: 'Make video' }).click();
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: 'Make video' }).waitFor();
  assert.equal(await page.locator('.problem').count(), 0);
  await page.getByLabel('End (seconds)').fill('1');
  await page.getByRole('button', { name: 'Make video' }).click();
  await madeVideo(page, /1\.0 seconds/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('colour: the graphics chip and the processor give the same colours', async () => {
  const { page, context } = await start('laptop');
  const result = await page.evaluate(async () => {
    const { createGrader } = await import('./adapters/grade.js');
    const { buildTable, cleanRecipe, LOOKS } = await import('./core/look.js');
    const table = buildTable(cleanRecipe(LOOKS.cinematic.set));
    const outputs = [true, false].map((graphics) => {
      const ctx = new OffscreenCanvas(256, 64).getContext('2d', { alpha: false });
      for (let x = 0; x < 256; x += 1) for (let y = 0; y < 64; y += 4) { ctx.fillStyle = `rgb(${x} ${255 - x} ${y * 4})`; ctx.fillRect(x, y, 1, 4); }
      const grader = createGrader(table, 256, 64, { graphics });
      grader.apply(ctx);
      return { used: grader.usesGraphics, data: ctx.getImageData(0, 0, 256, 64).data };
    });
    let worst = 0;
    outputs[0].data.forEach((v, i) => { worst = Math.max(worst, Math.abs(v - outputs[1].data[i])); });
    return { worst, used: outputs.map((o) => o.used) };
  });
  assert.deepEqual(result.used, [true, false]);
  assert.ok(result.worst <= 3, `differs by ${result.worst} of 255`);
  await context.close();
});

// A photo with a dark left half, stored sideways with a "turn me" note, as phones do.
const makePhoto = (page, width, height, type = 'image/jpeg') => page.evaluate(async (o) => {
  const c = new OffscreenCanvas(o.width, o.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#806040'; ctx.fillRect(0, 0, o.width, o.height);
  ctx.fillStyle = '#203050'; ctx.fillRect(0, 0, o.width / 2, o.height);
  let bytes = new Uint8Array(await (await c.convertToBlob({ type: o.type, quality: 0.95 })).arrayBuffer());
  if (o.type === 'image/jpeg') {
    const note = [0xFF, 0xE1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4D, 0x4D, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
    bytes = new Uint8Array([...bytes.slice(0, 2), ...note, ...bytes.slice(2)]);
  }
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}, { width, height, type }).then((t) => Buffer.from(t, 'base64'));
const readPhoto = (page, bytes, type) => page.evaluate(async ({ data, type }) => {
  const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type }));
  const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const at = (x, y) => [...ctx.getImageData(Math.floor(x * image.width), Math.floor(y * image.height), 1, 1).data.slice(0, 3)];
  return { width: image.width, height: image.height, top: at(0.5, 0.1), bottom: at(0.5, 0.9) };
}, { data: bytes.toString('base64'), type });

test('photo: from the chat, changes colours from words, and saves a full-size copy', async () => {
  const { page, say, context, shot, errors } = await start('tablet', { userAgent: undefined });
  await say('make my photo black and white');
  const original = await makePhoto(page, 4032, 3024);
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer: original });
  await page.getByText('I changed: black and white.').waitFor();
  await page.getByRole('button', { name: 'Make the copy' }).click();
  await page.getByText(/3024 × 4032\. The copy does not carry/).waitFor({ timeout: 30000 });
  await shot('tablet-photo');
  const { name, bytes } = await saveMade(page, 'Share or save the photo');
  assert.equal(name, 'IMG_1-xo.jpg');
  const made = await readPhoto(page, bytes, 'image/jpeg');
  assert.deepEqual([made.width, made.height], [3024, 4032]);
  for (const c of [made.top, made.bottom]) assert.ok(Math.max(...c) - Math.min(...c) < 4, `not grey: ${c}`);
  assert.ok(made.bottom[0] > made.top[0] + 30, 'the photo was not turned the right way up');
  assert.deepEqual(errors, []);
  await context.close();
});

test('photo: saved looks and copied colours work on another photo and can be removed', async () => {
  const { page, go, context, shot, errors } = await start('phone');
  await go('Edit');
  const photo = { name: 'a.png', mimeType: 'image/png', buffer: await makePhoto(page, 800, 600, 'image/png') };
  await page.getByLabel('Choose a photo').setInputFiles(photo);
  await page.getByLabel('Say how it should look').fill('warm, thoda bright karo');
  await page.getByRole('button', { name: 'Apply' }).click();
  await page.getByText('I changed: warmer, brighter.').waitFor();
  await shot('phone-photo');
  await page.getByText('Save this look').click();
  await page.getByLabel('Name', { exact: true }).fill('Goa');
  await page.getByRole('button', { name: 'Save look' }).click();
  await page.getByText('Saved as "Goa"').waitFor();
  await page.getByLabel('Choose a photo').setInputFiles({ ...photo, name: 'b.png' });
  await page.getByRole('button', { name: 'Goa' }).click();
  await page.getByText('Fine-tune').click();
  assert.equal(await page.getByLabel('Warmth').inputValue(), '25');
  await page.getByText('Copy the colours of another picture').click();
  await page.getByLabel('Picture with those colours').setInputFiles(photo);
  await page.getByText('I copied the colours').waitFor();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 0, `page is ${overflow}px too wide`);
  await go('Memory');
  await page.getByText('Look: Goa').waitFor();
  await page.getByRole('button', { name: 'Forget Goa' }).click();
  await page.getByText('Look: Goa').waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
  await context.close();
});

test('photo: a photo larger than an iPad can draw is made smaller, and says so', async () => {
  const { page, go, context } = await start('laptop');
  await go('Edit');
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'huge.jpg', mimeType: 'image/jpeg', buffer: await makePhoto(page, 8000, 6000) });
  await page.getByRole('button', { name: 'Vintage' }).click();
  await page.getByRole('button', { name: 'Make the copy' }).click();
  await page.getByText(/The original is 6000 × 8000, which is too large/).waitFor({ timeout: 60000 });
  const [w, h] = (await page.locator('.note', { hasText: 'too large' }).innerText()).match(/\d+/g).map(Number);
  assert.ok(w * h <= 4096 * 4096 && w * h > 16e6, `${w} × ${h}`);
  await context.close();
});

test('photo and lessons: bad files are explained, and lessons open in the chat and the Edit screen', async () => {
  const { page, say, go, context, shot, errors } = await start('phone');
  await go('Edit');
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'x.heic', mimeType: 'image/heic', buffer: Buffer.from('no') });
  await page.getByText('cannot open HEIC').waitFor();
  await page.getByRole('button', { name: 'Lessons' }).click();
  await page.locator('section', { hasText: 'iMovie on iPad' }).getByText('Cut and trim').click();
  await page.getByText('Tap the clip, tap Actions, then Split.').waitFor();
  await shot('phone-lessons');
  await go('Chat');
  await say('how do I add captions in CapCut?');
  await page.getByText('Auto captions').waitFor();
  assert.match(await page.getByRole('link', { name: 'Source of these steps' }).getAttribute('href'), /capcut\.com/);
  assert.deepEqual(errors.filter((e) => !/blob:/.test(e)), []);
  await context.close();
});

test('a bad file and an unknown request are handled in plain words', async () => {
  const { page, say, go, opened, context } = await start('phone');
  await say('write a poem about rain');
  await page.getByRole('button', { name: 'Google it' }).click();
  await page.locator('.permission').last().getByText('Done', { exact: true }).waitFor();
  assert.match((await opened())[0], /google\.com\/search\?q=write%20a%20poem%20about%20rain/);
  await openVideos(page, go, { name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') });
  await page.locator('.problem').waitFor();
  await context.close();
});

test('Android app (stand-in phone): apps, reminders, voice and sharing work', async () => {
  const { page, go, context, shot } = await start('phone');
  await page.addInitScript(() => {
    const ok = (value = null) => JSON.stringify({ value });
    window.calls = [];
    let list = [];
    window.XOPhone = {
      act: (secret, what, details) => { const d = JSON.parse(details); calls.push([what, d]); if (what === 'schedule') list.push({ id: String(list.length), ...d }); return ok(); },
      apps: () => ok([{ name: 'Swiggy', package: 'in.swiggy.android' }]),
      upcoming: () => ok(list),
      cancel: (secret, id) => { list = list.filter((x) => x.id !== id); return ok(); },
      listen: () => { setTimeout(() => window.dispatchEvent(new CustomEvent('xophone', { detail: { heard: 'open Swiggy' } })), 50); return ok(); },
      openAppSettings: () => ok(),
      ready: () => ok({ shared: 'words from another app' }),
    };
  });
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  const ask = page.getByLabel('Message to XO');
  assert.equal(await ask.inputValue(), 'words from another app');
  await ask.fill('');
  await page.getByRole('button', { name: 'Talk' }).click();
  await page.getByRole('heading', { name: 'Open Swiggy' }).waitFor();
  assert.equal(await page.evaluate(() => calls[0][1].package), 'in.swiggy.android');

  await ask.fill('WhatsApp Riya tomorrow at 9 am saying good luck');
  await ask.press('Enter');
  await page.getByText(/XO notifies you at/).waitFor();
  if (shot) await shot('android-card');
  await go('Tasks');
  await page.getByText('WhatsApp to Riya').waitFor();
  if (shot) await shot('android-tasks');
  await page.getByRole('button', { name: 'Cancel Riya' }).click();
  await page.getByText('WhatsApp to Riya').waitFor({ state: 'detached' });
  await context.close();
});

test('iPad: greets, opens Notes from speech alone, and late speech cannot refill the box', async () => {
  const { page, context, errors, shot } = await start('tablet', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15' });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
    // Behaves like the iPad did: the microphone keeps going, and words arrive after Send.
    window.webkitSpeechRecognition = class {
      start() { window.mic = { on: true, hear: (t) => this.onresult?.({ results: [[{ transcript: t }]] }) }; }
      stop() {}
      abort() { window.mic.on = false; }
    };
    delete window.SpeechRecognition;
  });
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  const ask = page.getByLabel('Message to XO');
  await page.getByRole('button', { name: 'Talk' }).click();
  await page.evaluate(() => mic.hear('Open Notes'));
  assert.equal(await ask.inputValue(), 'Open Notes');
  await page.waitForFunction(() => document.querySelector('.message.user'), null, { timeout: 5000 }); // sent by itself after the pause
  await page.evaluate(() => mic.hear('Open Notes'));
  assert.equal(await ask.inputValue(), '');
  assert.equal(await page.evaluate(() => mic.on), false);
  await page.getByRole('heading', { name: 'Open Notes' }).waitFor({ timeout: 5000 });
  await ask.fill('Hi');
  await page.evaluate(() => document.querySelector('.composer').requestSubmit()); // the browser's own "Open Notes?" question holds the keyboard here
  await page.getByText('Hi! What should I do for you?').waitFor();
  await shot('ipad-hi-notes');
  assert.deepEqual(errors, []);
  await context.close();
});

test('answers by itself, looks things up at once, and takes the free brain from Settings', async () => {
  const { page, say, go, opened, context, shot, errors } = await start('tablet', { serviceWorkers: 'block' });
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  const online = [];
  await page.route('https://en.wikipedia.org/**', (route) => {
    online.push(new URL(route.request().url()).searchParams.get('gsrsearch'));
    return route.fulfill({ json: { query: { pages: [{ index: 1, pageid: 7, title: 'Kalpana Chawla', extract: 'Kalpana Chawla was an American astronaut born in Karnal, India.' }] } }, headers: cors });
  });
  await page.route('https://generativelanguage.googleapis.com/**', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
    const text = route.request().postDataJSON().tools ? 'Here is a short poem.' : 'ready';
    return route.fulfill({ contentType: 'text/event-stream', headers: cors, body: `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n` });
  });
  const last = page.locator('.message.assistant').last();
  await say('Hi 👋');
  await page.getByText('What should I do for you?').first().waitFor();
  await say('18% of 2450');
  await page.getByText('= 441').waitFor();
  await say('who is Kalpana Chawla');
  await page.getByText('born in Karnal').waitFor();
  await shot('tablet-lookup');
  assert.deepEqual(online, ['Kalpana Chawla']);
  assert.equal(await page.getByText('who is Kalpana Chawla', { exact: true }).count(), 1);
  await say('write a poem about rain');
  await page.getByText("I can't answer that one by myself").waitFor();
  assert.equal(await page.getByText(/Gemini key|free brain/).count(), 0); // the chat never asks for a key
  await page.getByRole('button', { name: 'Ask ChatGPT' }).click();
  assert.equal((await opened()).at(-1), 'https://chatgpt.com/?q=write%20a%20poem%20about%20rain');
  await go('Settings');
  await page.getByText('Another brain for open questions').click();
  await page.getByRole('radio', { name: /Gemini/ }).check();
  await page.getByLabel('Gemini key').fill('test-key-123');
  await shot('tablet-add-brain');
  await page.getByRole('button', { name: 'Save and check' }).click();
  await page.getByText('Gemini is ready.').waitFor();
  await go('Chat');
  await say('write a poem about rain');
  await page.getByText('Here is a short poem.').waitFor();
  assert.equal(await last.innerText(), 'Here is a short poem.');
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  await go('Settings');
  assert.ok(await page.getByRole('radio', { name: /Gemini/ }).isChecked());
  await page.getByLabel(/Look up facts/).uncheck();
  await page.getByText(/XO version \d+/).waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('teaches a skill, runs all of it at once, changes it and deletes it', async () => {
  const { page, say, go, opened, context, shot, errors } = await start('tablet', { serviceWorkers: 'block' });
  const json = (route, body) => route.fulfill({ json: body, headers: { 'access-control-allow-origin': '*' } });
  await page.route('https://geocoding-api.open-meteo.com/**', (r) => json(r, { results: [{ name: 'Jaipur', admin1: 'Rajasthan', country: 'India', latitude: 26.9, longitude: 75.8 }] }));
  await page.route('https://api.open-meteo.com/**', (r) => json(r, { current: { temperature_2m: 18, apparent_temperature: 17, weather_code: 0 }, daily: { weather_code: [0, 0], temperature_2m_max: [24, 24], temperature_2m_min: [9, 9], precipitation_probability_max: [0, 0] } }));
  await say('add task call the bank');
  await say('When I say morning routine, show my tasks, tell me the weather and open WhatsApp');
  await page.getByText('Learned. Say "morning routine"').waitFor();
  await shot('tablet-teach-skill');

  await say('morning routine');
  await page.getByText('• call the bank').waitFor();
  await page.getByText('For which city?').waitFor();
  await page.getByRole('heading', { name: 'Open WhatsApp' }).waitFor();
  assert.equal((await opened()).length, 1);
  await say('Jaipur');
  await page.getByText('Jaipur, Rajasthan, India: 18°C').waitFor();

  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  await say('start my morning routine');
  await page.locator('.permission.done').last().getByText('Done', { exact: true }).waitFor();
  assert.equal((await opened()).length, 1);
  assert.equal(await page.getByText('For which city?').count(), 1, 'the city is remembered');
  assert.equal(await page.locator('.permission:not(.finished)').count(), 0);
  await shot('tablet-run-skill');

  await go('Memory');
  await page.getByRole('button', { name: 'Change morning routine' }).click();
  await page.getByLabel(/one on each line/).fill('show my tasks\nwrite me a haiku');
  await page.getByText(/do not know these steps yet.*haiku/).waitFor();
  await page.getByRole('button', { name: 'Save skill' }).click();
  await page.getByText('show my tasks · write me a haiku').waitFor();
  await shot('tablet-memory-skills');
  await page.getByRole('button', { name: 'Delete morning routine' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByText('Teach XO in the chat').waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('The small brain works in the browser with no other brain and no internet', async () => {
  const { page, say, opened, errors, context } = await start('tablet');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  await context.setOffline(true);
  await say('राहुल को मैसेज करो कि किताब ले आना');
  await page.locator('.permission').last().getByText('Message: किताब ले आना').waitFor();
  assert.equal((await opened()).length, 1);
  assert.deepEqual(errors, []);
  await context.close();
});

test('a guess is checked first, because it is not a command', async () => {
  const { page, say, opened, context, shot } = await start('tablet', { serviceWorkers: 'block' });
  await page.route('**/core/tiny.js', (route) => route.fulfill({ contentType: 'text/javascript', body: "export const sortSentence = () => ({ kind: 'open_app', name: 'youtube', text: '', when: '', sure: 0.4 });" }));
  await say('blue lamps youtube hmm');
  await page.getByText('Did you mean this?').waitFor();
  await shot('tablet-guess');
  assert.deepEqual(await opened(), []);
  await page.getByRole('button', { name: 'Yes, do it' }).click();
  assert.equal((await opened()).length, 1);
  await context.close();
});

test('a browser that blocks new windows after speech opens the page in place of XO', async () => {
  const { page, say, context } = await start('tablet', { serviceWorkers: 'block' });
  await page.route('https://www.youtube.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>YouTube</title>' }));
  await page.evaluate(() => { window.open = () => null; });
  await say('youtube kholo');
  await page.waitForURL(/youtube\.com/);
  await page.goBack();
  await page.waitForSelector('html[data-ready=yes]');
  await page.getByText('youtube kholo').waitFor();
  await context.close();
});

test('three spoken commands in a row, in Hindi letters, are each done with no tap', async () => {
  const { page, opened, context, errors, shot } = await start('tablet', { serviceWorkers: 'block' });
  await page.addInitScript(() => {
    window.langs = [];
    window.webkitSpeechRecognition = class {
      start() { window.langs.push(this.lang); window.mic = (t) => { this.onresult?.({ results: [Object.assign([{ transcript: t }], { isFinal: true })] }); this.onend?.(); }; }
      stop() { this.onend?.(); }
      abort() {}
    };
    delete window.SpeechRecognition;
  });
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  const words = ['एक्सो ज़रा इंस्टाग्राम खोल दो मुझे रील देखनी है', 'यूट्यूब पर हिंदी गाने चला दो', 'भाई को व्हाट्सएप करके बोल दो कि मैं आज नहीं आ पाऊंगी'];
  for (const [i, w] of words.entries()) {
    await page.getByRole('button', { name: 'Talk' }).click();
    await page.evaluate((t) => mic(t), w);
    await page.waitForFunction((n) => window.opened.length === n, i + 1, { timeout: 6000 });
  }
  const links = await opened();
  assert.match(links[0], /instagram\.com/);
  assert.match(links[1], /youtube\.com\/results/);
  assert.match(decodeURIComponent(links[2]), /text=मैं आज नहीं आ पाऊंगी/);
  assert.equal(await page.locator('.permission:not(.finished)').count(), 0);
  assert.deepEqual(await page.evaluate(() => langs), ['hi-IN', 'hi-IN', 'hi-IN']);
  await shot('tablet-hindi');
  await page.getByRole('button', { name: /हि|Hindi|language/i }).first().click();
  await page.getByRole('button', { name: 'Talk' }).click();
  assert.equal((await page.evaluate(() => langs)).at(-1), 'en-IN');
  assert.deepEqual(errors, []);
  await context.close();
});

test('reopening the chat brings back requests, scripts and buttons, and runs nothing', async () => {
  const { page, say, go, opened, context, shot, errors } = await start('tablet', { serviceWorkers: 'block' });
  const reopen = async () => { await page.reload(); await page.waitForSelector('html[data-ready=yes]'); };
  await say('YouTube pe lofi music search karo');
  await page.locator('.permission').getByText('Done', { exact: true }).waitFor();
  assert.deepEqual(await opened(), ['https://www.youtube.com/results?search_query=lofi%20music']);
  await page.waitForTimeout(300); // the choice is being saved
  await reopen();
  await page.getByText('lofi music', { exact: true }).waitFor();
  await shot('tablet-reopened');
  assert.deepEqual(await opened(), [], 'a saved request never runs by itself');
  await page.getByRole('button', { name: 'Do it again' }).click();
  await page.waitForFunction(() => window.opened.length === 1);
  await say('call Meera');
  await page.locator('.permission:not(.finished)').getByRole('button', { name: 'No', exact: true }).click();
  await page.waitForTimeout(300); // the choice is being saved
  await reopen();
  await page.getByText('Not done', { exact: true }).waitFor();
  assert.deepEqual(await opened(), []);

  await say('Write a trial reel script for my Instagram');
  await page.getByText('What is it about?').waitFor();
  await shot('tablet-script-topic');
  await reopen();
  await page.getByRole('button', { name: 'Skincare' }).click();
  const script = page.getByLabel(/^Reel script\. /);
  assert.match(await script.inputValue(), /Trial reel script: skincare[\s\S]*sunscreen/);
  await shot('tablet-script');
  await page.getByRole('button', { name: 'In Hinglish' }).click();
  assert.match(await script.inputValue(), /Har subah sunscreen/);
  await page.getByRole('button', { name: 'Copy' }).click();
  await page.getByRole('button', { name: 'Copied' }).waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Har subah sunscreen/);
  await script.fill('My own words');
  await reopen();
  assert.equal(await script.inputValue(), 'My own words');

  await say('reel script likh do');
  await say('pottery');
  await page.getByText('Reel script: pottery').or(page.getByLabel(/^Reel script\. /).nth(1)).last().waitFor();
  assert.match(await page.getByLabel(/^Reel script\. /).last().inputValue(), /pottery/);
  await say('Riya ke liye birthday message likho');
  await page.getByRole('button', { name: 'Send on WhatsApp' }).click();
  assert.match(decodeURIComponent((await opened()).at(-1)), /Happy birthday, Riya!/);
  assert.equal(await page.getByText(/Gemini key|free brain/).count(), 0);

  // Chats from version 19 and older saved only the words.
  await page.evaluate(() => new Promise((done) => { const o = indexedDB.open('xo'); o.onsuccess = () => { const t = o.result.transaction('messages', 'readwrite').objectStore('messages'); t.clear(); t.put({ id: 'a', at: '2026-12-26T10:00:00.000Z', role: 'user', content: 'YouTube pe lofi music search karo' }); t.put({ id: 'b', at: '2026-12-26T10:00:01.000Z', role: 'assistant', content: '(I prepared: Search YouTube)' }).onsuccess = done; }; }));
  await reopen();
  assert.equal(await page.getByText('(I prepared').count(), 0);
  await page.getByRole('button', { name: 'Show it again' }).click();
  await page.locator('.permission').last().getByText('lofi music').waitFor();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test('iPad: greets in German, French, Spanish and Tamil with no brain and no internet', async () => {
  const { page, say, errors, context, shot } = await start('tablet');
  await context.setOffline(true);
  for (const [text, reply] of [['Wie gehts?', 'Mir geht es gut, danke!'], ['Bonjour', 'Bonjour !'], ['¿Cómo estás?', 'Muy bien'], ['வணக்கம்', 'வணக்கம்!']]) {
    await say(text);
    await page.locator('#chat, main').first().getByText(reply).last().waitFor();
  }
  assert.equal(await page.getByText("I can't answer that one").count(), 0);
  await shot('ipad-small-talk');
  assert.deepEqual(errors, []);
  await context.close();
});

test('iPad: everyday requests work with no key, a task is ticked off, and screens open from the chat', async () => {
  const { page, say, go, opened, context, errors, shot } = await start('tablet', { serviceWorkers: 'block' });
  await say('har roz subah 8 baje pani peene ka yaad dilana');
  await page.locator('.permission').last().getByText(/pani peene/).first().waitFor();
  assert.match(decodeURIComponent((await opened())[0]), /RRULE:FREQ=DAILY/);
  await say('add task buy milk');
  await page.getByText('Added to your tasks: buy milk').waitFor();
  await say('buy milk ho gaya');
  await page.getByText('Done: buy milk').waitFor();
  await say('aaj ka schedule');
  await page.getByRole('button', { name: 'Open Google Calendar' }).click();
  await page.getByRole('heading', { name: 'Open Google Calendar' }).waitFor();
  await shot('tablet-everyday');
  await say('settings');
  await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
  await go('Tasks');
  await page.getByRole('heading', { name: 'Done' }).waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});
