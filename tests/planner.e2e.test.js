// Planning in a real browser: saved at once, shown, changed, undone, with and without a stand-in for Google.
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { quiet } from './quiet.js';
import { serve } from './serve.js';

const SHOTS = process.env.SHOTS;
let browser;
let server;
before(async () => { server = await serve(); browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }); });
after(async () => { await browser?.close(); server?.close(); });

const allow = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type,if-match', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE' };
const NOW = '2026-12-29T11:00:00+05:30';

// Keeps events the way Google does: the id is XO's, a second one with the same id is refused.
async function fakeGoogle(context) {
  const g = { events: new Map([['meet1', { id: 'meet1', etag: '"1"', status: 'confirmed', summary: 'Secret meeting', start: { dateTime: '2026-12-30T10:00:00+05:30' }, end: { dateTime: '2026-12-30T12:00:00+05:30' } }]]), drop: 0 };
  await context.route('https://accounts.google.com/**', (route) => {
    const q = new URL(route.request().url()).searchParams;
    g.scope = q.get('scope');
    return route.fulfill({ contentType: 'text/html', body: `<a href="${q.get('redirect_uri')}?state=${encodeURIComponent(q.get('state'))}&code=C">Continue</a>` });
  });
  await context.route(/https:\/\/(oauth2|www)\.googleapis\.com\//, (route) => {
    const r = route.request();
    const reply = (status, body) => route.fulfill({ status, headers: allow, contentType: 'application/json', body: status === 204 ? '' : JSON.stringify(body) });
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: allow });
    const url = new URL(r.url());
    if (url.pathname === '/token') return reply(200, { access_token: 'ACCESS', refresh_token: 'REFRESH', expires_in: 3600, scope: g.scope });
    const id = url.pathname.split('/events/')[1];
    if (r.method() === 'GET') return id ? (g.events.has(id) ? reply(200, g.events.get(id)) : reply(404, {})) : reply(200, { items: [...g.events.values()] });
    if (r.method() === 'DELETE') { g.events.delete(id); return reply(204); }
    const body = r.postDataJSON();
    if (g.events.has(body.id)) return reply(409, {});
    g.events.set(body.id, { ...body, etag: '"9"', status: 'confirmed' });
    if (g.drop) { g.drop -= 1; return route.abort(); } // saved, but the answer never arrives
    return reply(200, body);
  });
  return g;
}

async function start(options = {}) {
  const context = await browser.newContext({ viewport: { width: 393, height: 753 }, isMobile: true, hasTouch: true, timezoneId: 'Asia/Kolkata', ...options });
  await quiet(context);
  const google = await fakeGoogle(context);
  const page = await context.newPage();
  await page.clock.install({ time: new Date(NOW) });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const ready = () => page.waitForSelector('html[data-ready=yes]');
  await page.goto(`${server.url}/xo/`);
  await ready();
  const go = (name) => page.locator('#nav').getByRole('button', { name }).click();
  const say = async (text) => { await go('Chat'); await page.getByLabel('Message to XO').fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click(); await page.waitForFunction((t) => [...document.querySelectorAll('.message.user')].at(-1)?.textContent === t, text); await page.waitForFunction(() => !document.querySelector('.thinking')); };
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
  const connect = async () => {
    await go('Settings');
    await page.getByText('Set up Google').click();
    await page.getByLabel('Client ID').fill('123-abc.apps.googleusercontent.com');
    await page.getByLabel('Client secret').fill('CLIENT-SECRET');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Connect Google Calendar' }).click();
    await page.getByRole('link', { name: 'Continue' }).click();
    await ready();
  };
  const plan = () => page.locator('.plan').last();
  return { context, google, page, errors, go, say, shot, connect, ready, plan };
}
const planned = (g) => [...g.events.values()].filter((e) => e.id !== 'meet1').map((e) => [e.summary, new Date(e.start.dateTime).toISOString()]).sort((a, b) => (a[1] < b[1] ? -1 : 1));

test('without Google: a spoken Hindi plan is saved in Tasks at once, survives a restart, and can be changed and undone', async () => {
  const { context, page, errors, go, say, shot, ready, plan } = await start();
  await say('मेरा आज का दिन प्लान कर दो जिम 1 घंटा रील एडिट करनी है दो घंटे और मम्मी को कॉल करना है');
  await plan().getByText('रील एडिट').waitFor();
  assert.equal(await page.locator('.permission').count(), 0, 'nothing to confirm');
  assert.equal(await plan().locator('li').count(), 3);
  await shot('plan-hindi');
  await go('Tasks');
  await page.locator('li', { hasText: 'जिम' }).waitFor();
  assert.match(await page.locator('li', { hasText: 'जिम' }).textContent(), /11:15/);
  await shot('plan-tasks');
  await page.reload();
  await ready();
  await go('Chat');
  await plan().getByRole('button', { name: /Change जिम/ }).click();
  await plan().getByLabel('Starts').fill('2026-12-29T18:30');
  await shot('plan-change');
  await plan().getByRole('button', { name: 'Save' }).click();
  await plan().getByText('6:30 pm to 7:30 pm').waitFor();
  await plan().getByRole('button', { name: 'Undo the plan' }).click();
  await page.getByText('The plan was taken out.').waitFor();
  await go('Tasks');
  await page.getByText('Nothing open').waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('existing tasks keep their place: a plan gives them a time, and Undo takes only the time away', async () => {
  const { context, page, errors, go, say, plan } = await start();
  await say('add task edit reel 2 hours');
  await say('plan my day');
  await plan().getByText(/11:15 am to 1:15 pm|2:00 pm to 4:00 pm/).waitFor();
  await plan().getByRole('button', { name: 'Undo the plan' }).click();
  await page.getByText('The plan was taken out.').waitFor();
  await go('Tasks');
  await page.getByText('edit reel 2 hours').waitFor();
  assert.ok(!/am|pm/.test(await page.locator('li', { hasText: 'edit reel' }).locator('label').textContent()));
  assert.deepEqual(errors, []);
  await context.close();
});

test('with Google: fits around the calendar, adds once even when the connection drops, and Undo leaves the person\'s own events', async () => {
  const { context, google, page, errors, say, shot, connect, plan } = await start();
  await connect();
  google.drop = 1;
  await say('plan my day tomorrow: gym 1 hour, edit reel 2 hours, dentist at 5 pm');
  await page.getByText('It fits around 1 thing already in your calendar.').waitFor();
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByText('Your Google Calendar is up to date').waitFor();
  await shot('plan-google');
  assert.deepEqual(planned(google).map(([t]) => t).sort(), ['Dentist', 'Edit reel', 'Gym']);
  assert.ok(planned(google).every(([, w]) => new Date(w) >= new Date('2026-12-30T12:10:00+05:30') || new Date(w) <= new Date('2026-12-30T08:50:00+05:30')));

  await plan().getByRole('button', { name: /Change Gym/ }).click();
  await plan().getByLabel('Starts').fill('2026-12-30T19:00');
  await plan().getByRole('button', { name: 'Save' }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.plan .asks')].some((a) => /up to date/.test(a.textContent)));
  assert.deepEqual(planned(google).filter(([t]) => t === 'Gym'), [['Gym', '2026-12-30T13:30:00.000Z']]);

  await say('plan my day tomorrow: read 30 minutes');
  await page.waitForFunction(() => document.querySelectorAll('.plan').length === 2);
  await page.waitForTimeout(300);
  const at = new Date(planned(google).find(([t]) => t === 'Read')[1]);
  for (const [t, w] of planned(google)) if (t !== 'Read') assert.ok(Math.abs(new Date(w) - at) >= 40 * 60000, `Read is on top of ${t}`);

  await page.locator('.plan').first().getByRole('button', { name: 'Undo the plan' }).click();
  await page.getByText('The plan was taken out.').waitFor();
  await page.waitForFunction(() => /up to date/.test(document.querySelector('.plan .asks')?.textContent ?? ''));
  assert.deepEqual([...google.events.values()].map((e) => e.summary).sort(), ['Read', 'Secret meeting']);

  // What was read stays on the screen: nothing saved on the device names the meeting.
  const saved = await page.evaluate(async () => {
    const out = [];
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); });
      for (const s of db.objectStoreNames) out.push(await new Promise((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(JSON.stringify(r.result)); }));
      db.close();
    }
    return out.join('') + JSON.stringify(localStorage);
  });
  assert.ok(saved.includes('Read'));
  assert.ok(!saved.includes('Secret meeting'));
  await say('when am I free tomorrow');
  await page.getByText('You are free, between 9 am and 9 pm').waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});
