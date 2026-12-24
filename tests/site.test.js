import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent, needsBrain } from '../app/core/agent.js';
import { auditPage, mentions, summary } from '../app/core/audit.js';
import { checkAddress, readRobots, readSiteCheck } from '../app/core/site.js';
import { createSiteReader } from '../app/adapters/site.js';
import { readSpeed } from '../app/adapters/speed.js';

const PAGE = {
  title: 'Riya Shah | Wedding photographer in Jaipur', titles: 1, description: 'Candid wedding photos in Jaipur and nearby. See prices, albums and free dates for this season.', robots: [], canonical: 'https://riya.in/', lang: 'en',
  viewport: 'width=device-width, initial-scale=1', h1: ['Wedding photographer in Jaipur'], words: 300, text: 'I am a wedding photographer in Jaipur', paragraph: 'I photograph weddings across Jaipur, from small home ceremonies to three day palace weddings.',
  images: 3, noAlt: [], noLabel: [], hintOnly: [], noName: [], vague: [], internal: ['https://riya.in/prices'], social: [], phone: '', mixed: [], data: [{ ok: true, types: ['WebSite'] }], og: { title: 'a', description: 'b', image: 'c', site_name: 'Riya Shah' }, robotCheck: false, header: '',
};
const FINE = { address: 'https://riya.in/', robots: { state: 'found', text: 'User-agent: *\nAllow: /' }, sitemap: { state: 'found' } };
const ids = (change = {}, more = {}) => auditPage({ ...PAGE, ...change }, { ...FINE, ...more }).findings.map((f) => f.id);
const find = (id, change = {}, more = {}) => auditPage({ ...PAGE, ...change }, { ...FINE, ...more }).findings.find((f) => f.id === id);

test('knows when it is asked to check a website', () => {
  const yes = {
    'audit example.com': 'example.com', 'Audit https://www.example.com/shop?a=1': 'https://www.example.com/shop?a=1', 'check my website': '', 'Can you check my website riya.in?': 'riya.in',
    'check https://riya.in': 'https://riya.in', 'rank my website on google': '', 'help my website rank on google': '', 'why is my website not on google?': '', 'how do I rank my website': '',
    'meri website check karo': '', 'riya.in ka seo audit kar do': 'riya.in', 'test the speed of riya.in': 'riya.in', 'seo audit for riya.in': 'riya.in', 'do an audit of my website': '', "why isn't riya.in showing on google": 'riya.in', 'check riya.in seo': 'riya.in',
  };
  for (const [text, address] of Object.entries(yes)) assert.equal(readSiteCheck(text)?.address, address, text);
  assert.deepEqual(readSiteCheck('rank riya.in for wedding photographer in Jaipur'), { address: 'riya.in', phrase: 'wedding photographer in Jaipur' });
  assert.equal(readSiteCheck('check my website for errors').phrase, '');
  for (const text of ['open my website', 'check my email a@riya.in', 'remind me to check my website tomorrow at 9', 'add task check my website', 'what is a website audit', 'build me a website', 'test', 'check the weather', 'review my reel', 'improve my English', 'WhatsApp Riya saying check my website', 'check cricket score', 'rank the best phones', 'search google for website audit']) assert.equal(readSiteCheck(text), null, text);
});

test('checks only public addresses', () => {
  assert.equal(checkAddress('riya.in'), 'https://riya.in/');
  assert.equal(checkAddress(' http://riya.in/a?utm_source=x&b=2#top '), 'http://riya.in/a?b=2');
  for (const bad of ['', 'riya', 'http://localhost:3000', 'http://192.168.1.1/', 'http://2130706433/', 'http://[::1]/', 'https://me:pass@riya.in', 'ftp://riya.in', 'router.local', 'javascript:alert(1)', 'not an address']) assert.throws(() => checkAddress(bad), Error, bad);
});

test('reads robots.txt as Google describes it', () => {
  const blocked = (text, path = '/') => readRobots(text, `https://riya.in${path}`).blocked;
  assert.equal(blocked('User-agent: *\nDisallow: /'), true);
  assert.equal(blocked('User-agent: *\nDisallow:'), false);
  assert.equal(blocked('User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nDisallow: /private', '/a'), false);
  assert.equal(blocked('User-agent: BadBot\nUser-agent: *\nDisallow: /shop', '/shop/1'), true);
  assert.equal(blocked('User-agent: *\nDisallow: /shop\nAllow: /shop/open', '/shop/open/1'), false);
  assert.equal(blocked('User-agent: *\nDisallow: /*.pdf$', '/a/b.pdf'), true);
  assert.equal(blocked('User-agent: *\nDisallow: /*.pdf$', '/a/b.pdf?x'), false);
  assert.equal(blocked('User-agent: *\nDisallow: /*?sort=', '/shop?sort=up'), true);
  assert.equal(blocked('User-agent: BadBot\nDisallow: /'), false);
  assert.equal(blocked(`User-agent: *\nDisallow: /${'*a'.repeat(5000)}b`, `/${'a'.repeat(5000)}`), false); // must stay quick
});

test('a good page has nothing to fix, and gaps are named', () => {
  assert.deepEqual(ids(), []);
  assert.equal(summary([]), 'XO found nothing to fix in what it could check.');
  const unknown = auditPage(PAGE, { address: 'https://riya.in/', robots: { state: 'unknown' }, sitemap: { state: 'unknown' } });
  assert.equal(unknown.unchecked.length, 2);
  assert.ok(!unknown.good.some((g) => /robots|sitemap/i.test(g)));
});

test('what stops Google comes first', () => {
  const all = auditPage({ ...PAGE, robots: ['noindex, follow'], title: '', lang: '' }, { ...FINE, robots: { state: 'found', text: 'User-agent: *\nDisallow: /' } }).findings;
  assert.deepEqual(all.map((f) => f.id), ['noindex', 'robots', 'title', 'lang']);
  assert.equal(summary(all), 'Found: 2 things that stop Google from showing it, 1 important, 1 small.');
});

test('sees a web server that hides the page, and says when it could not look', () => {
  for (const header of ['noindex', 'googlebot: noindex', 'max-snippet:50, none']) assert.deepEqual(ids({ header }), ['noindex-header'], header);
  for (const header of ['', 'otherbot: noindex', 'max-snippet:50']) assert.deepEqual(ids({ header }), [], header);
  assert.equal(auditPage({ ...PAGE, header: null }, FINE).unchecked.length, 1);
});

test('finds each problem', () => {
  const cases = [['title', { title: 'Home' }], ['title-long', { title: `${PAGE.title} and many, many more words after it` }], ['titles', { titles: 2 }], ['description', { description: '' }], ['h1', { h1: [] }], ['h1', { h1: [''] }], ['viewport', { viewport: '' }], ['zoom', { viewport: 'width=device-width, maximum-scale=1' }],
    ['mixed', { mixed: ['http://a.in/x.js'] }], ['canonical', { canonical: 'https://other.in/' }], ['canonical', { canonical: '' }], ['lang', { lang: '' }], ['alt', { noAlt: ['a.jpg'] }], ['label', { noLabel: ['email'] }], ['hint', { hintOnly: ['Email'] }], ['names', { noName: ['/cart'] }], ['link-text', { vague: ['here: /a'] }], ['data-broken', { data: [{ ok: false, types: [], start: '{' }] }], ['data', { data: [] }], ['share', { og: {} }], ['empty', { words: 4 }], ['drawn-late', { words: 0, drawnLate: true, h1: [], text: '' }]];
  for (const [id, change] of cases) assert.deepEqual(ids(change), [id], `${id} ${JSON.stringify(change)}`);
  assert.deepEqual(ids({ canonical: 'http://riya.in' }, { address: 'http://www.riya.in/' }).sort(), ['canonical', 'https']);
  assert.deepEqual(ids({}, { sitemap: { state: 'missing' } }), ['sitemap']);
});

test('the search phrase is looked for in the title and the text, in any order', () => {
  assert.ok(mentions('Jaipur wedding photographers', 'wedding photographer in Jaipur'));
  assert.ok(mentions('जयपुर में शादी के फोटो', 'शादी फोटो'));
  assert.ok(!mentions('Photographer', 'wedding photographer'));
  assert.deepEqual(ids({}, { phrase: 'wedding photographer Jaipur' }), []);
  assert.deepEqual(ids({}, { phrase: 'baby photos Udaipur' }), ['phrase-title', 'phrase-text']);
  assert.match(find('phrase-title', {}, { phrase: 'baby photos Udaipur' }).fix.code, /^<title>Baby photos Udaipur \| Riya Shah<\/title>$/);
});

test('fixes are escaped, and use only the page\'s own words or a marked blank', () => {
  const evil = '</title><script>alert(1)</script>"x';
  const page = { title: '', h1: [evil], og: { site_name: '</script><b>' }, data: [], phone: '', description: '', paragraph: `${evil} `.repeat(5), noAlt: ['"><script>'] };
  const { findings } = auditPage({ ...PAGE, ...page }, { ...FINE, sitemap: { state: 'missing' } });
  for (const f of findings) if (f.fix?.code && f.id !== 'data') assert.ok(!/<script|<\/script/.test(f.fix.code), f.id);
  const data = findings.find((f) => f.id === 'data').fix.code;
  assert.equal(data.match(/<\/script>/g).length, 1);
  assert.equal(JSON.parse(data.replace(/^<script[^>]*>|<\/script>$/g, ''))['@graph'][0].name, '</script><b>');
  assert.match(find('title', { title: '', h1: [], og: {} }).fix.code, /\[WHAT THIS PAGE OFFERS\] \| riya\.in/);
  assert.match(find('description', { description: '', og: {}, paragraph: '' }).fix.code, /\[SAY IN ONE/);
});

test('speed: reads Google\'s own result and does not repeat what XO found', () => {
  const audit = (id, more) => ({ id, title: id, score: 0, scoreDisplayMode: 'binary', ...more });
  const result = {
    categories: { performance: { score: 0.43, auditRefs: [{ id: 'image-delivery-insight' }, { id: 'odd-insight' }] }, seo: { auditRefs: [{ id: 'document-title' }, { id: 'is-crawlable' }] }, accessibility: { auditRefs: [{ id: 'color-contrast' }, { id: 'manual-one' }] } },
    audits: { 'image-delivery-insight': audit('image-delivery-insight', { scoreDisplayMode: 'metricSavings', metricSavings: { LCP: 900 } }), 'odd-insight': audit('odd-insight', { scoreDisplayMode: 'metricSavings', metricSavings: { LCP: 0 } }), 'document-title': audit('document-title'), 'is-crawlable': audit('is-crawlable'), 'color-contrast': audit('color-contrast'), 'manual-one': audit('manual-one', { score: null, scoreDisplayMode: 'manual' }), 'largest-contentful-paint': { numericValue: 5200, displayValue: '5.2 s' } },
  };
  const read = readSpeed(result);
  assert.equal(read.score, 43);
  assert.deepEqual(read.findings.map((f) => [f.id, f.level]), [['google-is-crawlable', 'stops'], ['google-image-delivery-insight', 'important'], ['google-color-contrast', 'small']]);
  assert.deepEqual(read.metrics, [{ name: 'Main content shows', value: '5.2 s', rating: 'slow' }]);
  assert.throws(() => readSpeed({ audits: {}, runtimeError: { code: 'NO_FCP' } }));
  assert.throws(() => readSpeed({}));
});

test('fetching: sends only the address, and a failure is never "fine"', async () => {
  const asked = [];
  const answers = {};
  const reader = createSiteReader({ fetch: async (url, options) => { asked.push({ url, ...options }); const [status, body] = answers[url] ?? [500, {}]; return { status, json: async () => body }; } });
  const at = (p) => `https://r.jina.ai/https://riya.in/${p}`;
  const gone = [422, { code: 422, message: 'Expected status code 200 but got 404' }];

  await assert.rejects(reader.page('https://riya.in/'), /could not read/);
  answers[at('')] = [429, {}];
  await assert.rejects(reader.page('https://riya.in/'), /busy/);
  answers[at('')] = gone;
  await assert.rejects(reader.page('https://riya.in/'), /error \(404\)/);
  assert.deepEqual(Object.keys(asked[0].headers).sort(), ['accept', 'x-assert-status-code', 'x-no-cache', 'x-respond-with']);
  assert.equal(asked[0].credentials, 'omit');

  assert.deepEqual((await reader.files('https://riya.in/a')).robots.state, 'unknown');
  answers[at('robots.txt')] = gone;
  answers[at('sitemap.xml')] = gone;
  let files = await reader.files('https://riya.in/a');
  assert.deepEqual([files.robots.state, files.sitemap.state], ['missing', 'missing']);
  answers[at('robots.txt')] = [200, { data: { html: 'Welcome to our home page' } }];
  answers[at('sitemap.xml')] = [200, { data: { html: '<html>Welcome</html>' } }];
  files = await reader.files('https://riya.in/a');
  assert.deepEqual([files.robots.state, files.sitemap.state], ['unknown', 'unknown']);
  answers[at('robots.txt')] = [200, { data: { html: '<html><head></head><body><pre style="x">User-agent: *\nDisallow: /a&amp;b\nSitemap: https://riya.in/s.xml</pre></body></html>' } }];
  files = await reader.files('https://riya.in/a');
  assert.equal(files.sitemap.state, 'found');
  assert.match(files.robots.text, /^User-agent: \*\nDisallow: \/a&b\n/);
  answers[at('')] = [401, {}];
  await assert.rejects(reader.page('https://riya.in/'), /another network/);
  await assert.rejects(reader.page('https://riya.in/', AbortSignal.abort()), { name: 'AbortError' });
});

test('speed: the key goes in a header, never in the address, and a bad key is explained', async () => {
  let sent;
  const reader = (status, body) => createSiteReader({ fetch: async (url, options) => { sent = { url, options }; return { status, json: async () => body }; } });
  await assert.rejects(reader(400, { error: { message: 'API key not valid. Please pass a valid API key.' } }).speed('https://riya.in/', 'SECRET'), (e) => e.badKey);
  assert.ok(!sent.url.includes('SECRET'));
  assert.equal(sent.options.headers['x-goog-api-key'], 'SECRET');
  await assert.rejects(reader(429, {}).speed('https://riya.in/', 'k'), /limit/);
});

test('agent: a website check is only offered, never started', async () => {
  const agent = createAgent({ gate: {}, getBrain: async () => assert.fail('no brain needed') });
  const result = await agent.handle('rank riya.in for wedding photos');
  assert.deepEqual(result.offerSite, { address: 'riya.in', phrase: 'wedding photos' });
  assert.equal(needsBrain('check my website'), false);
});
