// Invents a game: one way of moving, two twists and who is in it, taken from the person's words or from a seed.
// It puts rules together that XO knows. It does not write new code, and XO says so.
import { EMOJI } from './emoji.js';
import { dice, readScene, seedFrom } from './scene.js';
import { findThings, THINGS } from './things.js';

export const MOVES = {
  slide: { name: 'Rain', how: 'Slide your finger, or use the arrow keys, to run along the ground.', fits: /\b(?:catch\w*|falling|rain\w*|basket)\b/i },
  flap: { name: 'Flight', how: 'Tap, or press Space, to flap. Let go and you sink.', fits: /\b(?:fly\w*|flap\w*|flight|wings?|udta|udne)\b/i },
  lanes: { name: 'Rush', how: 'Tap left, middle or right, or use the arrow keys, to change lane.', fits: /\b(?:rac(?:e|ing)|run(?:ner|ning)?|road|traffic|lanes?|driv\w+|highway|subway)\b/i },
  orbit: { name: 'Orbit', how: 'You circle by yourself. Tap, or press Space, to turn around.', fits: /\b(?:orbit\w*|planets?|circle|spin\w*)\b/i },
  roam: { name: 'Hunt', how: 'Drag your finger, or use the arrow keys, to go anywhere.', fits: /\b(?:hunt\w*|chas\w*|explore|adventure|maze|swim\w*|escape)\b/i },
  flip: { name: 'Flip', how: 'Tap, or press Space, to jump between the floor and the ceiling.', fits: /\b(?:gravity|flip\w*|jump\w*|upside)\b/i },
  net: { name: 'Net', how: 'Hold to open your net wider. Let go to pull it in. It must have no trouble inside.', fits: /\b(?:net|fishing|bubble|trap)\b/i },
};
export const TWISTS = {
  mirror: { name: 'in a Mirror', rule: 'Now and then left becomes right. The edge flashes first.', on: ['slide', 'roam', 'lanes'], fits: /\b(?:mirror|reverse|confus\w+|ulta)\b/i },
  grow: { name: 'and Growing', rule: 'You grow with everything you take, and shrink back at each new level.', on: ['slide', 'roam', 'flap', 'orbit'], fits: /\b(?:grow\w*|giant|eat\w*|hungry|bada)\b/i },
  dark: { name: 'in the Dark', rule: 'It is dark. You only see what is near you.', on: ['slide', 'roam', 'flap', 'flip', 'orbit', 'lanes'], fits: /\b(?:dark|night|scary|horror|spooky|ghosts?|bhoot|raat|cave)\b/i },
  swap: { name: 'Turned Around', rule: 'Good and bad trade places every 11 seconds. Trust the ring: round is good, spiky is bad.', on: Object.keys(MOVES), fits: /\b(?:swap|switch|trick\w*|opposite)\b/i },
  wind: { name: 'in the Wind', rule: 'The wind keeps turning and pushes everything but you.', on: ['slide', 'flap', 'roam', 'net'], fits: /\b(?:wind\w*|storm\w*|kites?|toofan)\b/i },
  order: { name: 'in Order', rule: 'Take them in the order shown at the top. A wrong one breaks your streak.', on: ['slide', 'roam', 'flap', 'orbit', 'lanes'], fits: /\b(?:puzzle|brain|order|think\w*|smart|dimag)\b/i },
  echo: { name: 'and the Echo', rule: 'An echo of you repeats your path. Do not bump into it.', on: ['roam'], fits: /\b(?:echo|shadow|ghosts?|memory)\b/i },
  twin: { name: 'Times Two', rule: 'You have a twin who moves the other way. Keep both safe.', on: ['slide', 'roam', 'orbit'], fits: /\b(?:twins?|two|double|couple|brothers?|sisters?)\b/i },
  still: { name: 'in Slow Time', rule: 'Time almost stops while you stand still.', on: ['slide', 'roam'], fits: /\b(?:slow|time|calm|relax\w*|matrix)\b/i },
  hunger: { name: 'Before Dinner', rule: 'Your bar runs down all the time. Everything you take fills it.', on: Object.keys(MOVES), fits: /\b(?:hungry|food|fast|quick|bhookh?a?)\b/i },
  tail: { name: 'on Parade', rule: 'What you take follows you. A longer line is worth more, and trouble can cut it.', on: ['roam', 'orbit'], fits: /\b(?:train|tail|line|parade|collect\w*)\b/i },
  pull: { name: 'and the Magnet', rule: 'You are a magnet. Good and bad things both come to you.', on: ['slide', 'roam', 'flap'], fits: /\b(?:magnet\w*|pull)\b/i },
  hot: { name: 'on Hot Ground', rule: 'The ground is hot. Stand still too long and it burns.', on: ['slide', 'roam'], fits: /\b(?:lava|hot|fire|volcano|aag|floor is)\b/i },
  pulse: { name: 'with a Heartbeat', rule: 'You keep getting bigger and smaller. Slip through while you are small.', on: ['slide', 'roam', 'flap', 'orbit'], fits: /\b(?:heart\w*|beat|dance|music|love)\b/i },
};
// Pairs that are unfair or hard to follow together.
const CLASH = ['order still', 'echo still', 'grow pulse', 'swap order', 'still hot', 'twin echo', 'twin tail', 'twin mirror', 'twin grow', 'dark echo', 'dark order', 'dark mirror', 'order hunger', 'order echo', 'echo mirror', 'swap mirror', 'swap dark', 'twin order', 'twin swap', 'tail pull', 'twin dark', 'twin hot', 'echo hot', 'order mirror', 'swap tail'];
const clash = (a, b) => CLASH.includes(`${a} ${b}`) || CLASH.includes(`${b} ${a}`);
export const COMBINATIONS = Object.keys(MOVES).flatMap((move) => {
  const able = Object.keys(TWISTS).filter((t) => TWISTS[t].on.includes(move));
  return able.flatMap((a, i) => able.slice(i + 1).filter((b) => !clash(a, b)).map((b) => ({ move, twists: [a, b] })));
});

// Who meets whom when the person did not say: hero, what to take, what to avoid, sky colours.
const CASTS = [
  ['tiger', ['mango', 'banana'], ['snake', 'honeybee'], 'jungle'], ['astronaut', ['gem-stone', 'ringed-planet'], ['fire', 'flying-saucer'], 'space'], ['fish', ['spiral-shell', 'red-heart'], ['shark', 'jellyfish'], 'sea'],
  ['auto-rickshaw', ['wrapped-gift', 'balloon'], ['cow', 'fire'], 'city'], ['peacock', ['lotus', 'red-apple'], ['fox', 'bat'], 'jungle'], ['robot', ['light-bulb', 'gem-stone'], ['umbrella', 'fire'], 'city'],
  ['kite', ['balloon', 'butterfly'], ['eagle', 'scissors'], 'sky'], ['ghost', ['cookie', 'cupcake'], ['light-bulb', 'fire'], 'night'], ['elephant', ['banana', 'watermelon'], ['cactus', 'honeybee'], 'desert'],
  ['penguin', ['fish', 'ice-cream'], ['fire', 'shark'], 'ice'], ['monkey', ['coconut', 'banana'], ['crocodile', 'snake'], 'jungle'], ['dragon', ['pizza', 'taco'], ['snowman', 'umbrella'], 'night'],
];
export const SKIES = { jungle: ['#0f4d3a', '#0a2b27'], space: ['#231a52', '#0b0920'], sea: ['#0b6a8f', '#06263f'], city: ['#4a3f86', '#221d45'], sky: ['#2f7fc4', '#1c4d86'], night: ['#33235a', '#130f2b'], desert: ['#b2602f', '#5d2a24'], ice: ['#3d8fb5', '#1c4668'] };
const PLACE = [[/space|galaxy|star|planet|rocket|moon|antariksh/i, 'space'], [/sea|ocean|water|fish|river|samundar/i, 'sea'], [/jungle|forest|garden|farm|jangal/i, 'jungle'], [/city|street|road|market|car|traffic|sheher/i, 'city'], [/snow|ice|winter|barf/i, 'ice'], [/desert|sand|camel/i, 'desert'], [/night|dark|ghost|horror|raat|bhoot/i, 'night'], [/sky|cloud|bird|kite|plane|aasman/i, 'sky']];
const HEROES = /^(?:stand|head|air|swim|float)$/; // drawings that can move by themselves
const RIDES = /^(?:automobile|racing-car|bus|auto-rickshaw|motor-scooter|motorcycle|bicycle|locomotive|rocket|airplane|helicopter|sailboat|flying-saucer|kite|balloon)$/;
const nameOf = (art) => (art === 'flying-saucer' ? 'UFO' : THINGS[art].words[0]);
const manyOf = (n) => (/(?:s|fish|fire|bread|ice cream)$/.test(n) ? n : n === 'mango' ? 'mangoes' : /[^aeiou]y$/.test(n) ? `${n.slice(0, -1)}ies` : /(?:ch|sh|x)$/.test(n) ? `${n}es` : `${n}s`);
const title = (s) => s.replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase());

// Games people know. XO has no copy of them, and says that it made something else.
export const KNOWN = /\b(?:ludo|chess|shatranj|carrom|cricket|football|soccer|badminton|tetris|sudoku|candy crush|subway surfers?|temple run|flappy bird|angry birds|pubg|bgmi|free fire|gta|minecraft|roblox|pac-?man|mario|ping pong|pong|2048|minesweeper|solitaire|rummy|teen patti|poker|uno|bingo|snakes? and ladders?|saanp seedhi|hangman|wordle|crossword|word search|breakout|space invaders|among us|bubble shooter|8 ball|pool|hopscotch)\b|लूडो|शतरंज|कैरम|क्रिकेट|सांप सीढ़ी/i;

const wordsOf = (text) => String(text).toLowerCase().match(/[\p{L}\p{M}\p{N}'-]+/gu) ?? [];
const thingsIn = (text) => [...new Set(findThings(wordsOf(text)).found.map((f) => f.art))].filter((art) => EMOJI[art]);
const AVOID = /\b(?:avoid(?:s|ing)?|dodg(?:e|es|ing)|escap(?:e|es|ing)(?: from)?|run(?:s|ning)? (?:away )?from|away from|without (?:touching|hitting)|not (?:the|touch)|but not)\b/i;
const TAKE = /\b(?:catch(?:es|ing)?|collect(?:s|ing)?|eat(?:s|ing)?|grab(?:s|bing)?|pick(?:s|ing)?(?: up)?|get(?:s|ting)?|gather(?:s|ing)?)\b/i;
// In Hindi the thing comes before the verb: "bandar kela khata hai aur magarmach se bachta hai".
const TAKE_HI = /\b(?:khata|khati|khaye|kha[ey]|pakad\w*|ikattha|jama)\b|पकड़|खाता|खाती|खाए|इकट्ठा/i;
const AVOID_HI = /\bse (?:door|bach\w*)\b|से (?:बच|दूर)/i;

// The whole idea from words. The same words and seed always give the same game.
export function inventGame(words = '', seed = null) {
  // "[tiger=lion]" at the end is a later change of who is in it.
  const said = String(words).replace(/\s*\[[^\]]*\]/g, '');
  const swaps = Object.fromEntries([...String(words).matchAll(/\[([a-z0-9-]+)=([a-z0-9-]+)\]/g)].filter((m) => EMOJI[m[2]]).map((m) => [m[1], m[2]]));
  const start = seed ?? seedFrom(said || 'xo');
  const roll = dice(start);
  const any = (list) => list[Math.floor(roll() * list.length)];
  // Who is in it.
  const avoid = said.search(AVOID);
  const take = said.search(TAKE);
  const part = (from, to) => thingsIn(from < 0 ? '' : said.slice(from, to > from ? to : undefined));
  let bad = part(avoid, take);
  let good = part(take, avoid);
  if (take < 0 && TAKE_HI.test(said)) good = thingsIn(said.slice(0, said.search(TAKE_HI))).slice(-1);
  if (avoid < 0 && AVOID_HI.test(said)) bad = thingsIn(said.slice(0, said.search(AVOID_HI))).slice(-1);
  if (thingsIn(said).length === 1) { if (take < 0) good = []; }
  const others = thingsIn(said).filter((art) => !bad.includes(art) && !good.includes(art));
  let hero = others.find((art) => HEROES.test(THINGS[art].how) || RIDES.test(art));
  if (!hero && take < 0 && avoid < 0) hero = others[0];
  if (!good.length) good = others.filter((art) => art !== hero);
  const wished = good.length > 0 && (take >= 0 || TAKE_HI.test(said));
  const place = PLACE.find(([re]) => re.test(said))?.[1];
  const casts = CASTS.filter((c) => (!place || c[3] === place) && c[0] !== bad[0]);
  const near = casts.find((c) => hero && c[0] === hero) ?? any(casts.length ? casts : CASTS);
  const taken = (art) => art === hero || good.includes(art) || bad.includes(art);
  hero ??= taken(near[0]) ? any(CASTS.map((c) => c[0]).filter((a) => !taken(a))) : near[0];
  good = [...good.filter((a) => a !== hero), ...near[1].filter((a) => !taken(a))].slice(0, 2);
  bad = [...bad, ...near[2].filter((a) => !taken(a))].slice(0, 2);
  for (const spare of ['gem-stone', 'red-heart', 'red-apple']) if (good.length < 2 && !taken(spare)) good.push(spare);
  for (const spare of ['fire', 'cactus', 'bat']) if (bad.length < 2 && !taken(spare) && !good.includes(spare)) bad.push(spare);
  // How it is played. What the words ask for comes first; the seed picks among the rest.
  const mood = said.replace(AVOID, ' ').replace(/\bescape\b/i, 'escape');
  const moves = Object.keys(MOVES).filter((m) => MOVES[m].fits.test(mood));
  const wants = Object.keys(TWISTS).filter((t) => TWISTS[t].fits.test(said));
  const fits = (c) => (moves.length && moves.includes(c.move) ? 4 : 0) + c.twists.filter((t) => wants.includes(t)).length * 3;
  const best = Math.max(...COMBINATIONS.map(fits));
  const { move, twists } = any(COMBINATIONS.filter((c) => fits(c) === best));
  const swap = (art) => { let a = art; for (let i = 0; i < 9 && swaps[a]; i += 1) a = swaps[a]; return a; };
  hero = swap(hero); good = good.map(swap); bad = bad.map(swap);
  const about = wished ? nameOf(good[0]) : nameOf(hero);
  return { move, twists, cast: { hero, good, bad }, sky: place ?? near[3], seed: start, name: `${title(`${about} ${MOVES[move].name}`)} ${TWISTS[twists[0]].name}` };
}

// Who or what the person named for a part in the game that XO has no drawing of, so XO can say so.
const NOT_A_THING = new Set('points point score scores win wins level levels life lives everything anything something things thing stuff them him her you i player character hero enemies enemy obstacles obstacle game games falling moving fast quickly bigger smaller faster stronger hurt hit caught away twist story many more all other others'.split(' '));
export function undrawn(words) {
  const said = tidyEnd(String(words).toLowerCase());
  const parts = [];
  const verb = new RegExp(`${AVOID.source}|${TAKE.source}`, 'gi');
  const verbs = [...said.matchAll(verb)];
  // "a dog catches bones and avoids cats": the words after each verb, up to the next verb or a place.
  verbs.forEach((m, i) => parts.push(said.slice(m.index + m[0].length, verbs[i + 1]?.index).split(/\b(?:in|on|at|from|while|when|before|after|to|for|who|that|which|then|with|using|but)\b|[.,!?]/)[0]));
  const who = said.match(/\b(?:where|in which)\s+(?:(?:an?|the|my)\s+)?(.+)$/)?.[1];
  const about = said.match(/\bgame\s+(?:about|of|with)\s+(?:an?|the|my)\s+([\p{L}\s]+)$/u)?.[1];
  if (about && !verbs.length) parts.push(about.split(/\b(?:in|on|at|who|that|which|with)\b/)[0]);
  if (who && verbs.length) parts.push(who.slice(0, who.search(new RegExp(verb.source, 'i'))).split(/\b(?:in|on|at|has|have|must|can|who|that|tries|needs)\b/)[0]);
  // "kutta haddi khata hai": in Hindi the thing is the last word before the verb.
  for (const re of [TAKE_HI, AVOID_HI]) { const at = said.search(re); if (at > 0) parts.push(wordsOf(said.slice(0, at)).slice(-1).join('')); }
  // Only the last word names the thing: "golden coins" are coins.
  return [...new Set(parts.flatMap((x) => x.split(/\b(?:and|or)\b/)).filter((x) => x.trim()).flatMap((x) => { const last = wordsOf(x).at(-1); return readScene(x).missing.filter((w) => w === last); }))].filter((w) => !NOT_A_THING.has(w)).slice(0, 3);
}
const tidyEnd = (s) => s.replace(/\s+/g, ' ').trim();

// What the finished game needs to run: faces instead of names, and its rules in words.
export function gamePlan(idea, pace = 1) {
  const face = (art) => EMOJI[art];
  const { hero, good, bad } = idea.cast;
  const names = (list) => list.map((a) => manyOf(nameOf(a))).join(' and ');
  return { move: idea.move, twists: idea.twists, pace, hero: face(hero), good: good.map(face), bad: bad.map(face), sky: SKIES[idea.sky] ?? SKIES.night,
    rules: [MOVES[idea.move].how, `You are the ${nameOf(hero)}. Take ${names(good)}. Stay away from ${names(bad)}.`, ...idea.twists.map((t) => TWISTS[t].rule)] };
}
