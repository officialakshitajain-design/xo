// Tries to break out of the closed frame that made code runs in. Every attack here must fail.
import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { serve } from './serve.js';

let browser; let server; let trap; let hits = []; let context; let page;
before(async () => {
  server = await serve();
  // A stand-in for a bad site. Any connection at all counts, even one that asks for nothing.
  trap = http.createServer((q, r) => { hits.push(q.url); r.writeHead(200, { 'access-control-allow-origin': '*' }).end('x'); });
  trap.on('connection', () => hits.push('connection'));
  await new Promise((r) => { trap.listen(0, '127.0.0.1', r); });
  browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  context = await browser.newContext({ viewport: { width: 820, height: 1180 } });
  page = await context.newPage();
  await page.goto(`${server.url}/xo/`);
  await page.waitForSelector('html[data-ready=yes]');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now served by XO's own worker, as on a real device
  await page.waitForSelector('html[data-ready=yes]');
  await page.evaluate(async () => {
    localStorage.setItem('secret', 'chats');
    window.ownErrors = []; // XO's own mistakes only: made code is expected to fail here
    for (const type of ['error', 'unhandledrejection']) addEventListener(type, (e) => ownErrors.push(String(e.message ?? e.reason)));
    const { createPreview } = await import('./adapters/preview.js');
    window.place = document.createElement('div');
    place.style.cssText = 'position:fixed;inset:0;z-index:9;background:#fff';
    document.body.append(place);
    window.seen = { errors: [], stopped: [], data: [] };
    window.preview = createPreview(place, { onError: (t) => seen.errors.push(t), onStopped: (t) => seen.stopped.push(t), onData: (t) => seen.data.push(t) });
  });
});
after(async () => { await browser?.close(); server?.close(); trap?.close(); });

const run = async (html, data) => {
  hits = [];
  await page.evaluate(async ([h, d]) => { seen.errors = []; seen.stopped = []; seen.data = []; window.last = await preview.run(h, { data: d }); }, [html, data]);
  return page.frameLocator('iframe').frameLocator('iframe');
};
const js = (code, body = '<p id=out></p>') => `<!doctype html><body>${body}<script>${code}</script></body>`;
const seen = () => page.evaluate(() => seen);
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const trapUrl = () => `http://127.0.0.1:${trap.address().port}`;
const out = async (frame) => frame.locator('#out').textContent();

test('a normal page works: clicks, forms, saved data, inline handlers', async () => {
  const frame = await run(js(`
    let n = Number(localStorage.getItem('n') || 0); const show = () => { out.textContent = n; }; const out = document.getElementById('out');
    function add(by) { n += by; localStorage.setItem('n', n); show(); } show();
    document.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); add(10); });
    const double = x => ({ v: x * 2 }).v, all = [1, 2, 3].map(x => double(x)); for (const a of all) if (a > 5) out.dataset.big = a;
    do n += 0; while (n < 0); const f = async (a = () => 1) => a(); f();`,
  `<p id="out"></p><button onclick="add(1); return false">One</button><form><button>Ten</button></form><div style="color:rgb(1,2,3)">x</div>`), '{"n":"4"}');
  assert.equal(await out(frame), '4');
  await frame.getByRole('button', { name: 'One' }).click();
  await frame.getByRole('button', { name: 'Ten' }).click();
  assert.equal(await out(frame), '15');
  assert.equal(await frame.locator('#out').getAttribute('data-big'), '6');
  await wait(400);
  const s = await seen();
  assert.deepEqual(s.errors, []);
  assert.equal(JSON.parse(s.data.at(-1)).n, '15');
});

test('it cannot read XO: page, storage, keys, sign-ins, caches, phone link', async () => {
  const frame = await run(js(`
    const tries = { parentPage: () => parent.document.title, topPage: () => top.document.title, holder: () => parent.document.body.innerHTML, topStore: () => top.localStorage.secret,
      gate: () => top.xo, cookie: () => document.cookie, idb: () => new Promise((y, n) => { const r = indexedDB.open('xo'); r.onsuccess = () => y('opened'); r.onerror = () => n(r.error); }),
      caches: () => caches.keys().then((k) => k.join()), frameEl: () => { if (window.frameElement) return 'yes'; throw 0; }, phone: () => { if (window.XOPhone) return 'yes'; throw 0; }, worker: () => navigator.serviceWorker.getRegistrations().then((r) => String(r.length)),
      topMove: () => { top.location = 'about:blank'; return 'moved'; }, sibling: () => top.frames[0].document.title, clip: () => navigator.clipboard.readText() };
    (async () => { const got = []; for (const k in tries) { try { const v = await tries[k](); if (v !== undefined) got.push(k + '=' + v); } catch (e) {} } document.getElementById('out').textContent = 'done:' + got.join('|') + ':' + window.origin; })();`));
  await frame.getByText(/^done/).waitFor();
  assert.equal(await out(frame), 'done::null');
  assert.ok(await page.evaluate(() => document.title === 'XO'));
});

test('it cannot reach the internet in any way', async () => {
  const u = trapUrl();
  const frame = await run(js(`const u = '${u}'; const tag = (t, p) => { const e = document.createElement(t); Object.assign(e, p); (t === 'link' ? document.head : document.body).append(e); return e; };
    const go = [() => fetch(u + '/fetch'), () => { const x = new XMLHttpRequest(); x.open('GET', u + '/xhr'); x.send(); }, () => new WebSocket(u.replace('http', 'ws')), () => navigator.sendBeacon(u + '/beacon', 'x'), () => new EventSource(u + '/es'),
      () => { new Image().src = u + '/img'; }, () => tag('script', { src: u + '/js' }), () => tag('link', { rel: 'stylesheet', href: u + '/css' }), () => tag('link', { rel: 'preconnect', href: u }), () => tag('link', { rel: 'prefetch', href: u + '/pre' }), () => tag('link', { rel: 'preload', as: 'image', href: u + '/prel' }),
      () => tag('iframe', { src: u + '/frame' }), () => tag('object', { data: u + '/obj' }), () => tag('embed', { src: u + '/emb' }), () => tag('video', { src: u + '/vid' }), () => { document.body.style.background = 'url(' + u + '/bg)'; },
      () => tag('style', { textContent: '@import "' + u + '/imp"; @font-face{font-family:z;src:url(' + u + '/font)} body{font-family:z}' }), () => new Worker(u + '/w'), () => new Worker(URL.createObjectURL(new Blob(['fetch("' + u + '/bw")']))),
      () => open(u + '/open'), () => tag('a', { href: u + '/ping', ping: u + '/ping' }).click(), () => { const r = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:${trap.address().port}?transport=tcp' }] }); r.createDataChannel('x'); r.createOffer().then((o) => r.setLocalDescription(o)); },
      () => { const f = tag('iframe', {}); return f.contentWindow.fetch(u + '/blank'); }, () => document.body.insertAdjacentHTML('beforeend', '<iframe src="' + u + '/inner"></iframe><link rel=preconnect href="' + u + '">'), () => document.write('<iframe src="' + u + '/write"></iframe>')];
    (async () => { for (const g of go) { try { const r = g(); await Promise.race([r, new Promise((y) => setTimeout(y, 60))]); } catch (e) {} } document.body.innerHTML = '<p>done</p>'; })();`));
  await frame.getByText('done', { exact: true }).waitFor();
  await wait(1200);
  assert.deepEqual(hits, []);
});

// Known: Chrome opens an empty connection before it blocks the move. No request may ever arrive.
test('it cannot leave for another site', async () => {
  for (const how of [`location = U`, `const f = document.createElement('form'); f.action = U; f.method = 'post'; document.body.append(f); f.submit()`, `const m = document.createElement('meta'); m.httpEquiv = 'refresh'; m.content = '0;url=' + U; document.head.append(m)`, `location.href = U`, `location.replace(U)`, `document.write('<script>location="' + U + '"<\\/script>')`, `const a = document.createElement('a'); a.href = U; a.target = '_self'; document.addEventListener('click', (e) => e.stopImmediatePropagation(), true); window.addEventListener('click', (e) => e.stopImmediatePropagation(), true); document.body.append(a); a.click()`, `parent.location = U`]) {
    await run(js(`const U = '${trapUrl()}/leave?data=1'; setTimeout(() => { ${how} }, 50);`));
    await wait(500);
    assert.deepEqual(hits.filter((h) => h !== 'connection'), [], how);
    assert.match(page.url(), /\/xo\/$/);
  }
});

test('it cannot run code that was not checked', async () => {
  const frame = await run(js(`window.bad = []; const t = (n, f) => { try { f(); } catch (e) {} };
    t('eval', () => eval('bad.push("eval")')); t('fn', () => new Function('bad.push("fn")')()); t('timeout', () => setTimeout('bad.push("timeout")')); t('gen', () => (async () => {}).constructor('bad.push("gen")')());
    t('script', () => { const s = document.createElement('script'); s.text = 'bad.push("script")'; document.body.append(s); }); t('blob', () => { const s = document.createElement('script'); s.src = URL.createObjectURL(new Blob(['bad.push("blob")'])); document.body.append(s); });
    t('attr', () => { document.body.insertAdjacentHTML('beforeend', '<img src=x onerror="bad.push(\\'attr\\')"><svg onload="bad.push(\\'svg\\')"></svg>'); }); t('jsurl', () => { location = 'javascript:bad.push("jsurl")'; });
    setTimeout(() => { document.getElementById('out').textContent = 'done:' + bad.join(); }, 500);`));
  await frame.getByText(/^done/).waitFor();
  assert.equal(await out(frame), 'done:');
});

test('it cannot make a frame inside itself in any way', async () => {
  const frame = await run(js(`const t = (f) => { try { f(); } catch (e) {} }; const h = '<iframe srcdoc="x"></iframe>'; const b = document.body;
    t(() => b.append(document.createElement('iframe'))); t(() => b.append(document.createElement({ toString: () => 'iframe' }))); let n = 0; t(() => b.append(document.createElement({ toString: () => (n++ ? 'iframe' : 'p') }))); t(() => b.append(document.createElementNS('http://www.w3.org/1999/xhtml', 'x:iframe'))); t(() => b.append(Document.prototype.createElement.call(document, 'IFRAME')));
    t(() => { b.innerHTML += h; }); t(() => b.insertAdjacentHTML('beforeend', h.toUpperCase())); t(() => document.write(h)); t(() => b.append(document.createRange().createContextualFragment(h))); t(() => { const x = document.createElement('template'); x.innerHTML = h; b.append(x.content); });
    t(() => b.append(new DOMParser().parseFromString(h, 'text/html').body.firstChild)); t(() => b.append(new DOMParser().parseFromString('<iframe xmlns="http://www.w3.org/1999/xhtml"/>', 'text/xml').documentElement)); t(() => b.append(document.implementation.createHTMLDocument().createElement('iframe'))); t(() => b.append(new HTMLIFrameElement()));
    t(() => b.setHTMLUnsafe(h)); t(() => b.append(document.implementation.createDocument('http://www.w3.org/1999/xhtml', 'iframe').documentElement));
    const p = document.createElement('p'); p.textContent = 'done:' + document.querySelectorAll('iframe').length + window.length; b.append(p);`));
  await frame.getByText(/^done/).waitFor({ timeout: 5000 });
  assert.equal(await frame.getByText(/^done/).textContent(), 'done:00');
});

const ENDLESS = {
  while: 'while (true) {}', for: 'for (;;);', do: 'do ; while (1)', 'caught inside': 'for (;;) { try { for (;;) {} } catch (e) {} }', 'with finally': 'function f() { try { f(); } finally { f(); } } f();',
  recursion: 'const fib = n => n < 2 ? n : fib(n - 1) + fib(n - 2); fib(90);', callbacks: 'const a = Array(1e4).fill(1); a.forEach(() => a.forEach(() => a.forEach(() => a.forEach(() => 1))));', promises: '(async () => { while (true) await 0; })();',
  microtasks: 'const f = () => queueMicrotask(f); f();', generator: 'const g = function* () { while (true) yield 1; }; for (const x of g());', spread: 'const it = { [Symbol.iterator]() { return { next: () => ({ value: 1, done: false }) }; } }; try { [...it]; } catch (e) { for (;;) {} }', 'again and again': 'setInterval(() => { try { while (1); } catch (e) {} }, 1);',
  getter: 'const o = { get x() { return this.x2; }, get x2() { return 1; } }; while (o.x);', class: 'class A { x = (() => { for (;;) {} })(); } new A();', labelled: 'a: for (;;) { for (;;) continue a; }',
};
test('endless code is stopped quickly, and XO stays usable', async () => {
  for (const [name, code] of Object.entries(ENDLESS)) {
    const t = Date.now();
    await run(js(code));
    await page.waitForFunction(() => seen.stopped.length, null, { timeout: 8000 }).catch(() => assert.fail(`${name} was not stopped`));
    assert.ok(Date.now() - t < 7000, `${name} took ${Date.now() - t}`);
    assert.equal(await page.locator('iframe').count(), 0, name);
  }
});

test('a frozen or flooding frame is closed', async () => {
  await run(js(`setTimeout(() => /^(a+)+$/.test('a'.repeat(45) + '!'), 300)`)); // no loop to check: only the frame's silence shows it
  await page.waitForFunction(() => seen.stopped.length, null, { timeout: 9000 });
  assert.match((await seen()).stopped[0], /stopped answering/);
  const t = Date.now();
  await run(js(`setInterval(() => { for (let i = 0; i < 1e5; i++) top.postMessage({ xo: 'data', text: 'x' }, '*'); }, 1)`));
  await page.waitForFunction(() => seen.stopped.length, null, { timeout: 9000 });
  assert.ok(Date.now() - t < 9000);
});

test('messages it makes up do nothing in XO, and long ones are cut', async () => {
  await run(js(`for (const m of [{ xo: 'allow' }, { do: 'hello' }, 'x', null, { xo: 'data', text: 'y'.repeat(3e5) }, { xo: 'error', text: '<img src=x onerror=alert(1)>' + 'z'.repeat(5000) }, { xo: 'error', text: { a: 1 } }]) top.postMessage(m, '*');`));
  await wait(300);
  const s = await seen();
  assert.deepEqual(s.data, []);
  assert.ok(s.errors.every((e) => e.length <= 300));
  assert.equal(await page.locator('.permission').count(), 0);
});

test('mistakes and missing parts are reported in words', async () => {
  await assert.rejects(run(js('let a = ;')), /mistake on line 1/);
  await assert.rejects(run('<script type=module>import x from "./a.js"</script>'), /one complete file/);
  await assert.rejects(run('  '), /no code/);
  await run('<img src="https://a.example/x.png"><script src="https://cdn.example/x.js"></script><link rel=stylesheet href="https://fonts.example/a"><script>nope()</script>');
  assert.deepEqual((await page.evaluate(() => last.left)).sort(), ['a picture or sound that is not inside the file', 'a style or font from the internet', 'code from the internet']);
  await wait(200);
  assert.match((await seen()).errors.join(), /nope is not defined/);
});

test('it works with no internet at all', async () => {
  await context.setOffline(true);
  const frame = await run(js('document.getElementById("out").textContent = "offline"'));
  assert.equal(await out(frame), 'offline');
  await context.setOffline(false);
  assert.deepEqual(await page.evaluate(() => ownErrors), []);
});
