// Ollama running on this same laptop. Free and private.

import { readLines } from './lines.js';

export const OLLAMA_HOST = 'http://localhost:11434';

export async function listOllamaModels(fetch = globalThis.fetch.bind(globalThis)) {
  let response;
  try { response = await fetch(`${OLLAMA_HOST}/api/tags`); } catch {
    throw new Error('XO could not reach Ollama. Check that it is running on this laptop and allows this page.');
  }
  if (!response.ok) throw new Error('Ollama is running but did not allow this page.');
  return ((await response.json()).models || []).map((m) => m.name);
}

export function createOllamaBrain({ model, fetch = (...a) => globalThis.fetch(...a) }) {
  return {
    id: 'ollama',
    canSuggest: true,
    async reply({ messages, tools, onText, signal }) {
      const ask = (withTools) => fetch(`${OLLAMA_HOST}/api/chat`, {
        method: 'POST', signal, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages, stream: true, ...(withTools && { tools: tools.map((t) => ({ type: 'function', function: t })) }) }),
      });
      let response;
      try {
        response = await ask(tools.length > 0);
        // Some models cannot use tools. They can still talk.
        if (response.status === 400 && tools.length) response = await ask(false);
      } catch (error) {
        if (error.name === 'AbortError') throw error;
        throw new Error('XO could not reach Ollama. Check that it is running on this laptop.');
      }
      if (!response.ok) throw new Error(response.status === 404 ? `Ollama does not have the model "${model}".` : `Ollama had a problem (${response.status}).`);

      let text = '';
      const calls = [];
      for await (const line of readLines(response)) {
        const data = JSON.parse(line);
        if (data.error) throw new Error(`Ollama had a problem: ${data.error}`);
        for (const c of data.message?.tool_calls || []) calls.push({ name: c.function.name, args: c.function.arguments || {} });
        if (data.message?.content) { text += data.message.content; onText?.(text); }
      }
      return { text: text.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), calls };
    },
  };
}
