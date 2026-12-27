// The Instagram profile check in a real browser, with the real text reader. The profiles in the pictures are made up.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { NEWS, quiet } from './quiet.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
const picture = (name) => path.join(import.meta.dirname, 'fixtures', `profile-${name}.jpg`);
let browser;
let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

async function start(viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block', deviceScaleFactor: 2 });
  await quiet(context);
  const page = await context.newPage();
  const errors = [];
  const asked = [];
  page.on('pageerror', (e) => errors.push(e.message));
  context.on('request', (r) => { if (!r.url().startsWith(server.url) && !/^(?:blob|data):/.test(r.url()) && !NEWS.test(r.url())) asked.push(r.url()); });
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  const say = async (text) => { await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click(); };
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page is too wide');
  const shot = async (name) => { if (!SHOTS) return; await page.setViewportSize({ ...viewport, height: 2600 }); await page.locator('.profile-report, .profile-card').last().screenshot({ path: path.join(SHOTS, `${name}.png`) }); await page.setViewportSize(viewport); };
  return { context, page, errors, asked, say, fits, shot };
}

for (const [device, viewport, name] of [['phone', { width: 393, height: 852 }, 'olddark'], ['tablet', { width: 820, height: 1180 }, 'newphone'], ['laptop', { width: 1440, height: 900 }, 'web']]) {
  test(`${device}: a screenshot becomes a report, and nothing is sent`, async () => {
    const { context, page, errors, asked, say, fits, shot } = await start(viewport);
    await say('audit any insta profile');
    const card = page.locator('.profile-card');
    await card.getByText('Check an Instagram profile').waitFor();
    await fits();
    await shot(`${device}-profile-card`);
    await card.locator('input[type=file]').setInputFiles(picture(name));
    const report = page.locator('.profile-report');
    await report.waitFor({ timeout: 30000 });
    const text = await report.innerText();
    if (name === 'olddark') for (const part of ['@riya_clicks_2847', 'The name "Riya" only repeats the username', 'There are only 7 posts', 'It follows 7,214 accounts', 'I see no link']) assert.ok(text.includes(part), part);
    if (name === 'newphone') for (const part of ['@meethi.bakes', 'nothing to fix', 'Not checked']) assert.ok(text.includes(part), part);
    if (name === 'web') assert.ok(text.includes('@studio.kavya') && !text.includes('I see no link'));
    await fits();

    // Saying what it is about changes the report at once.
    await report.getByLabel(/^What is this profile about/).fill('candid wedding photos');
    await report.getByText(/does not say what/).first().waitFor();
    await shot(`${device}-profile-report`);
    assert.deepEqual(asked, []);
    assert.deepEqual(errors, []);
    // The chat keeps only the count, not the bio.
    await page.reload();
    await page.waitForSelector('html[data-ready=yes]');
    const chat = await page.locator('.feed').innerText();
    assert.match(chat, /I checked @/);
    assert.ok(!/Living life|Kothrud|Bengaluru/.test(chat));
    await context.close();
  });
}

test('a mistake in the reading can be corrected, and a wrong picture is explained', async () => {
  const { context, page, errors, say } = await start({ width: 393, height: 852 });
  await say('mera insta profile check karo');
  const card = page.locator('.profile-card');
  await card.locator('input[type=file]').setInputFiles(path.join(import.meta.dirname, '../app/icons/icon-192.png'));
  await card.getByText(/could not find the followers count/).waitFor({ timeout: 30000 });
  await card.locator('input[type=file]').setInputFiles(picture('mine'));
  const report = page.locator('.profile-report');
  await report.getByText('I see no link').waitFor({ timeout: 30000 });
  await report.getByText(/^What I read/).click();
  assert.equal(await report.getByLabel('Followers').inputValue(), '2,10,000');
  await report.getByLabel('Link', { exact: true }).fill('ashadraws.example.com');
  await report.getByText('I see no link').waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
  await context.close();
});

test('typing the details works without a picture', async () => {
  const { context, page, say } = await start({ width: 393, height: 852 });
  await say('audit @riya on instagram');
  assert.equal(await page.getByRole('link', { name: 'Open @riya on Instagram' }).getAttribute('href'), 'https://www.instagram.com/riya/');
  await page.getByRole('button', { name: 'Type it instead' }).click();
  const report = page.locator('.profile-report');
  await report.getByLabel('Name in bold').fill('Riya');
  await report.getByLabel('Posts', { exact: true }).fill('3');
  await report.getByText('There are only 3 posts').waitFor();
  await context.close();
});

test('an account connected to Meta needs no picture', async () => {
  const { context, page, say } = await start({ width: 393, height: 852 });
  await context.route('https://graph.facebook.com/**', (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: route.request().url().includes('business_discovery')
    ? { business_discovery: { biography: 'Big stories', website: 'https://example.com', followers_count: 900, media_count: 50 } }
    : route.request().url().includes('adaccounts') ? { data: [] } : { data: [{ id: '1', name: 'P', instagram_business_account: { id: '17', username: 'aks' } }] } }));
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.evaluate(async () => { const { openStore } = await import('./adapters/store.js'); await (await openStore()).set('metaAccount', { key: 'k'.repeat(50), instagram: [{ id: '17', page: '1', username: 'aks' }], ads: [], useInstagram: '17', useAds: '' }); });
  await page.getByRole('button', { name: 'Chat', exact: true }).click();
  await say('audit @stories on instagram');
  await page.locator('.profile-report').getByText('@stories').waitFor();
  assert.ok(!(await page.locator('.profile-report').innerText()).includes('I see no link'));
  await context.close();
});

test('it still reads a screenshot with no internet, once it has read one', async () => {
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 } }); // with the service worker, as on a real device
  await quiet(context);
  const page = await context.newPage();
  await page.goto(`${server.url}/xo/`);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await page.reload();
  const read = async (name) => {
    await page.waitForSelector('html[data-ready=yes]');
    await page.getByLabel('Message to XO').fill('audit any insta profile');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.locator('.profile-card input[type=file]').setInputFiles(picture(name));
    await page.locator('.profile-report').waitFor({ timeout: 30000 });
    return page.locator('.profile-report h3').innerText();
  };
  assert.equal(await read('web'), '@studio.kavya');
  await context.setOffline(true);
  await page.reload();
  assert.equal(await read('mine'), '@asha.draws');
  await context.close();
});
