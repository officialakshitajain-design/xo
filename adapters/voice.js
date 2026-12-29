// Gets the voice files once, keeps them on this device, and asks the worker to read. The script itself never leaves the device.
import { FILES, filesFor, sizeOf, VOICE_PLACE } from '../core/voices.js';

const STORE = 'voice-1'; // not called "xo-...", so a new version of XO does not throw 128 MB away
const QUIET = 90; // seconds without use before the voice leaves memory
const inMemory = new Map(); // for private browsing, where nothing can be kept

const hash = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
const store = () => caches.open(STORE).catch(() => null);

export async function missingBytes(voice) {
  const cache = await store();
  const need = filesFor(voice).flatMap((n) => FILES[n]);
  const have = await Promise.all(need.map(async ([file]) => inMemory.has(file) || Boolean(await cache?.match(VOICE_PLACE + file))));
  return need.reduce((sum, [, bytes], i) => sum + (have[i] ? 0 : bytes), 0);
}

// Every piece is checked against its fingerprint, so a broken or changed file is never used.
async function piece([file, bytes, print], { signal, onBytes }) {
  const cache = await store();
  const address = VOICE_PLACE + file;
  const saved = inMemory.get(file)?.slice(0) ?? await (await cache?.match(address))?.arrayBuffer();
  if (saved?.byteLength === bytes) return saved;
  let response;
  try { response = await fetch(address, { signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('I need the internet once, to get the voice. What has already arrived is kept, so try again when you are online.');
  }
  if (!response.ok) throw new Error(`The voice could not be downloaded (${response.status}). Please try again later.`);
  const out = new Uint8Array(bytes);
  let at = 0;
  for (const reader = response.body.getReader(); ;) {
    const { done, value } = await reader.read().catch((error) => { if (error.name === 'AbortError') throw error; throw new Error('The connection stopped. What has already arrived is kept, so press the button to go on.'); });
    if (done) break;
    if (at + value.length > bytes) throw new Error('A voice file is not what it should be, so I did not use it. Please try again later.');
    out.set(value, at); at += value.length; onBytes(value.length);
  }
  if (at !== bytes || await hash(out) !== print) throw new Error('A voice file did not arrive whole. Please try again.');
  try { await cache.put(address, new Response(out, { headers: { 'content-type': 'application/octet-stream' } })); } catch { inMemory.set(file, out.buffer.slice(0)); }
  return out.buffer;
}
async function whole(name, options) {
  const list = FILES[name];
  if (list.length === 1) return piece(list[0], options);
  const out = new Uint8Array(sizeOf([name]));
  let at = 0;
  for (const p of list) { out.set(new Uint8Array(await piece(p, options)), at); at += p[1]; }
  return out.buffer;
}

let worker = null; // { ask, stop, voice }
let sleeping = 0;
function startWorker() {
  const inside = new Worker(new URL('./voice-worker.js', import.meta.url), { type: 'module' });
  const waiting = new Map();
  let id = 0;
  const fail = (text) => { for (const { no } of waiting.values()) no(new Error(text)); waiting.clear(); };
  inside.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w?.no(new Error(`The voice stopped: ${data.error}`)); else w?.yes(data.sound); };
  inside.onerror = () => { fail('The voice could not start on this device. Close other apps and tabs, then try again.'); if (worker?.inside === inside) worker = null; inside.terminate(); };
  return {
    inside, voice: '',
    ask: (message, move = []) => new Promise((yes, no) => { id += 1; waiting.set(id, { yes, no }); inside.postMessage({ ...message, id }, move); }),
    stop() { inside.terminate(); fail('Stopped.'); if (worker?.inside === inside) worker = null; },
  };
}
export function restVoice() { clearTimeout(sleeping); worker?.stop(); }

// Reads the pieces from core/spoken.js. Gives one Float32Array for each, at 44,100 samples a second.
// onStage tells the screen what is happening: { stage: 'download' | 'open' | 'read', done, of }.
export async function readAloud(pieces, { voice, speed = 1, seed = 1, signal, onStage = () => {} }) {
  clearTimeout(sleeping);
  signal?.throwIfAborted();
  const stop = () => restVoice();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const of = await missingBytes(voice);
    let done = 0;
    const options = { signal, onBytes: (n) => { done += n; onStage({ stage: 'download', done, of }); } };
    if (of) { onStage({ stage: 'download', done, of }); navigator.storage?.persist?.().catch(() => {}); }
    if (!worker) {
      const files = {};
      for (const name of ['duration', 'text', 'estimator', 'vocoder', 'letters']) files[name] = await whole(name, options);
      onStage({ stage: 'open', done: 0, of: 1 });
      signal?.throwIfAborted();
      const mine = startWorker();
      worker = mine;
      // More than one core works only when XO's service worker is in charge of the page. Without it, one core does.
      const threads = globalThis.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
      try { await mine.ask({ files, threads }, Object.values(files)); } catch (error) { mine.stop(); throw error; }
    }
    const mine = worker;
    if (mine.voice !== voice) { const style = (await whole(voice, options)).slice(0); await mine.ask({ voice: style }, [style]); mine.voice = voice; }
    const sounds = [];
    const total = pieces.reduce((sum, p) => sum + p.text.length, 0);
    let read = 0;
    onStage({ stage: 'read', done: 0, of: total });
    for (const [i, p] of pieces.entries()) {
      signal?.throwIfAborted();
      sounds.push(await mine.ask({ text: p.text, lang: p.lang, speed, seed: seed * 1000 + i }));
      read += p.text.length;
      onStage({ stage: 'read', done: read, of: total });
    }
    return sounds;
  } catch (error) {
    signal?.throwIfAborted();
    throw error;
  } finally {
    signal?.removeEventListener('abort', stop);
    clearTimeout(sleeping);
    sleeping = setTimeout(restVoice, QUIET * 1000);
  }
}

export async function removeVoice() { restVoice(); inMemory.clear(); await caches.delete(STORE); }
