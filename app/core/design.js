// Makes several finished designs from the same words, and drops any that break XO's own rules.
import { compose, FORMATS, SMALLEST } from './design-layouts.js';
import { brightness, contrast, PALETTES, paletteFrom } from './design-styles.js';
import { seedOf } from './design-shapes.js';
import { createType } from './design-type.js';

// Which colours suit which layout, best first.
const SUITS = {
  calm: ['mist', 'blush', 'night', 'sky', 'white', 'leaf', 'peacock'],
  loud: ['marigold', 'rani', 'white', 'leaf', 'indigo', 'night', 'sky'],
  number: ['rani', 'sky', 'marigold', 'peacock', 'white', 'indigo', 'night'],
  festive: ['peacock', 'rani', 'marigold', 'indigo', 'night', 'blush', 'leaf'],
  blocks: ['sky', 'leaf', 'indigo', 'blush', 'marigold', 'white', 'peacock'],
  cover: ['night', 'peacock', 'indigo', 'mist', 'rani', 'leaf', 'white'],
  gallery: ['white', 'mist', 'leaf', 'night', 'blush', 'sky', 'peacock'],
  list: ['leaf', 'indigo', 'white', 'marigold', 'blush', 'sky', 'night'],
};
const PHOTO_FIRST = { calm: 'photo-light', cover: 'photo-dark', gallery: 'photo-light', blocks: 'photo-dark' };
const FESTIVAL = /\b(?:diwali|deepavali|holi|eid|navratri|durga|puja|pooja|rakhi|raksha|ganesh|onam|pongal|lohri|sankranti|wedding|shaadi|sangeet|mehendi|festival|festive|dussehra|karwa|janmashtami|baisakhi|bihu)\b|दिवाली|दीपावली|होली|ईद|नवरात्रि|दुर्गा|पूजा|राखी|गणेश|शादी|मेहंदी|त्योहार|उत्सव|लोहड़ी|संक्रांति/iu;

export function orderFor(content, photo, round = 0) {
  const list = photo ? ['cover', 'calm', 'blocks', 'loud', 'gallery'] : ['calm', 'loud', 'blocks'];
  if (round > 0) list.push('festive');
  const first = [];
  if (content.points.length >= 2) return ['list'];
  if (FESTIVAL.test([content.headline, content.support, ...content.details].join(' '))) first.push('festive');
  if (!photo) first.push('number'); // drops out by itself when there is no figure
  // A weak photo looks best small, so those layouts come first.
  if (photo?.problems.some((p) => p === 'small' || p === 'soft')) first.push('gallery');
  return [...new Set([...first, ...list])];
}

export const palettesFor = (photo) => ({ ...(photo && photo.strength > 0.012 ? paletteFrom(photo.angle, photo.strength) : {}), ...PALETTES });

// `round` moves on to the next colours for "More ideas".
export function makeDesigns({ content, format = 'post', photo = null, measure, round = 0, only = null, palette = null }) {
  const type = createType(measure);
  const palettes = palettesFor(photo);
  const designs = [];
  const used = new Set();
  const order = only ? [only] : orderFor(content, photo, round);
  const seed = photo ? 0 : seedOf(content.headline) % 4; // so two posts in a row do not look the same
  // Goes through the layouts again with other colours when only a few of them suit the words.
  for (let turn = 0; turn < 4 && designs.length < (only ? 1 : 4); turn += 1) for (const id of order) {
    const suits = [...(PHOTO_FIRST[id] && palettes[PHOTO_FIRST[id]] ? [PHOTO_FIRST[id]] : []), ...SUITS[id]];
    const from = round + turn + seed;
    const colours = palettes[palette] ? palette : suits.map((_, i) => suits[(from + i) % suits.length]).find((k) => !used.has(k)) ?? suits[from % suits.length];
    const scene = compose(id, { type, palette: palettes[colours], format, content, photo });
    if (!scene || checkScene(scene).length || designs.some((d) => d.id === id && d.colours === colours)) continue;
    used.add(colours);
    designs.push({ id, colours, colourName: palettes[colours].name, ...scene });
    if (turn && designs.length >= 4) break;
  }
  return designs;
}

// The rules every design must pass. Returns what is wrong, in plain words.
export function checkScene(scene) {
  const wrong = [];
  const text = scene.items.filter((i) => i.type === 'text');
  const boxes = text.map((t) => ({ ...t, x0: t.x, x1: t.x + t.w, y0: t.y - t.up, y1: t.y + t.down }));
  const { width: W, height: H } = scene;
  for (const t of boxes) {
    const need = t.size >= 48 ? 3 : 4.5;
    if (contrast(t.fill, t.on) < need) wrong.push(`"${t.text}" is hard to read on its background`);
    if (t.size < SMALLEST - 0.5) wrong.push(`"${t.text}" is too small`);
    if (t.x0 < 60 || t.x1 > W - 60 || t.y0 < 60 || t.y1 > H - 60) wrong.push(`"${t.text}" is too close to the edge`);
  }
  for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) {
    const [a, b] = [boxes[i], boxes[j]];
    if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > Math.min(a.size, b.size) * 0.12) wrong.push(`"${a.text}" and "${b.text}" touch`);
  }
  const biggest = (roles) => Math.max(0, ...text.filter((t) => roles.includes(t.role)).map((t) => t.size));
  const main = biggest(['headline', 'figure']); const rest = biggest(['detail', 'support', 'point', 'action', 'brand']);
  if (rest && main < rest * 1.4) wrong.push('Nothing stands out first');
  if (new Set(text.map((t) => t.font)).size > 4) wrong.push('Too many fonts');
  return wrong;
}

// Very weak photos look best printed in two inks, which hides noise, blur and wrong colours.
export function wantsInks({ width, height, problems }) {
  return Math.min(width, height) < 360 || (problems.includes('soft') && problems.some((p) => p !== 'soft' && p !== 'small'));
}
export function inksFor(photo, palette) {
  const paper = brightness(palette.bg) > 0.4;
  return { dark: paper ? palette.ink : palette.bg, light: paper ? palette.bg : palette.ink, low: photo.dark, high: photo.bright };
}
export { FORMATS };
