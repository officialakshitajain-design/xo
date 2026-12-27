// The Edit screen: photos, videos, graphics and lessons for editing apps.
import { previewPhoto, savePhoto } from '../adapters/photo.js';
import { describeClip, makeVideo, stillFrom } from '../adapters/video.js';
import { EDITORS, LESSONS, lessonText, TOPICS } from '../core/lessons.js';
import { buildTable, cleanRecipe } from '../core/look.js';
import { SHAPES } from '../core/timeline.js';
import { colourPanel } from './colour.js';
import { createDesign } from './design.js';
import { el } from './dom.js';

const TABS = { photo: 'Photo', video: 'Video', design: 'Design', check: 'Check', lessons: 'Lessons' };

export function createStudio({ share, looks, brand, openBuild, openCreate, opinion }) {
  let openPart = () => {}; // set when the screen opens
  const problem = (text) => el('p', { class: 'problem', role: 'alert' }, text);
  const matchPhoto = async (file) => (await previewPhoto(file)).pixels;
  const picker = (label, input) => el('label', { class: 'file' }, el('span', {}, label), input);
  // Shows the permission card under the button that asked for it.
  const shareButton = (label, file) => {
    const area = el('div');
    return [el('button', { type: 'button', class: 'primary', onclick: () => { area.replaceChildren(share(file)); area.scrollIntoView({ block: 'nearest' }); } }, label), area];
  };

  // ---------- photo ----------

  function photoPart(words) {
    const area = el('div');
    let urls = [];
    let turn = 0;
    const file = el('input', { type: 'file', accept: 'image/*', onchange: async () => {
      const [photo] = file.files;
      if (!photo) return;
      turn += 1;
      const mine = turn;
      area.replaceChildren(el('p', { class: 'note' }, 'Opening…'));
      try {
        const { pixels, width, height } = await previewPhoto(photo);
        const result = el('div');
        const colour = await colourPanel({ still: pixels, looks, words, matchPhoto, onChange: () => result.replaceChildren() });
        if (mine !== turn) return;
        const make = el('button', { type: 'button', class: 'primary', onclick: async () => {
          make.disabled = true;
          make.textContent = 'Making the copy…';
          result.replaceChildren();
          try {
            const out = await savePhoto(photo, colour.table() ?? buildTable(cleanRecipe()));
            const url = URL.createObjectURL(out.file);
            urls.push(url);
            result.replaceChildren(el('h2', {}, 'Your new photo'), el('img', { class: 'photo', src: url, alt: 'Your new photo' }),
              el('p', { class: 'note' }, `${out.width} × ${out.height}. ${out.smaller ? `The original is ${width} × ${height}, which is too large to edit here at full size, so this copy is smaller. ` : ''}The copy does not carry the place or date the photo was taken.`),
              ...shareButton('Share or save the photo', out.file));
            result.scrollIntoView({ block: 'nearest' });
          } catch (error) { result.replaceChildren(problem(error.message)); } finally { make.disabled = false; make.textContent = 'Make the copy'; }
        } }, 'Make the copy');
        area.replaceChildren(colour.node, el('div', { class: 'stack' }, make), result);
      } catch (error) { if (mine === turn) area.replaceChildren(problem(error.message)); }
    } });
    const node = el('div', {}, el('p', {}, 'Change the light and colours of a photo. It stays on this device, and your original stays as it is.'), picker('Choose a photo', file), area);
    return { node, leave: () => { turn += 1; urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; } };
  }

  // ---------- video ----------

  // `plan` is filled in when the video check offers to fix something. The person still looks and presses Make video.
  function videoPart(words, plan = null) {
    let clips = [];
    let colour = null;
    let stop = null;
    const urls = new Set();
    const link = (file) => { const u = URL.createObjectURL(file); urls.add(u); return u; };
    const list = el('ol', { class: 'clips' });
    const result = el('div');
    const bar = el('progress', { max: 1, value: 0, hidden: true });
    const make = el('button', { class: 'primary', type: 'submit' }, 'Make video');

    const shape = el('select', {}, Object.entries(SHAPES).map(([id, label]) => el('option', { value: id }, label)));
    const captions = el('textarea', { rows: 3, placeholder: 'One caption on each line' });
    const music = el('input', { type: 'file', accept: 'audio/*,.mp3,.m4a,.wav,.aac' });
    const musicVolume = el('input', { type: 'range', min: 0, max: 100, value: 35 });
    const clipVolume = el('input', { type: 'range', min: 0, max: 100, value: 100 });
    const soft = el('input', { type: 'checkbox' });
    const colourArea = el('div');
    const softRow = el('label', { class: 'check' }, soft, el('span', {}, 'Fade softly between clips'));

    async function openColour() {
      const [first] = clips;
      if (!first) return;
      try {
        const still = await stillFrom(first.file, Number(first.start.value) || 0);
        if (colour) { colour.setStill(still); return; }
        colour = await colourPanel({ still, looks, words, matchPhoto });
        colourArea.replaceChildren(colour.node);
      } catch (error) { colourArea.replaceChildren(problem(error.message)); }
    }
    const colourBox = el('details', { ontoggle: () => { if (colourBox.open) openColour(); } }, el('summary', {}, 'Colour'), colourArea);

    function clipRow(clip) {
      const preview = el('video', { controls: true, playsInline: true });
      const start = el('input', { type: 'number', min: 0, step: 0.1, value: 0 });
      const end = el('input', { type: 'number', min: 0, step: 0.1, value: Math.floor(clip.length * 10) / 10 });
      const mark = (input) => el('button', { type: 'button', onclick: () => { input.value = preview.currentTime.toFixed(1); } }, 'Use current moment');
      const move = (by) => { const i = clips.indexOf(row); clips.splice(i, 1); clips.splice(i + by, 0, row); showClips(); };
      const up = el('button', { type: 'button', class: 'quiet', 'aria-label': `Move ${clip.file.name} earlier`, onclick: () => move(-1) }, 'Move up');
      const remove = el('button', { type: 'button', class: 'quiet', 'aria-label': `Remove ${clip.file.name}`, onclick: () => { clips = clips.filter((c) => c !== row); showClips(); } }, 'Remove');
      // A closed clip lets go of its video, because a tablet can only hold a few open ones.
      const box = el('details', { ontoggle: () => {
        if (box.open && !preview.src) preview.src = link(clip.file);
        else if (!box.open && preview.src) { URL.revokeObjectURL(preview.src); urls.delete(preview.src); preview.removeAttribute('src'); preview.load(); }
      } }, el('summary', {}, `${clip.file.name}, ${clip.length.toFixed(1)} seconds`), preview,
      el('div', { class: 'pair' }, el('label', {}, el('span', {}, 'Start (seconds)'), start), mark(start)),
      el('div', { class: 'pair' }, el('label', {}, el('span', {}, 'End (seconds)'), end), mark(end)));
      const row = { file: clip.file, start, end, box, up, node: el('li', {}, box, el('div', { class: 'row' }, up, remove)) };
      return row;
    }
    function showClips() {
      list.replaceChildren(...clips.map((c, i) => { c.up.hidden = i === 0; return c.node; }));
      options.hidden = !clips.length;
      softRow.hidden = clips.length < 2;
      if (colourBox.open) openColour();
    }

    async function addClips(chosen) {
      result.replaceChildren();
      for (const f of chosen) {
        try {
          const row = clipRow(await describeClip(f));
          clips.push(row);
          if (clips.length === 1) row.box.open = true;
        } catch (error) { result.append(problem(error.message)); }
      }
      showClips();
    }
    const file = el('input', { type: 'file', accept: 'video/*', multiple: true, onchange: () => {
      const chosen = [...file.files];
      file.value = ''; // so the same clip can be added twice
      return addClips(chosen);
    } });

    const options = el('form', { class: 'stack', hidden: true, onsubmit: async (e) => {
      e.preventDefault();
      if (stop) { stop(); return; }
      result.replaceChildren();
      bar.hidden = false;
      bar.value = 0;
      make.textContent = 'Stop';
      stop = () => {};
      try {
        const out = await makeVideo({
          clips: clips.map((c) => ({ file: c.file, start: Number(c.start.value), end: Number(c.end.value) })),
          shape: shape.value, captions: captions.value, soft: soft.checked, table: colour?.table() ?? null,
          soundVolume: clipVolume.value / 100, music: music.files[0] ? { file: music.files[0], volume: musicVolume.value / 100 } : null,
        }, { onProgress: (p) => { bar.value = p; }, onStart: (cancel) => { stop = cancel; } });
        result.append(el('h2', {}, 'Your new video'), el('video', { src: link(out.file), controls: true, playsInline: true }),
          el('p', { class: 'note' }, `${out.seconds.toFixed(1)} seconds, ${out.width} × ${out.height}, ${(out.file.size / 1e6).toFixed(1)} MB.${out.lostSound ? ' This device could not keep the sound.' : ''}`),
          ...shareButton('Share to Edits or save', out.file));
      } catch (error) {
        if (error.name !== 'AbortError') result.append(problem(error.message));
      } finally {
        stop = null;
        bar.hidden = true;
        make.textContent = 'Make video';
      }
    } },
    el('label', {}, el('span', {}, 'Shape'), shape), softRow,
    el('label', {}, el('span', {}, 'Captions'), captions),
    el('p', { class: 'note' }, 'Each line is shown in turn. To choose the moment yourself, start a line with its time, like 0:03 Hello. You can also paste SRT subtitles.'),
    el('details', {}, el('summary', {}, 'Music and sound'), picker('Music from this device', music),
      el('label', {}, el('span', {}, 'Music volume'), musicVolume), el('label', {}, el('span', {}, 'Volume of the clips'), clipVolume)),
    colourBox, make, bar, el('p', { class: 'note' }, 'Keep XO open on the screen until the video is ready.'));

    const node = el('div', {}, el('p', {}, 'Trim and join clips, then add captions, music and colour. It all happens on this device, and your originals stay as they are.'),
      picker('Choose one or more videos', file), list, options, result);
    if (plan) {
      if (plan.shape) shape.value = plan.shape;
      if (plan.volume) { clipVolume.max = Math.max(100, plan.volume); clipVolume.value = plan.volume; clipVolume.closest('details').open = true; }
      addClips([plan.file]).then(() => {
        const [clip] = clips;
        if (!clip) return;
        clip.start.value = plan.start;
        if (plan.end < Number(clip.end.value)) clip.end.value = plan.end;
        if (words) colourBox.open = true;
        (plan.captions && !plan.does.length ? captions : list).scrollIntoView({ block: 'center' });
      });
    } else if (words) colourBox.open = true;
    return { node, leave: () => { stop?.(); urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); } };
  }

  // ---------- lessons ----------

  function lessonsPart() {
    return { leave: () => {}, node: el('div', {}, el('p', {}, 'Step-by-step help for editing apps. You can also ask in the chat, like "how do I add captions in CapCut?".'),
      Object.entries(LESSONS).map(([editor, topics]) => el('section', {}, el('h2', {}, EDITORS[editor].name), Object.entries(topics).map(([topic, lesson]) => {
        const [, ...lines] = lessonText(editor, topic).split('\n');
        return el('details', {}, el('summary', {}, TOPICS[topic].name), el('ol', {}, lesson.steps.map((s) => el('li', {}, s))),
          lines.slice(lesson.steps.length).map((l) => el('p', { class: 'note' }, l)),
          el('p', { class: 'source' }, el('a', { href: lesson.from, target: '_blank', rel: 'noopener' }, 'Source of these steps')));
      })))) };
  }

  const graphics = createDesign({ share, brand, opinion, openEditor: (plan) => openPart('video', plan.words, plan) });
  const PARTS = { photo: photoPart, video: videoPart, design: graphics.design, check: graphics.check, lessons: lessonsPart };
  let last = 'photo';

  return async function editScreen({ tab, words = '' } = {}) {
    let part = null;
    const area = el('div');
    const bar = el('div', { class: 'tabs', role: 'group', 'aria-label': 'What to edit' });
    const open = openPart = (id, wish = '', plan = null) => {
      part?.leave();
      last = id;
      part = PARTS[id](wish, plan);
      area.replaceChildren(part.node);
      for (const b of bar.children) b.setAttribute('aria-pressed', String(b.dataset.tab === id));
    };
    bar.append(...Object.entries(TABS).map(([id, label]) => {
      const button = el('button', { type: 'button', onclick: () => open(id) }, label);
      button.dataset.tab = id;
      return button;
    }));
    open(TABS[tab] ? tab : last, words);
    const page = el('div', { class: 'page' }, el('div', { class: 'row title' }, el('h1', { class: 'grow' }, 'Edit'), el('button', { type: 'button', onclick: openCreate }, 'Create something new'), el('button', { type: 'button', onclick: openBuild }, 'Build a page or app')), bar, area);
    page.leave = () => part.leave();
    return page;
  };
}
