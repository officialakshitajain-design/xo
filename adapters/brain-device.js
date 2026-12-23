// A small open model that runs inside the app on this device. Private and offline
// once downloaded. It answers, drafts, and sorts sentences the built-in commands
// missed. It never names an action freely: core/intent.js checks what it filled in.

import { INTENT_SCHEMA, intentMessages } from '../core/intent.js';

export const DEVICE_MODELS = {
  small: { name: 'Qwen3.5 0.8B', size: '530 MB', url: 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_K_M.gguf' },
  large: { name: 'Qwen3.5 2B', size: '1.3 GB', url: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf' },
};

const at = (file) => new URL(`../vendor/${file}`, import.meta.url).href;
let engine = null;
let loading = null;
let loadedUrl = '';

async function canStore() {
  try { return Boolean(await navigator.storage.getDirectory()); } catch { return false; }
}

async function download(url, onProgress) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The download failed (${response.status}).`);
  const total = Number(response.headers.get('content-length')) || 0;
  const parts = [];
  let loaded = 0;
  for (const reader = response.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(parts);
    parts.push(value);
    loaded += value.length;
    onProgress({ loaded, total });
  }
}

export function loadDeviceModel({ onProgress, size = 'small', url = (DEVICE_MODELS[size] ?? DEVICE_MODELS.small).url } = {}) {
  if (loading && loadedUrl === url) return loading;
  const before = loading;
  loadedUrl = url;
  loading = (async () => {
    await before?.catch(() => {});
    await engine?.exit(); // the other model leaves memory first
    engine = null;
    const { Wllama, LoggerWithoutDebug } = await import('../vendor/wllama.js');
    const store = await canStore();
    const w = new Wllama({ default: at('wllama.wasm') }, { logger: LoggerWithoutDebug, ...(!store && { cacheManager: {} }) }); // it refuses to start without storage
    w.setCompat({ wasm: at('wllama-compat.wasm') });
    const settings = { n_ctx: 4096, default_template_kwargs: { enable_thinking: false } };
    const progress = ({ loaded, total }) => onProgress?.(total ? loaded / total : 0);
    if (store) await w.loadModelFromUrl(url, { ...settings, progressCallback: progress });
    else await w.loadModel([await download(url, progress)], settings); // private browsing: kept in memory only
    engine = w;
  })().catch((error) => { if (loadedUrl === url) loading = null; throw new Error(`The on-device model could not start. ${error.message}`); });
  return loading;
}

export async function removeDeviceModel() {
  await engine?.exit();
  engine = null;
  loading = null;
  const { Wllama } = await import('../vendor/wllama.js');
  await new Wllama({ default: at('wllama.wasm') }).cacheManager.clear();
}

// Some devices load the model but never manage to answer. Give up in plain words
// rather than leave the person waiting. `run` gets a function to call on progress.
function orGiveUp(run, seconds = 90) {
  let timer;
  const stuck = new Promise((_, reject) => {
    timer = setTimeout(() => {
      engine?.exit().catch(() => {});
      engine = null;
      loading = null;
      reject(new Error('The on-device brain is too slow on this device. In Settings, choose built-in commands or a free Gemini key instead.'));
    }, seconds * 1000);
  });
  return Promise.race([run(() => clearTimeout(timer)), stuck]).finally(() => clearTimeout(timer));
}

// Checks that this device can really answer, not only load the model.
export async function testDeviceModel(options) {
  await loadDeviceModel(options);
  await orGiveUp(() => engine.createChatCompletion({ messages: [{ role: 'user', content: 'Say ready.' }], max_tokens: 4, chat_template_kwargs: { enable_thinking: false } }), options?.seconds);
}

export function createDeviceBrain(options = {}) {
  return {
    id: 'device',
    canSuggest: false,
    async sort(text, { signal } = {}) {
      await loadDeviceModel(options);
      const result = await orGiveUp(() => engine.createChatCompletion({
        messages: intentMessages(text),
        max_tokens: 200, temperature: 0,
        chat_template_kwargs: { enable_thinking: false },
        response_format: { type: 'json_schema', json_schema: { name: 'request', schema: INTENT_SCHEMA, strict: true } },
        abortSignal: signal,
      }));
      try { return JSON.parse(result.choices[0].message.content.replace(/<think>[\s\S]*?<\/think>/g, '')); } catch { return { kind: 'chat' }; }
    },
    async reply({ messages, onText, signal }) {
      await loadDeviceModel(options);
      const system = { role: 'system', content: 'You are XO, a helpful assistant. Answer in English, briefly. If you do not know, say so.' };
      const recent = messages.filter((m) => m.role !== 'system').slice(-5).map((m) => ({ ...m, content: m.content.slice(-2000) }));
      recent.at(-1).content += '\n(Answer in English.)'; // a small model forgets this if it is said only once
      let text = '';
      await orGiveUp((alive) => engine.createChatCompletion({
        messages: [system, ...recent],
        max_tokens: 500, temperature: 0.4, top_p: 0.9, presence_penalty: 0.5,
        chat_template_kwargs: { enable_thinking: false },
        stream: true, abortSignal: signal,
        onData: (chunk) => {
          const piece = chunk.choices?.[0]?.delta?.content;
          alive();
          if (piece) { text += piece; onText?.(text); }
        },
      }));
      return { text: text.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), calls: [] };
    },
  };
}
