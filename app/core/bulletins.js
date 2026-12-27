// Understands requests for news, warnings and history, and words the answers.
// The words matter: a failed check must never sound like "all clear".

import { AREAS } from './areas.js';
import { isSerious, sortWarnings } from './warnings.js';

const tidy = (s) => String(s).replace(/’/g, "'").replace(/\s+/g, ' ').replace(/[\s.!?।]+$/u, '').replace(/^(?:(?:hey|ok|okay|hi)\s+)?xo\b[\s,:]*/i, '').replace(/^(?:please|can you|could you)\s+/i, '').trim();

const NEWS_WORD = "(?:news|headlines|khabar(?:ein|en|e)?|samachar|खबर(?:ें)?|ख़बर(?:ें)?|समाचार)";
const FRESH = "(?:today'?s|latest|trending|top|breaking|current|recent|new|main|aaj ki|aaj ka|taaza|taza|आज की|आज का|ताज़ा|ताजा)";
const END = '(?:\\s+(?:today|now|right now|update|updates|please|batao|bata do|sunao|suna do|dikhao|dikha do|kya hai|kya hain|do|बताओ|सुनाओ|दिखाओ|क्या है))*';
const NEWS = [
  new RegExp(`^(?:(?:what(?:'s| is| are)|show|tell|give|read|get)(?:\\s+me)?\\s+)?(?:(?:the|some|any)\\s+)?(?:${FRESH}\\s+)*${NEWS_WORD}${END}(?:\\s+(?:about|on|of|in|from|for|regarding)\\s+(?<topic>.+?))?${END}$`, 'iu'),
  new RegExp(`^(?:(?:show|tell|give|read)(?:\\s+me)?\\s+)?(?:(?:the|some|any)\\s+)?(?:${FRESH}\\s+)*(?!(?:i|we|have|good|bad|great|fake|google|open|no|is|was|search|watch|play|add|put|call|send|share|make|write|video|bbc|ndtv)\\b)(?<topic>[\\p{L}\\p{M}\\p{N}'-]+(?:\\s[\\p{L}\\p{M}\\p{N}'-]+){0,2}?)(?:\\s+(?:ki|ka|ke|की|का))?(?:\\s+${FRESH})?\\s+${NEWS_WORD}${END}$`, 'iu'),
  /^what(?:'s| is)\s+(?:trending|happening|going on)(?:\s+(?:in|around)\s+(?<topic>.+?))?(?:\s+(?:today|now|right now))?$/iu,
  /^(?:(?:duniya|desh|दुनिया|देश)\s+(?:mein|me|में)\s+)kya\s+(?:chal|ho)\s+raha\s+hai$/iu,
];
const EVERYWHERE = /^(?:(?:the\s+|my\s+)?(?:world|india|country|international|national|global|desh|duniya)|today|now|the day)$/i;

const HAZARD = '(?:earthquakes?|quakes?|bhukamp|bhookamp|floods?|flooding|baadh|cyclones?|toofan|tsunamis?|storms?|thunderstorms?|landslides?|heat ?waves?|cold ?waves?|lightning|avalanches?|भूकंप|बाढ़|तूफान|तूफ़ान)';
const ALARM = '(?:dangers?|threats?|hazards?|disasters?|warnings?|alerts?|khatra|khatre|chetavni|खतरा|ख़तरा|चेतावनी)';
const HERE = "(?:near ?by|near me|near here|around me|around here|here|in my (?:area|city|district|state|town)|for me|today|tonight|tomorrow|now|right now|this week|coming|upcoming|soon|expected|aaj|kal|abhi|yahan|aas ?paas|mere (?:paas|yahan|area mein|sheher mein))";
const DANGER = [
  new RegExp(`^(?:(?:is|are|was|were) there |any |show |check |tell |give |get |what(?:'s| is| are) |do you know |are you aware of |koi |kya koi |kya )(?:me |any |the |a |an |of |about )*(?:\\w+ ){0,2}${ALARM}(?: .{0,40})?$`, 'iu'),
  new RegExp(`^(?:upcoming|current|latest|official|weather|disaster|danger|emergency|${HAZARD})\\s+${ALARM}(?: .{0,40})?$`, 'iu'),
  new RegExp(`^(?=.*(?:^|\\s)${HAZARD}(?:\\s|$))(?=.*(?:^|\\s)(?:${HERE}|${ALARM}|risk|aaya|aayi|aane wala|aane wali|आया|आज)(?:\\s|$)).{4,80}$`, 'iu'),
  /^(?:is|will) it (?:be )?safe (?:outside|out there|to (?:go|step) out(?:side)?|to travel|here)(?: .{0,30})?$/iu,
  /^am i (?:safe|in danger)(?: .{0,30})?$/iu,
  new RegExp(`^${ALARM}$`, 'iu'),
];
const NOT_DANGER = /^what(?:'s| is) an? |^(?:why|how|who|explain|define|write|when did|history)\b|\b(?:smoking|side effects?|history of|movie|film|song|series)\b/i;

const TODAY = /^(?:what (?:happened|took place) )?(?:on this day|this day|today)(?: in (?:world )?history| in the past)$|^on this day$|^(?:today'?s|aaj ka) (?:history|itihas)$|^what happened on this day$|^aaj ke din kya hua tha$/i;

const HISTORY = [
  /^(?:(?:tell me|teach me|explain|what is|show me|do you know)\s+)?(?:about\s+)?(?:the\s+)?history\s+of\s+(?:the\s+)?(?<of>.{2,60})$/i,
  /^(?:(?:tell me|teach me|explain|do you know)\s+)?(?:about\s+)?(?:the\s+)?(?<of>(?!my\b|chat\b|search\b|browser\b|call\b|delete\b|clear\b|show\b)[\p{L}' -]{2,40}?)(?:'s)?\s+(?:history|(?:ka|ki)\s+(?:itihas|itihaas)(?:\s+(?:batao|bata do|kya hai))?)$/iu,
  /^(?<of>.{2,40})\s+का\s+इतिहास(?:\s+(?:बताओ|क्या है))?$/u,
];
const HISTORY_FACT = [
  /^when\s+did\s+(?:the\s+)?(?<fact>.{3,60}?)\s+(?:start|begin|end|happen|take place|break out|finish|become independent|get independence)$/i,
  /^who\s+(?:invented|discovered|founded|built|established)\s+(?:the\s+)?(?<fact>.{2,60})$/i,
];

export function readBulletin(input) {
  const text = tidy(input);
  if (!text || text.length > 120) return null;
  if (TODAY.test(text)) return { kind: 'today' };
  if (!NOT_DANGER.test(text) && DANGER.some((re) => re.test(text))) return { kind: 'danger' };
  for (const re of NEWS) {
    const m = text.match(re);
    if (!m) continue;
    const topic = (m.groups?.topic ?? '').replace(/^(?:the|my)\s+/i, '').trim();
    return { kind: 'news', topic: !topic || EVERYWHERE.test(topic) ? '' : topic };
  }
  return null;
}

// History questions are ordinary facts: Wikipedia answers them.
export function readHistory(input) {
  const text = tidy(input);
  if (text.length > 120) return null;
  for (const re of HISTORY) {
    const of = text.match(re)?.groups.of.trim();
    if (of) return { kind: 'fact', topic: /^(?:world|human|the world|duniya)$/i.test(of) ? 'Human history' : `History of ${of}` };
  }
  for (const re of HISTORY_FACT) {
    const fact = text.match(re)?.groups.fact.trim();
    if (fact) return { kind: 'fact', topic: fact };
  }
  return null;
}

// ---------- the place ----------

export const makePlace = (state, code, at = null) => {
  const found = AREAS[state]?.find(([c]) => c === code);
  return found ? { state, code, district: found[1], stateCodes: AREAS[state].map(([c]) => c), lat: at?.lat ?? null, lon: at?.lon ?? null } : null;
};

const rad = (d) => (d * Math.PI) / 180;
export function kmBetween(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Small quakes matter only close by, strong ones from far away.
export function nearQuakes(quakes, place) {
  if (place?.lat == null) return quakes.filter((q) => q.lat > 6 && q.lat < 38 && q.lon > 68 && q.lon < 98).map((q) => ({ ...q, km: null }));
  return quakes.map((q) => ({ ...q, km: Math.round(kmBetween(place, q)) })).filter((q) => q.km <= (q.size >= 6.5 ? 1500 : q.size >= 5 ? 600 : 300));
}

// ---------- the words ----------

export const clock = (at, now = Date.now()) => {
  const day = (t) => new Date(t).toDateString();
  return new Date(at).toLocaleString('en-IN', { hour: 'numeric', minute: '2-digit', ...(day(at) !== day(now) && { day: 'numeric', month: 'short' }) });
};
export const UNKNOWN_HELP = 'Look at sachet.ndma.gov.in or local TV and radio. In an emergency call 112.';
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const warningItem = (w, now) => ({
  title: `${w.test ? 'Test message: ' : ''}${w.event} (${w.level === 'Unknown' ? 'level not given' : w.level.toLowerCase()})`,
  text: w.headline,
  meta: `${w.sender}, sent ${w.sent ? clock(w.sent, now) : 'at an unknown time'}, until ${clock(w.ends, now)}`,
  serious: isSerious(w),
});
const quakeItem = (q, now) => ({ title: `Earthquake, magnitude ${q.size.toFixed(1)}`, text: `${q.where}${q.km === null ? '' : `, about ${q.km} km from you`}`, meta: `US Geological Survey, ${clock(q.at, now)}`, link: q.link });

// `warnings` and `quakes` are { ok: true, ... } or { ok: false }. Both can fail on their own.
export function dangerReport({ warnings, quakes, place }, now = Date.now()) {
  const lines = [];
  const items = [];
  let serious = [];
  if (!warnings.ok) {
    lines.push(`I could not check official warnings, so I don't know if there is a danger${place ? ` for ${place.district}` : ''}. ${warnings.why ?? ''} ${UNKNOWN_HELP}`.replace(/\s+/g, ' '));
  } else if (!place) {
    const { total } = sortWarnings(warnings.alerts, null, now);
    lines.push(`India has ${count(total, 'official warning')} running right now. Choose your district in Alerts, so I can pick the ones for you.`);
  } else {
    const { here, maybe, state } = sortWarnings(warnings.alerts, place, now);
    serious = here.filter(isSerious);
    const at = `Checked ${clock(warnings.at, now)}.`;
    if (here.length) lines.push(`${count(here.length, 'official warning')} for ${place.district}. ${at}`);
    else lines.push(`No official warning on the list names ${place.district}. ${at} That does not mean it is safe: warnings can come late or be missing.`);
    if (maybe.length) lines.push(`${count(maybe.length, 'more warning')} may include you, because the exact place is not given.`);
    if (state.length) lines.push(`${count(state.length, 'warning')} for other parts of ${place.state}.`);
    items.push(...here.map((w) => warningItem(w, now)), ...maybe.map((w) => ({ ...warningItem(w, now), title: `May include you: ${warningItem(w, now).title}` })));
  }
  if (quakes.ok) {
    const near = nearQuakes(quakes.quakes, place);
    lines.push(near.length ? `${count(near.length, 'earthquake')} ${place?.lat == null ? 'in or around India' : 'near you'} in the last day.` : `No earthquake listed ${place?.lat == null ? 'in or around India' : 'near you'} in the last day.`);
    items.push(...near.slice(0, 5).map((q) => quakeItem(q, now)));
  } else lines.push('I could not check earthquakes.');
  lines.push('I pass on official warnings. I cannot predict dangers, so keep your phone\'s own emergency alerts on.');
  return { text: lines.join('\n'), items, serious, source: 'SACHET, official warnings', link: 'https://sachet.ndma.gov.in/' };
}

export function newsReport({ items, missed }, topic, now = Date.now()) {
  const gap = missed.length ? ` I could not reach ${missed.join(' or ')}.` : '';
  if (!items.length) return { text: missed.length ? `I could not get the news.${gap} Please try again in a minute.` : topic ? `I found no recent news about ${topic}.` : 'I found no news right now. Please try again in a few minutes.', items: [], failed: true };
  return {
    text: `${topic ? `Recent news about ${topic}` : 'Here is the news'}, checked ${clock(now, now)}.${gap} These are the websites' own words. I have not checked if they are true.`,
    items: items.map(({ title, from, at, link, text }) => ({ title, text, link, meta: [from, at && clock(at, now)].filter(Boolean).join(', ') })),
  };
}
