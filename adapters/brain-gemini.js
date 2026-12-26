// Google Gemini with the person's own free key. The key goes only to Google, in a header.

import { readLines } from './lines.js';

const HOST = 'https://generativelanguage.googleapis.com/v1beta/models/';
export const GEMINI_MODEL = 'gemini-flash-latest';

const PROBLEMS = {
  400: 'Google did not accept that request. Check that the Gemini key in Settings is right.',
  401: 'Google did not accept the Gemini key. Check it in Settings.',
  403: 'Google did not accept the Gemini key. Check it in Settings.',
  404: 'That Gemini model is not available. Change the model name in Settings.',
  429: 'You have used up the free Gemini limit for now. Try again later, or switch to the on-device brain.',
};

// A message may carry `media`: [{ type, data }], with data in base64. Only the video check does this, after a yes.
export function createGeminiBrain({ key, model = GEMINI_MODEL, fetch = (...a) => globalThis.fetch(...a) }) {
  return {
    id: 'gemini',
    canSuggest: true,
    async reply({ messages, tools, onText, signal }) {
      const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
      const body = {
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [...(m.media ?? []).map(({ type, data }) => ({ inlineData: { mimeType: type, data } })), { text: m.content }] })),
        ...(tools.length && { tools: [{ functionDeclarations: tools }] }),
      };
      const response = await fetch(`${HOST}${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
        method: 'POST', signal, body: JSON.stringify(body),
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      });
      if (!response.ok) throw Object.assign(new Error(PROBLEMS[response.status] || `Gemini is not answering right now (${response.status}). Try again in a minute.`), { status: response.status });

      let text = '';
      const calls = [];
      let blocked = false;
      for await (const line of readLines(response)) {
        if (!line.startsWith('data:')) continue;
        const data = JSON.parse(line.slice(5));
        if (data.promptFeedback?.blockReason) blocked = true;
        for (const part of data.candidates?.[0]?.content?.parts || []) {
          if (part.functionCall) calls.push({ name: part.functionCall.name, args: part.functionCall.args || {} });
          else if (part.text && !part.thought) { text += part.text; onText?.(text); }
        }
      }
      if (!text && !calls.length && blocked) text = 'Gemini declined to answer that.';
      return { text, calls };
    },
  };
}
