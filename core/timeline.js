// Plans a video before any work starts: its size, its parts, and whether this device can hold it.

const even = (n) => Math.max(2, Math.round(n / 2) * 2);
export const SHAPES = { vertical: 'Vertical 9:16, for Reels', original: 'Same as the first clip', square: 'Square 1:1', wide: 'Wide 16:9' };
const RATIO = { vertical: 9 / 16, square: 1, wide: 16 / 9 };
const LONGEST = 1920;
export const SOUND_BITS = 160000;

export function planVideo({ clips, shape = 'original', limitBytes = Infinity }) {
  if (!clips.length) throw new Error('Choose a video first.');
  let total = 0;
  const parts = clips.map((clip, i) => {
    const start = Math.max(0, Number(clip.start) || 0);
    const end = Math.min(clip.length, Number(clip.end) || clip.length);
    if (!(end - start >= 0.1)) throw new Error(`${clips.length > 1 ? `Clip ${i + 1}: the` : 'The'} end must be after the start, and inside the video.`);
    const part = { start, end, at: total, length: end - start };
    total += part.length;
    return part;
  });
  const [{ width: w, height: h }] = clips;
  const ratio = RATIO[shape] ?? w / h;
  // Never larger than full HD, and not much larger than the clip itself.
  const longest = Math.min(LONGEST, Math.max(w, h, shape === 'original' ? 0 : 1280));
  const width = even(ratio >= 1 ? longest : longest * ratio);
  const height = even(ratio >= 1 ? longest / ratio : longest);
  const videoBits = Math.round(Math.max(1.5e6, width * height * 4));
  const bytes = Math.round(((videoBits + SOUND_BITS) * total) / 8);
  if (bytes > limitBytes) {
    const most = Math.floor((limitBytes * 8) / (videoBits + SOUND_BITS));
    throw new Error(`This video would be about ${Math.round(bytes / 1e6)} MB, which is too much for the free space or memory XO has here. Keep it under ${most >= 120 ? `${Math.floor(most / 60)} minutes` : `${most} seconds`}, or make it in parts.`);
  }
  return { parts, total, width, height, videoBits, bytes };
}

// How visible the picture is at a moment: dips to black around joins when soft cuts are on.
export function visibility(parts, index, time, soft = 0.25) {
  const { at, length } = parts[index];
  const half = Math.min(soft, length / 3);
  const into = index > 0 ? (time - at) / half : 1;
  const out = index < parts.length - 1 ? (at + length - time) / half : 1;
  return Math.max(0, Math.min(1, into, out));
}
