// Every action XO knows. Anything not listed here cannot be suggested or run.
// This file only checks and describes actions. It never performs them.

import { APPS, AI_APPS, findApp } from './apps.js';
import { connectorActions } from './connector-actions.js';
import { sayStep } from './browse.js';
import { metaActions } from './meta-actions.js';

const clean = (v, max) => String(v ?? '').replace(/\r\n/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max);
const need = (v, what) => { if (!v) throw new Error(`${what} is missing.`); return v; };

function toDate(v, required) {
  if (v === undefined || v === null || v === '') {
    if (required) throw new Error('The time is missing.');
    return null;
  }
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new Error('That time could not be understood.');
  return d.toISOString();
}

export function phoneDigits(v) {
  let digits = String(v ?? '').trim();
  if (!digits) return '';
  const international = /^(\+|00)/.test(digits);
  digits = digits.replace(/\D/g, '').replace(/^00/, '');
  if (!international && digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (!international && digits.length === 10) digits = `91${digits}`; // Indian mobile typed without +91
  if (digits.length < 8 || digits.length > 15) throw new Error('That phone number does not look right.');
  return `+${digits}`; // the plus keeps a foreign number from being read as Indian later
}

export const showTime = (iso) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const fileKind = (name) => (/\.(?:mp4|webm|mov)$/i.test(name) ? 'video' : /\.(?:jpe?g|png)$/i.test(name) ? 'photo' : 'file');

const SEARCH_PLACES = { google: 'Google', youtube: 'YouTube', maps: 'Google Maps', spotify: 'Spotify', amazon: 'Amazon', flipkart: 'Flipkart' };
const REPEATS = { '': 'Once', daily: 'Every day', weekdays: 'Monday to Friday', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' };

const remindWith = (env) => (env.phoneApp
  ? { phone: 'Notification from XO', alarm: 'Alarm in the Clock app', google: 'Google Calendar' }
  : { google: 'Google Calendar', file: 'Calendar file (Apple Calendar and others)' });

// `env.phoneApp` is true inside XO's Android app, which can do more than a browser.
// A command from the person is the go-ahead, so XO acts on it at once. `asks` marks what
// still needs a second look: deleting for good, anything with money, and forms that are not
// filled in yet. It is true, or a function that says whether this request must be asked.
// `yes` names the button on the card for the times XO does ask. `undo` is how many seconds
// a person has to stop something that cannot be taken back.
export const ACTIONS = {
  search: {
    about: 'Search Google, YouTube, Google Maps, Spotify, Amazon or Flipkart and open the results.',
    args: { query: 'what to search for', place: 'google, youtube, maps, spotify, amazon or flipkart' },
    required: ['query'],
    check: (p) => ({ query: need(clean(p.query, 400), 'What to search for'), place: Object.hasOwn(SEARCH_PLACES, p.place) ? p.place : 'google' }),
    title: (p) => `Search ${SEARCH_PLACES[p.place]}`,
    fields: [{ key: 'query', label: 'Search for' }],
  },
  open_app: {
    about: `Open one app or site. Allowed: ${Object.keys(APPS).join(', ')}.`,
    args: { app: 'name of the app' },
    required: ['app'],
    check: (p, env) => {
      const said = need(findApp(p.app ?? ''), 'An app XO knows');
      const app = env.platform !== 'ios' && APPS[said].elsewhere ? APPS[said].elsewhere : said;
      if (APPS[app].appleOnly && env.platform !== 'ios') throw new Error(`${APPS[app].name} is an Apple app, so XO can only open it on your iPad.`);
      return { app };
    },
    title: (p) => `Open ${APPS[p.app].name}`,
    fields: [],
    note: (p, now, env) => {
      if ((APPS[p.app].viaStore || (APPS[p.app].store && env.platform === 'android')) && !env.phoneApp) return 'This opens its store page. Tap Open there.';
      if (APPS[p.app].appleOnly) return 'If nothing opens, your iPad did not allow it. Open it from your Home Screen instead.';
      return env.platform === 'ios' ? 'This opens the app, or its website if the app is not on your iPad.' : '';
    },
  },
  call: {
    about: 'Open the phone dialler with a number filled in. The person presses call.',
    args: { to: 'who to call', phone: 'phone number, only if the person gave one' },
    required: ['to'],
    check: (p) => ({ to: clean(p.to, 80), phone: phoneDigits(p.phone) }),
    title: (p) => `Call ${p.to || p.phone || 'someone'}`,
    asks: (p) => !p.phone, // XO has nobody to call yet
    yes: 'Call',
    fields: [{ key: 'phone', label: 'Phone number', type: 'tel' }],
    note: (p) => (p.phone ? 'Your phone app opens with the number filled in. You press Call.' : `XO has no number for ${p.to || 'this person'}. Type it here, or pick them in your phone app. XO remembers the number you type.`),
  },
  whatsapp: {
    about: 'Prepare a WhatsApp message. The person presses send in WhatsApp.',
    args: { to: 'who it is for', phone: 'phone number, only if the person gave one', message: 'full text of the message', when: 'ISO date and time, only if they want it sent later' },
    required: ['message'],
    check: (p) => ({ to: clean(p.to, 80), phone: phoneDigits(p.phone), message: need(clean(p.message, 3000), 'The message'), when: toDate(p.when, false) }),
    title: (p) => `${p.when ? 'Schedule' : 'Prepare'} a WhatsApp message${p.to ? ` to ${p.to}` : ''}`,
    fields: [
      { key: 'message', label: 'Message', long: true },
      { key: 'phone', label: 'Phone number (leave empty to pick the chat in WhatsApp)', type: 'tel' },
      { key: 'when', label: 'Send later at (optional)', type: 'datetime-local' },
    ],
    asks: (p, now) => Boolean(p.when) && new Date(p.when) <= now,
    note: (p, now, env) => {
      if (!p.when) return 'WhatsApp opens with the message filled in. You press Send.';
      const minutes = (new Date(p.when) - now) / 60000;
      if (minutes <= 0) return 'That time has already passed. Change it, or clear it to send now.';
      if (env.phoneApp) return `XO notifies you at ${showTime(p.when)}. Tap it, and WhatsApp opens with the message filled in. You press Send.`;
      if (minutes < 10 || minutes > 14 * 1440) return 'WhatsApp can only schedule from 10 minutes to 14 days ahead. Change the time, or send it yourself then.';
      return `WhatsApp opens with the message filled in. Hold the Send button and choose ${showTime(p.when)}.`;
    },
  },
  reminder: {
    about: 'Add a reminder to the calendar.',
    args: { title: 'what to be reminded of', when: 'ISO date and time', repeat: 'only if it comes back: daily, weekdays, weekly, monthly or yearly' },
    required: ['title', 'when'],
    check: (p, env) => {
      const ways = Object.keys(remindWith(env));
      return { title: need(clean(p.title, 200), 'The reminder'), when: toDate(p.when, true), via: ways.includes(p.via) ? p.via : ways[0], ...(p.repeat && Object.hasOwn(REPEATS, p.repeat) && { repeat: p.repeat, via: p.via === 'file' && ways.includes('file') ? 'file' : 'google' }) }; // only a calendar can repeat
    },
    title: (p) => ({ phone: 'Set a reminder on this phone', alarm: 'Set an alarm in your Clock app' }[p.via] || 'Add a reminder to your calendar'),
    fields: (env) => [
      { key: 'title', label: 'Remind me to' },
      { key: 'when', label: 'At', type: 'datetime-local' },
      { key: 'repeat', label: 'How often', options: REPEATS },
      { key: 'via', label: 'Add it with', options: remindWith(env) },
    ],
    asks: (p, now) => new Date(p.when) <= now || (p.via === 'alarm' && new Date(p.when) - now >= 864e5),
    note: (p, now) => {
      if (new Date(p.when) <= now) return 'That time has already passed. Change it first.';
      if (p.via === 'phone') return 'XO notifies you then, even if the app is closed.';
      if (p.via === 'alarm') return new Date(p.when) - now < 864e5 ? 'It rings like your normal alarm.' : 'The Clock app can only take an alarm for the next 24 hours. Choose a notification instead.';
      return (p.via === 'google' ? 'Google Calendar opens with the details filled in. You press Save.' : 'You get a calendar file with an alarm. Open it to add it.');
    },
  },
  hand_off: {
    about: `Copy a task and open another AI app: ${AI_APPS.join(', ')}.`,
    args: { app: 'which AI app', task: 'the full task to paste there' },
    required: ['app', 'task'],
    check: (p) => {
      const app = findApp(p.app ?? '');
      if (!AI_APPS.includes(app)) throw new Error('That AI app is not on the list.');
      return { app, task: need(clean(p.task, 8000), 'The task') };
    },
    title: (p) => `Give this task to ${APPS[p.app].name}`,
    fields: [{ key: 'task', label: 'Task', long: true }],
    note: (p) => `The task is copied and ${APPS[p.app].name} opens. Paste it there. The answer stays in that app.`,
  },
  copy: {
    about: 'Copy text that XO wrote.',
    internal: true, // only the Copy button next to the text can suggest this
    args: { text: 'the text' },
    required: ['text'],
    check: (p) => ({ text: need(clean(p.text, 8000), 'The text') }),
    title: () => 'Copy the text',
    fields: [],
  },
  use_browser: {
    about: 'Work in the browser on the laptop.',
    internal: true, // comes only from the person's own words, never from a brain
    args: { plan: 'what to do' },
    required: ['plan'],
    // Kept as one line of text, so the approval covers the exact steps.
    check: (p) => {
      const plan = JSON.parse(p.plan);
      if (!['steps', 'goal', 'test'].includes(plan.mode)) throw new Error('XO does not know how to do that in the browser.');
      return { plan: JSON.stringify(plan), brain: clean(p.brain, 20) };
    },
    title: (p) => {
      const plan = JSON.parse(p.plan);
      if (plan.mode === 'test') return `Test ${clean(plan.address, 200)} in your browser`;
      return plan.mode === 'goal' ? `Work in your browser: ${clean(plan.goal, 400)}` : `In your browser: ${plan.steps.map(sayStep).map((s) => clean(s, 300)).join(', then ')}`;
    },
    fields: [],
    note: (p) => {
      const { mode } = JSON.parse(p.plan);
      if (mode === 'test') return 'XO opens up to 12 pages of this site and follows links. It does not press buttons or send forms.';
      const asks = 'The add-on asks before it sends, posts or deletes something on a website.';
      if (mode === 'goal' && p.brain === 'gemini') return `The text of the pages XO opens goes to Google's Gemini. On the free tier Google may use it to improve its products, so do not use this on private pages. ${asks}`;
      return asks;
    },
  },
  share_file: {
    about: 'Share a finished photo, video or file.',
    internal: true, // only XO's own screens can suggest this, never a brain
    args: { name: 'file name' },
    required: ['name'],
    check: (p) => ({ name: need(clean(p.name, 120), 'The file') }),
    title: (p) => `Share or save this ${fileKind(p.name)}`,
    fields: [],
    note: (p) => ({
      video: 'Your device asks where to send it. Pick Edits, or save it to your gallery.',
      photo: 'Your device asks where to send it, or saves it with your downloads. This is a copy. Your original stays as it is.',
    }[fileKind(p.name)] ?? 'Your device asks where to save it.'),
  },
  ...connectorActions({ clean, need, toDate, showTime }),
  ...metaActions({ clean, need, toDate, showTime }),
};

// Turns a suggestion into a checked, unchangeable action. Throws if it is not allowed.
export function checkAction(raw, env = {}) {
  const kind = raw?.kind;
  if (typeof kind !== 'string' || !Object.hasOwn(ACTIONS, kind)) throw new Error('XO does not know that action.');
  return Object.freeze({ kind, params: Object.freeze(ACTIONS[kind].check(raw.params ?? {}, env)) });
}

export function describeAction(action, now = new Date(), env = {}) {
  const spec = ACTIONS[action.kind];
  return { title: spec.title(action.params), note: spec.note?.(action.params, now, env) || '', fields: typeof spec.fields === 'function' ? spec.fields(env) : spec.fields };
}

// Whether XO must ask even though the person gave the command.
export const mustAsk = (action, now = new Date(), env = {}) => { const { asks } = ACTIONS[action.kind]; return typeof asks === 'function' ? Boolean(asks(action.params, now, env)) : Boolean(asks); };

// The exact content a person approves. Any change gives a different value.
export const fingerprint = (action) => JSON.stringify([action.kind, Object.entries(action.params).sort(([a], [b]) => (a < b ? -1 : 1))]);

// What a brain is told it may suggest.
export function toolList() {
  return Object.entries(ACTIONS).filter(([, a]) => !a.internal).map(([name, a]) => ({
    name,
    description: `${a.about} Call it only when the person asked for exactly this.`,
    parameters: {
      type: 'object',
      properties: Object.fromEntries(Object.entries(a.args).map(([k, description]) => [k, { type: 'string', description }])),
      required: a.required,
    },
  }));
}
