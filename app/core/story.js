// Plans a short video: the shots, the words on them and the mood of the music. It never invents a fact:
// words come from the person, or are a plain greeting for the day they named.
import { readScene, seedFrom } from './scene.js';

const cap = (s) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
const NAMES = /\b(?:for|to)\s+(\p{Lu}[\p{L}'-]*(?:\s+\p{Lu}[\p{L}'-]*)?)/u;

// For each occasion: what is seen, and a greeting. NAME is filled in when the person gave one.
const DAYS = [
  [/\b(?:raksha ?bandhan|rakhi)\b|रक्षा ?बंधन|राखी/iu, 'happy', { looks: ['a gift', 'a couple in the garden', 'a house in the village at sunset', 'flowers in the garden'], en: ['Happy Raksha Bandhan{, NAME}!', 'One thread, a lifetime of care', 'Here is to every fight and every laugh', 'Happy Rakhi'], hi: ['रक्षाबंधन की शुभकामनाएँ{, NAME}!', 'एक धागा, उम्र भर का साथ', 'हर झगड़ा, हर हँसी यादगार', 'शुभ रक्षाबंधन'] }],
  [/\b(?:independence day|republic day|15 august|26 january|swatantrata)\b|स्वतंत्रता दिवस|गणतंत्र दिवस/iu, 'festive', { looks: ['birds over the mountains at dawn', 'three kites over the village', 'the city in the morning', 'peacock in the garden'], en: ['Happy {NATION}{, NAME}!', 'With pride in our past', 'And hope for tomorrow', 'Jai Hind'], hi: ['{NATION} की शुभकामनाएँ{, NAME}!', 'अपने अतीत पर गर्व', 'और कल के लिए उम्मीद', 'जय हिन्द'] }],
  [/\b(?:mother'?s day|father'?s day)\b/iu, 'calm', { looks: ['roses in the garden', 'a house in the garden at sunset', 'a heart', 'two birds over the lake at sunset'], en: ['Happy {PARENT}{, NAME}!', 'For every small thing you do', 'Thank you for all of it', 'With love'], hi: ['{PARENT}{, NAME}!', 'हर छोटी बात के लिए', 'दिल से शुक्रिया', 'ढेर सारा प्यार'] }],
  [/\b(?:birthday|bday|janamdin|janmdin)\b|जन्मदिन/iu, 'happy', { looks: ['balloons in the garden', 'a birthday cake', 'balloons at sunset over the hills', 'a gift'], en: ['Happy Birthday{, NAME}!', 'Another year, another adventure', 'Wishing you a year full of joy', 'Have a wonderful day{, NAME}'], hi: ['जन्मदिन मुबारक{, NAME}!', 'खूब हँसो, खूब मुस्कुराओ', 'हर दिन खुशियों से भरा हो', 'आपका दिन शुभ हो'] }],
  [/\b(?:diwali|deepavali|deepawali)\b|दिवाली|दीपावली/iu, 'festive', { looks: ['three diyas and a temple at night', 'houses at night with stars', 'five diyas by the lake at night', 'three lanterns over the village at night'], en: ['Happy Diwali{, NAME}!', 'May your home shine with light', 'And your days with joy', 'Shubh Deepavali'], hi: ['दिवाली की शुभकामनाएँ{, NAME}!', 'आपका घर रोशनी से जगमगाए', 'हर दिन खुशियाँ लाए', 'शुभ दीपावली'] }],
  [/\b(?:holi)\b|होली/iu, 'festive', { looks: ['a woman dancing in the garden with butterflies', 'a party', 'balloons over the village', 'flowers in the meadow'], en: ['Happy Holi{, NAME}!', 'A day full of colour', 'Play, laugh and dance', 'Wishing you a bright Holi'], hi: ['होली की शुभकामनाएँ{, NAME}!', 'रंगों से भरा दिन', 'खेलो, हँसो और नाचो', 'होली मुबारक'] }],
  [/\b(?:christmas|xmas)\b|क्रिसमस/iu, 'happy', { looks: ['christmas tree and house in the snow at night', 'a gift', 'santa in the snow', 'a snowman in the snow'], en: ['Merry Christmas{, NAME}!', 'Warm lights and good company', 'Wishing you peace and joy', 'Merry Christmas'], hi: ['क्रिसमस की शुभकामनाएँ{, NAME}!', 'खुशियों की रोशनी', 'आपके घर सुख और शांति हो', 'मेरी क्रिसमस'] }],
  [/\bnew ?year\b|नया साल|नव वर्ष/iu, 'happy', { looks: ['the city at night', 'a party', 'sunrise over the mountains', 'balloons at dawn over the sea'], en: ['Happy New Year{, NAME}!', 'New days, new beginnings', 'Wishing you health and joy', 'Happy New Year!'], hi: ['नया साल मुबारक{, NAME}!', 'नए दिन, नई शुरुआत', 'आप स्वस्थ और खुश रहें', 'नव वर्ष की शुभकामनाएँ'] }],
  [/\b(?:eid|ramadan|ramzan)\b|ईद/iu, 'calm', { looks: ['a mosque at night with stars', 'three lanterns at night', 'houses at night', 'a mosque at sunset'], en: ['Eid Mubarak{, NAME}!', 'Peace in every home', 'Joy in every heart', 'Eid Mubarak'], hi: ['ईद मुबारक{, NAME}!', 'हर घर में सुकून', 'हर दिल में खुशी', 'ईद मुबारक'] }],
  [/\b(?:anniversary|valentine\w*|wedding|shaadi)\b|शादी|सालगिरह/iu, 'calm', { looks: ['a couple in the garden at sunset', 'roses in the garden', 'a heart', 'two birds over the lake at sunset'], en: ['Happy {DAY}{, NAME}!', 'Two hearts, one story', 'Here is to many more days together', 'With love'], hi: ['{DAY} मुबारक{, NAME}!', 'दो दिल, एक कहानी', 'यूँ ही साथ रहे', 'ढेर सारा प्यार'] }],
  [/\bgood morning\b|\bsuprabhat\b|सुप्रभात|शुभ प्रभात/iu, 'calm', { looks: ['sunrise over the mountains with birds', 'tulips in the garden in the morning', 'a cup of tea'], en: ['Good morning{, NAME}!', 'A new day is here', 'Make it a good one'], hi: ['सुप्रभात{, NAME}!', 'नया दिन आया है', 'आपका दिन शुभ हो'] }],
  [/\bgood night\b|\bshubh ratri\b|शुभ रात्रि/iu, 'calm', { looks: ['the moon over the mountains at night', 'a house at night', 'stars over the lake at night'], en: ['Good night{, NAME}', 'Rest well', 'Sweet dreams'], hi: ['शुभ रात्रि{, NAME}', 'आराम से सोइए', 'मीठे सपने'] }],
];
const OCCASION = { wedding: 'Wedding', anniversary: 'Anniversary', shaadi: 'Wedding', valentine: "Valentine's Day" };
export const MOODS = { happy: 'Happy', calm: 'Calm', festive: 'Festive', none: 'No music' };
export const SHOT = 3.4; // seconds
export const MOST_SHOTS = 12;
export const VOICE_IN = 0.3; // seconds of a shot before the voice starts

// Words that promise or sell something belong on the screen as they were written, not turned into a landscape.
const OFFER = /\b(?:\d+\s?%|off|sale|discount|offer|open(?:ing)?|launch\w*|now|free|new|₹|rs\.?)\b|₹|%/iu;

// Makes every shot last as long as the voice needs for its words. `lengths` has the seconds spoken over each shot.
export function fitToVoice(story, lengths) {
  let at = 0;
  const shots = story.shots.map((shot, i) => {
    const length = Math.max(lengths[i] ? 1.8 : 1.2, lengths[i] ? lengths[i] + VOICE_IN + 0.45 : Math.min(shot.length, 2.4));
    const next = { ...shot, at, length };
    at += length;
    return next;
  });
  return { ...story, shots, total: at };
}

export function planStory({ about = '', words: full = about, lines = null, photos = 0, seed = null } = {}) {
  const said = String(about).trim().replace(/^(?:saying|that says)\s.*$/i, '');
  const start = seed ?? seedFrom(said || 'xo');
  const hindi = /[\u0900-\u097f]/.test(said);
  const own = lines?.map((l) => l.trim()).filter(Boolean) ?? null;
  const quoted = full.match(/(?:saying|that says|with (?:the )?(?:text|words))\s+["“]?(.+?)["”]?$/i)?.[1];
  const day = DAYS.find(([re]) => re.test(full));
  let mood = 'calm';
  let looks = [];
  let words = [];
  let missing = [];
  if (day && !quoted) {
    const [, tune, set] = day;
    mood = tune;
    looks = set.looks;
    const kin = full.match(/\b(?:for|to)\s+(?:my\s+)?(mom|mum|mummy|maa|papa|dad|bhai|didi|dadi|dada|nani|nana)\b/i)?.[1];
    const name = full.match(NAMES)?.[1] ?? (kin ? cap(kin.toLowerCase()) : '');
    const which = Object.keys(OCCASION).find((k) => said.toLowerCase().includes(k));
    words = set[hindi ? 'hi' : 'en'].map((l) => l.replace('{NATION}', /republic|26 jan|गणतंत्र/i.test(full) ? (hindi ? 'गणतंत्र दिवस' : 'Republic Day') : hindi ? 'स्वतंत्रता दिवस' : 'Independence Day').replace('{PARENT}', /father/i.test(full) ? "Father's Day" : "Mother's Day").replace('{DAY}', hindi ? (which === 'anniversary' || /सालगिरह/.test(said) ? 'सालगिरह' : 'शादी') : OCCASION[which] ?? 'day').replace(/\{, NAME\}/, name ? `, ${name}` : ''));
  } else {
    const scene = readScene(quoted ? '' : said, { seed: start });
    const base = scene.surprise ? 'a sailboat on the sea at sunset with birds' : said;
    if (quoted) { words = splitWords(quoted); looks = [base, 'birds over the hills in the morning', 'the garden with butterflies']; mood = 'happy'; } else if (OFFER.test(said)) { words = splitWords(cap(said.replace(/^(?:my|our)\s+/i, 'Our ').replace(/^(?:a|an)\s+/i, ''))); looks = [base]; mood = 'happy'; } else { looks = [base, base, base]; words = []; missing = scene.missing; mood = scene.time === 'day' && scene.things.length ? 'happy' : 'calm'; }
  }
  if (own) words = own.slice(0, MOST_SHOTS);
  const count = Math.max(1, photos ? Math.max(photos, words.length) : Math.max(words.length, words.length ? 0 : looks.length));
  const shots = Array.from({ length: Math.min(MOST_SHOTS, count) }, (_, i) => ({
    words: words[i] ?? '', look: looks[i % looks.length], photo: photos ? i % photos : -1,
    // The same place seen three ways: whole, closer, and drifting on.
    move: ['in', 'right', 'out', 'left'][i % 4], close: !day && !photos && looks.length > 1 ? [1, 1.32, 1.12][i % 3] : 1,
    seed: day || photos ? start + i : start, length: SHOT + Math.min(1.6, Math.max(0, (words[i]?.length ?? 0) - 40) / 30),
  }));
  if (shots.length === 1) shots[0].length = 6;
  // "A 20 second video": the same shots, held longer or shorter, within what still reads well.
  const wish = Number(full.match(/\b(\d{1,3})[- ]?(?:sec(?:ond)?s?|s)\b|(\d{1,3})\s*सेकंड/i)?.slice(1).find(Boolean));
  if (wish) for (const shot of shots) shot.length = Math.min(8, Math.max(1.8, Math.min(60, wish) / shots.length));
  let at = 0;
  for (const shot of shots) { shot.at = at; at += shot.length; }
  return { shots, total: at, mood, missing, title: cap(said) || 'My video', words, seed: start };
}
function splitWords(text) {
  const parts = text.split(/\s*(?:[.!?;\n]|,(?!\d))\s*/).map((p) => p.trim()).filter(Boolean);
  return parts.flatMap((p) => (p.split(/\s+/).length <= 9 ? [p] : chunk(p.split(/\s+/), 7))).map(cap).slice(0, MOST_SHOTS);
}
const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n).join(' '));
