import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent } from '../app/core/agent.js';
import { createGate } from '../app/core/gate.js';
import { gaps, createTeacher, judge, lessonFor, readTeach } from '../app/core/teach.js';
import { LESSONS, PHRASES } from '../app/core/teach-lessons.js';
import { numberRight, show, SKILLS, solve } from '../app/core/teach-maths.js';

const VOLCANO = { title: 'Volcano', source: 'Simple Wikipedia: Volcano', link: 'https://simple.wikipedia.org/?curid=1', points: ['A volcano is a mountain with a hole at the top where lava comes from under the ground.', 'Mount Vesuvius in Italy destroyed the town of Pompeii in the year 79.', 'In 1883 the island of Krakatoa in Indonesia exploded, and the sound was heard far away.', 'Many volcanoes stand around the Pacific Ocean, in a belt called the Ring of Fire.', 'Mount Tambora erupted in 1815, and the ash made the next year very cold in Europe.'] };
function school({ article = async () => VOLCANO, clock = { t: 1e12 } } = {}) {
  const box = { state: null, history: [] };
  const teacher = createTeacher({ load: async () => box.state, save: async (s) => { box.state = structuredClone(s); }, article, now: () => clock.t });
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null, teacher });
  return { box, say: async (text) => { const out = await agent.handle(text, box.history); box.history.push({ role: 'user', content: text }, { role: 'assistant', content: out.text ?? '' }); return out; } };
}

test('every maths question is marked right for its own answer and wrong for another', () => {
  for (const skill of SKILLS) for (let level = 1; level <= 3; level += 1) for (let i = 0; i < 200; i += 1) {
    const q = skill.make(Math.random, level);
    assert.equal(numberRight(show(q.answer), q.answer, q.ask), true, JSON.stringify(q));
    const value = q.answer.d ? q.answer.n / q.answer.d : q.answer;
    assert.equal(numberRight(String(value + 1), q.answer, q.ask), false, JSON.stringify(q));
    assert.doesNotMatch(JSON.stringify(q), /NaN|undefined|Infinity/);
  }
});

test('equal forms of a number are all right', () => {
  for (const s of ['1/2', '0.5', '2/4', '50%', 'it is 1/2', 'x = 0.5', '१/२']) assert.equal(numberRight(s, { n: 1, d: 2 }), true, s);
  for (const [s, n] of [['₹1,200', 1200], ['12 cm²', 12], ['1 1/2', 1.5], ['-3', -3], ['−3', -3], ['25%', 25]]) assert.equal(numberRight(s, n, 'in percent'), true, s);
  assert.equal(numberRight('3 or 4', 3), null);
  assert.equal(numberRight('3', { n: 1, d: 3 }), false);
});

test('equations are solved in steps, and other sentences are left alone', () => {
  assert.match(solve('solve 2x + 5 = 15'), /x = 5$/);
  assert.match(solve('3x - 7 = 2x + 1'), /x = 8\.$/);
  assert.match(solve('2y = 7'), /y = 7\/2$/);
  assert.match(solve('x + 1 = x'), /no number works/);
  for (const s of ['remember a = b', 'call me = maybe', 'rent = 12000', 'x + y = 3', '15% of 200 = 30']) assert.equal(solve(s), null, s);
});

test('checked lessons are complete, and each question marks its own answers fairly', () => {
  const names = new Set();
  for (const l of LESSONS) {
    assert.ok(l.points.length >= 3 && l.simple && l.example && l.hi && l.qs.length >= 2, l.id);
    assert.ok(!names.has(l.id), l.id); names.add(l.id);
    assert.equal(lessonFor(l.title)?.title, l.title, l.title);
    for (const q of l.qs) {
      if (q.kind === 'choice') {
        assert.equal(new Set(q.options).size, 3, q.ask);
        const shown = [q.options[2], q.options[0], q.options[1]];
        for (const o of q.options) assert.equal(judge({ ...q, shown }, o), o === q.options[0], `${q.ask} ${o}`);
        assert.equal(judge({ ...q, shown }, 'b'), true);
        assert.equal(judge({ ...q, shown }, 'A'), false);
      } else if (q.kind === 'text') for (const a of q.accept) { assert.equal(judge(q, a), true, a); assert.equal(judge(q, `I think it is ${a}!`), true, a); assert.equal(judge(q, 'a purple elephant'), false); } else assert.equal(judge(q, String(q.answer)), true);
    }
  }
  assert.ok(Object.values(PHRASES).every((p) => p.list.every((row) => row.length === 3)));
});

test('word answers forgive small slips but not wrong ones', () => {
  const q = { kind: 'text', accept: ['chlorophyll'] };
  for (const s of ['Chlorophyl', 'the chlorophyll', 'chlorophyll hai', 'CHLOROPHYLL.']) assert.equal(judge(q, s), true, s);
  for (const s of ['chloroplast', 'not chlorophyll', 'water', 'water or chlorophyll']) assert.equal(judge(q, s), false, s);
});

test('requests to learn are understood in English, Hinglish and Hindi, and others are left alone', () => {
  for (const [s, topic] of [['teach me fractions', 'fractions'], ['Can you please teach me about gravity?', 'gravity'], ['explain inflation like I am 10', 'inflation'], ['I want to learn economics', 'economics'], ['help me understand photosynthesis', 'photosynthesis'], ['mujhe gravity sikhao', 'gravity'], ['mughal empire ke baare mein padhao', 'mughal empire'], ['मुझे गुरुत्वाकर्षण सिखाओ', 'गुरुत्वाकर्षण'], ['मुझे प्रकाश संश्लेषण के बारे में पढ़ाओ', 'प्रकाश संश्लेषण'], ['explain the basics of electricity', 'electricity']]) assert.equal(readTeach(s)?.topic, topic, s);
  assert.deepEqual([readTeach('give me 5 practice questions on percentages')].map((r) => [r.topic, r.quiz, r.count]), [['percentages', true, 5]]);
  for (const s of ['quiz me on the solar system', 'gravity ka test lo', 'practice fractions']) assert.ok(readTeach(s)?.quiz, s);
  for (const s of ['be my teacher', 'can you teach me?', 'kya tum mujhe padha sakte ho']) assert.ok(readTeach(s)?.bare, s);
  for (const s of ['explain this', 'explain my report', 'learn that my name is Riya', 'open youtube', 'remind me to study at 5 pm', 'add task learn python', 'teach you a skill', 'tell Riya I want to learn', 'what is love', 'mummy ko samjhao']) assert.ok(!readTeach(s) || s.startsWith('mummy'), s);
});

test('a whole lesson: steps, easier words, an example, then a quiz', async () => {
  const { say, box } = school();
  assert.match((await say('teach me photosynthesis')).text, /step 1 of 4/);
  assert.match((await say('ok')).text, /step 2 of 4/);
  const first = (await say("I don't understand")).text;
  const second = (await say('samajh nahi aaya')).text;
  const third = (await say('still confused, no wait, I still don\'t understand')).text;
  assert.match(first, /tiny kitchen/);
  assert.match(second, /example/);
  assert.notEqual(first, second);
  assert.ok(third);
  assert.match((await say('hindi mein samjhao')).text, /Paudhe/);
  assert.match((await say('next')).text, /step 3 of 4/);
  assert.match((await say('next')).text, /step 4 of 4/);
  assert.match((await say('yes')).text, /Question 1 of 4/);
  const wrong = { choice: () => box.state.asked.options[1], text: () => 'pizza' };
  const right = () => (box.state.asked.kind === 'choice' ? box.state.asked.options[0] : box.state.asked.accept[0]);
  assert.match((await say(wrong[box.state.asked.kind]())).text, /Not quite.*Hint/s);
  assert.match((await say(right())).text, /now it is right.*Question 2/s);
  assert.match((await say('pata nahi')).text, /The answer is.*Question 3/s);
  await say(right());
  assert.match((await say(right())).text, /one you missed before/);
  const end = (await say(right())).text;
  assert.match(end, /You got 2 of 4 right without help/);
});

test('during a question, commands still work and the question waits', async () => {
  const { say, box } = school();
  await say('quiz me on fractions');
  const asked = box.state.asked.ask;
  assert.equal((await say('open youtube')).requests[0].action.kind, 'open_app');
  assert.match((await say('15% of 200')).text, /= 30/);
  assert.match((await say('I want to die')).text, /14416/);
  assert.equal(box.state.asked.ask, asked);
  assert.match((await say('hint')).text, /Hint:/);
  assert.match((await say(show(box.state.asked.answer))).text, /Right!/);
  assert.match((await say('stop')).text, /stop/);
  assert.notEqual((await say('ok')).type, 'lesson');
});

test('"ok" and "next" mean the lesson only while it is fresh, and it can be continued later', async () => {
  const clock = { t: 1e12 };
  const { say } = school({ clock });
  await say('teach me gravity');
  clock.t += 864e5;
  assert.notEqual((await say('ok')).type, 'lesson');
  assert.match((await say('continue my lesson')).text, /Gravity, step 1/);
});

test('sums are checked exactly', async () => {
  const { say } = school();
  assert.match((await say('is 15% of 200 = 30?')).text, /^Yes, that is right/);
  assert.match((await say('12 * 12 = 146, is that right?')).text, /^Not quite.*144/);
  await say('18 + 25');
  assert.match((await say('the answer is 43, check it')).text, /^Yes/);
});

test('other topics come only from a source, with fair gaps, and nothing is made up without one', async () => {
  const { say } = school();
  const out = await say('teach me about volcanoes');
  assert.equal(out.source, VOLCANO.source);
  assert.match(out.text, /Volcano, step 1 of 5/);
  assert.match((await say("I don't understand")).text, /I will not make one up/);
  const list = gaps(VOLCANO.points, VOLCANO.title);
  assert.ok(list.length >= 3);
  for (const q of list) { assert.equal(q.options.length, 3); assert.ok(q.why.includes(q.options[0])); assert.ok(!q.ask.includes(q.options[0]), q.ask); for (const o of q.options.slice(1)) assert.ok(!q.why.includes(o), `${o} in ${q.why}`); }
  assert.match((await school({ article: async () => null }).say('teach me about flibbertology')).text, /only be guessing/);
  assert.match((await school({ article: async () => { throw new Error('I could not look that up. Check your internet connection.'); } }).say('teach me about volcanoes')).text, /Check your internet.*still teach maths/s);
  const cook = await say('teach me to cook dal');
  assert.match(cook.offerSearch, /cook dal/);
});

test('things that went wrong when Claude was the learner', async () => {
  for (const s of ['study plan banao', 'I want to learn python tomorrow at 5 pm remind me', 'teach my son maths']) assert.equal(readTeach(s), null, s);
  for (const s of ['bhai percentage samjha de', 'भाई मुझे परसेंटेज समझा दो']) assert.ok(lessonFor(readTeach(s).topic), s);
  const { say, box } = school();
  await say('quiz me on german');
  assert.match((await say(box.state.asked.kind === 'text' && box.state.asked.accept[0] === 'danke' ? 'hallo' : 'danke')).type, /lesson/);
  assert.match((await say('मुझे नहीं पता')).text, /The answer is/);
  assert.match((await say('leave it')).text, /we stop here/);
});
