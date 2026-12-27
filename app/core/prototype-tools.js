// More ready-made ones: small tools and two classic games. The same shape as in prototype-kinds.js.
import { top } from './page-parts.js';

const tool = (name, about, start, rest) => ({ name, about, extras: [], items: '', ...rest, start: { note: '', items: [], colour: 'blue', ...start } });
const PAD = ['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '( )', '='];
const DIAL = '.form { display: grid; gap: 14px; margin: 20px 0; } .sum { background: var(--a); color: var(--on); border-radius: 18px; padding: 22px; margin: 22px 0; } .sum p { margin: 6px 0 0; }';

export const TOOLS = {
  calculator: tool('Calculator', 'A big, simple calculator that keeps your last sums', { title: 'Calculator', colour: 'navy' }, {
    css: 'main { max-width: 420px; } #sum { min-height: 1.6em; text-align: right; color: var(--soft); overflow-wrap: anywhere; } #answer { text-align: right; min-height: 1.2em; margin-bottom: 14px; overflow-wrap: anywhere; } .pad { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; } .pad button { min-height: 62px; padding: 0; font-size: 1.35rem; } #old { margin-top: 20px; } #old button { width: 100%; justify-content: flex-end; font-weight: 500; }',
    body: (s) => `${top(s)}<p id="sum"></p><div class="big" id="answer" role="status">0</div><div class="pad">${PAD.map((k) => `<button${/[=]/.test(k) ? ' class="go"' : ''} aria-label="${{ C: 'Clear', '⌫': 'Delete last', '÷': 'Divide', '×': 'Times', '−': 'Minus', '+': 'Plus', '=': 'Equals', '( )': 'Bracket' }[k] ?? k}" data-key="${k}">${k}</button>`).join('')}</div><ul id="old"></ul>`,
    script: `let sum = '';
let old = load([]);
let done = false;
// Works a sum out by the usual rules: brackets, then × and ÷, then + and −. "50%" is 0.5, and "200 + 10%" is 220.
function work(text) {
  const parts = text.match(/\\d+\\.?\\d*|\\.\\d+|[-+×÷%()−]/g) ?? [];
  let i = 0;
  const one = () => {
    if (parts[i] === '−') { i += 1; return { v: -one().v }; }
    let v;
    if (parts[i] === '(') { i += 1; v = add(); if (parts[i] === ')') i += 1; } else { v = Number(parts[i]); i += 1; }
    let share = false;
    while (parts[i] === '%') { v /= 100; share = true; i += 1; }
    return { v, share };
  };
  const times = () => { let a = one(); while (parts[i] === '×' || parts[i] === '÷' || parts[i] === '(') { const by = parts[i] !== '÷'; if (parts[i] !== '(') i += 1; const b = one(); a = { v: by ? a.v * b.v : a.v / b.v }; } return a; };
  const add = () => { let a = times().v; while (parts[i] === '+' || parts[i] === '−') { const sign = parts[i] === '+' ? 1 : -1; i += 1; const b = times(); a += sign * (b.share ? a * b.v : b.v); } return a; };
  const v = add();
  return Number.isFinite(v) ? Number(v.toPrecision(12)) : NaN;
}
const nice = (v) => (Number.isNaN(v) ? 'Not possible' : v.toLocaleString('en-IN', { maximumFractionDigits: 10 }));
function show() {
  $('#sum').textContent = sum;
  const ready = sum && /[\\d)%]$/.test(sum);
  if (!sum) $('#answer').textContent = '0'; else if (ready) $('#answer').textContent = nice(work(sum));
  $('#old').replaceChildren(...old.map((x) => make('li', {}, make('button', { className: 'plain', textContent: x.sum + ' = ' + nice(x.v), onclick: () => { sum = String(x.v).replace('-', '−'); done = false; show(); } }))));
}
function press(k) {
  if (k === 'C') sum = ''; else if (k === '⌫') sum = sum.slice(0, -1); else if (k === '=') {
    const v = work(sum);
    if (!sum || Number.isNaN(v)) { show(); return; }
    old = [{ sum, v }, ...old].slice(0, 6); save(old); sum = String(v).replace('-', '−'); show(); done = true; return;
  } else if (k === '( )') { const open = sum.split('(').length - sum.split(')').length; sum += open > 0 && /[\\d)%]$/.test(sum) ? ')' : '('; } else {
    if (done && /[\\d.]/.test(k)) sum = '';
    if (/[+×÷%]/.test(k) && !sum) return;
    if (/[+×÷−]/.test(k) && /[+×÷−]$/.test(sum)) sum = sum.slice(0, -1);
    if (k === '.' && /\\.\\d*$/.test(sum)) return;
    if (sum.length < 60) sum += k;
  }
  done = false; show();
}
document.querySelector('.pad').addEventListener('click', (e) => { const k = e.target.dataset.key; if (k) press(k); });
addEventListener('keydown', (e) => { const k = { Enter: '=', '*': '×', '/': '÷', '-': '−', Backspace: '⌫', Escape: 'C', '(': '( )', ')': '( )' }[e.key] ?? e.key; if (/^[\\d.+%=×÷−⌫C]$|^\\( \\)$/.test(k)) { e.preventDefault(); press(k); } });
show();` }),
  bmi: tool('BMI calculator', 'Height and weight to a number, with what it means', { title: 'BMI calculator', note: 'For adults. It is only a rough guide, not a health check.', colour: 'teal' }, {
    css: DIAL,
    body: (s) => `${top(s)}<form class="form"><label><span>Height in cm</span><input id="tall" type="number" inputmode="decimal" min="50" max="250" placeholder="165"></label><label><span>Weight in kg</span><input id="heavy" type="number" inputmode="decimal" min="10" max="400" placeholder="60"></label></form><div class="sum" role="status"><div class="big" id="bmi">0</div><p id="means">Write your height and weight.</p></div><p class="note">Groups used by the World Health Organization. Doctors often use lower limits, such as 23, for people of South Asian background.</p>`,
    script: `const kept = load({}); $('#tall').value = kept.tall ?? ''; $('#heavy').value = kept.heavy ?? '';
function show() {
  const [tall, heavy] = [Number($('#tall').value), Number($('#heavy').value)];
  save({ tall: $('#tall').value, heavy: $('#heavy').value });
  if (tall < 50 || heavy < 10) { $('#bmi').textContent = '0'; $('#means').textContent = 'Write your height and weight.'; return; }
  const bmi = heavy / (tall / 100) ** 2;
  $('#bmi').textContent = bmi.toFixed(1);
  $('#means').textContent = bmi < 18.5 ? 'Under 18.5: underweight' : bmi < 25 ? '18.5 to 24.9: the usual range' : bmi < 30 ? '25 to 29.9: above the usual range' : '30 or more: well above the usual range';
}
$('form').addEventListener('input', show); $('form').addEventListener('submit', (e) => e.preventDefault()); show();` }),
  age: tool('Age calculator', 'Your age to the day, and days to your next birthday', { title: 'How old am I?', colour: 'purple' }, {
    css: DIAL,
    body: (s) => `${top(s)}<form class="form"><label><span>Date of birth</span><input id="born" type="date"></label></form><div class="sum" role="status"><div class="big" id="age">0 years</div><p id="more">Pick a date above.</p></div>`,
    script: `$('#born').max = today(); $('#born').value = load('');
function show() {
  const born = new Date($('#born').value + 'T12:00'); const now = new Date(today() + 'T12:00');
  if (Number.isNaN(born.getTime()) || born > now) return;
  save($('#born').value);
  let months = (now.getFullYear() - born.getFullYear()) * 12 + now.getMonth() - born.getMonth();
  const on = (n) => { const d = new Date(born.getFullYear(), born.getMonth() + n, 1, 12); d.setDate(Math.min(born.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return d; };
  if (on(months) > now) months -= 1;
  const days = Math.round((now - on(months)) / 864e5);
  const next = on((Math.floor(months / 12) + (months % 12 || days ? 1 : 0)) * 12); const left = Math.round((next - now) / 864e5);
  $('#age').textContent = Math.floor(months / 12) + ' years'; $('#more').textContent = (months % 12) + ' months and ' + days + ' days. That is ' + Math.round((now - born) / 864e5).toLocaleString('en-IN') + ' days in all. ' + (left ? left + ' days to your next birthday.' : 'Happy birthday!');
}
$('form').addEventListener('input', show); $('form').addEventListener('submit', (e) => e.preventDefault()); show();` }),
  love: tool('Love calculator', 'Two names, one silly number', { title: 'Love calculator', note: 'Just for fun. Names cannot really tell.', colour: 'pink' }, {
    css: `${DIAL} #heart { font-size: 4.5rem; width: 1.4em; margin: auto; text-align: center; transition: transform .5s; }`,
    body: (s) => `${top(s)}<form class="form"><label><span>First name</span><input id="one" maxlength="40" required></label><label><span>Second name</span><input id="two" maxlength="40" required></label><button class="go">See the number</button></form><div id="heart" aria-hidden="true">💗</div><div class="sum" role="status"><div class="big" id="love">?</div><p id="means">Write two names.</p></div>`,
    script: `$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const names = [$('#one').value, $('#two').value].map((n) => n.trim().toLowerCase()).sort().join('+');
  const n = 40 + ([...names].reduce((h, c) => (h * 33 + c.codePointAt(0)) % 1000003, 7) % 61); // the same two names always get the same number
  $('#love').textContent = n + '%'; $('#heart').style.transform = 'scale(' + (0.6 + n / 120) + ')';
  $('#means').textContent = n > 88 ? 'Made for each other!' : n > 72 ? 'Something is cooking.' : n > 55 ? 'Good friends, at least.' : 'Take it slow!';
});` }),
  notepad: tool('Notes', 'Write notes. They stay on this device', { title: 'My notes', colour: 'yellow' }, {
    css: '.top { display: flex; gap: 10px; margin: 0 0 16px; } textarea { width: 100%; min-height: 46vh; padding: 16px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); color: var(--ink); font: inherit; resize: vertical; } #list button { width: 100%; justify-content: flex-start; margin-bottom: 10px; min-height: 64px; text-align: left; } #list small { display: block; color: var(--soft); font-weight: 400; } .bar { display: flex; justify-content: space-between; margin: 0 0 10px; }',
    body: (s) => `${top(s)}<section id="home"><div class="top"><input id="find" class="grow" type="search" placeholder="Find a note" aria-label="Find a note"><button class="go" id="new">New note</button></div><div id="list"></div></section><section id="edit" hidden><div class="bar"><button id="back">‹ All notes</button><button class="plain" id="gone">Delete</button></div><textarea id="text" aria-label="Your note" placeholder="Start writing"></textarea><p class="note" id="kept" role="status"></p></section>`,
    script: `let notes = load([]); let now = null;
const first = (n) => n.text.trim().split('\\n')[0].slice(0, 60) || 'Empty note';
function home() {
  if (now && !now.text.trim()) { notes = notes.filter((n) => n !== now); save(notes); }
  now = null; $('#home').hidden = false; $('#edit').hidden = true;
  const find = $('#find').value.trim().toLowerCase();
  const seen = notes.filter((n) => n.text.toLowerCase().includes(find)).sort((a, b) => b.at - a.at);
  $('#list').replaceChildren(...(seen.length ? seen.map((n) => make('button', { onclick: () => open(n) }, make('span', { className: 'grow' }, first(n), make('small', { textContent: new Date(n.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) })))) : [make('p', { className: 'note', textContent: notes.length ? 'No note has that.' : 'No notes yet. Press New note.' })]));
}
function open(n) { now = n; $('#home').hidden = true; $('#edit').hidden = false; $('#text').value = n.text; $('#kept').textContent = ''; delete $('#gone').dataset.sure; $('#gone').textContent = 'Delete'; $('#text').focus(); }
$('#new').addEventListener('click', () => { const n = { text: '', at: Date.now() }; notes.push(n); open(n); });
$('#text').addEventListener('input', () => { now.text = $('#text').value; now.at = Date.now(); save(notes); $('#kept').textContent = 'Saved'; });
$('#back').addEventListener('click', home); $('#find').addEventListener('input', home);
$('#gone').addEventListener('click', () => { const b = $('#gone'); if (!b.dataset.sure) { b.dataset.sure = 'yes'; b.textContent = 'Delete for good?'; return; } notes = notes.filter((n) => n !== now); now = null; save(notes); home(); });
home();` }),
  stopwatch: tool('Stopwatch', 'Start, stop and laps', { title: 'Stopwatch', colour: 'red' }, {
    css: 'main { text-align: center; max-width: 460px; } #time { font-size: clamp(3rem, 17vw, 5rem); margin: 28px 0; } .row { justify-content: center; } .row button { min-width: 116px; min-height: 60px; } li { display: flex; justify-content: space-between; padding: 14px 4px; border-top: 1px solid var(--line); font-variant-numeric: tabular-nums; } ol { margin-top: 24px; }',
    body: (s) => `${top(s)}<div class="big" id="time" role="timer">00:00.0</div><div class="row"><button class="go" id="go">Start</button><button id="lap">Lap</button></div><ol id="laps"></ol>`,
    script: `const state = { from: 0, sum: 0, laps: [], ...load({}) };
const gone = () => state.sum + (state.from ? Date.now() - state.from : 0);
const say = (ms) => { const h = Math.floor(ms / 36e5); return (h ? h + ':' : '') + String(Math.floor(ms / 6e4) % 60).padStart(2, '0') + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0') + '.' + Math.floor(ms / 100) % 10; };
function show() {
  $('#time').textContent = say(gone()); $('#go').textContent = state.from ? 'Stop' : state.sum ? 'Go on' : 'Start'; $('#lap').textContent = state.from || !state.sum ? 'Lap' : 'Reset'; $('#lap').disabled = !state.from && !state.sum;
}
function list() { $('#laps').replaceChildren(...state.laps.map((at, i) => make('li', {}, make('span', { textContent: 'Lap ' + (i + 1) }), make('b', { textContent: say(at - (state.laps[i - 1] ?? 0)) }), make('span', { textContent: say(at) }))).reverse()); }
$('#go').addEventListener('click', () => { if (state.from) { state.sum = gone(); state.from = 0; } else state.from = Date.now(); save(state); show(); });
$('#lap').addEventListener('click', () => { if (state.from) state.laps.push(gone()); else Object.assign(state, { sum: 0, laps: [] }); save(state); show(); list(); });
setInterval(() => { if (state.from) show(); }, 60);
show(); list();` }),
  paint: tool('Drawing board', 'Draw with your finger, pick colours, undo', { title: 'Drawing board', colour: 'orange' }, {
    css: 'main { max-width: 820px; padding-top: 14px; } h1 { font-size: 1.3rem; } canvas { display: block; width: 100%; height: 62vh; background: #fff; border: 1px solid var(--line); border-radius: 14px; touch-action: none; cursor: crosshair; } .inks { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; } .inks button { width: 44px; min-height: 44px; padding: 0; border-radius: 50%; } .inks [aria-pressed=true] { outline: 3px solid var(--strong); outline-offset: 2px; } .row { flex-wrap: wrap; } #wide { width: 130px; min-height: 44px; padding: 0; }',
    body: (s) => `${top(s)}<canvas id="paper" role="img" aria-label="Your drawing"></canvas><div class="inks" id="inks"></div><div class="row"><label><span>Thick</span><input id="wide" type="range" min="2" max="40" value="6"></label><button id="undo">Undo</button><button id="clear">Clear</button></div><p class="note">It stays here for next time. Take a screenshot to send it to someone.</p>`,
    script: `const paper = $('#paper'); const pen = paper.getContext('2d');
const INKS = ['#1b1d21', '#e0342b', '#f28b1e', '#f7c815', '#2a9d4e', '#1f78d1', '#7a43c7', '#e2559d', '#8a5a34', '#ffffff'];
let lines = load([]); let ink = INKS[0]; let now = null;
const NAMES = ['Black', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink', 'Brown', 'Eraser'];
$('#inks').append(...INKS.map((c, i) => { const b = make('button', { ariaLabel: NAMES[i], ariaPressed: String(!i), onclick: () => { ink = c; for (const x of $('#inks').children) x.ariaPressed = String(x === b); } }, i === 9 ? '⌫' : ''); b.style.background = c; if (i === 9) b.style.color = '#1b1d21'; return b; }));
function line(l) { const w = paper.width; pen.strokeStyle = pen.fillStyle = l.ink; pen.lineWidth = l.wide * w; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath(); pen.moveTo(l.at[0] * w, l.at[1] * w); if (l.at.length < 4) pen.lineTo(l.at[0] * w + 0.1, l.at[1] * w); for (let i = 2; i < l.at.length; i += 2) pen.lineTo(l.at[i] * w, l.at[i + 1] * w); pen.stroke(); }
function draw() { pen.fillStyle = '#fff'; pen.fillRect(0, 0, paper.width, paper.height); lines.forEach(line); }
function fit() { const b = paper.getBoundingClientRect(); if (!b.width) return; const k = Math.min(2, devicePixelRatio || 1); paper.width = b.width * k; paper.height = b.height * k; draw(); }
const spot = (e) => { const b = paper.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.width].map((v) => Math.round(v * 1e4) / 1e4); };
paper.addEventListener('pointerdown', (e) => { e.preventDefault(); now = { ink, wide: $('#wide').value / paper.getBoundingClientRect().width, at: spot(e) }; lines.push(now); line(now); });
paper.addEventListener('pointermove', (e) => { if (!now) return; for (const m of e.getCoalescedEvents?.() ?? [e]) now.at.push(...spot(m)); line(now); });
addEventListener('pointerup', () => { if (now) { now = null; save(lines); } });
$('#undo').addEventListener('click', () => { lines.pop(); save(lines); draw(); });
$('#clear').addEventListener('click', () => { lines = []; save(lines); draw(); });
fit(); new ResizeObserver(fit).observe(paper);` }),
  tictactoe: tool('Tic tac toe', 'Against the phone, or two people', { title: 'Tic tac toe', colour: 'purple' }, {
    css: 'main { max-width: 440px; text-align: center; } .board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 16px 0; } .board button { aspect-ratio: 1; font-size: clamp(2.6rem, 16vw, 4.4rem); padding: 0; line-height: 1; background: var(--card); } .board button:disabled { opacity: 1; } .board .x { color: var(--strong); } .board .win { background: var(--a); color: var(--on); } #say { font-weight: 700; font-size: 1.15rem; min-height: 1.5em; } .row { justify-content: center; } [aria-pressed=true] { background: var(--a); color: var(--on); }',
    body: (s) => `${top(s)}<div class="row"><button id="solo" aria-pressed="true">Against XO</button><button id="duo" aria-pressed="false">Two people</button></div><p id="say" role="status"></p><div class="board" id="board"></div><p class="note" id="tally"></p><button class="go" id="again">New game</button>`,
    script: `const ROWS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
let cells; let turn; let solo = true; let starts = 'X'; let wait = 0;
const tally = { X: 0, O: 0, draw: 0, ...load({}) };
const won = (c) => ROWS.find(([a, b, d]) => c[a] && c[a] === c[b] && c[a] === c[d]);
const free = (c) => c.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
function look(c, who, deep) { // the best this player can still get
  const w = won(c); if (w) return c[w[0]] === 'O' ? 10 - deep : deep - 10;
  const open = free(c); if (!open.length) return 0;
  const all = open.map((i) => { c[i] = who; const v = look(c, who === 'O' ? 'X' : 'O', deep + 1); c[i] = ''; return v; });
  return who === 'O' ? Math.max(...all) : Math.min(...all);
}
function answer() { // it plays well, with a slip now and then, so you can win
  wait = 0; const open = free(cells); if (won(cells) || !open.length) return;
  const rated = open.map((i) => { cells[i] = 'O'; const v = look(cells, 'X', 0); cells[i] = ''; return [v, i]; }).sort((a, b) => b[0] - a[0]);
  put((Math.random() < 0.22 && rated.length > 2 ? rated[1 + Math.floor(Math.random() * 2)] : rated[0])[1]);
}
function put(i) { cells[i] = turn; turn = turn === 'X' ? 'O' : 'X'; const w = won(cells); if (w) { tally[cells[w[0]]] += 1; save(tally); } else if (!free(cells).length) { tally.draw += 1; save(tally); } show(); if (solo && turn === 'O' && !w) wait = setTimeout(answer, 420); }
function show() {
  const w = won(cells); const full = !free(cells).length;
  $('#say').textContent = w ? (solo ? (cells[w[0]] === 'X' ? 'You win!' : 'XO wins') : cells[w[0]] + ' wins!') : full ? 'A draw' : solo ? (turn === 'X' ? 'Your turn. You are X' : 'XO is thinking') : 'Turn: ' + turn;
  $('#board').replaceChildren(...cells.map((c, i) => make('button', { textContent: c, className: (c === 'X' ? 'x ' : '') + (w && w.includes(i) ? 'win' : ''), ariaLabel: 'Square ' + (i + 1) + (c ? ', ' + c : ', empty'), disabled: Boolean(c || w || (solo && turn === 'O')), onclick: () => put(i) })));
  $('#tally').textContent = 'X ' + tally.X + ' · O ' + tally.O + ' · Draws ' + tally.draw;
}
function start() { clearTimeout(wait); cells = Array(9).fill(''); turn = starts; starts = starts === 'X' ? 'O' : 'X'; show(); if (solo && turn === 'O') wait = setTimeout(answer, 420); }
for (const id of ['solo', 'duo']) $('#' + id).addEventListener('click', () => { solo = id === 'solo'; $('#solo').ariaPressed = String(solo); $('#duo').ariaPressed = String(!solo); starts = 'X'; start(); });
$('#again').addEventListener('click', start); start();` }),
  rps: tool('Rock paper scissors', 'First to five', { title: 'Rock, paper, scissors', note: 'First to 5 wins.', colour: 'green' }, {
    css: 'main { max-width: 460px; text-align: center; } .fight { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; font-size: 4.6rem; margin: 18px 0; } .fight div { background: var(--card); border-radius: 20px; padding: 18px; } .fight small { display: block; font-size: 1rem; color: var(--soft); } .pick { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; } .pick button { font-size: 2.3rem; min-height: 84px; } #say { font-weight: 700; min-height: 1.5em; }',
    body: (s) => `${top(s)}<div class="fight"><div><span id="you">❔</span><small id="mine">You 0</small></div><div><span id="xo">❔</span><small id="theirs">XO 0</small></div></div><p id="say" role="status">Pick one</p><div class="pick"><button aria-label="Rock">✊</button><button aria-label="Paper">✋</button><button aria-label="Scissors">✌️</button></div>`,
    script: `const HANDS = [...document.querySelectorAll('.pick button')]; let score = [0, 0];
HANDS.forEach((b, i) => b.addEventListener('click', () => {
  if (Math.max(...score) >= 5) score = [0, 0];
  const other = Math.floor(Math.random() * 3); const how = (i - other + 3) % 3;
  if (how === 1) score[0] += 1; if (how === 2) score[1] += 1;
  $('#you').textContent = b.textContent; $('#xo').textContent = HANDS[other].textContent; $('#mine').textContent = 'You ' + score[0]; $('#theirs').textContent = 'XO ' + score[1];
  $('#say').textContent = score[0] >= 5 ? 'You win the match! Pick again for a new one.' : score[1] >= 5 ? 'XO wins the match. Pick again for a new one.' : ['Same! Again', 'Point for you', 'Point for XO'][how];
}));` }),
  password: tool('Password maker', 'Strong passwords, made on your device', { title: 'Password maker', note: 'Made here on your device. Nothing is sent or kept.', colour: 'black' }, {
    css: '#word { font: 600 1.35rem/1.4 ui-monospace, Consolas, monospace; background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 18px; overflow-wrap: anywhere; user-select: all; -webkit-user-select: all; } .opts { display: grid; gap: 4px; margin: 18px 0; } .opts label { display: flex; align-items: center; gap: 12px; min-height: 44px; } .opts input[type=checkbox] { width: 24px; height: 24px; min-height: 0; } #strong { font-weight: 650; } .row { flex-wrap: wrap; }',
    body: (s) => `${top(s)}<p id="word"></p><p id="strong" role="status"></p><div class="row"><button class="go" id="new">Another one</button><button id="copy">Copy</button></div><div class="opts"><label><span id="len"></span><input id="long" type="range" min="8" max="40" value="16"></label><label><input type="checkbox" id="caps" checked>Capital letters</label><label><input type="checkbox" id="nums" checked>Numbers</label><label><input type="checkbox" id="signs" checked>Signs like ! and #</label></div>`,
    script: `const SETS = { small: 'abcdefghijkmnpqrstuvwxyz', caps: 'ABCDEFGHJKLMNPQRSTUVWXYZ', nums: '23456789', signs: '!@#$%&*?-_+=' }; // without letters that look alike
const any = (n) => { const most = 4294967296 - (4294967296 % n); for (;;) { const [v] = crypto.getRandomValues(new Uint32Array(1)); if (v < most) return v % n; } };
function show() {
  const sets = ['small', 'caps', 'nums', 'signs'].filter((k) => k === 'small' || $('#' + k).checked).map((k) => SETS[k]);
  const all = sets.join(''); const n = Number($('#long').value);
  const out = [...sets.map((x) => x[any(x.length)]), ...Array.from({ length: n - sets.length }, () => all[any(all.length)])];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = any(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  $('#word').textContent = out.join(''); $('#len').textContent = n + ' letters';
  const bits = n * Math.log2(all.length); $('#strong').textContent = bits > 90 ? 'Very strong' : bits > 64 ? 'Strong' : 'Fine for small things. Make it longer for a bank or email';
}
$('#new').addEventListener('click', show); $('.opts').addEventListener('input', show);
$('#copy').addEventListener('click', () => {
  const range = document.createRange(); range.selectNodeContents($('#word')); const s = getSelection(); s.removeAllRanges(); s.addRange(range);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed here */ }
  $('#copy').textContent = ok ? 'Copied' : 'Selected: now press copy'; setTimeout(() => { $('#copy').textContent = 'Copy'; }, 2500);
});
show();` }),
  converter: tool('Unit converter', 'Length, weight, heat, land, kitchen and data', { title: 'Unit converter', colour: 'teal' }, {
    css: `${DIAL} .sum .big { font-size: 2.1rem; overflow-wrap: anywhere; } .two { display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: end; }`,
    body: (s) => `${top(s)}<form class="form"><label><span>What</span><select id="kind"></select></label><label><span>How much</span><input id="many" type="number" inputmode="decimal" step="any" value="1"></label><div class="two"><label><span>From</span><select id="unitA"></select></label><button type="button" id="swap" aria-label="Swap">⇄</button><label><span>To</span><select id="unitB"></select></label></div></form><div class="sum" role="status"><div class="big" id="out"></div><p id="line"></p></div>`,
    script: `const UNITS = {
  Length: { cm: 0.01, metre: 1, km: 1000, inch: 0.0254, foot: 0.3048, yard: 0.9144, mile: 1609.344, mm: 0.001 },
  Weight: { kg: 1, gram: 0.001, tola: 0.0116638038, quintal: 100, tonne: 1000, pound: 0.45359237, ounce: 0.028349523125 },
  Heat: { '°C': 1, '°F': 1, K: 1 },
  Land: { 'sq foot': 0.09290304, 'sq metre': 1, 'gaj (sq yard)': 0.83612736, acre: 4046.8564224, hectare: 10000 },
  Kitchen: { ml: 1, litre: 1000, teaspoon: 5, tablespoon: 15, 'cup (240 ml)': 240 },
  Speed: { 'km/h': 1, 'mile/h': 1.609344, 'm/s': 3.6 },
  Data: { MB: 1, GB: 1000, TB: 1000000, KB: 0.001 }, Time: { minute: 1, hour: 60, day: 1440, week: 10080, second: 1 / 60 } };
const START = { Length: ['foot', 'cm'], Weight: ['kg', 'pound'], Heat: ['°C', '°F'], Land: ['gaj (sq yard)', 'sq foot'], Kitchen: ['cup (240 ml)', 'ml'], Speed: ['km/h', 'mile/h'], Data: ['GB', 'MB'], Time: ['hour', 'minute'] };
const opts = (id, list, on) => $(id).replaceChildren(...list.map((x) => make('option', { textContent: x, value: x, selected: x === on })));
const heat = (v, a, b) => { const c = a === '°F' ? (v - 32) / 1.8 : a === 'K' ? v - 273.15 : v; return b === '°F' ? c * 1.8 + 32 : b === 'K' ? c + 273.15 : c; };
function kind() { const k = $('#kind').value; opts('#unitA', Object.keys(UNITS[k]), START[k][0]); opts('#unitB', Object.keys(UNITS[k]), START[k][1]); show(); }
function show() {
  const [k, a, b] = ['#kind', '#unitA', '#unitB'].map((q) => $(q).value); const v = Number($('#many').value);
  const out = k === 'Heat' ? heat(v, a, b) : (v * UNITS[k][a]) / UNITS[k][b];
  $('#out').textContent = Number(out.toPrecision(7)).toLocaleString('en-IN', { maximumFractionDigits: 6 }) + ' ' + b; $('#line').textContent = v.toLocaleString('en-IN', { maximumFractionDigits: 6 }) + ' ' + a;
}
opts('#kind', Object.keys(UNITS), 'Length'); $('#kind').addEventListener('change', kind); $('form').addEventListener('input', show); $('form').addEventListener('submit', (e) => e.preventDefault());
$('#swap').addEventListener('click', () => { const a = $('#unitA').value; $('#unitA').value = $('#unitB').value; $('#unitB').value = a; show(); }); kind();` }),
  water: tool('Water tracker', 'Tap for each glass. It starts fresh every day', { title: 'Water today', note: 'Tap the glass each time you drink.', colour: 'blue' }, {
    css: 'main { max-width: 460px; text-align: center; } #glass { width: 170px; height: 220px; margin: 14px auto; padding: 0; border: 5px solid var(--strong); border-top: 0; border-radius: 10px 10px 34px 34px; position: relative; overflow: hidden; display: block; background: var(--card); } #glass i { position: absolute; inset: auto 0 0; background: #4aa8e8; transition: height .5s; } #glass b { position: relative; font-size: 2.4rem; } .row { justify-content: center; } .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; align-items: end; height: 110px; margin-top: 28px; } .days div { display: grid; gap: 4px; font-size: .8rem; color: var(--soft); } .days i { display: block; background: var(--a); border-radius: 5px 5px 0 0; }',
    body: (s) => `${top(s)}<button id="glass" aria-label="Add a glass"><i></i><b id="n">0</b></button><p id="say" role="status"></p><div class="row"><button id="less" aria-label="Take one away">− 1</button><button id="goal"></button></div><div class="days" id="days"></div>`,
    script: `const kept = { goal: 8, days: {}, ...load({}) }; const now = () => kept.days[today()] ?? 0;
function show() {
  save(kept); const n = now();
  $('#n').textContent = n; $('#glass i').style.height = Math.min(100, (n / kept.goal) * 100) + '%'; $('#goal').textContent = 'Goal: ' + kept.goal;
  $('#say').textContent = n >= kept.goal ? 'Goal reached. Well done!' : kept.goal - n + (kept.goal - n === 1 ? ' glass' : ' glasses') + ' to go';
  $('#days').replaceChildren(...[6, 5, 4, 3, 2, 1, 0].map((b) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - b); const bar = make('i'); bar.style.height = Math.min(80, ((kept.days[today(d)] ?? 0) / kept.goal) * 70) + 'px'; return make('div', {}, bar, d.toLocaleDateString('en-IN', { weekday: 'short' })); }));
}
$('#glass').addEventListener('click', () => { kept.days[today()] = now() + 1; show(); });
$('#less').addEventListener('click', () => { kept.days[today()] = Math.max(0, now() - 1); show(); });
$('#goal').addEventListener('click', () => { kept.goal = kept.goal >= 15 ? 4 : kept.goal + 1; show(); });
show();` }),
};
