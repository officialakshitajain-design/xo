// The Build screen: describe a page or small app, see it working, change it, save it.
import { createPreview } from '../adapters/preview.js';
import { pageToSave } from '../adapters/prototype-code.js';
import { buildRequest, CHANGE_HELP, changeRequest, changeSpec, cleanSpec, codeFrom, COLOURS, EXTRAS, fileName, fillIn, GAME_HELP, isExample, kindFor, KINDS, madeNote, pageFor, repairRequest, titleOf } from '../core/prototype.js';
import { el } from './dom.js';

const UNDO = 5;
const LOOKS = { auto: 'Same as the device', light: 'Light', dark: 'Dark' };
const SIZES = { small: 'Small', normal: 'Normal', large: 'Large' };
const count = (n) => n.toLocaleString('en-IN');
const local = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function createPrototypes({ store, newRow, getBrain, share, platform, onError }) {
  const rows = async () => (await store.all('memory')).filter((m) => m.type === 'prototype').reverse();
  const button = (label, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, label);
  const coder = async () => { const brain = await getBrain(); return brain?.canSuggest ? brain : null; };

  return { screen };

  async function screen({ words = '' } = {}) {
    const page = el('div', { class: 'page build' });
    let closeView = () => {};
    let stopWriting = null;
    let gone = false;
    page.leave = () => { gone = true; stopWriting?.(); closeView(); };

    // Asks the brain for a whole file. Gives the code, or null when the person pressed Stop.
    async function write(brain, messages, status) {
      const stop = new AbortController();
      stopWriting = () => stop.abort();
      const words = el('span', {}, 'Writing the code…');
      status.replaceChildren(words, ' ', button('Stop', () => stop.abort(), { class: 'quiet' }));
      try {
        const reply = await brain.reply({ messages, tools: [], signal: stop.signal, onText: (t) => { words.textContent = `Writing the code… ${count(t.length)} letters so far`; } });
        return codeFrom(reply.text);
      } catch (error) {
        if (error.name === 'AbortError') return null;
        throw error;
      } finally {
        stopWriting = null;
        status.replaceChildren();
      }
    }
    const say = (status, text, ...more) => status.replaceChildren(el('span', {}, text), ...more.filter(Boolean));
    const NONE = 'None of my ready-made ones fits that, and I can\'t write new code by myself. Pick the closest one below and change it. You can also paste code from an AI app you have, under "Use code from somewhere else".';
    const OTHER_AI = 'You can also ask an AI app you have for "one complete HTML file", and paste it under "Use code from somewhere else".';

    // ---------- the list ----------

    async function home(wish = '') {
      closeView();
      closeView = () => {};
      const mine = await rows();
      const brain = await coder().catch(() => null);
      if (gone) return;
      const text = el('textarea', { rows: 3, value: wish, placeholder: 'A menu page for my cafe: samosa - 20, chai - 15' });
      const status = el('div', { class: 'note', role: 'status' });
      const go = el('button', { class: 'primary' }, 'Build it');

      const keep = async (row) => { await store.put('memory', row); if (!gone) await open(row, { start: true }); };
      const ready = (kind, said = '') => { const spec = fillIn(said, { key: crypto.randomUUID(), kind, seed: crypto.getRandomValues(new Uint32Array(1))[0] }); return keep(newRow({ type: 'prototype', text: spec.title, spec, html: null, before: [], data: '{}', asked: said })); };
      const build = async () => {
        const said = text.value.trim();
        if (!said) { say(status, 'Write what you want first.'); return; }
        const kind = kindFor(said);
        const writer = await coder();
        if (!writer) {
          if (kind) { await ready(kind, said); return; }
          say(status, NONE);
          return;
        }
        go.disabled = true;
        try {
          const html = await write(writer, buildRequest(said), status);
          if (html && !gone) await keep(newRow({ type: 'prototype', text: titleOf(html, said), spec: null, html, before: [], data: '{}', fresh: true }));
        } catch (error) {
          if (gone) return;
          if (error.status && kind) await ready(kind, said); // the extra brain is not answering, so XO does it by itself
          else say(status, error.status ? NONE : error.message, kind && el('div', { class: 'offer' }, button(`Use the ready-made ${KINDS[kind].name.toLowerCase()}`, () => ready(kind, said).catch(onError))));
        } finally { go.disabled = false; }
      };

      const code = el('textarea', { rows: 6, class: 'code', placeholder: '<!doctype html> …', spellcheck: false });
      const pasted = el('p', { class: 'problem', role: 'alert' });
      const remove = (row) => { const b = button('Delete', async () => {
        if (b.dataset.sure) { await store.remove('memory', row.id); home(text.value); return; }
        b.dataset.sure = 'yes';
        b.textContent = 'Delete for good?';
      }, { class: 'quiet', 'aria-label': `Delete ${row.text}` }); return b; };

      page.replaceChildren(el('h1', {}, 'Build'),
        el('p', {}, 'Describe a small page or app. XO builds it here, shows it working, and changes it when you ask.'),
        el('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); build().catch((error) => say(status, error.message)); } }, el('label', {}, el('span', {}, 'What should XO build?'), text), go, status),
        el('p', { class: 'note' }, brain ? `${brain.id === 'gemini' ? 'Google\'s Gemini writes the code. It sees what you write here and the code, and on the free tier Google may use both to improve its products, so leave out private details. It never sees what you type into a prototype.' : 'Ollama on this laptop writes the code.'}`
          : 'These ready-made ones work without internet.'),
        ...(mine.length ? [el('h2', {}, 'Yours'), el('ul', { class: 'list' }, mine.map((row) => el('li', {}, el('div', { class: 'row' },
          button(row.text, () => open(row).catch(onError), { class: 'grow link' }), remove(row)))))] : []),
        el('h2', {}, 'Ready-made'),
        el('div', { class: 'kinds' }, Object.entries(KINDS).map(([id, kind]) => button([el('strong', {}, kind.name), el('small', {}, kind.about)], () => ready(id).catch(onError)))),
        el('details', {}, el('summary', {}, 'Use code from somewhere else'), el('p', { class: 'note' }, 'Paste one complete HTML file. It runs closed off from XO and from the internet.'),
          el('label', {}, el('span', {}, 'Code'), code), pasted,
          button('Open it', () => { if (!code.value.trim()) { pasted.textContent = 'Paste the code first.'; return; } keep(newRow({ type: 'prototype', text: titleOf(code.value, 'Pasted code'), spec: null, html: code.value, before: [], data: '{}' })).catch(onError); })));
      // Only once the page is on the screen, because a frame loads nothing before that.
      if (wish) setTimeout(() => { if (!gone) build().catch((error) => say(status, error.message)); }, 0);
    }

    // ---------- one prototype ----------

    async function open(row, { start = false } = {}) {
      closeView();
      const save = () => store.put('memory', row).catch(onError);
      let errors = [];
      let mended = !row.fresh; // XO sends an error back to the brain by itself only once, and only for new code
      delete row.fresh;

      const place = el('div', { class: 'stage' });
      const status = el('div', { class: 'note', role: 'status' });
      const problems = el('div', { class: 'problem', role: 'alert' });
      const preview = createPreview(place, {
        onError: (text) => { if (errors.length < 3 && !errors.includes(text)) { errors.push(text); showProblems(); } },
        onStopped: (why) => { idle(why); },
        onData: (text) => { row.data = text; save(); },
      });
      closeView = () => preview.end();
      const html = () => (row.spec ? pageFor(row.spec) : row.html);

      function idle(why = '') {
        problems.replaceChildren();
        place.replaceChildren(el('div', { class: 'idle' }, why && el('p', {}, why), button('Run', () => run(), { class: 'primary' })));
        stopIt.disabled = true;
      }
      function showProblems() {
        if (!errors.length) { problems.replaceChildren(); return; }
        problems.replaceChildren(el('p', {}, `Something in the code went wrong: ${errors.join(' ')}`), ...(row.spec ? [] : [button('Ask the brain to fix it', () => mend().catch((error) => say(status, error.message)))]));
      }
      async function run() {
        errors = [];
        problems.replaceChildren();
        status.replaceChildren();
        stopIt.disabled = false;
          try {
          const { left, closed } = await preview.run(html(), { data: row.data, title: row.text });
          if (left.length) say(status, `Left out, because prototypes have no internet: ${left.join(', ')}.`);
          if (closed) return;
          await new Promise((next) => { setTimeout(next, 900); });
        } catch (error) {
            idle();
          errors = [error.message];
          showProblems();
        }
        if (errors.length && !mended && !gone) { mended = true; await mend().catch((error) => say(status, error.message)); }
      }

      const set = async (next) => {
        row.before = [...row.before, { spec: row.spec, html: row.html, text: row.text }].slice(-UNDO);
        Object.assign(row, next, { changed: new Date().toISOString() });
        await save();
        parts();
        await run();
      };
      async function mend() {
        const writer = await coder();
        if (!writer) { say(status, `I can't fix code by myself. Press Undo to go back, or change the code below. ${OTHER_AI}`); return; }
        const found = errors;
        const fixed = await write(writer, repairRequest(html(), found), status);
        if (fixed && !gone) { await set({ html: fixed, spec: null }); if (!errors.length) say(status, 'Fixed. Please check that it does what you want.'); }
      }

      const ask = el('input', { type: 'text', placeholder: row.spec?.kind === 'invented' ? 'Make it harder, another one…' : row.spec ? 'Make it blue, add an item, call it…' : 'Make the buttons bigger…', 'aria-label': 'What to change' });
      const send = el('button', { class: 'primary' }, 'Change');
      const change = async () => {
        const said = ask.value.trim();
        if (!said) return;
        const spec = row.spec && changeSpec(row.spec, said);
        if (spec) { ask.value = ''; await set({ spec, text: spec.title }); say(status, 'Done.'); return; }
        const writer = await coder();
        if (!writer) { say(status, row.spec ? `I can't make that change by myself. ${row.spec.kind === 'invented' ? GAME_HELP : CHANGE_HELP}` : `I can't change this code by words. You can edit it below. ${OTHER_AI}`); return; }
        send.disabled = true;
        try {
          const code = await write(writer, changeRequest(html(), said), status);
          if (!code || gone) return;
          ask.value = '';
          mended = false;
          await set({ html: code, spec: null, text: titleOf(code, row.text) });
          if (!errors.length) say(status, 'Done. If it is not right, press Undo.');
        } finally { send.disabled = false; }
      };

      // ---------- the parts under the preview ----------

      const stopIt = button('Stop', () => { preview.close(); idle('Stopped.'); });
      const undo = button('Undo', async () => { const last = row.before.pop(); if (!last) return; Object.assign(row, last, { changed: new Date().toISOString() }); await save(); parts(); await run(); });
      const phone = button('Phone size', () => { const on = place.classList.toggle('narrow'); phone.setAttribute('aria-pressed', String(on)); }, { 'aria-pressed': 'false', class: 'wide-only' });
      const frame = el('div', { class: 'frame' });
      const full = button('Full screen', () => { const on = frame.classList.toggle('full'); full.textContent = on ? 'Close full screen' : 'Full screen'; });
      const title = el('h1', {});
      const form = el('div');
      const code = el('div');
      const sharing = el('div');

      function parts() {
        title.textContent = row.text;
        undo.disabled = !row.before.length;
        sharing.replaceChildren();
        form.replaceChildren(row.spec ? specForm(row.spec, (spec) => set({ spec, text: spec.title })) : '');
        const area = el('textarea', { rows: 14, class: 'code', value: html(), spellcheck: false, 'aria-label': 'The code' });
        code.replaceChildren(el('details', {}, el('summary', {}, 'The code'), area,
          button('Run this code', () => { if (area.value !== html()) set({ html: area.value, spec: null, text: titleOf(area.value, row.text) }).catch(onError); else run(); })));
      }
      const shareIt = async () => {
        try {
          const file = new File([await pageToSave(html())], fileName(row.text), { type: 'text/html' });
          sharing.replaceChildren(share(file), el('p', { class: 'note' }, platform === 'ios'
            ? 'On the iPad, the Files app shows this file but does not run it. Use it here in XO, or open the file on your laptop or phone.'
            : 'The file opens in any browser, even without internet. What was typed in here stays in XO.'));
        } catch (error) { sharing.replaceChildren(el('p', { class: 'problem' }, error.message)); }
        sharing.scrollIntoView({ block: 'nearest' });
      };

      frame.append(el('div', { class: 'bar' }, button('Restart', () => run()), stopIt, undo, phone, full), place);
      page.replaceChildren(button('‹ All prototypes', () => home().catch(onError), { class: 'quiet back' }), title,
        el('div', { class: 'bench' }, frame, el('div', { class: 'side' },
          el('form', { class: 'inline', onsubmit: (e) => { e.preventDefault(); change().catch((error) => say(status, error.message)); } }, ask, send), status, problems,
          form, code, el('div', { class: 'stack' }, button('Save or share', shareIt, { class: 'primary' })), sharing)));
      parts();
      document.getElementById('main').scrollTop = 0;
      if (start) {
        await run();
        const note = row.spec && madeNote(row.spec, row.asked);
        if (note && !errors.length) say(status, note);
        else if (row.spec && isExample(row.spec) && !errors.length) say(status, `The words in it are examples.${row.spec.kind === 'quiz' ? ' I cannot write questions by myself, so type yours below.' : ' Put yours in below, or tell me what to change.'}`);
      } else idle();
    }

    await home(words);
    return page;
  }
}

// The facts of a ready-made prototype as a form.
function specForm(spec, onChange) {
  const kind = KINDS[spec.kind];
  const field = (label, input) => el('label', {}, el('span', {}, label), input);
  const pick = (options, value) => el('select', {}, Object.entries(options).map(([id, label]) => el('option', { value: id, selected: id === value }, label)));
  const inputs = { title: el('input', { type: 'text', value: spec.title }), note: el('input', { type: 'text', value: spec.note }) };
  if (kind.items) inputs.items = el('textarea', { rows: Math.min(12, spec.items.length + 2), value: spec.items.join('\n') });
  for (const id of kind.extras) { const { label, ...props } = EXTRAS[id]; inputs[id] = el('input', { type: 'text', ...props, value: id === 'date' ? local(spec.date) : spec[id] }); }
  if (!kind.ownLook) {
    inputs.colour = pick(Object.fromEntries(Object.keys(COLOURS).map((c) => [c, c[0].toUpperCase() + c.slice(1)])), spec.colour);
    inputs.look = pick(LOOKS, spec.look);
    inputs.size = pick(SIZES, spec.size);
  } else delete inputs.note;
  const labels = { title: 'Title', note: 'Line under the title', items: kind.items, colour: 'Colour', look: 'Light or dark', size: 'Text size', ...Object.fromEntries(kind.extras.map((id) => [id, EXTRAS[id].label])) };
  return el('form', { class: 'stack words', onsubmit: (e) => { e.preventDefault(); onChange(cleanSpec({ ...spec, ...Object.fromEntries(Object.entries(inputs).map(([id, input]) => [id, input.value])) })); } },
    Object.entries(inputs).map(([id, input]) => field(labels[id], input)), el('button', {}, 'Show my changes'));
}
