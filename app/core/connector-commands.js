// Understands sentences about the calendar and email with fixed rules and no AI.
// Returns null when a sentence is about something else.

import { isAddress } from './connector-actions.js';
import { POLITE, readCommand, TAIL } from './commands.js';
import { findWhen } from './when.js';

const THING = '(?:calendar|schedule|agenda|events?|meetings?|appointments?|plans?)';
const MEET = '(?:event|meeting|appointment)';
const LITTLE = new Set(['my', 'the', 'a', 'an', 'with', 'at', 'on', 'for', 'of', 'next', 'event', 'meeting', 'appointment', 'calendar', 'ka', 'ki', 'ke', 'wali', 'wala']);
const squeeze = (s) => s.replace(/\s+/g, ' ').trim();
const strip = (s) => squeeze(s).replace(/^["'“”]+|["'“”]+$/g, '').trim();
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const keywords = (s) => squeeze(s.toLowerCase()).split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w && !LITTLE.has(w));

const day = (d, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);
const name = (d) => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

// Takes "today", "tomorrow", "this week" or a date out of the sentence.
export function takeRange(text, now) {
  const cut = (re) => { const m = text.match(re); return m && squeeze(text.replace(re, ' ')); };
  let rest;
  const toMonday = (8 - now.getDay()) % 7 || 7;
  if ((rest = cut(/\b(?:the\s+)?next week\b|\bagle hafte\b/i)) !== null) return { from: day(now, toMonday), to: day(now, toMonday + 7), label: 'next week', rest };
  if ((rest = cut(/\b(?:this|the) week\b|\b(?:in )?the next (?:few|7|seven) days\b|\bis hafte\b/i)) !== null) return { from: now, to: day(now, 7), label: 'the next 7 days', rest };
  if ((rest = cut(/\b(?:this|the|on the) weekend\b/i)) !== null) {
    const saturday = now.getDay() === 0 ? -1 : 6 - now.getDay();
    return { from: day(now, saturday), to: day(now, saturday + 2), label: 'the weekend', rest };
  }
  if ((rest = cut(/(?:^|(?<=\s))(?:today|tonight|aaj|आज)(?:'s)?(?=\s|$)/iu)) !== null) return { from: day(now), to: day(now, 1), label: 'today', rest: squeeze(findWhen(`${rest} tomorrow`, now).rest) };
  const found = findWhen(text.replace(/\b(tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day)'s\b/gi, '$1'), now);
  if (!found.date) return null;
  const ahead = Math.round((day(found.date) - day(now)) / 864e5);
  return { from: day(found.date), to: day(found.date, 1), label: ahead === 1 ? 'tomorrow' : name(found.date), rest: found.rest };
}

const ASK_EVENTS = [
  new RegExp(`^(?:(?:what(?:'s| is| are| does)?|how(?:'s| is| does)|show(?: me)?|list|check|read|see|tell me(?: about)?)\\s+)?(?:(?:on|in)\\s+)?my\\s+(?:next\\s+|upcoming\\s+)?(?:google\\s+)?${THING}(?:\\s+(?:look(?:ing)?(?: like)?|for|on|like))?$`, 'i'),
  new RegExp(`^(?:do i have|have i got|any)(?:\\s+(?:any|an?))?\\s+(?:upcoming\\s+)?(?:${THING}|anything)(?:\\s+(?:on|planned|scheduled|coming up))*(?:\\s+(?:on|in|for))?(?:\\s+my\\s+calendar)?(?:\\s+(?:on|for))?$`, 'i'),
  new RegExp(`^(?:(?:ka|ki|ke|mera|meri|mere|mujhe|koi|kya|my|google)\\s+)+${THING}(?:\\s+(?:kya|kaisa|kab|hai|hain|dikhao|dikha|batao|bata|do))*$`, 'i'),
  new RegExp(`^${THING}(?:\\s+(?:kya|kaisa|hai|hain|dikhao|dikha|batao|bata|do))+$`, 'i'),
];
// These only make sense as calendar questions when a day is named.
const ASK_DAY = [
  /^(?:what do i have|what have i got|what(?:'s| is) (?:planned|scheduled|happening)|am i (?:free|busy|available)|kya main free hu+n?|main free hu+n? kya)(?:\s+(?:on|for|at))?$/i,
  new RegExp(`^(?:show(?: me)?\\s+|list\\s+|what are\\s+)?(?:the\\s+)?${THING}(?:\\s+(?:on|for))?$`, 'i'),
];
const ASK_NEXT = new RegExp(`^(?:when(?:'s| is| do i have)|what(?:'s| is))\\s+my\\s+(next\\s+)?(.*?)\\s*${MEET}s?$`, 'i');

const REMOVE = new RegExp(`^(?:cancel|delete|remove)\\s+(?=.*\\b(?:${MEET}s?|calendar)\\b)(.+)$`, 'i');
const MOVE = new RegExp(`^(?:move|reschedule|postpone|shift|change)\\s+(?=.*\\b(?:${MEET}s?|calendar)\\b)(.+)$`, 'i');
const REMOVE_HI = new RegExp(`^(?:mera|meri|mere)?\\s*(.*\\b${MEET}s?)\\s+(?:cancel|delete|hata)(?:\\s+(?:karo|kar do|kardo|do))?$`, 'i');

const ADD_TO = [
  /^(?:add|put|create|save|note|book|block)\s+(.+?)\s+(?:to|on|in|into)\s+(?:(?:my|the|google)\s+)*calendar\b\s*(.*)$/is,
  /^(?:(?:mere|my|google)\s+)*calendar\s+(?:mein|me|pe|par)\s+(.+?)\s+(?:add|daal|dal|daalo|dalo|likh|save)(?:\s+(?:karo|kar do|kardo|do))?()$/is,
  /^(.+?)\s+(?:(?:mere|my|google)\s+)*calendar\s+(?:mein|me|pe|par)\s+(?:add|daal|dal|daalo|dalo|likh|save)(?:\s+(?:karo|kar do|kardo|do))?()$/is,
];
const ADD_NEW = new RegExp(`^(?:add|create|schedule|set up|put)\\s+(?:(?:an?|new|calendar)\\s+)*(${MEET})\\b\\s*(.*)$`, 'is');

// "from 4 to 5 pm" and "for 2 hours" give the length.
function takeLength(text) {
  let m = text.match(/\b(?:from\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|till|until|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (m) {
    const at = (h, min, half) => (Number(h) % 12) * 60 + Number(min || 0) + (half.toLowerCase() === 'pm' ? 720 : 0);
    const end = at(m[4], m[5], m[6]);
    let half = m[3] || m[6];
    if (!m[3] && at(m[1], m[2], half) >= end) half = half.toLowerCase() === 'pm' ? 'am' : 'pm';
    const minutes = (end - at(m[1], m[2], half) + 1440) % 1440;
    return { rest: squeeze(text.replace(m[0], ` at ${m[1]}${m[2] ? `:${m[2]}` : ''} ${half} `)), minutes: minutes || 60 };
  }
  m = text.match(/\bfor\s+(?:(an?|one|half an?|\d{1,3}(?:\.5)?)\s*)(hours?|hrs?|minutes?|mins?)\b/i);
  if (!m) return { rest: text, minutes: 60 };
  const n = /^half/i.test(m[1]) ? 0.5 : Number(m[1]) || 1;
  return { rest: squeeze(text.replace(m[0], ' ')), minutes: Math.round(/^h/i.test(m[2]) ? n * 60 : n) };
}

function readAdd(short, now) {
  let title = null;
  for (const re of ADD_TO) { const m = short.match(re); if (m) { title = `${m[1]} ${m[2]}`; break; } }
  if (title === null) {
    const m = short.match(ADD_NEW);
    if (!m) return null;
    title = /^(?:called|named|titled|for|about|to|:)\s+(?!\d|an?\s+hour)/i.test(m[2]) ? m[2].replace(/^\S+\s+/, '') : `${m[1]} ${m[2]}`;
  }
  const { rest: untimed, minutes } = takeLength(squeeze(title));
  const { date, rest } = findWhen(untimed, now);
  const what = capital(strip(rest.replace(/^(?:an?|the|my)\s+/i, '').replace(/[\s,]+(?:on|at|for|from)$/i, '')));
  if (!what) return { type: 'ask', text: 'What should I add to your calendar? Say it with a day and time, like "add dentist to my calendar tomorrow at 5 pm".' };
  if (!date) return { type: 'ask', text: `When is "${what}"? Say it again with a day and time, like "add ${what} to my calendar tomorrow at 5 pm".` };
  return { type: 'action', connector: 'calendar', action: { kind: 'calendar_add', params: { title: what, when: date, minutes, alert: '30' } } };
}

const ASK_MAIL = /^(?:(?:do i have|have i got|show(?: me)?|check|read|list|see|get|any|what are|are there)\s+)*(?:(?:any|my|the|mera|meri|mere|koi|kya)\s+)*(?:(new|unread|latest|recent|naya|naye|nayi)\s+)?(?:e-?mails?|mails?|gmail|inbox)(?:\s+(?:in my inbox|aaya|aaye|aayi|hai|hain|kya|dikhao|dikha do|batao|check karo|check kar do))*$/i;
const MAIL_FROM = /^(?:(?:do i have|show(?: me)?|check|read|find|list|any|get)\s+)*(?:(?:any|my|the|an?)\s+)*(new|unread|latest|recent)?\s*(?:e-?mails?|mails?)\s+from\s+(.{2,60})$/i;
const DID_MAIL = /^(?:did|has)\s+(.{2,60}?)\s+(?:e-?mail(?:ed)?|mail(?:ed)?)\s+me$/i;
const MAIL_FIND = /^(?:search|find|look)\s+(?:(?:in|through)\s+)?(?:my\s+)?(?:gmail|e-?mails?|inbox|mails?)\s+(?:for|about)\s+(.{2,120})$/i;
const SEND = [
  /^(?:send\s+|write\s+)?(?:an?\s+)?(?:e-?mail|mail)\s+(?:to\s+)?(?<to>[^:]{1,120}?)(?:\s+(?:about|with (?:the )?subject)\s+(?<about>.{1,200}?))?\s*(?:\s(?:saying|that says|that|ki)(?:\s*:)?\s+|\s*:\s+)(?<body>.+)$/is,
  /^(?:send|write)\s+(?<to>\S{1,120})\s+an?\s+(?:e-?mail|mail)(?:\s+(?:about|with (?:the )?subject)\s+(?<about>.{1,200}?))?\s*(?:\s(?:saying|that says|that)(?:\s*:)?\s+|\s*:\s+)(?<body>.+)$/is,
  /^(?<to>\S+)\s+ko\s+(?:e-?mail|mail)\s+(?:karo|kar do|bhejo|bhej do)\s+(?:ki\s+)?(?<body>.+)$/is,
];

function readMail(text, short) {
  for (const re of SEND) {
    const m = text.match(re);
    if (!m) continue;
    const to = strip(m.groups.to);
    if (!isAddress(to)) {
      if (to.split(' ').length > 3 || !/\s(?:saying|that says|that|ki)\s/i.test(text)) return null;
      return { type: 'ask', text: `What is ${to}'s email address? Say it like "email name@example.com saying ...".` };
    }
    return { type: 'action', connector: 'mail', action: { kind: 'mail_send', params: { to, subject: capital(strip(m.groups.about ?? '')), body: strip(m.groups.body) } } };
  }
  const read = (query, label) => ({ type: 'read', connector: 'mail', query, label });
  const safe = (s) => strip(s).replace(/["(){}\\]/g, ' ').trim();
  let m;
  if ((m = short.match(MAIL_FROM) || (short.match(DID_MAIL) && [null, '', short.match(DID_MAIL)[1]]))) {
    return read(`from:(${safe(m[2])})${/new|unread/i.test(m[1] ?? '') ? ' is:unread' : ''}`, `from ${strip(m[2])}`);
  }
  if ((m = short.match(MAIL_FIND))) return read(`"${safe(m[1])}"`, `about "${strip(m[1])}"`);
  if ((m = short.match(ASK_MAIL))) {
    const unread = /new|unread|nay/i.test(m[1] ?? '');
    return read(unread ? 'in:inbox is:unread' : 'in:inbox', unread ? 'unread' : 'latest');
  }
  return null;
}

export function readConnectorCommand(input, now = new Date()) {
  const text = String(input).trim().replace(/[’‘]/g, "'").replace(POLITE, '').trim();
  const short = squeeze(text.replace(TAIL, ''));
  if (!short || text.length > 20000) return null;

  const mail = readMail(text, short);
  if (mail) return mail;
  if (short.length > 400) return null;

  const add = readAdd(short, now);
  if (add) return add;

  const events = (range, extra = {}) => ({ type: 'read', connector: 'calendar', words: [], ...range, ...extra });
  const soon = { from: now, to: day(now, 60), label: 'the next 60 days' };
  let m;
  if ((m = short.match(MOVE))) {
    // In "move dentist to 6 pm tomorrow" the time is where it goes, not where it is.
    const split = m[1].match(/^(.*\S)\s+(?:to|for|till|until)\s+(.+)$/i);
    const goal = split && findWhen(split[2], now).date;
    const what = goal ? split[1] : m[1];
    const range = takeRange(what, now);
    return events(range ?? soon, { words: keywords(range ? range.rest : what), change: 'move', goal: goal || null });
  }
  if ((m = short.match(REMOVE) || short.match(REMOVE_HI))) {
    const range = takeRange(m[1].replace(/\s+(?:from|on|in)\s+(?:my\s+|the\s+)?calendar$/i, ''), now);
    return events(range ?? soon, { words: keywords(range ? range.rest : m[1].replace(/\bfrom\b/i, ' ')), change: 'delete' });
  }
  if ((m = short.match(ASK_NEXT)) && !takeRange(short, now)) return events(soon, { words: keywords(m[2]), next: true });

  const whole = short.replace(/\?/g, '').replace(/\bmy (?:day|(?=week\b))/i, (m) => (/day/i.test(m) ? 'my schedule today' : 'my schedule this '));
  const range = takeRange(whole, now);
  const asked = strip((range ? range.rest : whole).replace(/[?,]/g, ' ').replace(/\s+(?:on|for|at|in)$/i, ''));
  if (ASK_EVENTS.some((re) => re.test(asked)) || (range && ASK_DAY.some((re) => re.test(asked)))) return events(range ?? { from: now, to: day(now, 7), label: 'the next 7 days' });

  // With the calendar connected, a reminder is saved there, so it alerts on every device.
  const other = readCommand(input, now);
  if (other.type === 'action' && other.action.kind === 'reminder' && other.action.params.via !== 'alarm' && !other.action.params.repeat) {
    return { type: 'action', connector: 'calendar', optional: true, action: { kind: 'calendar_add', params: { title: capital(other.action.params.title), when: other.action.params.when, minutes: 15, alert: '0' } } };
  }
  return null;
}
