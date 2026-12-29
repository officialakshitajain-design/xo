// Puts the read pieces together: even gaps, an even loudness for reels, and music that steps back while the voice speaks.
import { createMeter } from './loudness.js';

const LOUD = -15; // LUFS. Close to what reels are played at, with room above it.
const TOP = 0.78; // about 2 decibels under the limit, so packing the file cannot push it over
const HEARD = 0.012;

// Cuts the silence a piece starts and ends with, and leaves a breath so no letter is cut.
export function trim(sound, rate) {
  let from = 0; let to = sound.length;
  while (from < to && Math.abs(sound[from]) < HEARD) from += 1;
  while (to > from && Math.abs(sound[to - 1]) < HEARD / 2) to -= 1;
  if (from >= to) return new Float32Array(0);
  const out = sound.slice(Math.max(0, from - Math.round(rate * 0.04)), Math.min(sound.length, to + Math.round(rate * 0.09)));
  const fade = Math.min(Math.round(rate * 0.01), out.length >> 1);
  for (let i = 0; i < fade; i += 1) { out[i] *= i / fade; out[out.length - 1 - i] *= i / fade; }
  return out;
}

function level(sound, rate) {
  const meter = createMeter(rate);
  meter.add([sound]);
  const { lufs, peak } = meter.done();
  if (lufs === null) return;
  const gain = Math.min(10 ** ((LOUD - lufs) / 20), 3 / Math.max(peak, 1e-6));
  for (let i = 0; i < sound.length; i += 1) sound[i] *= gain;
  limit(sound, rate);
}

// Turns the volume down for a moment around each loud peak, so nothing is cut off and nothing crackles.
export function limit(sound, rate) {
  const size = Math.max(1, Math.round(rate / 1000));
  const need = new Float32Array(Math.ceil(sound.length / size) + 1).fill(1);
  for (let i = 0; i < sound.length; i += 1) { const v = Math.abs(sound[i]); const b = Math.floor(i / size); if (v * need[b] > TOP) need[b] = TOP / v; }
  const wide = need.map((_, b) => { let least = 1; for (let k = Math.max(0, b - 4); k <= Math.min(need.length - 1, b + 4); k += 1) least = Math.min(least, need[k]); return least; });
  const calm = wide.map((_, b) => { let sum = 0; let n = 0; for (let k = Math.max(0, b - 3); k <= Math.min(wide.length - 1, b + 3); k += 1) { sum += wide[k]; n += 1; } return sum / n; });
  for (let i = 0; i < sound.length; i += 1) { const p = i / size - 0.5; const b = Math.max(0, Math.floor(p)); const x = Math.max(0, p - b); sound[i] *= calm[b] * (1 - x) + (calm[b + 1] ?? calm[b]) * x; }
}

// Gives { sound, marks }: one track, and where each line starts and ends in seconds.
export function joinPieces(pieces, sounds, rate) {
  const parts = sounds.map((s) => trim(s, rate));
  const gaps = pieces.map((p) => Math.round(p.pause * rate));
  const sound = new Float32Array(parts.reduce((sum, p, i) => sum + p.length + gaps[i], 0));
  const marks = [];
  let at = 0;
  parts.forEach((p, i) => {
    sound.set(p, at);
    const { line } = pieces[i];
    marks[line] ??= { line, start: at / rate, end: 0 };
    marks[line].end = (at + p.length) / rate;
    at += p.length + gaps[i];
  });
  level(sound, rate);
  return { sound, marks: marks.filter(Boolean) };
}

// Music under a voice. `tune` is [left, right] at the same rate. It is quiet under speech and comes up a little in the gaps.
export function underVoice(sound, tune, rate, { voice = 1, under = 0.16, alone = 0.42 } = {}) {
  const out = [new Float32Array(tune[0].length), new Float32Array(tune[0].length)];
  const down = 1 - Math.exp(-1 / (rate * 0.04)); const up = 1 - Math.exp(-1 / (rate * 0.45));
  const hold = Math.round(rate * 0.25);
  let gain = alone; let since = hold;
  for (let i = 0; i < out[0].length; i += 1) {
    const v = sound[i] ?? 0;
    const ahead = sound[i + (hold >> 1)] ?? 0;
    since = Math.abs(ahead) > 0.03 || Math.abs(v) > 0.03 ? 0 : since + 1;
    const want = since < hold ? under : alone;
    gain += (want - gain) * (want < gain ? down : up);
    out[0][i] = v * voice + tune[0][i] * gain;
    out[1][i] = v * voice + tune[1][i] * gain;
  }
  limit(out[0], rate); limit(out[1], rate);
  return out;
}

// A voice at one rate, as samples at another. Four neighbours decide each new sample.
export function atRate(sound, from, to) {
  if (from === to) return sound;
  const step = from / to;
  const out = new Float32Array(Math.floor(sound.length / step));
  const s = (i) => sound[i] ?? 0;
  for (let k = 0; k < out.length; k += 1) {
    const p = k * step; const i = Math.floor(p); const x = p - i;
    const a = s(i - 1); const b = s(i); const c = s(i + 1); const d = s(i + 2);
    out[k] = b + 0.5 * x * (c - a + x * (2 * a - 5 * b + 4 * c - d + x * (3 * (b - c) + d - a)));
  }
  return out;
}
