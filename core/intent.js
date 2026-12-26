// Lets a small on-device model sort a sentence that the built-in commands missed.
// The model only fills in a short form. This file checks the form against what the
// person actually wrote, so a guess can never add a name, app or time of its own.

import { findApp, AI_APPS } from './apps.js';
import { findWhen } from './when.js';
import { plainGerman, plainTask } from './german.js';
import { translateWhen } from './when-words.js';

const KINDS = ['chat', 'search', 'open_app', 'whatsapp', 'reminder', 'task', 'remember', 'hand_off'];

export const INTENT_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: KINDS },
    name: { type: 'string', maxLength: 60 },
    text: { type: 'string', maxLength: 500 },
    when: { type: 'string', maxLength: 60 },
  },
  required: ['kind', 'name', 'text', 'when'],
  additionalProperties: false,
};

const SYSTEM = `Sort the user's sentence (English or Hinglish) into one kind and copy its parts. Reply with JSON only.
kind:
search = find something online, places nearby, routes, or facts that change such as weather, prices, scores, traffic, films showing
open_app = open an app; name = the app
whatsapp = send a message to a person; name = the person, text = only the message
reminder = be reminded, an alarm, a timer or an event at a time; text = what, when = the time words
task = add to a to-do list; text = the task
remember = the user states a lasting fact about themselves or their people; text = the fact
hand_off = give a job to ChatGPT, Claude, Gemini or Meta AI by name; name = that AI, text = the job
chat = anything else: questions, advice, ideas, writing, feelings
Copy words exactly from the sentence. Use "" for a part that is not there.`;

const EXAMPLES = [
  ['Is it going to rain in Pune today?', 'search', '', 'rain in Pune today', ''],
  ['bhai Canva chala de', 'open_app', 'Canva', '', ''],
  ['Tina ko batana hai ki train late hai', 'whatsapp', 'Tina', 'train late hai', ''],
  ['parso 4 baje dentist jana hai, bhool na jau', 'reminder', '', 'dentist jana hai', 'parso 4 baje'],
  ['Mera blood group B positive hai', 'remember', '', 'Mera blood group B positive hai', ''],
  ['Help me write a birthday speech', 'chat', '', '', ''],
  ['I should put ironing on the list', 'task', '', 'ironing', ''],
  ['Let Claude check my essay', 'hand_off', 'Claude', 'check my essay', ''],
  ['Why is the sky blue?', 'chat', '', '', ''],
];

export function intentMessages(text) {
  return [
    { role: 'system', content: SYSTEM },
    ...EXAMPLES.flatMap(([say, kind, name, part, when]) => [
      { role: 'user', content: say },
      { role: 'assistant', content: JSON.stringify({ kind, name, text: part, when }) },
    ]),
    { role: 'user', content: String(text).slice(0, 600) },
  ];
}

const words = (s) => String(s ?? '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const ABOUT_ME = /(?:^|\s)(?:my|i|i'm|mera|meri|mere|mujhe|main|मेरा|मेरी|मेरे|मुझे|मैं)(?=\s)/iu;
const CHAT = { type: 'chat' };
// Someone who asks to be woken at 6 means the morning.
const WAKE = /(?<!\p{L})(?:wec?k(?:e|en)?|svegliami|acord[ae]|acorde-me|despiértame|despiertame|réveille|разбуди|bangunkan|bangunin|उठव|જગાડ|জাগিয়ে|எழுப்பு|లేపు|أيقظ)/iu;

function placeFor(sentence) {
  if (/\byoutube\b|\bvideos?\b|यूट्यूब|યુટ્યુબ|ইউটিউব|யூடியூப்|యూట్యూబ్|يوتيوب/i.test(sentence)) return 'youtube';
  if (/\b(near|nearby|nearest|route|directions?|paas|cerca|cercano|près|proche)\b|आसपास|नज़दीकी|जवळ|નજીક|কাছ|அருகில்|பக்கத்தில்|దగ్గర|أقرب|قريب/i.test(sentence)) return 'maps';
  return 'google';
}

// Turns the model's form into the same shape a built-in command gives.
export function readIntent(form, sentence, now = new Date()) {
  const said = new Set(words(sentence));
  const from = (part) => { const w = words(part); return w.length > 0 && w.every((x) => said.has(x)); };
  const name = String(form?.name ?? '').trim();
  const text = from(form?.text) ? String(form.text).trim() : '';
  const action = (kind, params) => ({ type: 'action', action: { kind, params } });
  const time = from(form?.when) ? form.when : '';
  const translated = translateWhen(time); // null when the time is in English, Hinglish or Hindi

  switch (form?.kind) {
    case 'search':
      return action('search', { query: text || sentence.trim(), place: placeFor(sentence) });
    case 'open_app': {
      const app = findApp(name) || findApp(text);
      return app ? action('open_app', { app }) : CHAT;
    }
    case 'whatsapp': {
      if (!from(name) || !text) return CHAT;
      const { date } = findWhen(translated ?? time, now);
      const message = text.replace(/\s+(?:on|via)\s+whatsapp\b.*$/i, '');
      return action('whatsapp', { to: name, message: plainGerman(message, sentence), when: date || (message === text ? null : findWhen(text.slice(message.length), now).date) });
    }
    case 'reminder': {
      const title = plainTask(text || sentence.trim(), sentence);
      const date = translated === null ? findWhen(sentence, now).date || findWhen(time, now).date : findWhen(WAKE.test(sentence) && !/morning|noon|evening|night/.test(translated) ? translated.replace(/(?=\b(?:[4-9]|1[01])(?::\d\d)? baje)/, 'morning ') : translated, now).date;
      if (!date) return { type: 'ask', text: `When should I remind you about "${title}"? Say it again with a time, like "tomorrow at 6 pm".` };
      return action('reminder', { title, when: date });
    }
    case 'task': return text ? { type: 'task', title: text } : CHAT;
    case 'remember': return (ABOUT_ME.test(sentence) || form.sure >= 0.8) && !/[?؟]/.test(sentence) ? { type: 'remember', fact: text || sentence.trim() } : CHAT;
    case 'hand_off': {
      const app = findApp(name);
      return AI_APPS.includes(app) && text ? action('hand_off', { app, task: text }) : CHAT;
    }
    default: return CHAT;
  }
}
