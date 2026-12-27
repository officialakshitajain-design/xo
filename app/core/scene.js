// Turns a description into a plan for a picture: a place, a time of day, the weather, and what is in it.
// The plan is plain data. adapters/scene.js draws it, still or moving. Nothing here draws or goes online.
import { findThings, THINGS } from './things.js';

const PLACES = {
  mountains: /\b(?:mountains?|hills?|himalayas?|pahad\w*|parvat|valley|manali|shimla|kashmir|ladakh)\b|पहाड़|पर्वत/iu,
  beach: /\b(?:beach|shore|seaside|goa|samundar kinare|island)\b|समुद्र किनारे/iu,
  sea: /\b(?:sea|ocean|samundar|samudra|waves?|harbou?r)\b|समुद्र|समंदर|सागर/iu,
  lake: /\b(?:lake|river|pond|nadi|jheel|talab|waterfall)\b|नदी|झील|तालाब/iu,
  underwater: /\b(?:underwater|under (?:the )?(?:sea|water|ocean)|coral reef|aquarium|pani ke andar)\b|पानी के अंदर/iu,
  forest: /\b(?:forest|jungle|woods?|jangal)\b|जंगल|वन में/iu,
  desert: /\b(?:desert|registan|sand dunes?|rajasthan|thar)\b|रेगिस्तान/iu,
  snow: /\b(?:snowy?|barf|winter|arctic|ice land)\b|बर्फ/iu,
  city: /\b(?:city|town|street|road|skyline|shehar|sheher|mumbai|delhi|new york|building|buildings|market)\b|शहर|सड़क/iu,
  space: /\b(?:space|galaxy|planets|antariksh|universe|outer space)\b|अंतरिक्ष/iu,
  village: /\b(?:village|gaon|gaanv|farm|khet|fields?)\b|गांव|गाँव|खेत/iu,
  meadow: /\b(?:garden|park|meadow|bagicha|bageecha|grass|nature|landscape|scenery)\b|बगीचा|बाग|प्रकृति/iu,
};
const ORDER = ['underwater', 'space', 'beach', 'desert', 'snow', 'city', 'forest', 'village', 'mountains', 'lake', 'sea', 'meadow'];
const TIMES = {
  sunset: /\b(?:sunset|dusk|evening|golden hour|shaam|sham|suryast)\b|सूर्यास्त|शाम/iu,
  dawn: /\b(?:sunrise|dawn|morning|subah|suryoday)\b|सूर्योदय|सुबह/iu,
  night: /\b(?:night|moon|moonlit|moonlight|midnight|stars?|starry|raat|chaand|chand|dark|taare|tare)\b|रात|चांद|चाँद|तारे|तारों/iu,
  day: /\b(?:day|sunny|daytime|noon|din)\b|दिन|धूप/iu,
};
const WEATHER = { rain: /\b(?:rain\w*|barish|baarish|monsoon|storm\w*)\b|बारिश|बरसात/iu, snow: /\b(?:snowfall|snowing|snowy|barf)\b|बर्फ/iu, mist: /\b(?:fog\w*|mist\w*|kohra)\b|कोहरा/iu };
const COLOURS = { red: 5, orange: 28, yellow: 48, golden: 45, gold: 45, green: 135, blue: 215, purple: 275, violet: 275, pink: 335, laal: 5, lal: 5, neela: 215, neeli: 215, hara: 135, hari: 135, peela: 48, peeli: 48, gulabi: 335, लाल: 5, नीला: 215, नीली: 215, हरा: 135, हरी: 135, पीला: 48, पीली: 48, गुलाबी: 335, white: 'white', safed: 'white', सफेद: 'white', black: 'black', kala: 'black', kali: 'black', काला: 'black', काली: 'black', grey: 'grey', gray: 'grey' };
const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, दो: 2, तीन: 3, चार: 4, पांच: 5, many: 6, lots: 6, bahut: 5, some: 3, few: 3, kuch: 3, group: 5, flock: 7, herd: 5, several: 4 };
// Words that carry no picture of their own, so XO does not say it failed to draw them.
const QUIET = new Set(`a an the of in on at by with and or to for from near under over above below beside behind between into through around across next its his her their my our is are was be being that which who this these there it some very really nice beautiful pretty cute lovely sweet happy big small little tiny huge giant large tall old new young simple cool amazing good best colourful colorful bright dark peaceful calm magical dreamy funny style flat cartoon vector minimal modern realistic detailed high quality hd 4k art artwork scene view background full front side walking standing running sitting flying swimming playing eating drinking sleeping looking smiling riding driving floating rising setting shining going coming having holding during while where when time sky sun clouds cloud moon light water sand grass trees one two three four five six seven many lots few group flock herd several please me i want need show ke ka ki ko mein me par pe aur ek do teen char chaar paanch bahut sundar sunder pyara pyari pyaari accha achha acchi chhota chota chhoti choti bada badi se wala wali wale hai ho hua hui raha rahi rahe saath sath neeche niche upar paas andar bahar suraj sooraj chalta chalti udta udti udte baitha baithi khada khadi andar tairti के का की को में पर और एक दो तीन चार पांच बहुत सुंदर प्यारा प्यारी अच्छा अच्छी छोटा छोटी बड़ा बड़ी से वाला वाली है हो हुआ हुई रहा रही रहे साथ नीचे ऊपर पास सूरज आसमान बादल पानी उड़ता उड़ती उड़ते बैठा बैठी photo image picture bhai yaar mast ek dum ekdum si sa zabardast my dream mera meri mere humara eating for mom papa dad maa दोस्तों trip trips holiday holidays vacation vacations travel travelling journey memories memory weekend visit yatra ghumne यात्रा`.split(/\s+/));

export const seedFrom = (text) => [...String(text)].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) >>> 0, 7);
export function dice(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const first = (table, text, order = Object.keys(table)) => order.find((k) => table[k].test(text)) ?? '';

// Used when the person names nothing, so XO makes something instead of asking.
export const SURPRISES = ['a sailboat on the sea at sunset', 'a deer in the forest at dawn', 'a hut in the mountains at night with the moon', 'two camels in the desert at sunset', 'a peacock in the garden', 'hot air and a house in the snow at night', 'dolphins and fish under the sea', 'a rocket in space with a planet'];

export function readScene(description, { seed = null } = {}) {
  const said = String(description ?? '').trim();
  const text = said || SURPRISES[(seed ?? 0) % SURPRISES.length];
  const words = text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}'\s-]+/gu, ' ').split(/\s+/).filter(Boolean);
  const { found, left } = findThings(words);
  let place = first(PLACES, text, ORDER);
  const time = first(TIMES, text) || 'day';
  const weather = first(WEATHER, text);

  const things = [];
  for (const f of found) {
    const before = words.slice(Math.max(0, f.at - 3), f.at);
    const count = f.many ? Math.max(3, ...before.map((w) => NUMBERS[w] ?? Number(w) ?? 0).filter(Number.isFinite)) : 1;
    const named = before.map((w) => NUMBERS[w] ?? (/^\d+$/.test(w) ? Number(w) : 0)).find(Boolean);
    const colour = words.slice(Math.max(0, f.at - 2), f.at).map((w) => COLOURS[w]).findLast((c) => c !== undefined);
    if (things.some((t) => t.art === f.art)) continue;
    things.push({ art: f.art, count: Math.min(9, named || count), ...(colour !== undefined && { colour }) });
  }
  // "A girl reading under a tree": someone who reads sits down with an open book.
  const person = things.find((t) => /^(?:wo)?man-standing$/.test(t.art));
  const does = (w) => words.includes(w);
  if (person) {
    const who = person.art.startsWith('wo') ? 'woman' : 'man';
    if (things.some((t) => t.art === 'open-book')) { person.art = `${who}-in-lotus-position`; person.holds = 'open-book'; } else if (does('walking')) person.art = `${who}-walking`; else if (does('running')) person.art = `${who}-running`; else if (does('dancing')) person.art = `${who}-dancing`; else if (does('sitting') || does('baithi') || does('baitha')) person.art = `${who}-in-lotus-position`;
  }
  const kept = things.filter((t, i, all) => !(t.art === 'open-book' && person?.holds) && all.findIndex((x) => x.art === t.art) === i);

  const how = (t) => THINGS[t.art].how;
  if (!place) {
    if (kept.some((t) => ['ringed-planet', 'astronaut', 'flying-saucer'].includes(t.art) || (t.art === 'rocket' && time === 'night'))) place = 'space';
    else if (kept.some((t) => how(t) === 'swim')) place = 'underwater';
    else if (kept.some((t) => how(t) === 'float')) place = kept.some((t) => ['swan', 'duck', 'lotus', 'person-rowing-boat'].includes(t.art)) ? 'lake' : 'sea';
    else if (kept.length && kept.every((t) => how(t) === 'object')) place = 'studio';
    else if (kept.some((t) => ['two-hump-camel', 'cactus'].includes(t.art))) place = 'desert';
    else if (kept.some((t) => ['penguin', 'snowman'].includes(t.art))) place = 'snow';
    else if (kept.some((t) => ['bus', 'automobile', 'auto-rickshaw', 'motorcycle', 'motor-scooter', 'racing-car'].includes(t.art))) place = 'city';
    else if (kept.some((t) => ['tiger', 'lion', 'monkey', 'gorilla', 'bear', 'wolf', 'fox', 'owl', 'panda'].includes(t.art))) place = 'forest';
    else if (kept.some((t) => t.art === 'palm-tree' || t.art === 'crab')) place = 'beach';
    else if (weather === 'snow') place = 'snow';
    else place = time === 'day' || kept.length ? 'meadow' : 'mountains';
  }
  if (['sea', 'lake'].includes(place) && kept.some((t) => how(t) === 'swim' && !['dolphin', 'whale'].includes(t.art)) && !kept.some((t) => how(t) === 'float')) place = 'underwater';
  const behind = ['mountains', 'city'].find((p) => p !== place && PLACES[p].test(text)) ?? '';

  const river = place !== 'lake' && ['village', 'forest', 'meadow', 'mountains'].includes(place) && PLACES.lake.test(text);

  const known = (w) => QUIET.has(w) || NUMBERS[w] || COLOURS[w] !== undefined || /^\d+$/.test(w) || [PLACES, TIMES, WEATHER].some((t) => Object.values(t).some((re) => re.test(w)));
  const phrases = [PLACES, TIMES].flatMap((t) => Object.values(t)).flatMap((re) => text.toLowerCase().match(new RegExp(re.source, 'giu')) ?? []).flatMap((m) => m.split(/\s+/));
  const missing = said ? [...new Set(left.map((l) => l.word).filter((w) => !known(w) && !phrases.includes(w) && w.length > 1))] : [];
  return { place, behind, river, time: place === 'space' ? 'night' : time, weather, things: kept.slice(0, 7), missing, words: said, seed: seed ?? seedFrom(text), surprise: !said };
}
// True when nothing in the words could be drawn, so what comes out is only a landscape XO chose.
export const drewNothing = (scene) => !scene.surprise && !scene.things.length && scene.missing.length > 0;

// "make it night", "add two birds", "remove the tree", "put it on the beach": gives the new description, or null.
export function changeWords(description, said) {
  const text = String(said).trim().replace(/[.!?।]+$/u, '').replace(/^(?:please|now|and|also)\s+/i, '');
  const now = String(description).trim();
  const without = (words) => now.replace(new RegExp(`(?:\\s*(?:,|\\band\\b|\\bwith\\b))?\\s*(?:\\b(?:an?|the|some|one|two|three|four|five|six|many)\\s+)?(?<![\\p{L}\\p{M}])${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:e?s)?(?![\\p{L}\\p{M}])`, 'giu'), '').replace(/\s+/g, ' ').trim();
  const drop = text.match(/^(?:remove|delete|take (?:out|away)|no|without)\s+(?:the\s+|any\s+)?(.+)$/i)?.[1] ?? text.match(/^(.+?)\s+(?:hatao|hata do|हटाओ|हटा दो)$/iu)?.[1];
  if (drop) { const next = without(drop.replace(/(?<=\p{L}{3})s$/u, '')); return next === now ? null : next; }
  const more = text.match(/^(?:add|put|include|draw)\s+(.+?)(?:\s+(?:too|also|as well|in it|there|to it))?$/i)?.[1] ?? text.match(/^(.+?)\s+(?:add karo|add kar do|bhi bana do|bhi banao|jodo|jod do|जोड़ो|जोड़ दो|भी बनाओ)$/iu)?.[1];
  if (more && !/^(?:it|this)\b/i.test(more)) { const { things, missing } = readScene(more); return things.length || !missing.length ? `${now} and ${more}` : null; }
  const to = text.replace(/^(?:make|turn|change|put|set|move|show)\s+(?:it|this|the (?:picture|image|scene|time|place|weather))?\s*(?:to|into|in|on|at|a|the|look like)?\s*(?:the\s+)?|\s+(?:kar do|karo|bana do|banao|कर दो|करो|बना दो)$/giu, '').trim();
  const time = first(TIMES, to);
  const weather = first(WEATHER, to);
  const place = first(PLACES, to, ORDER);
  if (!time && !weather && !place) return null;
  let next = now;
  const clear = (table) => { for (const re of Object.values(table)) next = next.replace(new RegExp(`(?:\\b(?:at|in|on|by|under|over|during|with)\\s+)?(?:\\b(?:the|a)\\s+)?(?:${re.source})`, 'giu'), ' '); };
  if (time) clear(TIMES);
  if (weather || (time === 'day' && !weather)) clear(WEATHER);
  if (place && place !== 'snow') clear(PLACES);
  return `${next.replace(/\s+/g, ' ').replace(/\s+(?:in|at|on|and|with)$/i, '').trim()} ${{ day: 'in the day', night: 'at night', dawn: 'at sunrise', sunset: 'at sunset' }[time] ?? ''} ${{ rain: 'in the rain', snow: 'with snowfall', mist: 'in the mist' }[weather] ?? ''} ${place && !(weather === 'snow' && place === 'snow') ? `in the ${{ mountains: 'mountains', underwater: 'sea, underwater', snow: 'snowy land' }[place] ?? place}` : ''}`.replace(/\s+/g, ' ').trim();
}

const POINT = { stand: 0.86, head: 0.9, build: 0.72, tree: 0.76, flower: 0.93, object: 0.86 };
// Where each thing stands, from 0 to 1 across and down. `y` is where its feet are. Far things are smaller and higher.
export function arrange(scene, ratio) {
  const roll = dice(scene.seed);
  const tall = Math.min(1, 1 / ratio); // on a tall page there is less room sideways
  const small = ratio < 1 ? ratio ** 0.35 : 1;
  const out = [];
  const add = (t, x, y, size, more = {}) => out.push({ art: t.art, colour: t.colour, holds: t.holds, how: THINGS[t.art].how, x, y, size: size * (ratio > 1 ? 1.1 : 1), phase: roll() * 6.28, flip: false, ...more });
  const spots = (n, lo, hi) => Array.from({ length: n }, (_, i) => lo + ((i + 0.5) / n) * (hi - lo) + (roll() - 0.5) * 0.35 * ((hi - lo) / n));

  if (scene.place === 'studio') {
    const all = scene.things.flatMap((t) => Array.from({ length: Math.min(3, t.count) }, () => t)).slice(0, 5);
    const n = all.length;
    all.forEach((t, i) => { const mid = (i - (n - 1) / 2); add(t, 0.5 + mid * Math.min(0.3, 0.85 / n), 0.68 + (Math.abs(mid) % 2) * 0.05, THINGS[t.art].size * (n === 1 ? 1.75 : n === 2 ? 1.25 : 2.4 / n) * small, { how: 'object' }); });
    return out;
  }
  const stands = scene.things.filter((t) => ['stand', 'head', 'object'].includes(THINGS[t.art].how));
  const wide = scene.things.filter((t) => ['build', 'tree'].includes(THINGS[t.art].how));
  const water = ['sea', 'lake'].includes(scene.place);
  const ground = scene.place === 'lake' ? 0.95 : scene.place === 'sea' ? 0.98 : 0;
  // Buildings and trees go behind, to the side the main subject is not on.
  const left = roll() < 0.5;
  wide.forEach((t, k) => {
    const n = t.count;
    const under = stands.length && THINGS[t.art].how === 'tree' && n === 1;
    const [lo, hi] = n > 1 ? [0.04, 0.96] : wide.length > 1 ? (k % 2 ? [0.55, 0.95] : [0.05, 0.45]) : stands.length ? (left ? [0.5, 0.95] : [0.05, 0.5]) : [0.38, 0.62];
    spots(n, lo, hi).forEach((x, i) => { const far = n > 1 ? roll() * 0.07 : 0; add(t, x, (ground || POINT[THINGS[t.art].how]) - far - (water ? 0.02 : 0), THINGS[t.art].size * small * (under ? 1.35 : n > 2 ? 0.8 : 1.1) * (1 - far * 3), { flip: i % 2 === 1 }); });
  });
  const crowd = stands.flatMap((t) => Array.from({ length: t.count }, (_, i) => ({ ...t, i })));
  const n = crowd.length;
  const [lo, hi] = n === 1 ? (wide.length ? (left ? [0.24, 0.42] : [0.58, 0.76]) : [0.36, 0.64]) : [0.1, 0.9];
  spots(n, lo, hi).forEach((x, i) => {
    const t = crowd[i];
    const back = n > 2 ? (i % 2) * 0.05 : 0;
    const flat = THINGS[t.art].how === 'object';
    const k = n > 1 ? Math.max(0.55, 1.15 - n * 0.09 - tall * 0.02) : flat ? 0.8 : 1.25;
    // Drawings face left, so one on the left side turns to look into the picture.
    add(t, x, (ground || (flat ? 0.93 : POINT[THINGS[t.art].how])) - back, THINGS[t.art].size * small * k * (1 - back * 2), { flip: x < 0.5 });
  });
  for (const t of scene.things) {
    const { how, size } = THINGS[t.art];
    if (how === 'air') spots(t.count, t.count > 1 ? 0.08 : 0.55, t.count > 1 ? 0.92 : 0.8).forEach((x) => add(t, x, 0.2 + roll() * (t.count > 1 ? 0.28 : 0.12) + size / 2, size * small * (t.count > 1 ? 0.75 + roll() * 0.4 : 1.25), { flip: roll() < 0.4 }));
    if (how === 'swim') spots(t.count, 0.12, 0.88).forEach((x) => add(t, x, (scene.place === 'underwater' ? 0.3 + roll() * 0.45 : 0.72) + size / 2, size * small * (t.count > 1 ? 0.7 + roll() * 0.4 : 1.5), { flip: roll() < 0.5 }));
    if (how === 'float') spots(t.count, t.count > 1 ? 0.12 : 0.4, t.count > 1 ? 0.88 : 0.7).forEach((x) => add(t, x, 0.72 + roll() * 0.08, size * small * (t.count > 1 ? 0.75 : 1.25), { flip: roll() < 0.5 }));
    if (how === 'flower') spots(Math.max(t.count > 1 ? 9 : 1, t.count), 0.04, 0.96).forEach((x) => { const near = roll(); add(t, x, 0.84 + near * 0.14, size * small * (t.count > 1 ? 0.55 + near * 0.6 : 1.2)); });
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}
