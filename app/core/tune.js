// Writes a short piece of music by rule and plays it into plain numbers. It is new each time and belongs to nobody else.
import { dice } from './scene.js';

const MOOD = {
  happy: { beat: 112, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], root: 57, scale: [0, 2, 4, 7, 9], busy: 0.75, drums: 1 },
  calm: { beat: 76, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], root: 53, scale: [0, 2, 4, 7, 9], busy: 0.45, drums: 0 },
  // A raised second and a flat third step, close to what Indian wedding bands play.
  festive: { beat: 118, chords: [[0, 4, 7], [0, 4, 7], [5, 8, 12], [0, 4, 7]], root: 55, scale: [0, 1, 4, 5, 7, 8, 11], busy: 0.85, drums: 2 },
};
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

// Gives [left, right] for `seconds` of sound at `rate`.
export function writeTune({ mood, seconds, seed = 1, rate = 48000 }) {
  const m = MOOD[mood];
  const frames = Math.round(seconds * rate);
  const out = [new Float32Array(frames), new Float32Array(frames)];
  if (!m) return out;
  const roll = dice(seed);
  const beat = 60 / m.beat;
  const play = (at, length, level, pan, wave) => {
    const from = Math.round(at * rate);
    const n = Math.min(frames - from, Math.round(length * rate));
    for (let i = 0; i < n; i += 1) { const v = wave(i / rate) * level; out[0][from + i] += v * (1 - pan); out[1][from + i] += v * pan; }
  };
  const sin = (f, t) => Math.sin(6.28318 * f * t);
  const bell = (f, long) => (t) => (sin(f, t) + 0.35 * sin(f * 2, t) * Math.exp(-t * 5) + 0.12 * sin(f * 4.01, t) * Math.exp(-t * 9)) * Math.exp(-t * (3.2 / long)) * Math.min(1, t * 180);
  const pad = (f, length) => (t) => (sin(f, t) + 0.5 * sin(f * 1.004, t) + 0.25 * sin(f * 2, t)) * Math.min(1, t * 2.2, (length - t) * 2.2);
  const bars = Math.ceil(seconds / (beat * 4));
  let place = 2;
  const phrase = Array.from({ length: 16 }, () => [roll(), roll()]); // comes back, so it sounds like a tune
  for (let bar = 0; bar < bars; bar += 1) {
    const chord = m.chords[bar % 4];
    const at = bar * beat * 4;
    chord.forEach((c, k) => play(at, beat * 4.3, 0.045, 0.35 + k * 0.15, pad(hz(m.root + c), beat * 4.3)));
    for (const b of m.drums ? [0, 1.5, 2, 3] : [0, 2]) play(at + b * beat, beat * 1.4, 0.15, 0.5, bell(hz(m.root - 12 + chord[0]), 1));
    for (let s = 0; s < 8; s += 1) {
      const [when, where] = phrase[(bar % 2) * 8 + s];
      if (when > m.busy) continue;
      place = Math.max(0, Math.min(m.scale.length + 3, place + Math.round((where - 0.5) * 4)));
      const step = m.scale[place % m.scale.length] + 12 * Math.floor(place / m.scale.length);
      play(at + s * beat * 0.5, 1.4, 0.11, s % 2 ? 0.62 : 0.38, bell(hz(m.root + 12 + step), 1.2));
    }
    if (m.drums) for (let s = 0; s < 8; s += 1) {
      const t0 = at + s * beat * 0.5;
      const noise = dice(seed + s);
      if (s % 4 === 0 || (m.drums === 2 && s === 3)) play(t0, 0.22, 0.32, 0.5, (t) => Math.sin(6.28 * (52 * t + 16 * (1 - Math.exp(-t * 30)) / 3)) * Math.exp(-t * 16));
      if (s % 4 === 2 || (m.drums === 2 && s === 7)) play(t0, 0.12, 0.09, 0.52, (t) => (noise() * 2 - 1) * Math.exp(-t * 34));
      play(t0, 0.05, 0.028, 0.6, (t) => (noise() * 2 - 1) * Math.exp(-t * 90));
    }
  }
  const close = Math.min(1.4, seconds / 4) * rate;
  for (const side of out) for (let i = 0; i < frames; i += 1) side[i] = Math.tanh(side[i] * 1.5) * 0.8 * Math.min(1, i / 2400, (frames - i) / close);
  return out;
}
