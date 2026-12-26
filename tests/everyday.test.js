// Everyday requests, said the way people say them, with no key and no brain.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent } from '../app/core/agent.js';
import { calendarFile, googleCalendarLink } from '../app/core/calendar.js';
import { fromFacts, rephrase } from '../app/core/everyday.js';
import { createGate } from '../app/core/gate.js';
import { sortSentence } from '../app/core/tiny.js';

const now = () => new Date(2026, 11, 26, 14, 0);
const env = { platform: 'ios' };
const agentWith = (brain = null) => createAgent({ env, now, gate: createGate({ env, run: async () => {} }), getBrain: async () => brain, getSorter: async () => sortSentence,
  getTasks: async () => [{ id: 't1', title: 'Buy milk' }, { id: 't2', title: 'Call bank' }, { id: 't3', title: 'Call plumber' }], getFacts: async () => ['my anniversary is 5 march', 'my name is aks'] });
const say = (text) => agentWith().handle(text);

test('EVERYDAY: requests become the right action', async () => {
  const rows = [
    ['play arijit singh songs', 'search', { query: 'arijit singh songs', place: 'youtube' }],
    ['youtube pe workout video dikhao', 'search', { query: 'workout video', place: 'youtube' }],
    ['gaana chalao', 'search', { place: 'youtube' }],
    ['spotify pe arijit singh chalao', 'search', { query: 'arijit singh', place: 'spotify' }],
    ['amazon pe headphones dhundo', 'search', { query: 'headphones', place: 'amazon' }],
    ['india gate ka rasta batao', 'search', { query: 'india gate', place: 'maps' }],
    ['paneer kaise banate hain', 'search', { query: 'paneer recipe' }],
    ['open whatsapp and message riya hi', 'whatsapp', { to: 'riya', message: 'hi' }],
    ['6 baje ka alarm lagao', 'reminder', { title: 'Alarm', when: new Date(2026, 11, 27, 6).toISOString() }],
    ['set a timer for 10 minutes', 'reminder', { title: 'Timer', when: new Date(2026, 11, 26, 14, 10).toISOString() }],
    ['remind me every day at 8 to drink water', 'reminder', { title: 'drink water', repeat: 'daily' }],
    ['har roz subah 8 baje pani peene ka yaad dilana', 'reminder', { title: 'pani peene', repeat: 'daily' }],
    ['remind me every monday at 7 pm to post a reel', 'reminder', { title: 'post a reel', repeat: 'weekly', when: new Date(2026, 11, 28, 19).toISOString() }],
  ];
  for (const [text, kind, params] of rows) {
    const { action } = (await say(text)).requests?.[0] ?? {};
    assert.equal(action?.kind, kind, text);
    for (const [k, v] of Object.entries(params)) assert.equal(action.params[k], v, `${text}: ${k}`);
  }
});

test('EVERYDAY: a repeating reminder repeats in the calendar', () => {
  const p = { title: 'Water', when: now().toISOString(), repeat: 'daily' };
  assert.match(decodeURIComponent(googleCalendarLink(p)), /recur=RRULE:FREQ=DAILY/);
  assert.match(calendarFile(p, { id: '1' }), /\r\nRRULE:FREQ=DAILY\r\n/);
  assert.ok(!googleCalendarLink({ ...p, repeat: undefined }).includes('recur'));
});

test('EVERYDAY: tasks can be ticked off in words, and only the one that is meant', async () => {
  assert.equal((await say('mark buy milk as done')).task.id, 't1');
  assert.equal((await say('buy milk ho gaya')).task.id, 't1');
  assert.match((await say('complete call')).text, /Which one/);
  assert.match((await say('mark gym as done')).text, /no open task/);
  assert.equal((await say('delete task buy milk')).openScreen, 'tasks');
  assert.equal((await say('task add karo doodh lana hai')).title, 'doodh lana hai');
});

test('EVERYDAY: answers from what the person asked XO to remember', async () => {
  assert.match((await say('when is my anniversary?')).text, /5 march/);
  assert.match((await say('mera naam kya hai')).text, /Aks/);
  assert.equal(fromFacts('what should i eat', ['my anniversary is 5 march']), null);
  assert.match((await say('what is my name')).text, /Aks/);
});

test('EVERYDAY: honest answers, never a wrong search', async () => {
  for (const [text, re] of [['are you real', /software/], ['Can it edit learn skills?', /Yes\. Teach/], ['add everything', /What should I add/], ['mujhe neend aa rahi hai', /rest/], ['250 + 18%', /295/], ['5000 ka 20 percent', /1,000/], ['hello how are you', /ready to work/], ['👍', /Okay/], ['turn off wifi', /can't change/], ['add gemini key', /do not need a key/]]) {
    const r = await say(text);
    assert.equal(r.type, 'answer', text);
    assert.match(r.text, re);
  }
  assert.equal((await say('settings')).openScreen, 'settings');
  assert.match((await say('i want to die')).text, /14416/); // before anything here
});

test('EVERYDAY: other sentences are left alone, and a brain gets the person\'s own words', async () => {
  for (const text of ['write a poem about rain', 'whatsapp riya saying play me a song on spotify', 'remind me to complete the form at 6 pm', 'message from riya']) assert.equal(rephrase(text), text);
  let seen;
  await agentWith({ id: 'gemini', canSuggest: true, reply: async ({ messages }) => { seen = messages.at(-1).content; return { text: 'x' }; } }).handle('Hello, what makes good coffee?');
  assert.equal(seen, 'Hello, what makes good coffee?');
});

test('EVERYDAY: a named AI, a person or the list comes before XO\'s own writing', async () => {
  const first = async (text) => (await say(text)).requests?.[0].action ?? {};
  assert.deepEqual((await first('Pls Mr Vivek ko bolo bahut bahut badhai')).params, { to: 'Mr Vivek', phone: '', message: 'bahut bahut badhai', when: null });
  assert.deepEqual((await first('Gemini ko bol do mere liye caption likhe')).params, { app: 'gemini', task: 'mere liye caption likhe' });
  assert.deepEqual((await first('write a script for my reel with gemini')).params, { app: 'gemini', task: 'write a script for my reel' });
  assert.equal((await say('लिस्ट में स्क्रिप्ट लिखना जोड़ दो')).title, 'स्क्रिप्ट लिखना');
  assert.equal((await say('write a reel script about chai with milk')).type, 'write');
  assert.equal((await first('Papa ko bolo ki main ghar pahunch gayi')).params.message, 'main ghar pahunch gayi');
});
