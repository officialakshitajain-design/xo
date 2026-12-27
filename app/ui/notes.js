// Shows what XO noticed: one quiet line above the message box, and the list in Memory.
// It holds sentences, not actions. Only a tap sends one, and then it counts as typed.
import { mayShow, moments, nextNote, openingNote, report } from '../core/observe.js';
import { el } from './dom.js';

export function createNotes({ store, getTrail, enabled, because, command, onError }) {
  const strip = el('div', { class: 'noticed', role: 'status', hidden: true });
  const hide = () => { strip.hidden = true; strip.replaceChildren(); };
  const send = (say) => () => command(say).catch(onError);

  async function mark(id, what) {
    await store.set('noticed', { ...await store.get('noticed', {}), [id]: { ...(await store.get('noticed', {}))[id], [what]: Date.now() } });
  }

  async function put(note) {
    const why = el('button', { type: 'button', class: 'quiet', onclick: () => { why.replaceWith(el('small', {}, note.because)); } }, 'Why?');
    strip.replaceChildren(el('span', {}, note.text), why,
      note.ask ? el('button', { type: 'button', onclick: send(note.ask.say) }, note.ask.label) : '',
      el('button', { type: 'button', class: 'quiet', 'aria-label': 'Hide this', onclick: () => { hide(); mark(note.id, 'closed').catch(onError); } }, '✕'));
    strip.hidden = false;
    because(note.because);
    if (note.kind !== 'next') await mark(note.id, 'shown'); // what comes next has its own moment, so it does not use up the quiet time
  }

  const show = async (find) => {
    try {
      if (!strip.hidden || !(await enabled())) return;
      const note = find(await getTrail(), await store.get('noticed', {}));
      if (note && strip.hidden) await put(note);
    } catch (error) { onError(error); }
  };
  const next = () => show((trail, seen) => { const note = nextNote(moments(trail)); return note && mayShow(note, seen) ? note : null; });
  const open = () => show(openingNote);

  // Back from another app: what usually comes next, or something new since then.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) next().then(open); });

  return {
    strip, hide, next, open,
    tries: (list) => el('div', { class: 'offer more' }, list.map((t) => el('button', { type: 'button', onclick: send(t.say) }, t.label))),

    // The part of the Memory screen where all of it can be read and turned off.
    async section(refresh) {
      const on = await enabled();
      const list = on ? report(await getTrail()) : [];
      return [el('h2', {}, 'What XO has noticed'),
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: on, onchange: (e) => { store.set('noticing', e.target.checked).then(() => { hide(); refresh(); }).catch(onError); } }), el('span', {}, 'Notice my habits. This stays on this device.')),
        list.length ? el('ul', { class: 'list' }, list.map((n) => el('li', {}, el('strong', {}, n.text), el('small', { class: 'steps' }, n.because))))
          : on && el('p', { class: 'empty' }, 'Nothing yet. XO needs a few days of use, and it says only what it can back up.')];
    },
  };
}
