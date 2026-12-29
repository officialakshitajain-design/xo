// Fits things to do into free time. Plain arithmetic: it gets the things, what is already fixed, and the days,
// and gives back a time for each thing, or the reason why there is none. The rules are in docs/planning.md.

const MINUTE = 60000;
const STEP = 15; // starts fall on a quarter hour
const GAP = 10; // room to breathe between two things
const LEAST = 30; // the shortest part of something that had to be split
const DAY = { from: 9 * 60, to: 21 * 60 };
const LUNCH = [13 * 60, 14 * 60];

const midnight = (d, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);
const at = (day, minutes) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes).getTime();
const near = (a, b, from, to, gap) => from < b + gap * MINUTE && to + gap * MINUTE > a;
const daysOf = (from, to) => { const list = []; for (let i = 0; i < 62; i++) { const d = midnight(from, i); if (d >= to) break; list.push(d); } return list; };

// `busy` is [{ from, to }] in milliseconds. The result keeps every thing: in `placed`, or in `missed` with a reason.
export function makePlan({ things, busy = [], from, to, now, hours = {} }) {
  const open = { from: hours.from ?? DAY.from, to: hours.to ?? DAY.to };
  const days = daysOf(from, to);
  const taken = busy.map((b) => ({ from: Number(b.from), to: Number(b.to) }));
  const load = new Map(days.map((d) => [d.getTime(), 0]));
  const placed = [];
  const missed = [];
  const first = now.getTime() + 5 * MINUTE;

  const put = (thing, start, minutes, extra = {}) => {
    taken.push({ from: start, to: start + minutes * MINUTE });
    const day = midnight(new Date(start)).getTime();
    load.set(day, (load.get(day) ?? 0) + minutes);
    placed.push({ thing, when: new Date(start), minutes, ...extra });
  };

  // The minutes of a day in which this thing may be done.
  const span = (thing, day) => {
    let [a, b] = thing.part ? [...thing.part] : [open.from, open.to];
    if (thing.part && hours.from !== undefined) { // the person's own hours count, unless the two never meet
      const both = [Math.max(a, open.from), Math.min(b, open.to)];
      if (both[1] - both[0] >= thing.minutes) [a, b] = both;
    }
    const lo = Math.max(at(day, a), first, from.getTime());
    const hi = Math.min(at(day, b), thing.by ? thing.by.getTime() : Infinity);
    return [lo, hi];
  };
  const spot = (thing, day, minutes, { lunch, gap }) => {
    const [lo, hi] = span(thing, day);
    const zero = day.getTime();
    for (let s = zero + Math.ceil((lo - zero) / (STEP * MINUTE)) * STEP * MINUTE; s + minutes * MINUTE <= hi; s += STEP * MINUTE) {
      const e = s + minutes * MINUTE;
      if (lunch && !thing.part && near(at(day, LUNCH[0]), at(day, LUNCH[1]), s, e, 0)) continue;
      if (!taken.some((t) => near(t.from, t.to, s, e, gap))) return s;
    }
    return null;
  };
  const WAYS = [{ lunch: true, gap: GAP }, { lunch: false, gap: GAP }, { lunch: false, gap: 0 }];

  // `order` is the days to try, best first. A tidy day later wins over a cramped one only when they weigh the same.
  const place = (thing, order, extra) => {
    for (const way of WAYS) for (const day of order) {
      const s = spot(thing, day, thing.minutes, way);
      if (s !== null) { put(thing, s, thing.minutes, extra); return true; }
    }
    return false;
  };
  const split = (thing, order) => {
    if (thing.minutes < 90) return false;
    const before = [taken.length, placed.length, new Map(load)];
    let left = thing.minutes;
    for (const day of order) {
      while (left > 0) {
        let done = false;
        for (let size = Math.floor(left / STEP) * STEP || left; size >= Math.min(LEAST, left) && !done; size -= STEP) {
          if (left - size > 0 && left - size < LEAST) continue; // no tiny part left over
          const s = spot(thing, day, size, WAYS[1]);
          if (s !== null) { put(thing, s, size); left -= size; done = true; }
        }
        if (!done) break;
      }
      if (left <= 0) break;
    }
    if (left <= 0) {
      const parts = placed.slice(before[1]).sort((a, b) => a.when - b.when);
      parts.forEach((p, i) => { p.piece = [i + 1, parts.length]; });
      return true;
    }
    taken.length = before[0]; // all or nothing, so no half-planned work
    placed.length = before[1];
    load.clear();
    for (const [k, v] of before[2]) load.set(k, v);
    return false;
  };
  const lightest = (list) => [...list].sort((a, b) => (load.get(a.getTime()) ?? 0) - (load.get(b.getTime()) ?? 0) || a - b);

  const fixed = things.filter((t) => t.at).sort((a, b) => a.at - b.at);
  const free = things.filter((t) => !t.at);
  for (const thing of fixed) {
    const s = thing.at.getTime();
    const e = s + thing.minutes * MINUTE;
    if (e <= now.getTime()) { missed.push({ thing, why: 'that time has already passed' }); continue; }
    const again = thing.daily || thing.times > 1 ? days.filter((d) => at(d, thing.at.getHours() * 60 + thing.at.getMinutes()) > now.getTime()).slice(0, thing.daily ? undefined : thing.times) : null;
    for (const start of again?.length ? again.map((d) => at(d, thing.at.getHours() * 60 + thing.at.getMinutes())) : [s]) {
      put(thing, start, thing.minutes, { clash: taken.some((t) => near(t.from, t.to, start, start + thing.minutes * MINUTE, 0)) });
    }
  }

  const rank = (t) => (t.urgent ? 0 : t.by ? 1 : t.part || t.day ? 2 : t.daily || t.times > 1 ? 3 : 4);
  const queue = free.map((thing, i) => ({ thing, i })).sort((a, b) => rank(a.thing) - rank(b.thing) || (a.thing.by && b.thing.by ? a.thing.by - b.thing.by : 0) || a.i - b.i);
  for (const { thing } of queue) {
    const allowed = (thing.day ? [thing.day] : days).filter((d) => !thing.by || d < thing.by);
    if (thing.by && thing.by <= now) { missed.push({ thing, why: 'its deadline has already passed' }); continue; }
    if (thing.daily || thing.times > 1) {
      const wanted = thing.daily ? allowed.length : thing.times;
      const used = new Set();
      let done = 0;
      for (let i = 0; i < wanted; i++) {
        // Spread evenly, and once a day unless there are more times than days.
        const goal = ((i + 0.5) * allowed.length) / wanted;
        const order = [...allowed].sort((a, b) => Number(used.has(a.getTime())) - Number(used.has(b.getTime())) || Math.abs(allowed.indexOf(a) + 0.5 - goal) - Math.abs(allowed.indexOf(b) + 0.5 - goal) || a - b);
        if (place(thing, thing.daily ? [allowed[i]] : order)) { done += 1; used.add(midnight(placed.at(-1).when).getTime()); }
      }
      if (done < wanted && !(thing.daily && done > 0 && done === wanted - 1 && allowed[0]?.getTime() === midnight(now).getTime())) missed.push({ thing, why: done ? `there was room for ${done} of ${wanted}` : 'there was no free time long enough', part: done > 0 });
      continue;
    }
    const order = thing.urgent ? allowed : lightest(allowed);
    if (!place(thing, order) && !split(thing, thing.urgent || thing.by ? allowed : order)) missed.push({ thing, why: thing.by ? 'there was no free time long enough before its deadline' : 'there was no free time long enough' });
  }
  placed.sort((a, b) => a.when - b.when);
  return { placed, missed };
}

// The free stretches of each day that are at least `minutes` long.
export function freeTime({ busy = [], from, to, now, minutes = 30, hours = {} }) {
  const out = [];
  for (const day of daysOf(from, to)) {
    let lo = Math.max(at(day, hours.from ?? DAY.from), Math.ceil(now.getTime() / (STEP * MINUTE)) * STEP * MINUTE);
    const end = at(day, hours.to ?? DAY.to);
    for (const b of busy.map((x) => [Number(x.from), Number(x.to)]).filter(([a, z]) => z > lo && a < end).sort((a, z) => a[0] - z[0])) {
      if (b[0] - lo >= minutes * MINUTE) out.push({ from: new Date(lo), to: new Date(b[0]) });
      lo = Math.max(lo, b[1]);
    }
    if (end - lo >= minutes * MINUTE) out.push({ from: new Date(lo), to: new Date(end) });
  }
  return out;
}
