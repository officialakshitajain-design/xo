// Mixes sound in small blocks, so a long video never needs all its sound in memory at once.

export const RATE = 48000;

// One sound being read from start to end. `next` gives { rate, start, channels: [Float32Array, ...] } or null.
export function createSound(next) {
  let rate = 0;
  let first = 0; // position of the first kept sample
  let left = new Float32Array(0);
  let right = left;
  let ended = false;

  async function fill(until) {
    while (!ended && (!rate || first + left.length < until)) {
      const chunk = await next();
      if (!chunk) { ended = true; return; }
      if (!rate) { rate = chunk.rate; first = Math.round(chunk.start * rate); }
      const place = Math.max(0, Math.round(chunk.start * rate) - first);
      // Tiny gaps come from rounded times. They must not become clicks.
      const at = Math.abs(place - left.length) <= rate * 0.003 ? left.length : place;
      const n = chunk.channels[0].length;
      const grow = (old, data) => { const out = new Float32Array(Math.max(old.length, at + n)); out.set(old); out.set(data, at); return out; };
      left = grow(left, chunk.channels[0]);
      right = grow(right, chunk.channels[1] ?? chunk.channels[0]);
    }
  }

  return {
    // Adds `frames` of sound, starting at `from` seconds in this sound, to out[0] and out[1] at `offset`.
    async add(out, offset, from, frames, gain) {
      await fill(rate ? Math.ceil((from + frames / RATE) * rate) + 3 : 1);
      if (!rate) return;
      await fill(Math.ceil((from + frames / RATE) * rate) + 3);
      const step = rate / RATE;
      const start = from * rate - first;
      const at = (data, i) => (i >= 0 && i < data.length ? data[i] : 0);
      const read = (data, i, x) => {
        const a = at(data, i - 1); const b = at(data, i); const c = at(data, i + 1); const d = at(data, i + 2);
        return x === 0 ? b : b + 0.5 * x * (c - a + x * (2 * a - 5 * b + 4 * c - d + x * (3 * (b - c) + d - a)));
      };
      for (let f = 0; f < frames; f += 1) {
        const where = start + f * step;
        let i = Math.floor(where);
        let x = where - i;
        if (x < 1e-6) x = 0; else if (x > 1 - 1e-6) { i += 1; x = 0; }
        const g = gain(f);
        out[0][offset + f] += read(left, i, x) * g;
        out[1][offset + f] += read(right, i, x) * g;
      }
      const drop = Math.min(left.length, Math.max(0, Math.floor(start + frames * step) - 4));
      left = left.slice(drop);
      right = right.slice(drop);
      first += drop;
    },
  };
}

// Volume at a moment of a part, with very short fades so joins do not click.
export const edgeFade = (time, length, fade = 0.012) => Math.max(0, Math.min(1, time / fade, (length - time) / fade));

// Rounds off peaks when the clip's sound and the music are loud together.
export function soften(channel) {
  for (let i = 0; i < channel.length; i += 1) {
    const v = Math.abs(channel[i]);
    if (v > 0.85) channel[i] = Math.sign(channel[i]) * (0.85 + 0.15 * Math.tanh((v - 0.85) / 0.15));
  }
}
