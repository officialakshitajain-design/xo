// The permission card. It shows exactly what will happen, and approves only that.
import { showTime } from '../core/actions.js';
import { el } from './dom.js';

const pad = (n) => String(n).padStart(2, '0');
const localTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const shown = (field, value) => (field.type === 'datetime-local' ? localTime(value) : value ?? '');

export function permissionCard(request, gate, { onDone, onError, onDecided = () => {} }) {
  let current = request;
  let valid = true;
  const title = el('h3', {}, current.title);
  const note = el('p', { class: 'note' });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const allow = el('button', { class: 'primary', type: 'button' }, 'Allow');
  const refuse = el('button', { type: 'button' }, "Don't allow");

  const allowAlways = el('button', { class: 'quiet', type: 'button' });

  const refresh = () => {
    allowAlways.hidden = !current.always;
    allowAlways.textContent = current.always ? `Always allow ${current.always.label}` : '';
    title.textContent = current.title;
    note.textContent = current.note;
    note.hidden = !current.note;
  };
  const edit = (field, input) => {
    try {
      const value = field.type === 'datetime-local' && input.value ? new Date(input.value).toISOString() : input.value;
      current = gate.change(current.id, { [field.key]: value });
      problem.textContent = '';
      valid = true;
      refresh();
    } catch (error) {
      problem.textContent = error.message;
      valid = false;
    }
    allow.disabled = !valid;
    allowAlways.disabled = !valid;
  };

  const inputs = current.fields.map((field) => {
    const value = shown(field, current.action.params[field.key]);
    let input;
    if (field.options) {
      const choices = Object.hasOwn(field.options, value) || !field.other ? {} : { [value]: field.other(value) };
      input = el('select', {}, Object.entries({ ...choices, ...field.options }).map(([v, label]) => el('option', { value: v, selected: v === value }, label)));
    } else if (field.long) {
      input = el('textarea', { rows: Math.min(8, Math.max(2, Math.ceil(value.length / 38))), value });
    } else {
      input = el('input', { type: field.type || 'text', inputMode: field.inputMode, value });
    }
    input.addEventListener('input', () => edit(field, input));
    return el('label', {}, el('span', {}, field.label), input);
  });

  const card = el('section', { class: 'permission', 'aria-label': 'Permission needed' },
    el('p', { class: 'asks' }, 'XO needs your permission'), title, inputs, note, problem, el('div', { class: 'buttons' }, allow, refuse), allowAlways);

  const finish = (word) => {
    card.classList.add('finished');
    card.querySelector('.asks').textContent = word;
    card.querySelectorAll('input, textarea, select').forEach((i) => { i.disabled = true; });
    card.querySelector('.buttons').remove();
    allowAlways.remove();
  };
  const approve = (fromNowOn) => {
    const { action, always } = current;
    let running;
    try { running = gate.allow(current.id, current.print, { fromNowOn }); } catch (error) { problem.textContent = error.message; return; }
    onDecided('allowed', action);
    finish(fromNowOn ? `You always allow ${always.label}. Undo it in Settings.` : 'You allowed this');
    running.then(() => onDone?.(action), (error) => { card.querySelector('.asks').textContent = 'Allowed, but it did not work'; onError?.(error); });
  };
  allow.addEventListener('click', () => approve(false));
  allowAlways.addEventListener('click', () => approve(true));
  refuse.addEventListener('click', () => { gate.refuse(current.id); onDecided('refused', current.action); finish('You did not allow this'); });
  refresh();
  return card;
}

// Copies exactly the text next to the button. The tap on Copy is the yes, so there is no second question.
export function copyButton(getText, gate, { onError }) {
  const button = el('button', { type: 'button', class: 'primary' }, 'Copy');
  button.addEventListener('click', () => {
    try {
      const request = gate.suggest({ kind: 'copy', params: { text: getText() } });
      gate.allow(request.id, request.print).then(() => { button.textContent = 'Copied'; setTimeout(() => { button.textContent = 'Copy'; }, 2000); }, onError);
    } catch (error) { onError(error); }
  });
  return button;
}

// A request from earlier in the chat, after XO was closed and opened again.
export function pastCard({ title, state }, detail, showAgain) {
  const card = el('section', { class: 'permission finished past', 'aria-label': 'Earlier request' },
    el('p', { class: 'asks' }, { allowed: 'You allowed this', refused: 'You did not allow this' }[state] ?? 'Still waiting for you'), el('h3', {}, title), detail && el('p', { class: 'note' }, detail),
    el('button', { type: 'button', onclick: () => showAgain(card) }, state === 'waiting' ? 'Open this request' : 'Do it again'));
  return card;
}

// Shown when a request ran because the person always allows it.
export function alwaysCard(request, askInstead) {
  const card = el('section', { class: 'permission finished', 'aria-label': 'Done' },
    el('p', { class: 'asks' }, `Done, because you always allow ${request.always.label}`), el('h3', {}, request.title),
    request.fields.filter((f) => !f.options && request.action.params[f.key]).map((f) => el('p', { class: 'note' }, `${f.label}: ${f.type === 'datetime-local' ? showTime(request.action.params[f.key]) : request.action.params[f.key]}`)),
    el('button', { type: 'button', class: 'quiet', onclick: () => card.replaceWith(askInstead()) }, 'Nothing happened? Try again'));
  return card;
}
