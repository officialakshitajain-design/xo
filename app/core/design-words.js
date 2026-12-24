// Turns the person's own words into the parts of a graphic: main words, a supporting line,
// details, what to do, and the one figure worth showing large. It never invents a fact.

const tidy = (s) => String(s ?? '').replace(/[ \t]+/g, ' ').replace(/^[\s,.;:|–-]+|[\s,;:|–-]+$/g, '').trim();
export const LIMITS = { headline: 160, support: 240, detail: 90, details: 4, point: 110, points: 6, action: 50, brand: 50 };

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)';
const DAY = '\\d{1,2}(?:st|nd|rd|th)?';
const DATE = new RegExp(`(?:(?:from|on|between)\\s+)?((?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\\s+)?${DAY}(?:\\s*${MONTH})?(?:\\s*(?:-|–|to|and|se|से)\\s*${DAY})?\\s*${MONTH}(?:\\s+20\\d\\d)?|${MONTH}\\s+${DAY}(?!\\d)(?:\\s*(?:-|–|to)\\s*${DAY})?)(?:\\s+(?:tak|तक|ko|को))?`, 'iu');
const TIME = /(?:(?:at|from)\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?(?:\s*(?:-|–|to)\s*\d{1,2}(?::\d{2})?)?\s*(?:am|pm)|(?:सुबह|शाम|दोपहर|रात)\s+\d{1,2}(?::\d{2})?\s*बजे)(?![\p{L}\d])/iu;
const PERCENT = /(?:(up ?to|flat|get|minimum)\s+)?(\d{1,2}(?:\.\d+)?\s?%)(?:\s*(off|discount|छूट|की छूट|ki chh?oot))?/iu;
const PRICE = /(?:(from|only|just|at|starting at|sirf|सिर्फ|केवल)\s+)?((?:₹|rs\.?|inr)\s?\d[\d,]*(?:\.\d+)?(?:\s?\/-)?)(?:\s*(onwards|only|each|per \w+|में|mein))?/iu;
const HANDLE = /(?:^|\s)(@[\w.]{2,30})\b/u;
const LINK = /\b((?:https?:\/\/|www\.)\S+|[a-z0-9-]+\.(?:com|in|org|co|shop|store|studio)(?:\/\S*)?)\b/iu;
const PHONE = /(\+?\d[\d ]{8,13}\d)/u;
const ACTION = /^(?:(?:book|order|shop|call|visit|join|register|sign up|dm|message|whatsapp|follow|save|buy|reserve|apply|swipe|tap|learn|download|get yours)\b.*|(?:.+\s)?(?:बुक करें|ऑर्डर करें|खरीदें|जुड़ें|संपर्क करें))$/iu;

const WHAT = '(?:instagram|insta|social media|whatsapp)?\\s*(?:post|poster|graphic|design|banner|flyer|story|invite|invitation|creative|carousel|card|announcement|quote)s?';
const ASK = new RegExp(`^(?:(?:hey |ok )?xo[, ]+)?(?:(?:please|can you|could you|will you|i want|i need|let me|help me|zara|mujhe)\\s+)*(?:(?:make|create|design|build|draw|prepare|to make|to design)\\s+)?(?:me\\s+)?(?:(?:an?|the|my|some)\\s+)?(?:(?:nice|premium|good|beautiful|simple|new|luxury|professional|modern|elegant|premium-looking)[\\s,]+(?:looking\\s+)?)*${WHAT}\\b\\s*(?:(?:for|about|on|of|that says|which says|saying|with|to announce|announcing|ke liye)\\b|[:,-])?\\s*`, 'iu');
const ASK_HINDI = new RegExp(`\\s*(?:ka|ke liye|के लिए|का|ki|की)?\\s*(?:ek\\s+|एक\\s+)?(?:${WHAT}|पोस्टर|पोस्ट|ग्राफिक)\\s+(?:bana ?do|banao|bana de|banana hai|chahiye|बनाओ|बना दो|चाहिए)[.!।]*$`, 'iu');

const squash = (s) => tidy(s).replace(/\s+([,.!?])/g, '$1');

// Pulls one kind of fact out of a sentence and closes the gap it leaves.
function take(state, pattern, build = (m) => tidy(m[1])) {
  const m = state.rest.match(pattern);
  if (!m) return '';
  state.rest = squash(`${state.rest.slice(0, m.index)} ${state.rest.slice(m.index + m[0].length)}`);
  return build(m);
}
const firstUp = (s) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

// `text` is a sentence from the chat, or several lines of finished words.
export function readBrief(text) {
  const empty = { headline: '', support: '', details: [], points: [], action: '', brand: '', format: '' };
  const whole = String(text ?? '').trim();
  const format = /\b(?:story|stories|reel cover)\b/i.test(whole) ? 'story' : /\bsquare\b/i.test(whole) ? 'square' : '';
  let body = whole.replace(ASK_HINDI, '');
  body = body.replace(ASK, '').trim();
  if (!body) return { ...empty, format };

  const lines = body.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1) return cleanContent({ ...fromLines(lines), format });

  const quoted = body.match(/["“]([^"”]{2,160})["”]/);
  const state = { rest: quoted ? body.replace(quoted[0], ' ') : body };
  const brand = take(state, HANDLE) || '';
  const details = [take(state, DATE), take(state, TIME), take(state, LINK), take(state, PHONE)];
  // A place is what follows "at" once dates, times and prices are gone.
  const offer = state.rest.match(PERCENT) || state.rest.match(PRICE);
  const place = take(state, /\s(?:at|in|venue:?|located at)\s+((?:the\s+)?[\p{Lu}\p{Lo}\d][^,.]*(?:,\s*\p{Lu}[^,.]*)?)$/u);
  if (place) details.splice(2, 0, place);
  let headline = quoted ? quoted[1] : state.rest;
  let support = quoted ? tidy(state.rest.replace(/^(?:saying|with|by|for|that says)\b/i, '')) : '';
  const parts = headline.match(/^(.{8,}?)[,.:;]\s+(.{4,})$/su);
  if (!quoted && parts) { headline = parts[1]; support = parts[2]; }
  if (!headline && offer) headline = offer[0];
  let action = '';
  if (ACTION.test(support)) { action = support; support = ''; }
  return cleanContent({ headline: firstUp(headline.replace(/^(?:a|an|my|our|the)\s+(?=\p{Ll})/iu, '')), support: firstUp(support), details, points: [], action: firstUp(action), brand, format });
}

function fromLines(lines) {
  const out = { headline: '', support: '', details: [], points: [], action: '', brand: '' };
  for (const line of lines) {
    const point = line.match(/^(?:[-•*]|\d{1,2}[.)])\s*(.+)$/u);
    if (point) out.points.push(point[1]);
    else if (!out.headline) out.headline = line;
    else if (/^@[\w.]+$/.test(line)) out.brand = line;
    else if (ACTION.test(line)) out.action ||= line;
    else if (line.length < 60 && [DATE, TIME, PRICE, PHONE, LINK].some((r) => r.test(line))) out.details.push(line);
    else if (!out.support) out.support = line;
    else out.details.push(line);
  }
  return out;
}

const cut = (s, max) => { const t = tidy(s); return t.length <= max ? t : `${t.slice(0, max).replace(/\s+\S*$/u, '')}`; };
export function cleanContent(c) {
  const list = (v, max, each) => (Array.isArray(v) ? v : String(v ?? '').split('\n')).map((x) => cut(x, each)).filter(Boolean).slice(0, max);
  return {
    headline: cut(c.headline, LIMITS.headline), support: cut(c.support, LIMITS.support),
    details: list(c.details, LIMITS.details, LIMITS.detail), points: list(c.points, LIMITS.points, LIMITS.point),
    action: cut(c.action, LIMITS.action), brand: cut(c.brand, LIMITS.brand), format: ['post', 'square', 'story'].includes(c.format) ? c.format : 'post',
  };
}
// Says what did not fit, so nothing is dropped without a word.
export function tooLong(c) {
  const words = [];
  for (const [key, label] of [['headline', 'The main words'], ['support', 'The supporting line'], ['action', 'What to do'], ['brand', 'Your name']]) if (tidy(c[key]).length > LIMITS[key]) words.push(`${label} can have up to ${LIMITS[key]} letters.`);
  const rows = (v) => (Array.isArray(v) ? v : String(v ?? '').split('\n')).filter((x) => tidy(x));
  if (rows(c.details).length > LIMITS.details || rows(c.details).some((d) => tidy(d).length > LIMITS.detail)) words.push(`Use up to ${LIMITS.details} details of ${LIMITS.detail} letters each.`);
  if (rows(c.points).length > LIMITS.points || rows(c.points).some((d) => tidy(d).length > LIMITS.point)) words.push(`Use up to ${LIMITS.points} points of ${LIMITS.point} letters each.`);
  return words;
}

// The one figure worth showing very large: a discount, else a price, else a day.
// Returns the same words without it, so nothing is said twice.
export function readFigure(content) {
  const places = [['headline', content.headline], ['support', content.support], ...content.details.map((d, i) => [i, d])];
  for (const pattern of [PERCENT, PRICE]) {
    for (const [where, text] of places) {
      const m = text.match(pattern);
      if (!m) continue;
      const big = m[2].replace(/\s+/g, '').replace(/^(?:rs\.?|inr)/i, '₹').replace(/\/-$/, '');
      const small = [m[1], m[3]].map((s) => tidy(s));
      // In the main words the figure keeps its place: "Flat / 40% / off winter kurtas".
      if (where === 'headline') {
        const lead = tidy(`${text.slice(0, m.index)} ${m[1] ?? ''}`);
        const next = squash(`${m[3] ?? ''} ${text.slice(m.index + m[0].length)}`);
        if (!lead && next.length < 5) return null; // the headline is already only the figure
        return { big, before: '', after: '', lead, next, rest: { ...content, headline: '' } };
      }
      if (text.length > 60) continue; // a figure inside a paragraph stays in its paragraph
      return { big, before: tidy(`${text.slice(0, m.index)} ${small[0]}`), after: squash(`${small[1]} ${text.slice(m.index + m[0].length)}`), rest: without(content, where, '') };
    }
  }
  for (const [where, text] of places) {
    const m = where !== 'support' && text.match(new RegExp(`^(\\p{L}+day,?\\s+)?(${DAY}(?:\\s*(?:-|–|to)\\s*${DAY})?)\\s*(${MONTH})(.*)$`, 'iu'));
    if (m && where !== 'headline') return { big: m[2].replace(/(?:st|nd|rd|th)/gi, '').replace(/\s*(?:-|–|to)\s*/i, '–'), before: tidy(m[1]), after: m[3], date: true, rest: without(content, where, tidy(m[4])) };
  }
  return null;
}
function without(content, where, rest) {
  if (typeof where === 'string') return { ...content, [where]: rest };
  return { ...content, details: content.details.map((d, i) => (i === where ? rest : d)).filter(Boolean) };
}

export const isHindi = (s) => /[\u0900-\u097f]/.test(s);
// Scripts XO carries no design fonts for. The device's own font is used there.
export const otherScript = (s) => /[^\u0000-\u024f\u0900-\u097f\u2000-\u22ff\ufe0f\p{Extended_Pictographic}\s]/u.test(s);

export const RULES = [
  ['One message', 'Decide the one thing people must remember. Make it at least twice the size of everything else.'],
  ['More empty space', 'Leave about half the page empty. Crowding is what most often makes a design look cheap.'],
  ['Few fonts', 'Use one or two. Make the difference between large and small clear, not slight.'],
  ['Few colours', 'Use one quiet background, one dark or light colour for words, and one accent used once or twice.'],
  ['One edge', 'Put every line on the same left edge, or on the same middle line. Keep equal margins.'],
  ['Good pictures', 'Use one sharp photo with a clear subject, not several weak ones.'],
  ['No decoration without a reason', 'Leave out heavy shadows, outlines, stickers and random gradients.'],
];

// Requests about graphics in the chat. Anything about captions, plans or ads belongs to the Posts screen.
const NOT_DESIGN = /\b(?:caption|hashtags?|schedule|plan|ads?|boost|youtube|search|google|remind|task|whatsapp (?:[a-z]+ )?(?:to|saying)|canva|figma|photoshop|website|chat ?gpt|gemini|claude|ideas?|script|delete|show)\b/iu;
const MAKE = new RegExp(`^(?:(?:hey |ok )?xo[, ]+)?(?:(?:please|can you|could you|will you|i want|i need|let me|help me|zara|mujhe)\\s+)*(?:to\\s+)?(?:make|create|design|build|draw|prepare)\\s+(?:me\\s+)?(?:(?:an?|the|my|our|some)\\s+)?(?:[\\w-]+[\\s,]+){0,3}?${WHAT}\\b`, 'iu');
const MAKE_HINDI = new RegExp(`(?:\\b${WHAT}|पोस्टर|पोस्ट|ग्राफिक)\\s+(?:bana ?do|banao|bana de|banana hai|बनाओ|बना दो)[.!।]*$`, 'iu');
const CHECK = /^(?:(?:please|can you|could you|will you|zara)\s+)*(?:review|check|critique|rate|improve|give feedback on|what(?:'s| is) wrong with|how (?:good )?is)\s+(?:(?:my|this|the|a)\s+)?(?:\w+\s+)?(?:graphic|poster|design|flyer|banner|creative|thumbnail|carousel|invitation)s?\b/iu;
const PREMIUM = /\b(?:graphics?|designs?|posters?|posts?|creatives?)\b.*\b(?:premium|luxury|expensive|professional|classy|high[- ]end)\b|\b(?:graphic design(?:ing)?|design) (?:rules|principles|tips|basics)\b/iu;

export function readDesign(input) {
  const text = String(input).trim();
  if (text.length > 600 || NOT_DESIGN.test(text.split(/\b(?:for|saying|about|that says)\b/i)[0])) return null;
  if (CHECK.test(text)) return { kind: 'screen', screen: 'check', words: '' };
  if (/^(?:how|what|does|do|teach|tell|explain|give)\b/i.test(text) && PREMIUM.test(text)) return { kind: 'design_rules' };
  if (MAKE.test(text) || MAKE_HINDI.test(text)) return { kind: 'screen', screen: 'design', words: text };
  return null;
}
export const rulesText = () => `What makes a graphic look premium, even without a reference:\n${RULES.map(([title, how], i) => `${i + 1}. ${title}: ${how}`).join('\n')}`;
