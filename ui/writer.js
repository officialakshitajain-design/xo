// Shows something XO wrote, and lets the person change, copy or send it.
import { KINDS, LENGTHS, needsTopic, TOPICS, versions, writeIt } from '../core/writer.js';
import { el } from './dom.js';

// copy(text) gives a Copy button. act(raw) does something at once and gives the card that says so. onChange keeps the choices with the chat.
export function writingCard(start, { copy, act, readAloud, onChange = () => {} }) {
  let w = { ...start };
  const box = el('section', { class: 'writing', 'aria-label': KINDS[w.kind] });
  const button = (label, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, label);
  const change = (next) => { w = { ...w, ...next, edited: undefined }; onChange(w); draw(); };

  function askTopic() {
    const topic = el('input', { type: 'text', maxLength: 160, placeholder: 'My pottery class', 'aria-label': 'What is it about?' });
    const chips = w.kind === 'script' ? ['Introduce me', ...TOPICS] : TOPICS;
    box.replaceChildren(
      el('div', { class: 'examples chips' }, chips.map((t) => button(t, () => change({ topic: t })))),
      el('form', { class: 'inline', onsubmit: (e) => { e.preventDefault(); if (topic.value.trim()) change({ topic: topic.value.trim() }); } }, topic, el('button', { class: 'primary' }, 'Write it')));
  }

  function draw() {
    if (needsTopic(w)) { askTopic(); return; }
    const text = el('textarea', { class: 'draft', value: w.edited ?? writeIt(w), 'aria-label': `${KINDS[w.kind]}. You can change it.` });
    const fit = () => { text.style.height = 'auto'; text.style.height = `${text.scrollHeight + 4}px`; };
    text.addEventListener('input', () => { w = { ...w, edited: text.value }; onChange(w); fit(); });
    const sending = el('div');
    const points = w.kind === 'script' && el('textarea', { rows: 4, value: w.points ?? '', placeholder: 'One point on each line' });
    box.replaceChildren(...[text,
      el('div', { class: 'buttons' }, copy(() => text.value),
        w.kind === 'script' && readAloud && button('Make the voiceover', () => readAloud(text.value)),
        versions(w) > 1 && button('Another version', () => change({ version: (w.version ?? 0) + 1 })),
        !['hashtags', 'bio'].includes(w.kind) && button(w.hi ? 'In English' : 'In Hinglish', () => change({ hi: !w.hi })),
        w.kind === 'note' && button('Send on WhatsApp', () => { try { sending.replaceChildren(act({ kind: 'whatsapp', params: { to: '', message: text.value } })); sending.scrollIntoView({ block: 'nearest' }); } catch (error) { sending.replaceChildren(el('p', { class: 'problem', role: 'alert' }, error.message)); } }),
        w.kind === 'script' && el('select', { 'aria-label': 'Length', onchange: (e) => change({ seconds: Number(e.target.value) }) }, LENGTHS.map((s) => el('option', { value: s, selected: s === w.seconds }, `${s} seconds`)))),
      /\[[^\]]+\]/.test(text.value) && el('p', { class: 'note' }, 'Fill in the parts in [brackets].'),
      points && el('details', { open: Boolean(w.points) }, el('summary', {}, 'Use my own points'), points, button('Write it with these', () => change({ points: points.value, version: 0 }))),
      sending].filter(Boolean));
    if (box.isConnected) fit(); else requestAnimationFrame(fit);
  }
  draw();
  return box;
}
