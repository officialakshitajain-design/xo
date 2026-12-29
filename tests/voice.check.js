// Reads one English and one Hinglish line with the real voice in a real browser, and reports size, time and loudness.
// Usage: node tests/voice.check.js FOLDER_WITH_VOICE_FILES [OUT_FOLDER]. The files are the ones made by tools/voice_files.py.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

const [folder, out] = process.argv.slice(2);
if (!folder) { console.log('Give the folder with the voice files.'); process.exit(1); }
const server = await serve();
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let bad = 0;
try {
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' });
  await quiet(context);
  await context.route('https://officialakshitajain-design.github.io/**', (r) => r.fulfill({ path: path.join(folder, path.basename(new URL(r.request().url()).pathname)), headers: { 'access-control-allow-origin': '*' } }));
  const page = await context.newPage();
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  for (const line of ['Stop scrolling. Here are three small habits that changed my mornings.', 'Aaj main aapko 3 simple tips bataungi jo aapki life badal dengi.']) {
    const began = Date.now();
    await page.locator('#nav').getByRole('button', { name: 'Chat' }).click();
    await page.fill('.composer textarea', `Make a voiceover: ${line}`);
    await page.keyboard.press('Enter');
    await page.locator('.create [role=status]').first().filter({ hasText: /^Done/ }).waitFor({ timeout: 120000 });
    await page.getByText('Other files').click();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'WAV, full quality' }).click()]);
    const bytes = fs.readFileSync(await file.path());
    const samples = new Int16Array(bytes.buffer.slice(bytes.byteOffset + 44, bytes.byteOffset + bytes.length));
    const seconds = samples.length / 44100;
    const level = Math.sqrt(samples.reduce((s, v) => s + (v / 32768) ** 2, 0) / samples.length);
    const fine = seconds > 3 && seconds < 9 && level > 0.05;
    if (!fine) bad += 1;
    console.log(fine ? 'ok ' : 'BAD', `${seconds.toFixed(1)} s of speech in ${((Date.now() - began) / 1000).toFixed(1)} s, level ${level.toFixed(3)}:`, line);
    if (out) fs.writeFileSync(path.join(out, file.suggestedFilename()), bytes);
  }
} finally { await browser.close(); server.close(); }
process.exit(bad ? 1 : 0);
