// Pages and small apps from plain words: spots the request, fills in a ready-made one, changes it, and
// asks a brain for code when nothing ready-made fits. It never runs anything.

import { POLITE, TAIL } from './commands.js';
import { inventGame, KNOWN, undrawn } from './game-ideas.js';
import { COLOURS, EXTRAS, KINDS, writePage } from './prototype-kinds.js';
import { TOOLS } from './prototype-tools.js';
import { findThings } from './things.js';
import { findWhen } from './when.js';

export const MOST_ITEMS = 60;
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const firstUp = (s) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
const between = (v, low, high, other) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= low ? Math.min(high, n) : other; };

// Any list of facts, from words, the form or a backup, made safe to use.
export function cleanSpec(raw) {
  if (!Object.hasOwn(KINDS, raw?.kind)) throw new Error('XO does not have that ready-made page.');
  const items = (Array.isArray(raw.items) ? raw.items : String(raw.items ?? '').split('\n')).map((i) => clean(i, 300)).filter(Boolean).slice(0, MOST_ITEMS);
  return {
    kind: raw.kind, key: clean(raw.key, 60) || 'xo', title: clean(raw.title, 90) || KINDS[raw.kind].start.title, note: clean(raw.note, 240), items: [...new Set(items)],
    colour: Object.hasOwn(COLOURS, raw.colour) ? raw.colour : KINDS[raw.kind].start.colour, look: ['light', 'dark', 'auto'].includes(raw.look) ? raw.look : 'auto', size: ['small', 'normal', 'large'].includes(raw.size) ? raw.size : 'normal',
    phone: clean(raw.phone, 20), place: clean(raw.place, 160), hours: clean(raw.hours, 80), date: Number.isNaN(new Date(raw.date || NaN).getTime()) ? '' : new Date(raw.date).toISOString(),
    minutes: between(raw.minutes, 1, 180, 25), rest: between(raw.rest, 1, 60, 5),
    about: clean(raw.about, 300), seed: between(raw.seed, 0, 4294967295, 0), pace: between(raw.pace, 1, 5, 3),
  };
}
export const pageFor = (spec) => writePage(cleanSpec(spec));

// ---------- spotting a request ----------

const THING = '(?:web ?sites?|web ?pages?|web ?apps?|landing pages?|home ?pages?|(?:link|bio|menu|order|ordering|party|birthday|wedding|event|invitation|countdown|business|shop|product|portfolio|price list) pages?|mini apps?|apps?|application|software|games?|quiz(?:zes)?|calculators?|trackers?|prototypes?|dashboards?|tic ?tac ?toe|noughts and crosses|rock,? paper,? scissors?|stone paper scissors?|drawing (?:app|board|pad)|note ?pad|(?:password|unit) (?:maker|generator|converter)|online (?:shop|store)|flash ?cards?|(?:picker|spin(?:ner|ning)?|prize) wheels?|spin the wheel|bill splitters?|stopwatch|pomodoro(?: timer)?|focus timer|converter|generator|program|tool)';
const THING_HINDI = '(?:ऐप|एप|ऐप्प|वेबसाइट|वेब पेज|गेम|खेल|क्विज़?|कैलकुलेटर|प्रोटोटाइप|khel)';
const VERB = '(?:make|invent|think up|build|create|code|develop|design|program|generate|prototype|write|draft|mock ?up)';
const LEAD = '(?:(?:i (?:want|need)(?: you)?(?: to)?|let\'?s|help me(?: to)?|xo)\\s+)?';
const ASKS = [
  new RegExp(`^${LEAD}${VERB}\\s+(?:me\\s+|us\\s+)?(?:(?:an?|the|my|our|some|this)\\s+)?(?:[\\p{L}\\p{N}'&-]+[\\s,]+){0,6}?${THING}(?=$|[\\s,.:;!?])`, 'iu'),
  new RegExp(`^i (?:want|need)\\s+(?:an?|my own)\\s+(?:[\\p{L}\\p{N}'-]+\\s+){0,4}?${THING}(?=$|[\\s,.:;!?])`, 'iu'),
  new RegExp(`^${LEAD}(?:code|program)\\s+(?:me\\s+)?(?:an?\\s+)?\\S.{2,}`, 'iu'),
  new RegExp(`^${LEAD}(?:write|give me)\\s+(?:me\\s+)?(?:the\\s+|some\\s+)?code\\s+(?:for|to|of)\\s+\\S`, 'iu'),
  new RegExp(`^(?:ek\\s+|एक\\s+)?(?:${THING}|${THING_HINDI})\\s+(?:banao|bana ?do|बनाओ|बना दो)\\s+(?:jisme|jahan|jo|जिसमें|जहाँ|जो|for)\\s`, 'iu'),
  new RegExp(`^(?:mujhe\\s+|मुझे\\s+)?(?:ek\\s+|एक\\s+)?(?:.{1,80}?\\s+)?(?:${THING}|${THING_HINDI})\\s+(?:(?:ka )?code\\s+)?(?:(?:socho |sochke |soch kar )?(?:aur )?(?:bana ?do|banao)|bana ?ke ?do|bana de|bana dijiye|banana hai|banani hai|chahiye|code karo|code kar do|बनाओ|बना दो|बना दे|बना के दो|बनाना है|बनानी है|बनाइए|चाहिए|कोड करो)`, 'iu'),
];
const NAMED = /^(?:an?\s+)?(?:(?:bmi|love|age)\s+calculator|tic ?tac ?toe|rock,? paper,? scissors|(?:snake|memory|unique|new)\s+game)(?:\s+(?:app|game))?$|^(?:make|create|build|code|show)\s+(?:me\s+)?(?:something|anything)(?:\s+(?:cool|fun|new|nice|unique|amazing|different|crazy|interesting))*$|^(?:make|create|build)\s+(?:me\s+)?(?:an?\s+)?countdown(?:\s+timer)?\s+(?:for|to)\s+(?!\d+\s*(?:min|sec|hour))/i;
const OPEN = /^(?:open|show(?: me)?)\s+(?:my\s+)?(?:prototypes?|build screen|projects i built)$/i;
// Other parts of XO, or things this cannot make.
const NOT = /^(?:\S+\s+){0,6}?(?:whatsapp message|email|mail|reminder|alarm|caption|poster|flyer|banner|logo|video|reel|photo|ads?|script for|essay|letter|speech|story|presentation|slides|task|game plan|(?:web ?site|page|app) (?:rank|show up|faster)|list of (?:apps|games|websites|tools|ideas))(?=$|[\s,.:;!?])/iu;
const IDEAS = /\b(?:ideas?|names?|plan|strategy|content|designs? for|design ideas|promise|money|sense|a? ?living|friends?|sure)\b/iu;

const tidy = (text) => String(text ?? '').trim().replace(/[’‘]/g, "'").replace(POLITE, '').replace(TAIL, '').trim();

// Returns { words } when the person wants a page or small app built, else null.
export function readBuild(input) {
  const text = tidy(input);
  if (!text || text.length > 4000) return null;
  if (OPEN.test(text)) return { words: '' };
  if (NAMED.test(text)) return { words: text };
  const plain = text.replace(/^(?:i (?:want|need)(?: you)? to|let's|help me(?: to)?)\s+/i, '');
  const head = plain.split(/\b(?:for|about|with|that|which|called|named|to)\b|[:,]/i)[0];
  if (NOT.test(head) || IDEAS.test(head)) return null;
  // The thing to build must come before "for", "about" and the like: "make a post for my app" is about a post.
  return ASKS.some((re, i) => re.test(i < 2 ? `${head} ` : text)) ? { words: text } : null;
}

// ---------- filling in a ready-made one ----------

const FITS = [
  ['tictactoe', /\btic ?tac ?toe\b|\bnoughts and crosses\b|\bzero ?(?:kata|kanta)\b|टिक टैक/i], ['rps', /\b(?:rock|stone)\b.{0,3}\bpaper\b/i],
  ['snake', /\bsnake(?: game|$)|\bnokia game\b|सांप वाला/i], ['pairs', /\b(?:memory|matching|pairs)\b.*\bgame\b|\bfind the pairs\b/i], ['split', /\bsplit(?:ter|ting)?\b|\bshare (?:a|the) bill\b/i],
  ['picker', /\b(?:wheel|spinner|random (?:picker|choice|name)|picker|decision maker)\b/i], ['cards', /\bflash ?cards?\b/i], ['quiz', /\bquiz(?:zes)?\b|\btrivia\b|क्विज/i],
  ['stopwatch', /\bstop ?watch\b/i], ['timer', /\b(?:pomodoro|focus timer|study timer|work timer|timer)\b/i], ['expenses', /\b(?:expenses?|spending|kharch\w*|money tracker|budget)\b/i], ['habits', /\bhabits?\b|\bstreaks?\b/i],
  ['water', /\bwater\b|\bpani\b|पानी/i], ['bmi', /\bbmi\b|\bbody mass\b/i], ['age', /\bage calc|\bhow old\b|\bumar\b|उम्र/i], ['love', /\blove calc|\blove meter\b|\bflames\b/i],
  ['password', /\bpasswords?\b/i], ['converter', /\bconvert\w*\b/i], ['paint', /\b(?:drawing|paint\w*|sketch\w*|doodle|whiteboard|colou?ring)\b/i], ['notepad', /\bnote ?(?:pad|book|s)?(?: taking)?\b(?! card)|\bdiary\b|\bjournal\b/i],
  ['calculator', /\bcalculat\w+\b|कैलकुलेटर|\bhisab\b/i],
  ['checklist', /\b(?:to[- ]?do|check ?list|task list|shopping list|packing list|grocery list|groceries)\b/i], ['menu', /\bmenu\b|\bfood (?:delivery|order\w*)\b|\bswiggy\b|\bzomato\b|\btiffin\b|मेन्यू|\border(?:ing)? (?:page|app|form)\b|\bprice list\b/i],
  ['event', /\b(?:wedding|birthday|party|invitation|invite|event|engagement|anniversary|baby shower|countdown)\b/i], ['links', /\blinks? (?:page|in bio)\b|\blink ?tree\b|\bbio (?:page|link)\b|\ball my links\b/i],
  ['business', /\b(?:business|shop|store|bakery|salon|parlou?r|cafe|café|restaurant|boutique|studio|clinic|gym|tuition|coaching|classes|company|startup|agency|freelanc\w+|services?|landing page|website for my|dukaan|dukan|portfolio|e-?commerce|online store|company)\b|दुकान|बिज़नेस|व्यापार/i],
];
const ANY_GAME = /\b(?:some|any)thing\b(?!.*\bapp\b)|\bgames?\b|\bkhel\b|गेम|खेल/i;
// Nothing was said about what it should do. XO starts with something small instead of asking.
const VAGUE = /^(?:(?:i (?:want|need)(?: to)?|mere liye|मेरे लिए)\s+)?(?:make|build|create|code|develop|design|generate|prototype)?\s*(?:me\s+)?(?:an?|the|some|any|ek|एक|मुझे|mujhe)?\s*(?:(?:new|small|simple|cool|nice|good|useful|unique|random|mini|working|any)\s+)*(?:prototypes?|mini apps?|web ?apps?|apps?|web ?sites?|web ?pages?|software|program|tool|ऐप|एप|वेबसाइट|प्रोटोटाइप)(?:\s+(?:for me|bana ?do|banao|बना दो|बनाओ))?[.!?]*$/iu;
// Words that ask for more than the ready-made one does. A brain is better for these, when there is one.
export const kindFor = (words) => {
  const said = String(words);
  const fit = (part) => FITS.find(([, re]) => re.test(part))?.[0];
  if (ANY_GAME.test(said) || KNOWN.test(said)) return fit(said.split(/\b(?:with|including|called|named|where|in which|jisme|about)\b|जिसमें|:/i)[0].replace(/\bunique\b/i, '')) ?? 'invented';
  return fit(said.split(/\b(?:with|including|called|named)\b|:/i)[0]) ?? fit(said) ?? (VAGUE.test(tidy(said)) ? (/site|page|वेबसाइट/i.test(said) ? 'business' : 'checklist') : null);
};
// One honest line to go with it, when what was asked and what was made are not the same.
export function madeNote(spec, words) {
  if (!words) return '';
  if (spec.kind === 'invented') {
    const known = String(words).match(KNOWN)?.[0];
    const none = known ? [] : undrawn(words);
    return `${known ? `I can't make ${known.toLowerCase()}, so I made a new game instead. ` : ''}${none.length ? `I have no drawing of ${none.join(' or ')}, so I used something else. ` : ''}I put its rules together myself, from ones I know. Say "another one" for different rules, or "make it harder".`;
  }
  if (/\b(?:food|grocery|medicine)?\s*(?:delivery|e-?commerce|online (?:shop|store))\b|\b(?:swiggy|zomato|amazon|flipkart|uber|ola)\b/i.test(words)) return 'People can pick things here and send you the order on WhatsApp. Live tracking and payments need a server, so I left them out.';
  if (VAGUE.test(tidy(words))) return `You did not say what it should do, so I started with a ${KINDS[spec.kind].name.toLowerCase()}. Go back to pick another, or tell me what you need.`;
  return '';
}
export const isExample = (spec) => spec.items.length > 0 && JSON.stringify(spec.items) === JSON.stringify(KINDS[spec.kind].start.items);

const split = (text) => {
  const parts = text.includes('\n') ? text.split('\n') : text.split(/\s*[,;]\s*/);
  if (!text.includes('\n')) { const last = parts.pop(); parts.push(...last.split(/\s+(?:and|aur|&)\s+/i)); }
  return parts.map((p) => clean(p.replace(/^(?:and|aur|&|[-•*]|\d+[.)])\s+/i, ''), 300)).filter(Boolean);
};
const LOOK = /\b(?:dark|night)(?:\s+(?:mode|theme|look|background|colou?rs?))?\b/i;
const COLOUR = new RegExp(`\\b(${Object.keys(COLOURS).join('|')}|violet|magenta|cyan|turquoise|golden?|grey|gray)\\b`, 'i');
const SAME = { violet: 'purple', magenta: 'pink', cyan: 'teal', turquoise: 'teal', gold: 'yellow', golden: 'yellow', grey: 'black', gray: 'black' };
const colourIn = (text) => { const c = text.match(COLOUR)?.[1].toLowerCase(); return c && (SAME[c] ?? c); };
const PHONE = /(?:\+|\b)\d[\d ]{8,14}\d\b/;

const aboutGame = (words) => tidy(words).replace(/^(?:make|build|create|code|develop|design|generate|write|invent)\s+(?:me\s+)?/i, '').replace(KNOWN, (m) => (/flappy/i.test(m) ? ' flying ' : /surf|temple/i.test(m) ? ' running ' : ' ')).replace(/^(?:an?|the|some)\s+/i, '').replace(/\b(?:called|named)\s+["“]?\p{Lu}[\p{L}\p{N}' -]*["”]?/u, '').trim();
// A game's name comes with its rules, unless the person chose one.
const newGame = (s) => { const { name } = inventGame(s.about ?? '', s.seed); return cleanSpec({ ...KINDS.invented.start, ...s, title: s.title || name }); };

// Turns "make a quiz called Space quiz with ..." into facts. Leaves the examples in place where nothing was said.
export function fillIn(words, { key, now = new Date(), kind = kindFor(words), seed = 1 } = {}) {
  if (!kind) return null;
  if (kind === 'invented') return newGame({ kind, key, about: aboutGame(words), seed, title: tidy(words).match(/\b(?:called|named)\s+["“]?(.+?)["”]?(?=\s*(?:$|[,.:;\n]|\s(?:with|where|that|which|and)\s))/i)?.[1] });
  const { start, extras } = KINDS[kind];
  const spec = { ...start, kind, key };
  let text = tidy(words);
  const take = (re) => { const m = text.match(re); if (m) text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`; return m; };

  const phone = take(PHONE);
  if (phone && extras.includes('phone')) spec.phone = phone[0].trim();
  if (kind === 'timer') {
    const work = take(/\b(\d{1,3})[- ]?(?:min(?:ute)?s?)\b(?!\s*(?:break|rest))/i);
    const rest = take(/\b(\d{1,2})[- ]?(?:min(?:ute)?s?)\s*(?:break|rest)\b/i);
    if (work) spec.minutes = Number(work[1]);
    if (rest) spec.rest = Number(rest[1]);
  }
  const quoted = take(/["“]([^"”]{2,90})["”]/);
  const named = quoted ?? take(/\b(?:called|named|titled|naam)\s+(.+?)(?=\s*(?:$|[,.:;\n]|\s(?:with|that|which|in|on|at|for|and)\s))/i);
  if (named) { spec.title = firstUp(named[1].trim()); take(/\b(?:called|named|titled)\b/i); }

  // "... at MG Road, Pune" at the end is the place, not part of the list before it.
  if (extras.includes('place')) { const at = take(/[,.]?\s+at\s+(\p{Lu}[^.:;]*?)(?:,\s*(?:dark|light)[^,]*)?$/u); if (at) spec.place = at[1]; }
  const list = take(/(?::|\b(?:with|including|containing|jisme|options?|choices?|items?|for these)\b:?)\s*([\s\S]+)$/i);
  if (list) {
    const said = list[1].replace(new RegExp(`\\s+in\\s+(?:a\\s+)?(?:dark\\s+)?${COLOUR.source}(?:\\s+(?:colou?r|theme))?[.\\s]*$`, 'i'), '');
    const items = split(said).filter((i) => !/^(?:an?\s+)?(?:nice|good|dark|light|modern|simple|clean|big|large|small)?\s*(?:dark|light|colou?rs?|theme|mode|background|buttons?|design|look|text|score|timer|sound|animations?)s?$/i.test(i) && !(LOOK.test(i) || (COLOUR.test(i) && i.split(' ').length < 4 && /colou?r|theme|background/i.test(i))));
    const useful = kind === 'quiz' ? items.filter((i) => i.split('|').length > 2) : kind === 'cards' ? items.filter((i) => /\s[-–—]\s|:|=/.test(i)) : items;
    if (useful.length && start.items.length) spec.items = useful.map(firstUp);
  }
  if (extras.includes('date')) {
    const { date } = findWhen(words, now);
    if (date) spec.date = date.toISOString();
  }
  if (extras.includes('place') && !spec.place) {
    const place = text.match(/\b(?:at|in)\s+(\p{Lu}[\p{L}\p{N}' -]*(?:,\s*\p{Lu}[\p{L}' -]*)*)/u);
    if (place) spec.place = place[1].trim();
  }
  if (!named) {
    const subject = text.match(/\b(?:about|on the topic of)\s+(.+?)(?=\s*(?:$|[,.:;\n]|\s(?:with|that|which|in|at)\s))/i)?.[1];
    const mine = text.match(/\bfor\s+(?:my\s+|our\s+|the\s+|a\s+)?(.+?)(?=\s*(?:$|[,.:;\n]|\s(?:with|that|which|in|at|on|from)\s))/i)?.[1]?.trim();
    const own = (text.match(/^\S+\s+(?:me\s+)?(?:an?|the|my|our)\s+(.+?)\s+(?:web ?site|web ?page|page|web ?app|app)\b/i)?.[1] ?? '').trim();
    const who = mine && own && kind === 'event' && !/^(?:event|invitation|countdown)$/i.test(own);
    if (who) spec.title = `${firstUp(mine)}'s ${own.toLowerCase()}`;
    else if (subject) spec.title = `${firstUp(subject)}${kind === 'quiz' ? ' quiz' : ''}`;
    else if (mine && !Object.hasOwn(TOOLS, kind) && !/^(?:me|myself|us|you|free|iphone|ipad|android|phone|instagram)\b/i.test(mine)) spec.title = firstUp(mine);
    else if (['event', 'business', 'checklist'].includes(kind) && own && !/^(?:simple|small|new|nice|basic|landing|business|event|to[- ]?do(?: list)?|checklist)$/i.test(own) && own.split(' ').length < 6) spec.title = firstUp(own);
  }
  if (kind === 'picker' && !named && !isExample(cleanSpec(spec))) spec.title = 'Spin the wheel';
  // The example line under the title is not true of a real business.
  if (['business', 'links'].includes(kind) && spec.title !== start.title) spec.note = '';
  const look = LOOK.test(words) ? 'dark' : 'auto';
  // A colour in the name ("Blue Tokai Cafe") is not a wish for that colour.
  const colour = colourIn([spec.title, spec.place ?? '', ...spec.items].reduce((left, part) => (part ? left.replace(part, '') : left), words));
  return cleanSpec({ ...spec, look, ...(colour && !(LOOK.test(words) && colour === 'black') && { colour }) });
}

// ---------- changing a ready-made one by words ----------

const SET = '(?:is|to|as|=|:|ko)';
const RULES = [
  [/^(?:make |give me |show (?:me )?|try |invent )?(?:(?:me )?(?:an?|the|with|some) )?(?:(?:another|different|new|other|next)(?: (?:one|game|rules?|twists?))?|change the rules|again|aur ek|ek aur|dusr[aei](?: game)?|kuch aur)$/i, (s) => s.kind === 'invented' && { title: '', seed: (s.seed + 7919) % 4294967296 }],
  [/^(?:make|set)?\s*(?:it|this|the game)?\s*(?:a (?:bit|little|lot) |much )?(?:more )?(harder|hard|difficult|faster|fast|quicker|easier|easy|slower|slow|mushkil|aasan)(?:\s+(?:karo|kar do|banao))?$/i, (s, m) => s.kind === 'invented' && { pace: s.pace + (/^(?:eas|slow|aasan)/i.test(m[1]) ? -1 : 1) }],
  [/^(?:change|replace|make|turn|swap)\s+(?:the\s+)?(.+?)\s+(?:to|with|into|for)\s+(?:an?\s+)?(.+)$/i, (s, m) => { if (s.kind !== 'invented') return null; const { cast } = inventGame(s.about, s.seed); const now = thingIn(m[1]); const next = thingIn(m[2]); if (!now || !next || ![cast.hero, ...cast.good, ...cast.bad].includes(now)) return null; return { title: '', about: `${s.about.replace(/\s*\[.*?\]/g, (x) => (x.startsWith(` [${now}=`) ? '' : x))} [${now}=${next}]` }; }],
  [/^(?:change|set|make|update|rename)?\s*(?:the\s+)?(?:title|name|heading|headline)\s*(?:to|as|is|:|=)\s*["“]?(.+?)["”]?$/i, (s, m) => ({ title: m[1] })],
  [/^(?:call|name|rename)\s+(?:it|this)(?:\s+to)?\s+["“]?(.+?)["”]?$/i, (s, m) => ({ title: m[1] })],
  [/^(?:change|set|make|update)?\s*(?:the\s+)?(?:tag ?line|sub ?title|sub ?heading|description|line under(?:neath)? the title|text (?:below|under) the title|intro)\s*(?:to|as|is|:|=)\s*["“]?(.+?)["”]?$/i, (s, m) => ({ note: m[1] })],
  [/^(?:remove|delete)\s+(?:the\s+)?(?:tag ?line|sub ?title|description|intro)$/i, () => ({ note: '' })],
  [new RegExp(`^(?:change|set|add|put|update)?\\s*(?:my\\s+|the\\s+)?(?:phone|whatsapp|mobile|contact)?\\s*(?:number|phone)?\\s*${SET}?\\s*(${PHONE.source.replace(/^\(\?:\\\+\|\\b\)/, '\\+?')})$`, 'i'), (s, m, has) => has('phone') && { phone: m[1] }],
  [new RegExp(`^(?:change|set|add|put|update)?\\s*(?:the\\s+)?(?:place|address|venue|location)\\s*${SET}?\\s+(.+)$`, 'i'), (s, m, has) => has('place') && { place: m[1] }],
  [new RegExp(`^(?:change|set|add|put|update)?\\s*(?:the\\s+)?(?:opening\\s+)?(?:hours|timings?)\\s*${SET}?\\s+(.+)$`, 'i'), (s, m, has) => has('hours') && { hours: m[1] }],
  [new RegExp(`^(?:change|set|make|move)?\\s*(?:the\\s+|it\\s+)?(?:date|day|time|when)?\\s*(?:${SET}|on)?\\s*(.+)$`, 'i'), (s, m, has, now, text) => { if (!has('date') || !/\b(?:date|time|day)\b|^(?:move|set) it\b/i.test(text)) return null; const { date } = findWhen(m[1], now); return date && { date: date.toISOString() }; }],
  [/^(?:change|set|make)?\s*(?:the\s+)?(?:work|focus|timer|it|round)?\s*(?:time\s+)?(?:to|for|is)?\s*(\d{1,3})\s*min(?:ute)?s?$/i, (s, m, has) => has('minutes') && { minutes: m[1] }],
  [/^(?:change|set|make)?\s*(?:the\s+)?(?:break|rest)\s*(?:time\s+)?(?:to|for|is)?\s*(\d{1,2})\s*min(?:ute)?s?$/i, (s, m, has) => has('rest') && { rest: m[1] }],
  [/^(?:remove|delete|take (?:out|off|away)|hatao)\s+(.+)$/i, (s, m) => {
    const gone = split(m[1]).map((x) => x.toLowerCase().replace(/^(?:the|my)\s+/, ''));
    const hit = (item, g) => item.toLowerCase() === g || item.toLowerCase().split(/\s[-–—|]\s|\||:\s/)[0].trim() === g;
    if (!gone.every((g) => s.items.some((i) => hit(i, g)))) return null;
    return { items: s.items.filter((i) => !gone.some((g) => hit(i, g))) };
  }],
  [/^(?:change|replace|rename)\s+(.+?)\s+(?:to|with|into)\s+(.+)$/i, (s, m) => {
    const old = m[1].toLowerCase().replace(/^the\s+/, '');
    const at = s.items.findIndex((i) => i.toLowerCase() === old || i.toLowerCase().split(/\s[-–—|]\s|\||:\s/)[0].trim() === old);
    if (at < 0) return null;
    const whole = s.items[at].toLowerCase() === old || /\s[-–—|]\s|\|/.test(m[2]);
    const price = !whole && /^(?:₹|rs\.?\s*)?\d+$/i.test(m[2]);
    return { items: s.items.map((x, i) => (i === at ? (whole ? firstUp(m[2]) : price ? x.replace(/(\s[-–—|]\s|\|).*$/, `$1${m[2]}`) : x.replace(/^.+?(?=\s[-–—|]\s|\||:\s)/, firstUp(m[2]))) : x)) };
  }],
  [/^(?:make|set|change|use|turn)?\s*(?:it|this|the (?:text|letters|words|font)|everything|text|font)?\s*(?:to\s+be\s+)?(?:a (?:bit|little)\s+)?(bigger|larger|large|big|smaller|small|normal)(?:\s+(?:text|letters|font|size|words))?$/i, (s, m) => { const order = ['small', 'normal', 'large']; const at = order.indexOf(s.size); const w = m[1].toLowerCase(); return { size: w === 'normal' ? w : /^(?:big|lar)/.test(w) ? order[Math.min(2, at + 1)] : order[Math.max(0, at - 1)] }; }],
  [/^(?:make|set|change|use|turn|switch)?\s*(?:it|this|the (?:background|page|theme|look|colou?rs?))?\s*(?:to\s+)?(?:a\s+)?(dark|light|night|white)(?:\s+(?:mode|theme|look|background|on))?$/i, (s, m) => ({ look: /dark|night/i.test(m[1]) ? 'dark' : 'light' })],
  [new RegExp(`^(?:make|set|change|use|turn|paint|colou?r)?\\s*(?:it|this|everything|the (?:page|theme|colou?rs?|main colou?r|buttons?|header|background))?\\s*(?:to|in|as|into)?\\s*(?:be\\s+)?(?:an?\\s+)?${COLOUR.source}(?:\\s+(?:colou?r|theme|instead))?(?:\\s+(?:karo|kar do|kardo))?$`, 'i'), (s, m) => ({ colour: colourIn(m[0]) })],
  [/^(?:add|include|put|insert)\s+(?:(?:items?|questions?|cards?|habits?|links?|dish(?:es)?|options?|choices?|tasks?|names?|people|types?|services?)\s*:?\s+)?([\s\S]+?)(?:\s+(?:to|in|on)\s+(?:the|my|this)\s+(?:list|menu|page|quiz|wheel|cards|app))?$/i, (s, m, has, now, text) => {
    if (!KINDS[s.kind].items || /\b(?:button|sections?|images?|photos?|pictures?|logo|login|sign ?in|animation|sound|music|chart|graph|score ?board|leader ?board|pages?|search|filter|form|map|gallery|levels?|feature)\b/i.test(m[1])) return null;
    const more = (s.kind === 'quiz' ? m[1].split('\n') : split(m[1])).map(firstUp);
    if (s.kind === 'quiz' && !more.every((q) => q.split('|').length > 2)) return null;
    return more.length + s.items.length <= MOST_ITEMS && { items: [...s.items, ...more] };
  }],
];

// Returns the changed facts, or null when these words ask for something a ready-made page cannot do.
export function changeSpec(spec, words, now = new Date()) {
  const one = (s, text) => {
    for (const [re, change] of RULES) {
      const m = text.match(re);
      const set = m && change(s, m, (x) => KINDS[s.kind].extras.includes(x), now, text);
      if (set) return s.kind === 'invented' ? newGame({ ...s, ...set, title: set.title === '' ? '' : set.title ?? s.title }) : cleanSpec({ ...s, ...set });
    }
    return null;
  };
  const text = tidy(words).replace(/^(?:now|also|then|and)\s+/i, '');
  if (!text) return null;
  // "Make it blue and add rice": each part must be understood, or none is done.
  const parts = text.split(/\s*(?:,\s*(?:and\s+|then\s+)?|\s(?:and|then|aur)\s+)(?=(?:make|add|remove|delete|change|set|rename|call|use|turn|replace|put)\b)/i);
  let out = spec;
  for (const part of parts) { out = one(out, part); if (!out) return null; }
  return JSON.stringify(out) === JSON.stringify(spec) ? null : out;
}
const thingIn = (words) => findThings(String(words).toLowerCase().match(/[\p{L}\p{M}\p{N}'-]+/gu) ?? []).found[0]?.art;
export const GAME_HELP = 'I can make it harder or easier, change who is in it, rename it, or invent another one. Try "change the tiger to a lion".';
export const CHANGE_HELP = 'I can change the title, the line under it, colours, dark or light, text size and the list. Try "make it blue", "call it Riya\'s bakery" or "add Brownies - 80".';

// ---------- code from a brain ----------

const HOUSE = `You write small web pages and apps for one person who does not code. Answer with one complete HTML file and nothing else: no explanation, no markdown.
Rules for the file:
- Everything is inside it: one <style> and one <script>. It has no internet, so no links to libraries, fonts, pictures or sounds. Draw with CSS, inline SVG, canvas or emoji.
- Never use onclick="..." or other on... attributes, eval, iframes, alert, confirm, prompt or type="module". Use addEventListener.
- Save what the person enters in the browser's local storage, inside try/catch. Put what was typed on the page with textContent only, never as HTML.
- It must work by touch and by keyboard, from a 360 px wide phone to a laptop. Buttons at least 44 px high, text at least 16 px, good contrast in light and dark mode.
- Every button and feature you show must really work. Leave out what cannot work without a server, such as accounts or payments.
- Never invent facts about real people or businesses, reviews or numbers. Use clear examples the person can replace.
- Make it look finished and suited to its subject: clear order, generous space, one main colour, no stock look.
- Keep it under 600 lines.`;

export const buildRequest = (words) => [{ role: 'system', content: HOUSE }, { role: 'user', content: `Build this: ${clean(words, 4000)}` }];
export const changeRequest = (html, words) => [{ role: 'system', content: `${HOUSE}\nYou get a file and a change to make. Make only that change, keep everything else, and answer with the whole new file.` },
  { role: 'user', content: `The file:\n${html}\n\nThe change: ${clean(words, 4000)}` }];
export const repairRequest = (html, problems) => changeRequest(html, `Fix this problem without changing how the page looks: ${problems.map((p) => clean(p, 300)).join(' / ')}`);

// Takes the file out of a brain's answer.
export function codeFrom(reply) {
  let text = String(reply ?? '').trim();
  const fence = text.match(/```(?:html)?[ \t]*\n([\s\S]*?)(?:\n```|$)/i);
  if (fence && /<\w/.test(fence[1])) text = fence[1].trim();
  const from = text.search(/<!doctype html|<html[\s>]/i);
  if (from < 0) throw new Error('The brain did not answer with a page. Try again, or describe it in other words.');
  const end = text.toLowerCase().lastIndexOf('</html>');
  if (end < 0) throw new Error('The code stopped before the end, so I did not use it. Ask for something smaller.');
  return `${text.slice(from, end + 7)}\n`;
}
export const titleOf = (html, words = '') => clean(html.match(/<title>([^<]*)<\/title>/i)?.[1].replace(/&(?:#(\d+)|amp|lt|gt|quot);/g, (e, n) => (n ? String.fromCodePoint(n) : { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' }[e])), 90) || firstUp(clean(words, 60)) || 'My prototype';
export const fileName = (title) => `${clean(title, 60).normalize('NFKD').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'prototype'}.html`;
export { COLOURS, EXTRAS, KINDS };
