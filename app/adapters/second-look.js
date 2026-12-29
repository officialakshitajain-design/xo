// A small open model (all-MiniLM-L6-v2, Apache licence, 25 MB) that compares a question with a few passages of a book.
// It runs on this device. The model is fetched once from Hugging Face, like the on-device brain. The book and the
// question are never sent. It writes nothing: it only says which passage is closest to the question.

const MODEL = 'https://huggingface.co/Mozilla/all-MiniLM-L6-v2-GGUF/resolve/d5af1fc4fa1fd5d247bde5b55610174c9586e4cd/all-MiniLM-L6-v2-Q8_0.gguf';
const at = (file) => new URL(`../vendor/${file}`, import.meta.url).href;
const PATIENCE = 9000; // ms for one question
const IDLE = 5 * 6e4; // then it leaves memory

let loading = null;
let slow = 0;
let timer = 0;

async function stop() {
  const old = loading;
  loading = null;
  await (await old?.catch(() => null))?.exit().catch(() => {});
}

export function getSecondLook() {
  if (slow > 1 || navigator.connection?.saveData) return Promise.reject(new Error('off'));
  loading ??= (async () => {
    const { Wllama, LoggerWithoutDebug } = await import('../vendor/wllama.js');
    await navigator.storage.getDirectory(); // it keeps the model there; private windows do without
    const w = new Wllama({ default: at('wllama.wasm') }, { logger: LoggerWithoutDebug });
    w.setCompat({ wasm: at('wllama-compat.wasm') });
    await w.loadModelFromUrl(MODEL, { n_ctx: 512, n_batch: 512, n_ubatch: 512, embeddings: true, pooling_type: 'mean' });
    return w;
  })().catch((error) => { loading = null; throw error; });
  return loading;
}

const near = (a, b) => { let sum = 0; let x = 0; let y = 0; for (let i = 0; i < a.length; i += 1) { sum += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return sum / Math.sqrt(x * y || 1); };

// How close each passage is to the question, about 0 to 1. Null when the model is not there yet, or this device is too slow for it.
export async function secondLook(question, passages) {
  if (!loading) { getSecondLook().catch(() => {}); return null; } // ready for the next question
  clearTimeout(timer);
  const ready = await Promise.race([loading.catch(() => null), new Promise((r) => { setTimeout(r, 1500, null); })]);
  if (!ready) return null;
  const until = performance.now() + PATIENCE;
  const numbers = async (input) => (await ready.createEmbedding({ input })).data[0].embedding;
  try {
    const q = await numbers(question);
    const out = [];
    for (const p of passages) {
      if (performance.now() > until) { slow += 1; if (slow > 1) stop(); return null; }
      out.push(near(q, await numbers(p.slice(0, 900))));
    }
    slow = 0;
    return out;
  } catch { stop(); return null; } finally { clearTimeout(timer); timer = setTimeout(stop, IDLE); }
}
