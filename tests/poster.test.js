// The posting script and XO's side of it, with stand-ins for Google and Meta.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { test } from 'node:test';
import { checkAction, describeAction } from '../app/core/actions.js';
import { createPoster } from '../app/adapters/poster.js';
import { fakeGoogle, META_KEY } from './fake-google.js';

const NOW = Date.parse('2026-12-24T06:30:00Z');
const CODE = 'c'.repeat(64);
const ADDRESS = `https://script.google.com/macros/s/${'A'.repeat(40)}/exec`;
const DATA = crypto.randomBytes(200000);
const BIG = crypto.randomBytes(9 * 1024 * 1024); // three pieces
const REEL = new File([DATA], 'tea.mp4', { type: 'video/mp4' });
const at = (minutes) => new Date(NOW + minutes * 60000).toISOString();
let n = 0;
const card = (over = {}) => checkAction({ kind: 'post_schedule', params: { id: `post-0000-${n += 1}`, username: 'tea.house', name: 'tea.mp4', caption: 'Chai time ☕', size: REEL.size, sha256: crypto.createHash('sha256').update(DATA).digest('hex'), when: at(120), ...over } }).params;

function setUp({ lose } = {}) {
  const g = fakeGoogle({ code: CODE, now: NOW });
  const saved = { poster: { address: ADDRESS, code: CODE, username: 'tea.house' }, posterCode: CODE };
  const fetch = async (url, options) => {
    if (!url.startsWith('https:')) return { text: async () => fs.readFileSync(new URL(`../app/${url}`, import.meta.url), 'utf8') };
    assert.equal(options.headers['content-type'], 'text/plain;charset=utf-8');
    const { ask } = JSON.parse(options.body);
    if (lose === `before ${ask}`) throw new TypeError('gone');
    const text = g.post(options.body);
    if (lose === ask) throw new TypeError('gone');
    return { json: async () => JSON.parse(text) };
  };
  const poster = createPoster({ settings: { get: async (k, d) => saved[k] ?? d, set: async (k, v) => { saved[k] = v; } }, fetch });
  const state = async () => (await poster.read.posts()).map((p) => p.state);
  return { g, saved, poster, state };
}

test('posts exactly the allowed reel and caption, once, at its time, and cleans up', async () => {
  const { g, poster, state } = setUp();
  await poster.change.post_schedule(card({ size: BIG.length, sha256: crypto.createHash('sha256').update(BIG).digest('hex') }), new File([BIG], 'tea.mp4', { type: 'video/mp4' }));
  assert.deepEqual(await state(), ['waiting']);
  assert.equal(g.triggers.length, 1);
  g.pass(95);
  assert.equal(g.sent.length, 0, 'nothing goes to Meta early');
  g.pass(20);
  assert.ok(g.sent[0].equals(BIG));
  assert.equal(g.posted.length, 0, 'uploaded, but not public yet');
  g.pass(10);
  assert.equal(g.posted.length, 1);
  assert.equal(g.posted[0].caption, 'Chai time ☕');
  assert.ok(g.posted[0].at >= NOW + 120 * 60000 && g.posted[0].at <= NOW + 125 * 60000);
  assert.deepEqual([await state(), g.files, g.triggers.length], [['posted'], {}, 0]);
  assert.match(g.mails[0].subject, /Posted on @tea.house/);
  g.pass(600);
  assert.equal(g.posted.length, 1);
});

test('cancel works while waiting, when uploaded, while busy, and at the very last moment', async () => {
  for (const minutes of [0, 110]) {
    const { g, poster, state } = setUp();
    const p = card();
    await poster.change.post_schedule(p, REEL);
    g.pass(minutes);
    g.busy = true;
    await poster.change.post_cancel({ id: p.id });
    g.busy = false;
    assert.deepEqual(await state(), ['cancelled']);
    g.pass(200);
    assert.deepEqual([g.posted.length, Object.keys(g.files).length, g.triggers.length], [0, 0, 0]);
  }
  // The cancel lands between "about to post" and posting.
  const { g, poster } = setUp();
  const p = card();
  await poster.change.post_schedule(p, REEL);
  g.pass(115);
  const real = Object.getOwnPropertyDescriptor(g, 'props').value;
  g.props = new Proxy(real, { set(o, k, v) { o[k] = v; if (k === `post_${p.id}` && JSON.parse(v).state === 'posting') o[`stop_${p.id}`] = '1'; return true; } });
  g.pass(10);
  assert.equal(g.posted.length, 0);
  // Too late is said plainly.
  const late = setUp();
  const q = card();
  await late.poster.change.post_schedule(q, REEL);
  late.g.pass(130);
  await assert.rejects(late.poster.change.post_cancel({ id: q.id }), /too late to cancel/);
});

test('never posts twice when the answer is lost', async () => {
  const publish = ({ url }) => url.pathname.endsWith('media_publish');
  // It did go out, but the answer was lost.
  const out = setUp();
  await out.poster.change.post_schedule(card(), REEL);
  out.g.pass(115);
  out.g.onPublish = () => { out.g.onPublish = null; out.g.boxes[700] = 'PUBLISHED'; out.g.posted.push({}); throw new Error('Timeout'); };
  out.g.pass(30);
  assert.deepEqual([out.g.posted.length, await out.state()], [1, ['posted']]);
  // Nobody can tell.
  const lost = setUp();
  await lost.poster.change.post_schedule(card(), REEL);
  lost.g.pass(115);
  let tries = 0;
  lost.g.answer = (c) => { if (!publish(c)) return null; tries += 1; return { status: 500, body: 'oops' }; };
  lost.g.pass(300);
  assert.deepEqual([tries, await lost.state()], [1, ['unsure']]);
  assert.match(lost.g.mails[0].body, /cannot tell/);
  // The script itself dies while posting.
  const dead = setUp();
  await dead.poster.change.post_schedule(card(), REEL);
  dead.g.pass(115);
  const id = Object.keys(dead.g.props).find((k) => k.startsWith('post_'));
  dead.g.props[id] = JSON.stringify({ ...JSON.parse(dead.g.props[id]), state: 'posting', tried: dead.g.now });
  dead.g.pass(60);
  assert.deepEqual([dead.g.posted.length, await dead.state()], [0, ['unsure']]);
});

test('does not post late, a changed file, or after a clear no from Meta', async () => {
  const late = setUp();
  await late.poster.change.post_schedule(card(), REEL);
  late.g.answer = ({ url }) => (url.host.includes('facebook') ? new Error('down') : null);
  late.g.pass(320);
  late.g.answer = null;
  late.g.pass(60);
  assert.deepEqual([late.g.posted.length, await late.state()], [0, ['missed']]);

  const changed = setUp();
  await changed.poster.change.post_schedule(card(), REEL);
  changed.g.files.file0.data = Buffer.from('other');
  changed.g.pass(130);
  assert.deepEqual([changed.g.sent.length, await changed.state()], [0, ['failed']]);

  const refused = setUp();
  await refused.poster.change.post_schedule(card(), REEL);
  refused.g.answer = ({ url }) => (url.pathname.endsWith('/media') ? { status: 400, body: { error: { code: 100, message: `Bad ${META_KEY}` } } } : null);
  refused.g.pass(130);
  assert.deepEqual(await refused.state(), ['failed']);
  assert.ok(!JSON.stringify([refused.g.mails, refused.g.logs, await refused.poster.read.posts()]).includes(META_KEY));
});

test('a short outage is tried again, and the post still goes out', async () => {
  const { g, poster } = setUp();
  await poster.change.post_schedule(card(), REEL);
  g.pass(95);
  g.answer = ({ url }) => (url.host.includes('facebook') ? new Error('down') : null);
  g.pass(15);
  g.answer = null;
  g.pass(20);
  assert.equal(g.posted.length, 1);
});

test('two posts at the same time both go out', async () => {
  const { g, poster } = setUp();
  await poster.change.post_schedule(card({ caption: 'One' }), REEL);
  await poster.change.post_schedule(card({ caption: 'Two' }), REEL);
  g.pass(130);
  assert.deepEqual(g.posted.map((p) => p.caption).sort(), ['One', 'Two']);
});

test('the connection drops while scheduling: XO says what is true', async () => {
  const fine = setUp({ lose: 'finish' });
  await fine.poster.change.post_schedule(card(), REEL);
  assert.deepEqual(await fine.state(), ['waiting']);
  for (const lose of ['begin', 'piece', 'before finish']) {
    const { g, poster } = setUp({ lose });
    await assert.rejects(poster.change.post_schedule(card(), REEL), /Nothing is scheduled/, lose);
    g.pass(2000);
    assert.deepEqual([g.posted.length, Object.keys(g.files).length, g.triggers.length], [0, 0, 0], lose);
  }
  await assert.rejects(setUp({ lose: 'list' }).poster.read.posts(), /could not reach/);
});

test('the script refuses strangers, other accounts, bad times and other files', async () => {
  const { g, poster } = setUp();
  for (const body of ['', '{}', JSON.stringify({ ask: 'list', code: 'x' }), JSON.stringify({ ask: 'list' })]) assert.equal(JSON.parse(g.post(body)).ok, false);
  assert.equal(JSON.parse(g.post(JSON.stringify({ ask: 'constructor', code: CODE }))).ok, false);
  await assert.rejects(poster.change.post_schedule(card({ username: 'other' }), REEL), /not @other. Check the account in XO. Nothing is scheduled/);
  await assert.rejects(poster.change.post_schedule(card({ when: at(10) }), REEL), /30 minutes/);
  await assert.rejects(poster.change.post_schedule(card({ when: at(60 * 24 * 40) }), REEL), /30 days/);
  const calls = g.calls.length;
  await assert.rejects(poster.change.post_schedule(card(), new File([crypto.randomBytes(REEL.size)], 'b.mp4', { type: 'video/mp4' })), /not the one on the card/);
  assert.equal(g.calls.length, calls);
  assert.deepEqual(Object.keys(g.props), ['META_KEY']);
});

test('the longest caption still fits in Google\'s settings', async () => {
  const { g, poster } = setUp();
  await poster.change.post_schedule(card({ caption: 'क'.repeat(2200) }), REEL);
  g.pass(130);
  assert.equal(g.posted[0].caption.length, 2200);
});

test('setup: a new code for each device, the test run, and stopping everything', async () => {
  const { g, saved, poster, state } = setUp();
  saved.poster = null;
  saved.posterCode = undefined;
  const { code, manifest } = await poster.account.script();
  assert.match(code, /^const PAIRING = '[0-9a-f]{64}';\n/);
  assert.equal((await poster.account.script()).code, code);
  const settings = JSON.parse(manifest);
  assert.deepEqual(settings.oauthScopes.map((s) => s.split('/').pop()), ['drive.file', 'script.external_request', 'script.scriptapp', 'script.send_mail', 'userinfo.email']);
  await assert.rejects(poster.account.connect('https://evil.example/exec'), /not a web app address/);
  await assert.rejects(poster.account.connect(ADDRESS), /pairing code is wrong/);
  await poster.account.connect(ADDRESS, CODE);
  assert.deepEqual(await poster.account.status(), { on: true, username: 'tea.house' });
  g.run('start');
  assert.match(g.mails[0].body, /@tea.house/);
  await poster.change.post_schedule(card(), REEL);
  g.run('stopEverything');
  assert.deepEqual([await state(), g.files, g.triggers.length], [['cancelled'], {}, 0]);
});

test('cards: the exact account, time and caption, and no always', () => {
  const a = checkAction({ kind: 'post_schedule', params: card() });
  const shown = describeAction(a, new Date(NOW));
  assert.match(shown.title, /@tea.house on .*24 Dec/);
  assert.match(shown.note, /tea.mp4.*even if your devices are off/);
  assert.match(describeAction(checkAction({ kind: 'post_schedule', params: card({ when: at(5) }) }), new Date(NOW)).note, /^Choose a time/);
});

test('no key or pairing code is in the script people copy', () => {
  const text = fs.readFileSync(new URL('../app/poster.txt', import.meta.url), 'utf8');
  assert.ok(!/EAA[A-Za-z0-9]{10}|[0-9a-f]{40}/.test(text));
});
