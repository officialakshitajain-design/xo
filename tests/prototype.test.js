// Spotting a request to build something, filling in ready-made pages, changing them by words, and reading a brain's answer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent, needsBrain } from '../app/core/agent.js';
import { readBrowse } from '../app/core/browse.js';
import { readDesign } from '../app/core/design-words.js';
import { changeSpec, cleanSpec, codeFrom, fileName, fillIn, isExample, kindFor, KINDS, pageFor, readBuild, titleOf } from '../app/core/prototype.js';
import { readSiteCheck } from '../app/core/site.js';
import { readStudio } from '../app/core/studio.js';
import * as everyday from './everyday.js';
import * as fresh from './everyday-fresh.js';

const now = new Date(2026, 11, 24, 15, 0);
const fill = (words) => fillIn(words, { key: 'k', now });

const BUILD = {
  'make me a quiz app about India': 'quiz', 'Build a website for my bakery': 'business', 'code a snake game': 'snake', 'create a birthday party page for Riya on 5 January at 6 pm': 'event', 'make a menu page for my cafe': 'menu',
  'build a packing list app': 'checklist', 'make a habit tracker': 'habits', 'pomodoro timer app bana do': 'timer', 'I want an app to split bills': 'split', 'build a spin the wheel with Pizza and Dosa': 'picker', 'make a link page for my instagram': 'links',
  'make an expense tracker': 'expenses', 'make flashcards with Hola - Hello': 'cards', 'make a memory game': 'pairs', 'Can you make a weather dashboard?': null, 'write code for a tic tac toe game': 'tictactoe', 'mere liye ek website banao': 'business', 'मुझे एक गेम बना दो': 'invented', 'code a unique game': 'invented', 'invent a new game for me': 'invented', 'ludo game banao': 'invented', 'make a calculator': 'calculator', 'BMI calculator app': 'bmi', 'create a prototype': 'checklist', 'make something cool': 'invented', 'make a drawing app': 'paint', 'ek naya game socho aur banao': 'invented', 'make a countdown for my birthday on 12 march': 'event', 'write a program to reverse a string': null,
};
const OTHER = ['make a poster for my sale', 'make a card for diwali', 'test my website', 'audit my website', 'check my website example.com', 'make my website rank', 'write a caption for my bakery reel', 'make a list of games to play', 'make money online', 'give me app ideas', 'make a plan for my app',
  'design a logo', 'create an event tomorrow at 5 pm dentist', 'set a timer for 10 minutes', 'open the calculator app', 'make sure the app is closed', 'write an email about the website', 'make a video about my game', 'which app is best for games', 'create a task to fix the website',
  'make an instagram post for my app', 'make a game plan for tomorrow', 'create reminder to update the website', 'make a presentation about apps', 'open example.com and buy the ticket', 'search google for quiz apps'];

test('knows when it is asked to build something, and which ready-made one fits', () => {
  for (const [text, kind] of Object.entries(BUILD)) { assert.ok(readBuild(text), text); assert.equal(kindFor(text), kind, text); }
  assert.deepEqual(readBuild('open my prototypes'), { words: '' });
  for (const text of ['', ...OTHER]) assert.equal(readBuild(text), null, text);
  const all = [...Object.values(everyday), ...Object.values(fresh)].flat(3).map((x) => (typeof x === 'string' ? x : x?.say ?? x?.[0] ?? x?.text)).filter((x) => typeof x === 'string');
  assert.ok(all.length > 100);
  assert.deepEqual(all.filter((t) => readBuild(t)), []);
});

test('no other part of XO claims a request to build, and only a brain is asked for when nothing fits', async () => {
  for (const [text, kind] of Object.entries(BUILD)) {
    for (const [name, read] of Object.entries({ readDesign, readSiteCheck, readStudio, readBrowse })) assert.ok(!read(text), `${name}: ${text}`);
    assert.equal(needsBrain(text), kind === null, text);
    const agent = createAgent({ gate: null, getBrain: async () => null });
    const reply = await agent.handle(text);
    assert.equal(reply.type, 'build', text);
    assert.equal(reply.words, readBuild(text).words, text);
  }
});

test('fills in what was said, and nothing else', () => {
  const shop = fill('Build a website for my bakery called Sweet Crumbs with birthday cakes - from ₹600, brownies - ₹80 and cookies at MG Road, Pune');
  assert.deepEqual([shop.title, shop.items, shop.place, shop.note], ['Sweet Crumbs', ['Birthday cakes - from ₹600', 'Brownies - ₹80', 'Cookies'], 'MG Road, Pune', '']);
  const party = fill('Create a birthday party page for Riya on 5 January at 6 pm at Blue Club, Jaipur, dark');
  assert.deepEqual([party.place, party.look, party.colour === 'blue'], ['Blue Club, Jaipur', 'dark', false]);
  assert.equal(new Date(party.date).getTime(), new Date(2027, 0, 5, 18).getTime());
  const timer = fill('make a 50 minute focus timer with 10 minute break');
  assert.deepEqual([timer.minutes, timer.rest], [50, 10]);
  assert.equal(fill('make a habit tracker with yoga, water and reading in green').colour, 'green');
  assert.ok(isExample(fill('make me a quiz app about India')), 'it must not make up questions');
  assert.equal(fill('make a weather dashboard'), null);
});

test('changes by words, all or nothing', () => {
  const menu = fill('make a menu page for my cafe: samosa - 20, chai - 15');
  const set = (words) => { const r = changeSpec(menu, words, now); return r && Object.fromEntries(Object.entries(r).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(menu[k]))); };
  assert.deepEqual(set('make it blue'), { colour: 'blue' });
  assert.deepEqual(set('make it dark'), { look: 'dark' });
  assert.deepEqual(set('call it Chai Point'), { title: 'Chai Point' });
  assert.deepEqual(set('add brownies - 80 and cookies - 40'), { items: ['Samosa - 20', 'Chai - 15', 'Brownies - 80', 'Cookies - 40'] });
  assert.deepEqual(set('remove samosa'), { items: ['Chai - 15'] });
  assert.deepEqual(set('change chai to 25'), { items: ['Samosa - 20', 'Chai - 25'] });
  assert.deepEqual(set('change chai to Masala chai'), { items: ['Samosa - 20', 'Masala chai - 15'] });
  assert.deepEqual(set('bigger text'), { size: 'large' });
  assert.deepEqual(set('make it red and add tea - 10'), { colour: 'red', items: ['Samosa - 20', 'Chai - 15', 'Tea - 10'] });
  for (const words of ['add a login button', 'add a photo of my shop', 'make the header blink', 'make it blue and add a login button', 'remove pizza', '']) assert.equal(changeSpec(menu, words, now), null, words);
});

test('facts from anywhere are made safe before they become a page', () => {
  const nasty = '</script><img src=x onerror=alert(1)>';
  for (const kind of Object.keys(KINDS)) {
    const html = pageFor({ kind, key: nasty, title: nasty, note: nasty, items: [nasty, `${nasty} - ${nasty} | ${nasty}`], colour: '__proto__', look: nasty, size: nasty, phone: nasty, place: nasty, hours: nasty, date: nasty, minutes: nasty, rest: -5 });
    assert.doesNotMatch(html, /<img/i, kind);
    assert.equal(html.match(/<\/script>/gi)?.length, html.match(/<script[\s>]/gi)?.length, kind);
  }
  assert.throws(() => cleanSpec({ kind: 'constructor' }), /ready-made/);
  assert.equal(cleanSpec({ kind: 'menu', items: Array.from({ length: 500 }, (_, i) => `x${i}`) }).items.length, 60);
});

test('takes the file out of a brain\'s answer, and refuses half a file', () => {
  const page = '<!DOCTYPE html><html><head><title>A &amp; B</title></head><body>x</body></html>';
  for (const reply of [page, `Here it is:\n\`\`\`html\n${page}\n\`\`\`\nEnjoy!`, `Sure. ${page} Done.`]) assert.equal(codeFrom(reply), `${page}\n`);
  assert.throws(() => codeFrom('I cannot do that.'), /did not answer with a page/);
  assert.throws(() => codeFrom(page.slice(0, -10)), /stopped before the end/);
  assert.equal(titleOf(page), 'A & B');
  assert.equal(fileName('Chai & Co / ../x'), 'chai-co-x.html');
  assert.equal(fileName('मेरी दुकान'), 'मेरी-दुकान.html');
  assert.equal(fileName('***'), 'prototype.html');
});
