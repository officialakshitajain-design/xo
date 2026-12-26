// Answers calendar and email requests, before any brain is asked.
// What it reads is for the screen only: `remember` is the only part saved in the chat,
// so nothing from an email or event can reach a brain.

import { readConnectorCommand } from './connector-commands.js';
import { CONNECTORS } from './connectors.js';

const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function createConnectorAgent({ gate, isConnected, read, now = () => new Date() }) {
  const answer = (text, extra = {}) => ({ type: 'answer', text, by: 'commands', ...extra });

  async function events(wanted, signal) {
    const all = await read('calendar', 'events', { from: wanted.from, to: wanted.to }, signal);
    let items = all.filter((e) => wanted.words.every((w) => e.title.toLowerCase().includes(w)));
    if (wanted.next) items = items.filter((e) => !e.allDay && new Date(e.when) > now()).slice(0, 1);
    const named = wanted.words.length ? ` matching "${wanted.words.join(' ')}"` : '';
    if (!items.length) return answer(`I found nothing${named} in your calendar for ${wanted.label}.`, { remember: '(I checked the calendar.)' });
    let text = `You have ${plural(items.length, 'event')}${named} for ${wanted.label}:`;
    if (wanted.next) text = 'This is the next one:';
    if (wanted.change) text = `Which one should I ${wanted.change}?`;
    return { type: 'linked', view: 'events', items, text, goal: wanted.goal ?? null, by: 'commands', remember: '(I showed events from the calendar.)' };
  }

  async function mail(wanted, signal) {
    const items = await read('mail', 'messages', { query: wanted.query }, signal);
    if (!items.length) return answer(wanted.label === 'unread' ? 'You have no unread emails.' : `I found no emails ${wanted.label === 'latest' ? 'in your inbox' : wanted.label}.`, { remember: '(I checked the email.)' });
    const text = { unread: 'Your unread emails:', latest: 'Your latest emails:' }[wanted.label] ?? `Emails ${wanted.label}:`;
    return { type: 'linked', view: 'mail', items, text, by: 'commands', remember: '(I showed emails.)' };
  }

  return async function handle(text, signal) {
    const wanted = readConnectorCommand(text, now());
    if (!wanted) return null;
    if (wanted.type === 'ask') return answer(wanted.text);
    if (!await isConnected(wanted.connector)) {
      if (wanted.optional) return null; // a reminder still works the old way
      if (wanted.action?.kind === 'calendar_add') {
        const { title, when } = wanted.action.params;
        return { type: 'request', requests: [gate.suggest({ kind: 'reminder', params: { title, when, via: 'google' } })], text: '', by: 'commands' };
      }
      return answer(`${CONNECTORS[wanted.connector].name} is not connected to me yet. You can open it yourself, or connect it once so I can show it here.`, { offerConnect: true, offerOpen: wanted.connector === 'calendar' ? 'calendar' : 'gmail' });
    }
    try {
      if (wanted.type === 'action') {
        return { type: 'request', requests: [gate.suggest(wanted.action)], text: '', by: 'commands', remember: `(I asked for permission to use ${CONNECTORS[wanted.connector].name}.)` };
      }
      return await (wanted.connector === 'calendar' ? events : mail)(wanted, signal);
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      return answer(error.message, { remember: '(That did not work.)', offerConnect: Boolean(error.signIn) });
    }
  };
}
