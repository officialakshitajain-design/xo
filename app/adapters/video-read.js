// Reads a video on this device and gives plain facts about it. The file is read in slices, one picture is open at a time,
// and sound is measured as it passes, so long and large videos fit in a tablet's memory. Nothing is sent anywhere.
import { createMeter } from '../core/loudness.js';
import { changed, emptyBars, findWords, glance, GLANCE, WORDS_WIDTH } from '../core/video-look.js';

let libraryLoading = null;
const library = () => (libraryLoading ??= import('../vendor/mediabunny.js'));
const breathe = () => new Promise((next) => { setTimeout(next, 0); }); // lets the screen move and Stop work

const MOST_LOOKS = 180;
const FAR = 2; // seconds between looks from which key pictures are used
const WORD_LOOKS = 14;

const surface = (width, height) => {
  const canvas = new OffscreenCanvas(width, height);
  return { canvas, ctx: canvas.getContext('2d', { alpha: false, willReadFrequently: true }) };
};
const fit = (width, height, longest) => { const s = Math.min(1, longest / Math.max(width, height)); return [Math.max(2, Math.round(width * s)), Math.max(2, Math.round(height * s))]; };

export async function openVideo(file) {
  const lib = await library();
  const input = new lib.Input({ source: new lib.BlobSource(file), formats: lib.ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack().catch(() => null);
    if (!video) throw new Error('XO could not find a video in that file.');
    const width = await video.getDisplayWidth(); const height = await video.getDisplayHeight();
    if (Math.min(width, height) < 32) throw new Error('That video is too small to check.');
    return { lib, input, video, width, height, first: await video.getFirstTimestamp(), length: await input.computeDuration(), seen: await video.canDecode() };
  } catch (error) { input.dispose(); throw error; }
}

// When to look: closely in the first seconds and at the end, evenly in between.
export function lookTimes(length) {
  const times = [];
  const last = Math.max(0, length - 0.05);
  for (let t = 0; t < Math.min(3, last); t += 0.25) times.push(t);
  const gap = Math.max(0.5, (length - 3) / MOST_LOOKS);
  for (let t = 3; t < last - 1; t += gap) times.push(t);
  for (const t of [last - 0.9, last - 0.6, last - 0.3, last]) if (t > (times.at(-1) ?? -1)) times.push(t);
  return { times, gap };
}

// The first seconds and the end are always looked at exactly. In between, the nearest key picture is enough.
async function nearestKeys(lib, video, first, times, length) {
  const sink = new lib.EncodedPacketSink(video);
  const out = [];
  for (const t of times) {
    if (t < 3 || t > length - 1) { if (!(out.at(-1) >= t)) out.push(t); continue; }
    const packet = await sink.getKeyPacket(first + t, { metadataOnly: true });
    const time = packet ? packet.timestamp - first : t;
    if (!(out.at(-1) >= time)) out.push(time);
  }
  return out;
}

async function readSound({ lib, input, length }, stopIfAsked, onProgress) {
  const track = await input.getPrimaryAudioTrack().catch(() => null);
  if (!track) return { has: false };
  const about = { has: true, codec: await track.getCodec(), heard: await track.canDecode() };
  if (!about.heard) return about;
  let meter = null; let rate = 0; let place = 0; let turn = 0;
  const room = [new Float32Array(0), new Float32Array(0)]; // used again for every piece, so nothing piles up
  for await (const sample of new lib.AudioSampleSink(track).samples()) {
    try {
      stopIfAsked();
      if (!meter) { rate = sample.sampleRate; meter = createMeter(rate); }
      const start = Math.round(sample.timestamp * rate);
      const n = sample.numberOfFrames;
      const channels = [];
      for (let planeIndex = 0; planeIndex < Math.min(2, sample.numberOfChannels); planeIndex += 1) {
        if (room[planeIndex].length < n) room[planeIndex] = new Float32Array(n);
        const data = room[planeIndex].subarray(0, n);
        sample.copyTo(data, { planeIndex, format: 'f32-planar' });
        channels.push(data);
      }
      // Holes in the sound are silence. Very long ones are filled in pieces.
      for (let hole = start - place; hole > rate * 0.02;) { const part = Math.min(hole, rate); meter.add(channels.map(() => new Float32Array(part))); hole -= part; place += part; }
      const skip = Math.min(n, Math.max(0, -start)); // sound from before the video starts
      meter.add(skip ? channels.map((c) => c.subarray(skip)) : channels);
      place = Math.max(place, start + n);
    } finally { sample.close(); }
    turn += 1;
    if (turn % 200 === 0) { onProgress(Math.min(1, place / rate / length)); await breathe(); }
  }
  return meter ? { ...about, ...meter.done(length) } : { ...about, heard: false };
}

async function readPictures(opened, stopIfAsked, onProgress) {
  const { lib, video, width, height, first, length } = opened;
  const { times: wanted, gap } = lookTimes(length);
  const sparse = gap >= FAR;
  const times = sparse ? await nearestKeys(lib, video, first, wanted, length) : wanted;
  // Words need a larger picture and more time, so fewer are looked at.
  const wordAt = new Set();
  for (let i = 0; i < WORD_LOOKS; i += 1) wordAt.add(times.reduce((best, t, k) => (Math.abs(t - ((i + 0.35) / WORD_LOOKS) * length) < Math.abs(times[best] - ((i + 0.35) / WORD_LOOKS) * length) ? k : best), 0));

  const small = surface(...fit(width, height, GLANCE));
  const [ww, wh] = width >= WORDS_WIDTH ? [WORDS_WIDTH, Math.round((WORDS_WIDTH * height) / width)] : [width, height];
  const words = surface(ww, wh);
  const looks = []; const wordLooks = [];
  let still = null; const stills = []; let changes = 0; let before = null; let k = -1;
  let best = null; // the picture with most words, to show the person
  for await (const sample of new lib.VideoSampleSink(video).samplesAtTimestamps(times.map((t) => first + t))) {
    k += 1;
    if (!sample) continue;
    try {
      stopIfAsked();
      sample.draw(small.ctx, 0, 0, small.canvas.width, small.canvas.height);
      const look = glance(small.ctx.getImageData(0, 0, small.canvas.width, small.canvas.height));
      look.time = times[k];
      if (before) {
        const part = changed(before, look);
        if (part > 0.45) changes += 1;
        if (part < 0.0015) still ??= before.time;
        else if (still !== null) { stills.push({ start: still, end: before.time }); still = null; }
        before.light = null; // only the newest picture is kept whole
      }
      before = look; looks.push(look);
      if (wordAt.has(k) && !look.blank) {
        sample.draw(words.ctx, 0, 0, ww, wh);
        const lines = findWords(words.ctx.getImageData(0, 0, ww, wh));
        wordLooks.push({ time: look.time, lines });
        if (!best || lines.length > best.lines.length) {
          if (best) best.canvas.width = 1;
          const copy = surface(ww, wh); copy.ctx.drawImage(words.canvas, 0, 0);
          best = { time: look.time, lines, canvas: copy.canvas };
        }
        await breathe();
      }
    } finally { sample.close(); }
    onProgress((k + 1) / times.length);
    if (k % 4 === 0) await breathe();
  }
  if (!looks.length) throw new Error('XO could not read any pictures from that video.');
  if (still !== null) stills.push({ start: still, end: length });
  small.canvas.width = 1; words.canvas.width = 1; // gives the memory back at once
  return {
    gap: sparse ? Math.max(gap, ...times.slice(1).map((t, i) => t - times[i])) : gap, sparse, changes, stills, bars: emptyBars(looks), wordLooks, shown: best,
    looks: looks.map(({ time, low, middle, high, blank }) => ({ time, low, middle, high, blank })),
  };
}

// Everything XO can measure. onStart gives a function that stops the work.
export async function readVideo(file, { onProgress = () => {}, onStart = () => {} } = {}) {
  let stopped = false;
  onStart(() => { stopped = true; });
  const stopIfAsked = () => { if (stopped) throw Object.assign(new Error('Stopped.'), { name: 'AbortError' }); };
  const opened = await openVideo(file);
  const awake = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    const { input, video, width, height, length } = opened;
    const format = (await input.getFormat()).name;
    const stats = await video.computePacketStats(4000, { metadataOnly: true });
    stopIfAsked();
    const facts = {
      size: file.size, length, width, height, format, codec: await video.getCodec(), rate: stats.averagePacketRate,
      hdr: await video.hasHighDynamicRange().catch(() => false), seen: opened.seen,
    };
    facts.sound = await readSound(opened, stopIfAsked, (p) => onProgress(p * 0.25));
    onProgress(0.25);
    facts.pictures = opened.seen ? await readPictures(opened, stopIfAsked, (p) => onProgress(0.25 + p * 0.75)) : null;
    return facts;
  } finally { opened.input.dispose(); awake?.release().catch(() => {}); }
}

// Small pictures, and a little sound if it was asked for, for a second opinion. Made on this device; sending is not done here.
export async function sampleVideo(file, { times, longest, soundSeconds = 0 }) {
  const opened = await openVideo(file);
  const { lib, input, video, width, height, first, length } = opened;
  try {
    const pictures = [];
    const [w, h] = fit(width, height, longest);
    const { canvas, ctx } = surface(w, h);
    let i = -1;
    for await (const sample of new lib.VideoSampleSink(video).samplesAtTimestamps(times.map((t) => first + t))) {
      i += 1;
      if (!sample) continue;
      sample.draw(ctx, 0, 0, w, h);
      sample.close();
      pictures.push({ time: times[i], blob: await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.7 }) });
    }
    let sound = null;
    const track = soundSeconds ? await input.getPrimaryAudioTrack().catch(() => null) : null;
    if (track && await track.canDecode()) sound = await speechWav(lib, track, Math.min(length, soundSeconds));
    return { pictures, sound };
  } finally { input.dispose(); }
}

const SPEECH = 16000;
async function speechWav(lib, track, seconds) {
  const out = new Int16Array(Math.round(seconds * SPEECH));
  const sums = new Float32Array(out.length); const counts = new Uint8Array(out.length);
  for await (const sample of new lib.AudioSampleSink(track).samples(0, seconds)) {
    const data = new Float32Array(sample.numberOfFrames);
    for (let planeIndex = 0; planeIndex < Math.min(2, sample.numberOfChannels); planeIndex += 1) {
      sample.copyTo(data, { planeIndex, format: 'f32-planar' });
      for (let i = 0; i < data.length; i += 1) { const at = Math.floor((sample.timestamp + i / sample.sampleRate) * SPEECH); if (at >= 0 && at < out.length) { sums[at] += data[i]; counts[at] += 1; } }
    }
    sample.close();
  }
  for (let i = 0; i < out.length; i += 1) out[i] = Math.max(-1, Math.min(1, counts[i] ? sums[i] / counts[i] : 0)) * 32767;
  const head = new DataView(new ArrayBuffer(44));
  const text = (at, s) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); head.setUint32(4, 36 + out.byteLength, true); text(8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
  head.setUint32(24, SPEECH, true); head.setUint32(28, SPEECH * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); text(36, 'data'); head.setUint32(40, out.byteLength, true);
  return new Blob([head, out], { type: 'audio/wav' });
}
