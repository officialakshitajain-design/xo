// Measures sound as it passes, so a long video never needs all its sound in memory.
// Loudness follows ITU-R BS.1770, the standard behind the LUFS numbers in editing apps.

const STEP = 0.1; // seconds
const SILENT = 10 ** (-55 / 10); // average power of a step that nobody would hear
const toLufs = (power) => -0.691 + 10 * Math.log10(power);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

// The two filters of the standard, worked out for any sample rate.
function filters(rate) {
  const shelf = (() => {
    const K = Math.tan((Math.PI * 1681.974450955533) / rate); const Q = 0.7071752369554196;
    const Vh = 10 ** (3.999843853973347 / 20); const Vb = Vh ** 0.4996667741545416; const a0 = 1 + K / Q + K * K;
    return [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  })();
  const K = Math.tan((Math.PI * 38.13547087602444) / rate); const Q = 0.5003270373238773; const a0 = 1 + K / Q + K * K;
  return [shelf, [1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0]];
}

export function createMeter(rate) {
  const [f, g] = filters(rate);
  const size = Math.round(rate * STEP);
  const state = [new Float64Array(4), new Float64Array(4)]; // what each filter remembers, for left and right
  const steps = []; // loudness power of each step
  const plain = []; // ordinary power of each step, for silence
  let filled = 0; let weighted = 0; let raw = 0;
  let count = 0; let peak = 0; let flat = 0;
  const sum = [0, 0]; let together = 0; let stereo = false;

  const close = () => { steps.push(weighted / filled); plain.push(raw / filled); filled = 0; weighted = 0; raw = 0; };

  return {
    // channels: one or two Float32Arrays of the same length.
    add(channels) {
      const two = channels.length > 1; stereo ||= two;
      const n = channels[0].length;
      for (let i = 0; i < n; i += 1) {
        for (let c = 0; c < (two ? 2 : 1); c += 1) {
          const x = channels[c][i]; const s = state[c];
          const y = f[0] * x + s[0]; s[0] = f[1] * x - f[3] * y + s[1]; s[1] = f[2] * x - f[4] * y;
          const z = g[0] * y + s[2]; s[2] = g[1] * y - g[3] * z + s[3]; s[3] = g[2] * y - g[4] * z;
          weighted += z * z; raw += x * x; sum[c] += x * x;
          const v = Math.abs(x);
          if (v > peak) peak = v;
          if (v >= 0.985) flat += 1; // clean exports stay just below the limit
        }
        if (two) { const m = (channels[0][i] + channels[1][i]) / 2; together += m * m; }
        filled += 1; count += 1;
        if (filled === size) close();
      }
    },
    // `length` is how long the video is. Missing sound counts as silence.
    done(length = count / rate) {
      if (filled > size / 2) close();
      const blocks = [];
      for (let i = 0; i + 4 <= steps.length; i += 1) blocks.push((steps[i] + steps[i + 1] + steps[i + 2] + steps[i + 3]) / 4);
      const heard = blocks.filter((p) => p > 0 && toLufs(p) > -70);
      const kept = heard.length ? heard.filter((p) => toLufs(p) > toLufs(mean(heard)) - 10) : [];
      const quiet = [];
      let from = null;
      const all = Math.max(plain.length, Math.round(length / STEP));
      for (let i = 0; i <= all; i += 1) {
        const silent = i < all && (plain[i] ?? 0) < SILENT;
        if (silent) from ??= i;
        else if (from !== null) { if (i - from >= 5) quiet.push({ start: from * STEP, end: Math.min(i * STEP, length) }); from = null; }
      }
      const power = sum[0] + sum[1];
      return {
        lufs: kept.length ? toLufs(mean(kept)) : null, // null means there is nothing to hear
        peak, quiet,
        clipped: count ? flat / (count * (stereo ? 2 : 1)) : 0,
        // How much is left on a single speaker, in decibels. Around 0 to -3 is normal.
        mono: stereo && power > 0 ? 10 * Math.log10(Math.max(1e-9, together / (power / 2))) : 0,
        oneSided: stereo && power > 0 && Math.min(...sum) / Math.max(...sum) < 1e-4,
      };
    },
  };
}
