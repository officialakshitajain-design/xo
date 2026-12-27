// Plans a few simple logos from a name and what the business does. adapters/logo.js draws them.
import { PALETTES } from './design-styles.js';
import { dice, seedFrom } from './scene.js';
import { findThings } from './things.js';

const TRADES = [
  [/baker|cake|बेकरी/i, 'cupcake'], [/caf[eé]|coffee|chai|tea/i, 'hot-beverage'], [/photo|camera|wedding film/i, 'camera'], [/gym|fitness|yoga/i, 'flexed-biceps'], [/salon|parlou?r|barber|hair|tailor/i, 'scissors'],
  [/makeup|beauty|cosmetic/i, 'lipstick'], [/boutique|fashion|cloth|kapde/i, 'dress'], [/saree|sari/i, 'sari'], [/school|tuition|coaching|class|book|library/i, 'books'], [/music|band|guitar/i, 'guitar'], [/tech|software|computer|digital/i, 'laptop'],
  [/restaurant|food|kitchen|dhaba|tiffin/i, 'steaming-bowl'], [/pizza/i, 'pizza'], [/jewel|diamond|gold/i, 'gem-stone'], [/flower|florist/i, 'bouquet'], [/travel|tour/i, 'airplane'], [/farm|organic|garden|plant/i, 'sunflower'], [/pet|vet/i, 'dog'], [/shop|store|mart|dukaan|दुकान/i, 'shopping-bags'], [/real estate|property|home/i, 'house'], [/toy|kids|baby/i, 'teddy-bear'],
];
const PLAIN = /^(?:my|our|the|a|an|new|own|business|company|shop|store|brand|studio|startup|channel|page|cafe|café|bakery|salon|gym|restaurant|boutique|clinic|school|meri|mera|मेरी|मेरे|दुकान)$/i;

// { name, art, asked } from words like "for my bakery called Sweet Crumbs". `asked` is true when no real name was given.
export function readLogo(words) {
  const said = String(words ?? '').trim();
  const named = said.match(/\b(?:called|named|name is|naam)\s+["“]?(.+?)["”]?(?:\s+(?:with|in)\s.*)?$/i)?.[1];
  const rest = (named ?? said).replace(/^(?:for|of)\s+/i, '').replace(/\s+(?:with|in|using)\s+.*$/i, '').replace(/^(?:my|our|the|an?|meri|mera|mere)\s+/i, '').trim();
  const generic = !named && rest.split(/\s+/).every((w) => PLAIN.test(w));
  const found = findThings(said.toLowerCase().match(/[\p{L}\p{M}\p{N}'-]+/gu) ?? []).found[0]?.art;
  const name = rest.replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase()).slice(0, 40) || 'Your Name';
  return { name, art: found ?? TRADES.find(([re]) => re.test(said))?.[1] ?? '', asked: generic || !rest };
}
export const initials = (name) => { const w = name.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)); const first = (x) => (Intl.Segmenter ? [...new Intl.Segmenter().segment(x)][0].segment : [...x][0]); return (w.length > 1 ? first(w[0]) + first(w.at(-1)) : first(w[0] ?? 'X')).toUpperCase(); };

// Six ideas: with a picture where there is one, else with the first letters.
export function planLogos({ name, art, seed = seedFrom(name) }) {
  const roll = dice(seed);
  const colours = Object.keys(PALETTES).map((p) => [roll(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  const shapes = art ? ['badge', 'side', 'stamp', 'letters', 'tile', 'seal'] : ['letters', 'badge', 'stamp', 'side', 'tile', 'seal'];
  const fonts = ['wide', 'serif', 'strong', 'poster', 'festive', 'serif'];
  return shapes.map((shape, i) => ({ shape, name, art: shape === 'letters' ? '' : art, letters: initials(name), font: /[\u0900-\u097f]/.test(name) ? 'serif' : fonts[i], palette: PALETTES[colours[i]] }));
}
