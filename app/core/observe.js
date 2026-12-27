// What XO notices in the history saved on this device. It counts, and it never bluffs:
// every observation carries the evidence it rests on. It only reads, and it only suggests
// a sentence the person could say. See docs/insight.md.

import { APPS } from './apps.js';
import { readBulletin } from './bulletins.js';
import { readLookup } from './lookup.js';

const DAY = 864e5;
const LOOK_BACK = 28;
const PLACES = { youtube: 'YouTube', maps: 'Google Maps', spotify: 'Spotify', amazon: 'Amazon', flipkart: 'Flipkart' };

// Things a person may not want repeated back to them. XO leaves these out of everything it notices.
const PRIVATE = /\b(?:health|doctors?|hospital|clinic|pregnan\w*|period|abortion|contracepti\w*|condoms?|hiv|std|sex\w*|porn\w*|gay|lesbian|trans(?:gender)?|depress\w*|anxi\w*|suicid\w*|therap\w*|medicines?|tablets for|symptoms?|cancer|disease|diabetes|loans?|debt|emi|salary|bankrupt\w*|divorce\w*|affair|dating|tinder|bumble|breakup|lawyer|police|bail|religio\w*|caste|vote|weight loss|alcohol|drugs?|dawai|bimari|ilaaj|karz|talaq|shaadi)\b|दवा|डॉक्टर|अस्पताल|बीमारी|गर्भ|कर्ज|लोन|तलाक|शादी|डिप्रेशन/iu;
export const isPrivate = (text) => PRIVATE.test(String(text));

const dayOf = (date) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / DAY);
const minuteOf = (date) => date.getHours() * 60 + date.getMinutes();
const gap = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };
const same = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const count = (n, thing) => `${n} ${thing}${n === 1 ? '' : 's'}`;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const clock = (minute) => { const m = ((Math.round(minute) % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

// One thing the person did: what it is called, how XO says it, and the words that do it again.
function readLog({ kind, params: p }) {
  if (!p) return null;
  if (kind === 'open_app' && Object.hasOwn(APPS, p.app ?? '')) return APPS[p.app].money ? null : { key: `open:${p.app}`, did: `opened ${APPS[p.app].name}`, noun: APPS[p.app].name, say: `open ${APPS[p.app].name}` };
  if (kind === 'search' && p.query) return { key: `search:${p.place}:${same(p.query)}`, did: `searched ${PLACES[p.place] ?? 'Google'} for "${p.query}"`, noun: `"${p.query}"`, say: `search ${p.place || 'google'} for ${p.query}`, query: p.query };
  if (kind === 'call' && p.to) return { key: `call:${same(p.to)}`, did: `called ${p.to}`, noun: `calling ${p.to}`, say: `call ${p.to}`, person: p.to };
  if (kind === 'whatsapp' && p.to) return { key: `message:${same(p.to)}`, did: `wrote to ${p.to}`, noun: `writing to ${p.to}`, person: p.to };
  if (kind === 'hand_off' && Object.hasOwn(APPS, p.app ?? '')) return { key: `open:${p.app}`, did: `went to ${APPS[p.app].name}`, noun: APPS[p.app].name, say: `open ${APPS[p.app].name}` };
  return null;
}
function readSaid(text) {
  const look = readLookup(text);
  if (look?.kind === 'weather') return { key: 'weather', did: 'asked about the weather', noun: 'the weather', say: 'weather today' };
  const news = readBulletin(text);
  if (news?.kind === 'news') return { key: `news:${same(news.topic)}`, did: `asked for ${news.topic ? `${news.topic} ` : ''}news`, noun: `${news.topic ? `${news.topic} ` : 'the '}news`, say: news.topic ? `${news.topic} news` : 'news' };
  if (/^(?:(?:show|show me) )?my tasks$/i.test(text.trim())) return { key: 'tasks', did: 'looked at your tasks', noun: 'your tasks', say: 'show my tasks' };
  return null;
}

// Everything that was really done, oldest first. Refused and failed requests do not count.
export function moments({ log = [], messages = [] }, now = new Date()) {
  const from = now.getTime() - LOOK_BACK * DAY;
  const list = [];
  const add = (at, found, words) => {
    const date = new Date(at);
    if (found && !isPrivate(words) && date.getTime() >= from && date <= now) list.push({ ...found, at: date, day: dayOf(date), minute: minuteOf(date) });
  };
  for (const row of log) if (row.worked && row.decision !== 'refused') { const found = readLog(row); add(row.at, found, `${found?.query ?? ''} ${found?.person ?? ''}`); }
  for (const row of messages) if (row.role === 'user' && row.content?.length < 160) add(row.at, readSaid(row.content), row.content);
  return list.sort((a, b) => a.at - b.at);
}

const group = (list, by) => { const map = new Map(); for (const x of list) { const k = by(x); map.set(k, [...(map.get(k) ?? []), x]); } return map; };
const days = (list) => new Set(list.map((m) => m.day)).size;

// The chance of seeing something on n or more of `of` days, when each day has chance p.
function luck(n, of, p) {
  let total = 0;
  for (let k = n; k <= of; k += 1) {
    let ways = 1;
    for (let i = 1; i <= k; i += 1) ways = (ways * (of - k + i)) / i;
    total += ways * p ** k * (1 - p) ** (of - k);
  }
  return total;
}

// Things done around the same time on many days. Someone who uses many things often will hit the
// same hour by luck, so a habit counts only when luck explains it less than 1 time in 20,
// after allowing for every thing, window and weekday that was tried.
export function habits(list, now = new Date()) {
  if (!list.length) return [];
  const today = dayOf(now);
  const watched = Math.min(LOOK_BACK, today - list[0].day + 1);
  const found = [];
  const byKey = [...group(list, (m) => m.key)].filter(([, all]) => days(all) >= 3);
  for (const [key, all] of byKey) {
    const byLuck = 1 - (1 - 2 / 16) ** (all.length / watched); // a two-hour window out of 16 waking hours
    let best = null;
    const consider = (some, near, of, dayName) => {
      const n = days(near);
      const tried = byKey.length * 8 * (dayName ? 7 : 1);
      const enough = n >= 3 && n / of >= (dayName ? 0.6 : 0.4) && luck(n, of, byLuck) * tried < 0.05;
      if (!enough || near.length < some.length / 2 || (best && best.n >= n)) return;
      const middle = near[0].minute;
      const offsets = near.map((m) => ((m.minute - middle + 2160) % 1440) - 720).sort((a, b) => a - b);
      best = { key, n, of, dayName, centre: (middle + offsets[Math.floor(offsets.length / 2)] + 1440) % 1440, from: middle + offsets[0], to: middle + offsets.at(-1), last: near.at(-1), all: some };
    };
    const around = (some, minute) => some.filter((m) => gap(m.minute, minute) <= 60);
    for (const m of all) consider(all, around(all, m.minute), watched, '');
    if (!best) {
      for (const [weekday, some] of group(all, (m) => m.at.getDay())) {
        const weeks = Math.min(5, Math.floor((today - list[0].day) / 7) + 1);
        for (const m of some) consider(some, around(some, m.minute), weeks, WEEKDAYS[weekday]);
      }
    }
    if (best) found.push(best);
  }
  return found.sort((a, b) => b.n / b.of - a.n / a.of || b.n - a.n);
}

const between = (h) => (Math.round(h.from) === Math.round(h.to) ? `around ${clock(h.from)}` : `between ${clock(h.from)} and ${clock(h.to)}`);
const proof = (h) => `You ${h.last.did} on ${h.n} of the last ${h.of} ${h.dayName ? `${h.dayName}s` : 'days'}, ${between(h)}.`;

const habitNote = (h) => ({ id: `habit:${h.key}`, kind: 'habit', text: `${h.last.noun[0].toUpperCase()}${h.last.noun.slice(1)}: ${h.dayName ? `a ${h.dayName} thing` : 'a daily thing'}, around ${clock(Math.round(h.centre / 15) * 15)}.`, because: proof(h), ask: null, searched: Boolean(h.last.query) });

// The habits that belong to this hour and have not happened yet today.
export function dueNow(list, now = new Date()) {
  const today = dayOf(now);
  return habits(list, now).filter((h) => h.last.say && (!h.dayName || WEEKDAYS[now.getDay()] === h.dayName) && gap(h.centre, minuteOf(now)) <= 60 && !list.some((m) => m.key === h.key && m.day === today && gap(m.minute, h.centre) <= 90));
}

// What usually comes next: B within ten minutes of A.
export function pairs(list) {
  const found = [];
  const next = new Map();
  for (let i = 0; i + 1 < list.length; i += 1) {
    const [a, b] = [list[i], list[i + 1]];
    if (a.key === b.key || !a.say || !b.say || a.query || b.query || b.at - a.at > 6e5) continue;
    const k = `${a.key}>${b.key}`;
    next.set(k, [...(next.get(k) ?? []), { a, b, day: b.day }]);
  }
  for (const [key, both] of next) {
    const { a, b } = both.at(-1);
    const n = days(both);
    const of = days(list.filter((m) => m.key === a.key));
    if (n >= 3 && n / of >= 0.6) found.push({ key, a, b, n, of });
  }
  return found.sort((x, y) => y.n - x.n);
}
const pairProof = (p) => `On ${p.n} of the ${count(p.of, 'day')} you ${p.a.did}, you ${p.b.did} within ten minutes.`;

// The remark for right after something was done.
export function nextNote(list, now = new Date()) {
  const last = list.at(-1);
  if (!last || now - last.at > 6e5) return null;
  const p = pairs(list.slice(0, -1)).find((x) => x.a.key === last.key);
  return p ? { id: `next:${p.key}`, kind: 'next', text: `${p.b.noun[0].toUpperCase()}${p.b.noun.slice(1)} next, if today is like the others.`, because: pairProof(p), ask: { label: sayLabel(p.b.say), say: p.b.say } } : null;
}
const sayLabel = (say) => say[0].toUpperCase() + say.slice(1);

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DATED = [new RegExp(`^(.+?)\\s+(?:is |are |hai )?(?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}\\b,?\\s*(\\d{4})?`, 'i'), new RegExp(`^(.+?)\\s+(?:is |are |hai )?(?:on )?${MONTH} (\\d{1,2})(?:st|nd|rd|th)?\\b,?\\s*(\\d{4})?`, 'i')];

// Dates in what the person asked XO to remember: "my sister's birthday is 3 January".
export function comingUp(facts, now = new Date()) {
  const found = [];
  for (const fact of facts) {
    if (isPrivate(fact)) continue;
    const m = String(fact).match(DATED[0]) ?? String(fact).match(DATED[1]);
    if (!m) continue;
    const dayFirst = /^\d/.test(m[2]);
    const month = MONTHS.indexOf((dayFirst ? m[3] : m[2]).slice(0, 3).toLowerCase());
    const d = Number(dayFirst ? m[2] : m[3]);
    const yearly = /birthday|anniversary|janam ?din/i.test(m[1]);
    const date = new Date(!yearly && m[4] ? Number(m[4]) : now.getFullYear(), month, d);
    if (date.getDate() !== d) continue;
    if (dayOf(date) < dayOf(now) && (yearly || !m[4])) date.setFullYear(date.getFullYear() + 1);
    const left = dayOf(date) - dayOf(now);
    if (left < 0 || left > 3) continue;
    const mine = m[1].replace(/^(?:my|meri|mera|mere)\s+/i, '');
    const what = mine === m[1] ? m[1] : `your ${mine}`;
    const when = left === 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`;
    const who = /birthday/i.test(mine) && mine.match(/^(\S+?)(?:'s|’s| ka| ki)\s+(?:birthday|janam ?din)/i)?.[1];
    const say = who ? `write a birthday message for ${mine === m[1] ? '' : 'my '}${who}` : null;
    found.push({ id: `date:${same(fact)}:${date.getFullYear()}`, kind: 'date', left, text: `${what[0].toUpperCase()}${what.slice(1)}${/\s(?:is|are|due|hai|starts?|ends?)$/i.test(what) ? ':' : ' is'} ${when}.${left && yearly ? ' Early looks thoughtful. Late looks like you forgot.' : ''}`, because: `You asked me to remember: "${fact}".`, ask: say && { label: 'Write the message', say } });
  }
  return found.sort((a, b) => a.left - b.left);
}

// Tasks that wait while newer ones get done, and tasks that keep coming back.
export function taskNotes(tasks, now = new Date()) {
  const found = [];
  const fine = tasks.filter((t) => !isPrivate(t.title));
  const age = (t) => Math.floor((now - new Date(t.at)) / DAY);
  for (const t of fine.filter((x) => !x.done && !x.when && age(x) >= 7)) {
    const passed = fine.filter((x) => x.done && x.at > t.at).length;
    if (passed < 2) continue;
    found.push({ id: `waiting:${t.id}`, kind: 'waiting', weight: age(t), text: `"${t.title}" keeps getting stepped over. My guess: it is too big, or you don't want to do it.`, because: `It has waited ${count(age(t), 'day')}. You added and finished ${count(passed, 'newer task')} in that time.`, ask: { label: 'Remind me tomorrow', say: `remind me to ${t.title} tomorrow at 10 am` } });
  }
  found.sort((a, b) => b.weight - a.weight);
  for (const [name, some] of group(fine, (t) => same(t.title))) {
    if (!name || days(some.map((t) => ({ day: dayOf(new Date(t.at)) }))) < 3) continue;
    const last = some.at(-1);
    const weekday = [...group(some, (t) => new Date(t.at).getDay())].sort((a, b) => b[1].length - a[1].length)[0][0];
    found.push({ id: `again:${name}`, kind: 'repeat', text: `"${last.title}" is not a task. It is a routine wearing a disguise.`, because: `You have added it ${some.length} times.`, ask: { label: 'Remind me every week', say: `remind me to ${last.title} every ${WEEKDAYS[weekday].toLowerCase()} at 10 am` } });
  }
  return found;
}

function people(list) {
  const written = list.filter((m) => m.person);
  const [top] = [...group(written, (m) => same(m.person))].sort((a, b) => b[1].length - a[1].length);
  if (!top || top[1].length < 4 || top[1].length < written.length / 2) return [];
  const name = top[1].at(-1).person;
  return [{ id: `person:${top[0]}`, kind: 'person', text: `When you reach for someone, it is usually ${name}.`, because: `${top[1].length} of your last ${written.length} messages and calls through me went to ${name}.`, ask: null }];
}
function searches(list) {
  return [...group(list.filter((m) => m.query), (m) => m.key)].filter(([, some]) => days(some) >= 3).map(([key, some]) => ({ id: `search:${key}`, kind: 'search', searched: true, text: `You keep searching for "${some.at(-1).query}". Either the answers are poor, or the question is.`, because: `You searched for it on ${days(some)} different days.`, ask: { label: 'Ask ChatGPT instead', say: `ask chatgpt about ${some.at(-1).query}` } }));
}
const pairNotes = (list, skills) => pairs(list).filter((p) => !skills.some((s) => s.steps.some((x) => same(x) === same(p.a.say)) && s.steps.some((x) => same(x) === same(p.b.say)))).slice(0, 1).map((p) => ({ id: `pair:${p.key}`, kind: 'pair', text: `${p.a.noun}, then ${p.b.noun}. You could do both with one word.`.replace(/^./, (c) => c.toUpperCase()), because: pairProof(p), ask: { label: 'Make it one word', say: `When I say quick round, ${p.a.say}, ${p.b.say}` } }));

// Everything XO can honestly say now, most useful first. For when the person asks.
export function report(trail, now = new Date()) {
  const list = moments(trail, now);
  const shown = [...comingUp(trail.facts ?? [], now), ...taskNotes(trail.tasks ?? [], now).slice(0, 2), ...habits(list, now).slice(0, 2).map(habitNote), ...pairNotes(list, trail.skills ?? []), ...people(list), ...searches(list)];
  // A search that is also a habit would otherwise be said twice.
  return shown.filter((n, i) => !(n.kind === 'search' && shown.slice(0, i).some((x) => x.id === `habit:${n.id.slice(7)}`))).slice(0, 5);
}

// The one remark worth making unasked, or null. `seen` holds { [id]: { shown, closed } } in milliseconds.
export function openingNote(trail, seen = {}, now = new Date()) {
  const list = moments(trail, now);
  const due = dueNow(list, now).filter((h) => !h.last.query).map((h) => ({ id: `now:${h.key}`, kind: 'now', text: `It is about your time for ${h.last.noun}.`, because: proof(h), ask: { label: sayLabel(h.last.say), say: h.last.say } }));
  const all = [...comingUp(trail.facts ?? [], now), ...due, ...taskNotes(trail.tasks ?? [], now), ...pairNotes(list, trail.skills ?? [])];
  return all.find((n) => mayShow(n, seen, now)) ?? null;
}

const UNASKED_GAP = 3 * 36e5;
export function mayShow(note, seen, now = new Date()) {
  const mine = seen[note.id] ?? {};
  if (mine.closed && now - mine.closed < 30 * DAY) return false;
  if (note.kind === 'next') return true;
  if (Object.values(seen).some((s) => s.shown && now - s.shown < UNASKED_GAP)) return false;
  if (!mine.shown) return true;
  return ['waiting', 'repeat', 'pair'].includes(note.kind) ? now - mine.shown >= 7 * DAY : dayOf(new Date(mine.shown)) !== dayOf(now);
}
