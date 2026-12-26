// Finds a date and time in a sentence, in English, Hinglish or simple Hindi.
// Returns { date, rest }: the date (or null) and the sentence without those words.

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const START = '(?:^|(?<=[\\s,]))';
const END = '(?=$|[\\s,.!?।])';
const rx = (body) => new RegExp(START + body + END, 'iu');

const RELATIVE = [
  rx('(?:in|after)\\s+(\\d{1,3})\\s*(minutes?|mins?|hours?|hrs?|days?)'),
  rx('(\\d{1,3})\\s*(minutes?|mins?|minat|ghante|ghanta|hours?|din|मिनट|घंटे|घंटा|दिन)\\s+(?:baad|mein|me|बाद|में)'),
];
const TODAY = rx('(?:today|tonight|aaj|आज)');
const TOMORROW = rx('(?:tomorrow|tmrw|kal|कल)');
const DAY_AFTER = rx('(?:day after tomorrow|parso|parson|परसों)');
const WEEKDAY = rx(`(?:on\\s+|next\\s+)?(${DAYS.join('|')})`);
const DAY_MONTH = rx(`(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join('|')})[a-z]*`);
const MONTH_DAY = rx(`(?:on\\s+)?(${MONTHS.join('|')})[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?`);
const DAY_ONLY = rx('(?:on\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)|(\\d{1,2})\\s+(?:tarikh|tareekh|तारीख)(?:\\s+(?:ko|को))?)');
const PART = rx('(?:in the\\s+)?(morning|afternoon|evening|night|subah|savere|dopahar|shaam|sham|raat|सुबह|दोपहर|शाम|रात)(?:\\s+(?:ko|me|mein|को|में))?');
const CLOCK = [
  rx('(?:(?:at|by|around|about|before)\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)'),
  rx('(?:(?:at|by|around|about|before)\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:baje|बजे)()'),
  rx('(?:at|by|around|before)\\s+(\\d{1,2})(?:[:.](\\d{2}))?()'),
  rx('(\\d{1,2}):(\\d{2})()'),
];

const DEFAULT_HOUR = { morning: 9, afternoon: 14, evening: 18, night: 21 };

function partOfDay(word) {
  const w = word.toLowerCase();
  if (/morning|subah|savere|सुबह/.test(w)) return 'morning';
  if (/afternoon|dopahar|दोपहर/.test(w)) return 'afternoon';
  if (/evening|sha+m|शाम/.test(w)) return 'evening';
  return 'night';
}

// "every day", "har roz" and the like, for reminders that come back. The rest still holds the time.
const REPEATS = [
  ['weekdays', rx('(?:(?:on\\s+)?(?:every\\s+)?(?:weekdays?|working days?)|monday to friday)')],
  ['daily', rx('(?:every\\s*day|daily|each day|har\\s*(?:roz|din)|ro[zj]\\s*(?:ro[zj])?|हर रोज़?|हर दिन|रोज़?|every\\s+(?=morning|evening|night|afternoon))')],
  ['monthly', rx('(?:every month|monthly|har mahine|हर महीने)')],
  ['yearly', rx('(?:every year|yearly|har saal|हर साल)')],
  ['weekly', rx('(?:every week|weekly|har hafte|हर हफ़्ते)')],
];
export function takeRepeat(text) {
  const named = text.match(rx(`(?:every|each|har)\\s+(${DAYS.join('|')})`));
  if (named) return { repeat: 'weekly', rest: text.replace(named[0], named[1]) };
  for (const [repeat, re] of REPEATS) if (re.test(text)) return { repeat, rest: text.replace(re, ' ').replace(/\s+/g, ' ').trim() };
  return { repeat: '', rest: text };
}

export function findWhen(text, now = new Date()) {
  let rest = ` ${text} `.replace(/\s+/g, ' ').trim();
  const take = (re) => {
    const m = rest.match(re);
    if (m) rest = (rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
    return m;
  };

  for (const re of RELATIVE) {
    const m = take(re);
    if (!m) continue;
    const n = Number(m[1]);
    const unit = m[2].toLowerCase();
    const minutes = /^(d|दिन)/.test(unit) ? n * 1440 : /^(h|g|घ)/.test(unit) ? n * 60 : n;
    return { date: new Date(now.getTime() + minutes * 60000), rest };
  }

  const isTonight = /\btonight\b/i.test(rest);
  let day = null;
  let m;
  if (take(DAY_AFTER)) day = 2;
  else if (take(TOMORROW)) day = 1;
  else if (take(TODAY)) day = 0;

  let base = null;
  if (day !== null) {
    base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
  } else if ((m = take(DAY_MONTH)) || (m = take(MONTH_DAY))) {
    const dayFirst = /^\d/.test(m[1]);
    const d = Number(dayFirst ? m[1] : m[2]);
    const month = MONTHS.indexOf((dayFirst ? m[2] : m[1]).toLowerCase());
    base = new Date(now.getFullYear(), month, d);
    if (base.getDate() !== d) return { date: null, rest: text.trim() };
    if (base < new Date(now.getFullYear(), now.getMonth(), now.getDate())) base.setFullYear(now.getFullYear() + 1);
  } else if ((m = take(WEEKDAY))) {
    const ahead = (DAYS.indexOf(m[1].toLowerCase()) - now.getDay() + 7) % 7 || 7;
    base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
  } else if ((m = take(DAY_ONLY))) {
    const d = Number(m[1] ?? m[2]);
    base = new Date(now.getFullYear(), now.getMonth(), d);
    if (d <= now.getDate()) base = new Date(now.getFullYear(), now.getMonth() + 1, d);
    if (base.getDate() !== d) return { date: null, rest: text.trim() };
  }

  let part = null;
  if ((m = take(PART))) part = partOfDay(m[1]);
  else if (isTonight) part = 'night';

  // Noon and midnight are clock times. Midnight means the one that ends that day.
  if ((m = take(rx('(?:at\\s+|by\\s+|before\\s+)?(noon|midnight)')))) {
    const midnight = m[1].toLowerCase() === 'midnight';
    const day0 = base ?? new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const date = new Date(day0.getFullYear(), day0.getMonth(), day0.getDate() + (midnight ? 1 : 0), midnight ? 0 : 12);
    if (!base && date <= now) date.setDate(date.getDate() + 1);
    return date > now ? { date, rest } : { date: null, rest: text.trim() };
  }

  let clock = null;
  for (const re of CLOCK) if ((clock = take(re))) break;

  if (!clock && !part) {
    if (!base) return { date: null, rest: text.trim() };
    base.setHours(9, 0, 0, 0);
    if (base <= now) return { date: null, rest: text.trim() };
    return { date: base, rest };
  }

  let hour = clock ? Number(clock[1]) : DEFAULT_HOUR[part];
  const minute = clock ? Number(clock[2] || 0) : 0;
  if (hour > 23 || minute > 59) return { date: null, rest: text.trim() };
  const suffix = clock ? (clock[3] || '').toLowerCase() : '';
  let certain = !clock || hour > 12 || hour === 0;
  if (suffix) {
    if (hour > 12) return { date: null, rest: text.trim() };
    hour = (hour % 12) + (suffix.startsWith('p') ? 12 : 0);
    certain = true;
  } else if (clock && part && hour <= 12) {
    if (part === 'morning') hour = hour % 12;
    else if (part === 'night' && (hour === 12 || hour < 5)) hour = hour % 12; // 12 or 2 at night
    else hour = (hour % 12) + 12;
    certain = true;
  }

  const at = (h, addDays = 0) => {
    const d = base ? new Date(base) : new Date(now.getFullYear(), now.getMonth(), now.getDate());
    d.setDate(d.getDate() + addDays);
    d.setHours(h, minute, 0, 0);
    return d;
  };
  // "raat 12 baje" and "raat 1 baje" mean the night that follows that day.
  if (part === 'night' && hour < 5) return { date: at(hour, 1), rest };
  if (!certain && hour >= 1 && hour <= 12) {
    // A bare "at 6": take the usual meaning; the permission card shows the full time to check.
    const morning = hour % 12;
    const evening = morning + 12;
    if (base && day !== 0) hour = hour <= 6 || hour === 12 ? evening : morning;
    else {
      const options = [at(morning), at(evening), at(morning, 1), at(evening, 1)];
      const next = options.find((d) => d > now && (d.getHours() >= 6));
      return { date: day === 0 && next.getDate() !== now.getDate() ? null : next, rest };
    }
  }
  let date = at(hour);
  if (!base && date <= now) date = at(hour, 1);
  if (date <= now) return { date: null, rest: text.trim() };
  return { date, rest };
}
