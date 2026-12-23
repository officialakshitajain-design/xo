// The permission card. It shows exactly what will happen, and approves only that.
import { el } from './dom.js';

const pad = (n) => String(n).padStart(2, '0');
const localTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const shown = (field, value) => (field.type === 'datetime-local' ? localTime(value) : value ?? '');

export function permissionCard(request, gate, { onDone, onError }) {
  let current = request;
  let valid = true;
  const title = el('h3', {}, current.title);
  const note = el('p', { class: 'note' });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const allow = el('button', { class: 'primary', type: 'button' }, 'Allow');
  const refuse = el('button', { type: 'button' }, "Don't allow");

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

  const inputs = current.fields.map((field) => {
    const value = shown(field, current.action.params[field.key]);
    let input;
    if (field.options) {
      input = el('select', {}, Object.entries(field.options).map(([v, label]) => el('option', { value: v, selected: v === value }, label)));
    } else if (field.long) {
      input = el('textarea', { rows: Math.min(8, Math.max(2, Math.ceil(value.length / 38))), value });
    } else {
      input = el('input', { type: field.type || 'text', value });
    }
    input.addEventListener('input', () => edit(field, input));
    return el('label', {}, el('span', {}, field.label), input);
  });

  const card = el('section', { class: 'permission', 'aria-label': 'Permission needed' },
    el('p', { class: 'asks' }, 'XO needs your permission'), title, inputs, note, problem, el('div', { class: 'buttons' }, allow, refuse));

  const finish = (word) => {
    card.classList.add('finished');
    card.querySelector('.asks').textContent = word;
    card.querySelectorAll('input, textarea, select').forEach((i) => { i.disabled = true; });
    card.querySelector('.buttons').remove();
  };
  allow.addEventListener('click', () => {
    const { action } = current;
    let running;
    try { running = gate.allow(current.id, current.print); } catch (error) { problem.textContent = error.message; return; }
    finish('You allowed this');
    running.then(() => onDone?.(action), (error) => { card.querySelector('.asks').textContent = 'Allowed, but it did not work'; onError?.(error); });
  });
  refuse.addEventListener('click', () => { gate.refuse(current.id); finish('You did not allow this'); });
  refresh();
  return card;
}
