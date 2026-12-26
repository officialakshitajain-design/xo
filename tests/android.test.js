// Checks the Android app's code against the agreed design, without needing a phone.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { addInstalledApps, APPS, findApp } from '../app/core/apps.js';
import { readCommand } from '../app/core/commands.js';
import { createGate } from '../app/core/gate.js';
import { createRunner } from '../app/adapters/runner.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/gm, '$1');
const java = (f) => read(`android/src/app/xo/assistant/${f}.java`);
const manifest = read('android/AndroidManifest.xml').replace(/<!--[\s\S]*?-->/g, '');
const NOW = new Date(2026, 11, 23, 14, 0);

test('PERMISSION: only the runner can make the phone do something', () => {
  const app = fs.readdirSync(path.join(ROOT, 'app'), { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('vendor'));
  const using = (re) => app.filter((f) => re.test(read(`app/${f}`)));
  assert.deepEqual(using(/\.act\(/).sort(), ['adapters/phone.js', 'adapters/runner-phone.js']);
  assert.deepEqual(using(/XOPhone/).sort(), ['adapters/phone.js', 'adapters/preview.js']);
  assert.deepEqual(using(/from '.*runner-phone\.js'/), ['adapters/runner.js']);
});

test('PERMISSION: the phone app asks Android only for what it needs, and never for messages, contacts, calls or the screen', () => {
  const asked = [...manifest.matchAll(/uses-permission android:name="[\w.]*\.(\w+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(asked, ['INTERNET', 'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED', 'SCHEDULE_EXACT_ALARM', 'SET_ALARM', 'USE_EXACT_ALARM']);
  assert.ok(!/AccessibilityService|NotificationListener|BIND_/.test(manifest));
});

test('SAFETY: the window shows only XO\'s own files, and other apps can reach only the main screen', () => {
  assert.match(java('MainActivity'), /shouldOverrideUrlLoading[\s\S]*?return true;/);
  assert.equal(java('MainActivity').match(/loadUrl\(/g).length, 1);
  assert.equal(manifest.match(/android:exported="true"/g).length, 1);
  assert.match(java('Bridge'), /ACTION_DIAL/);
  assert.ok(!/ACTION_CALL|SmsManager|Runtime\.getRuntime|ProcessBuilder/.test(java('Bridge')));
});

test('SAFETY: a frame inside XO, such as a prototype, cannot use the phone', () => {
  // Android shows XOPhone to every frame, so every call must carry a secret that only the main page is given.
  const bridge = java('Bridge');
  const calls = [...bridge.matchAll(/@JavascriptInterface\s+public String \w+\(([^)]*)\) \{\s*return (\w+\(\w+)/g)];
  assert.equal(calls.length, bridge.match(/@JavascriptInterface/g).length);
  for (const [, inputs, start] of calls) { assert.match(inputs, /^String secret/); assert.equal(start, 'answer(secret'); }
  assert.match(bridge, /if \(!activity\.secret\.equals\(secret\)\) throw/);
  assert.match(java('MainActivity'), /if \(!main \|\| !path\.equals\("index\.html"\)\) return file;/);
  assert.match(java('MainActivity'), /open\(path, request\.isForMainFrame\(\)\)/);
  assert.equal(java('MainActivity').match(/\bsecret\b/g).length, 2);
});

test('SAFETY: a waiting message opens nothing by itself when its time comes', () => {
  assert.ok(!/startActivity/.test(java('AlarmReceiver')));
});

function phoneApp() {
  const done = [];
  const phone = { act: (what, details) => { done.push([what, details]); } };
  const gate = createGate({ run: createRunner({ platform: 'android', phone, win: {} }), env: { phoneApp: true }, now: () => NOW });
  const say = (text) => gate.suggest(readCommand(text, NOW).action);
  return { done, gate, say };
}

test('phone app: nothing reaches the phone before Allow, then exactly what was shown does', async () => {
  const { done, gate, say } = phoneApp();
  const cases = [
    ['WhatsApp Riya tomorrow at 9 am saying good luck', 'schedule'], ['remind me to pay rent tomorrow at 10 am', 'schedule'],
    ['set an alarm for 6:30 am tomorrow', 'alarm'], ['call 98765 43210', 'link'], ['open Instagram', 'app'], ['search for gold price', 'link'],
  ];
  for (const [text, what] of cases) {
    done.length = 0;
    const card = say(text);
    assert.equal(done.length, 0, text);
    await gate.allow(card.id, card.print);
    assert.deepEqual(done.map((d) => d[0]), [what], text);
  }
});

test('phone app: a timed WhatsApp message keeps its words and its time', async () => {
  const { done, gate, say } = phoneApp();
  const card = say('Mummy ko kal subah 9 baje message karo ki doctor ke paas jana hai');
  assert.match(card.note, /XO notifies you/);
  await gate.allow(card.id, card.print);
  assert.deepEqual(done[0], ['schedule', { type: 'whatsapp', title: 'Mummy', at: new Date(2026, 11, 24, 9, 0).getTime(), link: `https://wa.me/?text=${encodeURIComponent('doctor ke paas jana hai')}` }]);
});

test('phone app: opens other installed apps by name, and brains are not told which exist', async () => {
  addInstalledApps([{ name: 'Rapido: Bike Taxi', package: 'com.rapido.passenger' }, { name: 'Instagram', package: 'com.instagram.android' }]);
  assert.equal(findApp('rapido'), 'phone:com.rapido.passenger');
  assert.equal(findApp('instagram'), 'instagram');
  const { toolList } = await import('../app/core/actions.js');
  assert.ok(!JSON.stringify(toolList()).includes('apido'));
  delete APPS['phone:com.rapido.passenger'];
});

test('phone app: a large file arrives whole and in order', async () => {
  const { done, gate } = phoneApp();
  const bytes = Uint8Array.from({ length: 1600001 }, (_, i) => (i * 7) % 251);
  const card = gate.suggest({ kind: 'share_file', params: { name: 'clip.mp4' } }, new File([bytes], 'clip.mp4', { type: 'video/mp4' }));
  await gate.allow(card.id, card.print);
  assert.deepEqual(done.map((d) => [d[1].index, d[1].total]), [[0, 3], [1, 3], [2, 3]]);
  assert.ok(Buffer.concat(done.map((d) => Buffer.from(d[1].data, 'base64'))).equals(Buffer.from(bytes)));
});
