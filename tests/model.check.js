// Runs the real on-device model through XO's own code, in a real browser.
// Usage: node tests/model.check.js path/to/model.gguf
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { serve } from './serve.js';

const server = await serve({ '/model.gguf': path.resolve(process.argv[2]) });
// A real profile folder, because a private window has too little space for the larger model.
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'xo-profile-'));
const browser = await chromium.launchPersistentContext(profile, { executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(`${server.url}/xo/`);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload();
await page.waitForSelector('html[data-ready=yes]');
const QUESTIONS = ['Write a two-line WhatsApp message telling my landlord the rent will be two days late.', 'Mujhe ek chhota sa healthy breakfast batao', 'What is a mutual fund? Two sentences.', 'What is 17 times 23?'];
const results = await page.evaluate(async ({ questions, url }) => {
  const { createDeviceBrain, loadDeviceModel } = await import('./adapters/brain-device.js');
  const t0 = performance.now();
  await loadDeviceModel({ url });
  const sorting = createDeviceBrain({ url });
  const sorted = [];
  for (const q of ['Ping Amit with this: bring the files', 'Aaj weather kaisa hai Bangalore mein?']) {
    const t = performance.now();
    sorted.push({ q, form: await sorting.sort(q), seconds: (performance.now() - t) / 1000 });
  }
  const out = [{ sorted }, { loadSeconds: (performance.now() - t0) / 1000, isolated: crossOriginIsolated }];
  const brain = createDeviceBrain({ url });
  for (const q of questions) {
    const t = performance.now();
    let first = 0;
    const { text } = await brain.reply({ messages: [{ role: 'user', content: q }], tools: [], onText: () => { first ||= performance.now() - t; } });
    out.push({ q, text, firstWordSeconds: first / 1000, seconds: (performance.now() - t) / 1000 });
  }
  return out;
}, { questions: QUESTIONS, url: `${server.url}/model.gguf` });
console.log(JSON.stringify(results, null, 1));
await browser.close();
fs.rmSync(profile, { recursive: true, force: true });
server.close();
