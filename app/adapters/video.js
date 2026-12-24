// Makes videos on this device: trims and joins clips, and adds captions, music and colour.
// Files are never uploaded. The originals are never changed.
import { captionAt, readCaptions } from '../core/captions.js';
import { createSound, edgeFade, RATE, soften } from '../core/mix.js';
import { planVideo, SOUND_BITS, visibility } from '../core/timeline.js';
import { createGrader } from './grade.js';
import { openScratch } from './scratch.js';

let libraryLoading = null;
const library = () => (libraryLoading ??= import('../vendor/mediabunny.js'));

const IN_MEMORY = 250e6; // without a work file, a bigger video could make a tablet close the page
const FASTEST = 1 / 62; // slow-motion clips have up to 240 pictures a second; 60 is plenty
const BLOCK = 0.5; // seconds of sound mixed at a time

function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

function drawCaption(ctx, text, width, height) {
  const size = Math.round(Math.min(width, height) * 0.075);
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const lines = wrap(ctx, text, width * 0.84);
  // Sits above the bottom area that Reels covers with its own buttons.
  let y = height * 0.76 - ((lines.length - 1) * size * 1.2) / 2;
  for (const line of lines) {
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = 'rgba(0,0,0,.8)';
    ctx.strokeText(line, width / 2, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(line, width / 2, y);
    y += size * 1.2;
  }
}

const open = (lib, file) => new lib.Input({ source: new lib.BlobSource(file), formats: lib.ALL_FORMATS });

async function openClip(lib, file) {
  const input = open(lib, file);
  try {
    const video = await input.getPrimaryVideoTrack().catch(() => null);
    if (!video) throw new Error(`XO could not find a video in ${file.name}.`);
    if (!await video.canDecode()) throw new Error(`This device cannot open the kind of video in ${file.name}.`);
    const audio = await input.getPrimaryAudioTrack();
    return { input, video, audio, heard: Boolean(audio && await audio.canDecode()), length: await input.computeDuration(), width: await video.getDisplayWidth(), height: await video.getDisplayHeight() };
  } catch (error) { input.dispose(); throw error; }
}

export async function describeClip(file) {
  const clip = await openClip(await library(), file);
  clip.input.dispose();
  return { file, length: clip.length, width: clip.width, height: clip.height };
}

// One picture from a clip, small, for choosing colours.
export async function stillFrom(file, time = 0) {
  const lib = await library();
  const clip = await openClip(lib, file);
  try {
    const sink = new lib.VideoSampleSink(clip.video);
    const sample = await sink.getSample(Math.min(time, Math.max(0, clip.length - 0.1))) ?? await sink.getSample(await clip.video.getFirstTimestamp());
    if (!sample) throw new Error('XO could not read a picture from that clip.');
    const scale = Math.min(1, 1000 / Math.max(clip.width, clip.height));
    const canvas = new OffscreenCanvas(Math.round(clip.width * scale), Math.round(clip.height * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    sample.draw(ctx, 0, 0, canvas.width, canvas.height);
    sample.close();
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  } finally { clip.input.dispose(); }
}

function soundFrom(lib, track, start, end) {
  const samples = new lib.AudioSampleSink(track).samples(start, end);
  const sound = createSound(async () => {
    const { value: sample, done } = await samples.next();
    if (done) return null;
    const channels = [];
    for (let planeIndex = 0; planeIndex < Math.min(2, sample.numberOfChannels); planeIndex += 1) {
      const data = new Float32Array(sample.numberOfFrames);
      sample.copyTo(data, { planeIndex, format: 'f32-planar' });
      channels.push(data);
    }
    const chunk = { rate: sample.sampleRate, start: sample.timestamp, channels };
    sample.close();
    return chunk;
  });
  return { add: sound.add, close: () => samples.return() };
}

// clips: [{ file, start, end }]. music: { file, volume }. Volumes are 0 to 1. table: a colour table, or null.
export async function makeVideo({ clips, shape = 'original', captions = '', music = null, soundVolume = 1, soft = false, table = null }, { onProgress, onStart } = {}) {
  const lib = await library();
  const opened = [];
  let scratch = null;
  let output = null;
  let grader = null;
  let stopped = false;
  let finished = false;
  let awake = null;
  const stopIfAsked = () => { if (stopped) throw Object.assign(new Error('Stopped.'), { name: 'AbortError' }); };
  onStart?.(() => { stopped = true; });
  try {
    for (const { file } of clips) opened.push(await openClip(lib, file));
    scratch = await openScratch();
    const plan = planVideo({ clips: clips.map((c, i) => ({ ...c, ...opened[i], start: c.start, end: c.end })), shape, limitBytes: scratch ? scratch.free : IN_MEMORY });
    const { parts, total, width, height } = plan;
    const words = readCaptions(captions, total);
    awake = await navigator.wakeLock?.request('screen').catch(() => null);

    let song = null;
    if (music) {
      const input = open(lib, music.file);
      const track = await input.getPrimaryAudioTrack().catch(() => null);
      if (!track || !await track.canDecode()) { input.dispose(); throw new Error('XO could not find any sound in that music file.'); }
      song = { input, track, first: await track.getFirstTimestamp(), length: await track.computeDuration() - await track.getFirstTimestamp() };
      opened.push(song);
    }

    const mp4 = await lib.canEncodeVideo('avc', { width, height, bitrate: plan.videoBits });
    // Phones and Edits expect AAC sound in an MP4, so use it wherever the device can make it.
    const sound = { numberOfChannels: 2, sampleRate: RATE, bitrate: SOUND_BITS };
    const codec = mp4 && await lib.canEncodeAudio('aac', sound) ? 'aac' : await lib.canEncodeAudio('opus', sound) ? 'opus' : null;
    const wantsSound = Boolean(song && music.volume > 0) || (soundVolume > 0 && opened.some((c) => c.heard));
    output = new lib.Output({
      format: mp4 ? new lib.Mp4OutputFormat({ fastStart: scratch ? false : 'in-memory' }) : new lib.WebMOutputFormat(),
      target: scratch ? new lib.StreamTarget(scratch.writable, { chunked: true, chunkSize: 4 * 2 ** 20 }) : new lib.BufferTarget(),
    });
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { alpha: false });
    const picture = new lib.CanvasSource(canvas, { codec: mp4 ? 'avc' : 'vp9', bitrate: plan.videoBits, keyFrameInterval: 2 });
    output.addVideoTrack(picture);
    const track = wantsSound && codec ? new lib.AudioSampleSource({ codec, bitrate: SOUND_BITS }) : null;
    if (track) output.addAudioTrack(track);
    if (table) grader = createGrader(table, width, height);
    await output.start();

    // Sound is mixed in step with the pictures, so neither piles up in memory.
    const frames = Math.round(total * RATE);
    let mixed = 0;
    let tune = null;
    const voices = parts.map(() => null);
    async function mixUntil(time) {
      const goal = Math.min(frames, Math.round(time * RATE));
      while (track && mixed < goal) {
        stopIfAsked();
        const count = Math.min(Math.round(BLOCK * RATE), frames - mixed);
        const out = [new Float32Array(count), new Float32Array(count)];
        for (const [i, part] of parts.entries()) {
          const partStart = Math.round(part.at * RATE);
          const partEnd = Math.min(frames, Math.round((part.at + part.length) * RATE));
          const from = Math.max(mixed, partStart);
          const n = Math.min(mixed + count, partEnd) - from;
          if (n > 0 && soundVolume > 0 && opened[i].heard) {
            voices[i] ??= soundFrom(lib, opened[i].audio, part.start, part.end);
            await voices[i].add(out, from - mixed, part.start + (from - partStart) / RATE, n, (f) => soundVolume * edgeFade((from - partStart + f) / RATE, part.length));
          }
          if (mixed + count >= partEnd) { await voices[i]?.close(); voices[i] = null; }
        }
        if (song && music.volume > 0) {
          const round = Math.max(1, Math.floor(song.length * RATE)); // the song starts again if the video is longer
          for (let f = 0; f < count;) {
            const inSong = (mixed + f) % round;
            const n = Math.min(count - f, round - inSong);
            if (inSong === 0 || !tune) { await tune?.close(); tune = soundFrom(lib, song.track, song.first, song.first + song.length); }
            const at = mixed + f;
            await tune.add(out, f, song.first + inSong / RATE, n, (k) => music.volume * Math.min(1, (frames - at - k) / (RATE * Math.min(1.5, total / 4))) * edgeFade((inSong + k) / RATE, song.length));
            f += n;
          }
        }
        out.forEach(soften);
        const data = new Float32Array(count * 2);
        data.set(out[0]);
        data.set(out[1], count);
        const sample = new lib.AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: mixed / RATE });
        await track.add(sample);
        sample.close();
        mixed += count;
      }
    }

    for (const [i, part] of parts.entries()) {
      const partEnd = part.at + part.length;
      let waiting = null; // a picture is drawn once the next one tells how long it stays
      const show = async (until) => {
        const { sample, time } = waiting;
        waiting = null;
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, width, height);
        sample.drawWithFit(ctx, { fit: 'cover' });
        sample.close();
        grader?.apply(ctx);
        const seen = soft ? visibility(parts, i, time) : 1;
        if (seen < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - seen})`; ctx.fillRect(0, 0, width, height); }
        const text = captionAt(words, time);
        if (text) drawCaption(ctx, text, width, height);
        await picture.add(time, until - time);
        await mixUntil(until);
        onProgress?.(until / total);
      };
      try {
        for await (const sample of new lib.VideoSampleSink(opened[i].video).samples(part.start, part.end)) {
          if (stopped) { sample.close(); stopIfAsked(); }
          const time = waiting ? part.at + sample.timestamp - part.start : part.at; // the first picture covers the very start
          if (waiting && time - waiting.time < FASTEST) { sample.close(); continue; }
          if (time >= partEnd - 0.001) { sample.close(); break; }
          if (waiting) {
            try { await show(time); } catch (error) { sample.close(); throw error; }
          }
          waiting = { sample, time };
        }
        if (!waiting) throw new Error(`XO could not read any pictures from ${clips[i].file.name}.`);
        await show(partEnd);
      } finally { waiting?.sample.close(); }
    }
    await mixUntil(total);
    await tune?.close();
    await output.finalize();
    finished = true;

    const type = mp4 ? 'mp4' : 'webm';
    const name = `${clips[0].file.name.replace(/\.[^.]+$/, '') || 'video'}-xo.${type}`;
    const data = scratch ? await scratch.file() : output.target.buffer;
    return { file: new File([data], name, { type: `video/${type}` }), seconds: total, width, height, lostSound: wantsSound && !codec };
  } finally {
    if (!finished) {
      if (output && !['finalized', 'canceled'].includes(output.state)) await output.cancel().catch(() => {});
      await scratch?.writable.abort().catch(() => {});
    }
    grader?.close();
    opened.forEach((c) => c.input.dispose());
    awake?.release().catch(() => {});
  }
}
