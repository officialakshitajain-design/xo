// Turns text into sound, away from the screen so XO stays quick. Runs Supertonic 3 on this device. It never goes online:
// adapters/voice.js hands it the files. One piece of text at a time: { id, text, lang, speed, seed } gives { id, sound }.
import * as ort from '../vendor/ort.js';

const at = (file) => new URL(`../vendor/${file}`, import.meta.url).href;
const STEPS = 8; // passes over the sound. Fewer is quicker and rougher.
const HOP = 512 * 6; // samples in one step of the voice's own time
const DEPTH = 144;
let parts = null;
let letters = null;
let voice = null;

const float = (data, dims) => new ort.Tensor('float32', data, dims);
function dice(seed) { // the same words with the same number always sound the same
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(Math.max(1e-6, next()))) * Math.cos(2 * Math.PI * next());
}

async function load({ files, threads }) {
  ort.env.wasm.wasmPaths = { mjs: at('ort-threads.js'), wasm: at('ort.wasm') };
  ort.env.wasm.numThreads = threads;
  ort.env.logLevel = 'error';
  letters = new Int16Array(files.letters);
  parts = {};
  for (const name of ['duration', 'text', 'estimator', 'vocoder']) {
    parts[name] = await ort.InferenceSession.create(new Uint8Array(files[name]), { executionProviders: ['wasm'] });
    files[name] = null; // each file leaves memory before the next one opens
  }
}

async function speak({ text, lang, speed, seed }) {
  const all = `<${lang}>${text.normalize('NFKD')}</${lang}>`;
  const ids = BigInt64Array.from([...all].map((c) => BigInt(letters[c.codePointAt(0)] ?? -1)).filter((n) => n >= 0n));
  const N = ids.length;
  const text_ids = new ort.Tensor('int64', ids, [1, N]);
  const text_mask = float(new Float32Array(N).fill(1), [1, 1, N]);
  const { duration } = await parts.duration.run({ text_ids, style_dp: voice.pace, text_mask });
  const samples = Math.floor((duration.data[0] / speed) * 44100);
  const { text_emb } = await parts.text.run({ text_ids, style_ttl: voice.tone, text_mask });
  const L = Math.ceil(samples / HOP);
  const roll = dice(seed);
  let latent = float(Float32Array.from({ length: DEPTH * L }, roll), [1, DEPTH, L]);
  const latent_mask = float(new Float32Array(L).fill(1), [1, 1, L]);
  for (let s = 0; s < STEPS; s += 1) {
    const out = await parts.estimator.run({ noisy_latent: latent, text_emb, style_ttl: voice.tone, latent_mask, text_mask, current_step: float([s], [1]), total_step: float([STEPS], [1]) });
    latent = out.denoised_latent;
  }
  const { wav_tts } = await parts.vocoder.run({ latent });
  return Float32Array.from(wav_tts.data.subarray(0, samples));
}

self.onmessage = async ({ data }) => {
  try {
    if (data.files) { await load(data); self.postMessage({ id: data.id }); return; }
    if (data.voice) { const v = new Float32Array(data.voice); voice = { tone: float(v.slice(0, 12800), [1, 50, 256]), pace: float(v.slice(12800), [1, 8, 16]) }; self.postMessage({ id: data.id }); return; }
    const sound = await speak(data);
    self.postMessage({ id: data.id, sound }, [sound.buffer]);
  } catch (error) { self.postMessage({ id: data.id, error: String(error?.message ?? error) }); }
};
