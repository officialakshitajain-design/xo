// The rules of the invented games. One plan is one way of moving, two twists and who is in it.
// createGame is written into the finished file as it stands, so it uses nothing from outside itself,
// and it knows nothing about screens: the same rules run here, in the game and under the test player.

export function createGame(plan, rand = Math.random) {
  const W = 100; const H = 130;
  const has = (twist) => plan.twists.includes(twist);
  const move = plan.move;
  const pace = plan.pace ?? 1;
  const LANES = [20, 50, 80];
  const MID = { x: 50, y: 64 }; const RING = 33;
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const s = {
    W, H, MID, RING, time: 0, score: 0, hearts: 3, run: 0, level: 1, caught: 0, over: false, things: [], events: [],
    hero: { x: 50, y: 110, r: 5.5, vy: 0 }, twin: null, echo: null, tail: [], net: 0, safe: 1.2, light: 0,
    swapped: false, warn: false, mirror: false, wind: 0, wanted: 0, hunger: 1, heat: 0, speed: 1,
  };
  const h = s.hero;
  if (move === 'flap' || move === 'flip') { h.x = 27; h.y = move === 'flip' ? 117 : 65; }
  if (move === 'roam' || move === 'net') { h.x = MID.x; h.y = MID.y; }
  if (move === 'net') h.r = 4.5;
  let next = 0.7; let lane = 1; let angle = Math.PI / 2; let way = 1; let floor = 1; let held = false; let still = { x: h.x, y: h.y, t: 0 };
  const past = [];

  const tempo = () => (0.86 + 0.09 * (s.level - 1)) * pace;
  const put = (thing) => { s.things.push({ r: 5, vx: 0, vy: 0, turn: rand() * 6, ...thing }); };
  const sort = (bad) => ({ bad, face: bad ? Math.floor(rand() * plan.bad.length) : Math.floor(rand() * plan.good.length) });
  const isBad = (t) => t.bad !== s.swapped;

  function spawn() {
    const v = 34 * tempo();
    const share = Math.min(0.5, 0.36 + s.level * 0.02);
    if (move === 'lanes') {
      // Every row leaves at least one lane free of trouble.
      const order = [0, 1, 2].sort(() => rand() - 0.5);
      const bads = rand() < 0.35 + s.level * 0.03 ? 2 : 1;
      order.forEach((n, i) => { const bad = i < bads; if (bad || rand() < 0.75) put({ x: LANES[n], y: -8, vy: v * 1.05, ...sort(s.swapped ? !bad : bad) }); });
      next = 31 / v;
      return;
    }
    const bad = rand() < share;
    if (move === 'slide') { put({ x: 8 + rand() * 84, y: -7, vy: v * (0.85 + rand() * 0.4), ...sort(bad) }); next = 0.62 / tempo(); }
    if (move === 'flap') { put({ x: 107, y: 13 + rand() * 109, vx: -v * (0.9 + rand() * 0.3), ...sort(bad) }); next = 0.72 / tempo(); }
    if (move === 'flip') { const y = pick([13, 13, 65, 117, 117]); put({ x: 107, y, vx: -v * 1.05, ...sort(y === 65 ? rand() < 0.2 : bad) }); next = 0.74 / tempo(); }
    if (move === 'orbit') { const a = rand() * Math.PI * 2; const out = v * 0.62; put({ x: MID.x, y: MID.y, r: 4.6, vx: Math.cos(a) * out, vy: Math.sin(a) * out, ...sort(bad) }); next = 0.72 / tempo(); }
    if (move === 'roam' || move === 'net') {
      const side = Math.floor(rand() * 4);
      const from = [{ x: rand() * W, y: -7 }, { x: W + 7, y: rand() * H }, { x: rand() * W, y: H + 7 }, { x: -7, y: rand() * H }][side];
      const spot = { x: 25 + rand() * 50, y: 32 + rand() * 66 };
      const d = far(from, spot); const speed = v * (move === 'net' ? 0.62 : 0.72) * (0.85 + rand() * 0.4);
      put({ ...from, r: 4.8, vx: ((spot.x - from.x) / d) * speed, vy: ((spot.y - from.y) / d) * speed, ...sort(bad) });
      next = (move === 'net' ? 0.6 : 0.7) / tempo();
    }
  }
  const hurt = (why, at) => {
    if (s.safe > 0) return;
    s.hearts -= 1; s.run = 0; s.safe = 1.5; s.hunger = Math.max(s.hunger, 0.7); s.heat = 0;
    s.events.push({ type: 'hurt', why, x: at?.x ?? h.x, y: at?.y ?? h.y });
    if (s.hearts <= 0) { s.over = true; s.events.push({ type: 'over' }); }
  };
  const take = (t, worth = 1) => {
    if (has('order') && !t.bad && t.face !== s.wanted) { s.run = 0; s.events.push({ type: 'wrong', x: t.x, y: t.y }); return; }
    s.run += 1; s.caught += 1;
    const points = worth + Math.floor(s.run / 5) + (has('tail') ? Math.floor(s.tail.length / 4) : 0);
    s.score += points; s.hunger = Math.min(1, s.hunger + 0.34);
    if (has('grow')) h.r = Math.min(11.5, h.r + 0.45);
    if (has('tail')) s.tail.push({ x: t.x, y: t.y, face: t.face, bad: t.bad });
    if (has('order')) s.wanted = (s.wanted + 1) % plan.good.length;
    s.events.push({ type: 'take', points, x: t.x, y: t.y });
    if (s.caught % 9 === 0) { s.level += 1; if (has('grow')) h.r = 5.5; s.events.push({ type: 'level' }); }
  };

  // input: { x, y } where the finger is, or null; { dx, dy } keys, each -1, 0 or 1; tap: pressed just now; hold: still pressed
  function step(input, dt) {
    if (s.over) return s;
    s.events = [];
    const t0 = s.time;
    s.time += dt;
    s.safe = Math.max(0, s.safe - dt);
    // What the twists do by the clock.
    const turnEvery = (every, length, warnFor) => { const at = s.time % every; return { on: at > every - length, warn: at > every - length - warnFor && at <= every - length }; };
    s.warn = false;
    if (has('mirror')) { const m = turnEvery(13, 5, 1.3); if (m.on !== s.mirror) s.events.push({ type: 'turn' }); s.mirror = m.on; s.warn = m.warn; }
    if (has('swap')) { const at = s.time % 11; const on = Math.floor(s.time / 11) % 2 === 1; if (on !== s.swapped) { s.events.push({ type: 'turn' }); s.safe = Math.max(s.safe, 0.9); } s.swapped = on; s.warn = at > 9.4; }
    if (has('wind')) s.wind = Math.sin(s.time * 0.75) * 17;
    if (has('pulse')) h.r = 6.5 + Math.sin(s.time * 1.7) * 3;

    // The person moves.
    const before = { x: h.x, y: h.y };
    const back = s.mirror ? -1 : 1;
    const goTo = (limit, both) => {
      let tx = h.x + (input.dx ?? 0) * 60 * back; let ty = h.y + (input.dy ?? 0) * 60 * back;
      if (input.x != null) { tx = s.mirror ? W - input.x : input.x; ty = s.mirror ? H - input.y : input.y; }
      const dx = tx - h.x; const dy = both ? ty - h.y : 0; const d = Math.hypot(dx, dy);
      const go = Math.min(d, limit * dt);
      if (d > 0.01) { h.x += (dx / d) * go; h.y += (dy / d) * go; }
      h.x = clamp(h.x, 5, W - 5); h.y = clamp(h.y, 6, H - 6);
    };
    if (move === 'slide') goTo(135, false);
    if (move === 'roam') goTo(88, true);
    if (move === 'lanes') {
      if (input.tap && input.x != null) { const aim = s.mirror ? W - input.x : input.x; lane = aim < 36 ? 0 : aim > 64 ? 2 : 1; } else if (input.side) lane = clamp(lane + input.side * back, 0, 2);
      h.x += clamp(LANES[lane] - h.x, -230 * dt, 230 * dt); h.y = 111;
    }
    if (move === 'flap') { if (input.tap) h.vy = -54; h.vy = Math.min(75, h.vy + 135 * dt); h.y += h.vy * dt; if (h.y < 8) { h.y = 8; h.vy = 0; } if (h.y > H - 8) { h.y = H - 8; h.vy = 0; } }
    if (move === 'flip') { if (input.tap) floor = -floor; h.y = clamp(h.y + floor * 210 * dt, 13, 117); }
    if (move === 'orbit') { if (input.tap) way = -way; angle += way * 1.75 * dt * Math.sqrt(tempo()); h.x = MID.x + Math.cos(angle) * RING; h.y = MID.y + Math.sin(angle) * RING; s.way = way; }

    // "Time moves when you move": the world slows down while the person is still.
    const speed = far(before, h) / dt;
    s.speed += ((has('still') ? 0.12 + 0.95 * Math.min(1, speed / 45) : 1) - s.speed) * Math.min(1, dt * 12);
    const wdt = dt * s.speed;

    if (has('twin')) {
      if (move === 'slide' || move === 'lanes') s.twin = { x: W - h.x, y: h.y, r: h.r };
      if (move === 'roam' || move === 'orbit') s.twin = { x: 2 * MID.x - h.x, y: 2 * MID.y - h.y, r: h.r };
      if (move === 'flip') s.twin = { x: h.x, y: H - h.y, r: h.r };
    }
    if (has('echo')) {
      past.push({ x: h.x, y: h.y, t: s.time });
      while (past.length > 2 && past[1].t < s.time - 2.6) past.shift();
      s.echo = s.time > 4 ? { x: past[0].x, y: past[0].y, r: 4.5 } : null;
      if (s.echo && far(s.echo, h) < s.echo.r + h.r * 0.7) hurt('echo', h);
    }
    if (has('hot')) {
      if (Math.hypot(h.x - still.x, h.y - still.y) > 9) still = { x: h.x, y: h.y, t: s.time };
      s.heat = clamp((s.time - still.t) / 2.4, 0, 1);
      if (s.heat >= 1) { hurt('hot', h); still.t = s.time; }
    }
    if (has('hunger')) { s.hunger -= wdt / (13 - Math.min(4, s.level * 0.5)); if (s.hunger <= 0) { hurt('hunger', h); s.hunger = 0.8; } }

    next -= wdt;
    if (next <= 0) spawn();
    let pulled = null;
    if (move === 'net') {
      if (input.hold) { held = true; s.net = Math.min(47, s.net + 36 * dt); } else if (held) { held = false; pulled = s.net; s.net = 0; } else s.net = 0;
    }
    const bodies = s.twin ? [h, s.twin] : [h];
    for (const t of s.things) {
      if (has('wind')) { if (t.vy && Math.abs(t.vy) >= Math.abs(t.vx)) t.x += s.wind * wdt; else t.y += s.wind * wdt; }
      if (has('pull') && far(t, h) < 42) { const d = Math.max(4, far(t, h)); t.x += ((h.x - t.x) / d) * 11 * wdt; t.y += ((h.y - t.y) / d) * 11 * wdt; }
      t.x += t.vx * wdt; t.y += t.vy * wdt; t.turn += wdt;
      if (move === 'slide' && has('wind')) t.x = clamp(t.x, 5, W - 5);
      if (move === 'net') {
        if (pulled !== null && far(t, h) < pulled) { t.gone = true; t.net = true; }
        continue;
      }
      // A little kind to the person: trouble has to come closer than a catch does.
      const reach = bodies.some((b) => far(b, t) < b.r + t.r * (isBad(t) ? 0.42 : 1.05));
      if (reach) { if (isBad(t)) { if (s.safe <= 0) { t.gone = true; hurt('hit', t); } } else { t.gone = true; take(t); } }
    }
    if (move === 'net' && pulled !== null) {
      const got = s.things.filter((t) => t.net);
      const bads = got.filter(isBad);
      if (bads.length) hurt('hit', bads[0]); else got.forEach((t, i) => take(t, 1 + Math.floor(i / 2)));
    }
    if (has('tail')) {
      let lead = h;
      s.tail.forEach((p) => { const d = far(lead, p); if (d > 7) { p.x += ((lead.x - p.x) / d) * (d - 7); p.y += ((lead.y - p.y) / d) * (d - 7); } lead = p; });
      const cut = s.tail.findIndex((p, i) => i > 0 && s.things.some((t) => !t.gone && isBad(t) && far(t, p) < 6));
      if (cut > 0) { s.events.push({ type: 'cut', x: s.tail[cut].x, y: s.tail[cut].y }); s.tail.length = cut; }
    }
    s.things = s.things.filter((t) => !t.gone && t.x > -12 && t.x < W + 12 && t.y > -12 && t.y < H + 12);
    s.moved = s.time > t0;
    return s;
  }
  return { state: s, step, isBad };
}
