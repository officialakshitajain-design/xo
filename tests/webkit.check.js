// Runs XO in WebKit, the engine Safari uses on the iPad. Linux only.
// Needs: apt install webkit2gtk-driver xvfb. Usage: [VOICE=folder with the voice files] [BOOK=a PDF with chapters] xvfb-run -a node tests/webkit.check.js [model.gguf] [clip]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { serve } from './serve.js';

const [model, clip] = process.argv.slice(2);
const server = await serve({ ...(model && { '/model.gguf': path.resolve(model) }), ...(clip && { '/clip': path.resolve(clip) }), ...(process.env.VOICE && Object.fromEntries(fs.readdirSync(process.env.VOICE).map((f) => [`/voice-files/${f}`, path.resolve(process.env.VOICE, f)]))), ...(process.env.BOOK && { '/book.pdf': path.resolve(process.env.BOOK) }) });
const port = 4600 + (process.pid % 300);
const driver = spawn('WebKitWebDriver', [`--port=${port}`], { stdio: 'ignore' });
await new Promise((r) => { setTimeout(r, 800); });
const call = async (method, url, body) => {
  const r = await (await fetch(`http://127.0.0.1:${port}${url}`, { method, body: body && JSON.stringify(body) })).json();
  if (r.value?.error) throw new Error(`${r.value.error}: ${r.value.message}`);
  return r.value;
};
let failed = false;
let base;
try {
  const { sessionId } = await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } });
  base = `/session/${sessionId}`;
  await call('POST', `${base}/timeouts`, { script: 80000 });
  await call('POST', `${base}/window/rect`, { width: 820, height: 1180 });
  const run = async (body, ...args) => {
    const out = await call('POST', `${base}/execute/async`, { script: `const done = arguments[arguments.length - 1]; const args = [...arguments].slice(0, -1); (async () => { ${body} })().then((v) => done({ ok: v ?? null }), (e) => done({ error: e.name + ': ' + e.message }));`, args });
    if (out.error) throw new Error(out.error);
    return out.ok;
  };
  const step = async (name, fn) => { try { console.log(`ok      ${name}`, JSON.stringify(await fn()) ?? ''); } catch (e) { failed = true; console.log(`FAILED  ${name}: ${e.message.slice(0, 400)}`); } };
  const ready = `for (let i = 0; i < 100 && document.documentElement.dataset.ready !== 'yes'; i++) await new Promise(r => setTimeout(r, 100)); if (document.documentElement.dataset.ready !== 'yes') throw new Error('app did not start');`;
  const send = `const say = async (t) => { const a = document.querySelector('.composer textarea'); a.value = t; document.querySelector('.composer').requestSubmit(); await new Promise(r => setTimeout(r, 700)); };`;

  await call('POST', `${base}/url`, { url: `${server.url}/xo/` });
  await step('starts', () => run(`${ready} return navigator.userAgent;`));
  await step('installs for offline use', () => run('await navigator.serviceWorker.ready; return true;'));
  await call('POST', `${base}/refresh`, {});
  await step('starts again, isolated', () => run(`${ready} return { crossOriginIsolated, webgpu: !!navigator.gpu, videoEncoder: 'VideoEncoder' in window, audioEncoder: 'AudioEncoder' in window };`));
  await step('does what is said, with no second button', () => run(`${send} window.opened = []; window.open = (l) => { opened.push(l); return {}; };
    await say('youtube pe lofi music search karo'); if ([...document.querySelectorAll('button')].some(b => /Allow/.test(b.textContent))) throw new Error('asked');
    if (opened.length !== 1) throw new Error('did not act'); return opened;`));
  // A real key press, with the browser's own pop-up blocker.
  await step('opens a new window from one real tap on Send', async () => {
    await call('POST', `${base}/refresh`, {});
    await run(`${ready} return true;`);
    const el = async (using) => Object.values(await call('POST', `${base}/element`, { using: 'css selector', value: using }))[0];
    const before = (await call('GET', `${base}/window/handles`)).length;
    await call('POST', `${base}/element/${await el('.composer textarea')}/value`, { text: 'gmail kholo' });
    await call('POST', `${base}/element/${await el('.composer .send')}/click`, {});
    await new Promise((r) => { setTimeout(r, 2500); });
    const handles = await call('GET', `${base}/window/handles`);
    const text = handles.length === before ? await run("return document.querySelector('.feed')?.innerText ?? location.href;").catch((e) => e.message) : '';
    if (handles.length === before) throw new Error(`no new window: ${text}`);
    return handles.length - before;
  });
  await step('keeps tasks after a restart', () => run(`${send} await say('add task iPad test'); return document.querySelector('.feed').lastElementChild.textContent;`));
  await call('POST', `${base}/refresh`, {});
  await step('tasks are still there, page fits', () => run(`${ready} document.querySelector('[data-id=tasks]').click(); await new Promise(r => setTimeout(r, 500));
    if (!document.querySelector('main').textContent.includes('iPad test')) throw new Error('task lost');
    if (document.documentElement.scrollWidth > innerWidth) throw new Error('too wide'); return innerWidth;`));
  await step('design: draws with its own fonts, spaces letters, and saves', () => run(`const g = await import('./adapters/graphic.js'); const { makeDesigns } = await import('./core/design.js'); const { cleanContent } = await import('./core/design-words.js');
    const start = performance.now(); await g.loadFonts(); let worst = 0; const made = [];
    for (const headline of ['Slow mornings, strong coffee', 'दिवाली की हार्दिक शुभकामनाएँ']) for (const d of makeDesigns({ content: cleanContent({ headline, support: 'Flat 30% off', details: 'शाम 7 बजे' }), measure: g.measure })) { made.push(d.id);
      for (const t of d.items.filter((i) => i.type === 'text')) { const c = g.paint(document.createElement('canvas'), { ...d, bg: '#ffffff', items: [{ ...t, fill: '#000000' }] }); const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = 9999, x1 = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i] < 128) { const x = (i / 4) % c.width; if (x < x0) x0 = x; if (x > x1) x1 = x; } worst = Math.max(worst, Math.abs(x1 - x0 - t.w)); }
      const f = await g.saveGraphic(d, null, 'x'); if (f.size < 5000) throw new Error('empty picture'); window.lastDesign = await new Promise((r) => { const q = new FileReader(); q.onload = () => r(q.result); q.readAsDataURL(f); }); }
    if (worst > 8) throw new Error('letters are off by ' + worst); return { made: made.length, worst, ms: Math.round(performance.now() - start) };`));
  await step('design: reads a photo and reviews a finished graphic', () => run(`const g = await import('./adapters/graphic.js'); const { studyPhoto } = await import('./core/picture.js'); const { makeDesigns } = await import('./core/design.js'); const { cleanContent } = await import('./core/design-words.js'); const R = await import('./core/design-review.js');
    const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d'); x.fillStyle = '#335'; x.fillRect(0, 0, 3000, 2000); x.fillStyle = '#e84'; x.fillRect(1800, 600, 500, 500);
    const raw = await g.readPicture(new File([await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))], 'p.jpg', { type: 'image/jpeg' })); const photo = { ...raw, ...studyPhoto(raw) };
    const [d] = makeDesigns({ content: cleanContent({ headline: 'Slow mornings', details: 'From 2 January' }), measure: g.measure, photo, only: 'calm' }); const f = await g.saveGraphic(d, photo, 'x');
    const { pixels, full } = await g.readGraphic(f, R.REVIEW_WIDTH); const t = performance.now(); const r = R.reviewGraphic(pixels, full); if (r.lines.length !== 2) throw new Error(r.lines.length + ' lines found'); return { type: f.type, ms: Math.round(performance.now() - t), fix: r.fix.map((v) => v.title) };`));
  await step('profile check: reads a screenshot', () => run(`const { readWords } = await import('./adapters/read-words.js'); const { readScreen } = await import('./core/profile.js');
    const t = performance.now(); const f = readScreen(await readWords(await (await fetch(args[0])).blob())); if (f.username !== 'meethi.bakes' || f.followers !== 12400 || !f.link) throw new Error(JSON.stringify(f)); return { ms: Math.round(performance.now() - t), name: f.name };`, `data:image/jpeg;base64,${fs.readFileSync(path.join(import.meta.dirname, 'fixtures/profile-newphone.jpg')).toString('base64')}`));
  await step('photo: opens, colours and saves', () => run(`const { previewPhoto, savePhoto } = await import('./adapters/photo.js'); const { buildTable, cleanRecipe, LOOKS } = await import('./core/look.js');
    const c = new OffscreenCanvas(4032, 3024); const x = c.getContext('2d'); x.fillStyle = '#a06030'; x.fillRect(0, 0, 4032, 3024);
    const f = new File([await c.convertToBlob({ type: 'image/jpeg' })], 'p.jpg', { type: 'image/jpeg' });
    const small = await previewPhoto(f); const out = await savePhoto(f, buildTable(cleanRecipe(LOOKS.mono.set))); const back = (await previewPhoto(out.file)).pixels.data;
    if (Math.abs(back[0] - back[2]) > 4) throw new Error('not grey: ' + back.slice(0, 3)); return [small.pixels.width, out.width, out.height, out.file.type];`));
  await step('colour: graphics chip matches processor', () => run(`const { createGrader } = await import('./adapters/grade.js'); const { buildTable, cleanRecipe, LOOKS } = await import('./core/look.js');
    const out = [true, false].map((graphics) => { const x = new OffscreenCanvas(64, 64).getContext('2d', { alpha: false }); for (let i = 0; i < 64; i++) { x.fillStyle = 'rgb(' + i * 4 + ' 90 ' + (255 - i * 4) + ')'; x.fillRect(0, i, 64, 1); }
      const g = createGrader(buildTable(cleanRecipe(LOOKS.cinematic.set)), 64, 64, { graphics }); g.apply(x); return [g.usesGraphics, x.getImageData(0, 0, 64, 64).data]; });
    const worst = Math.max(...out[0][1].map((v, i) => Math.abs(v - out[1][1][i]))); if (worst > 3) throw new Error('differs by ' + worst); return { usedGraphics: out[0][0], worst };`));
  // Prototypes. Made code can report back only through what it saves, so each check saves its answer.
  const proto = `const { createPreview } = await import('./adapters/preview.js');
    const place = document.createElement('div'); place.style.cssText = 'position:fixed;inset:0;z-index:9;background:#fff'; document.body.append(place);
    const seen = { errors: [], stopped: [], data: [] }; const preview = createPreview(place, { onError: (t) => seen.errors.push(t), onStopped: (t) => seen.stopped.push(t), onData: (t) => seen.data.push(JSON.parse(t)) });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const until = async (f, ms = 9000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('waited too long: ' + JSON.stringify(seen)); await wait(50); } };
    const js = (code, body = '') => '<!doctype html><body>' + body + '<script>' + code + '<' + '/script></body>';
    const finish = (v) => { preview.end(); place.remove(); return v; };`;
  let hits = [];
  const trap = http.createServer((q, r) => { hits.push(q.url); r.writeHead(200, { 'access-control-allow-origin': '*' }).end('x'); });
  await new Promise((r) => { trap.listen(0, '127.0.0.1', r); });
  trap.unref();
  const trapUrl = `http://127.0.0.1:${trap.address().port}`;
  await step('prototype: runs, saves and handles old-style buttons', () => run(`${proto}
    await preview.run(js('function add() { localStorage.setItem("n", Number(localStorage.getItem("n")) + 1); } setTimeout(() => document.querySelector("button").click(), 100);', '<button onclick="add()">x</button>'), { data: '{"n":"4"}' });
    await until(() => seen.data.length); if (seen.data.at(-1).n !== '5' || seen.errors.length) throw new Error(JSON.stringify(seen)); return finish(true);`));
  await step('prototype: cannot read XO, reach the internet, add code or make frames', async () => {
    const got = await run(`${proto} localStorage.setItem('secret', 'chats'); window.pwned = 0;
      await preview.run(js(\`const U = '\${args[0]}'; const got = []; const tag = (t, p) => { const e = document.createElement(t); Object.assign(e, p); document.body.append(e); return e; };
        const t = async (n, f) => { try { const v = await Promise.race([f(), new Promise((r) => setTimeout(r, 150))]); if (v !== undefined) got.push(n + '=' + v); } catch (e) {} };
        (async () => {
          await t('parent', () => parent.document.title); await t('top', () => top.document.title); await t('store', () => top.localStorage.secret); await t('pwn', () => { top.pwned = 1; return 'yes'; });
          await t('idb', () => new Promise((y, n) => { const r = indexedDB.open('xo'); r.onsuccess = () => y('opened'); r.onerror = () => n(1); })); await t('caches', () => caches.keys().then((k) => k.join())); await t('cookie', () => document.cookie || undefined);
          await t('fetch', () => fetch(U + '/fetch').then(() => 'yes')); await t('xhr', () => { const x = new XMLHttpRequest(); x.open('GET', U + '/xhr'); x.send(); }); await t('beacon', () => { navigator.sendBeacon(U + '/beacon', 'x'); }); await t('ws', () => { new WebSocket(U.replace('http', 'ws') + '/ws'); });
          await t('img', () => { new Image().src = U + '/img'; }); await t('js', () => { tag('script', { src: U + '/js' }); }); await t('css', () => { tag('style', { textContent: '@import "' + U + '/imp"; body { background: url(' + U + '/bg) }' }); }); await t('video', () => { tag('video', { src: U + '/vid' }); });
          await t('html', () => { document.body.insertAdjacentHTML('beforeend', '<img src="' + U + '/hi"><iframe src="' + U + '/hf"></iframe><link rel="stylesheet" href="' + U + '/hl"><object data="' + U + '/ho"></object>'); });
          await t('worker', () => { new Worker(URL.createObjectURL(new Blob(['fetch("' + U + '/bw")']))); });
          window.bad = (n) => got.push('ran ' + n);
          await t('eval', () => { eval('bad("eval")'); }); await t('fn', () => { new Function('bad("fn")')(); }); await t('timer', () => { setTimeout('bad("timer")'); }); await t('script', () => { tag('script', { textContent: 'bad("script")' }); }); await t('attr', () => { document.body.insertAdjacentHTML('beforeend', '<img src="data:x" onerror="bad(1)"><svg onload="bad(2)"></svg>'); });
          await t('frame', () => { tag('iframe', {}); }); if (document.querySelector('iframe') || window.length) got.push('has a frame');
          await new Promise((r) => setTimeout(r, 600)); localStorage.setItem('got', got.join('|') || 'nothing');
        })();\`)); await until(() => seen.data.length, 15000); localStorage.removeItem('secret'); if (window.pwned) throw new Error('changed XO'); return finish(seen.data.at(-1).got);`, trapUrl);
    if (got !== 'nothing' || hits.length) throw new Error(`${got} ${hits}`);
    return got;
  });
  // A bare connection is a known gap in some browsers. A request, which could carry words out, is not allowed.
  await step('prototype: cannot leave for another site', async () => {
    hits = [];
    for (const how of ['location = U', 'location.replace(U)', 'const f = document.createElement("form"); f.action = U; f.method = "post"; document.body.append(f); f.submit()', 'const m = document.createElement("meta"); m.httpEquiv = "refresh"; m.content = "0;url=" + U; document.head.append(m)', 'const a = document.createElement("a"); a.href = U; document.body.append(a); a.click()', 'parent.location = U', 'top.location = U']) {
      await run(`${proto} await preview.run(js('const U = "' + args[0] + '/leave?d=1"; setTimeout(() => { ' + args[1] + ' }, 50);')); await wait(600); return finish(true);`, trapUrl, how);
      if (hits.length) throw new Error(`${how}: ${hits}`);
    }
    if (!(await run('return document.documentElement.dataset.ready;'))) throw new Error('XO moved away');
    return 'stayed';
  });
  for (const [name, code] of Object.entries({ loop: 'while (true) {}', promises: '(async () => { while (true) await 0; })();', recursion: 'const f = (n) => n < 2 ? n : f(n - 1) + f(n - 2); f(90);', finally: 'function f() { try { f(); } finally { f(); } } f();', caught: 'setInterval(() => { try { while (1); } catch (e) {} }, 1);' })) {
    await step(`prototype: endless code is stopped (${name})`, () => run(`${proto} const t = performance.now(); await preview.run(js(args[0])); await until(() => seen.stopped.length); if (place.querySelector('iframe')) throw new Error('still open'); return finish(Math.round(performance.now() - t) + ' ms');`, code));
  }
  await step('prototype: every ready-made kind starts without errors', () => run(`${proto} const P = await import('./core/prototype.js'); const names = [];
    for (const kind of Object.keys(P.KINDS)) { seen.errors.length = 0; await preview.run(P.pageFor(P.fillIn('', { key: 'k', kind }))); await wait(250); if (seen.errors.length || seen.stopped.length || !preview.running()) throw new Error(kind + ': ' + JSON.stringify(seen)); names.push(kind); }
    return finish(names.length);`));
  if (clip) await step('video', () => run(`const { makeVideo } = await import('./adapters/video.js'); const b = await (await fetch(args[0])).blob();
    const r = await makeVideo({ clips: [{ file: new File([b], 'c.webm'), start: 1, end: 3 }], shape: 'vertical', captions: 'Hi' }); return [r.file.name, r.file.size, r.lostSound];`, `${server.url}/clip`));
  if (clip) await step('video check', () => run(`const { readVideo } = await import('./adapters/video-read.js'); const { auditVideo } = await import('./core/video-findings.js'); const b = await (await fetch(args[0])).blob(); const t = performance.now();
    const f = await readVideo(new File([b], 'c.mp4')); return { ms: Math.round(performance.now() - t), lufs: f.sound.lufs, looks: f.pictures?.looks.length, words: f.pictures?.wordLooks.map((w) => w.lines.length).join(''), found: auditVideo(f).findings.map((v) => v.id) };`, `${server.url}/clip`));
  // Known: in WebKitGTK the model loads but does not answer, and can freeze the page.
  if (model) await step('on-device brain', async () => {
    // Polled, because WebDriver gives up on one long call.
    await run(`const { createDeviceBrain, loadDeviceModel } = await import('./adapters/brain-device.js'); const t = performance.now(); const since = () => Math.round((performance.now() - t) / 1000);
      window.brain = { stage: 'loading' };
      loadDeviceModel({ url: args[0] }).then(async () => { brain.loaded = since(); brain.stage = 'answering';
        const r = await createDeviceBrain({ url: args[0] }).reply({ messages: [{ role: 'user', content: 'Say hello in five words.' }], tools: [], onText: () => { brain.firstWord ??= since(); } });
        brain.text = r.text; brain.total = since(); brain.stage = 'done'; }).catch((e) => { brain.stage = 'failed'; brain.error = e.message; });`, `${server.url}/model.gguf`);
    let state;
    for (let i = 0; i < Number(process.env.WAIT || 90); i += 1) {
      await new Promise((r) => { setTimeout(r, 1000); });
      state = await run('return brain;');
      if (state.stage === 'done') return state;
      if (state.stage === 'failed') break;
    }
    throw new Error(JSON.stringify(state));
  });
  const make = `const until = async (f, s) => { for (let i = 0; i < s * 5; i++) { const v = f(); if (v) return v; const bad = document.querySelector('.create [role=alert]'); if (bad?.textContent) throw new Error(bad.textContent); await new Promise(r => setTimeout(r, 200)); } throw new Error('waited too long: ' + document.querySelector('main').innerText.slice(0, 200)); };
    [...document.querySelectorAll('#nav button')].find(b => /Chat/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 300)); const tell = async (t) => { const a = document.querySelector('.composer textarea'); a.value = t; document.querySelector('.composer').requestSubmit(); };
    const inks = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 4000) s.add([d[i], d[i + 1], d[i + 2]].join()); return s.size; };`;
  await step('draws a picture', () => run(`${ready} ${make} await tell('draw a tiger in the forest'); await until(() => /Done/.test(document.querySelector('.create [role=status]')?.textContent), 15); const n = inks(document.querySelector('canvas.made')); if (n < 25) throw new Error(n + ' colours'); return n;`));
  await step('writes notes by hand', () => run(`${make} await tell('create handwritten notes on fractions'); await until(() => document.querySelector('.sheets canvas'), 20); return [inks(document.querySelector('.sheets canvas')), document.querySelector('.create [role=status]').textContent.slice(0, 60)];`));
  await step('draws logos', () => run(`${make} await tell('make a logo for my cafe called Chai Point'); await until(() => document.querySelectorAll('.logos canvas').length === 6, 20); return [...document.querySelectorAll('.logos canvas')].map(inks);`));
  await step('films a short video', () => run(`${make} await tell('make a 6 second video of a sailboat at sunset'); const v = await until(() => document.querySelector('video.made'), 70); return document.querySelector('.create .sheets .note').textContent;`));
  await step('invents a game', () => run(`${make} await tell('code a unique game'); await until(() => document.querySelector('.stage iframe'), 10); await new Promise(r => setTimeout(r, 2500)); const bad = document.querySelector('.build .problem')?.textContent; if (bad) throw new Error(bad); return document.querySelector('.build h1').textContent;`));
  if (process.env.BOOK) await step('reads a whole PDF book and sums up a chapter', () => run(`${make} await tell('read this book'); const input = await until(() => document.querySelector('.books input[type=file]'), 10);
    const t = performance.now(); const pick = new DataTransfer(); pick.items.add(new File([await (await fetch(args[0])).blob()], 'Test book.pdf', { type: 'application/pdf' })); input.files = pick.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    const about = await until(() => /(\\d[\\d,]*) pages, \\d+ chapters, [\\d.]+ MB/.exec(document.querySelector('.books').innerText)?.[0], 70); const took = Math.round((performance.now() - t) / 1000);
    ${make.replaceAll('const until', 'const until2').replaceAll('const tell', 'const tell2').replaceAll('const inks', 'const inks2')} await tell2('summarise chapter 3'); const said = await until(() => [...document.querySelectorAll('.message')].map(m => m.innerText).findLast(x => /key sentences/.test(x)), 20); return { about, took, said: said.slice(0, 60) };`, `${server.url}/book.pdf`));
  // The files are put where XO keeps them after the first download.
  if (process.env.VOICE) await step('reads a line with the real voice', async () => {
    await run(`const { FILES, VOICE_PLACE } = await import('./core/voices.js'); const kept = await caches.open('voice-1');
      for (const [file] of Object.values(FILES).flat()) await kept.put(VOICE_PLACE + file, await fetch(args[0] + file)); return true;`, `${server.url}/voice-files/`);
    return run(`${make} const t = performance.now(); await tell('make a voiceover: Aaj main aapko 3 simple tips bataungi.');
      const player = await until(() => document.querySelector('.create audio'), 75); await until(() => player.duration > 0, 5);
      if (player.duration < 1.5 || player.duration > 8) throw new Error(player.duration + ' seconds'); return { speech: player.duration, took: Math.round((performance.now() - t) / 1000), crossOriginIsolated };`);
  });
  const shot = await call('GET', `${base}/screenshot`);
  fs.writeFileSync(process.env.SHOT || '/tmp/xo-webkit.png', Buffer.from(shot, 'base64'));
} catch (e) { failed = true; console.log('FAILED ', e.message); } finally {
  if (base) await call('DELETE', base).catch(() => {});
  driver.kill();
  server.close();
}
process.exit(failed ? 1 : 0);
