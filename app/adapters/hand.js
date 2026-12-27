// Writes notes from core/hand.js onto paper: every word sits, leans and presses a little differently, as a hand does.
import { layNotes, PAPER, PENS } from '../core/hand.js';
import { dice, seedFrom } from '../core/scene.js';

const FILES = { 'XO hand': 'hand', 'XO hand round': 'hand-round', 'XO hand hindi': 'hand-hindi' };
let loading = null;
const loadHand = () => (loading ??= Promise.all(Object.entries(FILES).map(async ([name, file]) => { document.fonts.add(await new FontFace(name, `url(${new URL(`../fonts/${file}.woff2`, import.meta.url)})`).load()); }))
  .catch(() => { loading = null; throw new Error('XO could not open its handwriting. Open XO once with the internet on, then try again.'); }));
const face = (size, round) => `${size}px ${round ? '"XO hand round"' : '"XO hand"'}, "XO hand hindi", cursive`;

function paper(ctx, roll) {
  const { width: W, height: H } = PAPER;
  ctx.fillStyle = '#fdfcf5'; ctx.fillRect(0, 0, W, H);
  // Uneven paper: a few very faint patches, and a shadow at the binding.
  for (let i = 0; i < 14; i += 1) { const [x, y, r] = [roll() * W, roll() * H, 180 + roll() * 320]; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(196,178,130,.055)'); g.addColorStop(1, 'rgba(196,178,130,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  const g = ctx.createLinearGradient(0, 0, 90, 0); g.addColorStop(0, 'rgba(70,60,40,.16)'); g.addColorStop(1, 'rgba(70,60,40,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 90, H);
  ctx.strokeStyle = '#b9cfe6'; ctx.lineWidth = 1.6;
  for (let y = PAPER.top + 12; y < H - 50; y += PAPER.line) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = '#e59aa0'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(136, 0); ctx.lineTo(136, H); ctx.moveTo(0, PAPER.top - 48); ctx.lineTo(W, PAPER.top - 48); ctx.stroke();
}
function stroke(ctx, roll, x0, y0, x1, y1, wide) {
  ctx.lineWidth = wide; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0);
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 90));
  for (let i = 1; i <= n; i += 1) { const t = i / n; ctx.quadraticCurveTo(x0 + (x1 - x0) * (t - 0.5 / n) + (roll() - 0.5) * 5, y0 + (y1 - y0) * (t - 0.5 / n) + (roll() - 0.5) * 7, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + (roll() - 0.5) * 3); }
  ctx.stroke();
}

function word(ctx, roll, item, ink, drift) {
  ctx.save();
  ctx.translate(item.x + (roll() - 0.5) * 3, item.y + drift + (roll() - 0.5) * 4);
  ctx.rotate((roll() - 0.5) * 0.028);
  ctx.transform(1, 0, -0.03 + (roll() - 0.5) * 0.07, 1, 0, 0);
  const k = 1 + (roll() - 0.5) * 0.06;
  ctx.scale(k, k * (1 + (roll() - 0.5) * 0.05));
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.globalAlpha = 0.92 + roll() * 0.08;
  ctx.lineWidth = 0.35 + roll() * 0.75; // a pen presses harder on some words
  if (/[\u0900-\u097f]/.test(item.text)) { ctx.fillText(item.text, 0, 0); ctx.strokeText(item.text, 0, 0); } else {
    // Letter by letter, so the same letter never looks exactly the same twice.
    let x = 0;
    const all = [...item.text];
    const whole = (n) => ctx.measureText(all.slice(0, n).join('')).width;
    all.forEach((letter, i) => { x = whole(i + 1) - ctx.measureText(letter).width; ctx.save(); ctx.translate(x, (roll() - 0.5) * item.size * 0.045); ctx.rotate((roll() - 0.5) * 0.07); const z = 1 + (roll() - 0.5) * 0.07; ctx.scale(z, z); ctx.fillText(letter, 0, 0); ctx.strokeText(letter, 0, 0); ctx.restore(); });
  }
  ctx.restore();
}

// Gives one canvas for each page.
export async function writeByHand(notes, { pen = 'blue', round = false } = {}) {
  await loadHand();
  const ruler = new OffscreenCanvas(8, 8).getContext('2d');
  const measure = (text, size) => { ruler.font = face(size, round); return ruler.measureText(text).width; };
  const inks = PENS[pen] ?? PENS.blue;
  return layNotes(notes, measure).map((page) => {
    const roll = dice(seedFrom(notes.title) + page.number);
    const canvas = Object.assign(document.createElement('canvas'), { width: PAPER.width, height: PAPER.height });
    const ctx = canvas.getContext('2d');
    paper(ctx, roll);
    let row = 0; let drift = 0;
    for (const item of page.items) {
      ctx.globalAlpha = 1; ctx.strokeStyle = inks[item.ink ?? 0]; ctx.fillStyle = inks[item.ink ?? 0];
      if (item.type === 'mark') { ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffe45c'; ctx.beginPath(); ctx.moveTo(item.x, item.y + roll() * 6); ctx.lineTo(item.x + item.w, item.y - roll() * 6); ctx.lineTo(item.x + item.w + 4, item.y + item.h + roll() * 5); ctx.lineTo(item.x - 3, item.y + item.h - roll() * 4); ctx.fill(); }
      if (item.type === 'word') { if (item.y !== row) { row = item.y; drift = (roll() - 0.5) * 5; } drift += (roll() - 0.5) * 1.2; ctx.font = face(item.size, round); word(ctx, roll, item, inks[item.ink], drift); }
      if (item.type === 'title') { ctx.font = face(item.size, round); let x = item.x; for (const w of item.text.split(' ')) { word(ctx, roll, { ...item, text: w, x }, inks[1], 0); x += ctx.measureText(`${w} `).width; } stroke(ctx, roll, item.x - 12, item.y + 18, item.x + item.w + 14, item.y + 14, 4); stroke(ctx, roll, item.x + 6, item.y + 28, item.x + item.w - 6, item.y + 25, 2.6); }
      if (item.type === 'line') stroke(ctx, roll, item.x, item.y, item.x + item.w, item.y - 2, 2.8);
      if (item.type === 'bullet') { if (item.kind === 'dot') { ctx.beginPath(); ctx.ellipse(item.x + 6, item.y, 5.5 + roll() * 2, 5 + roll() * 2, roll(), 0, 7); ctx.fill(); } else { stroke(ctx, roll, item.x - 8, item.y, item.x + 18, item.y, 2.6); stroke(ctx, roll, item.x + 9, item.y - 8, item.x + 19, item.y, 2.6); stroke(ctx, roll, item.x + 9, item.y + 8, item.x + 19, item.y, 2.6); } }
      if (item.type === 'box') { const { x, y, w, h } = item; for (const [a, b, c, d] of [[x, y, x + w, y - 3], [x + w, y - 5, x + w + 2, y + h], [x + w + 5, y + h, x - 2, y + h + 3], [x, y + h + 5, x + 1, y - 3]]) stroke(ctx, roll, a, b, c, d, 2.8); }
    }
    ctx.globalAlpha = 0.8; ctx.font = face(34, round); ctx.fillStyle = inks[0]; ctx.fillText(String(page.number), PAPER.width - 78, 78);
    if (notes.source) { ctx.globalAlpha = 0.62; ctx.font = '21px system-ui, sans-serif'; ctx.fillStyle = '#4b4f58'; ctx.fillText(`Source: ${notes.source}${/wikipedia/i.test(notes.source) ? ' (CC BY-SA 4.0)' : ''}`, 176, PAPER.height - 26); }
    ctx.globalAlpha = 1;
    return canvas;
  });
}

const jpeg = async (canvas) => new Promise((done, fail) => { canvas.toBlob((b) => (b ? done(b) : fail(new Error('This device could not save the page. Close other apps and try again.'))), 'image/jpeg', 0.9); });
export const pageFile = async (canvas, name) => new File([await jpeg(canvas)], `${name}.jpg`, { type: 'image/jpeg' });

// A PDF with one picture on each A4 page. Small enough to write by hand, so XO needs no library for it.
export async function notesPdf(canvases, name) {
  const pictures = await Promise.all(canvases.map(async (c) => new Uint8Array(await (await jpeg(c)).arrayBuffer())));
  const text = new TextEncoder();
  const parts = [];
  const places = [];
  let size = 0;
  const add = (piece) => { const b = typeof piece === 'string' ? text.encode(piece) : piece; parts.push(b); size += b.length; };
  const object = (n, ...pieces) => { places[n] = size; add(`${n} 0 obj\n`); pieces.forEach(add); add('\nendobj\n'); };
  add('%PDF-1.4\n%\u00e2\u00e3\n');
  const n = pictures.length;
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${n} /Kids [${pictures.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  pictures.forEach((picture, i) => {
    const at = 3 + i * 3;
    const draw = 'q 595 0 0 842 0 0 cm /P Do Q';
    object(at, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ${at + 1} 0 R >> >> /Contents ${at + 2} 0 R >>`);
    object(at + 1, `<< /Type /XObject /Subtype /Image /Width ${PAPER.width} /Height ${PAPER.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${picture.length} >>\nstream\n`, picture, '\nendstream');
    object(at + 2, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  });
  const table = size;
  add(`xref\n0 ${places.length}\n0000000000 65535 f \n${places.slice(1).map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${places.length} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new File(parts, `${name}.pdf`, { type: 'application/pdf' });
}
