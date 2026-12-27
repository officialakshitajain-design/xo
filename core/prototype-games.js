// The page around an invented game: it draws what core/game-engine.js decides. The rules live there, the ideas in game-ideas.js.
import { createGame } from './game-engine.js';
import { gamePlan, inventGame } from './game-ideas.js';
import { esc } from './page-parts.js';

const PACE = [0, 0.75, 0.88, 1, 1.15, 1.32];
const ideaOf = (s) => inventGame(s.about, s.seed);
const planOf = (s) => gamePlan(ideaOf(s), PACE[s.pace]);

export const GAMES = {
  invented: {
    name: 'A new game', about: 'XO invents the rules. A different one each time', extras: ['about', 'pace'], ownLook: true,
    items: '',
    start: { title: 'New game', note: '', items: [], colour: 'navy', pace: 3 },
    bare: true,
    css: `body { background: #0f0d22; color: #fff; overflow: hidden; } main { max-width: none; } #game { position: fixed; inset: 0; display: grid; grid-template-rows: auto 1fr; justify-items: center; user-select: none; -webkit-user-select: none; touch-action: none; }
.top { display: flex; gap: 14px; align-items: center; width: min(100%, 77vh); padding: max(8px, env(safe-area-inset-top)) 12px 8px; font-weight: 700; font-variant-numeric: tabular-nums; } .top span:nth-child(2) { margin-left: auto; } .top button { min-height: 44px; min-width: 44px; padding: 0; background: none; color: inherit; border: 0; }
#stage { position: relative; min-height: 0; width: 100%; height: 100%; display: grid; place-items: center; } canvas { display: block; border-radius: 16px; }
#card { position: absolute; inset: 0; display: grid; align-content: safe center; justify-items: center; overflow: auto; padding: 16px; touch-action: auto; } #card > div { width: min(100%, 400px); padding: 22px; border-radius: 20px; background: #fffdf7; color: #1d1a33; box-shadow: 0 18px 50px rgb(0 0 0 / .45); } #card h1 { font-size: 1.65rem; margin: 0 0 10px; } #card ol { list-style: decimal; padding-left: 1.3em; margin: 0 0 16px; display: grid; gap: 7px; line-height: 1.4; } #card .go { width: 100%; background: #5b3fd6; border-color: #5b3fd6; color: #fff; } #end { font-weight: 700; margin: 0 0 12px; } #end:empty { display: none; } .faces { font-size: 1.9rem; margin: 0 0 8px; letter-spacing: .1em; }`,
    body: (s) => { const plan = planOf(s); return `<div id="game"><div class="top"><span id="score">0</span><span id="level">Level 1</span><span id="hearts" aria-live="off">❤️❤️❤️</span><button id="sound" aria-label="Sound" aria-pressed="true">🔊</button></div>
<div id="stage"><canvas id="board" role="img" aria-label="The game"></canvas><div id="card"><div><p class="faces" aria-hidden="true">${plan.hero} ${plan.good.join('')}</p><h1>${esc(s.title)}</h1><p id="end" role="status"></p><ol>${plan.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol><button class="go" id="go">Play</button></div></div></div></div>`; },
    more: (s) => ({ plan: planOf(s) }),
    script: `${createGame.toString()}
const board = $('#board');
const pen = board.getContext('2d');
const plan = D.plan;
const [W, H] = [100, 130];
let u = 4; let game = null; let frame = 0; let last = 0; let loud = true; let audio = null; let shake = 0; let notes = [];
const at = { x: null, y: null, tap: false, hold: false, side: 0 };
const keys = new Set();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const faces = new Map();
// Each face is drawn once and then copied, because emoji are slow to draw.
function face(text, size) {
  const px = Math.max(8, Math.round(size * u));
  const id = text + px;
  if (!faces.has(id)) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(px * 1.5);
    const p = c.getContext('2d');
    p.font = px + 'px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    p.textAlign = 'center'; p.textBaseline = 'middle';
    p.fillText(text, c.width / 2, c.height / 2 + px * 0.06);
    if (faces.size > 90) faces.clear();
    faces.set(id, c);
  }
  return faces.get(id);
}
const show = (text, x, y, size, turn = 0) => { const c = face(text, size); pen.save(); pen.translate(x * u, y * u); if (turn) pen.rotate(turn); pen.drawImage(c, -c.width / 2, -c.height / 2); pen.restore(); };
const dot = (x, y, r) => { pen.beginPath(); pen.arc(x * u, y * u, Math.max(0, r * u), 0, 7); };
function fit() {
  const room = $('#stage').getBoundingClientRect();
  if (room.width < 40 || room.height < 40) return;
  const wide = Math.min(room.width - 12, ((room.height - 12) * W) / H);
  const sharp = Math.min(2, devicePixelRatio || 1);
  board.style.width = wide + 'px'; board.style.height = (wide * H) / W + 'px';
  board.width = Math.round(wide * sharp); board.height = Math.round((wide * H * sharp) / W);
  u = board.width / W; faces.clear();
  draw();
}
const specks = Array.from({ length: 46 }, (_, i) => [(i * 37.7) % 100, (i * 61.3) % 130, 0.25 + ((i * 7) % 5) / 9]);
function ring(x, y, r, bad) {
  pen.lineWidth = 0.75 * u;
  if (!bad) { pen.strokeStyle = 'rgb(150 255 190 / .9)'; dot(x, y, r); pen.stroke(); return; }
  pen.strokeStyle = 'rgb(255 110 110 / .95)'; pen.beginPath();
  for (let i = 0; i <= 20; i += 1) { const a = (i / 20) * Math.PI * 2; const k = i % 2 ? r * 1.16 : r * 0.92; pen[i ? 'lineTo' : 'moveTo']((x + Math.cos(a) * k) * u, (y + Math.sin(a) * k) * u); }
  pen.stroke();
}
function draw() {
  const s = game ? game.state : null;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  const sky = pen.createLinearGradient(0, 0, 0, board.height);
  sky.addColorStop(0, plan.sky[0]); sky.addColorStop(1, plan.sky[1]);
  pen.fillStyle = sky; pen.fillRect(0, 0, board.width, board.height);
  if (shake > 0 && !calm) pen.translate(Math.sin(shake * 70) * shake * 4 * u, Math.cos(shake * 57) * shake * 3 * u);
  pen.fillStyle = 'rgb(255 255 255 / .16)';
  for (const [x, y, r] of specks) { dot(x, y, r); pen.fill(); }
  pen.fillStyle = 'rgb(255 255 255 / .07)'; pen.strokeStyle = 'rgb(255 255 255 / .16)'; pen.lineWidth = 0.6 * u;
  if (plan.move === 'slide') pen.fillRect(0, 116 * u, W * u, 14 * u);
  if (plan.move === 'flip') { pen.fillRect(0, 122.5 * u, W * u, 8 * u); pen.fillRect(0, 0, W * u, 7.5 * u); }
  if (plan.move === 'lanes') for (const x of [35, 65]) { pen.setLineDash([5 * u, 5 * u]); pen.lineDashOffset = -(s ? s.time * 34 * u : 0); pen.beginPath(); pen.moveTo(x * u, 0); pen.lineTo(x * u, H * u); pen.stroke(); pen.setLineDash([]); }
  if (!s) { show(plan.hero, 50, 65, 22); return; }
  if (plan.move === 'orbit') { dot(s.MID.x, s.MID.y, s.RING); pen.stroke(); dot(s.MID.x, s.MID.y, 3.4); pen.fillStyle = 'rgb(255 255 255 / .35)'; pen.fill(); }
  if (s.net > 0) { dot(s.hero.x, s.hero.y, s.net); pen.fillStyle = 'rgb(255 255 255 / .13)'; pen.fill(); pen.strokeStyle = '#fff'; pen.lineWidth = 0.9 * u; pen.setLineDash([2 * u, 1.4 * u]); pen.stroke(); pen.setLineDash([]); }
  s.tail.slice().reverse().forEach((t) => show((t.bad ? plan.bad : plan.good)[t.face], t.x, t.y, 5.4));
  for (const t of s.things) { const bad = game.isBad(t); ring(t.x, t.y, t.r * 1.02, bad); show((t.bad ? plan.bad : plan.good)[t.face], t.x, t.y, t.r * 1.45, Math.sin(t.turn * 1.4) * 0.14); }
  if (s.echo) { pen.globalAlpha = 0.45; show(plan.hero, s.echo.x, s.echo.y, 9); pen.globalAlpha = 1; pen.strokeStyle = 'rgb(255 110 110 / .8)'; pen.lineWidth = 0.6 * u; dot(s.echo.x, s.echo.y, 5.4); pen.stroke(); }
  if (s.safe <= 0 || calm || Math.floor(s.safe * 9) % 2 === 0) {
    for (const b of s.twin ? [s.hero, s.twin] : [s.hero]) { pen.fillStyle = 'rgb(255 255 255 / .2)'; dot(b.x, b.y, b.r * 1.12); pen.fill(); show(plan.hero, b.x, b.y, b.r * 1.75, plan.move === 'flap' ? s.hero.vy / 160 : 0); }
  }
  if (s.heat > 0.25) { pen.strokeStyle = 'rgb(255 140 60 / ' + s.heat + ')'; pen.lineWidth = 1.4 * u; pen.beginPath(); pen.arc(s.hero.x * u, s.hero.y * u, (s.hero.r + 3) * u, -Math.PI / 2, -Math.PI / 2 + s.heat * Math.PI * 2); pen.stroke(); }
  if (plan.twists.includes('dark')) {
    const reach = (plan.move === 'flap' || plan.move === 'flip' ? 47 : plan.move === 'lanes' ? 52 : 36) * u;
    const [x, y] = [(s.hero.x + (plan.move === 'flap' || plan.move === 'flip' ? 14 : 0)) * u, (s.hero.y - (plan.move === 'lanes' || plan.move === 'slide' ? 14 : 0)) * u];
    const lamp = pen.createRadialGradient(x, y, reach * 0.35, x, y, reach);
    lamp.addColorStop(0, 'rgb(6 5 16 / 0)'); lamp.addColorStop(1, 'rgb(6 5 16 / .96)');
    pen.fillStyle = lamp; pen.fillRect(-20 * u, -20 * u, 140 * u, 170 * u);
  }
  if (plan.twists.includes('wind')) { const blow = Math.round(Math.abs(s.wind) / 5); pen.globalAlpha = 0.75; for (let i = 0; i < blow; i += 1) { pen.save(); pen.translate((50 + (i - (blow - 1) / 2) * 6) * u, 7 * u); const up = plan.move === 'flap'; pen.rotate(up ? (s.wind > 0 ? Math.PI / 2 : -Math.PI / 2) : s.wind > 0 ? 0 : Math.PI); pen.strokeStyle = '#fff'; pen.lineWidth = 0.8 * u; pen.beginPath(); pen.moveTo(-1.4 * u, -2 * u); pen.lineTo(1.4 * u, 0); pen.lineTo(-1.4 * u, 2 * u); pen.stroke(); pen.restore(); } pen.globalAlpha = 1; }
  if (plan.twists.includes('order')) { pen.fillStyle = 'rgb(0 0 0 / .4)'; pen.beginPath(); pen.roundRect(35 * u, 2 * u, 30 * u, 12 * u, 6 * u); pen.fill(); pen.fillStyle = '#fff'; pen.font = '700 ' + 4.2 * u + 'px system-ui'; pen.textBaseline = 'middle'; pen.textAlign = 'right'; pen.fillText('Next', 50 * u, 8.2 * u); show(plan.good[s.wanted], 57, 8, 7.5); }
  if (plan.twists.includes('hunger')) { pen.fillStyle = 'rgb(0 0 0 / .35)'; pen.fillRect(4 * u, 126 * u, 92 * u, 1.8 * u); pen.fillStyle = s.hunger < 0.3 ? '#ff6b6b' : '#ffd166'; pen.fillRect(4 * u, 126 * u, 92 * s.hunger * u, 1.8 * u); }
  if (s.mirror || (s.warn && (calm || Math.floor(s.time * 6) % 2))) { pen.strokeStyle = s.mirror ? '#c89bff' : '#fff'; pen.lineWidth = 2.4 * u; pen.strokeRect(0, 0, W * u, H * u); }
  if (plan.twists.includes('swap') && s.warn) { pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.font = '800 ' + 6 * u + 'px system-ui'; pen.fillText('Get ready: swap!', 50 * u, 24 * u); }
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  for (const n of notes) { pen.globalAlpha = Math.max(0, 1 - n.age / 0.8); pen.fillStyle = n.colour; pen.font = '800 ' + n.size * u + 'px system-ui'; pen.fillText(n.text, n.x * u, (n.y - n.age * 14) * u); for (let i = 0; i < n.bits; i += 1) { const a = (i / n.bits) * 6.28; dot(n.x + Math.cos(a) * n.age * 24, n.y + Math.sin(a) * n.age * 24, 0.9); pen.fill(); } }
  pen.globalAlpha = 1;
}
function tone(freq, length = 0.12, type = 'triangle', to = freq) {
  if (!loud || !audio) return;
  const t = audio.currentTime; const o = audio.createOscillator(); const g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length);
}
function react(s) {
  for (const e of s.events) {
    if (e.type === 'take') { tone(420 * 2 ** (Math.min(12, s.run) / 12), 0.13); notes.push({ text: '+' + e.points, x: e.x, y: e.y, age: 0, colour: '#b9ffd0', size: 6, bits: 7 }); }
    if (e.type === 'hurt') { tone(190, 0.3, 'sawtooth', 70); shake = 0.35; const why = { echo: 'Your echo!', hot: 'Too hot!', hunger: 'Too hungry!' }[e.why] || 'Ouch!'; notes.push({ text: why, x: Math.min(78, Math.max(22, e.x)), y: Math.max(16, e.y), age: 0, colour: '#ff9b9b', size: 6.5, bits: 10 }); }
    if (e.type === 'wrong') { tone(240, 0.12, 'square', 200); notes.push({ text: 'Not yet', x: Math.min(82, Math.max(18, e.x)), y: e.y, age: 0, colour: '#ffd166', size: 5, bits: 0 }); }
    if (e.type === 'cut') { tone(300, 0.2, 'sawtooth', 120); notes.push({ text: 'Snip!', x: e.x, y: e.y, age: 0, colour: '#ff9b9b', size: 5.5, bits: 6 }); }
    if (e.type === 'turn') tone(330, 0.3, 'sine', 660);
    if (e.type === 'level') { tone(523, 0.35, 'triangle', 1046); notes.push({ text: 'Level ' + s.level, x: 50, y: 60, age: -0.4, colour: '#fff', size: 12, bits: 16 }); }
  }
  $('#score').textContent = s.score; $('#level').textContent = 'Level ' + s.level; $('#hearts').textContent = '❤️'.repeat(s.hearts) + '🖤'.repeat(3 - s.hearts);
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const input = { x: at.x, y: at.y, dx: (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), dy: (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0), tap: at.tap, hold: at.hold || keys.has(' '), side: at.side };
  at.tap = false; at.side = 0;
  // Two short steps are steadier than one long one on a slow phone.
  const parts = Math.max(1, Math.ceil(dt / 0.017));
  for (let i = 0; i < parts && dt > 0; i += 1) { react(game.step(i ? { ...input, tap: false, side: 0 } : input, dt / parts)); if (game.state.over) break; }
  shake = Math.max(0, shake - dt); for (const n of notes) n.age += dt; notes = notes.filter((n) => n.age < 0.8);
  draw();
  if (game.state.over) { finish(); return; }
  frame = requestAnimationFrame(loop);
}
function finish() {
  frame = 0;
  const best = Math.max(game.state.score, load(0)); const isBest = game.state.score > load(0); save(best);
  $('#end').textContent = 'You got ' + game.state.score + (isBest ? '. A new best!' : '. Your best is ' + best + '.');
  $('#go').textContent = 'Play again'; $('#card').hidden = false; tone(300, 0.6, 'triangle', 90);
  $('#go').disabled = true; setTimeout(() => { $('#go').disabled = false; $('#go').focus({ preventScroll: true }); }, 500);
}
function begin() {
  try { audio = audio || new AudioContext(); audio.resume(); } catch { audio = null; }
  game = createGame(plan); notes = []; shake = 0; keys.clear(); Object.assign(at, { x: null, y: null, tap: false, hold: false, side: 0 });
  $('#card').hidden = true; last = performance.now(); react(game.state); cancelAnimationFrame(frame); frame = requestAnimationFrame(loop);
}
const place = (e) => { const box = board.getBoundingClientRect(); at.x = ((e.clientX - box.left) / box.width) * W; at.y = ((e.clientY - box.top) / box.height) * H; };
$('#stage').addEventListener('pointerdown', (e) => { if (!frame) return; e.preventDefault(); place(e); at.tap = true; at.hold = true; });
$('#stage').addEventListener('pointermove', (e) => { if (frame && (at.hold || e.pointerType === 'mouse')) place(e); });
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { at.hold = false; });
addEventListener('keydown', (e) => {
  if (!frame || !(e.key.startsWith('Arrow') || e.key === ' ')) return;
  e.preventDefault();
  if (!keys.has(e.key)) { at.tap = e.key === ' ' || e.key === 'ArrowUp' || plan.move === 'orbit' || plan.move === 'flip'; at.side = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (plan.move === 'lanes') at.tap = false; at.x = null; at.y = null; }
  keys.add(e.key);
});
addEventListener('keyup', (e) => keys.delete(e.key));
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(frame); if (audio) audio.suspend(); } else if (frame) { last = performance.now(); if (audio) audio.resume(); frame = requestAnimationFrame(loop); } });
$('#sound').addEventListener('click', () => { loud = !loud; $('#sound').textContent = loud ? '🔊' : '🔇'; $('#sound').setAttribute('aria-pressed', String(loud)); });
$('#go').addEventListener('click', begin);
fit(); new ResizeObserver(fit).observe($('#stage'));`,
  },
};
