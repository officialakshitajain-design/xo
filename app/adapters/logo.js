// Draws the logos planned by core/logo.js, sharp at any size.
import { fontCss, loadFonts } from './graphic.js';
import { drawing } from './scene.js';

const SIDE = 1000;
// Splits a name over two lines where that makes it larger.
function lines(name) {
  const w = name.split(/\s+/);
  if (w.length < 2 || name.length < 11) return [name];
  let best = 1;
  for (let i = 1; i < w.length; i += 1) if (Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length) < Math.abs(w.slice(0, best).join(' ').length - w.slice(best).join(' ').length)) best = i;
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

export async function drawLogo(logo, size = 1080, { clear = false } = {}) {
  await loadFonts();
  const icon = logo.art ? await drawing(logo.art, Math.round(size * 0.5)) : null;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const ctx = canvas.getContext('2d');
  const { bg, ink, accent, tint } = logo.palette;
  ctx.scale(size / SIDE, size / SIDE);
  if (!clear) { ctx.fillStyle = bg; ctx.fillRect(0, 0, SIDE, SIDE); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const font = (px, f = logo.font) => { ctx.font = fontCss(f, px); };
  const words = (list, x, y, wide, most, colour, align = 'center') => {
    ctx.textAlign = align; ctx.fillStyle = colour;
    font(100);
    const px = Math.min(most, (wide / Math.max(...list.map((l) => ctx.measureText(l).width))) * 100);
    font(px);
    list.forEach((l, i) => ctx.fillText(l, x, y + i * px * 1.12));
  };
  const disc = (x, y, r, colour) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const mark = (x, y, s, colour) => { if (icon) ctx.drawImage(icon, x - s / 2, y - s / 2, s, s); else { font(100); const m = ctx.measureText(logo.letters); const px = Math.min(s * 0.95, (s / m.width) * 100); font(px); ctx.textAlign = 'center'; ctx.fillStyle = colour; const real = ctx.measureText(logo.letters); ctx.fillText(logo.letters, x, y + (real.actualBoundingBoxAscent - real.actualBoundingBoxDescent) / 2); } };
  // Words around a circle, letter by letter. Hindi joins its letters, so it stays straight.
  const around = (text, x, y, r, px, colour) => {
    font(px); ctx.fillStyle = colour; ctx.textAlign = 'center';
    const each = [...text]; const wide = each.map((c) => ctx.measureText(c).width + px * 0.1);
    let a = -Math.PI / 2 - wide.reduce((s, w) => s + w, 0) / r / 2;
    each.forEach((c, i) => { a += wide[i] / r / 2; ctx.save(); ctx.translate(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.rotate(a + Math.PI / 2); ctx.fillText(c, 0, 0); ctx.restore(); a += wide[i] / r / 2; });
  };
  const list = lines(logo.name);
  const low = list.length > 1 ? 770 : 815;
  if (logo.shape === 'badge') { disc(500, 380, 235, accent); disc(500, 380, 205, tint); mark(500, 380, icon ? 270 : 230, ink); words(list, 500, low, 820, 118, ink); }
  if (logo.shape === 'side') { const s = 300; mark(230, 500, s, accent); ctx.fillStyle = accent; ctx.fillRect(415, 360, 7, 280); words(list, 460, list.length > 1 ? 485 : 532, 480, 125, ink, 'left'); }
  if (logo.shape === 'letters') { disc(500, 375, 230, accent); mark(500, 375, 270, bg); words(list, 500, low, 820, 118, ink); }
  if (logo.shape === 'tile') { ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(280, 150, 440, 440, 110); ctx.fill(); mark(500, 370, icon ? 300 : 280, bg); words(list, 500, low, 820, 118, ink); }
  if (logo.shape === 'seal') { ctx.strokeStyle = accent; ctx.lineWidth = 10; ctx.strokeRect(120, 120, 760, 760); ctx.lineWidth = 3; ctx.strokeRect(145, 145, 710, 710); mark(500, 370, 270, accent); words(list, 500, list.length > 1 ? 670 : 720, 600, 112, ink); }
  if (logo.shape === 'stamp') {
    disc(500, 500, 400, accent); disc(500, 500, 384, bg); ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(500, 500, 262, 0, 7); ctx.stroke();
    mark(500, 500, icon ? 300 : 260, accent);
    if (/[\u0900-\u097f\u0600-\u06ff]/.test(logo.name) || logo.name.length > 24) { ctx.fillStyle = bg; ctx.fillRect(120, 690, 760, 150); words([logo.name], 500, 790, 640, 105, ink); } else { font(100); const need = [...logo.name].reduce((w, c) => w + ctx.measureText(c).width + 10, 0) / 100; around(logo.name, 500, 500, 292, Math.min(88, (292 * Math.PI * 1.25) / need), ink); for (const a of [0.7, Math.PI / 2, Math.PI - 0.7]) disc(500 + Math.cos(a) * 323, 500 + Math.sin(a) * 323, 9, accent); }
  }
  return canvas;
}
