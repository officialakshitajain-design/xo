// A test player for the invented games: it looks a moment ahead, like a person would, and reacts a little late.
import { createGame } from '../app/core/game-engine.js';
import { dice } from '../app/core/scene.js';

const DT = 1 / 60;
export function play(plan, { seed = 1, seconds = 60, idle = false } = {}) {
  const game = createGame(plan, dice(seed));
  const s = game.state;
  const h = s.hero;
  const roll = dice(seed + 99);
  let input = {}; let hold = false; let think = 0; let floor = 1; let way = 1;
  const later = (t, sec) => ({ x: t.x + t.vx * sec, y: t.y + t.vy * sec, r: t.r });
  const good = (t) => !game.isBad(t) && !(plan.twists.includes('order') && t.face !== s.wanted);
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // How good a place is over the next moment: things to take pull, trouble pushes.
  const worth = (where, when, span = 0.9) => {
    let v = 0;
    for (const t of s.things) {
      for (let k = 0; k <= 3; k += 1) {
        const at = later(t, when + (span * k) / 3); const d = near(at, where);
        if (game.isBad(t)) { const edge = h.r + t.r * 0.42 + 4; if (d < edge) v -= 9; else if (d < edge + 6) v -= 1.5; } else if (good(t) && d < h.r + t.r) v += 1.4;
      }
    }
    if (s.echo && near(s.echo, where) < 14) v -= 6;
    return v;
  };
  const both = (x, y, when) => worth({ x, y }, when) + (s.twin ? worth(plan.move === 'slide' ? { x: 100 - x, y } : { x: 100 - x, y: 128 - y }, when) : 0);
  while (!s.over && s.time < seconds) {
    think -= DT;
    input = { ...input, tap: false, side: 0 };
    if (!idle && think <= 0) {
      think = 0.13 + roll() * 0.06;
      if (plan.move === 'slide' || plan.move === 'roam') {
        let best = -1e9; let to = null; const top = plan.move === 'slide' ? 135 : 88;
        const spots = plan.move === 'slide' ? Array.from({ length: 13 }, (_, i) => [8 + i * 7, h.y]) : Array.from({ length: 110 }, (_, i) => [8 + (i % 10) * 9.3, 10 + Math.floor(i / 10) * 11]);
        for (const [x, y] of [...spots, [h.x, h.y]]) {
          const d = near({ x, y }, h); if (d > 50) continue;
          const v = both(x, y, d / top) + 0.7 * both((x + h.x) / 2, (y + h.y) / 2, d / top / 2) - d * 0.012 - Math.hypot(x - 50, plan.move === 'roam' ? y - 65 : 0) * 0.006 + (plan.twists.includes('hot') && d < 12 ? -2.5 : 0) + (plan.twists.includes('still') && d < 9 ? -1 : 0) // standing still stops the clock
           ;
          if (v > best) { best = v; to = { x, y }; }
        }
        input = { ...input, ...(s.mirror ? { x: 100 - to.x, y: 130 - to.y } : to) };
      }
      if (plan.move === 'flap') {
        let best = -1e9; let to = h.y;
        for (let y = 12; y < 120; y += 6) { const v = worth({ x: h.x, y }, Math.abs(y - h.y) / 48, 0.5) - Math.abs(y - h.y) * 0.015; if (v > best) { best = v; to = y; } }
        input.tap = h.y > to + 2 && h.vy > -14;
      }
      if (plan.move === 'lanes') {
        const lanes = [20, 50, 80].map((x) => worth({ x, y: 111 }, Math.abs(x - h.x) / 230, 0.6) - Math.abs(x - h.x) * 0.02);
        const to = [20, 50, 80][lanes.indexOf(Math.max(...lanes))];
        input = { ...input, tap: true, x: s.mirror ? 100 - to : to, y: 100 };
      }
      if (plan.move === 'flip') {
        const ahead = (f) => { let v = 0; for (let k = 0; k < 8; k += 1) { const at = k * 0.11; const y = Math.min(117, Math.max(13, h.y + f * 210 * at)); v += worth({ x: h.x, y }, at, 0.01); } return v; };
        if (ahead(-floor) > ahead(floor) + 0.6) { floor = -floor; input.tap = true; }
      }
      if (plan.move === 'orbit') {
        const a = Math.atan2(h.y - s.MID.y, h.x - s.MID.x);
        const ahead = (w) => { let v = 0; for (let k = 0; k < 8; k += 1) { const at = k * 0.13; const p = { x: s.MID.x + Math.cos(a + w * 1.75 * at) * s.RING, y: s.MID.y + Math.sin(a + w * 1.75 * at) * s.RING }; v += worth(p, at, 0.01) + (s.twin ? worth({ x: 100 - p.x, y: 128 - p.y }, at, 0.01) : 0); } return v; };
        if (ahead(-way) > ahead(way) + 0.6) { way = -way; input.tap = true; }
      }
      if (plan.move === 'net') {
        const inside = (r, sec) => s.things.filter((t) => near(later(t, sec), h) < r);
        const now = inside(s.net, 0.05); const soon = inside(s.net + 6, 0.2);
        hold = !(now.some((t) => !game.isBad(t)) && !now.some(game.isBad) && (soon.some(game.isBad) || now.length > 1 || s.net > 40));
      }
    }
    game.step({ ...input, hold }, DT);
    if (plan.move === 'net' && !hold) think = Math.min(think, 0.02);
  }
  return { score: s.score, time: s.time, hearts: s.hearts, level: s.level };
}
