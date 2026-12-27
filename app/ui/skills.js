// The cards for teaching, changing and deleting a skill.
import { checkSkill } from '../core/skills.js';
import { el } from './dom.js';

const closeCard = (card, word) => {
  card.classList.add('finished');
  card.querySelector('.asks').textContent = word;
  card.querySelectorAll('input, textarea').forEach((i) => { i.disabled = true; });
  card.querySelector('.buttons').remove();
};

// `needsBrain` says which steps XO cannot do without a brain.
export function skillCard(draft, { getSkills, needsBrain, save, onClose = () => {} }) {
  const name = el('input', { type: 'text', value: draft.name });
  const steps = el('textarea', { rows: Math.max(4, draft.steps.length + 1), value: draft.steps.join('\n') });
  const note = el('p', { class: 'note' });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const lines = () => steps.value.split('\n').map((s) => s.trim()).filter(Boolean);
  const check = async () => {
    const now = steps.value;
    const list = lines();
    const needs = await Promise.all(list.map(needsBrain));
    if (steps.value !== now) return; // changed while checking
    const hard = list.filter((_, i) => needs[i]);
    note.textContent = hard.length ? `I do not know these steps yet: ${hard.map((s) => `"${s}"`).join(', ')}. Say them another way, such as "open YouTube".` : '';
  };
  steps.addEventListener('input', check);
  check();
  const card = el('section', { class: 'permission', 'aria-label': 'Skill' },
    el('p', { class: 'asks' }, draft.id ? 'Change this skill?' : 'Save this skill?'),
    el('label', {}, el('span', {}, 'When I say'), name),
    el('label', {}, el('span', {}, 'Do these steps, one on each line'), steps),
    note, problem,
    el('div', { class: 'buttons' },
      el('button', { type: 'button', class: 'primary', onclick: async () => {
        try {
          const skill = checkSkill({ id: draft.id, name: name.value, steps: lines() }, await getSkills());
          await save(skill, draft.id);
          closeCard(card, `Saved. Say "${skill.text}" to start it.`);
          onClose();
        } catch (error) { problem.textContent = error.message; }
      } }, 'Save skill'),
      el('button', { type: 'button', onclick: () => { closeCard(card, 'Not saved'); onClose(); } }, 'Cancel')));
  return card;
}

export function deleteSkillCard(skill, { remove, onClose = () => {} }) {
  const card = el('section', { class: 'permission', 'aria-label': 'Delete skill' },
    el('p', { class: 'asks' }, 'This would be gone for good'), el('h3', {}, `Delete the skill "${skill.text}"?`),
    el('div', { class: 'buttons' },
      el('button', { type: 'button', class: 'danger', onclick: async () => {
        await remove(skill.id);
        closeCard(card, 'Deleted');
        onClose();
      } }, 'Delete'),
      el('button', { type: 'button', onclick: () => { closeCard(card, 'Kept'); onClose(); } }, 'Keep it')));
  return card;
}
