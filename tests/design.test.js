// Graphic design: the words, colours, layouts and review rules, without a browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { checkScene, FORMATS, inksFor, makeDesigns, palettesFor, wantsInks } from '../app/core/design.js';
import { LAYOUTS, shadeFor } from '../app/core/design-layouts.js';
import { brightness, contrast, FONTS, PALETTES, paletteFrom } from '../app/core/design-styles.js';
import { reviewGraphic } from '../app/core/design-review.js';
import { cleanContent, readBrief, readDesign, readFigure, tooLong } from '../app/core/design-words.js';
import { cropFor, rescue, studyPhoto } from '../app/core/picture.js';
import { createAgent } from '../app/core/agent.js';

// Letters of plain sizes, close enough to the real fonts to test the rules.
const measure = (text, font) => {
  const wide = { poster: 0.42, wide: 0.66, text: 0.5, strong: 0.53, serif: 0.46, festive: 0.56 }[font];
  const hindi = /[\u0900-\u097f]/.test(text);
  return { w: [...text].length * wide, up: hindi ? 0.85 : 0.72, down: hindi ? 0.3 : /[gjpqy,]/.test(text) ? 0.21 : 0, left: 0.03 };
};
const make = (c, more = {}) => makeDesigns({ content: cleanContent(c), measure, ...more });
const flat = (w, h, paintAt) => { const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i += 1) data.set([...paintAt(i % w, Math.floor(i / w)), 255], i * 4); return { data, width: w, height: h }; };
const photo = (width, height, paintAt = (x, y) => [40 + ((x * 7 + y * 3) % 90), 60 + (y % 50), 90]) => { const pixels = flat(200, Math.round((200 * height) / width), paintAt); return { width, height, pixels, ...studyPhoto({ width, height, pixels }) }; };

test('colours: words can be read on every palette', () => {
  const photos = [0, 1, 2, 3, 4, 5, 6].flatMap((a) => [0.02, 0.1].map((s) => paletteFrom(a - 3, s)));
  for (const set of [PALETTES, ...photos]) for (const [id, p] of Object.entries(set)) {
    assert.ok(contrast(p.ink, p.bg) >= 6.5, `${id} words ${contrast(p.ink, p.bg)}`);
    assert.ok(contrast(p.accent, p.bg) >= 3, `${id} accent ${contrast(p.accent, p.bg)}`);
  }
});

test('fonts: every font has its file, and its licence comes with it', () => {
  for (const f of Object.values(FONTS)) for (const file of [f.file, f.also].filter(Boolean)) assert.ok(fs.statSync(new URL(`../app/fonts/${file}.woff2`, import.meta.url)).size < 150000, file);
  for (const name of ['anek', 'newsreader', 'rozha-one', 'tiro-devanagari']) assert.match(fs.readFileSync(new URL(`../app/fonts/licence-${name}.txt`, import.meta.url), 'utf8'), /SIL Open Font License, Version 1\.1/i);
});

const CONTENTS = {
  short: { headline: 'SALE' },
  usual: { headline: 'Slow mornings, strong coffee', support: 'Our new winter menu is here.', details: 'From 2 January\n12 Lake Road, Udaipur', action: 'Come by for a cup', brand: '@lakeside.cafe' },
  offer: { headline: 'Flat 40% off winter kurtas', details: '26–31 December', brand: 'Riya Studio' },
  long: { headline: 'We are hiring a graphic designer who loves type, colour and quiet pages, and who wants to grow', support: 'Two years of experience, a portfolio you are proud of, and a good eye for detail. Work with us in Pune or from home, four days a week.', details: 'Apply before 15 January\n₹45,000 per month\nPune or from home\nFour days a week', action: 'Send your portfolio', brand: 'hello@riyastudio.in' },
  hindi: { headline: 'दिवाली की हार्दिक शुभकामनाएँ', support: 'आपके घर में सुख और समृद्धि आए', brand: 'रिया स्टूडियो' },
  mixed: { headline: 'Diwali की sale शुरू', details: '5–9 नवंबर' },
  list: { headline: '5 rules', points: 'One\nTwo is a longer point that needs a second line on the page to fit\nThree\nFour\nFive' },
  oneLongWord: { headline: 'Donaudampfschifffahrtsgesellschaft' },
};

test('layouts: every design passes the rules, in every shape, with and without a photo', () => {
  let made = 0;
  for (const [name, c] of Object.entries(CONTENTS)) for (const format of Object.keys(FORMATS)) for (const p of [null, photo(3000, 2000), photo(2000, 3000)]) for (const round of [0, 1, 5]) {
    const designs = make(c, { format, photo: p, round });
    assert.ok(designs.length >= (name === 'long' || name === 'oneLongWord' ? 0 : 2), `${name} ${format} ${Boolean(p)} ${round}: ${designs.length}`);
    for (const d of designs) { made += 1; assert.deepEqual(checkScene(d), [], `${name} ${d.id}`); assert.ok(d.items.filter((i) => i.type === 'text').every((t) => Number.isFinite(t.x + t.y + t.size)), d.id); }
  }
  assert.ok(made > 400, `${made}`);
});

test('layouts: no word is ever lost', () => {
  const plain = (s) => s.toLowerCase().replace(/[\s\u00a0,]+/g, '');
  for (const c of [CONTENTS.usual, CONTENTS.offer, CONTENTS.hindi, CONTENTS.list, CONTENTS.long, { headline: 'Diwali sale', support: 'Flat 30% off on all lehengas', details: 'Sunday 11 January\n₹499 per person' }]) {
    const all = cleanContent(c);
    for (const round of [0, 2]) for (const d of make(c, { round })) {
      const shown = plain(d.items.filter((i) => i.type === 'text').map((i) => i.text).join(' '));
      for (const word of [all.headline, all.support, ...all.details, ...all.points, all.action, all.brand].join(' ').split(/\s+/).filter(Boolean)) assert.ok(shown.includes(plain(word)), `${d.id} lost "${word}"`);
    }
  }
});

test('layouts: the same words give the same designs, and "More ideas" gives other ones', () => {
  const ids = (r) => make(CONTENTS.usual, { round: r }).map((d) => `${d.id}/${d.colours}`);
  assert.deepEqual(ids(0), ids(0));
  assert.notDeepEqual(ids(0), ids(1));
});

test('layouts: small photos are never stretched across the page', () => {
  for (const d of make(CONTENTS.usual, { photo: photo(600, 400) })) for (const i of d.items.filter((x) => x.type === 'photo')) assert.ok(i.stretch <= 1.9, d.id);
  assert.ok(!make(CONTENTS.usual, { photo: photo(600, 400) }).some((d) => d.id === 'cover'));
  assert.deepEqual(make(CONTENTS.usual, { photo: photo(150, 150) }), []);
});

test('layouts: a festival gets the festive page first, a list gets the list', () => {
  assert.equal(make({ headline: 'Happy Diwali' })[0].id, 'festive');
  assert.equal(make(CONTENTS.list)[0].id, 'list');
  assert.deepEqual(new Set(make(CONTENTS.usual).map((d) => d.id).filter((id) => !LAYOUTS[id])).size, 0);
});

test('photos: words on a photo always get enough shade', () => {
  for (const low of [0, 0.3, 0.8]) for (const high of [0.4, 0.9, 1]) {
    const a = shadeFor({ low, high }, '#14171d', brightness('#efece6'), 4.5);
    const v = Math.round((high * (1 - a)) * 255 + 20 * a).toString(16).padStart(2, '0');
    assert.ok(contrast(`#${v}${v}${v}`, '#efece6') >= 4.3, `${low} ${high} ${a}`);
  }
});

test('photos: finds the subject, and the crop keeps it in view', () => {
  const p = photo(3000, 2000, (x, y) => (Math.hypot(x - 150, y - 60) < 22 ? [230, 120, 60] : [70, 90, 80]));
  assert.ok(Math.abs(p.focus.x - 0.75) < 0.12, `${p.focus.x}`);
  const crop = cropFor(p, 1080, 1350);
  assert.ok(crop.x <= 0.75 * 3000 && crop.x + crop.w >= 0.75 * 3000 && crop.x + crop.w <= 3000 && crop.y >= 0);
});

test('photos: dark ones are lifted, good ones are left alone, hopeless ones get two inks', () => {
  const dark = photo(2000, 2000, (x, y) => [8 + ((x + y) % 20), 8 + (x % 16), 10]);
  assert.ok(dark.problems.includes('dark'));
  const curve = rescue(dark);
  assert.ok(curve.every((v, i) => v >= 0 && v <= 1 && (!i || v >= curve[i - 1])) && curve[4] > 4 / 32);
  assert.equal(rescue({ dark: 0.05, middle: 0.4, bright: 0.95, problems: [] }), null);
  assert.equal(wantsInks({ width: 300, height: 300, problems: ['small'] }), true);
  assert.equal(wantsInks({ width: 3000, height: 3000, problems: [] }), false);
  const inks = inksFor(dark, PALETTES.night);
  assert.ok(brightness(inks.dark) < brightness(inks.light));
  assert.ok(palettesFor(photo(2000, 2000, () => [200, 90, 40]))['photo-dark']);
});

test('words: a sentence becomes the parts of a graphic', () => {
  const a = readBrief('make an instagram post for our Diwali sale, flat 30% off on all lehengas from 5 to 9 November at Riya Studio, Jaipur @riya.studio');
  assert.deepEqual([a.headline, a.support, a.details, a.brand], ['Diwali sale', 'Flat 30% off on all lehengas', ['5 to 9 November', 'Riya Studio, Jaipur'], '@riya.studio']);
  const b = readBrief('please design a premium looking poster for free yoga class on Sunday 11 January at 7 am in Cubbon Park');
  assert.deepEqual([b.headline, b.details], ['Free yoga class', ['Sunday 11 January', '7 am', 'Cubbon Park']]);
  const c = readBrief('make a story saying "We are open again"');
  assert.deepEqual([c.headline, c.format], ['We are open again', 'story']);
  assert.equal(readBrief('Diwali sale ka poster banao').headline, 'Diwali sale');
  assert.equal(readBrief('make a poster').headline, '');
  const d = readBrief('5 rules\n- One\n- Two\n@riya');
  assert.deepEqual([d.headline, d.points, d.brand], ['5 rules', ['One', 'Two'], '@riya']);
});

test('words: the large figure keeps the sentence in order', () => {
  const figure = (c) => readFigure(cleanContent(c));
  const a = figure({ headline: 'Flat 40% off winter kurtas' });
  assert.deepEqual([a.lead, a.big, a.next], ['Flat', '40%', 'off winter kurtas']);
  const b = figure({ headline: 'Yoga', details: 'Sunday 11 January' });
  assert.deepEqual([b.before, b.big, b.after], ['Sunday', '11', 'January']);
  assert.equal(figure({ headline: 'Pasta night', support: 'x' }), null);
  assert.equal(figure({ headline: 'Rs. 499/- only' })?.big ?? null, null);
});

test('words: nothing is cut without saying so', () => {
  assert.deepEqual(tooLong({ headline: 'x', support: '', details: 'a\nb', points: '', action: '', brand: '' }), []);
  assert.equal(tooLong({ headline: 'word '.repeat(60), support: '', details: 'a\nb\nc\nd\ne', points: '', action: '', brand: '' }).length, 2);
});

test('chat: requests about graphics open the right part, others are left alone', async () => {
  for (const t of ['make a poster for my yoga class', 'design an instagram post about our sale', 'create a premium flyer', 'can you make me a wedding invitation', 'Diwali sale ka poster banao', 'दिवाली का पोस्टर बनाओ', 'I want to make a social media post for my cafe']) assert.equal(readDesign(t)?.screen, 'design', t);
  for (const t of ['check my poster', 'review this graphic', 'what is wrong with my design', 'rate my flyer']) assert.equal(readDesign(t)?.screen, 'check', t);
  for (const t of ['How to make a graphic look premium without reference?', 'Does it know graphic designing rules?', 'teach me design principles']) assert.equal(readDesign(t)?.kind, 'design_rules', t);
  for (const t of ['write a caption for my post', 'plan a post for Friday', 'make a website', 'remind me to design the poster at 5 pm', 'search google for poster ideas', 'open canva', 'show my posts', 'give me ideas for a post', 'post office timing', 'check my website', 'make a video', 'what is the weather', 'add task make a poster', 'check my spelling', 'make tea']) assert.equal(readDesign(t), null, t);
  const agent = createAgent({ gate: { suggest: () => { throw new Error('nothing to suggest'); } }, getBrain: async () => null });
  assert.deepEqual((({ type, screen }) => [type, screen])(await agent.handle('make a poster for my yoga class', [])), ['screen', 'design']);
  assert.match((await agent.handle('Does it know graphic designing rules? How to make a graphic look premium without reference?', [])).text, /empty space/);
});

// Simple letters of 5 by 7 blocks, to draw "words" without a browser.
function sheet(w, h, ground, lines) {
  const px = flat(w, h, () => ground);
  const box = (x0, y0, x1, y1, c) => { for (let y = Math.round(y0); y < y1; y += 1) for (let x = Math.round(x0); x < x1; x += 1) px.data.set([...c, 255], (y * w + x) * 4); };
  for (const { x, y, size, count, ink } of lines) for (let i = 0; i < count; i += 1) {
    const s = size * 0.14; const at = x + i * size * 0.75;
    box(at, y, at + s, y + size, ink); // an upright, and an arm that differs from letter to letter
    box(at, y + (i % 3) * size * 0.42, at + size * (0.35 + (i % 4) * 0.07), y + (i % 3) * size * 0.42 + s, ink);
  }
  return px;
}
const titles = (r) => r.fix.map((f) => f.title);
const FULL = { width: 1080, height: 1350 };
const GOOD = [{ x: 90, y: 100, size: 120, count: 9, ink: [20, 20, 20] }, { x: 90, y: 300, size: 34, count: 20, ink: [20, 20, 20] }, { x: 90, y: 1200, size: 34, count: 12, ink: [20, 20, 20] }];

test('review: a clean page gets no complaints', () => {
  const r = reviewGraphic(sheet(1080, 1350, [250, 250, 250], GOOD), FULL);
  assert.equal(r.lines.length, 3);
  assert.deepEqual(titles(r), []);
  assert.ok(r.good.length >= 4);
});

test('review: finds each planted mistake', () => {
  const change = (i, more) => GOOD.map((l, k) => (k === i ? { ...l, ...more } : l));
  const look = (lines, full = FULL) => titles(reviewGraphic(sheet(1080, 1350, [250, 250, 250], lines), full)).join('|');
  assert.match(look(change(1, { ink: [190, 190, 190] })), /hard to read/);
  assert.match(look(change(1, { size: 14 })), /too small for a phone/);
  assert.match(look(change(2, { x: 16 })), /close to the edge/);
  assert.match(look(change(1, { x: 115 })), /almost lined up/);
  assert.match(look(change(0, { size: 44 })), /Nothing stands out/);
  assert.match(look(GOOD, { width: 540, height: 675 }), /too small/);
  assert.match(look([]), /found no words/);
});
