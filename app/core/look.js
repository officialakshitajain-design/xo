// Colour grading: turns plain words into a look, and a look into a colour table.
// The same table is used for photos, video and the preview, so all three match.

export const SLIDERS = {
  light: 'Light', contrast: 'Contrast', highlights: 'Highlights', shadows: 'Shadows',
  warmth: 'Warmth', tint: 'Pink or green', colour: 'Colour', teal: 'Teal and orange', fade: 'Fade',
};
const KEYS = Object.keys(SLIDERS);
const limit = (v, low, high) => Math.min(high, Math.max(low, v));

export const LOOKS = {
  cinematic: { name: 'Cinematic', set: { contrast: 25, teal: 50, fade: 8, colour: -6, light: -4 } },
  golden: { name: 'Golden hour', set: { warmth: 32, light: 8, highlights: -15, shadows: 12, colour: 10 } },
  airy: { name: 'Bright and airy', set: { light: 24, contrast: -10, shadows: 28, highlights: -10, fade: 8, colour: -4 } },
  moody: { name: 'Moody', set: { light: -20, contrast: 22, colour: -25, teal: 22, fade: 12 } },
  vintage: { name: 'Vintage', set: { fade: 45, warmth: 24, contrast: -6, colour: -20, tint: 6 } },
  vibrant: { name: 'Vibrant', set: { colour: 28, contrast: 14, shadows: 6 } },
  pastel: { name: 'Soft pastel', set: { light: 14, contrast: -20, colour: -18, fade: 18, tint: 12 } },
  neon: { name: 'Neon night', set: { teal: 60, contrast: 30, light: -6, tint: 22, warmth: -12, colour: 18 } },
  mono: { name: 'Black and white', set: { colour: -100, contrast: 28 } },
};

// Keeps only known numbers in range, so a restored backup cannot bring in anything odd.
export function cleanRecipe(raw = {}) {
  const recipe = { strength: Number.isFinite(raw.strength) ? limit(raw.strength, 0, 100) : 100 };
  for (const k of KEYS) recipe[k] = Number.isFinite(raw[k]) ? Math.round(limit(raw[k], k === 'fade' ? 0 : -100, 100)) : 0;
  const m = raw.match;
  if ([m?.mean, m?.spread].every((l) => Array.isArray(l) && l.length === 3 && l.every(Number.isFinite))) recipe.match = { mean: [...m.mean], spread: [...m.spread] };
  return recipe;
}
export const isNeutral = (r) => r.strength === 0 || (!r.match && KEYS.every((k) => !r[k]));

// ---------- colour maths ----------

export const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const toScreen = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const brightness = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// Oklab: a colour space where equal steps look equal. Used to copy another picture's colours.
export function toLab(r, g, b) {
  const [x, y, z] = [r, g, b].map(toLinear);
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z);
  const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z);
  const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function labToLinear(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
export const fromLab = (L, a, b) => labToLinear(L, a, b).map((v) => toScreen(limit(v, 0, 1)));

// Facts about a picture's colours. `pixels` is RGBA, 0 to 255.
export function measure(pixels) {
  const step = 4 * Math.max(1, Math.floor(pixels.length / 4 / 20000));
  const sum = [0, 0, 0];
  const squares = [0, 0, 0];
  const average = [0, 0, 0];
  const lights = [];
  for (let i = 0; i < pixels.length; i += step) {
    if (pixels[i + 3] < 128) continue;
    const rgb = [pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255];
    toLab(...rgb).forEach((v, k) => { sum[k] += v; squares[k] += v * v; });
    rgb.forEach((v, k) => { average[k] += toLinear(v); });
    lights.push(brightness(...rgb));
  }
  const n = lights.length || 1;
  lights.sort((a, b) => a - b);
  const at = (p) => lights[Math.floor(p * (lights.length - 1))] ?? 0.5;
  const mean = sum.map((v) => v / n);
  return { mean, spread: squares.map((v, k) => Math.sqrt(Math.max(0, v / n - mean[k] ** 2))), average: average.map((v) => v / n), dark: at(0.01), middle: at(0.5), bright: at(0.99) };
}

// Gentle corrections for a picture that is too dark, flat or tinted.
export function autoFix(facts) {
  const { average: [r, g, b], dark, middle, bright } = facts;
  // A picture may be meant to be warm or dark, so this goes only part of the way.
  const balance = r > 0.002 && b > 0.002 ? Math.log2(b / r) / 1.6 : 0;
  const green = g > 0.002 ? Math.log2(g / Math.sqrt(Math.max(r * b, 1e-6))) / 0.5 : 0;
  return {
    light: Math.round(limit((0.45 - middle) * 110, -30, 45)),
    contrast: Math.round(limit((0.85 - (bright - dark)) * 70, 0, 35)),
    warmth: Math.round(limit(balance * 32, -35, 35)),
    tint: Math.round(limit(green * 20, -20, 20)),
    colour: 8,
  };
}

// One colour through the look. Values are 0 to 1.
export function gradeColour(recipe, r, g, b, facts = null) {
  const before = [r, g, b];
  let c = before;
  if (recipe.match && facts) {
    const lab = toLab(...c).map((v, k) => {
      const ratio = limit(recipe.match.spread[k] / Math.max(facts.spread[k], 0.004), 0.6, 1.7);
      const moved = (v - facts.mean[k]) * ratio + recipe.match.mean[k];
      return v + (moved - v) * (k === 0 ? 0.6 : 0.85); // brightness follows less, so faces stay readable
    });
    // Pure black and white stay close to neutral.
    const keep = Math.min(1, lab[0] * 5, Math.max(0, 1.05 - lab[0]) * 5);
    c = fromLab(limit(lab[0], 0, 1), lab[1] * keep, lab[2] * keep);
  }
  const p = Object.fromEntries(KEYS.map((k) => [k, recipe[k] / 100]));

  if (p.warmth || p.tint || p.light < 0) {
    const gain = [2 ** (p.warmth * 0.8), 2 ** (-p.tint * 0.5), 2 ** (-p.warmth * 0.8)];
    const level = 2 ** (Math.min(0, p.light) * 1.6) / brightness(...gain);
    c = c.map((v, k) => toScreen(limit(toLinear(v) * gain[k] * level, 0, 1)));
  }
  if (p.light > 0) c = c.map((v) => 1 - (1 - v) ** (2 ** (p.light * 1.1))); // bends towards white instead of cutting off
  if (p.contrast > 0) c = c.map((v) => (v < 0.5 ? 0.5 * (2 * v) ** (1 + p.contrast) : 1 - 0.5 * (2 - 2 * v) ** (1 + p.contrast)));
  if (p.contrast < 0) c = c.map((v) => v - p.contrast * 0.5 * (0.5 - v));

  if (p.highlights || p.shadows) {
    const l = brightness(...c);
    const ratio = 1 + 0.9 * (p.highlights * l * (1 - l) + p.shadows * (1 - l) ** 2);
    c = c.map((v) => v * ratio);
  }
  if (p.colour) {
    const l = brightness(...c);
    const already = Math.max(...c) - Math.min(...c);
    const f = p.colour < 0 ? 1 + p.colour : 1 + p.colour * (1 - 0.6 * limit(already, 0, 1)); // strong colours get less
    c = c.map((v) => l + (v - l) * f);
  }
  if (p.teal) {
    const l = limit(brightness(...c), 0, 1);
    const low = p.teal * (1 - l) ** 2 * Math.min(1, l * 6);
    const high = p.teal * l * l * Math.min(1, (1 - l) * 6);
    c = [c[0] - 0.14 * low + 0.12 * high, c[1] + 0.03 * low + 0.02 * high, c[2] + 0.12 * low - 0.14 * high];
  }
  if (p.fade) c = c.map((v) => 0.16 * p.fade + v * (1 - 0.2 * p.fade));
  const s = recipe.strength / 100;
  return c.map((v, k) => limit(before[k] + (v - before[k]) * s, 0, 1));
}

export const TABLE_SIZE = 33;

// Every colour's result on a 33-step grid, as RGBA. Red changes fastest.
export function buildTable(recipe, facts = null, size = TABLE_SIZE) {
  const table = new Uint8Array(size ** 3 * 4);
  let i = 0;
  for (let b = 0; b < size; b += 1) for (let g = 0; g < size; g += 1) for (let r = 0; r < size; r += 1) {
    const c = gradeColour(recipe, r / (size - 1), g / (size - 1), b / (size - 1), facts);
    table[i] = Math.round(c[0] * 255); table[i + 1] = Math.round(c[1] * 255); table[i + 2] = Math.round(c[2] * 255); table[i + 3] = 255;
    i += 4;
  }
  return table;
}

// Applies the table to RGBA pixels in place, blending between the nearest grid colours.
export function applyTable(pixels, table, size = TABLE_SIZE) {
  const cell = new Uint8Array(256);
  const part = new Float32Array(256);
  for (let v = 0; v < 256; v += 1) {
    const at = (v / 255) * (size - 1);
    cell[v] = Math.min(size - 2, Math.floor(at));
    part[v] = at - cell[v];
  }
  const R = 4; const G = size * 4; const B = size * size * 4;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i]; const g = pixels[i + 1]; const b = pixels[i + 2];
    const x = part[r]; const y = part[g]; const z = part[b];
    const o = cell[r] * R + cell[g] * G + cell[b] * B;
    for (let k = 0; k < 3; k += 1) {
      const q = o + k;
      const a0 = table[q] + (table[q + R] - table[q]) * x;
      const a1 = table[q + G] + (table[q + G + R] - table[q + G]) * x;
      const a2 = table[q + B] + (table[q + B + R] - table[q + B]) * x;
      const a3 = table[q + B + G] + (table[q + B + G + R] - table[q + B + G]) * x;
      const c0 = a0 + (a1 - a0) * y;
      pixels[i + k] = c0 + (a2 + (a3 - a2) * y - c0) * z; // the pixel array rounds
    }
  }
  return pixels;
}

// ---------- plain words ----------

const LOOK_WORDS = [
  ['airy', /\b(?:bright (?:and|&|aur) airy|airy|light (?:and|&) airy|fresh)\b/],
  ['moody', /\b(?:dark (?:and|&) moody|moody|dramatic|gloomy)\b/],
  ['mono', /\b(?:black (?:and|&|n) white|b ?& ?w|bw|mono(?:chrome)?|gr[ae]yscale|noir)\b/],
  ['pastel', /\b(?:(?:soft )?pastels?|dreamy)\b/],
  ['cinematic', /\b(?:cinematic|cinema|movie|filmy|film look|teal (?:and|&) orange)\b/],
  ['golden', /\b(?:golden(?: hour)?|sunset|sunrise|sunny|sunkissed)\b/],
  ['vintage', /\b(?:vintage|retro|old school|purana|nostalgic|(?:old )?film)\b/],
  ['neon', /\b(?:neon(?: night)?|cyberpunk|night city)\b/],
  ['vibrant', /\b(?:vibrant|vivid|lively|poppy)\b/],
];
// The size is what one plain request, such as "warmer", changes.
const CHANGE_WORDS = [
  ['shadows', 25, /\b(?:shadows?|dark (?:parts?|areas?))\b/, /\b(?:dark\w*|deep\w*)\b/],
  ['highlights', 25, /\b(?:highlights?|bright (?:parts?|areas?)|sky)\b/, /\b(?:dark\w*|recover|dim\w*|tone down)\b/],
  ['contrast', 20, /\b(?:contrast\w*|punch\w*|pop|crisp)\b/], ['contrast', -18, /\b(?:flat\w*|soft\w*)\b/],
  ['fade', 25, /\b(?:fade\w*|matte)\b/],
  ['colour', 25, /\b(?:colou?rs?|colou?rful|saturat\w+|rang|rangeen)\b/], ['colour', -25, /\b(?:muted|desaturat\w+|dull|washed out)\b/],
  ['warmth', 25, /\b(?:warm\w*|garam|yellow\w*|orange)\b/], ['warmth', -25, /\b(?:cool\w*|cold\w*|thand[aie]|blue\w*|bluish)\b/],
  ['tint', 22, /\b(?:pink\w*|magenta|rosy|purple)\b/], ['tint', -22, /\b(?:green\w*)\b/],
  ['light', 22, /\b(?:bright\w*|light\w*|exposure|roshni|ujala)\b/], ['light', -22, /\b(?:dark\w*|dim\w*|andhera)\b/],
];
const LESS = /\b(?:less|reduce|lower|remove|no|not|without|kam|hata\w*|decrease|drop|take out|too|so)\b/;
const MUCH = /\b(?:very|much|lot|really|super|way|bahut|zyada|strong\w*|extra)\b/;
const LITTLE = /\b(?:little|slight\w*|bit|subtle|thod[aie]|halk[aie]|touch|gentle|gently|tad)\b/;
const AUTO = /\b(?:auto|fix|improve|enhance|correct|better|best|theek|acch?[aie]|sundar|beautiful|professional|natural)\b/;

// Reads words such as "warm and cinematic, a bit brighter" on top of the current look.
export function readLook(text, current = {}, { saved = [], facts = null } = {}) {
  let rest = ` ${String(text).toLowerCase()} `.replace(/colou?r[- ]?(?:grad|correct)\w*/g, ' ');
  let recipe = cleanRecipe(current);
  const understood = [];
  const start = (set, name) => { recipe = cleanRecipe(set); understood.push(name); };

  const mine = saved.filter((s) => s.text && rest.includes(` ${s.text.toLowerCase()} `)).sort((a, b) => b.text.length - a.text.length)[0];
  if (mine) { start(mine.recipe, mine.text); rest = rest.replace(mine.text.toLowerCase(), ' '); }
  if (/\b(?:reset|original|start over|undo all)\b/.test(rest)) return { recipe: cleanRecipe(), understood: ['back to the original'] };

  for (const [id, re] of mine ? [] : LOOK_WORDS) {
    const hit = rest.match(re);
    if (!hit) continue;
    const near = rest.slice(Math.max(0, hit.index - 22), hit.index);
    if (/\b(?:not|no|without)\b[^,.]*$/.test(near)) continue;
    start(LOOKS[id].set, LOOKS[id].name.toLowerCase());
    if (LITTLE.test(near) || /\bless\b/.test(near)) recipe.strength = 60;
    rest = rest.replace(re, ' ');
    break;
  }
  if (facts && AUTO.test(rest) && !understood.length) {
    start({ ...autoFix(facts) }, 'light and colours corrected');
    rest = rest.replace(AUTO, ' ');
  }
  for (const part of rest.split(/,|\.|;|\b(?:and|but|with|aur|also|lekin|plus)\b/)) {
    const hit = CHANGE_WORDS.find(([, , re]) => re.test(part));
    if (!hit) continue;
    const [key, size, , down] = hit;
    let way = LESS.test(part) || down?.test(part) ? -1 : 1;
    if (/\b(?:less|too) (?:dark|bright)\w* (?:shadows?|highlights?)/.test(part)) way = /dark/.test(part) ? 1 : -1;
    // "Thoda kam" and "not too much" are still small steps.
    const much = LITTLE.test(part) ? 0.5 : MUCH.test(part) && way > 0 ? 1.6 : 1;
    const change = Math.round(size * way * much);
    recipe = cleanRecipe({ ...recipe, [key]: recipe[key] + change });
    understood.push(`${change > 0 ? 'more' : 'less'} ${SLIDERS[key].toLowerCase()}`.replace('more pink or green', 'more pink').replace('less pink or green', 'more green').replace('less warmth', 'cooler').replace('more warmth', 'warmer').replace('more light', 'brighter').replace('less light', 'darker'));
  }
  return { recipe, understood };
}
