// The Design and Check parts of the Edit screen: make a graphic from words and a photo, or have one reviewed.
import { loadFonts, markLines, measure, paint, readGraphic, readPicture, saveGraphic, treatPicture } from '../adapters/graphic.js';
import { FORMATS, inksFor, makeDesigns, palettesFor, wantsInks } from '../core/design.js';
import { CANNOT, REVIEW_WIDTH, reviewGraphic } from '../core/design-review.js';
import { cleanContent, otherScript, readBrief, RULES, tooLong } from '../core/design-words.js';
import { PROBLEMS, rescue, studyPhoto } from '../core/picture.js';
import { el } from './dom.js';
import { createVideoCheck, isVideo } from './video-check.js';

const problem = (text) => el('p', { class: 'problem', role: 'alert' }, text);
const breathe = () => new Promise((next) => { setTimeout(next, 30); }); // lets the screen show the message first

export function createDesign({ share, brand, opinion, openEditor }) {
  const checkVideo = createVideoCheck({ opinion, openEditor });
  // ---------- make ----------

  function designPart(words) {
    const text = (rows, placeholder) => el('textarea', { rows, placeholder });
    const headline = text(2, 'Winter sale');
    const support = el('input', { type: 'text', placeholder: 'One short line that explains it' });
    const details = text(3, 'Date\nPlace\nPrice');
    const action = el('input', { type: 'text', placeholder: 'Book a seat' });
    const name = el('input', { type: 'text', placeholder: '@yourname' });
    const points = text(4, 'One point on each line');
    const format = el('select', {}, Object.entries(FORMATS).map(([id, f]) => el('option', { value: id }, f.name)));
    const file = el('input', { type: 'file', accept: 'image/*' });
    const status = el('p', { class: 'note', role: 'status' });
    const wrong = el('div');
    const photoArea = el('div');
    const choices = el('div', { class: 'designs' });
    const chosen = el('div', { class: 'chosen' });
    const make = el('button', { class: 'primary', type: 'submit' }, 'Make designs');
    const more = el('button', { type: 'button', hidden: true, onclick: () => run(round + 1) }, 'More ideas');

    let photo = null; // the studied photo, with its light repaired when it needs it
    let inks = false;
    let round = 0;
    let turn = 0;
    let last = null; // what the shown designs were made from

    const content = () => ({ headline: headline.value, support: support.value, details: details.value, action: action.value, brand: name.value, points: points.value });
    const inked = new Map();
    const pictureFor = (colours) => {
      if (!photo || !inks) return photo;
      if (!inked.has(colours)) inked.set(colours, treatPicture(photo, { inks: inksFor(photo, palettesFor(photo)[colours]) }));
      return inked.get(colours);
    };
    // Layouts judge the ground under the words, so with two inks they must see the inked version.
    const forLayout = () => (photo && inks ? { ...photo, pixels: treatPicture(photo, { inks: { dark: '#000000', light: '#ffffff', low: photo.dark, high: photo.bright } }).pixels } : photo);

    function showPhoto() {
      if (!photo) { photoArea.replaceChildren(); return; }
      const canvas = el('canvas', { class: 'subject', role: 'img', 'aria-label': 'Your photo. Tap the most important part.' });
      const draw = () => {
        canvas.width = photo.image.width; canvas.height = photo.image.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(photo.image, 0, 0);
        const [x, y, r] = [photo.focus.x * canvas.width, photo.focus.y * canvas.height, Math.max(canvas.width, canvas.height) * 0.035];
        for (const [colour, width] of [['#000000', r * 0.5], ['#ffffff', r * 0.24]]) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
      };
      canvas.addEventListener('click', (e) => {
        const box = canvas.getBoundingClientRect();
        photo = { ...photo, focus: { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height } };
        inked.clear();
        draw();
        if (last) run(round);
      });
      const two = el('input', { type: 'checkbox', checked: inks, onchange: () => { inks = two.checked; if (last) run(round); } });
      const { problems } = photo;
      draw();
      photoArea.replaceChildren(canvas,
        el('p', { class: 'note' }, `The ring marks what I keep in view. Tap the photo to move it.${problems.length ? ` This photo is ${problems.map((p) => PROBLEMS[p]).join(' and ')}, so I ${photo.repaired ? 'repaired its light and ' : ''}use layouts that suit it.` : ''}`),
        el('label', { class: 'check' }, two, el('span', {}, 'Print the photo in two colours')),
        el('button', { type: 'button', class: 'quiet', onclick: () => { photo = null; file.value = ''; inks = false; showPhoto(); if (last) run(0); } }, 'Remove the photo'));
    }

    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      turn += 1;
      const mine = turn;
      photoArea.replaceChildren(el('p', { class: 'note' }, 'Opening…'));
      try {
        let raw = await readPicture(file.files[0]);
        let facts = studyPhoto(raw);
        const curve = rescue(facts);
        if (curve) {
          raw = treatPicture(raw, { curve });
          facts = { ...studyPhoto(raw), problems: facts.problems };
        }
        if (mine !== turn) return;
        photo = { ...raw, ...facts, repaired: Boolean(curve) };
        inks = wantsInks(photo);
        inked.clear();
        showPhoto();
        if (last) await run(0);
      } catch (error) { if (mine === turn) { photo = null; photoArea.replaceChildren(problem(error.message)); } }
    });

    function choose(design, button) {
      for (const b of choices.children) b.setAttribute('aria-pressed', String(b === button));
      const canvas = el('canvas', { class: 'photo', role: 'img' });
      const saved = el('div');
      const swatches = el('div', { class: 'swatches', role: 'group', 'aria-label': 'Colours' });
      const area = el('div');
      let shown = design;
      const palettes = palettesFor(photo);
      const show = (next) => {
        shown = next;
        paint(canvas, shown, pictureFor(shown.colours));
        canvas.setAttribute('aria-label', `${shown.name}, ${shown.colourName}: ${last.headline}`);
        saved.replaceChildren();
        for (const b of swatches.children) b.setAttribute('aria-pressed', String(b.dataset.colours === shown.colours));
      };
      for (const [id, p] of Object.entries(palettes)) {
        const [made] = makeDesigns({ content: last, format: format.value, photo: forLayout(), measure, only: design.id, palette: id });
        if (!made) continue;
        const b = el('button', { type: 'button', 'aria-label': p.name, title: p.name, onclick: () => show(made) });
        b.dataset.colours = id;
        const dot = el('canvas', { width: 44, height: 44, 'aria-hidden': 'true' });
        const ctx = dot.getContext('2d');
        ctx.fillStyle = p.bg; ctx.fillRect(0, 0, 44, 44); ctx.fillStyle = p.accent; ctx.fillRect(0, 30, 44, 14); ctx.fillStyle = p.ink; ctx.fillRect(0, 22, 44, 8);
        b.append(dot);
        swatches.append(b);
      }
      const save = el('button', { type: 'button', class: 'primary', onclick: async () => {
        save.disabled = true;
        try {
          const out = await saveGraphic(shown, pictureFor(shown.colours), `xo-${shown.id}-${format.value}`);
          saved.replaceChildren(share(out)); // the permission card
          saved.scrollIntoView({ block: 'nearest' });
        } catch (error) { saved.replaceChildren(problem(error.message)); } finally { save.disabled = false; }
      } }, 'Share or save');
      area.append(canvas, el('h2', {}, 'Colours'), swatches, save, saved);
      chosen.replaceChildren(area);
      show(design);
    }

    async function run(next) {
      turn += 1;
      const mine = turn;
      wrong.replaceChildren();
      const raw = content();
      if (!raw.headline.trim()) { wrong.replaceChildren(problem('Write the main words first.')); headline.focus(); return; }
      const long = tooLong(raw);
      if (long.length) { wrong.replaceChildren(problem(long.join(' '))); return; }
      status.textContent = 'Designing…';
      try {
        await Promise.all([loadFonts(), breathe()]);
        if (mine !== turn) return;
        last = cleanContent(raw);
        round = next;
        const designs = makeDesigns({ content: last, format: format.value, photo: forLayout(), measure, round });
        choices.replaceChildren();
        chosen.replaceChildren();
        more.hidden = !designs.length;
        if (!designs.length) {
          status.textContent = photo && Math.min(photo.width, photo.height) < 300 ? 'That photo is too small for these layouts. Try a larger one, or remove it.' : 'These words do not fit any layout without looking cramped. Use fewer words, or move some to the caption.';
          return;
        }
        for (const design of designs) {
          const button = el('button', { type: 'button', 'aria-label': `${design.name}, ${design.colourName}`, onclick: () => { choose(design, button); chosen.scrollIntoView({ block: 'nearest' }); } }, paint(el('canvas', { 'aria-hidden': 'true' }), design, pictureFor(design.colours), 0.4));
          choices.append(button);
        }
        choose(designs[0], choices.firstElementChild);
        status.textContent = `${designs.length} designs. Tap one to see it large.${[last.headline, last.support, ...last.details, ...last.points].some(otherScript) ? ' XO has design fonts for English and Hindi. Other scripts use your device\'s own font.' : ''}`;
        brand.set(name.value.trim()).catch(() => {});
      } catch (error) { if (mine === turn) { status.textContent = ''; wrong.replaceChildren(problem(error.message)); } }
    }

    const form = el('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); run(0); } },
      el('label', {}, el('span', {}, 'Main words'), headline),
      el('label', {}, el('span', {}, 'Supporting line'), support),
      el('label', {}, el('span', {}, 'Details, one on each line'), details),
      el('label', {}, el('span', {}, 'What people should do'), action),
      el('label', {}, el('span', {}, 'Your name or handle'), name),
      el('details', {}, el('summary', {}, 'Make it a numbered list'), el('label', {}, el('span', {}, 'Points'), points)),
      el('label', { class: 'file' }, el('span', {}, 'Photo (optional)'), file), photoArea,
      el('label', {}, el('span', {}, 'Shape'), format), make, wrong);
    format.addEventListener('change', () => { if (last) run(round); });

    const node = el('div', {}, el('p', {}, 'Write what it should say. XO sets it in finished layouts, with checked spacing, sizes and colours. Everything stays on this device.'), form, status, choices, more, chosen);
    brand.get().then((v) => { name.value ||= v; }).catch(() => {});
    if (words) {
      const brief = readBrief(words);
      for (const [box, value] of [[headline, brief.headline], [support, brief.support], [details, brief.details.join('\n')], [action, brief.action], [points, brief.points.join('\n')]]) box.value = value;
      if (brief.brand) name.value = brief.brand;
      format.value = brief.format;
      if (brief.points.length) form.querySelector('details').open = true;
      if (brief.headline) run(0).then(() => status.scrollIntoView({ block: 'start' }));
    }
    return { node, leave: () => { turn += 1; photo = null; inked.clear(); } };
  }

  // ---------- check ----------

  function checkPart() {
    const area = el('div');
    let turn = 0;
    let video = null;
    const file = el('input', { type: 'file', accept: 'image/*,video/*', onchange: async () => {
      const [picture] = file.files;
      if (!picture) return;
      turn += 1;
      const mine = turn;
      video?.leave();
      video = isVideo(picture) ? checkVideo(picture) : null;
      if (video) { area.replaceChildren(video.node); return; }
      area.replaceChildren(el('p', { class: 'note', role: 'status' }, 'Looking closely…'));
      try {
        const { canvas, pixels, full } = await readGraphic(picture, REVIEW_WIDTH);
        await breathe();
        if (mine !== turn) return;
        const { fix, good, lines } = reviewGraphic(pixels, full);
        markLines(canvas, fix.map((f, i) => ({ number: i + 1, lines: f.lines })).reverse());
        canvas.className = 'photo';
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'Your graphic, with the places to change marked');
        area.replaceChildren(el('div', {}, canvas,
          el('h2', {}, fix.length ? (fix.length === 1 ? 'One thing to change' : `${fix.length} things to change, most important first`) : 'I found nothing to correct'),
          fix.length > 0 && el('ol', { class: 'fixes' }, fix.map((f) => el('li', {}, el('strong', {}, f.title), el('p', {}, f.why), el('p', {}, el('b', {}, 'Do this: '), f.how)))),
          good.length > 0 && el('h2', {}, 'What already works'), good.length > 0 && el('ul', {}, good.map((g) => el('li', {}, g))),
          el('h2', {}, 'What I cannot judge'), el('ul', {}, CANNOT.map((c) => el('li', {}, c))),
          el('p', { class: 'note' }, `I measured ${lines.length} line${lines.length === 1 ? '' : 's'} of text. On busy photos I can miss words, or take part of the photo for words. The marks show what I saw.`)));
      } catch (error) { if (mine === turn) area.replaceChildren(problem(error.message)); }
    } });
    const node = el('div', {}, el('p', {}, 'Choose a finished graphic or video. XO measures it and tells you what to change and why. It stays on this device.'),
      el('label', { class: 'file' }, el('span', {}, 'Choose a graphic or a video'), file), area,
      el('details', {}, el('summary', {}, 'How to make a graphic look premium'), el('ol', {}, RULES.map(([title, how]) => el('li', {}, el('strong', {}, `${title}. `), how)))));
    return { node, leave: () => { turn += 1; video?.leave(); } };
  }

  return { design: designPart, check: checkPart };
}
