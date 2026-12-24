// The colour panel, shared by photos and video: words, ready looks, sliders, before and after.
import { applyTable, buildTable, cleanRecipe, isNeutral, LOOKS, measure, readLook, SLIDERS } from '../core/look.js';
import { el } from './dom.js';

// `still` is the small picture to show. `matchPhoto` reads another picture whose colours should be copied.
export async function colourPanel({ still, looks, words = '', matchPhoto, onChange = () => {} }) {
  let picture = still;
  let facts = measure(picture.data);
  let recipe = cleanRecipe();
  let after = null;
  let waiting = 0;

  const canvas = el('canvas', { class: 'photo', role: 'img', 'aria-label': 'Before and after' });
  const ctx = canvas.getContext('2d');
  const split = el('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Before and after' });
  const said = el('p', { class: 'note', role: 'status' });
  const wish = el('input', { type: 'text', placeholder: 'warm and cinematic, a bit brighter', enterKeyHint: 'done' });

  function paint() {
    const { width, height } = picture;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const x = Math.round((width * split.value) / 100);
    ctx.putImageData(picture, 0, 0);
    ctx.putImageData(after, 0, 0, x, 0, width - x, height);
    if (x > 0 && x < width) { ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, 0, 2, height); }
  }
  function render() {
    waiting = 0;
    after = new ImageData(new Uint8ClampedArray(picture.data), picture.width, picture.height);
    if (!isNeutral(recipe)) applyTable(after.data, buildTable(recipe, facts));
    paint();
  }
  const refresh = () => { waiting ||= requestAnimationFrame(render); };
  split.addEventListener('input', paint);

  const inputs = Object.fromEntries([...Object.entries(SLIDERS), ['strength', 'Strength of the whole look']].map(([key, label]) => {
    const input = el('input', { type: 'range', min: ['fade', 'strength'].includes(key) ? 0 : -100, max: 100, step: 1, 'aria-label': label });
    input.addEventListener('input', () => change({ ...recipe, [key]: Number(input.value) }));
    return [key, input];
  }));
  function change(next) {
    recipe = cleanRecipe(next);
    for (const [key, input] of Object.entries(inputs)) input.value = recipe[key];
    refresh();
    onChange();
  }

  const chips = el('div', { class: 'chips' });
  async function fillChips() {
    const mine = await looks.all();
    const chip = (name, set) => el('button', { type: 'button', onclick: () => { change(set); said.textContent = `${name}. Move the sliders or type to change it.`; } }, name);
    chips.replaceChildren(chip('Original', {}), ...mine.map((l) => chip(l.text, l.recipe)), ...Object.values(LOOKS).map((l) => chip(l.name, l.set)));
  }

  async function read(text) {
    const { recipe: next, understood } = readLook(text, recipe, { saved: await looks.all(), facts });
    if (!understood.length) { said.textContent = 'I did not find a colour change in that. Try words like warm, cinematic, brighter, less contrast, vintage or black and white.'; return; }
    change(next);
    said.textContent = `I changed: ${understood.join(', ')}.`;
  }

  const name = el('input', { type: 'text', placeholder: 'My look', maxLength: 40 });
  const other = el('input', { type: 'file', accept: 'image/*', onchange: async () => {
    if (!other.files[0]) return;
    said.textContent = 'Reading its colours…';
    try {
      const { mean, spread } = measure((await matchPhoto(other.files[0])).data);
      change({ match: { mean, spread } });
      said.textContent = 'I copied the colours of that picture. Lower the strength if it is too much.';
    } catch (error) { said.textContent = error.message; } finally { other.value = ''; }
  } });

  const node = el('div', { class: 'colour' }, canvas,
    el('div', { class: 'ends', 'aria-hidden': 'true' }, el('span', {}, 'Before'), el('span', {}, 'After')), split,
    el('form', { class: 'inline', onsubmit: (e) => { e.preventDefault(); if (wish.value.trim()) read(wish.value); } },
      el('label', {}, el('span', {}, 'Say how it should look'), wish), el('button', { class: 'primary' }, 'Apply')),
    said, chips,
    el('details', {}, el('summary', {}, 'Fine-tune'), el('div', { class: 'sliders' }, Object.entries(inputs).map(([key, input]) => el('label', {}, el('span', {}, SLIDERS[key] ?? 'Strength of the whole look'), input)))),
    el('details', {}, el('summary', {}, 'Copy the colours of another picture'), el('p', { class: 'note' }, 'Choose a picture whose colours you love. XO reads its colours and uses them here.'), el('label', { class: 'file' }, el('span', {}, 'Picture with those colours'), other)),
    el('details', {}, el('summary', {}, 'Save this look'), el('form', { class: 'inline', onsubmit: async (e) => {
      e.preventDefault();
      const text = name.value.trim();
      if (!text) return;
      try {
        await looks.save(text, recipe);
        await fillChips();
        name.value = '';
        said.textContent = `Saved as "${text}". Use it on any photo or video. You can remove it in Memory.`;
      } catch (error) { said.textContent = error.message; }
    } }, el('label', {}, el('span', {}, 'Name'), name), el('button', {}, 'Save look'))));

  change(recipe);
  await fillChips();
  if (words) { wish.value = words; await read(words); }
  return {
    node,
    // Null when nothing is changed, so the video can skip the work.
    table: () => (isNeutral(recipe) ? null : buildTable(recipe, facts)),
    setStill(next) { picture = next; facts = measure(picture.data); refresh(); },
  };
}
