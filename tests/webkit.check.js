// Runs XO in WebKit, the engine Safari uses on the iPad. Linux only.
// Needs: apt install webkit2gtk-driver xvfb. Usage: xvfb-run -a node tests/webkit.check.js [model.gguf] [clip]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from './serve.js';

const [model, clip] = process.argv.slice(2);
const server = await serve({ ...(model && { '/model.gguf': path.resolve(model) }), ...(clip && { '/clip': path.resolve(clip) }) });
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
  await step('asks before acting, then acts', () => run(`${send} window.opened = []; window.open = (l) => { opened.push(l); return {}; };
    await say('youtube pe lofi music search karo'); if (opened.length) throw new Error('acted early');
    [...document.querySelectorAll('.permission button')].find(b => b.textContent === 'Allow').click();
    if (opened.length !== 1) throw new Error('did not act'); return opened;`));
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
  await step('photo: opens, colours and saves', () => run(`const { previewPhoto, savePhoto } = await import('./adapters/photo.js'); const { buildTable, cleanRecipe, LOOKS } = await import('./core/look.js');
    const c = new OffscreenCanvas(4032, 3024); const x = c.getContext('2d'); x.fillStyle = '#a06030'; x.fillRect(0, 0, 4032, 3024);
    const f = new File([await c.convertToBlob({ type: 'image/jpeg' })], 'p.jpg', { type: 'image/jpeg' });
    const small = await previewPhoto(f); const out = await savePhoto(f, buildTable(cleanRecipe(LOOKS.mono.set))); const back = (await previewPhoto(out.file)).pixels.data;
    if (Math.abs(back[0] - back[2]) > 4) throw new Error('not grey: ' + back.slice(0, 3)); return [small.pixels.width, out.width, out.height, out.file.type];`));
  await step('colour: graphics chip matches processor', () => run(`const { createGrader } = await import('./adapters/grade.js'); const { buildTable, cleanRecipe, LOOKS } = await import('./core/look.js');
    const out = [true, false].map((graphics) => { const x = new OffscreenCanvas(64, 64).getContext('2d', { alpha: false }); for (let i = 0; i < 64; i++) { x.fillStyle = 'rgb(' + i * 4 + ' 90 ' + (255 - i * 4) + ')'; x.fillRect(0, i, 64, 1); }
      const g = createGrader(buildTable(cleanRecipe(LOOKS.cinematic.set)), 64, 64, { graphics }); g.apply(x); return [g.usesGraphics, x.getImageData(0, 0, 64, 64).data]; });
    const worst = Math.max(...out[0][1].map((v, i) => Math.abs(v - out[1][1][i]))); if (worst > 3) throw new Error('differs by ' + worst); return { usedGraphics: out[0][0], worst };`));
  if (clip) await step('video', () => run(`const { makeVideo } = await import('./adapters/video.js'); const b = await (await fetch(args[0])).blob();
    const r = await makeVideo({ clips: [{ file: new File([b], 'c.webm'), start: 1, end: 3 }], shape: 'vertical', captions: 'Hi' }); return [r.file.name, r.file.size, r.lostSound];`, `${server.url}/clip`));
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
  const shot = await call('GET', `${base}/screenshot`);
  fs.writeFileSync(process.env.SHOT || '/tmp/xo-webkit.png', Buffer.from(shot, 'base64'));
} catch (e) { failed = true; console.log('FAILED ', e.message); } finally {
  if (base) await call('DELETE', base).catch(() => {});
  driver.kill();
  server.close();
}
process.exit(failed ? 1 : 0);
