// Captions, the plan, ad money and the Meta adapter, with a stand-in for Meta.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIONS, checkAction, describeAction, toolList } from '../app/core/actions.js';
import { needsBrain } from '../app/core/agent.js';
import { adParts, canStart, money, readAmount, readCampaign, toCoins } from '../app/core/ads.js';
import { captionRequest, checkCaption, plannedPosts, readPostCommand, tidyCaption } from '../app/core/posts.js';
import { gatherPlans } from '../app/core/paper.js';
import { createMeta } from '../app/adapters/meta.js';
import * as everyday from './everyday.js';
import * as fresh from './everyday-fresh.js';

const NOW = new Date(2026, 11, 24, 12, 0); // a Thursday
const KEY = `EAAB${'x'.repeat(60)}`;

test('sentences: captions, plans, lists and ads', () => {
  assert.deepEqual(readPostCommand('write a caption for my cafe reel', NOW), { type: 'post_draft', write: true, draft: { text: 'my cafe reel' } });
  assert.equal(readPostCommand('Hey XO, please give me an SEO Instagram caption about home baking', NOW).draft.text, 'home baking');
  assert.deepEqual(readPostCommand('plan a post about monsoon skincare on Friday at 6 pm', NOW), { type: 'post_draft', write: false, draft: { text: 'monsoon skincare', when: new Date(2026, 11, 25, 18).toISOString() } });
  assert.equal(readPostCommand('schedule a reel tomorrow at 9 am about chai', NOW).draft.text, 'chai');
  assert.equal(readPostCommand('schedule an instagram post', NOW).draft.when, null);
  for (const t of ['show my posts', 'my planned posts', 'what posts are planned?']) assert.equal(readPostCommand(t, NOW)?.type, 'post_list', t);
  for (const t of ['how are my ads doing?', 'show me my campaigns', 'run an ad on Instagram', 'boost my last post']) assert.equal(readPostCommand(t, NOW)?.type, 'ads', t);
  for (const t of ['write a linkedin post about my project', 'write a caption for my YouTube video', 'post office near me', 'what is a caption', 'open Instagram', 'schedule a meeting tomorrow', 'ask ChatGPT to write a caption for my beach photo']) assert.equal(readPostCommand(t, NOW), null, t);
  assert.equal(needsBrain('write a caption for my cafe reel'), true);
  assert.equal(needsBrain('show my posts'), false);
  assert.equal(needsBrain('plan a post about tea on Friday at 6 pm'), false);
});

test('sentences: everyday requests are left alone', () => {
  const said = JSON.stringify([everyday, fresh].map((m) => Object.values(m))).match(/"(?:[^"\\]|\\.)+"/g).map((s) => JSON.parse(s));
  assert.ok(said.length > 100);
  assert.deepEqual(said.filter((s) => readPostCommand(s, NOW)), []);
});

test('captions: the limits, and tidying what a brain writes', () => {
  const failing = (t, k) => checkCaption(t, k).filter((r) => !r.ok).map((r) => r.text);
  assert.deepEqual(failing('Best filter coffee in town. #a #b #c #d #e', 'filter coffee'), []);
  assert.deepEqual(failing('#a #b #c #d #e #चाय'), ['6 of 5 hashtags']);
  assert.equal(failing('x'.repeat(2201)).length, 1);
  assert.equal(failing(`${'x'.repeat(130)} coffee`, 'coffee').length, 1);
  assert.equal(tidyCaption('**Caption:** "Good **tea** today.\n\n#one #two #three #four #five #six #seven"'), 'Good tea today.\n\n#one #two #three #four #five');
  assert.ok(tidyCaption('word '.repeat(600)).length <= 2200);
  assert.ok(!JSON.stringify(captionRequest({ topic: 'tea' })).includes('Main keyword:'));
});

test('plan: listed soonest first, with a range for the newspaper', () => {
  const row = (id, when, state = 'planned') => ({ id, type: 'post', text: id, caption: '', when, state });
  const rows = [row('none', null), row('late', '2026-12-26T10:00:00.000Z'), row('soon', '2026-12-25T10:00:00.000Z', 'scheduled'), row('done', '2026-12-25T09:00:00.000Z', 'posted'), { id: 'f', type: 'fact', text: 'x' }];
  assert.deepEqual(plannedPosts(rows).map((p) => p.id), ['soon', 'late', 'none']);
  assert.deepEqual(plannedPosts(rows, new Date('2026-12-25T00:00:00Z'), new Date('2026-12-26T00:00:00Z')), [{ id: 'soon', title: 'soon', caption: '', when: '2026-12-25T10:00:00.000Z', state: 'scheduled' }]);
});

test('plan: planned posts are in the daily newspaper', () => {
  const p = gatherPlans({ posts: [{ title: 'Chai', when: new Date(2026, 11, 24, 18).toISOString(), state: 'planned' }, { title: 'Tea', when: new Date(2026, 11, 26, 18).toISOString(), state: 'scheduled' }] }, NOW);
  assert.deepEqual([p.today[0].title, p.today[0].from, p.week[0].from], ['Instagram: Chai', 'Planned post', 'Scheduled in Instagram']);
});

test('money: rupees and paise, and currencies without small coins', () => {
  assert.equal(toCoins('500.50', 'INR'), 50050);
  assert.equal(toCoins('500', 'JPY'), 500);
  assert.equal(money(150000, 'INR'), '₹1,50,000');
  assert.equal(readAmount('1,500', 'INR'), '1500');
  for (const v of ['', '0', '-5', '1e5', '5.555', 'abc', 'Infinity']) assert.throws(() => readAmount(v, 'INR'), v);
  assert.throws(() => readAmount('5.5', 'JPY'));
});

const DRAFT = { account: '111', currency: 'INR', page: '222', instagram: '333', media: '444', what: 'Tea', budget: '500' };
const START = { campaign: '900', adset: '901', ads: '902', name: 'Tea', currency: 'INR', budget: '500', per: 'total', ends: new Date(NOW.getTime() + 5 * 864e5).toISOString() };

test('cards: say the most that can be spent, and never offer always allow or a brain', () => {
  const draft = checkAction({ kind: 'ad_draft', params: DRAFT });
  assert.match(describeAction(draft, NOW).note, /spends nothing.*at most ₹500 in total/);
  assert.throws(() => checkAction({ kind: 'ad_draft', params: { ...DRAFT, special: 'yes' } }), /Ads Manager/);
  assert.throws(() => checkAction({ kind: 'ad_draft', params: { ...DRAFT, youngest: '40', oldest: '25' } }));
  const start = describeAction(checkAction({ kind: 'ad_start', params: START }), NOW);
  assert.match(start.title, /up to ₹500/);
  assert.match(start.note, /real money.*at most ₹500/);
  assert.match(describeAction(checkAction({ kind: 'ad_start', params: { ...START, per: 'day', budget: '100' } }), NOW).note, /about ₹500 in total/);
  const more = { campaign: '900', holder: '901', name: 'Tea', currency: 'INR', was: '500', budget: '800', per: 'total', on: true };
  assert.match(describeAction(checkAction({ kind: 'ad_budget', params: more }), NOW).note, /raises it from ₹500 to ₹800 in total.*running/);
  assert.throws(() => checkAction({ kind: 'instagram_post', params: { account: '333', username: 'x', name: 'a.mp4', caption: '#a #b #c #d #e #f' } }), /hashtags/);
  const mine = Object.keys(ACTIONS).filter((k) => ['instagram', 'ads'].includes(ACTIONS[k].connector));
  assert.equal(mine.length, 6);
  assert.ok(!toolList().some((t) => mine.includes(t.name)));
});

test('ads: every new part is paused, with a total budget and an end', () => {
  const parts = adParts(checkAction({ kind: 'ad_draft', params: { ...DRAFT, days: '3', youngest: '25', oldest: '40' } }).params, NOW.getTime());
  assert.deepEqual([parts.campaign.status, parts.adset.status, parts.ad.status], ['PAUSED', 'PAUSED', 'PAUSED']);
  assert.equal(parts.adset.lifetime_budget, 50000);
  assert.equal(new Date(parts.adset.end_time) - NOW, 3 * 864e5);
  assert.deepEqual([parts.adset.targeting.age_min, parts.adset.targeting.age_max], [25, 40]);
});

test('ads: XO only starts what it can describe', () => {
  const raw = { id: '900', name: 'Tea', status: 'PAUSED', effective_status: 'PAUSED', adsets: { data: [{ id: '901', lifetime_budget: '50000', daily_budget: '0' }] }, ads: { data: [{ id: '902' }] } };
  const c = readCampaign(raw, 'INR');
  assert.deepEqual([c.budget, c.per, c.budgetOn, canStart(c)], ['500', 'total', '901', true]);
  assert.equal(canStart(readCampaign({ ...raw, adsets: { data: [raw.adsets.data[0], { id: '903', daily_budget: '100' }] } }, 'INR')), false);
  assert.equal(canStart(readCampaign({ ...raw, ads: undefined }, 'INR')), false);
});

// ---------- the adapter ----------

function setUp(answer) {
  const saved = { metaAccount: { key: KEY, instagram: [{ id: '333', page: '222', username: 'me' }], ads: [{ id: '111', name: 'A', currency: 'INR' }], useInstagram: '333', useAds: '111' } };
  const calls = [];
  const fetch = async (url, options = {}) => {
    const u = new URL(url);
    const details = Object.fromEntries(options.method === 'POST' && options.body instanceof URLSearchParams ? options.body : u.searchParams);
    const call = { path: u.pathname.replace(/^\/(v26\.0\/)?/, ''), post: options.method === 'POST', details, headers: options.headers, host: u.host };
    calls.push(call);
    const reply = answer(call, calls);
    if (reply instanceof Error) throw reply;
    return { ok: !reply.error, status: reply.error ? 400 : 200, json: async () => reply };
  };
  const meta = createMeta({ settings: { get: async (k, d) => saved[k] ?? d, set: async (k, v) => { saved[k] = v; } }, fetch, now: () => NOW.getTime(), wait: async () => {} });
  return { meta, calls, saved };
}
const VIDEO = new File(['12345'], 'reel.mp4', { type: 'video/mp4' });
const POST = { account: '333', username: 'me', name: 'reel.mp4', caption: 'Hello' };
const instagram = (states, publish = { id: '1' }) => ({ path, host }) => {
  if (path === '333/media') return { id: '700', uri: 'https://rupload.facebook.com/ig-api-upload/v26.0/700' };
  if (host === 'rupload.facebook.com') return { success: true };
  if (path === '700') return { status_code: states.shift() };
  return publish;
};

test('connect: checks the key, finds the accounts, and never shows the key to a screen', async () => {
  const { meta, saved } = setUp(({ path }) => (path === 'me/accounts' ? { data: [{ id: '222', instagram_business_account: { id: '333', username: 'me' } }, { id: '223' }] } : { error: { code: 200 } }));
  saved.metaAccount = null;
  await assert.rejects(meta.account.connect('short'), /does not look like/);
  const now = await meta.account.connect(` ${KEY} `);
  assert.equal(now.instagram.username, 'me');
  assert.equal(now.ads, null);
  assert.ok(!JSON.stringify(now).includes(KEY));
  await meta.account.disconnect();
  await assert.rejects(meta.change.ad_pause({ campaign: '900' }), /not connected/);
});

test('post: uploads, waits until it is ready, and posts once', async () => {
  const { meta, calls } = setUp(instagram(['IN_PROGRESS', 'FINISHED']));
  await meta.change.instagram_post(POST, VIDEO);
  assert.deepEqual(calls.map((c) => c.path), ['333/media', 'ig-api-upload/v26.0/700', '700', '700', '333/media_publish']);
  assert.equal(calls[0].details.caption, 'Hello');
  assert.deepEqual([calls[1].headers.Authorization, calls[1].headers.file_size], [`OAuth ${KEY}`, '5']);
  assert.equal(meta.account.busy(), false);
});

test('post: says honestly what happened when something fails', async () => {
  await assert.rejects(setUp(instagram(['ERROR'])).meta.change.instagram_post(POST, VIDEO), /could not use this video. Nothing was posted/);
  const photo = setUp(() => ({}));
  await assert.rejects(photo.meta.change.instagram_post(POST, new File(['1'], 'a.jpg', { type: 'image/jpeg' })), /Choose a video/);
  assert.equal(photo.calls.length, 0);
  const blocked = setUp((c) => (c.host === 'rupload.facebook.com' ? new TypeError('Failed to fetch') : instagram([])(c)));
  await assert.rejects(blocked.meta.change.instagram_post(POST, VIDEO), /did not reach Instagram. Nothing was posted. Use Share/);
  const wrongPlace = setUp(() => ({ id: '700', uri: 'https://evil.example/x' }));
  await assert.rejects(wrongPlace.meta.change.instagram_post(POST, VIDEO), /does not know/);
  assert.equal(wrongPlace.calls.length, 1, 'the key is never sent to another address');
  const lost = setUp(instagram(['FINISHED', 'PUBLISHED'], new TypeError('gone')));
  await lost.meta.change.instagram_post(POST, VIDEO);
  const unknown = setUp(instagram(['FINISHED', 'FINISHED'], new TypeError('gone')));
  await assert.rejects(unknown.meta.change.instagram_post(POST, VIDEO), /can't tell if it was posted/);
  assert.equal(unknown.calls.filter((c) => c.path.endsWith('media_publish')).length, 1);
});

const real = (over = {}) => ({ id: '900', name: 'Tea', status: 'PAUSED', adsets: { data: [{ id: '901', lifetime_budget: '50000' }] }, ads: { data: [{ id: '902' }] }, ...over });

test('ads: a half-made ad is removed, and the error says so', async () => {
  let id = 900;
  const { meta, calls } = setUp(({ path }) => (path.endsWith('adcreatives') ? { error: { code: 100, error_user_msg: `Bad post ${KEY}` } } : { id: String(id++) }));
  await assert.rejects(meta.change.ad_draft(checkAction({ kind: 'ad_draft', params: DRAFT }).params), (e) => /Bad post … No ad was made/.test(e.message) && !e.message.includes(KEY));
  assert.deepEqual([calls.at(-1).path, calls.at(-1).details.method], ['900', 'delete']);
  assert.ok(calls.filter((c) => /campaigns|adsets/.test(c.path)).every((c) => c.details.status === 'PAUSED'));
});

test('ads: starting checks the ad again, and turns the campaign on last', async () => {
  const good = setUp(({ post }) => (post ? { success: true } : real()));
  await good.meta.change.ad_start(START);
  assert.deepEqual(good.calls.filter((c) => c.post).map((c) => [c.path, c.details.status]), [['901', 'ACTIVE'], ['902', 'ACTIVE'], ['900', 'ACTIVE']]);
  assert.equal(good.calls[1].details.end_time, START.ends);

  const changed = setUp(() => real({ adsets: { data: [{ id: '901', lifetime_budget: '90000' }] } }));
  await assert.rejects(changed.meta.change.ad_start(START), /has changed/);
  assert.ok(changed.calls.every((c) => !c.post));
  await assert.rejects(good.meta.change.ad_start({ ...START, ends: NOW.toISOString() }), /24 hours/);

  const drops = setUp(({ post, path, details }) => (!post ? real() : path === '900' && details.status === 'ACTIVE' ? new TypeError('gone') : { success: true }));
  await assert.rejects(drops.meta.change.ad_start(START), /stays paused/);
  assert.equal(drops.calls.at(-1).details.status, 'PAUSED');
});

test('ads: a budget changes only from the amount on the card', async () => {
  const p = { campaign: '900', holder: '901', name: 'Tea', currency: 'INR', was: '500', budget: '800', per: 'total', on: false };
  const { meta, calls } = setUp(({ post }) => (post ? { success: true } : real()));
  await meta.change.ad_budget(p);
  assert.deepEqual([calls[1].path, calls[1].details.lifetime_budget], ['901', '80000']);
  await assert.rejects(meta.change.ad_budget({ ...p, was: '400' }), /has changed/);
  assert.equal(calls.filter((c) => c.post).length, 1);
});
