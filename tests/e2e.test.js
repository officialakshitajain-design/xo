// Runs the real app in a real browser, at the size of each device.
// Opening other apps is recorded instead of done, so tests never leave XO.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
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
  test(`${device}: asks first, then acts only after Allow`, async () => {
    const { page, say, opened, errors, context, shot } = await start(device);
    await shot(`${device}-welcome`);
    await say('youtube pe lofi music search karo');
    const card = page.locator('.permission').last();
    await card.waitFor();
    assert.deepEqual(await opened(), []);
    await card.getByRole('button', { name: 'Allow', exact: true }).click();
    assert.deepEqual(await opened(), ['https://www.youtube.com/results?search_query=lofi%20music']);
    await say('open gmail');
    await page.locator('.permission').last().getByRole('button', { name: "Don't allow" }).click();
    assert.equal((await opened()).length, 1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `page is ${overflow}px too wide`);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('WhatsApp: shows the full text, sends what was edited, and remembers the number', async () => {
  const { page, say, go, opened, context, shot } = await start('phone');
  await say('WhatsApp Riya at 6 pm saying I will be late');
  const card = page.locator('.permission').last();
  await card.waitFor();
  assert.equal(await card.getByLabel('Message').inputValue(), 'I will be late');
  assert.match(await card.getByLabel('Send later at').inputValue(), /T18:00$/);
  await shot('phone-permission');
  await card.getByLabel('Phone number').fill('123');
  assert.ok(await card.getByRole('button', { name: 'Allow', exact: true }).isDisabled());
  await card.getByLabel('Phone number').fill('98765 43210');
  await card.getByLabel('Message').fill('I will be 10 minutes late');
  await card.getByRole('button', { name: 'Allow', exact: true }).click();
  assert.deepEqual(await opened(), ['https://wa.me/919876543210?text=I%20will%20be%2010%20minutes%20late']);
  await say('whatsapp riya saying hi');
  await page.locator('.permission').nth(1).waitFor();
  assert.equal(await page.locator('.permission').nth(1).getByLabel('Phone number').inputValue(), '+919876543210');
  await go('Memory');
  await page.getByText('Riya: +919876543210').waitFor();
  await page.getByText('Allowed', { exact: true }).waitFor();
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
  assert.deepEqual(await opened(), []);
  await shot('tablet-tasks');
  await page.getByRole('button', { name: 'Allow', exact: true }).click();
  assert.deepEqual(await opened(), ['https://chatgpt.com/']);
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
  const { page, say, context } = await start('tablet');
  await say('remind me to pay rent on 5 jan at 10 am');
  const card = page.locator('.permission').last();
  await card.getByLabel('Add it with').selectOption('file');
  const [download] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', { name: 'Allow', exact: true }).click()]);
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

test('Gemini (stand-in): suggestion waits for permission, and the key stays out of a backup', async () => {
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
  await page.getByRole('radio', { name: /Gemini/ }).check();
  await page.getByLabel('Gemini key').fill('test-key-123');
  await page.getByRole('button', { name: 'Save and check' }).click();
  await page.getByText('Gemini is ready.').waitFor();
  await go('Chat');
  await say('remember that I am new to investing');
  await page.getByText('I will remember').waitFor();
  await say('I want to start a SIP, help me');
  await page.locator('.permission').waitFor();
  assert.deepEqual(await opened(), []);
  assert.equal(await page.locator('.feed img').count(), 0);
  assert.match(sent.postData(), /new to investing/);
  await go('Settings');
  await page.getByRole('button', { name: 'Save a backup' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Allow', exact: true }).click()]);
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

test('video: trims, makes vertical, adds a caption and keeps the sound', async () => {
  const { page, go, context, shot } = await start('tablet', { userAgent: undefined });
  const clip = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'xo-')), 'xo-clip.webm');
  // Makes a 4 second clip with a tone, inside the browser.
  const bytes = await page.evaluate(async () => {
    const lib = await import('./vendor/mediabunny.js');
    const canvas = new OffscreenCanvas(1280, 720);
    const ctx = canvas.getContext('2d');
    const output = new lib.Output({ format: new lib.WebMOutputFormat(), target: new lib.BufferTarget() });
    const video = new lib.CanvasSource(canvas, { codec: 'vp8', bitrate: 2e6 });
    const audio = new lib.AudioBufferSource({ codec: 'opus', bitrate: 96000 });
    output.addVideoTrack(video);
    output.addAudioTrack(audio);
    await output.start();
    for (let i = 0; i < 96; i += 1) {
      ctx.fillStyle = `hsl(${200 + i} 45% 45%)`; ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(640, 330, 90 + i, 0, 7); ctx.fill();
      await video.add(i / 24, 1 / 24);
    }
    const sound = new AudioBuffer({ length: 48000 * 4, sampleRate: 48000 });
    sound.getChannelData(0).forEach((_, i, a) => { a[i] = Math.sin(i / 17) * 0.2; });
    await audio.add(sound);
    await output.finalize();
    return Array.from(new Uint8Array(output.target.buffer));
  });
  fs.writeFileSync(clip, Buffer.from(bytes));
  await go('Video');
  await page.getByLabel('Choose a video').setInputFiles(clip);
  await page.getByLabel('Start (seconds)').fill('1');
  await page.getByLabel('End (seconds)').fill('3');
  await page.getByLabel('Caption').fill('My first reel, made with XO');
  await page.getByRole('button', { name: 'Make video' }).click();
  await page.getByText(/2\.0 seconds, 720 × 1280/).waitFor({ timeout: 60000 }).catch(async (e) => { throw new Error(`${e.message}\nThe page showed: ${await page.locator('main').innerText()} bar ${await page.locator('progress').evaluateAll((b) => b.map((x) => x.value))}`); });
  await page.locator('.page video').nth(1).evaluate(async (v) => {
    // Before the video's details load, a jump in time gives no event to wait for.
    if (v.readyState < 1) await new Promise((r) => { v.onloadedmetadata = r; });
    await new Promise((r) => { v.onseeked = r; v.currentTime = 1; });
  });
  await shot('tablet-video');
  await page.getByRole('button', { name: 'Share to Edits or save' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Allow', exact: true }).click()]);
  const made = [...fs.readFileSync(await download.path())];
  const facts = await page.evaluate(async (data) => {
    const lib = await import('./vendor/mediabunny.js');
    const input = new lib.Input({ source: new lib.BlobSource(new Blob([new Uint8Array(data)])), formats: lib.ALL_FORMATS });
    return { seconds: await input.computeDuration(), video: (await input.getPrimaryVideoTrack()).codec, audio: (await input.getPrimaryAudioTrack())?.codec, type: (await input.getFormat()).name };
  }, made);
  console.log('made video:', JSON.stringify(facts));
  assert.ok(Math.abs(facts.seconds - 2) < 0.15);
  assert.ok(facts.audio);
  await context.close();
});

test('a bad file and an unknown request are handled in plain words', async () => {
  const { page, say, go, context } = await start('phone');
  await say('what is a mutual fund?');
  await page.locator('.permission').getByRole('button', { name: "Don't allow" }).click();
  await page.getByRole('button', { name: 'Google it' }).click();
  assert.match(await page.locator('.permission').last().getByLabel('Search for').inputValue(), /mutual fund/);
  await go('Video');
  await page.getByLabel('Choose a video').setInputFiles({ name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') });
  await page.getByRole('button', { name: 'Make video' }).click();
  await page.locator('.problem').waitFor();
  await context.close();
});

test('Android app (stand-in phone): apps, reminders, voice and sharing go through the card', async () => {
  const { page, go, context, shot } = await start('phone');
  await page.addInitScript(() => {
    const ok = (value = null) => JSON.stringify({ value });
    window.calls = [];
    let list = [];
    window.XOPhone = {
      act: (what, details) => { const d = JSON.parse(details); calls.push([what, d]); if (what === 'schedule') list.push({ id: String(list.length), ...d }); return ok(); },
      apps: () => ok([{ name: 'Swiggy', package: 'in.swiggy.android' }]),
      upcoming: () => ok(list),
      cancel: (id) => { list = list.filter((x) => x.id !== id); return ok(); },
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
  assert.deepEqual(await page.evaluate(() => calls), []);
  await page.getByRole('button', { name: 'Allow', exact: true }).click();
  assert.equal(await page.evaluate(() => calls[0][1].package), 'in.swiggy.android');

  await ask.fill('WhatsApp Riya tomorrow at 9 am saying good luck');
  await ask.press('Enter');
  await page.getByText(/XO notifies you at/).waitFor();
  if (shot) await shot('android-card');
  await page.getByRole('button', { name: 'Allow', exact: true }).click();
  await go('Tasks');
  await page.getByText('WhatsApp to Riya').waitFor();
  if (shot) await shot('android-tasks');
  await page.getByRole('button', { name: 'Cancel Riya' }).click();
  await page.getByText('WhatsApp to Riya').waitFor({ state: 'detached' });
  await context.close();
});

test('iPad: greets, opens Notes after Allow, and late speech cannot refill the box', async () => {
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
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.evaluate(() => mic.hear('Open Notes'));
  assert.equal(await ask.inputValue(), '');
  assert.equal(await page.evaluate(() => mic.on), false);
  await page.getByRole('heading', { name: 'Open Notes' }).waitFor({ timeout: 5000 });
  await ask.fill('Hi');
  await ask.press('Enter');
  await page.getByText('Hi! What should I do for you?').waitFor();
  await shot('ipad-hi-notes');
  assert.deepEqual(errors, []);
  await context.close();
});

test('answers by itself, looks things up only after a yes, and adds the free brain from the chat', async () => {
  const { page, say, go, context, shot, errors } = await start('tablet', { serviceWorkers: 'block' });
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
  await page.getByRole('button', { name: 'Always allow look-ups and weather' }).waitFor();
  assert.deepEqual(online, []);
  await shot('tablet-lookup');
  await page.getByRole('button', { name: 'Always allow look-ups and weather' }).click();
  await page.getByText('born in Karnal').waitFor();
  assert.deepEqual(online, ['Kalpana Chawla']);
  assert.equal(await page.getByText('who is Kalpana Chawla', { exact: true }).count(), 1);
  await say('write a poem about rain');
  await page.getByRole('button', { name: 'Add the free brain' }).click();
  await page.getByLabel('Gemini key').fill('test-key-123');
  await shot('tablet-add-brain');
  await page.getByRole('button', { name: 'Save and check' }).click();
  await page.getByText('Here is a short poem.').waitFor();
  assert.equal(await last.innerText(), 'Here is a short poem.');
  await go('Settings');
  assert.ok(await page.getByRole('radio', { name: /Gemini/ }).isChecked());
  await page.getByLabel(/Look up facts/).uncheck();
  await page.getByText(/XO version \d+/).waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('teaches a skill, runs it, always allows one app, and takes both back', async () => {
  const { page, say, go, opened, context, shot, errors } = await start('tablet', { serviceWorkers: 'block' });
  const json = (route, body) => route.fulfill({ json: body, headers: { 'access-control-allow-origin': '*' } });
  await page.route('https://geocoding-api.open-meteo.com/**', (r) => json(r, { results: [{ name: 'Jaipur', admin1: 'Rajasthan', country: 'India', latitude: 26.9, longitude: 75.8 }] }));
  await page.route('https://api.open-meteo.com/**', (r) => json(r, { current: { temperature_2m: 18, apparent_temperature: 17, weather_code: 0 }, daily: { weather_code: [0, 0], temperature_2m_max: [24, 24], temperature_2m_min: [9, 9], precipitation_probability_max: [0, 0] } }));
  await say('add task call the bank');
  await say('When I say morning routine, show my tasks, tell me the weather and open WhatsApp');
  await page.getByRole('button', { name: 'Save skill' }).waitFor();
  assert.equal(await page.getByLabel(/one on each line/).inputValue(), 'show my tasks\ntell me the weather\nopen WhatsApp');
  await shot('tablet-teach-skill');
  await page.getByRole('button', { name: 'Save skill' }).click();
  await page.getByText('Saved. Say "morning routine"').waitFor();

  await say('morning routine');
  await page.getByText('• call the bank').waitFor();
  await page.getByText('For which city?').waitFor();
  await page.getByRole('heading', { name: 'Open WhatsApp' }).waitFor();
  assert.deepEqual(await opened(), []);
  await page.getByRole('button', { name: 'Always allow opening WhatsApp' }).click();
  await page.getByText('You always allow opening WhatsApp').waitFor();
  await say('Jaipur');
  await page.getByRole('button', { name: 'Always allow look-ups and weather' }).click();
  await page.getByText('Jaipur, Rajasthan, India: 18°C').waitFor();

  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  await say('start my morning routine');
  await page.getByText('Done, because you always allow opening WhatsApp').waitFor();
  assert.equal((await opened()).length, 1);
  assert.equal(await page.getByText('For which city?').count(), 1, 'the city is remembered');
  assert.equal(await page.locator('.permission:not(.finished)').count(), 0);
  await shot('tablet-run-skill');
  await say('whatsapp Riya saying hello');
  await page.getByRole('heading', { name: 'Prepare a WhatsApp message' }).waitFor();
  assert.equal(await page.getByRole('button', { name: /Always allow/ }).count(), 0);

  // A browser that refuses to open an app without a tap leads back to the card.
  await page.evaluate(() => { window.open = () => null; });
  await say('open whatsapp');
  await page.getByRole('button', { name: 'Always allow opening WhatsApp' }).waitFor();

  await go('Settings');
  await page.getByText('Opening WhatsApp', { exact: true }).waitFor();
  await shot('tablet-always-settings');
  await page.getByRole('button', { name: 'Ask again before opening WhatsApp' }).click();
  await page.getByText('Opening WhatsApp', { exact: true }).waitFor({ state: 'detached' });
  await go('Memory');
  await page.getByRole('button', { name: 'Change morning routine' }).click();
  await page.getByLabel(/one on each line/).fill('show my tasks\nwrite me a haiku');
  await page.getByText(/need a brain.*haiku/).waitFor();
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
  const card = page.locator('.permission').last();
  await card.waitFor();
  assert.equal(await card.getByLabel('Message').inputValue(), 'किताब ले आना');
  assert.deepEqual(await opened(), []);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Always allow never applies to a guess', async () => {
  const { page, say, opened, context } = await start('tablet', { serviceWorkers: 'block' });
  await say('open youtube');
  await page.getByRole('button', { name: 'Always allow opening YouTube' }).click();
  assert.equal((await opened()).length, 1);
  await page.route('**/core/tiny.js', (route) => route.fulfill({ contentType: 'text/javascript', body: "export const sortSentence = () => ({ kind: 'open_app', name: 'youtube', text: '', when: '', sure: 0.4 });" }));
  await say('blue lamps youtube hmm');
  await page.getByText('I am not sure I understood').waitFor();
  await page.locator('.permission:not(.finished)').getByRole('button', { name: 'Allow', exact: true }).waitFor();
  assert.equal((await opened()).length, 1);
  await context.close();
});
