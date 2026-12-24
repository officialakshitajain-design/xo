// The daily newspaper: reading a schedule, gathering plans, and the morning email.
process.env.TZ = 'Asia/Kolkata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsBrain } from '../app/core/agent.js';
import { asksForPaper, gatherPlans, readPlan, readPlans } from '../app/core/paper.js';

const NOW = new Date('2026-12-24T22:00:00+05:30');
const local = (iso) => { const d = new Date(iso); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

test('schedule: reads dates the way people write them', () => {
  const want = {
    'Post New Year reel on 28 Dec at 6 pm': ['Post New Year reel', '28/12/2026 18:00', false],
    '28 Dec: skincare reel, Instagram': ['skincare reel, Instagram', '28/12/2026 9:00', true],
    '- 28th Dec, 6:30 pm | Reel | Instagram': ['Reel | Instagram', '28/12/2026 18:30', false],
    '2026-12-30 18:00 YouTube short': ['YouTube short', '30/12/2026 18:00', false],
    '1. 5/1/2027 reel': ['reel', '5/1/2027 9:00', true],
    '31 Dec 11:59 pm new year post': ['new year post', '31/12/2026 23:59', false],
    '24 Dec 9 am: post': ['post', '24/12/2026 9:00', false],
    'Kal shaam 7 baje live': ['live', '25/12/2026 19:00', false],
    'Monday: reel': ['reel', '28/12/2026 9:00', true],
    '20/12/2026 old reel': ['old reel', '20/12/2026 9:00', true],
    '1 Jan - 10 reels batch': ['10 reels batch', '1/1/2027 9:00', true],
  };
  for (const [line, [title, when, allDay]] of Object.entries(want)) {
    const p = readPlan(line, NOW);
    assert.deepEqual([p.title, p.when && local(p.when), p.allDay], [title, when, allDay], line);
  }
  for (const line of ['buy milk', '3 ideas for reels', 'call mummy at 6']) assert.deepEqual(readPlan(line, NOW), { title: line, when: null, allDay: false });
  assert.equal(readPlans('28 Dec reel\n\n  \n29 Dec post; 30 Dec story', NOW).length, 3);
});

test('plans: sorted into today, this week and late, with nothing refused, done or repeated', () => {
  const at = '2026-12-24T03:00:00.000Z';
  const tasks = [{ title: 'Reel tomorrow at 5 pm', at }, { title: 'Finished today', at, done: true }, { title: 'Buy milk', at }, { title: 'Carousel', at, when: '2026-12-22T03:30:00.000Z', allDay: true }, { title: 'Far', at, when: '2027-02-01T03:30:00.000Z' }];
  const row = (kind, params, more = {}) => ({ kind, params, decision: 'allowed', worked: true, at, ...more });
  const log = [row('reminder', { title: 'Pay rent', when: '2026-12-24T17:30:00.000Z', via: 'google' }), row('reminder', { title: 'Pay rent', when: '2026-12-24T17:30:00.000Z', via: 'google' }),
    row('whatsapp', { to: 'Riya', message: 'Hi', when: '2026-12-26T05:00:00.000Z' }), row('reminder', { title: 'No', when: '2026-12-24T17:30:00.000Z' }, { decision: 'refused' }), row('reminder', { title: 'Broke', when: '2026-12-24T17:30:00.000Z' }, { worked: false }), row('search', { query: 'x' })];
  const p = gatherPlans({ tasks, log }, NOW);
  assert.deepEqual(p.today.map((x) => x.title), ['Pay rent']);
  assert.deepEqual(p.week.map((x) => x.title), ['Reel tomorrow at 5 pm', 'WhatsApp to Riya: Hi']);
  assert.deepEqual(p.late.map((x) => x.title), ['Carousel']);
  assert.deepEqual(p.open.map((x) => x.title), ['Buy milk']);
  assert.equal(p.later, 1);
  const phone = gatherPlans({ log, waiting: [{ type: 'whatsapp', title: 'Riya', at: Date.parse('2026-12-26T05:00:00Z') }] }, NOW);
  assert.deepEqual(phone.week.map((x) => x.title), ['WhatsApp to Riya'], 'the phone list replaces the record');
});

test('asks for the newspaper in plain words', () => {
  for (const t of ['my newspaper', 'show me my daily newspaper', "today's paper", 'aaj ka akhbar dikhao', 'XO, my newspaper', 'morning briefing']) { assert.ok(asksForPaper(t), t); assert.equal(needsBrain(t), false, t); }
  for (const t of ['news', 'buy newspaper', 'write a paper on trees', 'add task read paper', 'open paper app']) assert.ok(!asksForPaper(t), t);
});
