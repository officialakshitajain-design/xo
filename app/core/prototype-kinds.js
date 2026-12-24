// The ready-made pages and apps. Each turns a short list of facts into one complete HTML file.
// Everything the person typed goes in as text: `esc` in the page, `data` in the script.

import { phoneDigits } from './actions.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const data = (v) => JSON.stringify(v).replace(/[<\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

// Each colour is dark enough for white words on it, except yellow, which takes dark words.
export const COLOURS = {
  blue: '#1f5fbf', green: '#1d7a4c', red: '#b3312c', pink: '#b32667', purple: '#6a3fb5', orange: '#b4500f', yellow: '#f2b705',
  teal: '#0f7173', navy: '#1f3a68', maroon: '#7b1e33', brown: '#7a4a2b', black: '#26292d',
};
const SIZES = { small: 15, normal: 17, large: 20 };

const css = (s) => `
:root { color-scheme: ${s.look === 'auto' ? 'light dark' : s.look}; --a: ${COLOURS[s.colour]}; --on: ${s.colour === 'yellow' ? '#1b1600' : '#fff'}; --bg: color-mix(in oklab, var(--a) 5%, #fbfbfc); --card: #fff; --ink: #1b1d21; --soft: #5b616b; --line: #d9dce1; --strong: ${s.colour === 'yellow' ? '#7a5b00' : 'var(--a)'}; }
${s.look === 'light' ? '' : `${s.look === 'auto' ? '@media (prefers-color-scheme: dark) { ' : ''}:root { --base: ${COLOURS[s.colour]}; --a: color-mix(in oklab, var(--base) 45%, #fff); --on: #14161a; --bg: color-mix(in oklab, var(--base) 7%, #101215); --card: color-mix(in oklab, var(--base) 8%, #1a1d21); --ink: #eef0f3; --soft: #a9b0ba; --line: #363b43; --strong: var(--a); }${s.look === 'auto' ? ' }' : ''}`}
* { box-sizing: border-box; }
html { font: ${SIZES[s.size]}px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Devanagari", sans-serif; -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--ink); min-height: 100vh; min-height: 100dvh; }
[hidden] { display: none !important; }
main { max-width: 680px; margin: 0 auto; padding: max(28px, env(safe-area-inset-top)) 20px 48px; }
h1 { font-size: clamp(1.7rem, 7vw, 2.4rem); line-height: 1.12; letter-spacing: -.02em; margin: 0 0 .3em; text-wrap: balance; overflow-wrap: anywhere; }
h2 { font-size: 1.15rem; margin: 2em 0 .6em; } p { margin: 0 0 1em; } .note { color: var(--soft); overflow-wrap: anywhere; }
button, input, select { font: inherit; color: inherit; } input, select { width: 100%; min-width: 0; min-height: 48px; padding: 0 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--card); }
button, .button { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 20px; border: 1px solid var(--line); border-radius: 12px; background: var(--card); color: var(--ink); text-decoration: none; cursor: pointer; font-weight: 600; }
.go { background: var(--a); border-color: var(--a); color: var(--on); } button:active { transform: scale(.98); } button:disabled { opacity: .45; }
.plain { border-color: transparent; background: none; color: var(--soft); padding: 0 12px; font-weight: 500; }
:focus-visible { outline: 3px solid var(--strong); outline-offset: 2px; }
.row { display: flex; gap: 10px; align-items: center; } .grow { flex: 1; min-width: 0; overflow-wrap: anywhere; }
ul, ol { list-style: none; margin: 0; padding: 0; } .big { font-size: 2.6rem; font-weight: 750; line-height: 1.1; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
label { display: grid; gap: 6px; color: var(--soft); font-size: .9rem; } label > * { font-size: 1rem; color: var(--ink); }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }`;

// Helpers every ready-made app shares: saving on the device and building the page from text.
const HELPERS = `const $ = (q) => document.querySelector(q);
const load = (start) => { try { return JSON.parse(localStorage.getItem(D.key)) ?? start; } catch { return start; } };
const save = (value) => { try { localStorage.setItem(D.key, JSON.stringify(value)); } catch { /* no room, or not allowed here */ } };
const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const money = (n) => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: Math.round(n * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const today = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
// Keeps what was typed here when the starting list is changed later.
const merge = (kept, now, name) => { const had = kept.start ?? []; return [...kept.list.filter((x) => now.includes(name(x)) || !had.includes(name(x))), ...now.filter((n) => !had.includes(n)).map((n) => ({ name: n }))]; };
`;

// "Chocolate cake - 450" or "Chocolate cake: with nuts" in two parts.
export function halves(line) {
  const m = String(line).match(/^(.+?)\s*(?:\s[-–—]\s|\||:\s|=)\s*(.+)$/u);
  return m ? [m[1].trim(), m[2].trim()] : [String(line).trim(), ''];
}
export const price = (text) => { const m = String(text).replace(/,/g, '').match(/^(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:\/-|₹|rs\.?|rupees)?$/iu); return m ? Number(m[1]) : null; };
const digits = (phone) => { try { return phoneDigits(phone).replace('+', ''); } catch { return ''; } };
const top = (s) => `<h1>${esc(s.title)}</h1>${s.note ? `\n<p class="note">${esc(s.note)}</p>` : ''}`;
const contact = (s, words) => (digits(s.phone) ? `<div class="row wrap"><a class="button go" href="https://wa.me/${digits(s.phone)}?text=${encodeURIComponent(words)}" target="_blank" rel="noopener">WhatsApp</a><a class="button" href="tel:+${digits(s.phone)}">Call</a></div>` : '');
const site = (link) => { const t = String(link).trim(); return /^(?:https?:\/\/|mailto:|tel:)/i.test(t) ? t : /^[\w.-]+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(t) ? `https://${t}` : ''; };
const facts = (s) => [s.place && ['Where', s.place], s.hours && ['Open', s.hours], digits(s.phone) && ['Phone', s.phone]].filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');

export const EXTRAS = {
  phone: { label: 'Phone number', type: 'tel' }, place: { label: 'Place or address' }, hours: { label: 'Opening hours' },
  date: { label: 'Date and time', type: 'datetime-local' }, minutes: { label: 'Work minutes', type: 'number', min: 1, max: 180 }, rest: { label: 'Break minutes', type: 'number', min: 1, max: 60 },
};

export const KINDS = {
  business: {
    name: 'Business page', about: 'What you offer, where you are, WhatsApp and call buttons', extras: ['phone', 'place', 'hours'],
    items: 'What you offer, one on each line, like "Birthday cakes - from ₹600"',
    start: { title: 'Your business', note: 'One line about what you do and who it is for.', items: ['First service - a short detail', 'Second service - a short detail', 'Third service - a short detail'], colour: 'green' },
    css: `header { background: var(--a); color: var(--on); } header > div { max-width: 960px; margin: 0 auto; padding: clamp(48px, 12vw, 112px) 24px; } header h1 { font-size: clamp(2.2rem, 9vw, 4.2rem); max-width: 14ch; } header p { font-size: 1.15rem; max-width: 42ch; margin: 0 0 1.6em; } header .go { background: var(--on); color: var(--a); border-color: var(--on); } header .button:not(.go) { background: none; color: var(--on); border-color: currentColor; }
.wrap { flex-wrap: wrap; } main { max-width: 960px; padding-top: 12px; } .offer li { display: flex; justify-content: space-between; gap: 20px; padding: 18px 0; border-top: 1px solid var(--line); font-size: 1.1rem; } .offer li:first-child { border: 0; } .offer b { overflow-wrap: anywhere; } .offer span { color: var(--soft); text-align: right; }
dl { display: grid; gap: 20px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin: 2.5em 0 0; padding: 24px; background: var(--card); border-radius: 16px; } dl:empty { display: none; } dt { color: var(--soft); font-size: .9rem; } dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }`,
    bare: true,
    body: (s) => `<header><div>${top(s).replace(' class="note"', '')}
${contact(s, `Hello, I found ${s.title}.`)}</div></header>
<main><h2>What we offer</h2><ul class="offer">${s.items.map((i) => { const [a, b] = halves(i); return `<li><b>${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ''}</li>`; }).join('')}</ul>
<dl>${facts(s)}</dl></main>`,
  },
  links: {
    name: 'Link page', about: 'All your links in one place, for an Instagram bio', extras: [],
    items: 'Your links, one on each line, like "My shop - example.com"',
    start: { title: 'Your name', note: 'What you make or do.', items: ['Instagram - instagram.com', 'My website - example.com', 'Email me - mailto:you@example.com'], colour: 'purple' },
    css: `main { max-width: 460px; min-height: 100dvh; display: flex; flex-direction: column; justify-content: center; } .face { width: 88px; height: 88px; border-radius: 50%; display: grid; place-items: center; background: var(--a); color: var(--on); font-size: 2.2rem; font-weight: 750; margin-bottom: 20px; }
.links { display: grid; gap: 12px; margin-top: 12px; } .links a { width: 100%; min-height: 60px; justify-content: space-between; border-radius: 16px; } .links a::after { content: "→"; color: var(--strong); } .links .button:hover { border-color: var(--strong); }`,
    body: (s) => `<div class="face" aria-hidden="true">${esc([...s.title.trim()][0]?.toUpperCase() ?? '')}</div>${top(s)}
<div class="links">${s.items.map((i) => { const [a, b] = halves(i); const link = site(b) || site(a); return link ? `<a class="button" href="${esc(link)}" target="_blank" rel="noopener"><span class="grow">${esc(a)}</span></a>` : `<p class="note">${esc(i)}</p>`; }).join('\n')}</div>`,
  },
  event: {
    name: 'Event page', about: 'Date, place, countdown and a WhatsApp reply', extras: ['date', 'place', 'phone'],
    items: 'The plan for the day, one on each line, like "7 pm - Dinner"',
    start: { title: 'You are invited', note: 'Come and celebrate with us.', items: ['6 pm - Welcome', '7 pm - Cake', '8 pm - Dinner'], colour: 'maroon' },
    css: `body { background: linear-gradient(var(--a) 0 38vh, var(--bg) 38vh); background-attachment: fixed; } main { max-width: 560px; padding-top: 8vh; } .card { background: var(--card); border-radius: 20px; padding: clamp(24px, 7vw, 48px); box-shadow: 0 12px 40px rgb(0 0 0 / .14); } h1 { font-family: Georgia, "Noto Serif Devanagari", serif; font-weight: 500; font-size: clamp(2.1rem, 9vw, 3.2rem); }
.when { font-weight: 650; margin: 0; } .count { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 24px 0; padding: 18px 0; border-block: 1px solid var(--line); text-align: center; } .count b { display: block; font-size: 1.7rem; font-variant-numeric: tabular-nums; color: var(--strong); } .count span { color: var(--soft); font-size: .85rem; } .plan { margin: 24px 0; } .plan li { display: flex; gap: 16px; padding: 8px 0; } .plan b { min-width: 5.5em; color: var(--strong); } .wrap { flex-wrap: wrap; }`,
    body: (s) => `<div class="card">${top(s)}
<p class="when" id="when"></p>${s.place ? `<p>${esc(s.place)}</p>` : ''}
<div class="count" id="count" hidden></div>
<ul class="plan">${s.items.map((i) => { const [a, b] = halves(i); return b ? `<li><b>${esc(a)}</b><span class="grow">${esc(b)}</span></li>` : `<li>${esc(a)}</li>`; }).join('')}</ul>
${contact(s, `I will come to ${s.title}!`)}</div>`,
    script: `const date = D.date ? new Date(D.date) : null;
if (date) {
  $('#when').textContent = date.toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const tick = () => {
    const left = Math.floor((date - Date.now()) / 1000);
    $('#count').hidden = left <= 0;
    const parts = [[Math.floor(left / 86400), 'days'], [Math.floor(left / 3600) % 24, 'hours'], [Math.floor(left / 60) % 60, 'minutes'], [left % 60, 'seconds']];
    $('#count').replaceChildren(...parts.map(([n, word]) => make('div', {}, make('b', { textContent: n }), make('span', { textContent: word }))));
  };
  tick();
  setInterval(tick, 1000);
}`,
  },
  menu: {
    name: 'Menu with ordering', about: 'People pick items and send the order on WhatsApp', extras: ['phone', 'place', 'hours'],
    items: 'Items and prices, like "Masala dosa - 80". A line ending in ":" starts a section',
    start: { title: 'Our menu', note: 'Tap + to add. Send your order when you are ready.', items: ['Snacks:', 'Samosa - 20', 'Paneer roll - 90', 'Drinks:', 'Masala chai - 25', 'Cold coffee - 80'], colour: 'orange' },
    css: `main { padding-bottom: 130px; } .item { display: flex; gap: 12px; align-items: center; padding: 10px 0; border-top: 1px solid var(--line); min-height: 68px; } h2 + .item { border-top: 0; } .item small { display: block; color: var(--soft); font-size: .95rem; } .step { display: flex; align-items: center; gap: 4px; } .step button { width: 48px; padding: 0; font-size: 1.3rem; } .step b { min-width: 1.6em; text-align: center; font-variant-numeric: tabular-nums; }
.bar { position: fixed; inset: auto 0 0; background: var(--card); border-top: 1px solid var(--line); padding: 12px 20px max(12px, env(safe-area-inset-bottom)); } .bar .row { max-width: 640px; margin: 0 auto; } .bar b { font-size: 1.25rem; display: block; }`,
    body: (s) => `${top(s)}${[s.place, s.hours].filter(Boolean).map((v) => `<p class="note">${esc(v)}</p>`).join('')}
<div id="list"></div>
<div class="bar"><div class="row"><div class="grow"><b id="total">₹0</b><span class="note" id="count">Nothing chosen yet</span></div><a class="button go" id="send" target="_blank" rel="noopener">Send order</a></div></div>`,
    more: (s) => ({ to: digits(s.phone), menu: s.items.map((i) => { if (/:\s*$/.test(i)) return { section: i.replace(/:\s*$/, '') }; const [a, b] = halves(i); return { name: a, detail: b, price: price(b) }; }) }),
    script: `let order = load({});
const chosen = () => D.menu.filter((m) => m.name && order[m.name]);
function show() {
  save(order);
  const list = chosen();
  const total = list.reduce((sum, m) => sum + (m.price ?? 0) * order[m.name], 0);
  const pieces = list.reduce((sum, m) => sum + order[m.name], 0);
  $('#total').textContent = money(total);
  $('#count').textContent = pieces ? pieces + (pieces === 1 ? ' item' : ' items') : 'Nothing chosen yet';
  const words = 'Hello ' + D.title + ', I would like to order:\\n' + list.map((m) => order[m.name] + ' x ' + m.name).join('\\n') + '\\nTotal: ' + money(total);
  $('#send').href = pieces ? 'https://wa.me/' + D.to + '?text=' + encodeURIComponent(words) : '#';
  document.querySelectorAll('.step').forEach((s) => { s.querySelector('b').textContent = order[s.dataset.name] ?? 0; });
}
const change = (name, by) => { order[name] = Math.max(0, (order[name] ?? 0) + by); if (!order[name]) delete order[name]; show(); };
$('#list').append(...D.menu.map((m) => {
  if (m.section) return make('h2', { textContent: m.section });
  const step = make('div', { className: 'step' }, make('button', { textContent: '−', ariaLabel: 'One less ' + m.name, onclick: () => change(m.name, -1) }), make('b', { textContent: 0 }), make('button', { textContent: '+', ariaLabel: 'One more ' + m.name, onclick: () => change(m.name, 1) }));
  step.dataset.name = m.name;
  return make('div', { className: 'item' }, make('div', { className: 'grow' }, m.name, make('small', { textContent: m.price === null ? m.detail : money(m.price) })), step);
}));
show();`,
  },
  checklist: {
    name: 'To-do list', about: 'Tick things off. It remembers', extras: [],
    items: 'What is on the list, one on each line',
    start: { title: 'My list', note: '', items: ['First thing', 'Second thing'], colour: 'blue' },
    css: `form { margin: 20px 0; } li { display: flex; align-items: center; border-bottom: 1px solid var(--line); min-height: 60px; } li label { display: flex; align-items: center; gap: 14px; flex: 1; min-width: 0; padding: 14px 0; cursor: pointer; font-size: 1rem; color: var(--ink); } li input { width: 26px; height: 26px; min-height: 0; flex: none; accent-color: var(--strong); } li.done span { text-decoration: line-through; color: var(--soft); } progress { width: 100%; height: 10px; accent-color: var(--strong); }`,
    body: (s) => `${top(s)}
<p id="left" class="note" role="status"></p><progress id="bar" max="1" value="0"></progress>
<form class="row"><input id="new" class="grow" aria-label="Add to the list" placeholder="Add something"><button class="go">Add</button></form>
<ul id="list"></ul><p><button class="plain" id="clear">Remove finished</button></p>`,
    script: `const kept = load({ start: [], list: [] });
let list = merge(kept, D.items, (x) => x.name);
function show() {
  save({ start: D.items, list });
  const done = list.filter((x) => x.done).length;
  $('#left').textContent = !list.length ? 'Nothing here yet.' : done === list.length ? 'All done!' : done + ' of ' + list.length + ' done';
  $('#bar').value = list.length ? done / list.length : 0;
  $('#clear').hidden = !done;
  $('#list').replaceChildren(...list.map((x) => make('li', { className: x.done ? 'done' : '' },
    make('label', {}, make('input', { type: 'checkbox', checked: Boolean(x.done), onchange: (e) => { x.done = e.target.checked; show(); } }), make('span', { className: 'grow', textContent: x.name })),
    make('button', { className: 'plain', textContent: '✕', ariaLabel: 'Remove ' + x.name, onclick: () => { list = list.filter((y) => y !== x); show(); } }))));
}
$('form').addEventListener('submit', (e) => { e.preventDefault(); const name = $('#new').value.trim(); if (name) list.push({ name }); $('#new').value = ''; show(); });
$('#clear').addEventListener('click', () => { list = list.filter((x) => !x.done); show(); });
show();`,
  },
  habits: {
    name: 'Habit tracker', about: 'Seven days at a glance, with streaks', extras: [],
    items: 'Your habits, one on each line',
    start: { title: 'My habits', note: 'Tap a day when you have done it.', items: ['Drink water', 'Walk 20 minutes', 'Read'], colour: 'teal' },
    css: `main { max-width: 760px; } .habit { padding: 16px 0; border-top: 1px solid var(--line); } .habit .row { margin-bottom: 10px; } .streak { color: var(--strong); font-weight: 650; white-space: nowrap; } .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; } .days button { padding: 0; min-height: 56px; flex-direction: column; font-size: .8rem; line-height: 1.25; color: var(--soft); font-weight: 500; } .days b { font-size: 1.05rem; color: var(--ink); } .days [aria-pressed=true], .days [aria-pressed=true] b { background: var(--a); color: var(--on); border-color: var(--a); } .days .now { border: 2px solid var(--strong); }`,
    body: (s) => `${top(s)}\n<div id="list"></div>`,
    script: `const done = load({});
const back = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return d; };
const streak = (days) => { let n = 0; let at = days.includes(today()) ? 0 : 1; while (days.includes(today(back(at)))) { n += 1; at += 1; } return n; };
function show() {
  $('#list').replaceChildren(...D.items.map((name) => {
    const days = done[name] ?? [];
    const run = streak(days);
    return make('section', { className: 'habit' },
      make('div', { className: 'row' }, make('b', { className: 'grow', textContent: name }), make('span', { className: 'streak', textContent: run ? run + (run === 1 ? ' day' : ' days') + ' in a row' : '' })),
      make('div', { className: 'days' }, ...[6, 5, 4, 3, 2, 1, 0].map((n) => {
        const day = back(n);
        const key = today(day);
        const on = days.includes(key);
        return make('button', { className: n ? '' : 'now', ariaPressed: String(on), ariaLabel: name + ', ' + day.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }), onclick: () => { done[name] = on ? days.filter((x) => x !== key) : [...days, key]; save(done); show(); } },
          make('span', { textContent: day.toLocaleDateString('en-IN', { weekday: 'short' }) }), make('b', { textContent: day.getDate() }));
      })));
  }));
}
show();`,
  },
  expenses: {
    name: 'Expense tracker', about: 'Add what you spend, see totals by type', extras: [],
    items: 'Types of spending, one on each line',
    start: { title: 'My spending', note: '', items: ['Food', 'Travel', 'Shopping', 'Bills', 'Other'], colour: 'navy' },
    css: `form { display: grid; gap: 12px; margin: 20px 0 8px; grid-template-columns: 1fr 1fr; } form button { grid-column: 1 / -1; } .bars li { padding: 8px 0; } .bars .row { justify-content: space-between; } .track { height: 10px; border-radius: 5px; background: var(--line); overflow: hidden; } .track i { display: block; height: 100%; background: var(--a); border-radius: 5px; } .all li { display: flex; gap: 12px; align-items: center; border-top: 1px solid var(--line); min-height: 60px; } .all small { display: block; color: var(--soft); } .head { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; justify-content: space-between; } .head .big { white-space: nowrap; } .month { width: auto; }`,
    body: (s) => `${top(s)}
<div class="head"><div><span class="note" id="label"></span><div class="big" id="total">₹0</div></div><select id="month" class="month" aria-label="Month"></select></div>
<form><label><span>Amount</span><input id="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required></label><label><span>Type</span><select id="type"></select></label><label><span>What for (optional)</span><input id="what"></label><label><span>Date</span><input id="date" type="date" required></label><button class="go">Add</button></form>
<h2>By type</h2><ul class="bars" id="bars"></ul><h2>All of it</h2><ul class="all" id="all"></ul>`,
    script: `let list = load([]);
let month = today().slice(0, 7);
$('#date').value = today();
$('#type').append(...D.items.map((t) => make('option', { textContent: t })));
const nameOf = (m) => new Date(m + '-15').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const empty = (text) => make('p', { className: 'note', textContent: text });
function show() {
  const months = [...new Set([today().slice(0, 7), month, ...list.map((x) => x.date.slice(0, 7))])].sort().reverse();
  $('#month').replaceChildren(...months.map((m) => make('option', { value: m, textContent: nameOf(m), selected: m === month })));
  const mine = list.filter((x) => x.date.startsWith(month)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const total = mine.reduce((sum, x) => sum + x.amount, 0);
  $('#label').textContent = 'Spent in ' + nameOf(month);
  $('#total').textContent = money(total);
  const types = {};
  for (const x of mine) types[x.type] = (types[x.type] ?? 0) + x.amount;
  $('#bars').replaceChildren(...(mine.length ? Object.entries(types).sort((a, b) => b[1] - a[1]).map(([type, sum]) => {
    const fill = make('i');
    fill.style.width = (sum / total) * 100 + '%';
    return make('li', {}, make('div', { className: 'row' }, make('span', { textContent: type }), make('b', { textContent: money(sum) })), make('div', { className: 'track' }, fill));
  }) : [empty('Nothing added this month.')]));
  $('#all').replaceChildren(...mine.map((x) => make('li', {}, make('div', { className: 'grow' }, x.what || x.type, make('small', { textContent: new Date(x.date + 'T12:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ', ' + x.type })), make('b', { textContent: money(x.amount) }),
    make('button', { className: 'plain', textContent: '✕', ariaLabel: 'Remove ' + (x.what || x.type), onclick: () => { list = list.filter((y) => y !== x); save(list); show(); } }))));
}
$('#month').addEventListener('change', (e) => { month = e.target.value; show(); });
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  list.push({ amount: Number($('#amount').value), type: $('#type').value, what: $('#what').value.trim(), date: $('#date').value });
  month = $('#date').value.slice(0, 7);
  save(list);
  $('#amount').value = '';
  $('#what').value = '';
  show();
});
show();`,
  },
  timer: {
    name: 'Focus timer', about: 'Work and break rounds with a sound', extras: ['minutes', 'rest'],
    items: '',
    start: { title: 'Focus', note: '', items: [], minutes: 25, rest: 5, colour: 'red' },
    css: `main { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; } .ring { position: relative; width: min(74vw, 340px); aspect-ratio: 1; margin: 12px 0 28px; } .ring svg { width: 100%; height: 100%; transform: rotate(-90deg); } circle { fill: none; stroke-width: 7; stroke: var(--line); } #arc { stroke: var(--strong); stroke-linecap: round; transition: stroke-dashoffset .3s linear; } .ring div { position: absolute; inset: 0; display: grid; place-content: center; } #time { font-size: clamp(3rem, 16vw, 4.6rem); } .go { min-width: 120px; }`,
    body: (s) => `${top(s)}
<div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="55"></circle><circle id="arc" cx="60" cy="60" r="55" pathLength="100" stroke-dasharray="100"></circle></svg><div><span class="big" id="time" role="timer"></span><span class="note" id="part" role="status"></span></div></div>
<div class="row"><button class="go" id="go">Start</button><button id="skip">Skip</button><button id="reset">Reset</button></div><p class="note" id="rounds"></p>`,
    script: `let work = true;
let left = D.minutes * 60;
let ends = 0;
let sound = null;
const state = load({ day: today(), rounds: 0 });
const whole = () => (work ? D.minutes : D.rest) * 60;
function show() {
  const s = Math.max(0, Math.ceil(left));
  $('#time').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  $('#part').textContent = work ? 'Work' : 'Break';
  $('#arc').style.strokeDashoffset = 100 - (left / whole()) * 100;
  $('#go').textContent = ends ? 'Pause' : 'Start';
  if (state.day !== today()) Object.assign(state, { day: today(), rounds: 0 });
  $('#rounds').textContent = state.rounds ? state.rounds + (state.rounds === 1 ? ' round' : ' rounds') + ' finished today' : '';
}
function beep() {
  if (!sound) return;
  for (const at of [0, 0.35, 0.7]) {
    const tone = sound.createOscillator();
    const volume = sound.createGain();
    tone.frequency.value = 740;
    volume.gain.setValueAtTime(0.25, sound.currentTime + at);
    volume.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + at + 0.3);
    tone.connect(volume).connect(sound.destination);
    tone.start(sound.currentTime + at);
    tone.stop(sound.currentTime + at + 0.3);
  }
}
function next(finished) {
  if (finished && work) { state.rounds += 1; save(state); }
  work = !work;
  left = whole();
  if (ends) ends = Date.now() + left * 1000;
  show();
}
setInterval(() => { if (!ends) return; left = (ends - Date.now()) / 1000; if (left <= 0) { beep(); next(true); } else show(); }, 250);
$('#go').addEventListener('click', () => { sound ??= new AudioContext(); sound.resume(); if (ends) { left = (ends - Date.now()) / 1000; ends = 0; } else ends = Date.now() + left * 1000; show(); });
$('#skip').addEventListener('click', () => next(false));
$('#reset').addEventListener('click', () => { ends = 0; work = true; left = whole(); show(); });
show();`,
  },
  quiz: {
    name: 'Quiz', about: 'Your own questions, with a score', extras: [],
    items: 'One question on each line: question | right answer | wrong | wrong',
    start: { title: 'Quick quiz', note: '', items: ['Which planet is known as the Red Planet? | Mars | Venus | Jupiter', 'How many days are there in a leap year? | 366 | 365 | 364', 'What is 12 × 12? | 144 | 124 | 142'], colour: 'purple' },
    css: `#step { font-weight: 650; color: var(--strong); margin-bottom: 8px; } #ask { font-size: 1.5rem; font-weight: 650; line-height: 1.3; margin-bottom: 20px; overflow-wrap: anywhere; } .answers { display: grid; gap: 12px; } .answers button { justify-content: flex-start; text-align: left; min-height: 60px; padding: 12px 18px; overflow-wrap: anywhere; } .answers button:disabled { opacity: 1; } .answers .right { border: 2px solid #1d7a4c; } .answers .wrong { border: 2px solid #b3312c; } .answers .right::after { content: "✓ Right"; margin-left: auto; padding-left: 12px; white-space: nowrap; } .answers .wrong::after { content: "✕ Not this"; margin-left: auto; padding-left: 12px; white-space: nowrap; } #next { margin-top: 20px; }`,
    body: (s) => `${top(s)}
<section id="play"><p id="step"></p><p id="ask"></p><div class="answers" id="answers"></div><button class="go" id="next" hidden>Next</button></section>
<section id="end" hidden><p class="note">Your score</p><div class="big" id="score"></div><p id="best" class="note"></p><button class="go" id="again">Play again</button></section>`,
    more: (s) => ({ ask: s.items.map((i) => i.split('|').map((p) => p.trim()).filter(Boolean)).filter((p) => p.length > 2).map(([q, ...a]) => ({ q, a })) }),
    script: `let at = 0;
let score = 0;
const mix = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
let ask = mix(D.ask);
function show() {
  const over = at >= ask.length;
  $('#play').hidden = over;
  $('#end').hidden = !over;
  if (over) {
    const best = Math.max(score, load(0));
    save(best);
    $('#score').textContent = score + ' of ' + ask.length;
    $('#best').textContent = ask.length ? 'Your best: ' + Math.min(best, ask.length) : 'Add questions first, like: question | right answer | wrong answer';
    return;
  }
  const { q, a } = ask[at];
  $('#step').textContent = 'Question ' + (at + 1) + ' of ' + ask.length;
  $('#ask').textContent = q;
  $('#next').hidden = true;
  $('#answers').replaceChildren(...mix(a).map((text) => make('button', { textContent: text, onclick: (e) => {
    if (text === a[0]) score += 1; else e.currentTarget.className = 'wrong';
    for (const b of $('#answers').children) { b.disabled = true; if (b.textContent === a[0]) b.className = 'right'; }
    $('#next').textContent = at + 1 < ask.length ? 'Next' : 'See score';
    $('#next').hidden = false;
    $('#next').focus();
  } })));
}
$('#next').addEventListener('click', () => { at += 1; show(); });
$('#again').addEventListener('click', () => { at = 0; score = 0; ask = mix(D.ask); show(); });
show();`,
  },
  cards: {
    name: 'Flashcards', about: 'Turn the card, then say if you knew it', extras: [],
    items: 'One card on each line, like "Capital of Japan - Tokyo"',
    start: { title: 'My flashcards', note: 'Tap the card to turn it.', items: ['Capital of Japan - Tokyo', 'H₂O - Water', '7 × 8 - 56'], colour: 'pink' },
    css: `#card { width: 100%; min-height: min(52vh, 340px); padding: 28px; border-radius: 22px; flex-direction: column; gap: 14px; font-size: clamp(1.5rem, 6vw, 2.2rem); line-height: 1.25; overflow-wrap: anywhere; margin: 8px 0 18px; } #card.turned { background: var(--a); color: var(--on); border-color: var(--a); } #card small { font-size: .9rem; font-weight: 500; opacity: .8; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }`,
    body: (s) => `${top(s)}\n<p class="note" id="left" role="status"></p><button id="card"></button><div class="two" id="two"><button id="again">Not yet</button><button class="go" id="knew">I knew it</button></div>`,
    more: (s) => ({ cards: s.items.map(halves).filter(([, b]) => b) }),
    script: `let pile = D.cards.map((_, i) => i);
let turned = false;
function show() {
  const card = D.cards[pile[0]];
  $('#left').textContent = pile.length ? pile.length + (pile.length === 1 ? ' card' : ' cards') + ' to go' : '';
  $('#two').hidden = !turned || !card;
  $('#card').className = turned && card ? 'turned' : '';
  $('#card').replaceChildren(card ? card[turned ? 1 : 0] : D.cards.length ? 'You knew them all!' : 'Add cards first, like: Capital of Japan - Tokyo', make('small', { textContent: card ? (turned ? 'Answer' : 'Tap to turn') : D.cards.length ? 'Tap to start again' : '' }));
}
$('#card').addEventListener('click', () => { if (pile.length) turned = !turned; else pile = D.cards.map((_, i) => i); show(); });
$('#knew').addEventListener('click', () => { pile.shift(); turned = false; show(); });
$('#again').addEventListener('click', () => { pile.push(pile.shift()); turned = false; show(); });
show();`,
  },
  picker: {
    name: 'Picker wheel', about: 'Spin to choose one at random', extras: [],
    items: 'The choices, one on each line',
    start: { title: 'What should we eat?', note: '', items: ['Pizza', 'Dosa', 'Biryani', 'Noodles', 'Momos', 'Salad'], colour: 'orange' },
    css: `main { text-align: center; } .wheel { position: relative; width: min(100%, 420px); margin: 24px auto; } canvas { width: 100%; display: block; } .wheel::before { content: ""; position: absolute; top: -8px; left: 50%; margin-left: -13px; border: 13px solid transparent; border-top: 24px solid var(--ink); z-index: 1; } #pick { min-height: 1.4em; font-size: 1.7rem; font-weight: 700; overflow-wrap: anywhere; } .go { min-width: 180px; }`,
    body: (s) => `${top(s)}\n<div class="wheel"><canvas id="wheel" width="840" height="840" role="img" aria-label="A wheel with the choices"></canvas></div><p id="pick" role="status"></p><button class="go" id="spin">Spin</button>`,
    script: `const canvas = $('#wheel');
const pen = canvas.getContext('2d');
const all = D.items;
const part = (Math.PI * 2) / Math.max(1, all.length);
let turn = 0;
function draw() {
  pen.clearRect(0, 0, 840, 840);
  all.forEach((name, i) => {
    const from = turn + i * part - Math.PI / 2;
    pen.beginPath();
    pen.moveTo(420, 420);
    pen.arc(420, 420, 412, from, from + part);
    pen.fillStyle = 'oklch(' + (i % 2 ? 0.5 : 0.43) + ' 0.11 ' + (i * 360) / all.length + ')';
    pen.fill();
    pen.save();
    pen.translate(420, 420);
    pen.rotate(from + part / 2);
    pen.fillStyle = '#fff';
    pen.textAlign = 'right';
    pen.textBaseline = 'middle';
    pen.font = '600 ' + Math.max(18, Math.min(40, 460 / all.length)) + 'px system-ui, sans-serif';
    pen.fillText(name.length > 18 ? name.slice(0, 17) + '…' : name, 390, 0, 290);
    pen.restore();
  });
}
$('#spin').addEventListener('click', () => {
  if (!all.length) return;
  const chosen = Math.floor(Math.random() * all.length);
  const from = turn % (Math.PI * 2);
  const to = Math.PI * 2 * 6 - (chosen + 0.15 + Math.random() * 0.7) * part;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();
  $('#spin').disabled = true;
  $('#pick').textContent = '';
  const step = (now) => {
    const t = calm ? 1 : Math.min(1, Math.max(0, (now - start) / 3600));
    turn = from + (to - from) * (1 - (1 - t) ** 3);
    draw();
    if (t < 1) { requestAnimationFrame(step); return; }
    $('#pick').textContent = all[chosen];
    $('#spin').disabled = false;
  };
  requestAnimationFrame(step);
});
draw();`,
  },
  split: {
    name: 'Bill splitter', about: 'Share a bill, with tax and tip', extras: [],
    items: 'Who is sharing, one on each line',
    start: { title: 'Split the bill', note: '', items: ['Me', 'Friend 1', 'Friend 2'], colour: 'green' },
    css: `form { display: grid; gap: 14px; margin: 20px 0; } .three { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .sum { background: var(--a); color: var(--on); border-radius: 18px; padding: 22px; margin: 22px 0; } li label { display: flex; gap: 14px; align-items: center; border-top: 1px solid var(--line); min-height: 60px; font-size: 1rem; color: var(--ink); } li input { width: 26px; height: 26px; min-height: 0; flex: none; accent-color: var(--strong); }`,
    body: (s) => `${top(s)}
<form><label><span>Bill</span><input id="bill" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label><div class="three"><label><span>Tax %</span><input id="tax" type="number" inputmode="decimal" min="0" value="0"></label><label><span>Tip %</span><input id="tip" type="number" inputmode="decimal" min="0" value="0"></label></div></form>
<div class="sum" role="status"><span>Each person pays</span><div class="big" id="each">₹0</div><span id="total"></span></div><h2>Who is sharing</h2><ul id="who"></ul>`,
    script: `const off = new Set();
const number = (id) => Math.max(0, Number($(id).value) || 0);
function show() {
  const total = number('#bill') * (1 + (number('#tax') + number('#tip')) / 100);
  const people = D.items.length - off.size;
  $('#each').textContent = people ? money(Math.max(0, Math.ceil((total / people) * 100 - 0.0001)) / 100) : 'Pick someone';
  $('#total').textContent = money(total) + ' in all, ' + people + (people === 1 ? ' person' : ' people');
}
$('#who').append(...D.items.map((name, i) => make('li', {}, make('label', {}, make('input', { type: 'checkbox', checked: true, onchange: (e) => { if (e.target.checked) off.delete(i); else off.add(i); show(); } }), make('span', { className: 'grow', textContent: name })))));
$('form').addEventListener('input', show);
$('form').addEventListener('submit', (e) => e.preventDefault());
show();`,
  },
  pairs: {
    name: 'Memory game', about: 'Find the matching pairs', extras: [],
    items: 'What is on the cards: words or emoji, one on each line',
    start: { title: 'Find the pairs', note: '', items: ['🐘', '🦚', '🌻', '🍉', '🚲', '🎈', '🌙', '🪁'], colour: 'teal' },
    css: `main { max-width: 560px; } .board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 18px 0; } .board button { aspect-ratio: 1; min-height: 0; padding: 4px; font-size: clamp(1rem, 7vw, 2.6rem); overflow: hidden; background: var(--a); color: var(--on); border-color: var(--a); } .board .word { font-size: clamp(.7rem, 3.2vw, 1.05rem); overflow-wrap: anywhere; } .board .open { background: var(--card); color: var(--ink); border-color: var(--strong); } .board .found { opacity: .55; }`,
    body: (s) => `${top(s)}\n<p class="note" id="say" role="status"></p><div class="board" id="board"></div><button class="go" id="again">New game</button>`,
    script: `const faces = [...new Set(D.items)].slice(0, 12);
let cards = [];
let open = [];
let turns = 0;
let wait = 0;
function show() {
  const over = cards.length && cards.every((c) => c.found);
  if (over) { const best = Math.min(turns, load(Infinity)); save(best); $('#say').textContent = 'Done in ' + turns + ' turns. Your best is ' + best + '.'; } else $('#say').textContent = turns + (turns === 1 ? ' turn' : ' turns');
  $('#board').replaceChildren(...cards.map((c, i) => {
    const seen = c.found || open.includes(i);
    return make('button', { className: (seen ? 'open ' : '') + (c.found ? 'found ' : '') + ([...c.face].length > 3 ? 'word' : ''), textContent: seen ? c.face : '', ariaLabel: seen ? c.face : 'Card ' + (i + 1) + ', face down', disabled: c.found, onclick: () => pick(i) });
  }));
}
function close() { clearTimeout(wait); wait = 0; open = []; }
function pick(i) {
  if (wait) close();
  if (open.includes(i)) return;
  open.push(i);
  if (open.length === 2) {
    turns += 1;
    const [a, b] = open.map((n) => cards[n]);
    if (a.face === b.face) { a.found = true; b.found = true; open = []; } else wait = setTimeout(() => { close(); show(); }, 900);
  }
  show();
  $('#board').children[i].focus();
}
function start() {
  close();
  turns = 0;
  cards = [...faces, ...faces].map((face) => ({ face, at: Math.random() })).sort((a, b) => a.at - b.at);
  show();
}
$('#again').addEventListener('click', start);
start();`,
  },
  snake: {
    name: 'Snake game', about: 'Swipe, or use the arrow keys', extras: [],
    items: '',
    start: { title: 'Snake', note: 'Swipe on the board, or use the arrow keys.', items: [], colour: 'green' },
    css: `main { max-width: 480px; text-align: center; padding-bottom: 20px; } canvas { width: 100%; max-width: min(58vh, 100vh - 400px); min-width: 200px; aspect-ratio: 1; display: block; margin: 12px auto; border-radius: 16px; background: var(--card); border: 1px solid var(--line); touch-action: none; } .pad { display: grid; grid-template-columns: repeat(3, 64px); gap: 8px; justify-content: center; margin-top: 12px; } .pad button { padding: 0; font-size: 1.2rem; min-height: 52px; } #up { grid-column: 2; } #left { grid-column: 1; } #say { font-weight: 650; margin: 0; } @media (hover: hover) and (pointer: fine) { .pad { display: none; } canvas { max-width: 58vh; } }`,
    body: (s) => `${top(s)}\n<p id="say" role="status"></p><canvas id="board" width="640" height="640" role="img" aria-label="The game board"></canvas><button class="go" id="go">Play</button>
<div class="pad"><button id="up" aria-label="Up">▲</button><button id="left" aria-label="Left">◀</button><button id="down" aria-label="Down">▼</button><button id="right" aria-label="Right">▶</button></div>`,
    script: `const pen = $('#board').getContext('2d');
const SIDE = 16;
const BOX = 640 / SIDE;
const WAYS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
let snake = [[8, 8], [7, 8], [6, 8]];
let food = [12, 8];
let way = 'right';
let asked = [];
let clock = 0;
const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(name);
const probe = make('i'); // turns a mixed colour into one the canvas can use
probe.style.cssText = 'position:absolute;color:var(--strong)';
document.body.append(probe);
function draw() {
  pen.clearRect(0, 0, 640, 640);
  pen.fillStyle = '#d8433b';
  pen.beginPath();
  pen.arc((food[0] + 0.5) * BOX, (food[1] + 0.5) * BOX, BOX * 0.36, 0, 7);
  pen.fill();
  pen.fillStyle = getComputedStyle(probe).color;
  snake.forEach(([x, y], i) => { pen.globalAlpha = i ? 0.75 : 1; pen.beginPath(); pen.roundRect(x * BOX + 2, y * BOX + 2, BOX - 4, BOX - 4, 10); pen.fill(); });
  pen.globalAlpha = 1;
}
const score = () => snake.length - 3;
const say = () => { $('#say').textContent = 'Score ' + score() + ' · Best ' + Math.max(score(), load(0)); };
function over() {
  clearTimeout(clock);
  clock = 0;
  save(Math.max(score(), load(0)));
  say();
  $('#say').textContent = 'Game over. ' + $('#say').textContent;
  $('#go').textContent = 'Play again';
  $('#go').hidden = false;
}
function step() {
  const next = asked.shift();
  if (next && WAYS[next][0] + WAYS[way][0] !== 0) way = next;
  const head = [snake[0][0] + WAYS[way][0], snake[0][1] + WAYS[way][1]];
  const eats = head[0] === food[0] && head[1] === food[1];
  const body = eats ? snake : snake.slice(0, -1);
  if (head.some((v) => v < 0 || v >= SIDE) || body.some(([x, y]) => x === head[0] && y === head[1])) { over(); return; }
  snake = [head, ...body];
  if (eats) {
    const free = [];
    for (let x = 0; x < SIDE; x += 1) for (let y = 0; y < SIDE; y += 1) if (!snake.some(([a, b]) => a === x && b === y)) free.push([x, y]);
    if (!free.length) { over(); return; }
    food = free[Math.floor(Math.random() * free.length)];
    say();
  }
  draw();
  clock = setTimeout(step, Math.max(80, 190 - score() * 4));
}
const turn = (to) => { if (asked.length < 2) asked.push(to); };
$('#go').addEventListener('click', () => { snake = [[8, 8], [7, 8], [6, 8]]; way = 'right'; asked = []; food = [12, 8]; $('#go').hidden = true; say(); draw(); clearTimeout(clock); clock = setTimeout(step, 300); });
for (const id of Object.keys(WAYS)) $('#' + id).addEventListener('pointerdown', () => turn(id));
document.addEventListener('keydown', (e) => { const to = e.key.replace('Arrow', '').toLowerCase(); if (WAYS[to] && e.key.startsWith('Arrow')) { e.preventDefault(); turn(to); } });
let touch = null;
$('#board').addEventListener('pointerdown', (e) => { touch = [e.clientX, e.clientY]; });
$('#board').addEventListener('pointermove', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch[0];
  const dy = e.clientY - touch[1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  touch = [e.clientX, e.clientY];
});
addEventListener('pointerup', () => { touch = null; });
say();
draw();`,
  },
};

// Writes the whole file for a list of facts.
export function writePage(s) {
  const kind = KINDS[s.kind];
  const script = kind.script ? `\n<script>\nconst D = ${data({ key: s.key, title: s.title, items: s.items, date: s.date || '', minutes: s.minutes, rest: s.rest, ...kind.more?.(s) })};\n${HELPERS}\n${kind.script}\n</script>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(s.title)}</title>
<style>${css(s)}
${kind.css}</style>
</head>
<body>
${kind.bare ? kind.body(s) : `<main>\n${kind.body(s)}\n</main>`}${script}
</body>
</html>
`;
}
