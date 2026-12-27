// The Instagram profile check: which sentences start it, what it reads and what it says.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent } from '../app/core/agent.js';
import { createGate } from '../app/core/gate.js';
import { createMeta } from '../app/adapters/meta.js';
import { auditProfile, cleanUsername, readCount, readProfileCheck, readScreen, summary } from '../app/core/profile.js';

const ids = (r) => r.findings.map((f) => f.id);

test('sentences that ask for a profile check', () => {
  const wants = {
    'Audit the Instagram profile @natgeo': 'natgeo', 'audit instagram.com/natgeo': 'natgeo', 'https://www.instagram.com/natgeo/?hl=en audit this': 'natgeo', 'review natgeo on instagram': 'natgeo',
    'zomato ka insta profile audit karo': 'zomato', '@zomato ki profile check karo': 'zomato', 'can you audit @nike profile': 'nike', "analyse nike's instagram": 'nike', 'natgeo ka instagram audit karo': 'natgeo',
    'audit any insta profile': '', 'Try auditing any insta profile': '', 'audit my insta': 'mine', 'audit my instagram profile': 'mine', 'mera insta profile check karo': 'mine', 'मेरा इंस्टाग्राम प्रोफाइल ऑडिट करो': 'mine',
    'give me feedback on my instagram bio': 'mine', 'how is my instagram profile': 'mine', 'what is wrong with my insta profile': 'mine', 'check my insta account': 'mine', 'improve my insta bio': 'mine',
  };
  for (const [text, want] of Object.entries(wants)) assert.deepEqual(readProfileCheck(text), { username: want === 'mine' ? '' : want, mine: want === 'mine' }, text);
});

test('sentences that mean something else are left alone', () => {
  for (const text of ['check my instagram', 'check my instagram messages', 'review my reel', 'audit my website', 'check my bank account', 'open instagram', 'write an instagram bio', 'audit @riya reel', 'check instagram.com/reel/abc',
    'email riya@insta.com to check the page', 'check my facebook page', 'fix my instagram login', 'remind me to check my insta profile at 5 pm', 'whatsapp Riya to review my insta profile', 'audit riya.in', 'write an instagram caption for coffee', 'how do I grow on instagram']) assert.equal(readProfileCheck(text), null, text);
});

test('the chat opens the check, and other requests still go where they went', async () => {
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null });
  assert.deepEqual((await agent.handle('audit @natgeo on instagram')).offerProfile, { username: 'natgeo', mine: false });
  assert.equal((await agent.handle('मेरा इंस्टाग्राम प्रोफाइल ऑडिट करो')).offerProfile.mine, true);
  assert.equal((await agent.handle('audit riya.in')).offerProfile, undefined);
  assert.ok((await agent.handle('audit riya.in')).offerSite);
});

test('counts and usernames', () => {
  for (const [text, n] of Object.entries({ '12.4K': 12400, '1,234': 1234, '2,10,000': 210000, '2.1 lakh': 210000, '1.2M': 1200000, 7: 7, posts: null, '4p': null })) assert.equal(readCount(text), n, text);
  assert.equal(cleanUsername('@Nat.Geo'), 'nat.geo');
  for (const bad of ['a b', 'x..y', 'riya@insta', '', 'a){id}']) assert.equal(cleanUsername(bad), '', bad);
});

test('a picture that is not a profile is not judged', () => {
  const w = (text, x0, y0) => ({ text, sure: 95, x0, y0, x1: x0 + 60, y1: y0 + 20 });
  assert.equal(readScreen([{ words: [w('Good', 0, 0), w('morning', 80, 0), w('posts', 0, 50)] }]).found, false);
  assert.equal(readScreen([]).found, false);
});

test('a weak profile gets clear findings, most important first, and nothing is invented', () => {
  const r = auditProfile({ username: 'riya_clicks_2847', name: 'Riya', bio: 'Living life one click at a time', posts: 7, followers: 1284, following: 7214 });
  assert.deepEqual(ids(r), ['name', 'link', 'posts-few', 'following', 'username', 'bio-short', 'bio-ask']);
  assert.match(summary(r.findings), /^Found: 4 important things, 3 small things\.$/);
  assert.ok(r.unchecked.some((t) => /^Reach, likes/.test(t)));
});

test('a good profile is told so', () => {
  const r = auditProfile({ username: 'meethi.bakes', name: 'Meethi Bakes | Eggless Cakes', bio: 'Eggless cakes in Pune, baked fresh every morning\nOrder here', link: 'meethibakes.example.com', posts: 248, followers: 12400, following: 391, about: 'eggless cakes in Pune' });
  assert.deepEqual(r.findings, []);
  assert.equal(summary(r.findings), 'I found nothing to fix in what I could see.');
});

test('what was not read is said to be unread, not missing', () => {
  const r = auditProfile({ followers: 10, posts: 20, typed: true });
  assert.deepEqual(ids(r), []);
  assert.ok(r.unchecked.some((t) => t.startsWith('The link')) && r.unchecked.some((t) => t.startsWith('The bio')));
  assert.ok(r.unchecked.some((t) => t.startsWith('The name')));
});

test('saying what the profile is about gives a draft from those words only', () => {
  const r = auditProfile({ username: 'riya', name: 'Riya', bio: 'Living life one click at a time', posts: 40, about: 'wedding photographer in Jaipur' });
  const code = Object.fromEntries(r.findings.filter((f) => f.fix?.code).map((f) => [f.id, f.fix.code]));
  assert.equal(code.name, 'Riya | Wedding photographer in Jaipur');
  assert.equal(code['bio-topic'], 'Wedding photographer in Jaipur\nLiving life one click at a time\nMessage me to know more');
  for (const c of Object.values(code)) assert.ok([...c].length <= 150);
});

test('private account, and a long silence', () => {
  assert.equal(ids(auditProfile({ name: 'A b', isPrivate: true }))[0], 'private');
  assert.ok(ids(auditProfile({ name: 'A b', lastPost: 45 })).includes('quiet'));
});

const NOW = Date.parse('2026-12-27T00:00:00Z');
const post = (i, more = {}) => ({ caption: 'A quiet walk through the old city at dawn', at: new Date(NOW - i * 2 * 864e5).toISOString(), likes: 100, comments: 0, kind: 'photo', ...more });
test('the newest posts are compared with each other', () => {
  const r = auditProfile({ username: 'x', bio: 'Walks in old cities. Follow for a new one each week', link: 'x.in', posts: 90, followers: 10000, media: [...Array(9)].map((_, i) => post(i, i === 4 ? { likes: 450, kind: 'video' } : i < 4 ? { caption: '🔥 #a #b #c #d #e #f' } : {})) }, NOW);
  assert.deepEqual(ids(r), ['captions', 'tags', 'best']);
  assert.match(r.findings.at(-1).title, /4\.5 times/);
  assert.ok(r.good.some((g) => g.includes('1.00% of the followers')) && r.good.some((g) => g.includes('every 2.0 days')));
});

test('hidden likes are not counted as none', () => {
  const r = auditProfile({ media: [...Array(6)].map((_, i) => post(i, { likes: null })) }, NOW);
  assert.ok(r.unchecked.some((t) => /hides them/.test(t)));
  assert.ok(!r.good.some((g) => /usual post/.test(g)));
});

test('Meta is asked only for public details, with a clean username', async () => {
  const asked = [];
  const settings = { get: async () => ({ key: 'k'.repeat(50), instagram: [{ id: '17', username: 'aks' }], ads: [], useInstagram: '17' }), set: async () => {} };
  const fetch = async (url, options) => { asked.push([String(url), options]); return { ok: true, json: async () => ({ business_discovery: { biography: 'Hi', followers_count: 5, media_count: 1, media: { data: [{ caption: 'a', timestamp: '2026-12-20T00:00:00+0000', media_type: 'VIDEO' }] } } }) }; };
  const { read } = createMeta({ settings, fetch });
  const found = await read.profile({ username: 'natgeo' });
  assert.deepEqual(found, { username: 'natgeo', bio: 'Hi', link: '', posts: 1, followers: 5, media: [{ caption: 'a', at: '2026-12-20T00:00:00+0000', likes: null, comments: null, kind: 'video' }] });
  assert.ok(new URL(asked[0][0]).searchParams.get('fields').startsWith('business_discovery.username(natgeo){'));
  assert.equal(asked[0][1].method, undefined);
  await assert.rejects(read.profile({ username: 'x){id}' }));
  assert.equal(asked.length, 1);
});
