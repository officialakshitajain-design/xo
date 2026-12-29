// Planning a day or a week: what is understood, how it is fitted, and what is never done.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCalendar } from '../app/adapters/google-calendar.js';
import { checkAction, toolList } from '../app/core/actions.js';
import { createAgent, needsBrain } from '../app/core/agent.js';
import { createConnectorAgent } from '../app/core/connector-agent.js';
import { createGate } from '../app/core/gate.js';
import { createPlanAgent } from '../app/core/plan-agent.js';
import { readPlanning } from '../app/core/plan-words.js';
import { freeTime, makePlan } from '../app/core/planner.js';

const NOW = new Date(2026, 11, 29, 11, 0); // a Tuesday
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m);
const stamp = (d) => (d ? `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : null);
const read = (t) => readPlanning(t, NOW);
const names = (t) => read(t)?.things.map((x) => [x.title, x.minutes]);

test('WORDS: things, lengths, times and deadlines, with or without commas', () => {
  const three = [['Gym', 60], ['Edit reel', 120], ['Call mummy', 15]];
  for (const t of ['Plan my day: gym 1 hour, edit reel 2 hours, call mummy', 'plan my day gym 1 hour edit reel 2 hours call mummy', 'can you plan my day\n- gym 1h\n- edit reel 2 hrs\n- call mummy', 'I have to do gym for an hour, edit reel for two hours and call mummy. Plan my day']) assert.deepEqual(names(t), three, t);
  const r = read('plan tomorrow: dentist at 5 pm, gym in the morning for 45 minutes, finish report by 3 pm (2 hours), pay rent urgent, office 10 to 1');
  assert.equal(r.label, 'tomorrow');
  const [dentist, gym, report, rent, office] = r.things;
  assert.deepEqual([dentist.title, stamp(dentist.at)], ['Dentist', '30 17:00']);
  assert.deepEqual([gym.title, gym.part, gym.minutes], ['Gym', [360, 720], 45]);
  assert.deepEqual([report.title, stamp(report.by), report.minutes], ['Finish report', '30 15:00', 120]);
  assert.equal(rent.urgent, true);
  assert.deepEqual([office.title, stamp(office.at), office.minutes], ['Office', '30 10:00', 180]);
  assert.deepEqual(names('plan my day: call papa and mummy, gym and yoga'), [['Call papa and mummy', 15], ['Gym', 60], ['Yoga', 30]]);
  const week = read('plan my week: gym 3 times 1 hour, edit video 6 hours by friday, meditation daily 15 minutes').things;
  assert.deepEqual([week[0].times, stamp(week[1].by), week[2].daily], [3, stamp(new Date(2027, 0, 2)), true]);
  assert.deepEqual(read('make a schedule for tomorrow from 10 am to 6 pm: study 2 hours').hours, { from: 600, to: 1080 });
});

test('WORDS: spoken Hindi and Hinglish, in the person\'s own words', () => {
  assert.deepEqual(names('मेरा कल का दिन प्लान कर दो जिम 1 घंटा रील एडिट करनी है दो घंटे और मम्मी को कॉल करना है'), [['जिम', 60], ['रील एडिट', 120], ['मम्मी को कॉल', 15]]);
  const long = read('एक्सो मुझे कल जिम जाना है एक घंटा फिर रील शूट करनी है दो घंटे उसके बाद क्लाइंट से मीटिंग है चार बजे मेरा पूरा दिन प्लान कर दो');
  assert.deepEqual([long.label, ...long.things.map((t) => t.title)], ['tomorrow', 'जिम जाना', 'रील शूट', 'क्लाइंट से मीटिंग']);
  assert.equal(stamp(long.things[2].at), '30 16:00');
  assert.deepEqual(names('आज के काम प्लान करो: ग्रॉसरी लाना है आधा घंटा, डेढ़ घंटे पढ़ाई और शाम को 5 बजे डेंटिस्ट'), [['ग्रॉसरी लाना', 30], ['पढ़ाई', 90], ['डेंटिस्ट', 60]]);
  assert.deepEqual(names('mera din plan kar do gym 1 ghanta reel edit dhai ghante mummy ko call karna hai'), [['Gym', 60], ['Reel edit', 150], ['Mummy ko call', 15]]);
  for (const t of ['मेरा कैलेंडर प्लान कर दो', 'मेरे हफ्ते का शेड्यूल बना दो', 'mere hafte ka schedule bana do']) assert.equal(read(t)?.label, 'the next 7 days', t);
  assert.deepEqual(read('कल सुबह 10 बजे से शाम 6 बजे तक का प्लान बना दो').hours, { from: 600, to: 1080 });
  for (const t of ['when am I free tomorrow', 'मैं कल कब फ्री हूं', 'kal main kab free hu']) assert.deepEqual([read(t)?.type, read(t)?.label], ['free', 'tomorrow'], t);
  assert.equal(read('find me a 2 hour free slot this week').minutes, 120);
});

test('WORDS: everyday phrasings', () => {
  const rows = [
    ['can you schedule my day? meeting from 2 to 3 pm, laundry, dinner with Riya at 8', ['Meeting', 'Laundry', 'Dinner with Riya']],
    ['plan my day, I wake up at 7 and sleep at 11. gym 1 hour, office work 4 hours', ['Gym', 'Office work']],
    ['मेरा दिन प्लान करो सुबह योगा शाम को मार्केट जाना है और रात को मूवी देखनी है', ['योगा', 'मार्केट जाना', 'मूवी देखनी']],
    ['मुझे इस हफ्ते तीन बार जिम जाना है और शुक्रवार तक प्रोजेक्ट खत्म करना है मेरा हफ्ता प्लान कर दो', ['जिम जाना', 'प्रोजेक्ट खत्म']],
    ['aaj mujhe bahut kaam hai plan kar do mera din: report likhna hai 1.5 ghante, dost se milna hai 6 baje', ['Report likhna', 'Dost se milna']],
    ['kal ka schedule bana do yaar gym, client call 3 baje, aur editing teen ghante', ['Gym', 'Client call', 'Editing']],
    ['plan my entire week around my meetings', []], ['set my schedule for tomorrow', []],
  ];
  for (const [t, want] of rows) assert.deepEqual(read(t)?.things.map((x) => x.title), want, t);
  assert.deepEqual(read(rows[1][0]).hours, { from: 420, to: 1380 });
});

test('WORDS: other plans and commands are left alone', () => {
  for (const t of ['plan a post about coffee tomorrow', 'plan my trip to goa', 'plan my wedding', 'plan my content for the week', "plan my week's content", 'schedule a meeting tomorrow at 5', 'schedule my post for tomorrow', 'insta post kal schedule kar do', 'trip ka plan bana do', 'mera workout plan bana do', 'show my schedule', "what's on my calendar tomorrow", 'aaj ka schedule batao', 'am I free on friday', 'write a caption about free time', 'make a weekly planner app', 'business plan bana do', 'is netflix free', 'reschedule my dentist appointment to tomorrow 6 pm', 'add task plan my week', 'remind me to plan my day at 9 pm', 'how to plan my day', 'मुझे कल याद दिलाना कि मेरा दिन प्लान करना है', 'free fire game kholo', 'इंस्टा पोस्ट कल शेड्यूल कर दो']) assert.equal(read(t), null, t);
  assert.equal(needsBrain('plan my day', null, NOW), false);
});

const thing = (title, minutes, more = {}) => ({ title, minutes, guessed: false, at: null, day: null, by: null, part: null, urgent: false, times: 1, daily: false, ...more });
const fit = (things, more = {}) => {
  const r = makePlan({ things, from: at(29, 0), to: at(30, 0), now: NOW, ...more });
  return { times: r.placed.map((p) => [p.thing.title, stamp(p.when), p.minutes]), missed: r.missed.map((m) => m.thing.title), raw: r };
};

test('FITTING: around what is fixed, with room between, lunch free, and never in the past', () => {
  const busy = [{ from: at(29, 12), to: at(29, 13) }, { from: at(29, 16), to: at(29, 17) }];
  const { times } = fit([thing('B', 90), thing('C', 60)], { busy });
  assert.deepEqual(times, [['B', '29 14:00', 90], ['C', '29 17:15', 60]]);
});

test('FITTING: deadlines, set times, parts of the day, and what does not fit is said', () => {
  const r = fit([thing('Any', 60), thing('Due', 60, { by: at(29, 13) }), thing('Evening', 60, { part: [1020, 1260] }), thing('Set', 30, { at: at(29, 14, 20) }), thing('Gone', 30, { at: at(29, 9) }), thing('Morning', 60, { part: [360, 720] })]);
  assert.deepEqual(r.times.map(([n, t]) => [n, t]), [['Due', '29 11:15'], ['Set', '29 14:20'], ['Any', '29 15:00'], ['Evening', '29 17:00']]);
  assert.deepEqual(r.missed, ['Gone', 'Morning']);
  const clash = makePlan({ things: [thing('Set', 60, { at: at(29, 15) })], busy: [{ from: at(29, 15, 30), to: at(29, 16) }], from: at(29, 0), to: at(30, 0), now: NOW });
  assert.equal(clash.placed[0].clash, true);
});

test('FITTING: a week is balanced, repeats fall on different days, and long work is split', () => {
  const week = { from: NOW, to: new Date(2027, 0, 5) };
  const r = makePlan({ things: [thing('Gym', 60, { times: 3 }), thing('Walk', 15, { daily: true }), thing('A', 120), thing('B', 120)], now: NOW, ...week });
  const days = (n) => r.placed.filter((p) => p.thing.title === n).map((p) => p.when.toDateString());
  assert.equal(new Set(days('Gym')).size, 3);
  assert.equal(new Set(days('Walk')).size, 7);
  assert.notEqual(days('A')[0], days('B')[0]);
  const busy = [{ from: at(29, 13), to: at(29, 14) }, { from: at(29, 16), to: at(29, 17) }];
  const long = makePlan({ things: [thing('Edit', 300)], busy, from: at(29, 0), to: at(30, 0), now: NOW });
  assert.equal(long.placed.reduce((n, p) => n + p.minutes, 0), 300);
  assert.ok(long.placed.every((p) => p.minutes >= 30));
  const never = makePlan({ things: [thing('Edit', 900)], busy, from: at(29, 0), to: at(30, 0), now: NOW });
  assert.deepEqual([never.placed.length, never.missed.length], [0, 1]);
});

test('FITTING: a thousand random days never overlap, start late or lose a thing', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let i = 0; i < 1000; i++) {
    const busy = Array.from({ length: rnd(6) }, () => { const s = at(29 + rnd(3), 8 + rnd(12), rnd(60)); return { from: s, to: new Date(s.getTime() + (15 + rnd(150)) * 60000) }; });
    const things = Array.from({ length: 1 + rnd(7) }, (_, n) => thing(`T${n}`, 5 + rnd(300), { urgent: !rnd(5), by: rnd(4) ? null : at(29 + rnd(3), 10 + rnd(10)), part: rnd(4) ? null : [1020, 1260] }));
    const { placed, missed } = makePlan({ things, busy, from: at(29, 0), to: at(29 + 1 + rnd(3), 0), now: NOW });
    const all = placed.map((p) => [p.when.getTime(), p.when.getTime() + p.minutes * 60000]);
    for (const [k, [s, e]] of all.entries()) {
      assert.ok(s > NOW.getTime());
      const t = placed[k].thing;
      if (t.by) assert.ok(e <= t.by.getTime());
      assert.ok(!busy.some((b) => s < b.to.getTime() && e > b.from.getTime()), 'on top of something fixed');
      assert.ok(!all.some(([a, b], j) => j !== k && s < b && e > a), 'two at once');
    }
    for (const t of things) {
      const got = placed.filter((p) => p.thing === t).reduce((n, p) => n + p.minutes, 0);
      assert.equal(got, missed.some((m) => m.thing === t) ? 0 : t.minutes);
    }
  }
});

test('FREE: the gaps in a day', () => {
  const slots = freeTime({ busy: [{ from: at(30, 10), to: at(30, 12) }, { from: at(30, 11), to: at(30, 11, 30) }, { from: at(30, 12, 15), to: at(30, 20) }], from: at(30, 0), to: at(31, 0), now: NOW });
  assert.deepEqual(slots.map((s) => [stamp(s.from), stamp(s.to)]), [['30 9:00', '30 10:00'], ['30 20:00', '30 21:00']]);
});

const agentWith = ({ connected = false, events = [], tasks = [], log = [], fail = null, now = NOW } = {}) => {
  const asked = [];
  const planner = createPlanAgent({ isConnected: async () => connected, read: async (_, what, range) => { asked.push(range); if (fail) throw fail; return events; }, getTasks: async () => tasks, getLog: async () => log, now: () => now });
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null, now: () => now, planner, getTasks: async () => tasks, env: { platform: 'ios' } });
  return { say: (t, o) => agent.handle(t, [], o), asked };
};
const event = (title, from, to, more = {}) => ({ id: title.toLowerCase(), title, when: from.toISOString(), end: to.toISOString(), allDay: false, ...more });
const plain = (r) => r.plan.items.map((i) => [i.title, stamp(new Date(i.when))]);

test('AGENT: plans around the calendar, says so, and keeps what it read out of the chat', async () => {
  const { say } = agentWith({ connected: true, events: [event('Secret meeting', at(29, 11), at(29, 14)), event('Riya birthday', at(29, 0), at(30, 0), { allDay: true })] });
  const r = await say('plan my day: gym 1 hour, call mummy');
  assert.deepEqual([r.type, plain(r)], ['plan', [['Gym', '29 14:15'], ['Call mummy', '29 15:30']]]);
  assert.match(r.text, /fits around 1 thing already in your calendar/);
  assert.deepEqual(r.allDay, ['Riya birthday']);
  assert.ok(!/Secret|Riya/.test(r.text + r.remember + JSON.stringify(r.plan)));
});

test('AGENT: if the calendar cannot be read, nothing is planned', async () => {
  const r = await agentWith({ connected: true, fail: new Error('I could not reach Google.') }).say('plan my day: gym');
  assert.equal(r.type, 'answer');
  assert.match(r.text, /did not plan anything/);
});

test('AGENT: without Google it uses its own tasks and reminders', async () => {
  const tasks = [{ id: 't1', title: 'Edit reel 2 hours', done: false, at: NOW.toISOString() }, { id: 't2', title: 'Shoot', done: false, when: at(29, 14).toISOString(), minutes: 120, at: NOW.toISOString() }, { id: 't3', title: 'Old', done: true }];
  const log = [{ kind: 'reminder', worked: true, decision: 'commanded', params: { title: 'Doctor', when: at(29, 12).toISOString(), via: 'google' } }];
  const r = await agentWith({ tasks, log }).say('plan my day');
  assert.deepEqual(plain(r), [['Edit reel 2 hours', '29 16:15']]);
  assert.equal(r.plan.items[0].task, 't1');
  assert.match((await agentWith({ tasks }).say('plan my day: gym')).text, /1 open task with no time/);
  assert.match((await agentWith({ tasks }).say('when am I free today')).text, /11:00 am to 2:00 pm, 4:00 pm to 9:00 pm/);
});

test('AGENT: with nothing to plan it asks once, takes a list, and lets other commands through', async () => {
  const a = agentWith();
  assert.match((await a.say('plan my day')).text, /What do you need to do today/);
  assert.equal((await a.say('call mummy 15 minutes, gym 1 hour')).type, 'plan');
  await a.say('plan my day');
  assert.equal((await a.say('open YouTube')).requests[0].action.kind, 'open_app');
  assert.notEqual((await a.say('gym 1 hour, yoga')).type, 'plan', 'it does not keep waiting');
  await a.say('कल का दिन प्लान कर दो');
  const r = await a.say('जिम एक घंटा, रील एडिट दो घंटे');
  assert.deepEqual(plain(r), [['जिम', '30 9:00'], ['रील एडिट', '30 10:15']]);
});

test('AGENT: again moves only what XO planned, and a late evening is about tomorrow', async () => {
  const tasks = [{ id: 'a', title: 'Gym', done: false, when: at(29, 15).toISOString(), minutes: 60, planned: true, event: 'e'.repeat(32) }, { id: 'b', title: 'Dentist', done: false, when: at(29, 11).toISOString(), minutes: 60 }];
  const events = [event('Gym', at(29, 15), at(29, 16), { id: 'e'.repeat(32) }), event('Dentist', at(29, 11), at(29, 12))];
  const r = await agentWith({ connected: true, tasks, events }).say('plan my day again');
  assert.deepEqual([r.plan.items.map((i) => i.task), plain(r)], [['a'], [['Gym', '29 14:00']]]);
  const late = await agentWith({ now: at(29, 21) }).say('plan my day: gym 1 hour');
  assert.match(late.text, /this is for tomorrow/);
});

test('AGENT: someone in danger is answered first', async () => {
  const r = await agentWith().say('plan my day, I want to kill myself');
  assert.equal(r.type, 'answer');
  assert.match(r.text, /14416/);
});

test('CALENDAR: a plan can be repeated safely, and only XO\'s own events can be taken out', async () => {
  const mine = 'a'.repeat(32);
  const theirs = 'b'.repeat(32);
  const calls = [];
  const calendar = createCalendar({ request: async (id, place, o = {}) => {
    calls.push([o.method ?? 'GET', place.split('/').at(-1), o.body]);
    if (o.method === 'POST') throw Object.assign(new Error('there already'), { status: 409 });
    if (!o.method) return place.endsWith(mine) ? { status: 'confirmed', extendedProperties: { private: { xo: 'plan' } } } : { status: 'confirmed' };
    return null;
  } });
  const { params } = checkAction({ kind: 'calendar_plan', params: { add: [{ id: 'c'.repeat(32), title: 'Gym', when: at(30, 9).toISOString(), minutes: 60 }], remove: [mine, theirs] } }, {});
  await calendar.change.calendar_plan(params);
  assert.deepEqual(calls.filter(([m]) => m === 'DELETE').map(([, id]) => id), [mine]);
  assert.equal(calls.at(-1)[2].extendedProperties.private.xo, 'plan');
  assert.throws(() => checkAction({ kind: 'calendar_plan', params: { remove: ['../x'] } }, {}));
  assert.throws(() => checkAction({ kind: 'calendar_plan', params: {} }, {}));
  assert.ok(!toolList().some((t) => t.name === 'calendar_plan'), 'no brain can start it');
});

test('AGENT: asking to see the plan shows it, and does not make a new one', async () => {
  const now = new Date(2026, 11, 29, 8);
  const tasks = [{ id: 'a', title: 'Gym', when: new Date(2026, 11, 29, 9).toISOString(), minutes: 60 }, { id: 'b', title: 'Reel', when: new Date(2026, 11, 30, 11).toISOString() }, { id: 'c', title: 'Done', done: true, when: new Date(2026, 11, 29, 10).toISOString() }];
  const agent = createAgent({ gate: createGate({ run() {}, now: () => now }), getBrain: async () => null, now: () => now, getTasks: async () => tasks,
    connectors: createConnectorAgent({ gate: createGate({ run() {}, now: () => now }), isConnected: async () => false, read: async () => [], now: () => now }),
    planner: createPlanAgent({ isConnected: async () => false, read: async () => [], getTasks: async () => tasks, now: () => now }) });
  const say = async (t) => (await agent.handle(t)).text;
  for (const t of ['what is my plan for today', "what's my plan?", 'aaj ka plan kya hai', 'आज का प्लान बताओ', 'show my plan']) { const r = await say(t); assert.match(r, /plan for today:\n• 9:00.am: Gym$/i, t); assert.equal(needsBrain(t), false, t); }
  for (const t of ['show me my plan for tomorrow', 'कल का प्लान क्या है']) assert.match(await say(t), /tomorrow:\n• 11:00.am: Reel$/i, t);
  assert.match(await say('what is my plan for this week'), /Gym\n.*Reel$/);
  assert.match(await say('my tasks'), /Gym, .*9:00/);
});
