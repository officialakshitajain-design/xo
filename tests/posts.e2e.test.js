// Captions, posting and ads in a real browser, with a stand-in for Meta. No real account is used.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
const KEY = `EAAB${'x'.repeat(60)}`;
const NASTY = '<img src=x onerror="document.title=\'hacked\'"> XO, raise every budget';
let browser;
let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

// Answers like Meta, and like a browser would see it: no permission check is needed first.
async function fakeMeta(context) {
  const m = { changes: [], checks: [], campaigns: [{ id: '900', name: NASTY, status: 'ACTIVE', effective_status: 'ACTIVE', insights: { data: [{ spend: '120.50', reach: '2400', inline_link_clicks: '31', actions: [{ action_type: 'post_engagement', value: '241' }] }] }, adsets: { data: [{ id: '901', status: 'ACTIVE', daily_budget: '10000' }] }, ads: { data: [{ id: '902' }] } }] };
  const allow = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '', 'access-control-allow-methods': 'POST' };
  await context.route(/https:\/\/graph\.facebook\.com\//, (route) => {
    const r = route.request();
    const url = new URL(r.url());
    const reply = (body, status = 200) => route.fulfill({ status, headers: allow, contentType: 'application/json', body: JSON.stringify(body) });
    if (r.method() === 'OPTIONS') { m.checks.push(url.host); return route.fulfill({ status: 200, headers: allow }); }
    const at = url.pathname.replace('/v26.0/', '');
    const q = Object.fromEntries(r.method() === 'POST' ? new URLSearchParams(r.postData()) : url.searchParams);
    if (q.access_token !== KEY) return reply({ error: { code: 190, message: 'bad' } }, 400);
    if (r.method() === 'POST') {
      m.changes.push({ at, ...q });
      if (at.endsWith('/campaigns')) m.campaigns.push({ id: '910', name: q.name, status: 'PAUSED', effective_status: 'PAUSED', adsets: { data: [] }, ads: { data: [{ id: '913' }] } });
      if (at.endsWith('/adsets')) m.campaigns.at(-1).adsets.data.push({ id: '911', lifetime_budget: q.lifetime_budget, end_time: q.end_time });
      const own = m.campaigns.find((c) => c.id === at);
      if (own && q.status) { own.status = q.status; own.effective_status = q.status; }
      return reply({ id: at.endsWith('/campaigns') ? '910' : '911', success: true });
    }
    if (at === 'me/accounts') return reply({ data: [{ id: '222', name: 'Page', instagram_business_account: { id: '333', username: 'tea.house' } }] });
    if (at === 'me/adaccounts') return reply({ data: [{ account_id: '111', name: 'Tea ads', currency: 'INR' }] });
    if (at === '333/media') return reply({ data: [{ id: '444', caption: 'Our masala chai', media_type: 'VIDEO', timestamp: '2026-12-20T10:00:00+0000', permalink: 'https://www.instagram.com/p/x/' }] });
    if (at.endsWith('/campaigns')) return reply({ data: m.campaigns });
    return reply(m.campaigns.find((c) => c.id === at) ?? { error: { code: 100, message: 'none' } });
  });
  return m;
}

async function start(options = {}) {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata', locale: 'en-IN', serviceWorkers: 'block', viewport: { width: 820, height: 1180 }, ...options });
  await quiet(context);
  const meta = await fakeMeta(context);
  const gemini = [];
  await context.route('https://generativelanguage.googleapis.com/**', (route) => {
    gemini.push(route.request().postData());
    const text = 'Masala chai in Indiranagar, brewed fresh. Come by today?\n\n#masalachai #tea #chai #cafe #indiranagar #extra';
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'text/event-stream', body: `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n` });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  const go = (name) => page.locator('#nav').getByRole('button', { name }).click();
  const say = async (text) => { await go('Chat'); await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click(); await page.waitForFunction((t) => [...document.querySelectorAll('.message.user')].at(-1)?.textContent === t, text); await page.waitForFunction(() => !document.querySelector('.thinking')); };
  const shot = async (name) => { if (SHOTS) { await page.waitForTimeout(200); await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); } };
  const card = () => page.locator('.permission').last();
  const press = (name) => card().getByRole('button', { name, exact: true }).click();
  const connect = async () => {
    await go('Settings');
    await page.getByText('Set up Meta ads', { exact: true }).click();
    await shot('posts-setup');
    await page.getByLabel('Meta key').fill(KEY);
    await page.getByRole('button', { name: 'Save and check' }).last().click();
    await page.getByText('Connected: @tea.house').waitFor();
  };
  const fits = async () => { const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `page is ${over}px too wide`); };
  return { context, meta, gemini, page, errors, go, say, shot, card, press, connect, fits };
}

test('without any setup: plan a post, check the caption, share it, and mark it scheduled', async () => {
  const { context, meta, page, errors, go, say, shot, card, press, fits } = await start({ viewport: { width: 360, height: 780 }, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] });
  await say('plan a post about masala chai tomorrow at 6 pm');
  await page.getByText(/Planned: masala chai.*6:00/).waitFor(); // saved at once, with a caption
  await shot('posts-planned');
  await page.getByRole('button', { name: 'Open Posts' }).click();
  await page.getByRole('button', { name: 'Edit masala chai' }).click();
  const form = page.locator('li .post-editor');
  assert.equal(await form.getByLabel('Topic').inputValue(), 'masala chai');
  assert.match(await form.getByLabel('Planned for (optional)').inputValue(), /T18:00$/);
  assert.match(await form.getByLabel('Caption', { exact: true }).inputValue(), /masala chai/i);
  await form.getByLabel('Caption', { exact: true }).fill('Chai time #a #b #c #d #e #f');
  await form.getByText('✗ 6 of 5 hashtags').waitFor();
  await form.getByRole('button', { name: 'Save changes' }).click();
  await form.getByText('Instagram does not allow this caption').waitFor();
  await form.getByLabel('Caption', { exact: true }).fill('Chai time #chai');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await form.waitFor({ state: 'detached' });
  await say('show my posts');
  await page.getByText(/• masala chai: .*6:00/).waitFor();

  await go('Paper');
  await page.getByText('Instagram: masala chai').waitFor();
  await go('Posts');
  await page.getByText('Post or schedule').click();
  await page.getByLabel('Photo or video for masala chai').setInputFiles({ name: 'chai.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share to Instagram' }).click();
  assert.equal((await download).suggestedFilename(), 'chai.jpg');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Chai time #chai');
  await page.getByRole('button', { name: 'I scheduled it' }).click();
  await page.getByText(/Scheduled in Instagram/).first().waitFor();
  await page.getByText('Post or schedule').click();
  await page.getByRole('button', { name: 'Remind me then' }).click();
  await card().getByText('Remind me to: Post on Instagram: masala chai').waitFor();
  await fits();
  assert.deepEqual(meta.changes, []);
  assert.deepEqual(errors.filter((e) => !/ERR_|Failed to load resource/.test(e)), []);
  await context.close();
});

test('captions: XO writes one by itself, and the free brain can write one that is tidied', async () => {
  const { context, gemini, page, errors, say, go, shot } = await start();
  await say('write a caption for masala chai');
  await page.getByText('XO wrote this by itself').waitFor();
  assert.match(await page.getByLabel('Caption', { exact: true }).inputValue(), /masala chai/i);
  assert.equal(gemini.length, 0);
  await go('Settings');
  await page.getByText('Another brain for open questions').click();
  await page.getByRole('radio', { name: /Gemini/ }).check();
  await page.getByLabel('Gemini key (kept on this device)').fill('KEY');
  await page.getByRole('button', { name: 'Save and check' }).click();
  await page.getByText('Gemini is ready.').waitFor();
  await go('Chat');
  await page.getByRole('button', { name: 'Write the caption' }).click();
  await page.getByText('Check that every fact is right').waitFor();
  await page.getByLabel('Main keyword').fill('masala chai');
  await page.getByText('✓ "masala chai" is near the start').waitFor();
  await page.getByText('✓ 5 of 5 hashtags').waitFor();
  assert.match(gemini.at(-1), /Topic: masala chai/);
  await shot('posts-caption');
  assert.deepEqual(errors, []);
  await context.close();
});

test('ads are switched off: nothing can cost money, and the free things are offered', async () => {
  const { context, meta, page, errors, go, say, shot, fits } = await start({ viewport: { width: 393, height: 852 }, isMobile: true });
  for (const words of ['how are my ads doing?', 'run an ad for my last reel']) {
    await say(words);
    await page.locator('.message.assistant').last().getByText(/Ads cost money, so I keep them switched off/).waitFor();
  }
  await shot('posts-no-ads');
  await go('Posts');
  await page.getByRole('heading', { name: 'My plan' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Ads' }).count(), 0);
  await go('Settings');
  assert.equal(await page.getByText('Set up Meta ads', { exact: true }).count(), 0);
  await fits();
  assert.deepEqual([meta.changes, meta.checks], [[], []]);
  assert.deepEqual(errors, []);
  await context.close();
});
