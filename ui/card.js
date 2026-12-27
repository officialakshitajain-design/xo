// The cards for actions. A command runs at once and leaves a small card that says so. The question card is
// only for the times XO must ask. It shows exactly what will happen, and approves only that.
import { ACTIONS, showTime } from '../core/actions.js';
import { el } from './dom.js';

const pad = (n) => String(n).padStart(2, '0');
const localTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const shown = (field, value) => (field.type === 'datetime-local' ? localTime(value) : value ?? '');

export function permissionCard(request, gate, { asks = 'One thing to check', pick = null, onDone, onError, onDecided = () => {} }) {
  let current = request;
  let valid = true;
  const title = el('h3', {}, current.title);
  const note = el('p', { class: 'note' });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const { yes = 'Yes, do it' } = ACTIONS[request.action.kind];
  const allow = el('button', { class: yes === 'Delete' ? 'danger' : 'primary', type: 'button' }, yes);
  const refuse = el('button', { type: 'button' }, 'No');

  const refresh = () => {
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
  };

  const inputs = current.fields.flatMap((field) => {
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
    const label = el('label', {}, el('span', {}, field.label), input);
    if (!pick || field.key !== 'phone') return label;
    // Choosing the person is the answer, so a call starts without another tap.
    const choose = async () => {
      const number = await pick();
      if (!number) return;
      input.value = number;
      edit(field, input);
      if (valid && request.asks) decide();
    };
    return [label, el('button', { type: 'button', onclick: () => choose().catch((error) => { problem.textContent = error.message; }) }, 'Choose from my contacts')];
  });

  const card = el('section', { class: 'permission', 'aria-label': 'Question' },
    el('p', { class: 'asks' }, asks), title, inputs, note, problem, el('div', { class: 'buttons' }, allow, refuse));

  const finish = (word) => {
    card.querySelectorAll('.permission > button').forEach((b) => b.remove());
    card.classList.add('finished');
    card.querySelector('.asks').textContent = word;
    card.querySelectorAll('input, textarea, select').forEach((i) => { i.disabled = true; });
    card.querySelector('.buttons').remove();
  };
  function decide() {
    const { action } = current;
    let running;
    try { running = gate.allow(current.id, current.print); } catch (error) { problem.textContent = error.message; return; }
    onDecided('allowed', action);
    finish('Doing it…');
    running.then(() => { card.querySelector('.asks').textContent = ACTIONS[action.kind].done ?? 'Done'; onDone?.(action); }, (error) => { card.querySelector('.asks').textContent = 'That did not work'; onError?.(error); });
  }
  allow.addEventListener('click', decide);
  refuse.addEventListener('click', () => { gate.refuse(current.id); onDecided('refused', current.action); finish('Not done'); });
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
    el('p', { class: 'asks' }, { allowed: 'Done', refused: 'Not done' }[state] ?? 'Not done yet'), el('h3', {}, title), detail && el('p', { class: 'note' }, detail),
    el('button', { type: 'button', onclick: () => showAgain(card) }, state === 'allowed' ? 'Do it again' : 'Do it now'));
  return card;
}

// Runs what the person commanded and says how it went. `redo` gives a fresh card for the same thing.
export function doneCard(request, gate, { redo, onDone = () => {}, onError, onDecided = () => {} }) {
  const { kind, params } = request.action;
  const { undo = 0, done = 'Done' } = ACTIONS[kind];
  const head = el('p', { class: 'asks', role: 'status' }, 'Doing it…');
  const button = el('button', { type: 'button', class: 'quiet' });
  const card = el('section', { class: 'permission finished done', 'aria-label': 'Done' }, head, el('h3', {}, request.title),
    request.fields.filter((f) => !f.options && params[f.key]).map((f) => el('p', { class: 'note' }, `${f.label.replace(/ \(.*\)$/, '')}: ${f.type === 'datetime-local' ? showTime(params[f.key]) : params[f.key]}`)),
    request.note && el('p', { class: 'note' }, request.note));
  const offer = (label) => { button.textContent = label; button.onclick = () => card.replaceWith(redo()); card.append(button); };
  const run = () => {
    button.classList.remove('wait');
    button.remove();
    onDecided('allowed', request.action);
    gate.runCommand(request.id).then(() => { head.textContent = done; onDone(request.action); if (!ACTIONS[kind].connector) offer('Do it again'); }, (error) => {
      head.textContent = error.message;
      offer('Try again');
      if (!error.shown) onError?.(error);
    });
  };
  if (!undo) { run(); return card; }
  // This one cannot be taken back, so it waits a few seconds.
  head.textContent = `Sending in ${undo} seconds…`;
  const timer = setTimeout(run, undo * 1000);
  button.textContent = 'Undo';
  button.classList.add('wait'); // XO does not reload during this
  button.onclick = () => { clearTimeout(timer); button.classList.remove('wait'); button.remove(); gate.refuse(request.id); onDecided('refused', request.action); head.textContent = 'Stopped. Nothing was sent.'; offer('Send it after all'); };
  card.append(button);
  return card;
}
