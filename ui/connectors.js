// Connected apps: setting them up, and showing events and emails.
// Text from emails and events goes in as plain text, so it can never act.
import { showTime } from '../core/actions.js';
import { CONNECTORS } from '../core/connectors.js';
import { el } from './dom.js';

const PERSONAL = 'https://console.cloud.google.com/auth/overview/personal';
const away = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
const clock = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const date = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

// ---------- settings ----------

function setup(google, refresh) {
  const id = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
  const secret = el('input', { type: 'password', autocomplete: 'off' });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const address = el('input', { type: 'text', readOnly: true, value: google.address, onfocus: () => address.select() });
  return [
    el('p', {}, 'XO can work with your Google Calendar and Gmail directly. It is free. Google needs a one-time setup first, which is easiest on a laptop.'),
    el('details', { class: 'steps' }, el('summary', {}, 'Set up Google'),
      el('ol', {},
        el('li', {}, 'Open ', away(PERSONAL, 'Google\'s Personal mode page'), ' and sign in with the Google account XO should use. Only that account can use it.'),
        el('li', {}, 'Keep the new project it suggests. For Application type, choose Web application. Name it XO.'),
        el('li', {}, 'Under Authorized redirect URIs, add this address exactly:', el('label', {}, el('span', { class: 'hidden' }, 'Address for Google'), address)),
        el('li', {}, 'Leave "Use this client for an AI-powered agent" off. XO\'s AI brains never use this connection.'),
        el('li', {}, 'Accept the terms, tap Continue, and keep the box with the Client ID and Client secret open. Google shows the secret only once.'),
        el('li', {}, 'Paste both here. They stay on this device.')),
      el('div', { class: 'stack' }, el('label', {}, el('span', {}, 'Client ID'), id), el('label', {}, el('span', {}, 'Client secret'), secret), problem,
        el('button', { type: 'button', class: 'primary', onclick: async () => {
          try { await google.setClient(id.value, secret.value); refresh(); } catch (error) { problem.textContent = error.message; }
        } }, 'Save')))];
}

export async function connectorSettings({ google, available }, { refresh, notice }) {
  const box = el('div', { class: 'connectors' });
  if (!available) {
    box.append(el('p', { class: 'note' }, 'Google Calendar and Gmail cannot connect inside this Android app, because Google blocks sign-in here. Open XO in Chrome on this phone to use them.'));
    return box;
  }
  if (!await google.hasClient()) { box.append(...setup(google, refresh)); return box; }
  const rows = await Promise.all(Object.entries(CONNECTORS).map(async ([id, c]) => {
    const on = await google.isConnected(id);
    return el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, c.name), el('small', {}, on ? `Connected. ${c.can}` : c.can)),
      on ? el('button', { type: 'button', 'aria-label': `Disconnect ${c.name}`, onclick: async () => { await google.disconnect(id); notice(`${c.name} is disconnected from this device.`); refresh(); } }, 'Disconnect')
        : el('a', { class: 'button', href: await google.signInLink(id), 'aria-label': `Connect ${c.name}` }, 'Connect')));
  }));
  box.append(el('ul', { class: 'list' }, rows),
    el('p', { class: 'note' }, 'Connecting lets XO read when you ask. It adds, changes and sends when you tell it to, and asks once before it deletes something of yours. What it reads is only shown to you and never goes to an AI brain. It is not saved, except that your permission log keeps the name of an event you change or delete.'),
    el('details', {}, el('summary', {}, 'If something does not work'),
      el('p', {}, 'Check that these are turned on in your Google project: ', away(CONNECTORS.calendar.turnOn, 'Calendar'), ' and ', away(CONNECTORS.mail.turnOn, 'Gmail'), '.'),
      el('p', {}, 'To end access on every device, remove XO in ', away('https://myaccount.google.com/connections', 'your Google account'), '.'),
      el('button', { type: 'button', class: 'danger', onclick: async () => { await google.removeClient(); notice('Your Google details were removed from this device.'); refresh(); } }, 'Remove Google details')));
  return box;
}

// ---------- results in the chat ----------

function whenText(e) {
  const start = new Date(e.when);
  const last = new Date(new Date(e.end) - 1);
  const sameDay = last < start || start.toDateString() === last.toDateString();
  if (e.allDay) return sameDay ? `${date(start)}, all day` : `${date(start)} to ${date(last)}`;
  return `${showTime(e.when)} to ${sameDay ? clock(e.end) : showTime(e.end)}`;
}

function eventRow(e, goal, { act, fill }) {
  const area = el('div');
  // With no new time yet, Move opens a small form.
  const open = (raw) => () => area.replaceChildren(raw.kind === 'calendar_change' && !goal ? fill(raw, 'What should change?') : act(raw));
  const { id, version, title, when, minutes, repeats, allDay } = e;
  return el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, title), el('small', {}, [whenText(e), e.place].filter(Boolean).join(' · '))),
    e.plain && !allDay && el('button', { type: 'button', class: 'quiet', 'aria-label': `Move ${title}`, onclick: open({ kind: 'calendar_change', params: { id, version, was: title, title, when: goal ?? when, minutes, repeats } }) }, 'Move'),
    e.plain && el('button', { type: 'button', class: 'quiet', 'aria-label': `Delete ${title}`, onclick: open({ kind: 'calendar_delete', params: { id, version, title, when, allDay, repeats } }) }, 'Delete')), area);
}

const answerTo = (subject) => (/^re:/i.test(subject) ? subject : `Re: ${subject === '(no subject)' ? '' : subject}`.trim());

function mailRow(m, act, openMail) {
  const area = el('div', { class: 'mail' });
  const read = el('button', { type: 'button', class: 'quiet', 'aria-label': `Open ${m.subject}`, onclick: async () => {
    if (area.childElementCount) { area.replaceChildren(); read.textContent = 'Open'; return; }
    read.disabled = true;
    try {
      const full = await openMail(m.id);
      const reply = el('div');
      const words = el('textarea', { rows: 3, 'aria-label': 'Your reply' });
      const problem = el('p', { class: 'problem', role: 'alert' });
      area.replaceChildren(el('p', { class: 'body' }, full.text || 'XO could not show this email as text. Open it in Gmail.'),
        full.files.length > 0 && el('p', { class: 'note' }, `Attached: ${full.files.join(', ')}. Open Gmail to see it.`) || '',
        words, problem, el('button', { type: 'button', onclick: () => {
          problem.textContent = '';
          try { reply.replaceChildren(act({ kind: 'mail_send', params: { to: full.from.address, subject: answerTo(full.subject), body: words.value, thread: full.thread, answers: full.messageId } })); } catch (error) { problem.textContent = error.message; }
        } }, 'Reply'), reply);
      read.textContent = 'Close';
    } catch (error) { area.replaceChildren(el('p', { class: 'problem', role: 'alert' }, error.message)); } finally { read.disabled = false; }
  } }, 'Open');
  const who = m.from.name ? `${m.from.name} (${m.from.address})` : m.from.address;
  return el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, `${m.unread ? '● ' : ''}${m.subject}`), el('small', {}, `${who} · ${showTime(m.at)}`), el('small', {}, m.preview)), read), area);
}

export function connectorResult(result, { act, fill, openMail }) {
  return el('ul', { class: 'list linked' }, result.items.map((item) => (result.view === 'events' ? eventRow(item, result.goal, { act, fill }) : mailRow(item, act, openMail))));
}
