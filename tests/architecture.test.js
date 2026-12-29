// Reads XO's own source code and fails if it stops following the agreed design.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ACTIONS } from '../app/core/actions.js';
import { ADS_ON } from '../app/core/ads.js';

const ROOT = path.resolve(import.meta.dirname, '../app');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(dir, f.name)) : [path.join(dir, f.name)]));
const all = walk(ROOT).map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const own = all.filter((f) => f.endsWith('.js') && !f.startsWith('vendor/'));

// Source without comments, so a comment can neither trip nor hide a rule.
const code = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\/])\/\/[^\n]*/gm, '$1');
const imports = (f) => [...code(f).matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((m) => {
  assert.ok(m[1].startsWith('.'), `${f} imports ${m[1]}, which is not one of XO's own files`);
  return path.posix.join(path.posix.dirname(f), m[1]);
});
const usedBy = (target) => own.filter((f) => imports(f).includes(target));
// A plain list of words is not code, although it holds words such as "window". The test below checks that it is only a list.
const WORD_LIST = 'core/hinglish-words.js';
const filesWith = (re) => own.filter((f) => f !== WORD_LIST && re.test(code(f)));

test('the word list for Hinglish holds nothing but words', () => {
  assert.match(read(WORD_LIST), /^(?:\/\/[^\n]*\n)+(?:export const [A-Z]+ = `[\p{L}\p{M}= \n]*`;\n)+$/u);
  assert.match(read(WORD_LIST), /CC BY-SA 4\.0/);
});

test('the parts exist', () => {
  for (const f of ['core/gate.js', 'core/actions.js', 'core/agent.js', 'adapters/runner.js', 'ui/main.js', 'ui/card.js']) assert.ok(own.includes(f), f);
});

test('PERMISSION: only the start-up file touches the runner, and hands it straight to the gate', () => {
  assert.deepEqual(usedBy('adapters/runner.js'), ['ui/main.js']);
  const uses = code('ui/main.js').match(/createRunner/g).length;
  assert.equal(uses, 2, 'createRunner may appear only in its import and in createGate');
  assert.match(code('ui/main.js'), /createGate\(\{\s*run: createRunner\(\{ platform, phone, connectors, browse: browse\.run, mayLeave: \(\) => !doingSteps \}\),/);
});

test('PERMISSION: only the runner can open apps, copy, share or download', () => {
  assert.deepEqual(filesWith(/\.open\(\s*link|window\.open|\.share\(|\.canShare|clipboard|location\.(href\s*=|assign|replace)|\.download\s*=|\.click\(\)/), ['adapters/preview.js', 'adapters/runner.js']);
  // The preview only replaces `window.open` inside the closed frame, so that it does nothing there.
  assert.deepEqual(code('adapters/preview.js').match(/.*(?:window\.open|\.share\(|clipboard\.|location\.(?:href\s*=|assign|replace)|\.click\(\)).*/g).map((l) => l.trim().slice(0, 25)), ['window.open = (link) => {']);
});

test('PERMISSION: only the card files can start an action: a tap on it, or the person\'s own command', () => {
  assert.deepEqual(filesWith(/\.allow\(/), ['ui/card.js']);
  assert.deepEqual(filesWith(/runCommand\(/), ['core/gate.js', 'ui/card.js']);
  // One allow is the yes button, the other is Copy, which can only copy the text beside it.
  assert.equal(code('ui/card.js').match(/gate\.allow\(/g).length, 2);
  assert.match(code('ui/card.js'), /function decide\(\) \{\s*const \{ action \} = current;\s*let running;\s*try \{ running = gate\.allow\(current\.id, current\.print\)/);
  // It runs from the yes button, or when the person picks a contact for the number XO asked for.
  assert.equal(code('ui/card.js').match(/\bdecide\b/g).length, 3);
  assert.match(code('ui/card.js'), /allow\.addEventListener\('click', decide\)/);
  assert.match(code('ui/card.js'), /const number = await pick\(\);[\s\S]{0,120}if \(valid && request\.asks\) decide\(\);/);
  assert.match(code('ui/card.js'), /button\.addEventListener\('click', \(\) => \{\s*try \{\s*const request = gate\.suggest\(\{ kind: 'copy', params: \{ text: getText\(\) \} \}\);\s*gate\.allow\(request\.id, request\.print\)/);
  // Only the start-up file decides that something was commanded. Everything else asks through it.
  assert.deepEqual(filesWith(/\bdoneCard\(/), ['ui/card.js', 'ui/main.js']);
});

test('PERMISSION: a command runs at once, but deleting for good still asks and nothing can spend money', () => {
  // The person's rule of 2026-12-27: no second button after their own command. Deleting was left out until they say so.
  // Kinds with `asks: true` always ask. The others that have a rule ask only when a detail is missing or wrong.
  const kinds = (want) => Object.keys(ACTIONS).filter((k) => want(ACTIONS[k].asks));
  assert.deepEqual(kinds((a) => a === true), ['calendar_delete', 'ad_draft', 'ad_start', 'ad_budget']);
  assert.deepEqual(kinds((a) => typeof a === 'function'), ['call', 'whatsapp', 'reminder', 'calendar_add', 'calendar_change', 'post_schedule']);
  assert.ok(ACTIONS.mail_send.undo >= 5, 'an email cannot be taken back, so it waits a moment');
  assert.equal(ADS_ON, false);
  assert.match(code('core/gate.js'), /if \(isSpending\(raw\?\.kind\)\) throw new Error\(ADS_OFF\)/);
});

test('FREE: XO never asks for a key outside its optional extras', () => {
  for (const f of ['core/agent.js', 'core/smalltalk.js', 'core/writer.js', 'ui/writer.js', 'ui/card.js', 'ui/posts.js', 'ui/prototypes.js', 'ui/video-check.js', 'ui/browse.js']) assert.ok(!/(?:add|enter|paste|need|get|with) (?:a|an|your|the)(?: free)? (?:gemini )?key\b|gemini key\b/i.test(code(f)), f);
});

test('PERMISSION: brains and the agent cannot reach the runner or the screen', () => {
  for (const f of own.filter((x) => x.startsWith('adapters/brain-') || x === 'core/agent.js')) {
    assert.ok(!imports(f).some((i) => /runner|gate|ui\//.test(i)), f);
    assert.ok(!/\bdocument\b|\bwindow\b|\.allow\b/.test(code(f)), f);
  }
});

test('LAYERS: core knows nothing about devices, screens or the internet', () => {
  for (const f of own.filter((x) => x.startsWith('core/'))) {
    for (const i of imports(f)) assert.ok(i.startsWith('core/'), `${f} imports ${i}`);
    if (f === WORD_LIST) continue;
    if (/^core\/prototype-(?:kinds|tools|games)\.js$/.test(f)) continue; // holds the code of ready-made pages as text, which only the closed frame runs
    assert.ok(!/\bfetch\(|\bwindow\b|\bdocument\b|\bnavigator\b|indexedDB|localStorage/.test(code(f)), f);
  }
});

test('LAYERS: adapters do not depend on screens', () => {
  for (const f of own.filter((x) => x.startsWith('adapters/'))) for (const i of imports(f)) assert.ok(!i.startsWith('ui/'), `${f} imports ${i}`);
});

test('LAYERS: no circular imports', () => {
  const visit = (f, trail) => {
    assert.ok(!trail.includes(f), [...trail, f].join(' -> '));
    for (const i of imports(f)) if (own.includes(i)) visit(i, [...trail, f]);
  };
  own.forEach((f) => visit(f, []));
});

test('PRIVACY: only the brains and look-ups go online, and only to listed places', () => {
  assert.deepEqual(filesWith(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/), ['adapters/brain-device.js', 'adapters/brain-gemini.js', 'adapters/brain-ollama.js', 'adapters/bulletins.js', 'adapters/google.js', 'adapters/lookup.js', 'adapters/meaning.js', 'adapters/meta.js', 'adapters/poster.js', 'adapters/site.js', 'adapters/voice.js', 'sw.js']);
  const policy = read('index.html').match(/connect-src ([^;]+);/)[1].split(' ').sort();
  assert.deepEqual(policy, ["'self'", 'blob:', 'data:', 'http://localhost:11434', 'https://*.hf.co', 'https://*.huggingface.co', 'https://generativelanguage.googleapis.com', 'https://huggingface.co', 'https://en.wikipedia.org', 'https://hi.wikipedia.org', 'https://simple.wikipedia.org', 'https://api.open-meteo.com', 'https://geocoding-api.open-meteo.com', 'https://api.gdeltproject.org', 'https://india-disaster-alerts-api.vercel.app', 'https://earthquake.usgs.gov', 'https://r.jina.ai', 'https://pagespeedonline.googleapis.com', 'https://oauth2.googleapis.com', 'https://www.googleapis.com', 'https://gmail.googleapis.com', 'https://graph.facebook.com', 'https://script.google.com', 'https://script.googleusercontent.com', 'https://officialakshitajain-design.github.io'].sort());
});

test('PRIVACY: the Gemini key is read only by the screen file and never in a backup', () => {
  assert.deepEqual(filesWith(/geminiKey/), ['ui/main.js']);
  assert.match(code('adapters/store.js'), /const SAVED = \['messages', 'tasks', 'log', 'memory'\]/);
});

test('CONNECTORS: only the runner can change anything in a connected app', () => {
  assert.deepEqual(filesWith(/connectors\??\.change\b/), ['adapters/runner.js']);
  assert.deepEqual(usedBy('adapters/connectors.js'), ['ui/main.js']);
  for (const f of ['adapters/google-calendar.js', 'adapters/google-mail.js', 'adapters/google.js', 'adapters/meta.js', 'adapters/poster.js']) assert.deepEqual(usedBy(f), ['adapters/connectors.js'], f);
  assert.deepEqual(filesWith(/\.change\(action, attachment\)|\bchange: \{/), ['adapters/google-calendar.js', 'adapters/google-mail.js', 'adapters/meta.js', 'adapters/poster.js', 'adapters/runner.js']);
  // Reading is always a plain GET, so it cannot change anything.
  for (const f of ['adapters/google-calendar.js', 'adapters/google-mail.js']) {
    const reads = code(f).split(/\bchange: \{/)[0];
    assert.ok(!/method:/.test(reads.slice(reads.indexOf('read: {'))), f);
  }
});

test('CONNECTORS: changes are hidden from brains, so only the person\'s own words can start one', () => {
  const kinds = Object.keys(ACTIONS).filter((k) => ACTIONS[k].connector);
  assert.deepEqual(kinds, ['calendar_add', 'calendar_change', 'calendar_delete', 'calendar_plan', 'mail_send', 'post_share', 'post_schedule', 'post_cancel', 'ad_draft', 'ad_start', 'ad_pause', 'ad_budget']);
  for (const k of kinds) { assert.equal(ACTIONS[k].internal, true, k); }
  for (const f of own.filter((x) => x.startsWith('adapters/brain-') || x === 'core/intent.js')) assert.ok(!imports(f).some((i) => /connector|google|mail|meta|ads|posts/.test(i)), f);
});

test('CONNECTORS: XO asks Google for the least it needs', () => {
  const scopes = [...read('core/connectors.js').matchAll(/\$\{GOOGLE\}([\w.]+)/g)].map((m) => m[1]);
  assert.deepEqual(scopes, ['calendar.events.owned', 'gmail.messages.readonly', 'gmail.send']);
});

test('ADS: anything new is made paused, and only starting an ad turns one on', () => {
  const parts = code('core/ads.js').split('export function adParts')[1];
  assert.ok(!/ACTIVE/.test(parts));
  assert.equal(parts.match(/status: 'PAUSED'/g).length, 3);
  const online = code('adapters/meta.js');
  const starting = online.slice(online.indexOf('async function start('), online.indexOf('async function pause('));
  assert.equal(online.match(/'ACTIVE'/g).length, starting.match(/'ACTIVE'/g).length);
  assert.ok(starting.lastIndexOf("'ACTIVE'") > starting.indexOf('p.campaign, { status:'), 'the campaign is turned on last');
});

test('ADS: the Meta key is known to one file, and reading never sends a change', () => {
  assert.deepEqual(filesWith(/metaAccount/), ['adapters/meta.js']);
  const online = code('adapters/meta.js');
  const reads = online.slice(online.indexOf('read: {'), online.indexOf('change: {'));
  assert.ok(!/send\(|post: true/.test(reads));
  assert.ok(!/key/.test(online.slice(online.indexOf('async function status('), online.indexOf('const disconnect')).split('return').slice(1).join('')));
});

test('CONNECTORS: sign-ins stay in the settings, and no client details are in the code', () => {
  assert.deepEqual(filesWith(/googleSignIns|googleClient\b|googlePending/), ['adapters/google.js']);
  for (const f of own.filter((x) => x !== 'core/tiny-weights.js')) assert.ok(!/\d{6,}-\w+\.apps\.googleusercontent|GOCSPX|ya29\.|1\/\/0/.test(read(f)), f);
});

test('PRIVACY: the website check asks first, and a page\'s words stay out of the chat and the brains', () => {
  assert.deepEqual(filesWith(/speedKey/), ['ui/site.js']);
  assert.deepEqual(filesWith(/DOMParser/), ['adapters/book-read.js', 'adapters/bulletins.js', 'adapters/prototype-code.js', 'adapters/site.js']);
  assert.deepEqual(filesWith(/createSiteReader/), ['adapters/site.js', 'ui/main.js']);
  for (const f of own.filter((x) => imports(x).some((i) => /(?:site|audit)\.js$/.test(i)))) assert.ok(['adapters/speed.js', 'core/agent.js', 'core/audit.js', 'ui/main.js', 'ui/site.js'].includes(f), f);
  assert.ok(!imports('ui/site.js').some((i) => /brain|agent|gate|runner/.test(i)));
  // Only the host the person typed and counts are saved.
  assert.deepEqual(code('ui/site.js').match(/said\(.*\)/g), ['said(`I checked ${hostname}. ${summary(result.findings)}`)']);
});

test('PRIVACY: a video stays on the device, except small samples after a yes each time', () => {
  assert.deepEqual(usedBy('adapters/video-read.js'), ['ui/video-check.js']);
  assert.ok(!imports('adapters/video-read.js').some((i) => /brain|runner|google|meta/.test(i)));
  const screen = code('ui/video-check.js');
  assert.ok(!imports('ui/video-check.js').some((i) => /brain|runner|gate|store/.test(i)));
  // The only thing sent is made of the samples, and only `allow` sends it.
  assert.equal(screen.match(/brain\.reply\(/g).length, 1);
  assert.ok(screen.indexOf('brain.reply(') > screen.indexOf('async function allow()'));
  assert.deepEqual(screen.match(/.*allow\(\).*/g).map((l) => l.trim().slice(0, 40)), ["el('div', { class: 'buttons' }, el('butt", 'async function allow() {']);
  assert.deepEqual(filesWith(/\.media\b/), ['adapters/brain-gemini.js', 'adapters/meta.js', 'core/ads.js', 'core/meta-actions.js', 'ui/video-check.js']); // the Meta files use the word for Instagram posts
  assert.match(screen, /tools: \[\]/);
  assert.ok(!/file\.name/.test(screen.slice(screen.indexOf('async function allow()'))));
});

test('PRIVACY: a profile\'s picture and words stay on the device, and out of the chat and the brains', () => {
  assert.deepEqual(usedBy('adapters/read-words.js'), ['ui/books.js', 'ui/profile.js']);
  assert.match(code('adapters/read-words.js'), /langPath: at\(''\), gzip: false, workerPath: at\([^)]+\), corePath: at\([^)]+\), workerBlobURL: false/); // else it would load from another site
  assert.deepEqual(usedBy('core/profile.js'), ['core/agent.js', 'ui/profile.js']);
  assert.deepEqual(imports('core/profile.js'), []);
  assert.ok(!imports('ui/profile.js').some((i) => /brain|agent|gate|runner|store|meta/.test(i)));
  assert.deepEqual(code('ui/profile.js').match(/said\(.*\)/g), ["said(`I checked ${who(facts.username)}. ${summary(result.findings)}`)"]);
});

test('PRIVACY: phone numbers are not part of what brains are told', () => {
  assert.match(code('ui/main.js'), /getFacts: async \(\) => \(await memory\('fact'\)\)/);
});

test('PRIVACY: the district is a setting, so it is not in a backup or sent with a request for warnings', () => {
  assert.deepEqual(filesWith(/[gs]et\('place'/), ['ui/alerts.js']);
  const online = code('adapters/bulletins.js');
  assert.match(online, /get\(MIRROR, \{ signal \}\)/);
  assert.match(online, /get\(QUAKES, \{ signal \}\)/);
  assert.match(online, /const MIRROR = '[^']+\?limit=500';/);
});

test('SAFETY: the warning rules import nothing, because the watcher script is a copy of them', () => {
  assert.deepEqual(imports('core/warnings.js'), []);
});

test('SAFETY: text can never become page code', () => {
  assert.deepEqual(filesWith(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/), ['adapters/prototype-code.js']);
  assert.equal(code('adapters/prototype-code.js').match(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/g).length, 1); // writes the file for the closed frame
  const policy = read('index.html').match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.ok(!/unsafe-inline|'unsafe-eval'/.test(policy));
  assert.ok(policy.startsWith("default-src 'none'"));
});

test('ISOLATION: made code runs only in a closed frame, and only from the Build screen', () => {
  const preview = code('adapters/preview.js');
  assert.deepEqual(filesWith(/createElement\('iframe'\)|el\('iframe'|srcdoc/), ['adapters/preview.js']);
  assert.deepEqual(preview.match(/setAttribute\('sandbox', .*\)/g), ["setAttribute('sandbox', 'allow-scripts allow-forms')"]); // allow-same-origin would open all of XO to it
  assert.ok(!/allow-(?:same|top|popups|modals|downloads)/.test(preview));
  assert.deepEqual(usedBy('adapters/preview.js'), ['ui/prototypes.js']);
  assert.deepEqual(usedBy('adapters/prototype-code.js'), ['adapters/preview.js', 'ui/prototypes.js']);
  assert.deepEqual(usedBy('vendor/acorn.js'), ['adapters/prototype-code.js']);
  assert.ok(!/pageToRun/.test(code('ui/prototypes.js')));
  // The holder has no script of its own, and lets nothing in or out.
  const holder = read('preview.html');
  assert.ok(!/<script|<link|\son\w+=/i.test(holder));
  const policy = holder.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.equal(policy, "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'");
  assert.match(read('index.html'), /frame-src 'self';/);
});

test('ISOLATION: the Build screen cannot reach keys or the runner, and saving goes through the gate', () => {
  assert.ok(!imports('ui/prototypes.js').some((i) => /runner|gate|store|google|meta/.test(i)));
  assert.match(code('ui/main.js'), /createPrototypes\(\{[\s\S]*?share: \(file\) => act\(\{ kind: 'share_file'/);
  assert.ok(!/row\.data/.test(code('core/prototype.js'))); // what was typed into a prototype is never sent to a brain
});

test('FREE: there is no server part and nothing to pay for', () => {
  for (const f of all) assert.match(f, /\.(html|css|js|svg|png|webmanifest|wasm|txt|woff2|traineddata|bin)$/, f);
  assert.deepEqual(filesWith(/require\(|from ['"]node:|process\.env/), []);
});

test('OFFLINE: every file the app needs is saved on the device', () => {
  const saved = [...read('sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]);
  for (const f of own.filter((x) => x !== 'sw.js')) assert.ok(saved.includes(f), `${f} is missing from sw.js`);
  for (const f of saved.filter(Boolean)) assert.ok(all.includes(f), `${f} is listed in sw.js but does not exist`);
});

test('UPDATES: the version people see is the version that is installed', () => {
  assert.equal(`xo-${read('core/version.js').match(/VERSION = '(\d+)'/)[1]}`, read('sw.js').match(/VERSION = '([^']+)'/)[1]);
});

test('INSIGHT: what XO notices is only words, and never leaves the device', () => {
  // Noticing reads what it is given. It cannot act, store, go online or reach a brain.
  for (const f of ['core/observe.js', 'core/deduce.js']) assert.ok(!imports(f).some((i) => /gate|actions|brain|agent|tiny/.test(i)), f);
  assert.deepEqual(usedBy('core/observe.js'), ['core/deduce.js', 'ui/notes.js']);
  assert.ok(!imports('ui/notes.js').some((i) => /gate|actions|runner|brain|adapters/.test(i)));
  // A suggestion is sent from exactly one place, by a tap.
  const notes = code('ui/notes.js');
  assert.equal(notes.match(/command\(/g).length, 1);
  assert.match(notes, /const send = \(say\) => \(\) => command\(say\)/);
  for (const use of notes.match(/.*\bsend\(.*/g).filter((l) => !/const send/.test(l))) assert.match(use, /onclick: send\(/);
  // The report is not saved in the chat, which is what a brain is given.
  assert.match(code('ui/main.js'), /result\.private \? '\(I said what I had noticed\.\)' : live\.textContent/);
  assert.equal(code('core/observe.js').match(/\bkind: '/g).length, code('core/observe.js').match(/\bbecause: /g).length, 'every remark carries its evidence');
});

test('CREATE: pictures, videos, notes and logos are made on the device, and leave only through the share card', () => {
  for (const f of ['adapters/film.js', 'adapters/hand.js', 'adapters/logo.js']) assert.deepEqual(usedBy(f), ['ui/create.js'], f);
  assert.deepEqual(usedBy('adapters/scene.js').sort(), ['adapters/film.js', 'adapters/logo.js', 'ui/create.js']);
  for (const f of ['ui/create.js', 'adapters/film.js', 'adapters/hand.js', 'adapters/logo.js', 'adapters/scene.js']) assert.ok(!/\bfetch\(|https?:\/\/(?!www\.w3\.org)|getBrain|gemini/i.test(code(f)), f);
  assert.deepEqual(usedBy('vendor/art.js'), ['adapters/scene.js']);
});

test('BOOKS: a book stays on the device, out of the chat that brains are given, and out of the backup', () => {
  const files = ['core/book.js', 'core/book-text.js', 'core/book-search.js', 'core/book-study.js', 'core/book-words.js', 'adapters/book-read.js', 'adapters/book-store.js', 'ui/books.js'];
  for (const f of files) assert.ok(!imports(f).some((i) => /brain|gate|runner|lookup|google|meta\.js|poster|agent|adapters\/store/.test(i)), f);
  for (const f of files) assert.ok(!/https?:\/\/|\bfetch\(/.test(code(f)), f);
  // Only these can open the file or the place where books are kept.
  for (const f of ['adapters/book-read.js', 'adapters/book-store.js']) assert.deepEqual(usedBy(f), ['ui/books.js'], f);
  assert.deepEqual(filesWith(/xo-books/), ['adapters/book-store.js']);
  assert.deepEqual(usedBy('core/book.js'), ['ui/main.js']);
  assert.deepEqual(own.filter((f) => /vendor\/pdf/.test(code(f))).filter((f) => f !== 'sw.js'), ['adapters/book-read.js']);
  for (const f of ['adapters/meaning.js', 'adapters/second-look.js']) assert.deepEqual(usedBy(f), ['ui/books.js'], f);
  // The only address is that of the open model, at one fixed version. The question and the book are not part of it.
  assert.deepEqual(code('adapters/second-look.js').match(/https:[^']+/g).map((u) => u.split('/').slice(2, 7).join('/')), ['huggingface.co/Mozilla/all-MiniLM-L6-v2-GGUF/resolve/d5af1fc4fa1fd5d247bde5b55610174c9586e4cd']);
  assert.ok(!/\bfetch\(/.test(code('adapters/second-look.js')));
  assert.deepEqual(code('adapters/meaning.js').match(/fetch\(.*?\)\)/g), ["fetch(new URL('../vendor/meaning.bin', import.meta.url))"]); // XO's own file, and nothing is sent
  assert.match(code('adapters/book-read.js'), /isEvalSupported: false/);
  // The chat shows passages, but an extra brain is given one line instead of them.
  assert.match(code('ui/main.js'), /\(result\.type === 'book' \|\| result\.fromBook\) && \{ book: true \}/);
  assert.match(code('core/agent.js'), /content: book \? '\(I answered from a book that stays on this device\.\)' : content/);
});

test('GAMES: the rules know nothing about screens, and are written into the finished file as they stand', () => {
  assert.deepEqual(imports('core/game-engine.js'), []);
  assert.deepEqual(usedBy('core/game-engine.js'), ['core/prototype-games.js']);
});

test('VOICE: a script is read on the device. Only the voice files are fetched, from one address, and each is checked', () => {
  const get = code('adapters/voice.js');
  assert.deepEqual(get.match(/fetch\([^)]*\)/g), ["fetch(address, { signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })"]);
  assert.match(get, /const address = VOICE_PLACE \+ file;/);
  assert.match(read('core/voices.js'), /VOICE_PLACE = 'https:\/\/officialakshitajain-design\.github\.io\/xo\/voice\/\d+\/';/);
  assert.match(get, /if \(at !== bytes \|\| await hash\(out\) !== print\) throw/);
  // The part that sees the words cannot go online, reach a brain, or store anything.
  assert.deepEqual(imports('adapters/voice-worker.js'), ['vendor/ort.js']);
  assert.ok(!/fetch|caches|indexedDB|XMLHttpRequest|https?:/.test(code('adapters/voice-worker.js')));
  assert.deepEqual(usedBy('vendor/ort.js'), ['adapters/voice-worker.js']);
  for (const f of ['adapters/voice.js', 'adapters/sound-file.js']) assert.deepEqual(usedBy(f), ['ui/create.js'], f);
});

test('VOICE: the voices are ready-made, nobody can be copied, and people are told to say that it is AI', () => {
  assert.ok(!/clon|getUserMedia|microphone/i.test(code('adapters/voice.js') + code('adapters/voice-worker.js') + code('core/voices.js')));
  assert.match(read('ui/create.js'), /say "AI voice" in your caption/);
  // The voice files outlive a new version of XO, and the service worker does not keep a second copy.
  assert.match(code('adapters/voice.js'), /const STORE = 'voice-1'/);
  assert.match(read('sw.js'), /pathname\.includes\('\/voice\/'\)\) return;/);
  assert.match(read('sw.js'), /startsWith\('xo-'\)/);
});
