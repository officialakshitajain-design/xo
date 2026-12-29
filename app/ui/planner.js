// A plan in the chat. The person's command was the go-ahead, so it is saved at once: as tasks with a time, and
// in Google Calendar when that is connected. Undo takes out exactly what the plan added.
import { showTime } from '../core/actions.js';
import { el } from './dom.js';

const clock = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const end = (i) => new Date(new Date(i.when).getTime() + i.minutes * 60000);
const dayTitle = (iso) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const pad = (n) => String(n).padStart(2, '0');
const forInput = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const length = (n) => (n < 60 ? `${n} minutes` : n % 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : n === 60 ? '1 hour' : `${n / 60} hours`);
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];
const newEvent = () => crypto.randomUUID().replaceAll('-', '');

// `calendar(add, remove)` changes the events XO planned, and gives back a small card that says how it went.
export function createPlans({ store, newRow, calendar, isConnected, onError }) {
  const task = async (id) => (await store.all('tasks')).find((t) => t.id === id);
  const event = (i) => ({ id: i.event, title: i.title, when: i.when, minutes: i.minutes });

  // Puts every part of the plan in the tasks. Returns the change the calendar needs, or null.
  async function save(plan) {
    const remove = [];
    for (const item of plan.items) {
      if (plan.connected) item.event = newEvent();
      const times = { when: item.when, allDay: false, minutes: item.minutes, planned: true, event: item.event };
      const old = item.task && await task(item.task);
      if (old) {
        item.before = { when: old.when, allDay: old.allDay, minutes: old.minutes, planned: old.planned, event: old.event };
        if (old.event && plan.connected) remove.push(old.event);
        await store.put('tasks', { ...old, ...times, changed: new Date().toISOString() });
      } else {
        const row = newRow({ title: item.title, done: false, ...times });
        item.task = row.id;
        await store.put('tasks', row);
      }
    }
    return plan.connected ? { add: plan.items.map(event), remove } : null;
  }

  // Takes out one thing or the whole plan. What was there before gets its old time back.
  async function takeOut(items) {
    const add = [];
    const remove = [];
    for (const item of items) {
      if (item.event) remove.push(item.event);
      const row = await task(item.task);
      if (!row || row.done) continue;
      if (!item.before) { await store.remove('tasks', row.id); continue; }
      const back = { ...item.before };
      if (back.event && item.event && new Date(back.when) > new Date()) { back.event = newEvent(); add.push({ id: back.event, title: row.title, when: back.when, minutes: back.minutes }); }
      await store.put('tasks', { ...row, ...back, changed: new Date().toISOString() });
    }
    return remove.length ? { add, remove } : null;
  }

  // `keep` saves the plan with its chat message, so Undo still works after XO was closed.
  function card(plan, keep = () => {}) {
    const box = el('section', { class: 'plan', 'aria-label': 'Your plan' });
    const after = el('div');
    const sync = async (change) => { if (change && await isConnected()) after.replaceChildren(calendar(change.add, change.remove)); };
    const doing = (work) => async (e) => {
      const button = e.currentTarget;
      button.disabled = true;
      try { await work(); keep(); draw(); } catch (error) { button.disabled = false; onError(error); }
    };

    function changer(item, area) {
      const when = el('input', { type: 'datetime-local', value: forInput(item.when) });
      const lasts = el('select', {}, [...new Set([...LENGTHS, item.minutes])].sort((a, b) => a - b).map((n) => el('option', { value: String(n), selected: n === item.minutes }, length(n))));
      const problem = el('p', { class: 'problem', role: 'alert' });
      const saveIt = async () => {
        const at = new Date(when.value);
        if (Number.isNaN(at.getTime())) { problem.textContent = 'Choose a day and time.'; return; }
        if (at <= new Date()) { problem.textContent = 'That time has already passed.'; return; }
        const old = item.event;
        Object.assign(item, { when: at.toISOString(), minutes: Number(lasts.value), guessed: false, clash: false, ...(old && { event: newEvent() }) });
        plan.items.sort((a, b) => a.when.localeCompare(b.when));
        const row = await task(item.task);
        if (row) await store.put('tasks', { ...row, when: item.when, minutes: item.minutes, event: item.event, changed: new Date().toISOString() });
        await sync(old ? { add: [event(item)], remove: [old] } : null);
        keep();
        draw();
      };
      const drop = async () => { const change = await takeOut([item]); plan.items.splice(plan.items.indexOf(item), 1); await sync(change); };
      area.replaceChildren(el('div', { class: 'stack' }, el('label', {}, el('span', {}, 'Starts'), when), el('label', {}, el('span', {}, 'Lasts'), lasts), problem,
        el('div', { class: 'buttons' }, el('button', { type: 'button', class: 'primary', onclick: () => saveIt().catch(onError) }, 'Save'), el('button', { type: 'button', onclick: doing(drop) }, 'Take it out'), el('button', { type: 'button', class: 'quiet', onclick: () => area.replaceChildren() }, 'Close'))));
    }

    function draw() {
      if (plan.undone || !plan.items.length) { box.replaceChildren(el('p', { class: 'note', role: 'status' }, 'The plan was taken out.'), after); return; }
      const parts = [];
      let day = '';
      let list;
      for (const item of plan.items) {
        const name = dayTitle(item.when);
        if (name !== day) { day = name; list = el('ul', { class: 'list' }); parts.push(el('h3', {}, name), list); }
        const area = el('div');
        list.append(el('li', {}, el('div', { class: 'row' },
          el('span', { class: 'grow' }, el('strong', {}, item.title), el('small', {}, `${clock(item.when)} to ${clock(end(item))}${item.guessed ? ` · ${length(item.minutes)} is my guess` : ''}${item.clash ? ' · same time as something else' : ''}`)),
          el('button', { type: 'button', class: 'quiet', 'aria-label': `Change ${item.title}, ${showTime(item.when)}`, onclick: () => changer(item, area) }, 'Change')), area));
      }
      const undo = el('button', { type: 'button', onclick: doing(async () => { const change = await takeOut(plan.items); plan.undone = true; await sync(change); }) }, 'Undo the plan');
      box.replaceChildren(...parts, el('p', { class: 'note' }, plan.connected ? 'Saved in Tasks and Google Calendar.' : 'Saved in Tasks. Connect Google Calendar in Settings if you want alerts and want me to plan around your events.'), undo, after);
    }
    draw();
    return box;
  }

  return { save, card };
}
