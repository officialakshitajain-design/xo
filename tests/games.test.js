// The games XO invents: every set of rules is played by the test player, so none is impossible, and none plays itself.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMBINATIONS, gamePlan, inventGame, MOVES, TWISTS, undrawn } from '../app/core/game-ideas.js';
import { changeSpec, fillIn, madeNote, pageFor } from '../app/core/prototype.js';
import { play } from './game-player.js';

const cast = { hero: 'tiger', good: ['mango', 'banana'], bad: ['snake', 'honeybee'] };
test('every set of rules can be played, and needs playing', () => {
  assert.ok(COMBINATIONS.length > 150);
  for (const c of COMBINATIONS) {
    const plan = gamePlan({ ...c, cast, sky: 'night' });
    const name = `${c.move} ${c.twists.join(' ')}`;
    const runs = [1, 2, 3].map((seed) => play(plan, { seed, seconds: 40 }));
    const mean = (list, k) => list.reduce((a, r) => a + r[k], 0) / list.length;
    const alone = play(plan, { seed: 1, seconds: 40, idle: true });
    assert.ok(mean(runs, 'time') > 14, `${name}: over after ${mean(runs, 'time')} s`);
    assert.ok(mean(runs, 'score') > 6, `${name}: only ${mean(runs, 'score')} points`);
    assert.ok(alone.score < mean(runs, 'score'), `${name}: plays itself`);
  }
});

test('the person\'s words decide who is in it and how it feels', () => {
  const g = (w, seed = 5) => inventGame(w, seed);
  for (const seed of [1, 2, 3, 4, 5]) {
    const a = g('a unique game where a tiger catches mangoes and avoids bees', seed);
    assert.deepEqual([a.cast.hero, a.cast.good[0], a.cast.bad[0]], ['tiger', 'mango', 'honeybee']);
    const b = g('jisme bandar kela khata hai aur magarmach se bachta hai', seed);
    assert.deepEqual([b.cast.hero, b.cast.good[0], b.cast.bad[0]], ['monkey', 'banana', 'crocodile']);
    assert.equal(g('car racing game', seed).move, 'lanes');
    assert.ok(g('ghost game in the dark', seed).twists.some((t) => ['dark', 'echo'].includes(t)));
    const all = [a.cast.hero, ...a.cast.good, ...a.cast.bad]; assert.equal(new Set(all).size, 5, 'nobody plays two parts');
  }
  const kinds = new Set(Array.from({ length: 200 }, (_, i) => { const x = g('unique game', i * 7919); return `${x.move} ${x.twists}`; }));
  assert.ok(kinds.size > 90, `only ${kinds.size} different games in 200`);
  for (const id of COMBINATIONS) { assert.ok(MOVES[id.move]); for (const t of id.twists) assert.ok(TWISTS[t].on.includes(id.move)); }
});

test('XO says which things in a game it has no drawing of', () => {
  for (const [said, none] of [
    ['make a game where a dog catches bones', ['bones']], ['a game where a wizard collects potions and avoids bats', ['potions', 'wizard']],
    ['a game where a hungry tiger collects golden coins', ['coins']],
    ['a game about a ninja', ['ninja']], ['make a game where a girl eats cakes and gets bigger', []], ['game where robin hood collects gifts', ['hood']], ['game where santa collects gifts', []], ['a game with a tiger', []], ['a game where you run from zombies', ['zombies']],
    ['ek game banao jisme kutta haddi khata hai', ['haddi']], ['code a unique game where a tiger catches mangoes and avoids bees', []],
    ['game jisme bandar kela khata hai aur magarmach se bachta hai', []], ['make a game where a cat catches fish in the sea to win points', []], ['a car racing game', []], ['code a unique game', []],
  ]) assert.deepEqual(undrawn(said).sort(), none, said);
  const s = fillIn('make a game where a dog catches bones', { key: 'k', seed: 9 });
  assert.match(madeNote(s, 'make a game where a dog catches bones'), /no drawing of bones/);
});

test('games change by words, and XO says what it did not make', () => {
  const s = fillIn('code a unique game where a tiger catches mangoes', { key: 'k', seed: 9 });
  assert.equal(changeSpec(s, 'make it harder').pace, 4);
  assert.equal(changeSpec(s, 'make it easier').pace, 2);
  assert.notEqual(changeSpec(s, 'another one').seed, s.seed);
  const lion = changeSpec(s, 'change the tiger to a lion');
  assert.equal(inventGame(lion.about, lion.seed).cast.hero, 'lion');
  assert.equal(changeSpec(s, 'call it Mango Madness').title, 'Mango Madness');
  assert.equal(changeSpec(s, 'add multiplayer over the internet'), null);
  const ludo = fillIn('ludo game banao', { key: 'k', seed: 9 });
  assert.match(madeNote(ludo, 'ludo game banao'), /I can't make ludo/);
  assert.match(madeNote(s, 'code a unique game'), /from ones I know/);
  assert.ok(!pageFor({ ...s, title: '</script><b>x' }).includes('</script><b>x'));
});
