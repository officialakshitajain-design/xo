// The personal part of the daily newspaper: what is planned, from XO's own records.
// It also reads a pasted schedule, one plan on each line.

import { findWhen } from './when.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DATE = '(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+\\d{1,2}(?:st|nd|rd|th)?|(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tomorrow|aaj|kal|parso)';
const CLOCK = /\b\d{1,2}(?::\d\d)?\s*(?:am|pm|baje)\b|\b\d{1,2}:\d\d\b|\b(?:noon|midnight|morning|afternoon|evening|night|tonight|subah|dopahar|shaam|raat)\b/i;

export const dayStart = (at) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
export const dayKey = (at) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Dates are read the Indian way round: 5/1 is 5 January.
const wordy = (text) => text
  .replace(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, (all, y, m, d) => (MONTHS[m - 1] ? `${Number(d)} ${MONTHS[m - 1]} ${y}` : all))
  .replace(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4}|\d{2})\b/g, (all, d, m, y) => (MONTHS[m - 1] ? `${Number(d)} ${MONTHS[m - 1]} ${y.length === 2 ? `20${y}` : y}` : all))
  .replace(/\b(\d{1,2})\/(\d{1,2})\b/g, (all, d, m) => (MONTHS[m - 1] ? `${Number(d)} ${MONTHS[m - 1]}` : all));

export function readPlan(line, now = new Date()) {
  const plain = String(line).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/^\s*(?:[-*•–]|\d{1,2}[.)](?=\s))\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!plain) return null;
  let text = wordy(plain);
  // A year is kept apart, because a plan for a past or far year must not land in this one.
  const year = text.match(new RegExp(`${DATE},?\\s+(20\\d\\d)\\b`, 'i'))?.[1];
  if (year) text = text.replace(new RegExp(`(${DATE}),?\\s+20\\d\\d\\b`, 'i'), '$1');
  text = text.replace(new RegExp(`(^|\\s)(${DATE})\\s*(?::(?!\\d)|[|,–—]|-(?=\\s))`, 'ig'), '$1$2 ').replace(/\s+/g, ' ').trim();
  // "18:00" and "6 pm:" need a little help to be read as times.
  text = text.replace(/(?<!\bat )\b([01]?\d|2[0-3]):([0-5]\d)\b(?!\s*(?:am|pm))/gi, 'at $1:$2').replace(/\b(am|pm)\s*[:|,–—-]\s*/gi, '$1 ').trim();
  const start = dayStart(now);
  // Read from the first moment of the day, so a plan for earlier today is still today's plan.
  const { date, rest } = findWhen(text, start);
  if (!date || !new RegExp(`(?:^|[^\\p{L}])${DATE}(?![\\p{L}])`, 'iu').test(text)) return { title: plain, when: null, allDay: false };
  if (year) date.setFullYear(Number(year));
  const title = rest.replace(/^[\s:|,–—-]+|[\s:|,–—-]+$/g, '').trim();
  return { title: title || plain, when: date.toISOString(), allDay: !CLOCK.test(text) };
}

export const readPlans = (text, now = new Date()) => String(text).split(/\n|;/).map((line) => readPlan(line, now)).filter(Boolean).slice(0, 200);

// `waiting` is what XO's Android app will notify about. In a browser it is null.
// `posts` comes from plannedPosts() in posts.js.
export function gatherPlans({ tasks = [], log = [], waiting = null, posts = [] }, now = new Date()) {
  const all = [];
  for (const t of tasks) {
    if (t.done) continue;
    const read = t.when ? t : { ...readPlan(t.title, new Date(t.at)), title: t.title };
    all.push({ title: read.title, when: read.when ?? null, allDay: Boolean(read.allDay), from: 'Tasks' });
  }
  for (const l of log) {
    if (l.decision === 'refused' || !l.worked || !l.params?.when || !['reminder', 'whatsapp'].includes(l.kind)) continue;
    if (waiting && (l.kind === 'whatsapp' || l.params.via === 'phone')) continue; // the phone's own list is more exact
    all.push({ title: l.kind === 'whatsapp' ? `WhatsApp${l.params.to ? ` to ${l.params.to}` : ''}: ${l.params.message}` : l.params.title, when: l.params.when, allDay: false, from: l.kind === 'whatsapp' ? 'Timed message' : 'Reminder' });
  }
  for (const w of waiting ?? []) all.push({ title: w.type === 'whatsapp' ? `WhatsApp to ${w.title}` : w.title, when: new Date(w.at).toISOString(), allDay: false, from: w.type === 'whatsapp' ? 'Timed message' : 'Reminder' });
  for (const p of posts) all.push({ title: `Instagram: ${p.title}`, when: p.when, allDay: false, from: { scheduled: 'Scheduled in Instagram', queued: 'Scheduled by XO' }[p.state] ?? 'Planned post' });

  const seen = new Set();
  const plans = all.filter((p) => { const key = `${p.title.toLowerCase()}|${p.when}`; return !seen.has(key) && seen.add(key); })
    .sort((a, b) => String(a.when).localeCompare(String(b.when)));
  const today = dayStart(now);
  const day = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
  const within = (p, from, to) => p.when && new Date(p.when) >= from && new Date(p.when) < to;
  return {
    today: plans.filter((p) => within(p, today, day(1))),
    week: plans.filter((p) => within(p, day(1), day(8))),
    later: plans.filter((p) => p.when && new Date(p.when) >= day(8)).length,
    // Only a task can be late: XO cannot see whether a reminder was dealt with.
    late: plans.filter((p) => p.from === 'Tasks' && p.when && new Date(p.when) < today),
    open: plans.filter((p) => !p.when),
  };
}

export const asksForPaper = (input) => /^(?:(?:show|open|read|give|make|see|bring)(?: me)? )?(?:(?:my|the|today's|todays|aaj ka|mera|daily|morning|xo) )*(?:news ?paper|daily paper|morning paper|paper|akh?bar|अखबार|अख़बार|briefing|daily brief|morning brief)(?: (?:today|for today|please|dikhao|dikha do|batao|padho|kholo|दिखाओ))*$/iu
  .test(String(input).replace(/’/g, "'").replace(/[\s.!?।]+$/u, '').replace(/^(?:(?:hey|ok) )?xo[\s,]+/i, '').trim());
