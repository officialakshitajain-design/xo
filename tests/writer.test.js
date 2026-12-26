// Everyday writing without a brain: what XO takes as a request, and what it writes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent, needsBrain } from '../app/core/agent.js';
import { createGate } from '../app/core/gate.js';
import { checkCaption } from '../app/core/posts.js';
import { cleanWriting, LENGTHS, needsTopic, readWriting, TOPICS, versions, writeCaption, writeIt } from '../app/core/writer.js';
import { HOOKS, IDEAS, NOTES, PACKS } from '../app/core/writer-words.js';

const agentWith = (brain = null) => createAgent({ gate: createGate({ run: async () => {}, record: () => {} }), getBrain: async () => brain });

test('WRITE: everyday requests in English and Hinglish, with their topic', () => {
  for (const [say, kind, topic] of [
    ['Write a trial reel script for my Instagram', 'script', ''], ['write a reel script about skincare', 'script', 'skincare'], ['meri reel ke liye script likho coffee par', 'script', 'coffee'],
    ['reel ki script likh do', 'script', ''], ['write a 60 second reel script on home workouts for beginners', 'script', 'home workouts for beginners'], ['give me 5 hooks for my reel', 'hooks', ''],
    ['skincare ke liye hooks do', 'hooks', 'skincare'], ['reel ideas for a bakery', 'ideas', 'bakery'], ['hashtags for travel', 'hashtags', 'travel'], ['caption for my photo at the beach', 'caption', 'photo at the beach'], ['write a bio for my instagram', 'bio', '']]) {
    const w = readWriting(say);
    assert.deepEqual([w?.kind, w?.topic], [kind, topic], say);
    assert.equal(needsBrain(say), false, say);
  }
  assert.equal(readWriting('Write a trial reel script for my Instagram').trial, true);
  assert.equal(readWriting('write a 60 second reel script on tea').seconds, 60);
  for (const [say, note, to] of [['write a birthday message for my sister', 'birthday', 'sis'], ['Riya ke liye birthday message likho', 'birthday', 'Riya'], ['write a leave application', 'leave', ''], ['diwali wishes', 'festival', ''], ['write a message to client for payment reminder', 'payment', '']]) {
    const w = readWriting(say);
    assert.deepEqual([w?.note, w?.to], [note, to], say);
  }
});

test('WRITE: other requests are left alone', () => {
  for (const say of ['write a python script', 'what is a script', 'how to write a hook', 'WhatsApp Riya saying happy birthday', 'send birthday message to Riya', 'remind me to write a script', 'any new emails', 'take a note buy milk', 'add task write caption',
    'check my reel', 'make a poster for diwali sale', 'make a birthday card', 'good morning', 'happy birthday', 'invite riya to dinner tomorrow at 8', 'what are hashtags', 'search youtube for reel ideas', 'thank you', 'make a quiz',
    'remember that my birthday is 5 may', 'remind me to pay the invoice tomorrow', 'text mom i am late', 'email rahul about the invoice', 'note that rent is due']) assert.equal(readWriting(say), null, say);
});

test('WRITE: every topic, length, language and version gives finished text', () => {
  for (const topic of [...TOPICS, 'Introduce me', 'pottery', 'diwali sale', 'my cat', 'graphic design']) for (const hi of [false, true]) for (const version of [0, 1, 2, 7]) {
    for (const seconds of LENGTHS) {
      const text = writeIt({ kind: 'script', topic, hi, version, seconds, trial: true });
      assert.ok(!/undefined|\{t\}|null|NaN/.test(text), text);
      const said = text.match(/\b(\d) tips?\b/);
      if (said) assert.equal(Number(said[1]), text.match(/^\d.*Point \d/gm).length, text);
      assert.match(text, new RegExp(`to ${seconds === 60 ? '1:00' : `0:${seconds}`}  End`));
    }
    for (const kind of ['hooks', 'ideas', 'caption', 'hashtags', 'bio']) assert.ok(!/undefined|\{t\}|null/.test(writeIt({ kind, topic, hi, version })) && writeIt({ kind, topic, hi, version }));
    assert.ok(checkCaption(writeCaption({ topic, hi, version })).every((r) => r.ok));
  }
  for (const note of NOTES) for (const hi of [false, true]) for (let version = 0; version < versions({ kind: 'note', note: note.id, hi }); version += 1) assert.ok(!/undefined|\{[nf]\}/.test(writeIt({ kind: 'note', note: note.id, hi, version, to: 'Riya', festival: 'Diwali' })));
  assert.ok(PACKS.every((p) => p.points.length === 5 && p.points.every((x) => x.length === 3 && x.every(Boolean)) && p.tags.length <= 5) && [...HOOKS, ...IDEAS].every((x) => x.length === 2));
});

test('WRITE: the person\'s own points are used as they are', () => {
  const text = writeIt({ kind: 'script', topic: 'chai', seconds: 30, points: '- my nani\'s recipe\n- 3 spices only' });
  assert.match(text, /Say: "My nani's recipe"[\s\S]*Say: "3 spices only"/);
  assert.match(text, /2 tips for chai/);
});

test('WRITE: asks for a topic once, then takes the next short message', async () => {
  const agent = agentWith();
  const first = await agent.handle('Write a trial reel script for my Instagram');
  assert.ok(first.type === 'write' && needsTopic(first.writing));
  const next = await agent.handle('about street food');
  assert.deepEqual([next.type, next.writing.topic, next.writing.trial], ['write', 'street food', true]);
  await agent.handle('write a reel script');
  assert.equal((await agent.handle('open youtube')).type, 'request');
  assert.equal((await agent.handle('blue lamps hmm')).type, 'answer'); // the topic question is over
});

test('WRITE: a strong brain writes, and XO takes over when it fails', async () => {
  assert.equal((await agentWith({ id: 'gemini', canSuggest: true, reply: async () => ({ text: 'from Gemini' }) }).handle('write a leave application')).text, 'from Gemini');
  const busy = agentWith({ id: 'gemini', canSuggest: true, reply: async () => { throw new Error('The free limit is used up.'); } });
  const r = await busy.handle('write a reel script about chai');
  assert.ok(r.type === 'write' && /limit is used up. So I wrote/.test(r.text));
  assert.ok((await busy.handle('write a poem about rain')).offerApps);
});

test('CHAT: XO never pushes a key, and offers something useful instead', async () => {
  const r = await agentWith().handle('write a poem about rain');
  assert.ok(!/gemini|key|brain/i.test(r.text));
  assert.equal(r.offerBrain, undefined);
  assert.deepEqual([r.offerSearch, r.offerApps], ['write a poem about rain', 'write a poem about rain']);
  assert.match((await agentWith().handle('write a suicide note')).text, /14416/);
});

test('STORED: only known values come back', () => {
  assert.equal(cleanWriting({ kind: 'constructor' }), null);
  assert.equal(cleanWriting({ kind: 'note', note: 'nope' }), null);
  assert.deepEqual([cleanWriting({ kind: 'script', version: -4, seconds: 9 }).version, cleanWriting({ kind: 'script', seconds: 9 }).seconds], [0, 30]);
});
