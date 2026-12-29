// Films a story from core/story.js on this device: drawn scenes or the person's photos, words, and XO's own music.
import { RATE } from '../core/mix.js';
import { underVoice } from '../core/narration.js';
import { readScene } from '../core/scene.js';
import { writeTune } from '../core/tune.js';
import { loadFonts } from './graphic.js';
import { openPhoto } from './photo.js';
import { openScene } from './scene.js';

export const FRAMES = { vertical: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] };
const PER_SECOND = 30;
const BLEND = 0.45; // seconds one shot melts into the next
let loading = null;
const library = () => (loading ??= import('../vendor/mediabunny.js'));
const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

async function photoShot(file, W, H) {
  const { image, close } = await openPhoto(file);
  try {
    // The whole photo stays in view: its own blurred copy fills what is left over.
    const { naturalWidth: w, naturalHeight: h } = image;
    const fill = Math.max(W / w, H / h) * 1.12;
    const loss = 1 - (W * H) / (w * h * fill * fill / 1.2544);
    const sheet = new OffscreenCanvas(Math.round(W * 1.12), Math.round(H * 1.12));
    const ctx = sheet.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    if (loss < 0.35) ctx.drawImage(image, (sheet.width - w * fill) / 2, (sheet.height - h * fill) / 2, w * fill, h * fill);
    else {
      const tiny = new OffscreenCanvas(24, Math.max(2, Math.round((24 * sheet.height) / sheet.width)));
      const t = tiny.getContext('2d');
      const k = Math.max(tiny.width / w, tiny.height / h);
      t.drawImage(image, (tiny.width - w * k) / 2, (tiny.height - h * k) / 2, w * k, h * k);
      ctx.drawImage(tiny, 0, 0, sheet.width, sheet.height);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, sheet.width, sheet.height);
      const fit = Math.min((W * 0.96) / w, (H * 0.86) / h);
      ctx.drawImage(image, (sheet.width - w * fit) / 2, (sheet.height - h * fit) / 2, w * fit, h * fit);
    }
    return { bright: false, photo: true, paint(out) { out.drawImage(sheet, -W * 0.06, -H * 0.06); } };
  } finally { close(); }
}

function breakLines(ctx, text, most) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) { const next = line ? `${line} ${word}` : word; if (line && ctx.measureText(next).width > most) { lines.push(line); line = word; } else line = next; }
  return [...lines, line];
}
// Words rise in one after another, large and in one place, clear of Instagram's own buttons.
function writeWords(ctx, text, W, H, time, length, bright) {
  if (!text) return;
  const hindi = /[\u0900-\u097f]/.test(text);
  let size = Math.min(W, H) * (text.length < 18 ? 0.125 : text.length < 45 ? 0.095 : 0.072);
  const face = (s) => `${s}px "XO wide", "XO strong", "XO text", system-ui, sans-serif`;
  ctx.font = face(size);
  let lines = breakLines(ctx, text, W * 0.82);
  while ((lines.length > 5 || lines.some((l) => ctx.measureText(l).width > W * 0.86)) && size > 24) { size *= 0.9; ctx.font = face(size); lines = breakLines(ctx, text, W * 0.82); }
  const step = size * (hindi ? 1.45 : 1.14);
  const top = H > W ? H * 0.2 : H * 0.12;
  const out = Math.min(1, (length - time) / 0.3);
  const g = ctx.createLinearGradient(0, 0, 0, top + step * (lines.length + 1.6));
  const cover = bright ? '#0d2538' : '#05070f';
  g.addColorStop(0, `${cover}b8`); g.addColorStop(0.62, `${cover}8c`); g.addColorStop(1, `${cover}00`);
  ctx.globalAlpha = ease(time / 0.5); ctx.fillStyle = g; ctx.fillRect(0, 0, W, top + step * (lines.length + 1.6));
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff';
  let n = 0;
  lines.forEach((line, i) => {
    let x = (W - ctx.measureText(line).width) / 2;
    for (const word of line.split(' ')) { const p = ease((time - 0.15 - n * 0.09) / 0.45); ctx.globalAlpha = p * Math.max(0, out); ctx.fillText(word, x, top + step * (i + 0.8) + (1 - p) * size * 0.5); x += ctx.measureText(`${word} `).width; n += 1; }
  });
  ctx.globalAlpha = 1;
}

// Prepares the shots. `paint(ctx, time)` draws any moment, so the same film can be shown and saved.
export async function openFilm(story, { shape = 'vertical', photos = [], scale = 1, signal } = {}) {
  const [W, H] = FRAMES[shape].map((n) => Math.round((n * scale) / 2) * 2);
  await loadFonts();
  const views = new Map();
  for (const shot of story.shots) {
    signal?.throwIfAborted();
    const key = shot.photo >= 0 ? `photo ${shot.photo}` : `${shot.look} ${shot.seed}`;
    if (!views.has(key)) views.set(key, shot.photo >= 0 ? await photoShot(photos[shot.photo], W, H) : await openScene(readScene(shot.look, { seed: shot.seed }), W, H));
    shot.view = key;
  }
  const spare = new OffscreenCanvas(W, H);
  const one = (ctx, shot, time) => {
    const p = Math.min(1, Math.max(0, time / shot.length));
    const zoom = shot.close * (shot.move === 'in' ? 1.02 + p * 0.09 : shot.move === 'out' ? 1.11 - p * 0.09 : 1.08);
    const slide = shot.move === 'left' ? 0.035 - p * 0.07 : shot.move === 'right' ? p * 0.07 - 0.035 : 0;
    ctx.save();
    ctx.translate(W / 2 + slide * W, H * (shot.close > 1.2 ? 0.7 : 0.55)); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H * (shot.close > 1.2 ? 0.7 : 0.55));
    const view = views.get(shot.view);
    view.paint(ctx, shot.at + time);
    ctx.restore();
    writeWords(ctx, shot.words, W, H, time, shot.length, view.bright);
  };
  return {
    width: W, height: H, total: story.total,
    paint(ctx, time) {
      const i = Math.max(0, story.shots.findLastIndex((s) => time >= s.at));
      const shot = story.shots[i];
      one(ctx, shot, time - shot.at);
      const before = story.shots[i - 1];
      const mixed = (time - shot.at) / BLEND;
      if (before && mixed < 1) { const s = spare.getContext('2d'); one(s, before, before.length); ctx.globalAlpha = 1 - ease(mixed); ctx.drawImage(spare, 0, 0); ctx.globalAlpha = 1; }
      if (time > story.total - 0.5) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, (time - story.total + 0.5) / 0.5)})`; ctx.fillRect(0, 0, W, H); }
    },
  };
}

export async function saveFilm(story, { shape, photos, mood = story.mood, voice: spoken = null, signal, onProgress } = {}) {
  const lib = await library();
  // Phones that cannot make full HD get the next smaller size, not an error.
  let scale = 1;
  let codec = null;
  for (const [s, c] of [[1, 'avc'], [2 / 3, 'avc'], [2 / 3, 'vp9'], [2 / 3, 'vp8']]) { const [w, h] = FRAMES[shape].map((n) => Math.round((n * s) / 2) * 2); if (await lib.canEncodeVideo(c, { width: w, height: h, bitrate: 6e6 })) { scale = s; codec = c; break; } }
  if (!codec) throw new Error('This browser cannot make videos. Chrome or Safari on a newer phone, iPad or laptop can.');
  const film = await openFilm(story, { shape, photos, scale, signal });
  const sound = { numberOfChannels: 2, sampleRate: RATE, bitrate: 128000 };
  const mp4 = codec === 'avc';
  const voice = mood === 'none' && !spoken ? null : mp4 && await lib.canEncodeAudio('aac', sound) ? 'aac' : await lib.canEncodeAudio('opus', sound) ? 'opus' : null;
  const output = new lib.Output({ format: mp4 ? new lib.Mp4OutputFormat({ fastStart: 'in-memory' }) : new lib.WebMOutputFormat(), target: new lib.BufferTarget() });
  const canvas = new OffscreenCanvas(film.width, film.height);
  const ctx = canvas.getContext('2d', { alpha: false });
  const picture = new lib.CanvasSource(canvas, { codec, bitrate: Math.round(film.width * film.height * 3.5), keyFrameInterval: 2 });
  output.addVideoTrack(picture);
  const track = voice ? new lib.AudioSampleSource({ codec: voice, bitrate: 128000 }) : null;
  if (track) output.addAudioTrack(track);
  const awake = await navigator.wakeLock?.request('screen').catch(() => null);
  let done = false;
  try {
    await output.start();
    // `spoken` is a voice reading the words, already at RATE and in step with the shots.
    const music = track && writeTune({ mood, seconds: film.total, seed: story.seed, rate: RATE });
    const tune = music && spoken ? underVoice(spoken, music, RATE) : music;
    const frames = Math.round(film.total * PER_SECOND);
    for (let f = 0; f < frames; f += 1) {
      signal?.throwIfAborted();
      film.paint(ctx, f / PER_SECOND);
      await picture.add(f / PER_SECOND, 1 / PER_SECOND);
      if (track && f % 15 === 0) {
        const from = Math.round((f / PER_SECOND) * RATE);
        const count = Math.min(RATE / 2, tune[0].length - from);
        const data = new Float32Array(count * 2);
        data.set(tune[0].subarray(from, from + count)); data.set(tune[1].subarray(from, from + count), count);
        const sample = new lib.AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: from / RATE });
        await track.add(sample);
        sample.close();
      }
      if (f % 5 === 0) { onProgress?.(f / frames); await new Promise((next) => { setTimeout(next, 0); }); }
    }
    await output.finalize();
    done = true;
    const type = mp4 ? 'video/mp4' : 'video/webm';
    return { file: new File([output.target.buffer], `xo-video.${mp4 ? 'mp4' : 'webm'}`, { type }), seconds: film.total, width: film.width, height: film.height, music: Boolean(track) && mood !== 'none', voice: Boolean(track && spoken) };
  } finally {
    if (!done) await output.cancel().catch(() => {});
    awake?.release().catch(() => {});
  }
}
