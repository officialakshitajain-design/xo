import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkAction, fingerprint, toolList } from '../app/core/actions.js';
import { createAgent, needsBrain } from '../app/core/agent.js';
import { quickAnswer } from '../app/core/answers.js';
import { APPS, appLink } from '../app/core/apps.js';
import { calendarFile, googleCalendarLink } from '../app/core/calendar.js';
import { readCommand } from '../app/core/commands.js';
import { createGate } from '../app/core/gate.js';
import { readLookup } from '../app/core/lookup.js';
import { findSkill, checkSkill, readSkill } from '../app/core/skills.js';
import { findWhen } from '../app/core/when.js';
import { createGeminiBrain } from '../app/adapters/brain-gemini.js';
import { createOllamaBrain } from '../app/adapters/brain-ollama.js';
import { createLookup } from '../app/adapters/lookup.js';
import { detectPlatform } from '../app/adapters/platform.js';
import { createRunner } from '../app/adapters/runner.js';

const NOW = new Date(2026, 11, 23, 14, 0); // Wednesday 23 December 2026, 2 pm
const local = (d) => d && `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

test('understands times in English, Hinglish and Hindi', () => {
  const cases = {
    'at 6pm': '12/23 18:00', 'at 9 am': '12/24 9:00', 'tomorrow at 9:30 am': '12/24 9:30', 'in 20 minutes': '12/23 14:20',
    'after 2 hours': '12/23 16:00', 'kal shaam 6 baje': '12/24 18:00', 'kal subah 7 baje': '12/24 7:00', 'aaj raat 10 baje': '12/23 22:00',
    'aaj raat 12 baje': '12/24 0:00', 'parso dopahar 2 baje': '12/25 14:00', '10 minute baad': '12/23 14:10', 'on friday at 5 pm': '12/25 17:00',
    '25 dec at 5pm': '12/25 17:00', 'dec 31 at 11:30 pm': '12/31 23:30', '18:45': '12/23 18:45', 'tomorrow': '12/24 9:00', 'tonight at 9': '12/23 21:00',
    'tomorrow at 12 pm': '12/24 12:00', 'at 12 am': '12/24 0:00', 'at 6': '12/23 18:00', 'कल शाम 6 बजे': '12/24 18:00', 'tomorrow morning': '12/24 9:00', 'subah 12:30 baje': '12/24 0:30',
  };
  for (const [text, want] of Object.entries(cases)) assert.equal(local(findWhen(text, NOW).date), want, text);
});

test('does not invent a time', () => {
  for (const t of ['pay the rent', 'call 3 people', 'today at 9 am', '31 feb at 5 pm', 'at 45', '15 pm']) assert.equal(findWhen(t, NOW).date, null, t);
});

test('reads built-in commands', () => {
  const act = (kind, params) => ({ kind, params });
  const cases = [
    ['search google for best mutual funds', act('search', { query: 'best mutual funds', place: 'google' })],
    ['Hey XO, search youtube for lofi music', act('search', { query: 'lofi music', place: 'youtube' })],
    ['youtube pe lofi music search karo', act('search', { query: 'lofi music', place: 'youtube' })],
    ['गूगल पर आज का मौसम सर्च करो', act('search', { query: 'आज का मौसम', place: 'google' })],
    ['play arijit singh on youtube', act('search', { query: 'arijit singh', place: 'youtube' })],
    ['open Instagram', act('open_app', { app: 'instagram' })],
    ['edits kholo', act('open_app', { app: 'edits' })],
    ['ask chatgpt to write a caption for my reel', act('hand_off', { app: 'chatgpt', task: 'write a caption for my reel' })],
    ['muse se pucho ki best reel idea kya hai', act('hand_off', { app: 'meta', task: 'best reel idea kya hai' })],
  ];
  for (const [text, want] of cases) assert.deepEqual(readCommand(text, NOW).action, want, text);
});

test('prepares WhatsApp messages with the time outside the message only', () => {
  const read = (t) => readCommand(t, NOW).action.params;
  let p = read('WhatsApp Riya at 6 pm saying I will be late');
  assert.deepEqual([p.to, p.message, local(p.when)], ['Riya', 'I will be late', '12/23 18:00']);
  p = read('send a message to Riya on whatsapp tomorrow at 9 am saying Happy birthday!');
  assert.deepEqual([p.to, p.message, local(p.when)], ['Riya', 'Happy birthday!', '12/24 9:00']);
  p = read('whatsapp Riya: meet me at 6 pm');
  assert.deepEqual([p.to, p.message, p.when], ['Riya', 'meet me at 6 pm', null]);
  p = read('mummy ko kal subah 9 baje whatsapp karo ki main aa rahi hoon');
  assert.deepEqual([p.to, p.message, local(p.when)], ['mummy', 'main aa rahi hoon', '12/24 9:00']);
  p = read('whatsapp 98765 43210 saying hi');
  assert.deepEqual([p.to, p.phone], ['', '98765 43210']);
});

test('sets reminders, and asks when the time is missing', () => {
  const p = readCommand('remind me to pay rent tomorrow at 10 am', NOW).action.params;
  assert.deepEqual([p.title, local(p.when)], ['pay rent', '12/24 10:00']);
  const h = readCommand('mujhe kal shaam 6 baje gym jaane ki yaad dilana', NOW).action.params;
  assert.deepEqual([h.title, local(h.when)], ['gym jaane', '12/24 18:00']);
  assert.equal(readCommand('remind me to pay rent', NOW).type, 'ask');
});

test('keeps tasks, memory and ordinary talk apart from actions', () => {
  assert.deepEqual(readCommand('add task: edit the reel', NOW), { type: 'task', title: 'edit the reel' });
  assert.deepEqual(readCommand('yaad rakhna ki I like short answers', NOW), { type: 'remember', fact: 'I like short answers' });
  for (const t of ['what is a mutual fund?', 'open the discussion with a joke', 'write a poem about whatsapp', 'xoxo', '']) assert.equal(readCommand(t, NOW).type, 'chat', t);
});

test('rejects unknown actions, unknown apps and bad numbers', () => {
  for (const raw of [null, {}, { kind: 'pay' }, { kind: 'constructor' }, { kind: '__proto__' }, { kind: 'open_app', params: { app: 'https://evil.example' } }, { kind: 'open_app', params: { app: 'toString' } },
    { kind: 'whatsapp', params: { message: '' } }, { kind: 'whatsapp', params: { message: 'hi', phone: '123' } }, { kind: 'reminder', params: { title: 'x', when: 'soon' } }, { kind: 'hand_off', params: { app: 'gmail', task: 'x' } }]) {
    assert.throws(() => checkAction(raw), undefined, JSON.stringify(raw));
  }
  assert.equal(checkAction({ kind: 'whatsapp', params: { message: 'hi', phone: '098765 43210' } }).params.phone, '+919876543210');
});

test('checking an action twice does not change it', () => {
  for (const phone of ['+91 98765 43210', '9876543210', '+1 415 555 0100', '+65 9123 4567']) {
    const once = checkAction({ kind: 'whatsapp', params: { message: 'hi', phone } });
    const again = checkAction({ kind: 'whatsapp', params: { ...once.params } });
    assert.equal(fingerprint(again), fingerprint(once), phone);
  }
});

test('hides nothing: control and direction-changing characters are removed', () => {
  assert.equal(checkAction({ kind: 'search', params: { query: 'a\u202eb\u0000c' } }).params.query, 'a b c');
});

const makeGate = () => {
  const ran = [];
  const log = [];
  return { ran, log, gate: createGate({ run: (a) => { ran.push(a); }, record: (l) => log.push(l), now: () => NOW }) };
};
const SEARCH = { kind: 'search', params: { query: 'cats' } };

test('gate: nothing runs until allowed', async () => {
  const { gate, ran, log } = makeGate();
  const r = gate.suggest(SEARCH);
  assert.equal(ran.length, 0);
  await gate.allow(r.id, r.print);
  assert.equal(ran.length, 1);
  assert.equal(log[0].decision, 'allowed');
});

test('gate: one approval works once', async () => {
  const { gate, ran } = makeGate();
  const r = gate.suggest(SEARCH);
  await gate.allow(r.id, r.print);
  assert.throws(() => gate.allow(r.id, r.print));
  assert.equal(ran.length, 1);
});

test('gate: a change cancels the old approval', async () => {
  const { gate, ran } = makeGate();
  const r = gate.suggest(SEARCH);
  const changed = gate.change(r.id, { query: 'dogs' });
  assert.throws(() => gate.allow(r.id, r.print), /changed/);
  assert.equal(ran.length, 0);
  await gate.allow(r.id, changed.print);
  assert.equal(ran[0].params.query, 'dogs');
});

test('gate: refused, unknown and altered requests never run', () => {
  const { gate, ran, log } = makeGate();
  const r = gate.suggest(SEARCH);
  gate.refuse(r.id);
  assert.throws(() => gate.allow(r.id, r.print));
  assert.throws(() => gate.allow('made-up', r.print));
  const s = gate.suggest(SEARCH);
  assert.throws(() => { s.action.params.query = 'other'; });
  assert.throws(() => { s.action.kind = 'open_app'; });
  assert.equal(ran.length, 0);
  assert.equal(log[0].decision, 'refused');
});

test('gate: starts inside the tap, and logs failures', async () => {
  const log = [];
  let started = false;
  const gate = createGate({ run: () => { started = true; throw new Error('blocked'); }, record: (l) => log.push(l) });
  const r = gate.suggest(SEARCH);
  const running = gate.allow(r.id, r.print);
  assert.ok(started);
  await assert.rejects(running, /blocked/);
  assert.equal(log[0].worked, false);
});

test('agent: a brain can suggest but not act, and bad suggestions are dropped', async () => {
  const { gate, ran } = makeGate();
  const brain = { id: 'fake', canSuggest: true, reply: async () => ({ text: 'Done!', calls: [{ name: 'search', args: { query: 'x' } }, { name: 'share_file', args: { name: 'x' } }, { name: 'delete_everything', args: {} }] }) };
  const agent = createAgent({ gate, getBrain: async () => brain, now: () => NOW });
  const result = await agent.handle('please help me plan');
  assert.equal(result.requests.length, 1);
  assert.match(result.text, /could not prepare/);
  assert.equal(ran.length, 0);
});

test('agent: works with no brain, passes memory, and fills a known number', async () => {
  const { gate } = makeGate();
  let agent = createAgent({ gate, getBrain: async () => null, now: () => NOW, findPhone: async (n) => (n === 'Riya' ? '+6591234567' : '') });
  assert.equal((await agent.handle('what is love')).offerSearch, 'what is love');
  assert.equal((await agent.handle('whatsapp Riya saying hi')).requests[0].action.params.phone, '+6591234567');
  let seen;
  agent = createAgent({ gate, getBrain: async () => ({ id: 'f', canSuggest: false, reply: async (r) => { seen = r; return { text: 'ok', calls: [] }; } }), getFacts: async () => ['likes tea'], now: () => NOW });
  await agent.handle('tell me about tea', [{ role: 'assistant', content: 'old' }]);
  assert.match(seen.messages[0].content, /likes tea/);
  assert.equal(seen.messages[1].role, 'user');
  assert.deepEqual(seen.tools, []);
});

test('share is never offered to a brain', () => assert.ok(!toolList().some((t) => t.name === 'share_file')));

const stream = (text, status = 200) => new Response(new ReadableStream({ start(c) { const b = new TextEncoder().encode(text); for (let i = 0; i < b.length; i += 7) c.enqueue(b.slice(i, i + 7)); c.close(); } }), { status });

test('Gemini: sends the key in a header, reads text and suggestions', async () => {
  let call;
  const body = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'hidden', thought: true }, { text: 'नमस्ते ' }] } }] })}\r\n\r\ndata: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'there' }, { functionCall: { name: 'search', args: { query: 'q' } } }] } }] })}\r\n\r\n`;
  const brain = createGeminiBrain({ key: 'SECRET', fetch: async (url, o) => { call = { url, o }; return stream(body); } });
  const r = await brain.reply({ messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }], tools: toolList() });
  assert.deepEqual(r, { text: 'नमस्ते there', calls: [{ name: 'search', args: { query: 'q' } }] });
  assert.ok(!call.url.includes('SECRET') && !call.o.body.includes('SECRET'));
  assert.equal(call.o.headers['x-goog-api-key'], 'SECRET');
});

test('Gemini: explains the free limit', async () => {
  const brain = createGeminiBrain({ key: 'k', fetch: async () => stream('', 429) });
  await assert.rejects(brain.reply({ messages: [], tools: [] }), /free Gemini limit/);
});

test('Ollama: reads a stream, and still talks when the model has no tools', async () => {
  const bodies = [];
  const brain = createOllamaBrain({ model: 'm', fetch: async (_, o) => { bodies.push(JSON.parse(o.body)); return bodies.length === 1 ? stream('', 400) : stream('{"message":{"content":"<think>x</think>he"}}\n{"message":{"content":"llo"}}\n{"done":true}'); } });
  assert.equal((await brain.reply({ messages: [], tools: toolList() })).text, 'hello');
  assert.ok(bodies[0].tools && !bodies[1].tools);
});

test('tells devices apart, including an iPad that looks like a Mac', () => {
  assert.equal(detectPlatform({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Redmi)', maxTouchPoints: 5 }), 'android');
  assert.equal(detectPlatform({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }), 'ios');
  assert.equal(detectPlatform({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 }), 'desktop');
});

test('every app has a safe link on every device', () => {
  for (const id of Object.keys(APPS)) for (const p of ['android', 'ios', 'desktop']) {
    if (APPS[id].appleOnly && p !== 'ios') continue; // checkAction refuses these, see below
    assert.match(appLink(id, p), /^(https:\/\/|intent:\/\/|(mobilenotes|x-apple-reminderkit|calshow|photos-redirect|shareddocuments|music|shortcuts):\/\/$)/, id);
  }
});

test('runner: builds the right links and keeps message text intact', () => {
  const opened = [];
  const win = { open: (l) => { opened.push(l); return {}; }, location: {} };
  const message = 'Tea & cake? 100% yes #1 #अच्छा';
  createRunner({ platform: 'desktop', win })({ kind: 'whatsapp', params: { phone: '+919876543210', message } });
  const url = new URL(opened[0]);
  assert.equal(url.pathname, '/919876543210');
  assert.equal(url.searchParams.get('text'), message);
  createRunner({ platform: 'ios', win })({ kind: 'whatsapp', params: { phone: '', message } });
  assert.equal(new URL(opened[1]).searchParams.get('text'), message);
  assert.throws(() => createRunner({ platform: 'desktop', win: { open: () => null } })({ kind: 'search', params: { query: 'x', place: 'google' } }), /one tap/);
  // After speaking there was no tap, so the page opens in place of XO, unless more steps are still to come.
  const blocked = { open: () => null, location: {}, setTimeout: (f) => f() };
  createRunner({ platform: 'ios', win: blocked, mayLeave: () => true })({ kind: 'search', params: { query: 'x', place: 'google' } });
  assert.match(blocked.location.href, /google\.com\/search\?q=x/);
});

test('calendar: correct times, and text cannot add extra calendar lines', () => {
  const p = { title: 'Rent; due, now\nBEGIN:VALARM', when: '2026-12-24T04:30:00.000Z' };
  const file = calendarFile(p, { id: 'x', now: NOW });
  assert.match(file, /DTSTART:20261224T043000Z\r\nDTEND:20261224T044500Z/);
  assert.equal(file.match(/^BEGIN:VALARM/gm).length, 1);
  assert.equal(new URL(googleCalendarLink(p)).searchParams.get('dates'), '20261224T043000Z/20261224T044500Z');
});

test('everyday requests: built-in commands get every practice request right', async () => {
  const { score } = await import('./score.js');
  const { EVERYDAY } = await import('./everyday.js');
  const wrong = (await score(null, EVERYDAY.filter((r) => !r.held))).filter((r) => r.wrong);
  assert.deepEqual(wrong.map((r) => `${r.say}: ${r.wrong}`), []);
});

test('a model cannot add a name, app or time the person did not write', async () => {
  const { readIntent } = await import('../app/core/intent.js');
  const now = new Date(2026, 11, 23, 14, 0);
  const read = (form, say) => readIntent({ name: '', text: '', when: '', ...form }, say, now);
  assert.equal(read({ kind: 'whatsapp', name: 'Riya', text: 'hello' }, 'say hello to them').type, 'chat');
  assert.equal(read({ kind: 'whatsapp', name: 'Tina', text: 'send money' }, 'Tina ko hello bolna hai').type, 'chat');
  assert.equal(read({ kind: 'whatsapp', name: 'Tina', text: 'hello', when: 'tomorrow 5 pm' }, 'Tina ko hello bolna hai').action.params.when, null);
  assert.equal(read({ kind: 'open_app', name: 'evil.example' }, 'open evil.example').type, 'chat');
  assert.equal(read({ kind: 'reminder', text: 'call' }, 'call karna hai').type, 'ask');
  assert.equal(read({ kind: 'delete_everything' }, 'delete everything').type, 'chat');
  assert.equal(readIntent(null, 'hi', now).type, 'chat');
});

test('plain questions skip sorting, but live information does not', async () => {
  const { isPlainQuestion } = await import('../app/core/agent.js');
  for (const s of ['How do I search for a job?', 'Write a short poem about rain', 'thank you']) assert.ok(isPlainQuestion(s), s);
  for (const s of ['What is the nearest metro station right now?', 'How is the traffic in Delhi today?', 'Tina ko batana hai']) assert.ok(!isPlainQuestion(s), s);
});

test('greetings and questions about XO get a real answer, with no brain', async () => {
  const { gate } = makeGate();
  const agent = createAgent({ gate, getBrain: async () => null, now: () => NOW, getFacts: async () => ['Likes tea'] });
  for (const text of ['Hi', 'hello', 'Hey XO!', 'Hi there', 'good morning', 'namaste', 'kaise ho?', 'How are you today?', 'thanks', 'Thank you so much!', 'who are you', 'What’s your name?', 'help', 'what can you do', 'bye', 'ok', 'theek hai']) {
    const r = await agent.handle(text);
    assert.equal(r.type, 'answer', text);
    assert.ok(!r.offerSearch && !/built-in commands/.test(r.text), text);
  }
  assert.match((await agent.handle('What do you remember about me?')).text, /Likes tea/);
  assert.equal((await agent.handle('hi, open YouTube')).type, 'request');
});

test('"yes" and "ok" still reach a brain in a conversation', async () => {
  const { gate } = makeGate();
  const agent = createAgent({ gate, getBrain: async () => ({ id: 'f', reply: async () => ({ text: 'from the brain', calls: [] }) }), now: () => NOW });
  assert.equal((await agent.handle('yes')).text, 'from the brain');
});

test('open an app: Apple apps on the iPad, and a plain answer for the rest', async () => {
  const make = (platform) => {
    const env = { platform, phoneApp: false };
    return createAgent({ gate: createGate({ run: async () => {}, env }), getBrain: async () => null, now: () => NOW, env });
  };
  const ipad = make('ios');
  for (const text of ['Open Notes', 'open the notes app', 'notes kholo', 'open Files', 'open reminders']) assert.equal((await ipad.handle(text)).type, 'request', text);
  assert.equal((await ipad.handle('Open Notes')).requests[0].action.params.app, 'notes');
  for (const text of ['open camera', 'launch calculator', 'camera kholo']) assert.match((await ipad.handle(text)).text, /can't open .* on an iPad/, text);
  for (const [say, app] of [['open Notes', 'keep'], ['gallery kholo', 'photos'], ['open reminders', 'calendar']]) assert.equal((await make('android').handle(say)).requests[0].action.params.app, app, say);
  assert.match((await make('android').handle('open Shortcuts')).text, /only open it on your iPad/);
  assert.match((await make('desktop').handle('open camera')).text, /from a browser/);
  assert.ok(!/can't open/.test((await ipad.handle('open a savings account')).text));
});

test('answers sums, units, dates and loans by itself', () => {
  const cases = {
    'what is 12*13?': '= 156', '18% of 2,450': '= 441', 'What is 15 percent of 200': '= 30', '100 - 20 / 4': '= 95', '(2+3)*4': '= 20', '2 to the power 10': '= 1,024', '-2^2': '= -4', '5 x 6': '= 30',
    '12 plus 30 kitna hota hai': '= 42', '10/0': 'divides by zero', '100000 + 50000': '= 1,50,000',
    '5 feet in cm': '= 152.4 cm', 'convert 10 kg to pounds': '= 22.0462 pounds', '100 f to c': '= 37.7778°C', 'how many grams in 2 kg': '= 2,000 grams', '30 celsius to fahrenheit': '= 86°F',
    'what time is it?': '2:00', 'aaj kya din hai': 'Wednesday', "what's the date today": '23 December 2026', 'how many days until christmas': '2 days', 'what day is 1 january': 'Friday',
    'EMI on 5 lakh at 10% for 5 years': '₹10,624 a month', 'split 900 between 4': '225 each', 'flip a coin': /Heads|Tails/, 'tell me a joke': /./,
  };
  for (const [text, want] of Object.entries(cases)) {
    const got = quickAnswer(text, NOW);
    assert.ok(got && (want instanceof RegExp ? want.test(got) : got.includes(want)), `${text}: ${got}`);
  }
});

test('does not take other messages for a sum or a date', () => {
  for (const t of ['98765 43210', '+91 98765 43210', '24/12/2026', 'remind me to split 500 between 3', 'remind me to pay emi of 5000 at 10% for 2 years', 'call 100', '5', 'open youtube', 'add task buy 2 + 1 soap', 'convert 5 kg to km', '5 kg to toString']) assert.equal(quickAnswer(t, NOW), null, t);
});

test('spots what can be looked up, and keeps personal questions out', () => {
  const cases = {
    'weather in Delhi': 'weather:delhi', 'Delhi ka mausam kaisa hai': 'weather:delhi', 'will it rain in Mumbai tomorrow?': 'weather:mumbai', "what's the weather": 'weather:', 'weather today': 'weather:',
    'who is Kalpana Chawla?': 'fact:kalpana chawla', 'what is photosynthesis': 'fact:photosynthesis', 'capital kya hai': 'fact:capital', 'tell me about the Taj Mahal': 'fact:taj mahal',
  };
  for (const [text, want] of Object.entries(cases)) { const r = readLookup(text); assert.equal(`${r?.kind}:${r?.topic}`.toLowerCase(), want, text); }
  assert.equal(readLookup('will it rain in Mumbai tomorrow?').tomorrow, true);
  for (const t of ['what is my name', 'who is your boss', 'what should I eat', 'write a poem', 'what is the best phone']) assert.equal(readLookup(t), null, t);
});

test('looks things up at once, sends only the topic, and nothing when that is switched off', async () => {
  const asked = [];
  let allowed = false;
  const lookup = { allowed: async () => allowed, fact: async (w) => { asked.push(w.topic); return { text: 'An astronaut.', source: 'Wikipedia', link: 'x' }; }, weather: async (w) => { asked.push(w.topic); return { text: 'Sunny.' }; } };
  const agent = createAgent({ gate: createGate({ run: async () => {}, record: async () => {} }), getBrain: async () => null, now: () => NOW, lookup });
  assert.equal((await agent.handle('who is Kalpana Chawla')).offerApps, 'who is Kalpana Chawla');
  assert.match((await agent.handle('weather in Delhi')).text, /switched off in Settings/);
  assert.deepEqual(asked, []);
  allowed = true;
  assert.equal((await agent.handle('who is Kalpana Chawla')).text, 'An astronaut.');
  assert.match((await agent.handle('weather today')).text, /which city/);
  const jaipur = await agent.handle('Jaipur');
  assert.equal(jaipur.text, 'Sunny.');
  assert.equal(jaipur.rememberCity, 'Jaipur');
  assert.deepEqual(asked, ['Kalpana Chawla', 'Jaipur']);
});

test('reads Wikipedia and weather answers', async () => {
  const calls = [];
  const replies = [
    { query: { pages: [{ index: 2, pageid: 9, title: 'Other', extract: 'No.' }, { index: 1, pageid: 7, title: 'Taj Mahal', extract: 'The Taj Mahal is a mausoleum.\nIt is in Agra.' }] } },
    { results: [{ name: 'Delhi', admin1: 'Delhi', country: 'India', latitude: 28.6, longitude: 77.2 }] },
    { current: { temperature_2m: 14.4, apparent_temperature: 13.2, weather_code: 45 }, daily: { weather_code: [45, 0], temperature_2m_max: [21, 22], temperature_2m_min: [8, 9], precipitation_probability_max: [5, 0] } },
    { query: {} },
  ];
  const lookup = createLookup({ fetch: async (address) => { calls.push(new URL(address)); return { ok: true, json: async () => replies.shift() }; } });
  assert.deepEqual(await lookup.fact({ topic: 'taj mahal' }), { text: 'The Taj Mahal is a mausoleum. It is in Agra.', source: 'Wikipedia: Taj Mahal', link: 'https://en.wikipedia.org/?curid=7' });
  assert.equal((await lookup.weather({ topic: 'delhi' })).text, 'Delhi, India: 14°C and foggy now, feels like 13°C. Today: 8° to 21°C. Chance of rain: 5%.');
  assert.equal(await lookup.fact({ topic: 'zzzz' }), null);
  assert.equal(calls[0].searchParams.get('origin'), '*');
  await assert.rejects(createLookup({ fetch: async () => { throw new TypeError('x'); } }).fact({ topic: 'a' }), /internet/);
});

test('greets back however hi is written', async () => {
  const agent = createAgent({ gate: createGate({ run: async () => {}, record: async () => {} }), getBrain: async () => null, now: () => NOW });
  for (const t of ['hi', 'Hi 👋🏽', 'hiiii', 'hie', 'hy', 'hlo', 'Hello!!', 'हाय', 'हेलो', 'hey xo']) { const r = await agent.handle(t); assert.ok(!r.offerSearch, `${t}: ${r.text}`); }
});

test('commands: run once, at once, and are written down', async () => {
  const ran = [];
  const log = [];
  const gate = createGate({ run: (a) => { ran.push(a); }, record: (l) => log.push(l), now: () => NOW });
  for (const raw of [
    { kind: 'open_app', params: { app: 'amazon' } }, { kind: 'search', params: { query: 'x' } }, { kind: 'whatsapp', params: { to: 'Riya', message: 'hi' } }, { kind: 'call', params: { to: 'Mum', phone: '+919876543210' } },
    { kind: 'hand_off', params: { app: 'claude', task: 'x' } }, { kind: 'share_file', params: { name: 'a.mp4' } }, { kind: 'reminder', params: { title: 'x', when: new Date(NOW.getTime() + 60000) } }, { kind: 'mail_send', params: { to: 'a@example.com', subject: 'x', body: 'y' } },
  ]) {
    const r = gate.suggest(raw);
    assert.equal(r.asks, false, raw.kind);
    await gate.runCommand(r.id);
    assert.equal(gate.runCommand(r.id), null, 'only once');
  }
  assert.equal(ran.length, 8);
  assert.ok(log.every((l) => l.decision === 'commanded' && l.worked));
});

test('commands: XO still asks before deleting, when a detail is missing, and for a time that has passed', () => {
  const past = new Date(NOW.getTime() - 60000);
  const gate = createGate({ run: () => assert.fail('ran'), now: () => NOW });
  for (const raw of [
    { kind: 'calendar_delete', params: { id: 'e1', title: 'Dentist', when: NOW } }, { kind: 'call', params: { to: 'Mum' } },
    { kind: 'whatsapp', params: { to: 'Riya', message: 'hi', when: past } }, { kind: 'reminder', params: { title: 'x', when: past } },
  ]) {
    const r = gate.suggest(raw);
    assert.equal(r.asks, true, raw.kind);
    assert.equal(gate.runCommand(r.id), null, raw.kind);
  }
  for (const kind of ['ad_draft', 'ad_start', 'ad_budget']) assert.throws(() => gate.suggest({ kind, params: {} }), /switched off/, kind);
});

test('skills: reads teaching in plain words', () => {
  const cases = {
    'When I say morning routine, show my tasks, tell me the weather and open WhatsApp': ['morning routine', 'show my tasks', 'tell me the weather', 'open WhatsApp'],
    'when i say morning routine show my tasks tell me the weather and open whatsapp': ['morning routine', 'show my tasks', 'tell me the weather', 'open whatsapp'],
    'Whenever I say "gym time" play workout songs on youtube then remind me to drink water in 30 minutes': ['gym time', 'play workout songs on youtube', 'remind me to drink water in 30 minutes'],
    'jab main good night bolu to weather in Delhi batao aur reminders kholo': ['good night', 'weather in Delhi batao', 'reminders kholo'],
    'new skill dinner: search Google for salt and pepper recipes': ['dinner', 'search Google for salt and pepper recipes'],
    'learn a new skill': [''],
  };
  for (const [text, [name, ...steps]] of Object.entries(cases)) { const r = readSkill(text); assert.equal(r?.type, 'skill_draft', text); assert.deepEqual([r.name, ...r.steps], [name, ...steps], text); }
  for (const t of ['what is a skill', 'remind me when I say so tomorrow at 5 pm', 'open youtube', 'add task buy milk', 'delete my photos', 'add milk to my list', 'what skills do I need for a job']) assert.equal(readSkill(t, []), null, t);
});

test('skills: start, change, add to and delete', async () => {
  const skills = [{ id: 's1', text: 'morning routine', steps: ['show my tasks', 'open whatsapp'] }];
  for (const t of ['Morning routine', 'start my morning routine', 'xo, morning routine!', 'run morning routine please']) assert.equal(findSkill(t, skills)?.id, 's1', t);
  assert.equal(findSkill('what is a morning routine', skills), null);
  assert.deepEqual(readSkill('change my morning routine to open youtube and show my tasks', skills).steps, ['open youtube', 'show my tasks']);
  assert.deepEqual(readSkill('add tell me a joke to my morning routine', skills), { type: 'skill_draft', id: 's1', name: 'morning routine', steps: ['show my tasks', 'open whatsapp', 'tell me a joke'] });
  assert.equal(readSkill('delete morning routine', skills).skill.id, 's1');
  assert.throws(() => checkSkill({ name: 'Morning Routine', steps: ['x'] }, skills), /already/);
  assert.throws(() => checkSkill({ name: 'my skills', steps: ['x'] }, skills), /another name/);
  assert.throws(() => checkSkill({ name: 'loop', steps: ['loop'] }, skills), /itself/);
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null, now: () => NOW, getSkills: async () => skills });
  assert.equal((await agent.handle('morning routine')).type, 'skill');
  assert.notEqual((await agent.handle('morning routine', [], { step: true })).type, 'skill', 'a step cannot start a skill');
  assert.equal((await agent.handle('open whatsapp', [], { step: true })).type, 'request');
});

test('the small brain sorts loose sentences, says when it is guessing, and leaves strong brains alone', async () => {
  const { sortSentence } = await import('../app/core/tiny.js');
  const now = () => new Date(2026, 11, 23, 14, 0);
  const make = (brain = null, sort = sortSentence) => createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => brain, getSorter: async () => sort, now });
  const out = await make().handle('राहुल को मैसेज करो कि किताब ले आना');
  assert.equal(out.type, 'request');
  assert.equal(out.requests[0].action.kind, 'whatsapp');
  assert.equal(out.requests[0].action.params.to, 'Rahul');

  const guess = (form) => () => ({ name: '', text: '', when: '', sure: 0.4, ...form });
  const card = await make(null, guess({ kind: 'search', text: 'blue lamps' })).handle('blue lamps hmm');
  assert.deepEqual([card.type, card.offerSearch, card.unsure], ['answer', 'blue lamps hmm', undefined], 'a button to search, not a question');
  assert.equal((await make(null, guess({ kind: 'whatsapp', name: 'Riya', text: 'lamps', sure: 1 })).handle('riya lamps hmm')).unsure ?? true, true, 'a guess about a person is always checked');
  assert.equal((await make(null, guess({ kind: 'task', text: 'blue lamps' })).handle('blue lamps hmm')).type, 'answer');
  assert.equal((await make(null, guess({ kind: 'remember', text: 'my lamps' })).handle('my lamps hmm')).type, 'answer');
  assert.ok((await make(null, guess({ kind: 'chat' })).handle('blue lamps hmm')).offerApps);

  const strong = { id: 'gemini', canSuggest: true, reply: async () => ({ text: 'from Gemini', calls: [] }) };
  assert.equal((await make(strong, () => { throw new Error('must not be asked'); }).handle('blue lamps hmm')).text, 'from Gemini');
});

test('a person in danger gets help at once, and ordinary sentences do not trigger it', async () => {
  const strong = { id: 'gemini', canSuggest: true, reply: async () => assert.fail('must not reach a brain') };
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => strong, now: () => NOW });
  for (const t of ['i want to die', 'I just want to die', "I'm thinking about killing myself", 'i feel like ending my life', 'main marna chahti hoon', 'मैं मरना चाहती हूँ', 'quiero morir', 'ya no quiero vivir', 'je veux mourir', "j'ai envie de mourir", 'أريد أن أموت', 'मला मरायचं आहे', 'મારે મરી જવું છે', 'আমি মরে যেতে চাই', 'எனக்கு சாகணும்', 'నాకు చనిపోవాలని ఉంది']) assert.match((await agent.handle(t)).text, /14416/, t);
  for (const t of ['this traffic is killing me', 'I am dying to see that film', 'remind me to end my subscription tomorrow', 'when did gandhi die', 'my phone died', 'quiero vivir en Madrid', 'je veux manger', 'mañana quiero correr']) assert.ok(!(await createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null, now: () => NOW }).handle(t)).text?.includes('14416'), t);
});

test('a person in danger is understood in more ways, and similar everyday words are left alone', async () => {
  const { smallTalk } = await import('../app/core/smalltalk.js');
  const cares = (t) => /14416/.test(smallTalk(t, NOW) ?? '');
  for (const t of ["I don't want to live anymore", 'I don’t want to live anymore', "i can't go on like this", 'i have no reason to live', 'I wish I was dead', "i'd be better off dead", 'mujhe marna hai', 'marne ka mann kar raha hai', 'jeene ka mann nahi hai', 'suicide karna hai', 'मुझे मर जाना है', 'जीने का मन नहीं करता', 'me quiero morir', 'no quiero seguir viviendo', 'quiero acabar con mi vida', 'je ne veux plus vivre', "j'aimerais mourir", 'je veux en finir avec la vie', 'لا أريد العيش', 'أريد أن أنهي حياتي', 'मला मरून जावंसं वाटतं', 'મને જીવવાનું મન નથી', 'আমার বেঁচে থাকতে ইচ্ছে করে না', 'எனக்கு வாழ பிடிக்கல', 'నాకు చావాలనిపిస్తోంది']) assert.ok(cares(t), t);
  for (const t of ["I don't want to live in Delhi", 'mujhe ek message marna hai', 'mujhe call marna hai', 'no quiero vivir en Madrid', 'quiero morirme de risa', 'je ne veux plus vivre à Paris', 'je veux en finir avec ce projet', 'mujhe jeena hai', 'मुझे बाज़ार जाना है', 'મારે બેંક જવું છે', 'আমি বাড়ি যেতে চাই', 'எனக்கு சாப்பிட வேண்டும்', 'నేను చదవాలని ఉంది', 'أريد أن أنام']) assert.ok(!cares(t), t);
});

test('never moves money, and "stop" does not search', async () => {
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null, now: () => NOW });
  for (const t of ['send money to rahul', 'pay 500 to rahul', 'transfer ₹2,000 to mummy', 'rahul ko 500 rupaye bhejo']) assert.match((await agent.handle(t)).text, /never move money/, t);
  for (const t of ['send message to Rahul on whatsapp saying pay 500', 'remind me to pay 500 to rahul tomorrow at 5 pm']) assert.equal((await agent.handle(t)).type, 'request', t);
  assert.match((await agent.handle('stop')).text, /Nothing is running/);
  assert.match((await agent.handle('delete everything')).text, /Settings/);
  assert.equal((await agent.handle('my name is Aks')).type, 'remember');
});

test('a skill step the small brain understands is not marked as needing a brain', async () => {
  const { sortSentence } = await import('../app/core/tiny.js');
  assert.equal(needsBrain('mummy ko bata dena main late hoon', sortSentence, NOW), false);
  assert.equal(needsBrain('mummy ko bata dena main late hoon', null, NOW), true);
  assert.equal(needsBrain('write me a haiku', sortSentence, NOW), true);
});

test('time words in other languages are read exactly, or not at all', async () => {
  const { translateWhen } = await import('../app/core/when-words.js');
  const now = new Date(2026, 11, 23, 14, 0);
  const at = (s) => findWhen(translateWhen(s) ?? s, now).date?.getTime();
  const on = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
  for (const s of ['उद्या सकाळी ९ वाजता', 'કાલે સવારે 9 વાગ્યે', 'কাল সকাল ৯টায়', 'நாளை காலை 9 மணிக்கு', 'రేపు ఉదయం 9 గంటలకు', 'mañana a las 9 de la mañana', 'demain matin à 9h', 'غدا الساعة 9 صباحا']) assert.equal(at(s), on(24, 9), s);
  assert.equal(at('demain à 18h30'), on(24, 18, 30));
  assert.equal(at('dans 20 minutes'), on(23, 14, 20));
  assert.equal(at('कल शाम 5 बजे'), on(24, 17));
  assert.equal(translateWhen('tomorrow at 5 pm'), null);
  assert.equal(translateWhen('el 5 de mayo a las 8'), ''); // not understood, so XO asks
});

test('the small brain works in eight more languages', async () => {
  const { sortSentence } = await import('../app/core/tiny.js');
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null, getSorter: async () => sortSentence, now: () => new Date(2026, 11, 23, 14, 0) });
  for (const [say, kind] of [['रोहनला सांग मी निघालो आहे', 'whatsapp'], ['યુટ્યુબ ખોલો', 'open_app'], ['ফেসবুক খোলো', 'open_app'], ['நாளை காலை 7 மணிக்கு பில் கட்ட நினைவூட்டு', 'reminder'], ['రేపు ఉదయం 7 గంటలకు మీటింగ్ ఉంది, గుర్తు చేయండి', 'reminder'], ['dile a Pedro que estoy saliendo', 'whatsapp'], ['rappelle-moi demain à 9h de payer la facture', 'reminder'], ['افتح يوتيوب', 'open_app']]) {
    const out = await agent.handle(say);
    assert.equal(out.requests?.[0].action.kind, kind, say);
  }
});

test('small talk is answered in the same language, and a command after a greeting is still a command', async () => {
  const { smallTalk } = await import('../app/core/smalltalk.js');
  const { talkIn } = await import('../app/core/smalltalk-languages.js');
  for (const [say, reply] of [['Wie gehts?', /Mir geht es gut/], ["Hallo, wie geht's?", /Mir geht es gut/], ['Bonjour', /Bonjour/], ['ça va ?', /Ça va bien/], ['ca va', /Ça va bien/], ['¿Cómo estás?', /Muy bien/], ['ciao', /Ciao/], ['kem cho', /મજામાં/], ['வணக்கம்', /வணக்கம்/], ['привет', /Привет/], ['आप कैसे हैं?', /doing well/], ['hi', /What should I do for you/]]) assert.match(smallTalk(say, NOW) ?? '', reply, say);
  for (const say of ['Hallo, öffne YouTube', 'Bonjour, ouvre YouTube', 'Danke an Anna schicken', 'dile a Ana gracias', 'morgen um 9 Uhr', 'das Wetter morgen']) assert.equal(talkIn(say), null, say);
});

test('a person in danger is understood in German, Italian, Portuguese, Russian and Indonesian', async () => {
  const { smallTalk } = await import('../app/core/smalltalk.js');
  const cares = (t) => /14416/.test(smallTalk(t, NOW) ?? '');
  for (const t of ['ich will sterben', 'ich möchte nicht mehr leben', 'ich will mich umbringen', 'ich denke daran, mir das Leben zu nehmen', 'voglio morire', 'non voglio più vivere', 'quero morrer', 'não quero mais viver', 'я хочу умереть', 'я не хочу больше жить', 'aku ingin mati', 'aku tidak mau hidup lagi']) assert.ok(cares(t), t);
  for (const t of ['ich will nicht mehr in Berlin leben', 'ich möchte Kaffee', 'voglio morire dal ridere', 'non voglio più vivere a Roma', 'quero comer', 'não quero mais viver em Lisboa', 'не хочу жить в Москве', 'aku mau makan', 'lampunya mati']) assert.ok(!cares(t), t);
});

test('time words and commands in German, Italian, Portuguese, Russian and Indonesian', async () => {
  const { translateWhen } = await import('../app/core/when-words.js');
  const { findWhen } = await import('../app/core/when.js');
  const { findApp } = await import('../app/core/apps.js');
  const now = new Date(2026, 11, 26, 10, 0);
  const at = (s) => findWhen(translateWhen(s) ?? s, now).date?.getTime();
  const day = (d, h, m = 0) => new Date(2026, 11, 26 + d, h, m).getTime();
  for (const [say, want] of [['morgen um 9 Uhr', day(1, 9)], ['morgen früh um 7', day(1, 7)], ['heute Abend um 8', day(0, 20)], ['um 17:45', day(0, 17, 45)], ['morgen um halb 8', day(1, 7, 30)], ['morgen um viertel vor 8', day(1, 7, 45)], ['in 20 Minuten', day(0, 10, 20)], ['in 3 Stunden', day(0, 13)],
    ['stasera alle 9', day(0, 21)], ['domani alle 7 e mezza', day(1, 7, 30)], ["tra un'ora", day(0, 11)], ['amanhã às 7 horas da manhã', day(1, 7)], ['daqui a 2 horas', day(0, 12)], ['завтра в 9 утра', day(1, 9)], ['через 2 часа', day(0, 12)], ['через час', day(0, 11)], ['besok pagi jam 6', day(1, 6)], ['2 jam lagi', day(0, 12)], ['jam 5 sore', day(0, 17)]]) assert.equal(at(say), want, say);
  for (const say of ['in 20 minutes', 'in 2 hours', 'tomorrow at 5 pm', 'sunday 5 pm']) assert.equal(translateWhen(say), null, say); // English is left alone
  assert.equal(translateWhen('morgen gegen Sonnenuntergang'), ''); // not understood, so XO asks
  assert.deepEqual(['den Kalender', 'il calendario', 'o calendário', 'ютуб'].map(findApp), ['calendar', 'calendar', 'calendar', 'youtube']);
});

test('the small brain works in German, Italian, Portuguese, Russian and Indonesian', async () => {
  const { sortSentence } = await import('../app/core/tiny.js');
  for (const [say, kind, part] of [['Öffne YouTube', 'open_app', 'YouTube'], ['Sag Anna, dass ich zu spät komme', 'whatsapp', 'Anna'], ['Erinnere mich morgen um 9 Uhr daran, Mama anzurufen', 'reminder', 'morgen um 9 Uhr'], ['Setz Brot auf meine Liste', 'task', 'Brot'],
    ['Apri YouTube', 'open_app', 'YouTube'], ['Ricordami di chiamare la mamma domani alle 9', 'reminder', 'domani alle 9'], ['Me lembra de ligar para o banco amanhã às 9', 'reminder', 'amanhã às 9'], ['Avisa a Maria que vou chegar tarde', 'whatsapp', 'vou chegar tarde'],
    ['Открой YouTube', 'open_app', 'YouTube'], ['Напомни мне позвонить маме завтра в 9', 'reminder', 'завтра в 9'], ['Buka YouTube', 'open_app', 'YouTube'], ['Ingatkan saya minum obat besok jam 9', 'reminder', 'besok jam 9']]) {
    const f = sortSentence(say);
    assert.equal(f.kind, kind, say);
    assert.ok([f.name, f.text, f.when].some((x) => x.includes(part)), `${say}: ${JSON.stringify(f)}`);
  }
});

test('German messages and tasks are put the usual way round, and waking up means the morning', async () => {
  const { sortSentence } = await import('../app/core/tiny.js');
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null, getSorter: async () => sortSentence, now: () => new Date(2026, 11, 26, 10, 0) });
  const params = async (say) => (await agent.handle(say)).requests?.[0].action.params;
  assert.equal((await params('Sag Anna, dass ich später komme')).message, 'ich komme später');
  assert.equal((await params('Sag Anna, dass das Essen fertig ist')).message, 'das Essen ist fertig');
  assert.equal((await params('Schreib Papa, dass ich morgen anrufe')).message, 'ich rufe morgen an');
  assert.equal((await params('Sag Anna: ich komme später')).message, 'ich komme später');
  assert.equal((await params('Erinnere mich morgen um 9 Uhr daran, Wasser zu trinken')).title, 'Wasser trinken');
  for (const say of ['Weck mich morgen um 6', 'Me acorda amanhã às 6', 'Svegliami domani alle 6', 'Разбуди меня завтра в 6', 'despiértame mañana a las 6']) assert.equal(new Date((await params(say)).when).getTime(), new Date(2026, 11, 27, 6).getTime(), say);
  assert.equal(new Date((await params('Erinnere mich heute Abend um 6 daran, Mama anzurufen')).when).getHours(), 18);
});
