// What XO notices, and how it works out vague requests. Histories are made up here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findContact } from '../app/core/names.js';
import { createAgent } from '../app/core/agent.js';
import { createDeducer } from '../app/core/deduce.js';
import { createGate } from '../app/core/gate.js';
import { comingUp, dueNow, habits, mayShow, moments, nextNote, openingNote, pairs, report, taskNotes } from '../app/core/observe.js';

const NOW = new Date(2026, 11, 27, 21, 0); // a Sunday, 9 pm
const at = (daysAgo, h, m = 0) => new Date(2026, 11, 27 - daysAgo, h, m).toISOString();
const did = (kind, params, when, more = {}) => ({ kind, params, at: when, worked: true, decision: 'allowed', ...more });
const open = (app, when) => did('open_app', { app }, when);
const said = (content, when) => ({ role: 'user', content, at: when });
const trail = (more = {}) => ({ log: [], messages: [], tasks: [], facts: [], skills: [], ...more });
const nightly = [1, 2, 3, 5, 6].map((d) => open('youtube', at(d, 20, 50 + d)));

test('a habit needs three days, and says exactly what it counted', () => {
  assert.equal(habits(moments({ log: nightly.slice(0, 2) }, NOW), NOW).length, 0);
  const [h] = dueNow(moments({ log: nightly.toReversed() }, NOW), NOW);
  assert.equal(h.key, 'open:youtube');
  const note = openingNote(trail({ log: nightly }), {}, NOW);
  assert.equal(note.because, 'You opened YouTube on 5 of the last 7 days, between 8:51 pm and 8:56 pm.');
  assert.equal(note.ask.say, 'open YouTube');
});

test('no remark once it was done today, at another hour, or when it was refused or failed', () => {
  assert.equal(openingNote(trail({ log: [...nightly, open('youtube', at(0, 20, 40))] }), {}, NOW), null);
  assert.equal(openingNote(trail({ log: nightly }), {}, new Date(2026, 11, 27, 11)), null);
  assert.equal(moments({ log: nightly.map((r) => ({ ...r, decision: 'refused' })) }, NOW).length, 0);
  assert.equal(moments({ log: nightly.map((r) => ({ ...r, worked: false })) }, NOW).length, 0);
});

test('an app opened all day long is not a 9 pm habit', () => {
  const log = [1, 2, 3, 4, 5].flatMap((d) => [7, 10, 13, 16, 18, 21].map((h) => open('instagram', at(d, h))));
  assert.deepEqual(habits(moments({ log }, NOW), NOW), []);
});

test('random use gives almost no habits', () => {
  let seed = 7;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const apps = ['youtube', 'instagram', 'gmail', 'whatsapp', 'spotify', 'maps', 'amazon', 'flipkart'];
  let wrong = 0;
  for (const [days, perDay] of [[5, 12], [7, 6], [14, 6], [28, 12]]) {
    for (let run = 0; run < 50; run += 1) {
      const log = Array.from({ length: days * perDay }, (_, i) => open(apps[Math.floor(random() * apps.length)], at(1 + (i % days), 7 + Math.floor(random() * 16), Math.floor(random() * 60))));
      wrong += habits(moments({ log }, NOW), NOW).length; // daily and weekday ones
    }
  }
  assert.ok(wrong <= 4, `${wrong} false habits in 200 random histories`);
});

test('a weekday habit and one that crosses midnight', () => {
  const sundays = [7, 14, 21].map((d) => open('spotify', at(d, 21, 5)));
  assert.match(dueNow(moments({ log: sundays }, NOW), NOW)[0].dayName, /Sunday/);
  const late = [1, 2, 3, 4].map((d) => open('youtube', at(d, d % 2 ? 23 : 0, d % 2 ? 50 : 10)));
  const [h] = habits(moments({ log: late }, NOW), NOW);
  assert.equal(h.n, 4);
  assert.match(report(trail({ log: late }), NOW)[0].because, /between 11:50 pm and 12:10 am/);
});

test('pairs: what usually comes next, and one word for both unless a skill has it', () => {
  const log = [1, 2, 3].flatMap((d) => [open('gmail', at(d, 9, d * 17)), open('whatsapp', at(d, 9, d * 17 + 4))]);
  const now = new Date(2026, 11, 27, 15, 3);
  assert.equal(pairs(moments({ log }, now))[0].n, 3);
  assert.equal(nextNote(moments({ log: [...log, open('gmail', at(0, 15, 1))] }, now), now).ask.say, 'open WhatsApp');
  assert.ok(report(trail({ log }), now).some((n) => n.kind === 'pair'));
  assert.ok(!report(trail({ log, skills: [{ steps: ['open Gmail', 'open WhatsApp'] }] }), now).some((n) => n.kind === 'pair'));
});

test('dates in facts, in both orders, and never a past year', () => {
  const [b] = comingUp(["my sister's birthday is 29 December"], NOW);
  assert.match(b.text, /^Your sister's birthday is in 2 days\./);
  assert.equal(b.ask.say, 'write a birthday message for my sister');
  assert.equal(comingUp(['the exam is on Dec 28'], NOW)[0].text, 'The exam is tomorrow.');
  assert.equal(comingUp(['rent is due on 28 Dec'], NOW)[0].text, 'Rent is due: tomorrow.');
  assert.equal(comingUp(['visa ends 28 Dec 2025', 'my trip is 5 March', 'I like 3 sugars'], NOW).length, 0);
  assert.equal(comingUp(['my anniversary is 1 January 2019'], new Date(2026, 11, 31, 12))[0].text.slice(0, 32), 'Your anniversary is tomorrow. Ea');
});

test('tasks: stepped over, and really a routine', () => {
  const old = { id: 'a', title: 'call the bank', at: at(12, 9), done: false };
  const newer = [3, 4].map((d) => ({ id: `n${d}`, title: `thing ${d}`, at: at(d, 9), done: true }));
  assert.deepEqual(taskNotes([old, newer[0]], NOW), []);
  const [n] = taskNotes([old, ...newer], NOW);
  assert.match(n.text, /My guess/);
  assert.match(n.because, /12 days\. You added and finished 2 newer tasks/);
  assert.equal(taskNotes([2, 9, 16].map((d) => ({ id: `${d}`, title: 'Buy milk', at: at(d, 9), done: true })), NOW)[0].ask.say, 'remind me to Buy milk every friday at 10 am');
});

test('DISCREET: private matters are never noticed, and searches only when asked', () => {
  const search = (query) => [1, 2, 3, 4].map((d) => did('search', { query, place: 'google' }, at(d, 21)));
  for (const q of ['pregnancy test', 'home loan rates', 'anxiety help', 'मुझे दवा चाहिए']) assert.equal(moments({ log: search(q) }, NOW).length, 0, q);
  assert.equal(openingNote(trail({ log: search('flights to goa') }), {}, NOW), null);
  assert.ok(report(trail({ log: search('flights to goa') }), NOW).length);
  assert.deepEqual(taskNotes([{ id: 'x', title: 'see doctor', at: at(20, 9) }, ...[1, 2].map((d) => ({ id: `${d}`, title: 'a', at: at(d, 9), done: true }))], NOW), []);
});

test('QUIET: three hours between remarks, once a day each, thirty days after closing', () => {
  const note = { id: 'now:x', kind: 'now' };
  const h = 36e5;
  assert.ok(mayShow(note, {}, NOW));
  assert.ok(!mayShow(note, { other: { shown: NOW - 2 * h } }, NOW));
  assert.ok(mayShow(note, { other: { shown: NOW - 4 * h } }, NOW));
  assert.ok(!mayShow(note, { 'now:x': { shown: NOW - 5 * h } }, NOW));
  assert.ok(!mayShow(note, { 'now:x': { closed: NOW - 29 * 24 * h } }, NOW));
  assert.ok(!mayShow({ id: 'w', kind: 'waiting' }, { w: { shown: NOW - 6 * 24 * h } }, NOW));
});

// ---------- vague requests, through the real agent and gate ----------

function xo(t = {}, { enabled = true } = {}) {
  const ran = [];
  const gate = createGate({ run: (a) => ran.push(a), now: () => NOW, env: {} });
  const deducer = createDeducer({ getTrail: async () => trail(t), enabled: async () => enabled, now: () => NOW });
  const agent = createAgent({ gate, getBrain: async () => null, deduce: deducer.read, now: () => NOW });
  return { ran, ask: (text) => agent.handle(text) };
}
const asked = (r) => { assert.equal(r.type, 'request', JSON.stringify(r)); return r.requests[0].action; };
const riya = did('whatsapp', { to: 'Riya', phone: '+919876543210', message: 'I will be late', when: null }, at(0, 20, 50));

test('"her" and "usko" mean the last person, in English, Hinglish and Hindi', async () => {
  for (const t of ['tell her I have reached', 'message him that I have reached', 'usko bolo ki I have reached', 'accha usko message karo I have reached', 'अच्छा उसको बोलो कि I have reached', 'send them a message saying I have reached']) {
    const r = await xo({ log: [riya] }).ask(t);
    const { kind, params } = asked(r);
    assert.deepEqual([kind, params.to, params.phone, params.message], ['whatsapp', 'Riya', '+919876543210', 'I have reached'], t);
    assert.equal(r.text, 'I take that to mean Riya.');
  }
  for (const t of ['call her', 'usko call karo', 'उसको कॉल करो']) assert.deepEqual([asked(await xo({ log: [riya] }).ask(t)).kind], ['call'], t);
  assert.match((await xo().ask('call her')).text, /^Who do you mean\?/);
});

test('two people within the hour: XO asks which one, and the name alone is the answer', async () => {
  const both = [did('call', { to: 'Vivek' }, at(0, 20, 30)), riya];
  for (const [answer, to] of [['Riya', 'Riya'], ['vivek', 'Vivek'], ['रिया', 'Riya']]) {
    const x = xo({ log: both });
    const r = await x.ask('usko bolo ki I have reached');
    assert.equal(r.text, 'Who do you mean, Riya or Vivek?');
    assert.deepEqual(r.tries.map((t) => t.say), ['Riya', 'Vivek']);
    const { kind, params } = asked(await x.ask(answer));
    assert.deepEqual([kind, params.to, params.message], ['whatsapp', to, 'I have reached']);
  }
  const x = xo({ log: both });
  await x.ask('call her');
  assert.equal((await x.ask('what is 2 + 2')).type, 'answer');
  assert.notEqual((await x.ask('Riya')).type, 'request', 'a later name is not an answer');
  const earlier = [did('call', { to: 'Vivek' }, at(0, 18)), riya];
  assert.equal(asked(await xo({ log: earlier }).ask('call her')).params.to, 'Riya');
});

test('"Mummy" and "Mom" are one person', async () => {
  assert.equal(findContact([{ text: 'Mom', phone: '1' }], 'mummy').phone, '1');
  assert.equal(findContact([{ text: 'Mom', phone: '1' }, { text: 'Mummy', phone: '2' }], 'mummy').phone, '2');
  assert.equal(findContact([{ text: 'Mom', phone: '1' }], 'mama'), undefined, 'mama is an uncle in Hindi');
  const log = [did('call', { to: 'Mom' }, at(0, 20, 40)), did('call', { to: 'mummy' }, at(0, 20, 50))];
  assert.equal(asked(await xo({ log }).ask('call her')).params.to, 'mummy');
});

test('"same for Vivek" repeats the message for someone else, without the old number', async () => {
  for (const t of ['same for Vivek', 'send the same message to vivek', 'Vivek too', 'Vivek ko bhi', 'vivek ko bhi bhej do', 'aur Vivek ko bhi same bhejo']) {
    const { params } = asked(await xo({ log: [riya] }).ask(t));
    assert.deepEqual([params.to, params.phone, params.message], ['Vivek', '', 'I will be late'], t);
  }
  assert.equal(asked(await xo({ log: [riya] }).ask('विवेक को भी भेज दो')).params.to, 'Vivek');
});

test('spoken Hindi: the words reach the other person as they were said', async () => {
  for (const t of ['उसको बोलो कि मैं पहुंच गई हूं', 'उसको व्हाट्सएप पर मैसेज भेज दो कि मैं पहुंच गई हूं']) assert.equal(asked(await xo({ log: [riya] }).ask(t)).params.message, 'मैं पहुंच गई हूं', t);
  const same = asked(await xo({ log: [riya] }).ask('विवेक को भी भेज दो')).params;
  assert.deepEqual([same.to, same.message], ['Vivek', 'I will be late']);
  const place = async (text) => (await createDeducer({ getTrail: async () => trail({ messages: [said('दिल्ली का मौसम बताओ', at(0, 20, 57)), said(text, at(0, 21))] }), now: () => NOW }).read(text))?.text;
  assert.match(await place('और पुणे का?'), /^weather in /);
  assert.equal(await place('और बताओ'), undefined);
});

test('"again" repeats the last thing, but never adds a task twice', async () => {
  const log = [did('search', { query: 'lofi', place: 'youtube' }, at(0, 20, 55))];
  for (const t of ['again', 'do it again', 'phir se', 'dobara chalao', 'फिर से चलाओ', 'वही']) assert.equal(asked(await xo({ log }).ask(t)).params.query, 'lofi', t);
  const r = await xo({ messages: [said('add task buy milk', at(0, 20, 58)), said('again', at(0, 21))] }).ask('again');
  assert.equal(r.type, 'answer');
});

test('"the usual" is the habit of this hour, or an honest no', async () => {
  for (const t of ['the usual', 'do the usual', 'roz wala chalao', 'रोज वाला चला दो', 'wahi hamesha wala']) {
    const r = await xo({ log: nightly }).ask(t);
    assert.equal(asked(r).params.app, 'youtube', t);
    assert.equal(r.text, 'Your usual: YouTube.');
  }
  assert.match((await xo().ask('the usual')).text, /don't have a usual/);
});

test('"what about Pune?" keeps the question and changes the place', async () => {
  const deduce = async (before, text) => (await createDeducer({ getTrail: async () => trail({ messages: [said(before, at(0, 20, 57)), said(text, at(0, 21))] }), now: () => NOW }).read(text))?.text;
  assert.equal(await deduce('weather in Delhi', 'what about Pune?'), 'weather in Pune');
  assert.equal(await deduce('weather in Delhi', 'and tomorrow?'), 'weather in Delhi tomorrow');
  assert.equal(await deduce('cricket news', 'and football?'), 'football news');
  assert.equal(await deduce('search amazon for shoes', 'what about socks'), 'search amazon for socks');
  assert.equal(await deduce('who is Virat Kohli', 'what about Rohit Sharma'), 'who is Rohit Sharma');
  assert.equal(await deduce('open gmail', 'and remind me to call Mom at 10 pm'), undefined);
  assert.equal(await deduce('good morning', 'what about Pune?'), undefined);
});

test('what XO noticed: evidence for each line, buttons, and not kept in the chat', async () => {
  for (const t of ['What have you noticed about me?', 'read me', 'tumne mere baare mein kya notice kiya hai', 'अच्छा एक्सओ बताओ तुमने मेरे बारे में क्या नोटिस किया है', 'meri aadat batao']) {
    const r = await xo({ log: nightly }).ask(t);
    assert.match(r.text, /5 of the last 7 days/, t);
    assert.equal(r.private, true);
  }
  assert.match((await xo().ask('what have you noticed about me')).text, /^Not enough yet/);
});

test('no mind reading: a guess with its odds, or none', async () => {
  const x = xo({ log: nightly });
  assert.match((await x.ask('read my mind')).text, /^I can't read minds\. .*YouTube\.\nYou opened YouTube on 5 of the last 7 days/);
  assert.match((await x.ask('how did you know?')).text, /5 of the last 7 days/);
  assert.match((await x.ask('tumhe kaise pata')).text, /I just count/);
  assert.match((await xo().ask('guess what I want')).text, /I can't read minds/);
});

test('turning it off stops the noticing, but XO still follows the talk', async () => {
  assert.deepEqual([(await xo().ask('stop noticing')).on, (await xo().ask('start noticing')).on], [false, true]);
  const off = xo({ log: [...nightly, riya] }, { enabled: false });
  assert.match((await off.ask('what have you noticed about me')).text, /told me to stop/);
  assert.equal(asked(await off.ask('call her')).params.to, 'Riya');
});

test('needs behind the words come back as buttons, never as actions', async () => {
  for (const t of ["I'm hungry", 'bhook lagi hai', 'मुझे भूख लगी है', 'I have a headache', "I can't decide between tea and coffee", 'mujhe der ho rahi hai', 'I forgot something']) {
    const x = xo({ log: [1, 2, 3, 4].map((d) => ({ ...riya, at: at(d, 10 + d) })), tasks: [{ id: 't', title: 'pay rent', at: at(1, 9), done: false }] });
    const r = await x.ask(t);
    assert.equal(r.type, 'answer', t);
    assert.ok(r.tries?.length || /pay rent/.test(r.text), t);
    assert.equal(x.ran.length, 0);
  }
});

test('ordinary requests and calls for help pass through untouched', async () => {
  const { read } = createDeducer({ getTrail: async () => trail({ log: [riya], messages: [said('weather in Delhi', at(0, 20, 59))] }), now: () => NOW });
  for (const t of ['open youtube', 'WhatsApp Riya saying hi', 'search google for the usual suspects', 'remind me to call her at 11 pm', 'add task same day delivery', 'thank you too', 'write a script about late night food', 'yes', 'play late night songs', 'and open gmail']) assert.equal(await read(t), null, t);
  assert.match((await xo({ log: [riya] }).ask('tell her I want to die')).text, /14416/);
});

test('every sentence XO offers is one XO understands', async () => {
  const log = [...nightly, ...[1, 2, 3].flatMap((d) => [open('gmail', at(d, 9, d * 17)), open('whatsapp', at(d, 9, d * 17 + 4))]), ...[1, 2, 3].map((d) => did('search', { query: 'flights', place: 'google' }, at(d, 6 + d * 4)))];
  const tasks = [{ id: 'a', title: 'call the bank', at: at(12, 9) }, ...[2, 9, 16].map((d) => ({ id: `${d}`, title: 'Buy milk', at: at(d, 9), done: true }))];
  const offers = report(trail({ log, tasks, facts: ["my sister's birthday is 29 December"] }), NOW).filter((n) => n.ask).map((n) => n.ask.say);
  for (const t of ['hungry', 'i have a fever', "i can't decide between a tea and coffee"]) offers.push(...(await xo().ask(t)).tries.map((x) => x.say));
  assert.ok(offers.length >= 9, String(offers.length));
  for (const say of offers) assert.ok(!/can't answer/.test((await xo().ask(say)).text ?? ''), say);
});
