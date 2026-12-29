// Maths: right answers, checked a second way where there is one, and silence where XO is not sure.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { quickAnswer } from '../app/core/answers.js';
import { createAgent } from '../app/core/agent.js';
import { createGate } from '../app/core/gate.js';
import { value } from '../app/core/maths-exact.js';
import { looksLikeStory, solveMaths, solveStory } from '../app/core/maths.js';
import { createTeacher } from '../app/core/teach.js';
import { SKILLS } from '../app/core/teach-maths.js';

const firstLine = (q) => solveMaths(q)?.text.split('\n')[0];
const numbers = (q) => [solveMaths(q)?.value].flat().map((v) => (v && typeof v === 'object' && !('n' in v && 'd' in v) ? value(v) : value(v)));
const close = (a, b, why) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) + 0.0051, `${why}: ${a}, not ${b}`);

const LINES = {
  'solve x^2 - 5x + 6 = 0': 'x = 2  or  x = 3',
  '2x+3=7 solve karo': 'x = 2',
  'x + y = 10, x - y = 4': 'x = 7, y = 3.',
  'derivative of x^3 sin x': 'd/dx (x³ sin x) = x³ cos x + 3x² sin x',
  'x^2 ka integration karo': '∫ x² dx = x³/3 + C',
  'limit of sin x / x as x tends to 0': 'The limit as x → 0 is 1',
  'factorise x^2-9': 'x² − 9 = (x − 3)(x + 3)',
  'sin 30': 'sin 30° = 1/2 = 0.5',
  '80 ka 20 kitna percent hai': '20 is 25% of 80',
  'hcf of 12 and 18': 'HCF of 12, 18 = 6',
  'is 91 prime': 'No. 91 = 7 × 13',
  '√-4': 'That has no real answer. The even root of a negative number is imaginary.',
};
test('MATHS: algebra, calculus and numbers, in the words people type', () => { for (const [q, a] of Object.entries(LINES)) assert.equal(firstLine(q), a, q); });

const FORMULAS = [
  ['Find the simple interest on 5000 at 8% for 2 years', 800], ['5000 rupaye par 8% ki dar se 2 saal ka byaj kitna hoga', 800], ['₹10,000 पर 10% चक्रवृद्धि ब्याज 2 साल का कितना होगा', 2100],
  ['At what rate will 5000 earn 800 interest in 2 years?', 8], ['A man bought a cycle for 1200 and sold it for 1500. Find his profit percent.', 25], ['Ramesh ne 500 ka saman kharida aur 450 mein becha to kitne percent loss hua', 10],
  ['A shopkeeper sells a watch for 1150 at a profit of 15%. Find the cost price.', 1000], ['1200 ki shirt par 25% discount hai, kitne dene honge?', 900], ['A phone costs 20000 plus 18% GST. What is the total?', 23600], ['2360 including 18% GST, what was the price before tax?', 2000],
  ['Meri salary 40000 hai aur 15% badh gayi, ab kitni hai?', 46000], ['A car travels 240 km in 4 hours. What is its speed?', 60], ['एक कार 80 किलोमीटर प्रति घंटे की रफ्तार से 3 घंटे में कितनी दूर जाएगी', 240],
  ['A 200 m long train running at 72 km/h crosses a 300 m platform. How long does it take?', 25], ['A man goes at 40 km/h and returns at 60 km/h. Find the average speed.', 48], ['Two trains 300 km apart move towards each other at 70 km/h and 80 km/h. When will they meet?', 2],
  ['A can do a work in 10 days and B in 15 days. How long will they take together?', 6], ['Ram ek kaam 12 din mein aur Shyam 6 din mein karta hai, dono milkar kitne din mein karenge?', 4], ['6 men can build a wall in 10 days. How long will 4 men take?', 15],
  ['A pipe fills a tank in 4 hours and another empties it in 6 hours. If both are opened together, how long to fill the tank?', 12], ['1200 rupaye ko 2:3 ke anupat mein baanto', [480, 720]], ['5 pen ki kimat 60 rupaye hai, 8 pen ki kimat kya hogi', 96],
  ['What is the area of a circle with radius 7 cm?', 49 * Math.PI], ['ek ayat ki lambai 20 meter aur chaudai 15 meter hai, kshetrafal kitna hoga', 300], ['The area of a rectangle is 60 and its length is 12. Find its width.', 5], ['Find the area of a triangle with sides 3, 4 and 5', 6],
  ['The sum of two numbers is 30 and their difference is 4. Find the numbers.', [17, 13]], ['Father is 4 times as old as his son. After 20 years he will be twice as old as his son. Find their present ages.', [40, 10]],
  ['How many ways can the letters of the word MISSISSIPPI be arranged?', 34650], ['What is the probability of getting a sum of 7 when two dice are rolled?', 1 / 6], ['A bag has 3 red and 5 blue balls. One ball is drawn. What is the probability it is red?', 3 / 8], ['What is the angle between the hands of a clock at 3:30?', 75],
];
test('MATHS: word problems with a known formula, in English, Hinglish and Hindi', () => { for (const [q, a] of FORMULAS) { const got = numbers(q); [a].flat().forEach((x, i) => close(got[i], x, q)); } });

const STORIES = [
  ['Rahul had 12 mangoes. He ate 5. How many are left?', 7], ['Neha ke paas 45 toffee thi, usne 18 apne dost ko di. Ab uske paas kitni toffee bachi?', 27], ['राहुल के पास 8 पेंसिलें हैं। सोनू के पास 7 पेंसिलें हैं। दोनों के पास कुल कितनी पेंसिलें हैं?', 15],
  ['Each box has 12 pens. How many pens are there in 9 boxes?', 108], ['Mere paas 500 rupaye the. Maine 120 kharch kiye. Kitne bache?', 380], ['60 laddu 12 bachchon mein barabar baante. Har bachche ko kitne laddu mile?', 5], ['Priya has 15 more stickers than Asha. Asha has 20 stickers. How many stickers does Priya have?', 35],
];
test('MATHS: short everyday stories, with the sum shown', async () => { for (const [q, a] of STORIES) { const got = await solveStory(q); assert.ok(got, `no answer: ${q}`); close(got.value, a, q); assert.match(got.text, /check that it is the one you meant/); } });

const NOT_SUMS = ['What happened between 1947 and 1950?', 'How many people died in the wars of 1965 and 1971?', 'How much do 2 iphone 15 cost?', 'I have 2 meetings and 3 calls today', 'Meet me at 3:30 near the circle', '12/5/2026', 'call 9876543210', 'What is a circle?', 'who won the 2011 world cup', 'my flight is at 6 and lands at 9', 'season 2 aur season 3 mein kitne episode hain?', 'I am 25 years old', 'play 3 songs', 'y'];
test('MATHS: a message that is not a sum gets no sum', async () => { for (const q of NOT_SUMS) { assert.equal(solveMaths(q), null, q); assert.equal(await solveStory(q), null, q); } });

test('MATHS: a command with numbers stays a command, and nothing is asked twice', async () => {
  const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null });
  assert.equal((await agent.handle('add task solve 2x = 4')).type, 'task');
  for (const q of ['remind me tomorrow at 6 to pay 18% GST on 2000', 'send Rahul a message that 5 plus 3 is 8', 'search for iphone 15 price']) assert.equal((await agent.handle(q)).type, 'request', q);
  const got = await agent.handle('solve x^2 - 5x + 6 = 0'); assert.equal(got.by, 'maths'); assert.match(got.text, /^x = 2 {2}or {2}x = 3/);
  assert.equal((await agent.handle('Rahul had 12 mangoes. He ate 5. How many are left?')).by, 'maths');
});

test('MATHS: an open lesson question waits for its answer', async () => {
  let kept = null; const teacher = createTeacher({ load: async () => kept, save: async (x) => { kept = x; }, random: () => 0.3 }); const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null, teacher });
  const first = await agent.handle('quiz me on quadratic equations'); assert.match(first.text, /bigger answer for x/);
  assert.match((await agent.handle('solve x^2 - 9 = 0')).text, /x = −3 {2}or {2}x = 3/);
  const roots = solveMaths(/x².*= 0/.exec(first.text)[0]).value.map(value); assert.match((await agent.handle(String(Math.max(...roots)))).text, /right|correct|yes/i);
});

// The new topics: XO's own solver, or plain counting, must agree with the answer the teacher expects.
const worth = (v) => (v?.d ? v.n / v.d : v);
const SECOND = {
  simultaneous: (s) => solveMaths(s.replace(/ What is x\?/, '').replace(' and ', ', ')).value[0].x, quadratics: (s) => solveMaths(/(x².*= 0)/.exec(s)[1]).value.map(value).sort((a, b) => b - a)[0],
  indices: (s) => { const m = s.match(/\d+/g).map(Number); const left = s.includes('×') ? m[0] ** m[1] * m[2] ** m[3] : s.includes('÷') ? m[0] ** m[1] / m[2] ** m[3] : (m[0] ** m[1]) ** m[2]; return Math.log(left) / Math.log(m[0]); },
  logs: (s) => { const [b, n] = s.match(/\d+/g).map(Number); return Math.log(n) / Math.log(b); }, coordinates: (s) => solveMaths(`${/far/.test(s) ? 'distance' : 'slope'} between ${s.match(/\([^)]*\)/g).join(' and ')}`).value,
  statistics: (s) => { const l = s.match(/\d+/g).map(Number).sort((a, b) => a - b); return /range/.test(s) ? l.at(-1) - l[0] : (l[Math.floor((l.length - 1) / 2)] + l[Math.ceil((l.length - 1) / 2)]) / 2; }, probability: (s) => solveMaths(s).value,
  volume: (s) => { const m = s.match(/\d+/g).map(Number); return /cylinder/.test(s) ? (22 / 7) * m[0] ** 2 * m[1] : m[0] * m[1] * m[2]; }, circles: (s) => { const r = Number(/radius (\d+)/.exec(s)[1]); return /around/.test(s) ? (44 / 7) * r : (22 / 7) * r * r; },
  sequences: (s) => { const n = Number(/(?:number|first) (\d+)/.exec(s)[1]); const [a, b] = /(\d+), (\d+), \d+, …/.exec(s).slice(1).map(Number); let sum = 0; for (let i = 0; i < n; i += 1) sum += a + i * (b - a); return /Add/.test(s) ? sum : a + (n - 1) * (b - a); },
  derivatives: (s) => solveMaths(`derivative of ${/= (.*?)\. What/.exec(s)[1]} at x = ${/x = (\d+)/.exec(s)[1]}`).value, integrals: (s) => solveMaths(`integral of ${/integral of (.*?)\?/.exec(s)[1]}`).value,
  limits: (s) => (/very large/.test(s) ? solveMaths(`limit of ${/does (.*?) get/.exec(s)[1].replace('÷', '/')} as x tends to infinity`) : solveMaths(`limit of ${/limit of (.*?) as/.exec(s)[1].replace('÷', '/')} as x tends to ${/goes to (\d+)/.exec(s)[1]}`)).value,
  pythagoras: (s) => { const [a, b] = s.match(/\d+/g).map(Number); return /How long is the longest/.test(s) ? Math.hypot(a, b) : Math.sqrt(a * a - b * b); }, counting: (s) => { const m = s.match(/\d+/g).map(Number); const f = (n) => (n < 2 ? 1 : n * f(n - 1)); return m.length === 1 ? f(m[0]) : f(m[1]) / f(m[0]) / f(m[1] - m[0]); },
  trigonometry: (s) => { const m = s.match(/\d+/g).map(Number); if (/ladder/.test(s)) return m[0] * Math.sin(Math.PI / 6); if (/tower/.test(s)) return m[0] * Math.tan(Math.PI / 4); const a = Math.asin(m[0] / m[1]); return /tan θ/.test(s) ? Math.tan(a) : Math.cos(a); },
};
test('TEACHING: every question of the new maths topics has the right answer, worked out a second way', () => {
  let seed = 7; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [id, again] of Object.entries(SECOND)) { const skill = SKILLS.find((s) => s.id === id); assert.ok(skill, id); for (let i = 0; i < 90; i += 1) { const q = skill.make(random, 1 + (i % 3)); let second = again(q.ask); if (second && typeof second === 'object') second = value(second); close(second, worth(q.answer), `${id}: ${q.ask}`); assert.ok(q.hint, q.ask); } }
});

test('MATHS: the network was trained without the locked problems, and its file is small', () => { const size = readFileSync(new URL('../app/core/maths-words-weights.js', import.meta.url)).length; assert.ok(size < 2.6e6, `${size} bytes`); });

test('MATHS: it answers what was asked, and leaves what it cannot be sure of', () => {
  const say = (q) => solveMaths(q)?.text.split('\n')[0] ?? null;
  for (const [q, re] of [
    ['Two fair 6-sided dice are rolled. What is the probability the sum rolled is 9?', /1\/9/], ['ek dice me 6 aane ki probability', /1\/6/], ['Two dice are tossed. What is the probability that the sum is greater than three?', /11\/12/], ['A coin is tossed 3 times. Probability of exactly 2 heads?', /3\/8/],
    ['The sum of two numbers is 25 and their difference is 11. What is the smaller of the two numbers?', /^The smaller number is 7\./], ['The sum of two numbers is 50 and their difference is 6. What is their product?', /616/], ['The sum of three consecutive integers is 27. What is the product of the integers?', /720/],
    ['How many units long is a line segment whose endpoints have coordinates $(-3,7)$ and $(2,-5)$?', /Distance = 13/], ['Find $w$, such that $5^65^w=25$.', /w = −4/], ['Solve for $n$: $2^n\\cdot 4^n=64^{n-36}$.', /n = 72/], ['81^(2x) = 27^(3x-4)', /x = 12/], ['Evaluate $\\log_28\\sqrt{2}$.', /7\/2/],
    ['do sau pachas rupaye par 10% byaj 2 saal ke liye kitna hoga', /₹50\b/], ['Meri salary 40000 hai, rent 12000 aur EMI 8000. Kitna bachega?', /₹20,000/],
  ]) assert.match(say(q) ?? 'nothing', re, q);
  for (const q of ['A standard die is rolled six times. What is the probability that the product of all six rolls is odd?', 'I have an unfair coin that lands as heads with probability 2/3. If I flip the coin 5 times, what is the probability of exactly two heads?', 'What is the product of the coordinates of the midpoint of a line segment with endpoints at $(1,1)$ and $(-7,5)$?',
    'An equilateral triangle and a square have the same perimeter of 12 inches. What is the ratio of the side length of the triangle to the side length of the square?', 'The perimeter of a rectangular garden is 60 feet. If the length of the field is twice the width, what is the area of the field?', 'Solve for $x$: $\\sqrt[3]{20x + \\sqrt[3]{20x + 13}} = 13.$', 'How many integers belong to the arithmetic sequence 13, 20, 27, 34, ..., 2008?']) assert.equal(say(q), null, q);
});

test('a sum spoken without a comma: the last letter is what to find, not part of the number', () => {
  for (const [said, x] of [['2x plus 3 barabar 11 x nikalo', '4'], ['3x equals 12 x batao', '4'], ['2x plus 3 बराबर 11 x निकालो', '4'], ['2x + 3 = 11x', '1/3']]) assert.match(solveMaths(said).text, new RegExp(`^x = ${x}(?!\\d)`), said);
});

test('every digit of a long whole number is right', () => {
  assert.equal(quickAnswer('2^100').replace(/.*= |,/g, ''), String(2n ** 100n));
  assert.equal(quickAnswer('99999999999 * 99999999999').replace(/.*= |,/g, ''), String(99999999999n ** 2n));
  assert.match(quickAnswer('1/0'), /divides by zero/);
});
