// Decides which official warnings matter for one district. It never says a place is safe.
// This file must not import anything: the watcher script (watcher.txt) is this file plus a few Google calls.

const STATES = ['Andaman and Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Dadra and Nagar Haveli', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
const LEVELS = ['Unknown', 'Minor', 'Moderate', 'Severe', 'Extreme'];
// Dangers worth a notification at any level, because the level is sometimes set low or left out.
const URGENT = /cyclon|tsunami|flood|earthquake|landslide|cloud ?burst|storm surge|dam |evacuat|heat ?wave|extremely heavy|very heavy|avalanche/i;

const plain = (text) => ` ${String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
const has = (text, name) => text.includes(plain(name));
const list = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const time = (text) => { const t = Date.parse(text); return Number.isFinite(t) ? t : null; };

// "Tehri Garhwal" is often written "Tehri", but "North 24 Parganas" must not match every "north".
function namesOf(district) {
  const first = plain(district).trim().split(' ')[0];
  const vague = /^(?:north|south|east|west|central|upper|lower|new|greater|the|dakshin|uttar|purba|purbi|paschim|pashchim|sri|shri|saint|kamrup|siang|garo|khasi|jaintia|imphal)$/;
  return first.length >= 5 && !vague.test(first) ? [district, first] : [district];
}

// The warning's own text, in English where there is an English version.
function readWarning(alert) {
  const parts = list(alert.info);
  const main = parts.find((i) => /^en/i.test(i.language)) ?? parts[0];
  if (!main) return null;
  const areas = parts.flatMap((i) => list(i.areas));
  const ends = parts.map((i) => time(i.expires)).filter((t) => t !== null);
  const sent = time(alert.sent);
  return {
    id: String(alert.id ?? ''),
    event: String(main.event ?? 'Warning').slice(0, 80),
    headline: String(main.headline ?? '').replace(/\s+/g, ' ').trim().slice(0, 400),
    advice: String(main.instruction ?? '').replace(/\s+/g, ' ').trim().slice(0, 300),
    area: [...new Set(list(main.areas).map((a) => a.areaDesc).filter(Boolean))].join('; ').slice(0, 300),
    level: LEVELS.includes(main.severity) ? main.severity : 'Unknown',
    sender: String(alert.sender ?? '').replace(/-/g, ' ').slice(0, 60),
    sent,
    // Without an end time, keep it for a day rather than drop it.
    ends: ends.length ? Math.max(...ends) : (sent ?? 0) + 86400000,
    test: /\btest(?:ing)? (?:alert|message)\b|\bmock drill\b/i.test(parts.map((i) => i.headline).join(' ')),
    codes: new Set(areas.flatMap((a) => list(a.geocodes)).filter((g) => /district/i.test(g.name)).map((g) => String(g.value))),
    words: plain([...areas.map((a) => a.areaDesc), ...parts.map((i) => i.headline)].join(' ; ')),
  };
}

// 'here' names the district. 'maybe' could include it. 'state' is elsewhere in the state. 'other' is another state.
function placeOf(w, place) {
  if (w.codes.has(place.code) || namesOf(place.district).some((n) => has(w.words, n))) return 'here';
  if (w.codes.size) return place.stateCodes.some((c) => w.codes.has(c)) ? 'state' : 'other';
  const from = plain(`${w.sender} ${w.words}`);
  const mine = plain(place.state).replace(/ islands | the | and daman and diu /g, ' ').trim();
  if (has(from, mine)) return 'maybe';
  return STATES.some((s) => has(from, s)) ? 'other' : 'maybe';
}

export function sortWarnings(alerts, place, now = Date.now()) {
  const groups = { here: [], maybe: [], state: [], other: 0, total: 0 };
  const replaced = new Set(alerts.filter((a) => a.status === 'Actual' && /^(?:update|cancel)$/i.test(a.msgType)).flatMap((a) => list(a.references).flatMap((r) => String(r).split(/\s+/)).map((r) => r.split(',')[1])).filter(Boolean));
  for (const alert of alerts) {
    if (alert.status !== 'Actual' || /^cancel$/i.test(alert.msgType) || replaced.has(alert.id)) continue;
    const w = readWarning(alert);
    if (!w || w.ends <= now) continue;
    groups.total += 1;
    const where = place ? placeOf(w, place) : 'other';
    if (where === 'other') groups.other += 1; else groups[where].push(w);
  }
  for (const g of ['here', 'maybe', 'state']) groups[g].sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || b.sent - a.sent);
  return groups;
}

export const isSerious = (w) => !w.test && (LEVELS.indexOf(w.level) >= 3 || w.level === 'Unknown' || URGENT.test(`${w.event} ${w.headline}`));
