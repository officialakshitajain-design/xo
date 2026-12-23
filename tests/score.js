// Scores XO on the everyday requests. No brain: node tests/score.js
// With a llama.cpp server running the model: node tests/score.js http://127.0.0.1:8080
import { createAgent } from '../app/core/agent.js';
import { createGate } from '../app/core/gate.js';
import { EVERYDAY } from './everyday.js';

export const NOW = new Date(2026, 11, 23, 14, 0);

export function judge(row, out) {
  const kind = out.type === 'request' ? out.requests[0].action.kind : out.type === 'answer' ? 'chat' : out.type;
  if (kind !== row.want) return `did ${kind}`;
  if (out.type === 'request' && out.requests.length > 1) return 'suggested several actions';
  const said = JSON.stringify(out.type === 'request' ? out.requests[0].action.params : out.title ?? out.fact ?? '').toLowerCase();
  for (const word of row.has ?? []) if (!said.includes(word)) return `missing "${word}" in ${said}`;
  if (row.want === 'whatsapp' || row.want === 'reminder') {
    const got = out.requests[0].action.params.when;
    const [d, h, min] = row.when ?? [];
    const want = row.when ? new Date(2026, 11, 23 + d, h, min).toISOString() : null;
    if (got !== want) return `time ${got}, expected ${want}`;
  }
  return '';
}

export async function score(brain, rows = EVERYDAY) {
  const results = [];
  for (const row of rows) {
    const agent = createAgent({ gate: createGate({ run: async () => {} }), getBrain: async () => brain, now: () => NOW });
    let wrong;
    try { wrong = judge(row, await agent.handle(row.say)); } catch (error) { wrong = error.message; }
    results.push({ ...row, wrong });
  }
  return results;
}
