// Pictures, videos, handwritten notes and logos: what XO understands and plans, before anything is drawn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readArticle } from '../app/core/article.js';
import { createAgent } from '../app/core/agent.js';
import { readCreate } from '../app/core/create-words.js';
import { createGate } from '../app/core/gate.js';
import { layNotes, notesText, PAPER, readOwnNotes } from '../app/core/hand.js';
import { planLogos, readLogo } from '../app/core/logo.js';
import { arrange, changeWords, readScene } from '../app/core/scene.js';
import { planStory } from '../app/core/story.js';
import { THINGS } from '../app/core/things.js';
import { writeTune } from '../app/core/tune.js';
import { ART } from '../app/vendor/art.js';

const ASKS = {
  'create an image of a sunset over mountains': 'picture', 'draw a cat': 'picture', 'ek sher ki photo bana do': 'picture', 'एक सुंदर पहाड़ की तस्वीर बना दो': 'picture', 'make an illustration': 'picture', 'image banao': 'picture', 'create a wallpaper with stars': 'picture',
  'create a video': 'video', 'make a video about diwali': 'video', 'video banao diwali wishes ka': 'video', 'दिवाली की वीडियो बना दो': 'video', 'turn my photos into a video': 'video', 'make a birthday video for Riya': 'video',
  'create handwritten notes on photosynthesis': 'notes', 'mughal empire ke handwritten notes bana do': 'notes', 'गुरुत्वाकर्षण पर हाथ से लिखे नोट्स बना दो': 'notes', 'make handwritten notes of any subject': 'notes',
  'make a logo for Aks Studio': 'logo', 'design a logo': 'logo', 'mere salon ka logo bana do': 'logo',
};
const NOT = ['make a story with pictures', 'make a poster for diwali sale 20% off', 'make a drawing app', 'make a photo gallery website', 'edit my video', 'make my photo brighter', 'write a script for my video', 'remove logo from my video', 'draw money from the bank tomorrow', 'search google for cat pictures', 'show my photos', 'check my reel', 'remind me to make a video at 5 pm', 'take a photo', 'send a picture to Riya', 'how to draw a cat', 'draw a conclusion from this'];

test('knows a wish for a picture, a video, notes or a logo, and leaves the rest alone', async () => {
  for (const [text, make] of Object.entries(ASKS)) assert.equal(readCreate(text)?.make, make, text);
  for (const text of NOT) assert.equal(readCreate(text), null, text);
  const agent = createAgent({ gate: null, getBrain: async () => null });
  for (const text of Object.keys(ASKS)) assert.equal((await agent.handle(text)).type, 'create', text);
  assert.equal(readCreate('make handwritten notes of any subject').about, '');
  assert.equal(readCreate('mughal empire ke handwritten notes bana do').about, 'mughal empire');
  assert.equal(readCreate('create handwritten notes on gravity in hindi').hi, true);
});

test('every drawing named in the words exists', () => { for (const art of Object.keys(THINGS)) assert.ok(ART[art], art); });

test('a picture holds what was asked, says what is missing, and changes by words', () => {
  const s = readScene('two camels in the desert at sunset');
  assert.deepEqual([s.time, s.missing.length], ['sunset', 0]);
  assert.equal(arrange(s, 0.8).filter((x) => x.art === 'two-hump-camel').length, 2);
  assert.ok(readScene('a zorblax riding a cat').missing.includes('zorblax'));
  assert.ok(readScene('').surprise);
  assert.equal(readScene(changeWords('a tiger in the forest', 'make it night')).time, 'night');
  assert.ok(readScene(changeWords('a tiger in the forest', 'add two birds')).things.some((t) => t.art === 'bird'));
  assert.equal(changeWords('a tiger in the forest', 'sing a song'), null);
});

test('a video has the name, the greeting, a sensible length and music', () => {
  const v = planStory({ about: 'diwali', words: 'make a video about diwali for Riya' });
  assert.match(v.words[0], /Diwali, Riya/);
  assert.ok(v.total > 8 && v.total < 20);
  assert.ok(planStory({ about: 'my cafe with 20% off coffee' }).total >= 6);
  assert.match(planStory({ about: 'दिवाली', words: 'दिवाली की वीडियो बना दो' }).words[0], /दिवाली/);
  assert.equal(planStory({ about: '', photos: 5 }).shots.length, 5);
  assert.ok(writeTune({ mood: v.mood, seconds: v.total, seed: v.seed }));
});

const ARTICLE = `Gravity is the force by which a planet or other body draws objects toward its center, ${'and it keeps all of the planets in orbit around the sun, '.repeat(4)}as people have long known. It is weak. However, this one leans on another sentence that is far away from it.\n\n== History ==\nIsaac Newton published his law of gravitation in 1687 (see below). Dr. Smith agreed with it many years later on.\n\n== See also ==\nThings that must never be in the notes at all.`;
test('notes keep whole sentences of the source, starting with what the thing is', () => {
  const n = readArticle(ARTICLE, { title: 'Gravity' });
  assert.match(n.points[0], /^Gravity is the force/);
  assert.deepEqual(n.sections, [{ title: 'History', points: ['Isaac Newton published his law of gravitation in 1687.', 'Dr. Smith agreed with it many years later on.'] }]);
});

test('notes stay on the lines, in English and Hindi, and can be the person\'s own', () => {
  const measure = (t, size) => t.length * size * 0.42;
  const own = readOwnNotes('गुरुत्वाकर्षण\n- यह एक बल है\n1. इतिहास\n- न्यूटन ने 1687 में नियम दिया');
  assert.deepEqual([own.title, own.points.length, own.sections[0].title], ['गुरुत्वाकर्षण', 1, 'इतिहास']);
  assert.deepEqual(readOwnNotes(notesText(own)), own);
  for (const notes of [own, { title: 'Long one', points: Array(60).fill('A sentence that is long enough to need more than one line on the paper of this page.'), sections: [], example: '2 + 2 = 4' }]) {
    const pages = layNotes(notes, measure);
    for (const p of pages) for (const w of p.items.filter((i) => i.type === 'word')) assert.ok(w.x >= PAPER.left - 1 && w.x + measure(w.text, w.size) <= PAPER.right + 2 && w.y <= PAPER.bottom, w.text);
    assert.ok(pages.length <= 9);
  }
});

test('a logo has the real name, or asks for it', () => {
  assert.deepEqual(readLogo('for my cafe called Chai Point'), { name: 'Chai Point', art: 'hot-beverage', asked: false });
  assert.equal(readLogo('for my bakery').asked, true);
  assert.equal(planLogos({ name: 'Aks Studio', art: '' })[0].letters, 'AS');
  assert.equal(planLogos({ name: 'मेरी दुकान', art: '' }).length, 6);
});

test('CREATE: a sitting cat brings no person, a tea shop gets its cup, and Hindi "banakar do" works', () => {
  assert.deepEqual(readScene('a cat sitting under a tree at night').things.map((t) => t.art), ['cat', 'deciduous-tree']);
  assert.equal(readScene('a girl sitting under a tree').things[0].art, 'woman-in-lotus-position');
  assert.equal(readLogo('hot beverage').art, 'hot-beverage');
  assert.equal(readScene(readCreate('मुझे एक घोड़े की तस्वीर बनाकर दो').about).things[0].art, 'horse');
});

test('CREATE: the next message can change the picture, and other commands stay commands', async () => {
  const make = () => createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => null });
  const agent = make();
  await agent.handle('draw a cat under a tree');
  const night = await agent.handle('make it night');
  assert.deepEqual([night.type, night.wish.about], ['create', 'cat under a tree at night']);
  assert.match((await agent.handle('add two birds')).wish.about, /night and two birds$/);
  assert.equal((await agent.handle('add milk to my list')).type, 'task');
  assert.notEqual((await agent.handle('make it night')).type, 'create', 'only right after the picture');
  const other = make();
  await other.handle('draw a cat');
  assert.equal((await other.handle('add task buy milk')).type, 'task');
});

test('a word that is not a thing, such as a trip, is not listed as missing', () => {
  assert.deepEqual(planStory({ about: 'our trip to the mountains', seed: 3 }).missing, []);
  assert.deepEqual(planStory({ about: 'a zebra-print spaceship trip', seed: 3 }).missing.includes('trip'), false);
});
