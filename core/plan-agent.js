// Answers "plan my day" and "when am I free". It gathers what is already fixed, asks the planner for times,
// and hands the plan to the screen, which saves it. It cannot save or change anything itself.
// Events read from Google are only shown: `remember` is all that is kept in the chat.

import { readPlan } from './paper.js';
import { makePlan, freeTime } from './planner.js';
import { dayOf, readPlanning, readThings, usualLength } from './plan-words.js';

const HALF_HOUR = 30 * 60000;
const WEEK = 7;
const clock = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayName = (d, now) => {
  const ahead = Math.round((dayOf(new Date(d)) - dayOf(now)) / 864e5);
  return ['Today', 'Tomorrow'][ahead] ?? new Date(d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
};
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// `waiting` is the Android app's own list of reminders, or null in a browser.
export function createPlanAgent({ isConnected, read, getTasks, getLog = async () => [], waiting = () => null, now = () => new Date() }) {
  const answer = (text, extra = {}) => ({ type: 'answer', text, by: 'commands', ...extra });
  let asked = null; // the days, after "What do you need to do?"

  // Everything with a set time. `skip` holds tasks that are about to get a new time.
  async function fixedTimes(from, to, connected, tasks, skip, signal) {
    const moved = new Set(skip.map((t) => t.event).filter(Boolean));
    const busy = [];
    let allDay = [];
    const add = (when, minutes) => { const start = new Date(when).getTime(); busy.push({ from: start, to: start + minutes * 60000 }); };
    if (connected) {
      // A week at a time, because one answer holds at most 100 events.
      const weeks = [];
      for (let a = dayOf(from); a < to; a = dayOf(a, WEEK)) weeks.push({ from: a, to: new Date(Math.min(dayOf(a, WEEK), to)) });
      const events = new Map((await Promise.all(weeks.map((w) => read('calendar', 'events', w, signal)))).flat().map((e) => [e.id, e]));
      for (const e of events.values()) {
        if (moved.has(e.id)) continue;
        if (e.allDay) allDay.push(e); else busy.push({ from: new Date(e.when).getTime(), to: Math.max(new Date(e.end).getTime(), new Date(e.when).getTime() + 60000), title: e.title });
      }
    }
    const seen = busy.length;
    for (const t of tasks) {
      if (t.done || skip.includes(t) || (connected && t.event)) continue;
      const plan = t.when ? t : readPlan(t.title, new Date(t.at ?? now()));
      if (plan?.when && !plan.allDay) add(plan.when, t.minutes ?? 30);
    }
    const phone = waiting();
    for (const w of phone ?? []) if (w.type !== 'whatsapp') busy.push({ from: w.at, to: w.at + HALF_HOUR });
    // With the calendar connected, reminders are read from there.
    if (!connected) for (const l of await getLog()) if (l.kind === 'reminder' && l.worked && l.params?.when && !l.params.repeat && !(phone && l.params.via === 'phone') && l.params.via !== 'alarm') add(l.params.when, 30);
    return { busy, calendar: seen, allDay };
  }

  // Open tasks that have no time yet, with any length or deadline written in them.
  function openTasks(tasks, again, range) {
    const list = [];
    for (const task of tasks) {
      if (task.done) continue;
      const late = task.planned && task.when && new Date(task.when).getTime() + (task.minutes ?? 30) * 60000 < now().getTime();
      const redo = again && task.planned && task.when && new Date(task.when) >= dayOf(range.from) && new Date(task.when) < range.to;
      if (task.when && !task.allDay && !late && !redo) continue;
      const written = readThings(task.title, new Date(task.at ?? now())).things[0];
      if (!task.when && written?.at) continue; // it says its own time
      const due = task.when && task.allDay ? dayOf(new Date(task.when), 1) : written?.by ?? (written?.day ? dayOf(written.day, 1) : null);
      list.push({ title: task.title, minutes: task.minutes ?? written?.minutes ?? usualLength(task.title), guessed: !task.minutes && (written?.guessed ?? true), at: null, day: null, by: due && due > now() ? due : null, part: null, urgent: Boolean(written?.urgent || (due && due <= now())), times: 1, daily: false, task });
    }
    return list.slice(-40);
  }

  async function plan(wanted, signal) {
    const tasks = await getTasks();
    const connected = await isConnected('calendar');
    let range = wanted;
    let note = '';
    // "Plan my day" late in the evening is about tomorrow.
    if (wanted.type === 'plan' && !wanted.said && wanted.label === 'today' && now().getHours() >= 19 && wanted.hours.from === undefined && !wanted.things.some((t) => t.at || t.day || t.by)) {
      range = { ...wanted, from: dayOf(now(), 1), to: dayOf(now(), 2), label: 'tomorrow' };
      note = 'Today is almost over, so this is for tomorrow. ';
    }
    const own = range.things.map((t) => ({ ...t, task: tasks.find((x) => !x.done && same(x.title, t.title) && (!x.when || x.planned)) ?? null }));
    const named = own.length > 0;
    const things = named ? own : openTasks(tasks, range.again, range);
    if (!things.length) {
      asked = { ...range, until: now().getTime() + 10 * 60000 };
      return answer(`${note}What do you need to do ${range.label === 'today' || range.label === 'tomorrow' ? range.label : `in ${range.label}`}? Say it all in one message, like "gym 1 hour, edit reel 2 hours, dentist at 5 pm".`);
    }
    const last = new Date(Math.max(range.to, ...things.map((t) => (t.at ? dayOf(t.at, 1) : t.day ? dayOf(t.day, 1) : 0))));
    const { busy, calendar, allDay } = await fixedTimes(range.from, last, connected, tasks, things.map((t) => t.task).filter(Boolean), signal);
    // The person's own appointment may be in the calendar already. Then it is not added twice.
    const known = things.filter((t) => t.at && busy.some((b) => b.title && b.from === t.at.getTime() && same(b.title, t.title)));
    const { placed, missed } = makePlan({ things: things.filter((t) => !known.includes(t)), busy, from: range.from, to: range.to, now: now(), hours: range.hours });
    const inside = busy.slice(0, calendar).filter((b) => b.to > Math.max(range.from, now()) && b.from < range.to).length;

    const items = placed.map((p) => ({
      title: p.piece ? `${p.thing.title} (part ${p.piece[0]} of ${p.piece[1]})` : p.thing.title,
      when: p.when.toISOString(), minutes: p.minutes, guessed: p.thing.guessed && !p.piece, clash: Boolean(p.clash),
      // Only the first time of something repeated or split takes over the task that was there.
      task: p.thing.task && placed.find((x) => x.thing === p.thing) === p ? p.thing.task.id : null,
    }));
    const lines = [];
    if (items.length) lines.push(`${note}Here is your plan for ${range.label}.${connected ? inside ? ` It fits around ${plural(inside, 'thing')} already in your calendar.` : ' Your calendar was free.' : ''}`);
    else lines.push(`${note}I could not fit anything into ${range.label}.`);
    if (known.length) lines.push(`Already in your calendar: ${known.map((t) => t.title).join(', ')}.`);
    for (const p of items.filter((i) => i.clash)) lines.push(`Careful: ${p.title} at ${clock(p.when)} is at the same time as something else.`);
    for (const m of missed) lines.push(`${m.part ? 'Only partly planned' : 'Not planned'}: ${m.thing.title}, because ${m.why}.`);
    const waitingTasks = named ? openTasks(tasks, false, range).filter((t) => !own.some((o) => o.task === t.task)).length : 0;
    if (waitingTasks) lines.push(`You also have ${plural(waitingTasks, 'open task')} with no time. Say "plan my tasks" to fit ${waitingTasks === 1 ? 'it' : 'them'} in.`);
    if (missed.some((m) => /free time long/.test(m.why))) lines.push(range.single ? 'I use 9 am to 9 pm unless you say other hours, like "plan my day from 7 am to 11 pm".' : 'You can give me more hours, like "from 7 am to 11 pm", or more days.');
    const birthdays = [...new Set(allDay.filter((e) => new Date(e.end) > range.from && new Date(e.when) < range.to).map((e) => e.title))];
    return { type: 'plan', by: 'commands', text: lines.join('\n'), plan: { items, connected }, allDay: birthdays, ...(connected && { remember: items.length ? `I made a plan for ${range.label}.` : 'I could not fit the plan in.' }) };
  }

  async function free(wanted, signal) {
    const connected = await isConnected('calendar');
    const { busy } = await fixedTimes(wanted.from, wanted.to, connected, await getTasks(), [], signal);
    const slots = freeTime({ busy, from: wanted.from, to: wanted.to, now: now(), minutes: wanted.minutes });
    const days = new Map();
    for (const s of slots) { const k = dayName(s.from, now()); days.set(k, [...(days.get(k) ?? []), `${clock(s.from)} to ${clock(s.to)}`]); }
    const list = [...days].slice(0, 10).map(([k, v]) => `${k}: ${v.join(', ')}`);
    const blind = connected ? '' : '\nI cannot see your Google Calendar yet, so this is only from your tasks and reminders in XO.';
    return answer(`${list.length ? `You are free, between 9 am and 9 pm:\n${list.join('\n')}` : `I found no free time ${wanted.minutes > 30 ? `of ${wanted.minutes} minutes ` : ''}between 9 am and 9 pm for ${wanted.label}.`}${blind}`, { private: true, remember: '(I showed the free time.)', offerConnect: !connected });
  }

  const guard = async (work) => {
    try { return await work(); } catch (error) {
      if (error.name === 'AbortError') throw error;
      return answer(`I did not plan anything, because I could not read your calendar. ${error.message}`, { remember: '(The calendar could not be read.)', offerConnect: Boolean(error.signIn) });
    }
  };

  return {
    // `isCommand` tells whether a sentence is a command of another kind, such as "open YouTube".
    async handle(sentence, isCommand, signal) {
      const waitingFor = asked;
      asked = null;
      const wanted = readPlanning(sentence, now());
      if (wanted) return guard(() => (wanted.type === 'free' ? free(wanted, signal) : plan(wanted, signal)));
      if (!waitingFor || waitingFor.until < now().getTime()) return null;
      const { things, hours, sure } = readThings(sentence, now(), { base: waitingFor.single ? dayOf(waitingFor.from) : null, letters: true });
      if (!things.length || /\?\s*$/.test(sentence) || (!sure && isCommand(sentence))) return null;
      return guard(() => plan({ ...waitingFor, things, hours: { ...waitingFor.hours, ...hours }, said: true }, signal));
    },
  };
}
