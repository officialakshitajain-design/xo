// Decides what to do with a message: a built-in command first, then the chosen brain.
// It can only suggest actions through the gate. It has no way to run one.

import { toolList } from './actions.js';
import { readCommand } from './commands.js';
import { readIntent } from './intent.js';

const HISTORY = 12;

export const rules = (now, facts = []) => `You are XO, a personal assistant. Always answer in English, even when the person writes in Hindi or Hinglish. Be brief, direct and honest. If you are not sure of a fact, say so.
You cannot see the internet, apps, files or messages. To search, open an app, prepare a WhatsApp message, set a reminder or hand a task to another AI, call the matching tool. Calling a tool only suggests the action. The person must allow it, so never say it is done.
The time now is ${now.toString()}.${facts.length ? `\nThings this person asked you to remember:\n${facts.map((f) => `- ${f}`).join('\n')}` : ''}`;

const NO_BRAIN = 'I can do set commands right now, like "search Google for ...", "WhatsApp Riya saying ...", "remind me to ... at 6 pm", "open YouTube" "add task ..." or "remember that ...". For open questions, choose a free brain in Settings, or tap Google it.';

// Questions and writing requests need no sorting, which saves a small model's time.
// Anything that may need today's information is still sorted.
const ASKS = /^(?:why|how (?:do|does|did|can|could|should|to|are|is|much|many)|what(?:'s| is| are| does| do| should| if)|who|explain|define|write|draft|suggest|give me|help me|tell me|(?:can|could) you (?:give|help|write|explain|suggest|draft|polish|translate|summari[sz]e)|please (?:write|suggest|explain)|thanks?|thank you|hi|hello)\b/i;
const LIVE = /\b(?:today|tonight|tomorrow|now|near|nearby|nearest|weather|prices?|score|traffic|latest|current|news|route|tickets?|aaj|abhi|kal|whatsapp|remind|calendar)\b/i;
export const isPlainQuestion = (text) => ASKS.test(text.trim()) && !LIVE.test(text);

export function createAgent({ gate, getBrain, getFacts = async () => [], findPhone = async () => '', now = () => new Date() }) {
  // Fills in a number the person used before. The card still shows it for checking.
  const suggest = async (raw) => {
    if (['whatsapp', 'call'].includes(raw.kind) && raw.params?.to && !raw.params.phone) {
      const phone = await findPhone(raw.params.to);
      if (phone) return gate.suggest({ ...raw, params: { ...raw.params, phone } });
    }
    return gate.suggest(raw);
  };

  return {
    async handle(text, history = [], { onText, signal } = {}) {
      let command = readCommand(text, now());
      let by = 'commands';
      let brain = null;
      if (command.type === 'chat') {
        brain = await getBrain();
        if (!brain) return { type: 'answer', text: NO_BRAIN, by, offerSearch: text };
        // A small model cannot call tools reliably, but it can sort a sentence.
        if (brain.sort && !isPlainQuestion(text)) {
          command = readIntent(await brain.sort(text, { signal }), text, now());
          by = brain.id;
        }
      }
      if (command.type === 'task') return { type: 'task', title: command.title };
      if (command.type === 'remember') return { type: 'remember', fact: command.fact };
      if (command.type === 'ask') return { type: 'answer', text: command.text, by };
      if (command.type === 'action') {
        try {
          return { type: 'request', requests: [await suggest(command.action)], text: '', by };
        } catch (error) {
          return { type: 'answer', text: error.message, by };
        }
      }

      const recent = history.slice(-HISTORY);
      while (recent.length && recent[0].role !== 'user') recent.shift();
      const messages = [{ role: 'system', content: rules(now(), (await getFacts()).slice(-40)) }, ...recent, { role: 'user', content: text }];
      const reply = await brain.reply({ messages, tools: brain.canSuggest ? toolList() : [], onText, signal });

      const requests = [];
      const problems = [];
      for (const call of (reply.calls || []).slice(0, 3)) {
        const known = toolList().some((t) => t.name === call.name);
        try {
          if (!known) throw new Error('XO does not know that action.');
          requests.push(await suggest({ kind: call.name, params: call.args }));
        } catch (error) {
          problems.push(`I could not prepare that action. ${error.message}`);
        }
      }
      const said = [reply.text?.trim(), ...problems].filter(Boolean).join('\n\n');
      if (requests.length) return { type: 'request', requests, text: said, by: brain.id };
      return { type: 'answer', text: said || 'I got an empty answer. Please try again.', by: brain.id };
    },
  };
}
