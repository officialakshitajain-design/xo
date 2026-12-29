// Packs finished sound into a file an editing app can open.
let loading = null;
const library = () => (loading ??= import('../vendor/mediabunny.js'));

export function wavFile(channels, rate, name) {
  const n = channels[0].length; const c = channels.length;
  const view = new DataView(new ArrayBuffer(44 + n * c * 2));
  const word = (at, text) => [...text].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  word(0, 'RIFF'); view.setUint32(4, 36 + n * c * 2, true); word(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, c, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * c * 2, true); view.setUint16(32, c * 2, true); view.setUint16(34, 16, true); word(36, 'data'); view.setUint32(40, n * c * 2, true);
  let at = 44;
  for (let i = 0; i < n; i += 1) for (const ch of channels) { view.setInt16(at, Math.round(Math.max(-1, Math.min(1, ch[i])) * 32767), true); at += 2; }
  return new File([view.buffer], `${name}.wav`, { type: 'audio/wav' });
}

async function addSound(lib, source, channels, rate) {
  const n = channels[0].length;
  for (let from = 0; from < n; from += rate) {
    const count = Math.min(rate, n - from);
    const data = new Float32Array(count * channels.length);
    channels.forEach((ch, c) => data.set(ch.subarray(from, from + count), c * count));
    const sample = new lib.AudioSample({ data, format: 'f32-planar', numberOfChannels: channels.length, sampleRate: rate, timestamp: from / rate });
    await source.add(sample);
    sample.close();
  }
}

// A small M4A where the browser can make one, otherwise a WAV, which every editing app opens too.
export async function soundFile(channels, rate, name) {
  const lib = await library();
  const kind = { codec: 'aac', bitrate: 160000 };
  if (!(await lib.canEncodeAudio('aac', { numberOfChannels: channels.length, sampleRate: rate, bitrate: kind.bitrate }).catch(() => false))) return wavFile(channels, rate, name);
  const output = new lib.Output({ format: new lib.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new lib.BufferTarget() });
  const source = new lib.AudioSampleSource(kind);
  output.addAudioTrack(source);
  await output.start();
  await addSound(lib, source, channels, rate);
  await output.finalize();
  return new File([output.target.buffer], `${name}.m4a`, { type: 'audio/mp4' });
}

// The same sound as a plain video, for apps that only take sound out of a video.
export async function soundAsVideo(channels, rate, name) {
  const lib = await library();
  const [W, H] = [720, 1280];
  const pick = async (list, can) => { for (const c of list) if (await can(c)) return c; return null; };
  const video = await pick(['avc', 'vp9', 'vp8'], (c) => lib.canEncodeVideo(c, { width: W, height: H, bitrate: 3e5 }));
  const sound = await pick(video === 'avc' ? ['aac', 'opus'] : ['opus'], (c) => lib.canEncodeAudio(c, { numberOfChannels: channels.length, sampleRate: rate, bitrate: 160000 }));
  if (!video || !sound) throw new Error('This browser cannot make a video. Save the sound file instead.');
  const mp4 = video === 'avc';
  const output = new lib.Output({ format: mp4 ? new lib.Mp4OutputFormat({ fastStart: 'in-memory' }) : new lib.WebMOutputFormat(), target: new lib.BufferTarget() });
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#0f1418'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff'; ctx.font = '44px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('XO voiceover', W / 2, H / 2);
  const picture = new lib.CanvasSource(canvas, { codec: video, bitrate: 3e5, keyFrameInterval: 5 });
  const track = new lib.AudioSampleSource({ codec: sound, bitrate: 160000 });
  output.addVideoTrack(picture); output.addAudioTrack(track);
  await output.start();
  const seconds = channels[0].length / rate;
  for (let t = 0; t < seconds; t += 0.5) await picture.add(t, Math.min(0.5, seconds - t));
  await addSound(lib, track, channels, rate);
  await output.finalize();
  return new File([output.target.buffer], `${name}.${mp4 ? 'mp4' : 'webm'}`, { type: mp4 ? 'video/mp4' : 'video/webm' });
}
