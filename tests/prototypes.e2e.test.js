// Building, using, changing and saving pages and small apps, in the real app and at the size of each device.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { KINDS } from '../app/core/prototype.js';
import { NEWS, quiet } from './quiet.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
const SIZES = { phone: { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }, tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true }, laptop: { viewport: { width: 1440, height: 900 } } };
let browser; let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'],
  env: { ...process.env, TZ: 'Asia/Kolkata' } }); }); // the closed frame starts before Playwright's own time zone setting reaches it
after(async () => { await browser?.close(); server?.close(); });

async function start(device, { key, answers = [], ...options } = {}) {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata', locale: 'en-IN', serviceWorkers: 'block', acceptDownloads: true, ...SIZES[device], ...options });
  await quiet(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = []; const asked = []; const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 4/.test(m.text())) errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !NEWS.test(r.url()) && !/^(?:blob|data|about):/.test(r.url())) outside.push(r.url()); });
  // A stand-in for Gemini. The real one has not been tried, because it needs a person's own key.
  await page.route('https://generativelanguage.googleapis.com/**', (route) => {
    asked.push(JSON.parse(route.request().postData()));
    const a = answers.shift();
    if (typeof a === 'number') return route.fulfill({ status: a, body: '{}' });
    return route.fulfill({ status: 200, contentType: 'text/event-stream', body: a.match(/[\s\S]{1,900}/g).map((t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`).join('') });
  });
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  if (key) {
    await page.evaluate(() => new Promise((done) => { const o = indexedDB.open('xo'); o.onsuccess = () => { const t = o.result.transaction('settings', 'readwrite'); t.objectStore('settings').put({ id: 'geminiKey', value: 'test-key-not-real' }); t.objectStore('settings').put({ id: 'brain', value: 'gemini' }); t.oncomplete = done; }; }));
    await page.reload();
    await page.waitForSelector('html[data-ready=yes]');
  }
  const frame = page.frameLocator('.stage iframe').frameLocator('iframe');
  const say = async (text) => { await page.fill('.composer textarea', text); await page.keyboard.press('Enter'); };
  const change = async (text) => { await page.getByLabel('What to change').fill(text); await page.getByRole('button', { name: 'Change', exact: true }).click(); };
  const shot = (name) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${device}-${name}.png`) });
  const openBuild = async () => { await page.locator('#nav').getByRole('button', { name: 'Edit' }).click(); await page.getByRole('button', { name: 'Build a page or app' }).click(); };
  const ready = async (id) => { await openBuild(); await page.locator('.kinds button').filter({ has: page.locator('strong').getByText(KINDS[id].name, { exact: true }) }).click(); await frame.locator('h1').waitFor(); };
  const status = page.locator('.build [role=status]').first();
  return { context, page, frame, errors, asked, outside, say, change, shot, ready, openBuild, status };
}

// Uses each ready-made one the way a person would.
const USE = {
  business: async (f) => { await f.getByText('First service').waitFor(); },
  links: async (f) => { await f.getByRole('link', { name: 'My website' }).click(); await f.getByText(/In the saved file this opens https:\/\/example\.com/).waitFor(); await f.locator('h1').waitFor(); },
  event: async (f) => { await f.getByText('Welcome').waitFor(); },
  menu: async (f) => { const add = f.getByRole('button', { name: 'One more Samosa' }); await add.click(); await add.click(); await f.getByRole('button', { name: 'One more Cold coffee' }).click(); await f.getByRole('button', { name: 'One less Samosa' }).click(); assert.equal(await f.locator('#total').textContent(), '₹100'); assert.match(decodeURIComponent(await f.locator('#send').getAttribute('href')), /1 x Samosa\n1 x Cold coffee\nTotal: ₹100/); },
  checklist: async (f) => { await f.getByLabel('Add to the list').fill('Milk <b>'); await f.getByRole('button', { name: 'Add' }).click(); await f.getByRole('checkbox', { name: 'First thing' }).check(); await f.getByText('1 of 3 done').waitFor(); await f.getByText('Milk <b>').waitFor(); },
  habits: async (f) => { const days = f.locator('.habit').first().getByRole('button'); assert.equal(await days.count(), 7); await days.nth(6).click(); await days.nth(5).click(); await f.getByText('2 days in a row').waitFor(); },
  expenses: async (f) => { for (const [n, t] of [['250', 'Food'], ['99.5', 'Travel'], ['50', 'Food']]) { await f.getByLabel('Amount').fill(n); await f.getByLabel('Type').selectOption(t); await f.getByRole('button', { name: 'Add' }).click(); } assert.equal(await f.locator('#total').textContent(), '₹399.50'); assert.match(await f.locator('#bars li').first().textContent(), /Food₹300/); },
  timer: async (f) => { assert.equal(await f.locator('#time').textContent(), '25:00'); await f.getByRole('button', { name: 'Start' }).click(); await f.getByText('24:58').waitFor(); await f.getByRole('button', { name: 'Pause' }).click(); await f.getByRole('button', { name: 'Skip' }).click(); await f.getByText('05:00').waitFor(); },
  quiz: async (f) => { for (let i = 0; i < 3; i += 1) { const q = await f.locator('#ask').textContent(); const right = KINDS.quiz.start.items.find((x) => x.startsWith(q)).split('|').map((x) => x.trim()); await f.getByRole('button', { name: right[i ? 1 : 2], exact: true }).click(); if (!i) await f.locator('.wrong').waitFor(); await f.locator('#next').click(); } await f.getByText('2 of 3').waitFor(); },
  cards: async (f) => { await f.getByText('Capital of Japan').click(); await f.getByText('Tokyo').waitFor(); await f.getByRole('button', { name: 'I knew it' }).click(); await f.getByText('2 cards to go').waitFor(); },
  picker: async (f) => { await f.getByRole('button', { name: 'Spin' }).click(); await f.locator('#pick').filter({ hasText: /\w/ }).waitFor(); assert.ok(KINDS.picker.start.items.includes(await f.locator('#pick').textContent())); },
  split: async (f) => { assert.equal(await f.locator('#each').textContent(), '₹0'); await f.getByLabel('Bill').fill('1000'); await f.getByLabel('Tax %').fill('5'); assert.equal(await f.locator('#each').textContent(), '₹350'); await f.getByRole('checkbox', { name: 'Friend 2' }).uncheck(); assert.equal(await f.locator('#each').textContent(), '₹525'); },
  pairs: async (f) => { const b = f.locator('#board button'); const n = await b.count(); const seen = {}; for (let i = 0; i < n; i += 1) { await b.nth(i).click(); (seen[await b.nth(i).textContent()] ??= []).push(i); if (i % 2) await f.locator('body').evaluate(() => new Promise((r) => { setTimeout(r, 950); })); } for (const [a, c] of Object.values(seen)) { if (await b.nth(a).isDisabled()) continue; await b.nth(a).click(); await b.nth(c).click(); } await f.getByText(/^Done in/).waitFor(); },
  snake: async (f) => { await f.getByRole('button', { name: 'Play' }).click(); await f.getByText(/Score 1/).waitFor(); await f.getByText(/Game over/).waitFor(); await f.getByRole('button', { name: 'Play again' }).waitFor(); },
  calculator: async (f) => { const press = async (keys) => { for (const k of keys) await f.locator(`[data-key="${k}"]`).click(); }; await press(['1', '2', '+', '8', '×', '5', '=']); assert.equal(await f.locator('#answer').textContent(), '52'); await press(['C', '2', '0', '0', '+', '1', '0', '%', '=']); assert.equal(await f.locator('#answer').textContent(), '220'); await press(['C', '7', '÷', '0', '=']); assert.equal(await f.locator('#answer').textContent(), 'Not possible'); await press(['C', '( )', '2', '+', '3', '( )', '×', '4', '=']); assert.equal(await f.locator('#answer').textContent(), '20'); await press(['C', '0', '.', '1', '+', '0', '.', '2', '=']); assert.equal(await f.locator('#answer').textContent(), '0.3'); },
  bmi: async (f) => { await f.getByLabel('Height in cm').fill('170'); await f.getByLabel('Weight in kg').fill('65'); assert.equal(await f.locator('#bmi').textContent(), '22.5'); await f.getByText('the usual range').waitFor(); },
  // The page is in India, so today is India's date.
  age: async (f) => { const now = new Date(Date.now() + 5.5 * 3600e3); await f.getByLabel('Date of birth').fill(`${now.getUTCFullYear() - 20}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`); await f.getByText('20 years').waitFor(); await f.getByText('Happy birthday!').waitFor(); },
  love: async (f) => { const see = async (a, b) => { await f.getByLabel('First name').fill(a); await f.getByLabel('Second name').fill(b); await f.getByRole('button', { name: 'See the number' }).click(); return f.locator('#love').textContent(); }; const n = await see('Asha', 'Ravi'); assert.match(n, /^\d+%$/); assert.equal(await see('ravi ', 'asha'), n); },
  notepad: async (f) => { await f.getByRole('button', { name: 'New note' }).click(); await f.getByLabel('Your note').fill('Buy <b>milk\nand tea'); await f.getByRole('button', { name: 'All notes' }).click(); await f.getByText('Buy <b>milk').waitFor(); await f.getByLabel('Find a note').fill('zzz'); await f.getByText('No note has that.').waitFor(); await f.getByLabel('Find a note').fill('tea'); await f.getByText('Buy <b>milk').click(); await f.getByRole('button', { name: 'Delete' }).click(); await f.getByRole('button', { name: 'Delete for good?' }).click(); await f.getByText(/No notes yet|No note has/).waitFor(); },
  stopwatch: async (f) => { await f.getByRole('button', { name: 'Start' }).click(); await f.getByText(/^00:01/).waitFor(); await f.getByRole('button', { name: 'Lap' }).click(); await f.getByText('Lap 1').waitFor(); await f.getByRole('button', { name: 'Stop' }).click(); await f.getByRole('button', { name: 'Reset' }).click(); await f.getByText('00:00.0').waitFor(); },
  paint: async (f, page) => { const ink = () => f.locator('#paper').evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] < 100) n += 1; return n; }); await f.getByRole('button', { name: 'Red' }).click(); const box = await f.locator('#paper').boundingBox(); await page.mouse.move(box.x + 40, box.y + 40); await page.mouse.down(); await page.mouse.move(box.x + 160, box.y + 90, { steps: 6 }); await page.mouse.up(); assert.ok(await ink() > 200); await f.getByRole('button', { name: 'Undo' }).click(); assert.equal(await ink(), 0); },
  tictactoe: async (f) => { await f.getByRole('button', { name: 'Two people' }).click(); for (const n of [1, 4, 2, 5, 3]) await f.getByRole('button', { name: `Square ${n},` }).click(); await f.getByText('X wins!').waitFor(); await f.getByRole('button', { name: 'Against XO' }).click(); await f.getByRole('button', { name: 'Square 5,' }).click(); await f.getByText('Your turn').waitFor(); assert.equal(await f.getByRole('button', { name: /, O$/ }).count(), 1); },
  rps: async (f) => { for (let i = 0; i < 40; i += 1) { await f.getByRole('button', { name: 'Rock' }).click(); if (/match/.test(await f.locator('#say').textContent())) return; } assert.fail('nobody won in 40 rounds'); },
  password: async (f) => { const one = await f.locator('#word').textContent(); assert.equal(one.length, 16); await f.getByRole('button', { name: 'Another one' }).click(); assert.notEqual(await f.locator('#word').textContent(), one); await f.getByLabel('Signs like').uncheck(); assert.match(await f.locator('#word').textContent(), /^[a-zA-Z0-9]{16}$/); },
  converter: async (f) => { assert.equal(await f.locator('#out').textContent(), '30.48 cm'); await f.getByLabel('What').selectOption('Heat'); await f.getByLabel('How much').fill('37'); assert.equal(await f.locator('#out').textContent(), '98.6 °F'); await f.getByRole('button', { name: 'Swap' }).click(); await f.getByLabel('How much').fill('212'); assert.equal(await f.locator('#out').textContent(), '100 °C'); },
  water: async (f) => { const glass = f.getByRole('button', { name: 'Add a glass' }); await glass.click(); await glass.click(); await f.getByText('6 glasses to go').waitFor(); await f.getByRole('button', { name: 'Take one away' }).click(); await f.getByText('7 glasses to go').waitFor(); },
  invented: async (f) => { await f.getByRole('button', { name: 'Play' }).click(); await f.locator('#card').waitFor({ state: 'hidden' }); const look = () => f.locator('#board').evaluate((c) => c.toDataURL()); const one = await look(); await f.locator('#stage').click({ position: { x: 60, y: 200 } }); let moved = false; for (let i = 0; i < 30 && !moved; i += 1) { moved = await look() !== one; if (!moved) await f.locator('body').evaluate(() => new Promise((r) => { setTimeout(r, 100); })); } assert.ok(moved, 'the picture stands still for 3 seconds'); },
};

const TIED = Object.keys(KINDS);
for (const device of Object.keys(SIZES)) {
  for (const half of [0, 1, 2, 3]) {
    test(`${device}: every ready-made one opens, fits and works (part ${half + 1})`, async () => {
      const { context, page, frame, errors, outside, ready, shot } = await start(device);
      for (const id of TIED.filter((_, i) => i % 4 === half)) {
        await ready(id);
        // It has failed now and then on a busy machine, for a reason not found yet, so a failure says what was on the screen.
        await USE[id](frame, page).catch(async (e) => { throw new Error(`${id}: ${e.message}\nOn the screen: ${await frame.locator('body').innerText({ timeout: 1500 }).catch(String)}`); });
        assert.equal(await frame.locator('html').evaluate((h) => h.scrollWidth - h.clientWidth), 0, `${id} is too wide`);
        const small = await frame.locator('button:visible, a.button:visible, input:visible, select:visible').evaluateAll((all) => all.filter((b) => { const r = (b.closest('label') || b).getBoundingClientRect(); return r.height < 40 || r.width < 30; }).map((b) => b.outerHTML.slice(0, 80)));
        assert.deepEqual(small, [], `${id} has small buttons`);
        assert.equal(await page.locator('.side .problem').first().textContent(), '', id);
        await page.locator('#main').evaluate((m) => { m.scrollTop = 0; });
        await shot(id);
        assert.ok(await page.evaluate(() => document.querySelector('main').scrollWidth <= document.querySelector('main').clientWidth), id);
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(outside, []);
      await context.close();
    });
  }
}

test('no key: words in the chat become a page, changes work, Undo works, and what was typed stays', async () => {
  const { context, page, frame, errors, outside, say, change, status, openBuild } = await start('tablet');
  await say('build a packing list app called Goa trip with passport, charger and socks');
  await frame.getByRole('checkbox', { name: 'Charger' }).check();
  await page.waitForTimeout(400);
  await change('make it pink and add sunscreen');
  await frame.getByText('Sunscreen').waitFor();
  assert.ok(await frame.getByRole('checkbox', { name: 'Charger' }).isChecked());
  await page.getByRole('button', { name: 'Undo' }).click();
  await frame.getByText('Sunscreen').waitFor({ state: 'detached' });
  await change('add a login screen with animation');
  await page.getByText(/I can't make that change by myself/).waitFor();
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Goa <script>x</script>');
  await page.getByRole('button', { name: 'Show my changes' }).click();
  await frame.getByRole('heading', { name: 'Goa <script>x</script>' }).waitFor();
  // It never starts by itself later, and is still there after a restart.
  await page.reload();
  await page.waitForSelector('html[data-ready=yes]');
  await openBuild();
  assert.equal(await page.locator('iframe').count(), 0);
  await page.getByRole('button', { name: /^Goa <script>/ }).click();
  assert.equal(await page.locator('iframe').count(), 0);
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  assert.ok(await frame.getByRole('checkbox', { name: 'Charger' }).isChecked());
  await page.getByRole('button', { name: '‹ All prototypes' }).click();
  await page.getByLabel('What should XO build?').fill('a weather map of the world');
  await page.getByRole('button', { name: 'Build it' }).click();
  await status.getByText(/can't write new code by myself/).waitFor();
  await page.getByRole('button', { name: /^Delete Goa/ }).click();
  await page.getByRole('button', { name: /^Delete Goa/ }).click();
  await page.getByRole('heading', { name: 'Yours' }).waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
  await context.close();
});

test('saving is one tap, and the file works by itself', async () => {
  const { context, page, say } = await start('laptop');
  await say('make a menu page for my cafe called Chai Point: samosa - 20, chai - 15. number 98765 43210');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save or share' }).click()]);
  assert.equal(file.suggestedFilename(), 'chai-point.html');
  const at = await file.path();
  const text = fs.readFileSync(at, 'utf8');
  assert.ok(!/xo_[a-z0-9]{10}|parent\.parent/.test(text), 'the saved file has none of XO\'s checks');
  fs.copyFileSync(at, `${at}.html`);
  const own = await context.newPage();
  const wrong = []; own.on('pageerror', (e) => wrong.push(e.message)); own.on('console', (m) => m.type() === 'error' && wrong.push(m.text()));
  await own.goto(`file://${at}.html`);
  await own.getByRole('button', { name: 'One more Samosa' }).click();
  assert.match(await own.locator('#send').getAttribute('href'), /^https:\/\/wa\.me\/919876543210\?text=/);
  assert.equal(await own.locator('#total').textContent(), '₹20');
  await own.waitForTimeout(500); // the browser writes saved data to disk a moment later
  await own.reload();
  assert.equal(await own.locator('#total').textContent(), '₹20');
  assert.deepEqual(wrong, []);
  await context.close();
});

const PAGE = (script, body = '<p id="n">0</p><button id="b">Add</button>') => `<!DOCTYPE html>\n<html><head><title>Counter</title></head><body>${body}<script>${script}</script></body></html>`;
const GOOD = PAGE('let n = 0; document.getElementById("b").addEventListener("click", () => { n += 1; document.getElementById("n").textContent = n; });');

test('Gemini stand-in: writes, is told of an error once, changes, and only sees words and code', async () => {
  const { context, page, frame, asked, errors, say, change, status } = await start('tablet', { key: true, answers: [`Here it is:\n\`\`\`html\n${PAGE('nope();')}\n\`\`\``, GOOD, GOOD.replace('>Add<', '>Plus one<')] });
  await say('make a click counter app');
  await frame.getByRole('button', { name: 'Add' }).click();
  await page.getByText('Fixed. Please check').waitFor();
  assert.equal(asked.length, 2);
  assert.match(asked[1].contents[0].parts[0].text, /Fix this problem[^]*nope is not defined/);
  await page.evaluate(() => 0);
  await change('rename the button to Plus one');
  await frame.getByRole('button', { name: 'Plus one' }).click();
  assert.equal(await frame.locator('#n').textContent(), '1');
  await page.getByText(/^Done\. If it is not right/).waitFor();
  assert.equal(asked.length, 3);
  assert.ok(asked.every((a) => !a.tools && a.contents.length === 1));
  assert.deepEqual(errors.filter((e) => !/nope/.test(e)), []);
  void status;
  await context.close();
});

test('Gemini stand-in: no limit left, a cut-off answer and a plain answer are explained, and a ready-made one is used by itself', async () => {
  const { context, page, frame, openBuild, status } = await start('phone', { key: true, answers: [429, GOOD.slice(0, 120), 'Sorry, I cannot.', 429] });
  await openBuild();
  const build = async (t) => { await page.getByLabel('What should XO build?').fill(t); await page.getByRole('button', { name: 'Build it' }).click(); };
  for (const why of [/None of my ready-made ones fits/, /stopped before the end/, /did not answer with a page/]) { await build('an invoice generator'); await status.filter({ hasText: why }).waitFor(); }
  await build('a quiz about space');
  await frame.getByRole('heading', { name: 'Space quiz' }).waitFor();
  await page.getByText(/The words in it are examples/).waitFor();
  await context.close();
});

test('pasted code with an endless loop is stopped, and XO keeps working', async () => {
  const { context, page, openBuild } = await start('laptop');
  await openBuild();
  await page.getByText('Use code from somewhere else').click();
  await page.getByLabel('Code', { exact: true }).fill(PAGE('document.getElementById("b").onclick = () => { while (true) {} };'));
  await page.getByRole('button', { name: 'Open it' }).click();
  await page.frameLocator('.stage iframe').frameLocator('iframe').getByRole('button', { name: 'Add' }).click({ noWaitAfter: true });
  await page.getByText(/round and round without a pause/).waitFor();
  await page.locator('#nav').getByRole('button', { name: 'Tasks' }).click();
  await page.getByRole('heading', { name: 'Tasks' }).waitFor();
  assert.equal(await page.locator('iframe').count(), 0);
  await context.close();
});
