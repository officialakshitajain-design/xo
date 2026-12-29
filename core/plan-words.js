// Understands "plan my day: gym 1 hour, edit reel 2 hours" and "when am I free tomorrow", in English, Hinglish
// and spoken Hindi, with fixed rules. Returns null when a sentence is about something else.
// Everything about time is taken out of each thing first, and what is left is its name, in the person's own words.

import { takeRange } from './connector-commands.js';
import { spoken } from './hindi.js';
import { findWhen } from './when.js';

const squeeze = (s) => s.replace(/\s+/g, ' ').trim();
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const dayOf = (d, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);

const WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day';
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const DATE = `(?:day after tomorrow|today|tonight|tomorrow|tmrw|aaj|kal|parso|(?:next\\s+)?${WEEKDAY}|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}\\s+tarikh)`;
const SPAN = `(?:(?:this|the|next|coming|is|agle|iss)\\s+(?:whole\\s+)?(?:week|weekend|month|hafte|mahine)|(?:the\\s+)?(?:next|agle)\\s+(?:\\d{1,2}|two|three|four|five|six|seven)\\s+(?:days|din))`;
const RANGE = `(?:${SPAN}|${DATE})`;

// ---------- the command itself ----------

const MINE = `(?:(?:my|our|the|whole|entire|all|of|rest|upcoming|${RANGE}(?:'s)?)\\s+)*`;
const SPACE_OF_TIME = '(?:day|days|week|weekend|month|calendar|schedule|timetable|time table|routine|tasks?|to-?do(?:s|\\s+list)?|morning|afternoon|evening)';
const NOT_THIS = '(?!\'?s?\\s+(?:trip|tour|post|posts|content|reels?|outfits?|meals?|diet|menu|wedding|party|event|image|picture|poster|video|website|app|report|story|captions?)\\b)';
const PLAN_EN = [
  new RegExp(`\\b(?:re-?plan|plan|organi[sz]e|arrange|sort out|map out|block out|schedule|re-?schedule|set(?: up)?)\\s+(?:out\\s+)?${MINE}\\b(?<=\\b(?:my|our|whole|entire|rest of the|all the|${WEEKDAY}(?:'s)?|today(?:'s)?|tomorrow(?:'s)?|week(?:'s)?)\\s+)${SPACE_OF_TIME}\\b${NOT_THIS}`, 'i'),
  new RegExp(`\\b(?:re-?plan|plan|organi[sz]e)\\s+(?:out\\s+)?(?:for\\s+)?(?:my\\s+)?(?=${RANGE}\\b)${NOT_THIS}`, 'i'),
  new RegExp(`\\b(?:make|create|build|give|prepare|set up)\\s+(?:me\\s+)?(?:an?\\s+|my\\s+)?(?:(?:daily|weekly|day|week|work|study)\\s+)?(?:plan|schedule|timetable|time table|routine)\\s+(?:for|of)\\s+(?:my\\s+|the\\s+)*(?=(?:day|week|weekend|month|${RANGE})\\b)(?:day|week|weekend|month)?${NOT_THIS}`, 'i'),
  /\b(?:make|create|prepare)\s+(?:me\s+)?(?:my\s+(?:(?:daily|weekly|day|week|work|study)\s+)?(?:schedule|timetable|time table|routine|plan)|an?\s+(?:daily|weekly|day)\s+(?:schedule|timetable|routine|plan))\b(?!\s+(?:page|app|template|poster|image|website|for\s+(?:instagram|content|posts?|reels?)))/i,
];
const FIT_EN = [
  /^(?:please\s+)?(?:find|make)\s+(?:me\s+)?(?:some\s+|the\s+)?time\s+(?:for|to)\s+(.+)$/i,
  new RegExp(`^(?:please\\s+)?(?:fit|squeeze)\\s+(.+?)\\s+(?:in|into)(?:\\s+(?:my\\s+|the\\s+)?(?:(${RANGE})|day|week|calendar|schedule))+$`, 'i'),
];
// In Hindi the verb comes last: "mera kal ka din plan kar do".
const HI_DO = '(?:kar(?:\\s+ke)?\\s+(?:do|dena|dijiye|dijie)|kardo|karo|karna(?:\\s+hai)?|kariye|bana(?:\\s+ke|kar)?\\s+(?:do|dena|dijiye)|banado|banao|banana\\s+hai|set\\s+kar\\s+do|laga\\s+do|please|na)';
const HI_LITTLE = `(?:mera|meri|mere|apna|apne|apni|hamara|ka|ke|ki|ko|pura|poora|poore|sara|saara|saare|liye|ek|accha|sa|dobara|phir|se|agle|is|iss|${RANGE})`;
const HI_THING = '(?:day|din|week|hafta|hafte|weekend|month|mahina|mahine|calendar|schedule|timetable|time table|routine|kaam|tasks?|to-?do(?: list)?)';
const PLAN_HI = new RegExp(`(?:^|(?<=[\\s,.:;।]))((?:${HI_LITTLE}\\s+)+(?:(?:${HI_THING}|plan|${HI_LITTLE})\\s+)*(?:${HI_THING}|plan|organi[sz]e|arrange|set)\\s+(?:${HI_DO})(?:\\s+(?:na|please))?)(?=$|[\\s,.:;।!])`, 'i');
// Or first: "plan kar do mera din".
const PLAN_HI_FIRST = new RegExp(`(?:^|(?<=[\\s,.:;।]))((?:plan|schedule|organi[sz]e|set)\\s+(?:${HI_DO})\\s+(?:${HI_LITTLE}\\s+)+${HI_THING})(?=$|[\\s,.:;।!])`, 'i');

const FREE = [
  /^(?:(?:tell me|show me|check)\s+)?(?:when|what time|which day)\s+(?:am|are|will|do|would)\s+(?:i|we)\s+(?:be\s+|have\s+)?(?:free|available|free time|time free|time)\b(.*)$/i,
  /^(?:(?:how much|do i have|have i got|find(?: me)?|show(?: me)?|give me|is there|are there|what(?:'s| is| are)|when(?:'s| is))\s+)?(?:(?:any|an?|some|my|the|next|long|big|more|today's|tomorrow's|half|one|two|three|\d+(?:\.\d+)?|hours?|minutes?|mins?|hrs?|of)[\s-]+)*(?:free (?:time|slots?|hours?|gaps?)|empty slots?|gaps?)\b((?=.*(?:my|today|tomorrow|week|day|calendar|aaj|kal|tonight|\d)|$).*)$/i,
  /^(.*?)\b(?:kab|kis time|kitne baje|kis din)\s+(?:tak\s+)?(?:free|khali)\s*(?:hu|hun|hoon|hai|rahungi|rahunga|rahenge)?(.*)$/i,
  /^how much (?:free time|time) (?:do|will) (?:i|we) have(?: free)?\b(.*)$/i,
  /^(?:(?:mera|meri|mere|mujhe|paas|is|agle|week|hafte|ka|ke|ki|me|aaj|kal|parso|koi|ek|do|\d+|ghante|ghanta|\w+day)\s+)*(?:free|khali)\s+(?:time|slot)\s*(?:kab|kya|hai|milega|batao|dikhao|dhundo|bata do|dikha do|\s)+()$/i,
];

// ---------- how long ----------

const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, saat: 7, aath: 8, das: 10, pandrah: 15, bees: 20, tees: 30 };
const N = `(\\d{1,3}(?:\\.\\d+)?|${Object.keys(COUNT).sort((a, b) => b.length - a.length).join('|')})`;
const H = '(?:hours?|hrs?|hr|h|ghante|ghanta|ghanto)';
const M = '(?:minutes?|mins?|min|minat|m)';
const num = (s) => COUNT[s.toLowerCase()] ?? Number(s);
const LONG = [
  [new RegExp(`\\b${N}\\s*(?:and\\s+)?(?:a\\s+)?half\\s+${H}\\b`, 'gi'), (m) => (/^(?:a|an|one)$/i.test(m[1]) && !/and/i.test(m[0]) ? 30 : num(m[1]) * 60 + 30)],
  [new RegExp(`\\b${N}\\s*${H}\\s+and\\s+a\\s+half\\b`, 'gi'), (m) => num(m[1]) * 60 + 30],
  [new RegExp(`\\bhalf\\s+(?:an?\\s+)?${H}\\b|\\b(?:aadha|aadhe|adha|adhe)\\s+${H}\\b`, 'gi'), () => 30],
  [new RegExp(`\\b(?:quarter\\s+(?:of\\s+)?(?:an?\\s+)?${H})\\b`, 'gi'), () => 15],
  [new RegExp(`\\b(?:dedh|dedhh|derh)\\s+${H}\\b`, 'gi'), () => 90],
  [new RegExp(`\\b(?:dhai|dhaai)\\s+${H}\\b`, 'gi'), () => 150],
  [new RegExp(`\\b(?:sava)\\s+${H}\\b`, 'gi'), () => 75],
  [new RegExp(`\\b(?:pauna|paune)\\s+${H}\\b`, 'gi'), () => 45],
  [new RegExp(`\\b(?:sadhe|saadhe)\\s+${N}\\s+${H}\\b`, 'gi'), (m) => num(m[1]) * 60 + 30],
  [new RegExp(`\\b(?:paune)\\s+${N}\\s+${H}\\b`, 'gi'), (m) => num(m[1]) * 60 - 15],
  [new RegExp(`\\b(\\d{1,2}):(\\d{2})\\s*${H}\\b`, 'gi'), (m) => Number(m[1]) * 60 + Number(m[2])],
  [new RegExp(`\\b${N}\\s*-?\\s*${H}(?:\\s*(?:and|aur|,)?\\s*${N}\\s*${M})?\\b`, 'gi'), (m) => num(m[1]) * 60 + (m[2] ? num(m[2]) : 0)],
  [new RegExp(`\\b${N}\\s*-?\\s*${M}\\b`, 'gi'), (m) => num(m[1])],
];
const MARK = /⟦(\d+)⟧/;
// "In 2 hours" and "2 ghante baad" are times of day, not lengths.
function markLengths(text) {
  let t = text;
  for (const [re, minutes] of LONG) {
    t = t.replace(re, (...all) => {
      const at = all.at(-2);
      const whole = all.at(-1);
      if (/\b(?:in|after|every|har)\s+$/i.test(whole.slice(0, at)) || /^\s+(?:baad|ke baad|later|ago|pehle)\b/i.test(whole.slice(at + all[0].length))) return all[0];
      const n = Math.round(minutes(all));
      return n >= 5 && n <= 1440 ? `⟦${n}⟧` : all[0];
    });
  }
  return t.replace(/\b(?:for|about|around|of|approximately|roughly|karib|lagbhag|takes?)\s+(?=⟦)/gi, '').replace(/⟧\s*(?:ke liye|tak ke liye|long|each)\b/gi, '⟧').replace(/\((⟦\d+⟧)\)/g, '$1');
}

// "From 4 to 5:30 pm", "10-6", "4 se 6 baje tak": minutes into the day, or null.
const HOURS = /(?:\b(?:from|between)\s+)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|baje)?\s*(?:to|till|until|and|se|–|-)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|baje)?(?:\s+(?:tak|ke beech(?: me)?))?(?![\w:])/i;
export function takeHours(text) {
  const m = text.match(HOURS);
  if (!m) return null;
  if (!m[3] && !m[6] && !/^(?:from|between)\b/i.test(m[0]) && !/tak|beech/i.test(m[0]) && !/[:.]\d\d/.test(m[0]) && !(m[0].includes('-') || m[0].includes('–') || /\bto\b|\bse\b/i.test(m[0]))) return null;
  const half = (s) => (/^[ap]m$/i.test(s ?? '') ? s.toLowerCase() : '');
  const at = (h, min, ap) => (ap ? (Number(h) % 12) + (ap === 'pm' ? 12 : 0) : Number(h)) * 60 + Number(min || 0);
  if (Number(m[1]) > 24 || Number(m[4]) > 24) return null;
  let from = at(m[1], m[2], half(m[3]));
  let to = at(m[4], m[5], half(m[6]));
  if (!half(m[3]) && half(m[6])) { // "4 to 5 pm" is in the afternoon, "10 to 6 pm" starts in the morning
    const pm = at(m[1], m[2], half(m[6]));
    from = pm < to ? pm : at(m[1], m[2], half(m[6]) === 'pm' ? 'am' : 'pm');
  } else if (half(m[3]) && !half(m[6]) && Number(m[4]) <= 12) {
    to = at(m[4], m[5], half(m[3]));
    if (to <= from) to = (to + 720) % 1440;
  } else if (!half(m[3]) && !half(m[6]) && Number(m[1]) <= 12 && Number(m[4]) <= 12) {
    // Nothing said: a day starts at 7 in the morning at the earliest.
    if (from < 420) from += 720;
    if (to <= from) to += 720;
  }
  if (to <= from) to += 1440;
  if (from >= 1440 || to - from < 5 || to > 1440) return null;
  return { from, to, rest: squeeze(text.replace(m[0], ' ')) };
}

// ---------- one thing to do ----------

const PARTS = { morning: [360, 720], afternoon: [720, 1020], evening: [1020, 1260], night: [1200, 1380] };
const PART_WORDS = [['morning', /\b(?:in the\s+)?(?:morning|subah(?:\s+(?:ko|me|mein))?|savere)\b/i], ['afternoon', /\b(?:in the\s+)?(?:afternoon|dopahar(?:\s+(?:ko|me|mein))?)\b/i], ['evening', /\b(?:in the\s+)?(?:evening|shaam(?:\s+(?:ko|me|mein))?|sham ko)\b/i], ['night', /\b(?:at\s+|in the\s+)?(?:tonight|night|raat(?:\s+(?:ko|me|mein))?)\b/i]];
const CLOCK = /\b\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|baje)(?![a-z])|\b(?:at|by|before|around)\s+\d{1,2}(?:[:.]\d{2})?\b(?!\s*(?:people|places?|th|st|nd|rd))|\b\d{1,2}:\d{2}\b|\b(?:noon|midnight)\b|\b(?:in|after)\s+\d+\s*(?:hours?|minutes?|mins?)\b|\b\d+\s*(?:ghante|minute|minat)\s+baad\b/i;
const HAS_DAY = new RegExp(`\\b${DATE}\\b`, 'i');
const URGENT = /(?:^|\s)[\s(]*(?:(?:it(?:'s| is)|very|most|top|high|bahut)\s+)*(?:urgent(?:ly)?|important|priority|asap|zaroori(?: hai)?|jaruri(?: hai)?|first thing|sabse pehle|pehle)\)?(?=$|\s)/i;
const TIMES = new RegExp(`\\b(?:${N}\\s*(?:times|baar)|(twice)|(thrice))(?:\\s+(?:a|per|in a|in the|this|is|hafte me)\\s*(?:week|hafte)?)?\\b`, 'i');
const DAILY = /\b(?:every\s*day|daily|each day|har roz|har din|rozana|roz)\b/i;
const BY = /\b(?:to be done by|due(?:\s+(?:by|on))?|no later than|latest by|deadline(?:\s+(?:is|on))?|by|before|till|until)\s+(.+)$/i;
const TILL = new RegExp(`((?:${DATE}|\\d{1,2}(?:[:.]\\d{2})?\\s*(?:baje|am|pm)|subah|dopahar|shaam|raat|ko|ke|\\s)+)\\s*(tak|se pehle|ke pehle|se pahle|ke pahle)\\b`, 'i');

const FRONT = /^(?:(?:xo|yaar|bhai(?!\s+(?:ko|se|ka|ki|ke)\b)|hey|suno|zara|accha|ok|a|an|ek|and|then|also|next|after that|phir|uske baad|iske baad|aur|or|firstly|secondly|finally|lastly|first|please|bas|then i|i|we|to|the|ki|ko|se|for|mujhe|main|mai|mera|meri|have to|has to|need to|needs to|want to|wanna|gotta|must|should|have|got to|am going to|will|'ve got to|ye|yeh|sab|do|spend|some time on|on|by|at|is|with|including|around|these|things|tasks|kaam|hai|hain)(?=\s|$)|[-–:•*.,)\]?!]|\d{1,2}[.)](?=\s))\s*/i;
const BACK = /(?:\s+(?:(?:bhi\s+)?(?:karna|karni|karne|karwana|karwani)(?:\s+(?:hai|hain|he|h))?|(?:hai|hain)|bhi|and|then|aur|phir|also|for|at|on|in|by|from|to|ko|ke liye|please|too|as well|me|mein|pe|tak|with|is|kar do|karo)|[-–:,.;(!?।]+)$/i;
const tidy = (s) => {
  let t = squeeze(s.replace(/⟦\d+⟧/g, ' ').replace(/\(\s*\)/g, ' '));
  for (let was; was !== t;) { was = t; t = t.replace(FRONT, '').trim(); }
  for (let was; was !== t;) { was = t; t = t.replace(BACK, '').trim(); }
  return t;
};

// How long things usually take, when nobody said. The screen marks these as a guess.
const USUAL = [[/\b(?:call|phone|ring|email|mail|reply|message|text|pay|bill|recharge|book)\b|कॉल|फोन/i, 15], [/\b(?:breakfast|lunch|dinner|nashta|khana|shower|bath|walk|yoga|meditat\w+|read(?:ing)?|laundry|clean\w*|post)\b/i, 30], [/\b(?:edit\w*|shoot\w*|film\w*|script|study|padh\w*|project|assignment|exam|shopping|movie|code|coding|design\w*|write|writing|presentation)\b|पढ़ाई|एडिट|शूट/i, 90], [/\b(?:gym|workout|meeting|class|doctor|dentist|appointment|interview|grocer\w*|cook\w*|practice|lesson)\b|जिम|मीटिंग|डॉक्टर|क्लास/i, 60]];
const MEALS = [[/\bbreakfast\b|\bnashta\b|नाश्ता/i, [480, 660]], [/\blunch\b|लंच/i, [720, 900]], [/\bdinner\b|डिनर/i, [1140, 1320]]];
export const usualLength = (title) => USUAL.find(([re]) => re.test(title))?.[1] ?? 45;

const clean = (d) => d && new Date(d);

// `base` is the day the plan is for, when it is one day. "At 5" then means 5 on that day.
export function readThing(chunk, now, { base = null, own = (t) => t } = {}) {
  let t = squeeze(chunk);
  const take = (re) => { const m = t.match(re); if (m) t = squeeze(t.replace(m[0], ' ')); return m; };
  const thing = { minutes: 0, guessed: false, at: null, day: null, by: null, part: null, urgent: false, times: 1, daily: false };

  const length = take(MARK);
  const start = base && base > now ? new Date(base.getTime() - 1) : now;
  const when = (text) => {
    const hasDay = HAS_DAY.test(text);
    return { ...findWhen(text, hasDay ? now : start), hasDay, hasClock: CLOCK.test(text) };
  };
  if (take(DAILY)) thing.daily = true;
  else { const m = take(TIMES); if (m) thing.times = Math.min(14, Math.max(1, m[2] ? 2 : m[3] ? 3 : num(m[1]))); }

  const deadline = (text, before, whole) => {
    const w = when(text);
    let { date } = w;
    if (!date && HAS_DAY.test(text) && /\b(?:today|aaj|tonight)\b/i.test(text)) date = now;
    if (!date) return false;
    const part = PART_WORDS.some(([, re]) => re.test(text));
    thing.by = w.hasClock || part ? date : before ? dayOf(date) : dayOf(date, 1);
    t = squeeze(whole.replace(/⟨⟩/, w.date ? w.rest : tidy(text.replace(HAS_DAY, ' '))));
    return true;
  };
  const till = t.match(TILL);
  if (!till || !deadline(till[1], /pehle|pahle/i.test(till[2]), t.replace(till[0], ' ⟨⟩ '))) {
    const by = t.match(BY);
    if (by) deadline(/^\d{1,2}(?:[:.]\d{2})?(?=\s|$)(?!\s*(?:am|pm|baje|st|nd|rd|th|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/i.test(by[1]) ? `at ${by[1]}` : by[1], /^before/i.test(by[0]), t.replace(by[0], ' ⟨⟩ '));
  }

  const hours = !thing.by && takeHours(t);
  if (hours) {
    let day = base;
    t = hours.rest;
    if (HAS_DAY.test(t)) { const w = when(t); if (/\b(?:today|aaj)\b/i.test(t)) { day = dayOf(now); t = squeeze(t.replace(/\b(?:today|aaj)\b/i, ' ')); } else if (w.date) { day = dayOf(w.date); t = w.rest; } }
    if (!day) { day = dayOf(now); if (new Date(day.getTime() + hours.from * 60000) <= now) day = dayOf(now, 1); }
    thing.at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, hours.from);
    thing.minutes = hours.to - hours.from;
  } else if (!thing.by && (CLOCK.test(t) || HAS_DAY.test(t))) {
    const w = when(t);
    if (w.hasClock) {
      if (w.date) { thing.at = clean(w.date); t = w.rest; } else {
        // "At 9 am", said at noon: the time is kept, so the plan can say that it has passed.
        const early = findWhen(t, dayOf(base ?? now));
        if (early.date) { thing.at = clean(early.date); t = early.rest; }
      }
    } else if (/\b(?:today|aaj|tonight)\b/i.test(t)) {
      thing.day = dayOf(now);
      if (/tonight/i.test(t)) thing.part = PARTS.night;
      t = squeeze(t.replace(/\b(?:today|aaj|tonight)\b/i, ' '));
    } else if (w.date) {
      const part = PART_WORDS.find(([, re]) => re.test(t));
      thing.day = dayOf(w.date);
      if (part) thing.part = PARTS[part[0]];
      t = w.rest;
    }
  }
  if (!thing.at && !thing.part && !thing.by) for (const [name, re] of PART_WORDS) if (take(re)) { thing.part = PARTS[name]; break; }
  if (take(URGENT)) thing.urgent = true;

  const name = tidy(t);
  if (!/[\p{L}\p{N}]/u.test(name)) return null;
  thing.title = capital(own(name)).slice(0, 200);
  if (length) thing.minutes = Number(length[1]);
  if (!thing.minutes) { thing.minutes = usualLength(name); thing.guessed = true; }
  if (!thing.at && !thing.part) thing.part = MEALS.find(([re]) => re.test(name))?.[1] ?? null;
  return thing;
}

// ---------- the list ----------

const DOES = '(?:karna|karni|karne|jana|jaana|lena|leni|lana|laani|laana|dena|deni|banana|banani|likhna|likhni|padhna|padhni|milna|bhejna|bhejni|dekhna|dekhni|dalna|dalni|uthana|khana|khareedna)\\s+(?:hai|hain|he)';
const VERB = /^(?:call|phone|buy|get|meet|email|mail|text|message|pay|clean|wash|pick up|invite|visit|remind|ask|order|book)\b/i;

const DAYTIME = '(?:subah|savere|dopahar|shaam|raat)(?:\\s+(?:ko|me|mein))?';
const OCLOCK = '\\d{1,2}(?::\\d{2})?\\s*(?:am|pm|baje)';
function byTime(piece) {
  const lead = new RegExp(`\\b(?:${DAYTIME}\\s+)?(?:${OCLOCK})\\b|\\b${DAYTIME}\\b`, 'gi');
  const found = [...piece.matchAll(lead)];
  if (found.length < 2 || takeHours(piece)) return [piece];
  const cuts = found[0].index === 0 ? found.slice(1).map((m) => m.index) : new RegExp(OCLOCK, 'i').test(found[0][0]) ? found.map((m) => m.index + m[0].length) : found.slice(1).map((m) => m.index);
  return [0, ...cuts].map((c, i, all) => squeeze(piece.slice(c, all[i + 1]))).filter(Boolean);
}

function split(text) {
  const t = text
    .replace(/\n+/g, ' ⏎ ')
    .replace(/(?:^|(?<!\b(?:at|to|by|from|till|before|se|and|-)\s*)\s)(?:[-*•–]|\d{1,2}[.)])\s+(?=\S)/gi, ' ⏎ ')
    .replace(/(?:[,;।|?!]|\.(?=\s|$)|:(?=\s|$))\s*/g, ' ⏎ ')
    .replace(/\s(?:and then|then|after that|uske baad|iske baad|aur phir|phir|and also|also|plus|aur haan)\s/gi, ' ⏎ ')
    .replace(new RegExp(`(\\b${DOES})\\s+(?!⟦|⏎|\\d|tak\\b|aur\\b)`, 'gi'), '$1 ⏎ ');
  const out = [];
  for (const piece of t.split('⏎').map(squeeze).filter(Boolean)) {
    // "And" can join two things to do, or two names in one of them: "call mummy and papa".
    const joined = [];
    for (const [i, word] of piece.split(/\s+(?:and|aur|&|\+)\s+/i).entries()) {
      const before = joined.at(-1);
      const two = i && VERB.test(before) && !VERB.test(word) && word.split(' ').length <= 2 && !MARK.test(before) && !MARK.test(word) && !CLOCK.test(before) && !new RegExp(DOES, 'i').test(word);
      if (two) joined[joined.length - 1] = `${before} and ${word}`; else joined.push(word);
    }
    // Two times of day in one piece are two things: "subah yoga shaam ko market".
    // Speech has no commas: "gym 1 hour edit reel 2 hours". A length then marks where a thing ends.
    for (const part of joined.flatMap(byTime)) {
      const marks = part.match(/⟦\d+⟧/g)?.length ?? 0;
      if (/^⟦/.test(tidyFront(part))) out.push(...(marks > 1 ? part.split(/(?=⟦)/) : [part]));
      else if (marks) {
        const bits = part.split(/(?<=⟧)/);
        const last = bits.length > 1 && squeeze(bits.at(-1));
        if (last !== false && (!tidy(last) || /^(?:on|in|at|by|before|with|for|of|ka|ki|ke|ko|se|tomorrow|today|tonight|kal|aaj|parso|every|daily|roz|har|this|next|urgent|important|a day|a week|\d)\b/i.test(last) || HAS_DAY.test(last.split(' ')[0]))) bits.splice(-2, 2, `${bits.at(-2)} ${last}`);
        out.push(...bits);
      } else out.push(part);
    }
  }
  return out.map(squeeze).filter(Boolean);
}
const tidyFront = (s) => { let t = squeeze(s); for (let was; was !== t;) { was = t; t = t.replace(FRONT, '').trim(); } return t; };

const LEAD = /^(?:(?:hey|hi|ok|okay)\s+)?(?:xo[\s,]+)?(?:(?:please|can you|could you|will you|help me(?: to)?|i want (?:you )?to|i need (?:you )?to|let's|zara|suno)\s+)+$/i;
const OTHER = /^(?:please\s+)?(?:remind|add|remember|when i say|jab|search|google|write|teach|how|why|what|ask|tell|open|whatsapp|send|yaad|explain|draw|make|create|generate|build|translate|should|did|play)\b/i;
const WAKE = /\b(?:wake up|get up|utha?t[aie]|uthna|start(?: my day)?)\b/i;
const SLEEP = /\b(?:sleep|go to bed|sota|soti|sona|finish(?: my day)?|end my day)\b/i;

// Reads the things to do and the hours to use. `text` has no command in it any more.
// `sure` is true when it can only be a list of things: several of them, or one with a length.
export function readThings(input, now, { base = null, own = (t) => t, letters = false } = {}) {
  const said = letters ? spoken(input) : { text: input, own };
  const text = said.text;
  const hours = {};
  const things = [];
  const marked = markLengths(text.replace(/[’‘]/g, "'")).replace(/\bbetween\s+(\S+(?:\s*[ap]m)?)\s+and\s+(?=\d)/gi, 'from $1 to ');
  for (const chunk of split(marked)) {
    const span = takeHours(chunk);
    const left = span && tidy(span.rest.replace(/\b(?:i am|i'm|am|only|free|available|main|khali|hu|hun|working hours|time|between|ke beech|office hours are|plan|it)\b/gi, ' '));
    if (span && !left) { Object.assign(hours, { from: span.from, to: span.to }); continue; }
    const clock = CLOCK.test(chunk) && (WAKE.test(chunk) || SLEEP.test(chunk)) && !MARK.test(chunk) && findWhen(chunk, dayOf(now)).date;
    if (clock) {
      const at = clock.getHours() * 60 + clock.getMinutes();
      if (WAKE.test(chunk)) hours.from = at; else hours.to = at < 300 ? 1440 : at < 720 ? at + 720 : at;
      continue;
    }
    const thing = readThing(chunk, now, { base, own: said.own });
    if (thing) things.push(thing);
  }
  return { things: things.slice(0, 25), hours, sure: MARK.test(marked) || (things.length > 1 && /[,;\n]/.test(text)) };
}

function rangeFrom(words, now) {
  if (!new RegExp(`\\b(?:${RANGE}|week|weekly|weekend|month|hafte|hafta|mahin[ae])\\b`, 'i').test(words)) return null;
  const next = words.match(/\b(?:next|agle)\s+(\d{1,2}|two|three|four|five|six|seven)\s+(?:days|din)\b/i);
  if (next) { const n = Math.min(31, Math.max(1, num(next[1]))); return { from: now, to: dayOf(now, n), label: `the next ${n} days` }; }
  if (/\b(?:next month|agle mahine)\b/i.test(words)) return { from: new Date(now.getFullYear(), now.getMonth() + 1, 1), to: new Date(now.getFullYear(), now.getMonth() + 2, 1), label: 'next month' };
  if (/\bmonth\b|\bmahin[ae]\b/i.test(words)) return { from: now, to: dayOf(now, 30), label: 'the next 30 days' };
  if (/\bagle (?:hafte|week)\b/i.test(words)) return takeRange('next week', now);
  if (!/\bnext week\b/i.test(words) && /\bweekend\b/i.test(words)) return takeRange('this weekend', now);
  const found = takeRange(words.replace(/'s\b/g, ''), now);
  if (found) return found;
  if (/\b(?:week|hafte|hafta|weekly)\b/i.test(words)) return { from: now, to: dayOf(now, 7), label: 'the next 7 days' };
  return null;
}

const EDGE = new RegExp(`^\\s*(?:for|on|in|over|during|ke liye|ka|ke|ki)?\\s*(${RANGE})(?:\\s+(?:ke liye|ka|ke|ki|ko))?(?=$|[\\s,.:;।?!])`, 'i');
const AGAIN = /\b(?:again|re-?plan|re-?schedule|dobara|phir se)\b/i;

export function readPlanning(said, now = new Date()) {
  const sentence = String(said ?? '').trim();
  if (!sentence || sentence.length > 4000) return null;
  const { text: letters, own } = spoken(sentence);
  const text = letters.replace(/[’‘]/g, "'").replace(/[^\S\n]+/g, ' ')
    // "Subah 10 baje se shaam 6 baje tak" is "from 10 am to 6 pm".
    .replace(/\b(?:subah|savere)\s+(?:ke\s+)?(\d{1,2}(?::\d\d)?)\s+baje\b/gi, '$1 am').replace(/\b(?:shaam|dopahar)\s+(?:ko\s+|ke\s+|me\s+)?(\d{1,2}(?::\d\d)?)\s+baje\b/gi, '$1 pm')
    .replace(/\b(\d{1,2}(?::\d\d)?) in the (?:morning)\b/gi, '$1 am').replace(/\b(\d{1,2}(?::\d\d)?) in the (?:evening|afternoon)\b/gi, '$1 pm')
    .replace(new RegExp(`\\b(${RANGE})\\s+(\\d{1,2}(?::\\d\\d)?\\s*(?:am|pm|baje)?\\s+se\\s+\\d{1,2}(?::\\d\\d)?\\s*(?:am|pm|baje)?\\s+tak)\\s+(?=(?:ka|ke|ki)\\s)`, 'i'), '$2 , $1 ').trim();
  const asked = squeeze(text.replace(/[?!।.]+$/, '').replace(/^(?:hey |ok )?xo[\s,]+/i, ''));

  if (asked.length < 160) {
    for (const re of FREE) {
      const m = asked.match(re);
      if (!m) continue;
      const range = rangeFrom(asked, now) ?? (/\bnow\b|\babhi\b/i.test(asked) ? null : undefined);
      if (range === null) return null;
      const length = markLengths(asked).match(MARK);
      const { from, to, label } = range ?? { from: now, to: dayOf(now, 7), label: 'the next 7 days' };
      return { type: 'free', from, to, label, minutes: length ? Number(length[1]) : 30 };
    }
  }

  let command = null;
  let rest = '';
  let before = '';
  for (const re of PLAN_EN) {
    const m = text.match(re);
    if (!m) continue;
    command = m[0];
    before = text.slice(0, m.index);
    rest = text.slice(m.index + m[0].length);
    break;
  }
  if (command === null) {
    const m = text.match(PLAN_HI_FIRST) ?? text.match(PLAN_HI);
    const words = m?.[1] ?? '';
    const day = new RegExp(`\\b(?:${HI_THING}|${RANGE})\\b`, 'i').test(words.replace(/\b(?:schedule|plan)\b/gi, ' '));
    const mine = /\b(?:mera|meri|mere|apna|apne|apni|hamara)\b/i.test(words);
    const planned = /\b(?:plan|schedule|organi[sz]e|arrange|timetable|time table|routine)\b/i.test(words);
    // "Post kal schedule kar do" is about one thing, so a bare day needs "ka plan".
    const dayOnly = !new RegExp(`\\b${HI_THING}\\b`, 'i').test(words.replace(/\b(?:schedule|plan)\b/gi, ' ')) && !mine;
    if (m && planned && (day || mine) && !(dayOnly && !/\b(?:ka|ke|ki)\s+(?:ek\s+|accha\s+)*(?:plan|schedule)\s+bana/i.test(words))) {
      command = words;
      before = text.slice(0, m.index);
      rest = text.slice(m.index + m[0].length);
    }
  }
  let one = false;
  if (command === null) {
    for (const re of FIT_EN) {
      const m = asked.match(re);
      if (!m || (re === FIT_EN[0] && /^(?:me|you|us|this|it|that|yourself|myself)$/i.test(m[1]))) continue;
      command = m[2] ? `week ${m[2]}` : /\bweek\b/i.test(asked) ? 'week' : 'calendar';
      if (/\b(?:my |the )?day$/i.test(asked)) command = 'day';
      rest = m[1];
      one = true;
      break;
    }
  }
  if (command === null) return null;
  before = tidyFront(before);
  // "Remind me to plan my day" and "how to plan my week" ask for something else.
  if ((OTHER.test(before) && !/[,.:;\n]/.test(before)) || /\b(?:remind me|yaad dila\w*|yaad kar\w*)\b/i.test(before)) return null;
  if (LEAD.test(`${before.trim()} `)) before = '';

  // The days to plan: named in the command, right after it, or at either end of what was said before it.
  let range = rangeFrom(command, now);
  const cut = (re) => { const m = rest.match(re); if (!m) return false; rest = rest.slice(m[0].length); return m[1]; };
  const wide = !range || /\b(?:week|hafta|month)\b/i.test(command);
  const right = wide && !/^\s*,/.test(rest) ? cut(EDGE) : false;
  if (right) range = rangeFrom(right, now) ?? range;
  const week = before.match(new RegExp(`^\\s*(?:${SPAN}|hafte)\\b(?:\\s+(?:ke liye|me|ko))?`, 'i'));
  if (week) { range ??= rangeFrom(week[0], now); before = before.slice(week[0].length); }
  if (!range && !one) {
    const left = before.match(EDGE);
    const days = before.match(new RegExp(`\\b${RANGE}\\b`, 'gi')) ?? [];
    if (left && days.length === 1) { range = rangeFrom(left[1], now); before = before.slice(left[0].length); }
  }
  if (one && !range) {
    const m = rest.match(new RegExp(`\\s+(?:on\\s+|for\\s+)?(${RANGE})$`, 'i'));
    if (m) { range = rangeFrom(m[1], now); rest = rest.slice(0, m.index); }
  }
  // "Today" and "tomorrow evening": the part of the day is kept as the hours to use.
  const part = PART_WORDS.find(([, re]) => re.test(command) || (right && re.test(rest.split(/[,:.\n]/)[0]) && !tidy(rest.split(/[,:.\n]/)[0].replace(re, ' '))));
  const said1 = Boolean(range);
  if (!range) range = /\b(?:day|din|daily|today|routine|morning|afternoon|evening)\b/i.test(command) ? { from: dayOf(now), to: dayOf(now, 1), label: 'today' } : { from: now, to: dayOf(now, 7), label: 'the next 7 days' };

  const again = AGAIN.test(command) || AGAIN.test(rest.split(/[,:.\n]/)[0]);
  rest = rest.replace(new RegExp(`^\\s*(?:${AGAIN.source}|around|kar do|karo|please|na|for me)\\b`, 'i'), ' ').replace(/^\s*(?:for me|please|around (?:my |the )?(?:meetings?|events?|calendar|free time))\b/i, ' ');
  const single = range.to - dayOf(range.from) <= 90000000;
  const base = single ? dayOf(range.from) : null;
  const { things, hours } = readThings(`${before} \n ${rest}`, now, { base, own });
  const named = things.filter((t) => t.at || t.day || !t.guessed || !/^(?:my |bahut |mere |saare |all |the |xo|everything|open )*(?:meetings?|events?|calendar|free time|tasks?|kaam|to-?do(?: list)?|day|din|week|properly|nicely|accha se|acche se|for|it|everything|sab kuch|work|help|hey|hi|hello|ok(?:ay)?)$/i.test(t.title));
  if (part && hours.from === undefined) [hours.from, hours.to] = PARTS[part[0]];
  return { type: 'plan', from: range.from, to: range.to, label: range.label, said: said1, single, again, things: named, hours };
}
