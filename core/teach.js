// XO as a teacher: small steps, easier words when someone is stuck, questions, and fair marking.
// It only reads and answers. See docs/teaching.md.

import { quickAnswer } from './answers.js';
import { readLookup } from './lookup.js';
import { smallTalk } from './smalltalk.js';
import { LESSONS, PHRASES } from './teach-lessons.js';
import { findMaths, numberRight, shape, show, SKILLS, solve } from './teach-maths.js';

const OWN = 'XO\'s own lesson';
const HOURS = 6 * 36e5; // "next" and "ok" mean the lesson for this long

// ---------- reading what the learner says ----------

const HINDI = [['भाई|यार|अरे|प्लीज़|प्लीज', 'bhai'], ['मुझे', 'mujhe'], ['मुझको', 'mujhe'], ['मेरा', 'mera'], ['मेरी', 'meri'], ['सिखाओ|सिखाइए|सिखा दो|सिखाना', 'sikhao'], ['पढ़ाओ|पढ़ाइए|पढ़ा दो', 'padhao'], ['समझाओ|समझाइए|समझा दो', 'samjhao'], ['सीखना', 'seekhna'], ['पढ़ना', 'padhna'], ['समझना', 'samajhna'], ['समझ', 'samajh'], ['नहीं|नही|नहि', 'nahi'],
  ['आया|आई|आयी|आ रहा|आ रही', 'aaya'], ['गया|गयी|गई', 'gaya'], ['के बारे में', 'ke baare mein'], ['आसान', 'aasan'], ['सरल', 'saral'], ['भाषा|शब्दों|तरीके', 'bhasha'], ['में', 'mein'], ['से', 'se'], ['एक', 'ek'], ['उदाहरण', 'udaharan'], ['दो|दीजिए|दे दो', 'do'], ['बताओ|बताइए|बता दो', 'batao'], ['आगे', 'aage'], ['अगला', 'agla'], ['फिर', 'phir'], ['टेस्ट', 'test'], ['क्विज़|क्विज', 'quiz'], ['सवाल|प्रश्न', 'sawaal'], ['पूछो|पूछिए', 'poocho'], ['लो|लीजिए', 'lo'], ['मुझसे', 'mujhse'], ['पता', 'pata'], ['हिंदी|हिन्दी', 'hindi'], ['क्या', 'kya'], ['हां|हाँ', 'haan'], ['ठीक', 'theek'], ['है', 'hai'], ['का', 'ka'], ['की', 'ki'], ['के', 'ke'], ['पर', 'par'], ['और', 'aur'], ['क्यों', 'kyun'], ['कैसे', 'kaise'], ['सकते', 'sakte'], ['हो', 'ho'], ['पढ़ा', 'padha'], ['सिखा', 'sikha'], ['को', 'ko']]
  .map(([from, to]) => [new RegExp(`(?<![\\p{L}\\p{M}])(?:${from.normalize('NFC')})(?![\\p{L}\\p{M}])`, 'gu'), to]);
const plain = (input) => {
  let s = String(input).normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  if (/[\u0900-\u097f]/.test(s)) for (const [re, to] of HINDI) s = s.replace(re, to);
  return s.replace(/^(?:(?:hey|ok|okay|so|and|now|accha|acha|achha|please|pls|xo|yaar|bhai|sir|teacher|ma'am)[, ]+)+(?=\S)/i, '').replace(/(?:[\s,]+(?:please|pls|yaar|na|xo|bhai|ना))*[\s.!?।]*$/iu, '');
};
const rx = (body) => new RegExp(`^(?:${body})$`, 'iu');

const EASY = /[\s,]*(?:in (?:an? |the )?(?:very |more )?(?:simple|easy|easier|simpler|plain)(?: (?:words?|way|terms|language|english))?|like (?:i'?m|i am|im|to) (?:an? )?(?:\d+(?: years? old)?|five|six|ten|child|kid|beginner)|simply|easily|for (?:beginners|kids|dummies|a child)|(?:aasan|saral|simple|easy) (?:bhasha|shabdon|tarike|language|words) (?:mein|me|se))$/iu;
const START = [
  /^(?:(?:can|could|will|would) you (?:please )?|i (?:want|need|wish|would like|'d like) (?:you )?to |i wanna |help me (?:to )?|let'?s |let me |start )*(?:teach me|teach|explain(?: to me)?|tutor me|learn|study|understand|(?:give me |start )?an? lesson)(?: (?:about|on|in|the topic(?: of)?))*\s+(.+)$/iu,
  /^(?:(?:kya )?(?:tum|aap|tu) )?(?:mujhe |mujhko |hume )?(.+?)(?: (?:ke (?:baare|bare) (?:mein|me)|ka lesson|ki class))?(?: (?:ko))? (?:sikhao|sikha do|sikhaao|sikhaiye|padhao|padha do|padhaao|padhaiye|samjhao|samjha do|samjha de|sikha de|padha de|samjhaao|samjhaiye|(?:sikha|padha|samjha) sakt[ei] ho|(?:seekhna|sikhna|padhna|samajhna) (?:hai|h|chaht[aei] (?:hoon|hu|hun)))(?: kya)?$/iu,
];
const COUNT = '(?:(?<n>\\d{1,2}) |some |a few |more )?';
const QUIZ = [
  /^(?:(?:can|could) you )?(?:quiz|test|question|examine) me (?:on|about|in) (?<t>.+)$/iu,
  new RegExp(`^(?:(?:can|could) you )?(?:give|ask|make|create|set)(?: me)? ${COUNT}(?:practi[cs]e |quiz |test |easy |hard |maths? )*(?:questions?|sums?|problems?|exercises?|quiz|test|practi[cs]e)(?: (?:on|about|for|of|in|from)) (?<t>.+)$`, 'iu'),
  /^(?:let'?s |i want to |help me )?practi[cs]e (?<t>.+)$/iu,
  /^(?:mera |meri |mujhse )?(?<t>.+?) (?:ka|ki|ke|par|pe|se)(?: (?<n>\d{1,2}))? (?:test|quiz|sawaal|sawal|questions?) (?:lo|le lo|do|de do|poocho|pucho|puchho)$/iu,
];
const BARE = rx("(?:(?:can|could|will) you |please )?(?:teach|tutor|train) me(?: something(?: new)?| now)?|be my (?:teacher|tutor)|(?:can|do) you teach(?: me| people)?|i (?:want|need) to (?:learn|study)(?: something(?: new)?)?|(?:start|give me) an? lesson|what can (?:you|i) (?:teach(?: me)?|learn)(?: (?:from|with) you)?|(?:what|which) (?:subjects|topics|lessons) (?:can|do) you (?:teach|know|have)|(?:kya )?(?:(?:tum|aap) )?(?:kya )?(?:mujhe )?(?:padha|sikha) sakt[ei] (?:ho|hain?)(?: kya)?|mujhe (?:padhao|sikhao|kuch (?:padhao|sikhao|naya sikhao))|mere teacher ban(?:o| jao)?");
const NOT_CLEAR = rx("(?:(?:but |no |sorry )*)(?:i (?:still )?(?:do not|don't|dont|didn't|didnt|did not|can't|cannot|cant) (?:understand|get|follow)(?: (?:it|this|that|anything|you|what you (?:said|mean)))?|not (?:clear|understood|getting it)|i'?m (?:lost|confused|stuck)|(?:what|huh)|(?:it|this|that)(?:'s| is) (?:too )?(?:hard|difficult|confusing)|too (?:hard|difficult)|(?:mujhe )?(?:kuch |abhi bhi |ye |yeh )?(?:samajh|samjh|samaj) (?:me |mein )?(?:nahi|nahin|nai|nhi) (?:aaya|aayi|aya|ayi|aa raha|aa rahi|aa rha|a raha)|nahi (?:samjha|samjhi|samajh aaya))");
const EASIER = rx("(?:can you |could you )?(?:(?:explain|say|tell|teach)(?: (?:it|this|that))?(?: to me)?(?: again)? )?(?:in (?:an? )?)?(?:more )?(?:simple[r]?|easier|easy|simply|easily)(?: (?:words?|way|terms|language|please|english))?|(?:explain|say) (?:it |this |that )?(?:in )?(?:another|a different|some other) way|like i(?:'m| am) (?:\\d+|five|a (?:child|kid))|(?:explain|say) (?:it |this |that )?like i(?:'m| am) (?:\\d+|five|a (?:child|kid))|(?:aur )?(?:aasan|saral|simple|easy)(?: (?:bhasha|language|words|tarike))?(?: (?:mein|me|se))?(?: (?:samjhao|batao|padhao|bolo))?|(?:phir se|dobara) samjhao");
const EXAMPLE = rx("(?:can you |could you )?(?:(?:give|show|tell)(?: me)? )?(?:an?other |an? |one |some |more |the )*(?:real[- ]life )?examples?(?: please| of (?:it|this|that))?|for example|(?:koi |ek |aur )*(?:udaharan|example|misaal) (?:do|batao|dedo|de do)(?: na)?");
const NEXT = rx("next(?: step| part| question| one)?|(?:go on|carry on|continue|keep going|move on|go ahead|more)(?: (?:please|the lesson|my lesson))?|(?:tell|teach) me more|and then|then|(?:ok(?:ay)?|yes|yeah|yep|sure|haan|ha|han|ready|i'?m ready|theek hai|thik hai|done|alright|right)|i get it now|(?:i )?(?:got it|understand|understood|get it|see)|(?:ok(?:ay)? |yes |haan )?(?:i )?(?:understand|understood|got it|next|continue|samajh gaya|samajh gayi|samajh aaya)|(?:samajh|samjh) (?:gaya|gayi|aaya|aa gaya)|aage(?: (?:batao|badho|chalo|padhao|bolo))?|agla(?: (?:step|sawaal|batao))?|phir");
const AGAIN = rx("(?:(?:say|explain|tell|repeat|read)(?: (?:it|this|that|me))? )?(?:again|once more)|repeat(?: (?:it|this|that|the (?:question|step)))?|phir se (?:batao|bolo)|dobara (?:batao|bolo)|start (?:again|over)|from the (?:start|beginning)");
const TEST = rx("(?:(?:now |please )*)(?:quiz|test|examine|check) me(?: now| again)?|(?:give me |ask me |start )?(?:an? |some |more |the |\\d+ )*(?:quiz|test|questions?|practi[cs]e(?: questions?)?|exercises?)(?: please)?|let'?s practi[cs]e|(?:mera |meri )?(?:test|quiz) (?:lo|le lo|shuru karo)|(?:mujhse |mujhe )?(?:kuch |aur )?(?:sawaal|sawal|questions?) (?:poocho|pucho|puchho|do)");
const REVISE = rx("(?:go over|revise|repeat|practi[cs]e|show(?: me)?|try) (?:my mistakes|what i (?:missed|got wrong)|the (?:wrong|missed) ones?|(?:it|this|them) again)|revise|revision|meri galtiyan (?:batao|dikhao)");
const PASS = rx("(?:i )?(?:(?:do not|don't|dont) know|no idea|give up|not sure|have no idea|can't)(?: (?:it|this|the answer))?|idk|dunno|skip(?: (?:it|this|this one|this question))?|pass|(?:tell|show|give) me the answer|(?:what(?:'s| is) )?the (?:right |correct )?answer|(?:mujhe )?(?:pata|malum|maloom|aata) (?:nahi|nahin|nai|nhi)(?: (?:hai|h))?|(?:mujhe )?(?:nahi|nahin|nai|nhi) (?:pata|malum|maloom|aata)(?: (?:hai|h))?|(?:answer|jawab) batao");
const HINT = rx('(?:(?:give|show|tell)(?: me)? )?(?:an? |another )?(?:hint|clue)|help(?: me)?|(?:koi |ek )?hint (?:do|batao)');
const IN_HINDI = rx('(?:(?:can you |please )?(?:explain|say|tell|teach|repeat)?(?: (?:it|this|that|me))*(?: to me)? ?)?in (?:hindi|hinglish)|(?:hindi|hinglish) (?:mein|me)(?: (?:samjhao|batao|bolo|padhao))?');
const STOP = rx("(?:stop|end|finish|close|leave|exit|quit)(?: (?:the |this |my )?(?:lesson|quiz|test|questions|teaching|learning|class))?|(?:that'?s |that is )?enough(?: for (?:now|today))?|(?:bas|bass)(?: (?:karo|itna hi))?|(?:lesson|quiz|test) (?:band|khatam) (?:karo|kar do)|no more(?: questions)?|leave (?:it|this)|not now|(?:rehne|rahne) do|chhodo|chodo");
const RESUME = rx('(?:continue|resume|go back to|back to|open|start) (?:my |the |our )?(?:last )?(?:lesson|quiz)|where (?:were|was|did) (?:we|i)(?: (?:in the lesson|stop|leave off))?');
const RIGHT_ASK = rx("(?:is|was) (?:my|that|this|the) (?:answer )?(?:right|correct|wrong)|(?:is|was) (?:it|that|this) (?:right|correct)|am i (?:right|correct)|(?:did i|have i) (?:get|got) (?:it|that) right|(?:mera (?:answer|jawab) )?sahi (?:hai|tha)(?: kya)?");
const SCORE = rx("(?:what(?:'s| is) )?my (?:score|marks?|result)|how (?:am i doing|did i do|many (?:did i get|have i got)(?: right)?)|(?:mera |meri )?(?:score|marks) (?:kya hai|batao|kitna hai)");
const ABOUT_IT = /^(?:but |and |so )?(?:why|how|kyun|kyu|kaise|when|where|what (?:does|do|is|are|if|happens))\b/i;
const COMMANDY = /^(?:show|open|play|tell|remind|call|send|search|google|set|add|make|create|message|text|whatsapp|write|draw|buy|book|delete|stop|start|what|why|how|when|where|who|which|can|could|do|does|is|are|will|should|please|teach|explain|give|find|weather|news|kholo|batao)\b/i;
const PERSONAL = /\b(?:my|mine|your|yours|you|our|his|her|this|that|it|these|those|them|mera|meri|mere|tumhara|yeh?|woh?|isko|usko|kuch)\b/iu;
const DOING = /^(?:how )?to (?!code\b|save\b|(?:make a )?budget\b)(\w+)|^(?:cooking|baking|dancing|singing|drawing|painting|swimming|driving|yoga|knitting|(?:the )?(?:guitar|piano|violin|tabla|flute|harmonium|ukulele|drums)|karate|gymnastics|rangoli|mehndi|makeup|chess|cricket|football)\b/i;

const topicOf = (said) => {
  const easy = EASY.test(said);
  const topic = said.replace(EASY, '').replace(/^(?:the )?(?:basics?|topic|concept|meaning|chapter|idea)(?: of)? /i, '').replace(/^(?:about|on|some|a little|me|to me) /i, '').replace(/ (?:to me|basics|step by step|again|from (?:the )?(?:start|beginning|scratch|zero|basics)|quickly|properly|today|now|ke basics)$/i, '').trim();
  return { topic: topic.replace(/^(?:what|how|why|who) (?:is|are|was|were|does|do) /i, (m) => (/^(?:how|why)/i.test(m) ? m : '')).replace(/ (?:is|are|works?|kya hai|kya hota hai)$/i, '').trim(), easy };
};

// Gives { topic, easy }, { topic, quiz, count }, { bare: true } or null.
export function readTeach(input) {
  const said = plain(input);
  if (!said || said.length > 160 || said.includes('\n')) return null;
  if (BARE.test(said)) return { bare: true };
  for (const re of QUIZ) {
    const m = re.exec(said);
    if (m && !PERSONAL.test(m.groups.t) && m.groups.t.split(' ').length <= 8) return { ...topicOf(m.groups.t), quiz: true, count: Number(m.groups.n) || 0 };
  }
  for (const re of START) {
    const m = re.exec(said.replace(EASY, ''));
    if (!m) continue;
    const found = topicOf(m[1]);
    if (!found.topic || PERSONAL.test(found.topic) || /^(?:that|to (?:be|do)|from|by|more|how you|if|whether|a lesson)\b|\b(?:remind|plan|timetable|schedule|banao|tomorrow|tonight|kal|at \d)\b/i.test(found.topic) || found.topic.split(' ').length > 9) return null;
    return { ...found, easy: found.easy || EASY.test(said) };
  }
  return null;
}

// ---------- finding a lesson ----------

const SUBJECTS = {
  Maths: { words: 'maths?|mathematics|ganit|गणित|मैथ्स?|numbers', ids: ['fractions', 'percentages', 'equations', 'multiplying'] },
  Science: { words: '(?:general )?science|physics|chemistry|biology|vigyan|विज्ञान|साइंस', ids: ['photosynthesis', 'gravity', 'electricity', 'atoms', 'cells', 'digestion', 'solarsystem'] },
  History: { words: '(?:indian )?history|civics|itihas|इतिहास|हिस्ट्री', ids: ['mughal', 'revolt1857', 'independence', 'constitution', 'ww2'] },
  Geography: { words: 'geography|bhugol|भूगोल', ids: ['monsoon', 'latitude', 'earthquakes'] },
  English: { words: '(?:spoken )?english(?: grammar)?|grammar|angrezi|अंग्रेजी|अंग्रेज़ी|इंग्लिश', ids: ['nouns', 'verbs', 'pasttense', 'articles', 'passive'] },
  Money: { words: 'money|finance|personal finance|paisa|पैसा', ids: ['budget', 'inflation', 'interest', 'compound', 'demand'] },
};
const titleOf = (id) => [...LESSONS, ...SKILLS].find((l) => l.id === id).title;
const matches = (l, topic) => rx(l.words).test(topic) || l.title.toLowerCase() === topic.toLowerCase();

function own(topic) {
  const t = String(topic).normalize('NFC').trim();
  const lesson = LESSONS.find((l) => matches(l, t));
  if (lesson) return { src: 'lesson', id: lesson.id, title: lesson.title, points: lesson.points, simple: lesson.simple, example: lesson.example, hi: lesson.hi };
  const maths = findMaths(t) ?? SKILLS.find((l) => matches(l, t));
  if (maths) return { src: 'maths', id: maths.id, title: maths.title, points: maths.points, simple: maths.simple, example: maths.example };
  const [id, language] = Object.entries(PHRASES).find(([, p]) => rx(`(?:the )?(?:\\d+ |some |a few |new )*(?:${p.words})(?: (?:language|words|phrases))?`).test(t)) ?? [];
  if (!id) return null;
  if (id === 'english') return { src: 'words', id, title: language.title, points: [0, 1, 2, 3, 4, 5].map((i) => language.list.slice(i * 4, i * 4 + 4).map(([mean, w, use]) => `${w}: ${mean}\n   "${use}"`).join('\n')), simple: 'Take one word at a time. Say it aloud, then make a sentence about your own day with it. A word stays when you use it.' };
  const line = ([en, word, sound]) => `${en}: ${word}  (say: ${sound})`;
  return { src: 'words', id, title: `First words in ${language.title}`, points: [0, 1, 2].map((i) => language.list.slice(i * 3, i === 2 ? 10 : i * 3 + 3).map(line).join('\n')), example: `A short talk:\n${language.list[0][1]}!\n${language.list[8][1]}\n${language.list[3][1]}!`, simple: 'Learn three words at a time. Say each one aloud three times, then cover it and say it from memory.' };
}

// A checked lesson for other parts of XO, such as study notes. It needs no internet. Null when XO has none.
export function lessonFor(topic) {
  const l = own(topicOf(plain(topic)).topic);
  return l && { title: l.title, points: [...l.points], example: l.example, source: OWN };
}

// ---------- questions ----------

const shuffle = (list, r) => { const out = [...list]; for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const wordQuestions = (id, r) => {
  const { title, list } = PHRASES[id];
  if (id === 'english') {
    return shuffle(list, r).slice(0, 5).map(([mean, w, use]) => ({ kind: 'choice', ask: `What does "${w}" mean?`, options: [mean, ...shuffle(list.filter(([m]) => m !== mean), r).slice(0, 2).map(([m]) => m)], hint: `"${use}"`, why: `"${w}" means ${mean}.` }));
  }
  const usable = list.filter(([en]) => !en.includes('...'));
  return shuffle(usable, r).slice(0, 6).map(([en, word], i) => (i % 2
    ? { kind: 'text', ask: `How do you say "${en}" in ${title}?`, accept: [word], hint: `It starts with "${word.replace(/^[¿¡]/, '').slice(0, 2)}".`, why: `"${en}" is "${word}".` }
    : { kind: 'choice', ask: `What does "${word}" mean?`, options: [en, ...shuffle(usable.filter(([x]) => x !== en), r).slice(0, 2).map(([x]) => x)], why: `"${word}" means "${en}".` }));
};

// Blanks out a year, a name or a key word in the source's own sentences. Used only for topics XO has no checked lesson for.
export function gaps(points, title, r = Math.random) {
  const lines = points.flatMap((p) => p.split(/(?<=[.!?])\s+(?=[A-Z])/)).filter((s) => s.length > 30 && s.length < 260);
  const inTitle = new Set(title.toLowerCase().split(/\W+/));
  const names = (s) => [...s.slice(1).matchAll(/(?<=[a-z,;(] )\p{Lu}\p{Ll}{2,}(?: \p{Lu}\p{Ll}{2,})*/gu)].map((m) => m[0]).filter((n) => !n.toLowerCase().split(' ').some((w) => inTitle.has(w)));
  const count = new Map();
  for (const s of lines) for (const w of new Set(s.toLowerCase().match(/\p{L}{7,}/gu) ?? [])) count.set(w, (count.get(w) ?? 0) + 1);
  const common = /^(?:because|usually|however|between|through|another|different|including|several|although|without|together|important|example|examples|something|someone|further|against|started|whether|themselves|various|certain|current|called|general|generally|sometimes|especially|similar|became|become|started|following|according|thought|another|present|possible|specific)$/;
  const keys = (s) => (s.match(/(?<=[a-z,] )\p{Ll}{7,}/gu) ?? []).filter((w) => !common.test(w) && !/(?:ly|ing|ed)$/.test(w) && !inTitle.has(w));
  const allNames = [...new Set(lines.flatMap(names))];
  const allKeys = [...new Set(lines.flatMap(keys))];
  const out = [];
  for (const s of lines) {
    const year = /\b(1\d{3}|20\d{2})\b/.exec(s)?.[0];
    const name = names(s)[0];
    const key = keys(s).sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0) || b.length - a.length)[0];
    let answer; let others = [];
    if (year && s.split(year).length === 2) { answer = year; others = shuffle([-23, -12, -7, 9, 14, 21], r).slice(0, 2).map((d) => String(Number(year) + d)); } else if (name) { answer = name; others = allNames.filter((n) => n !== name && !s.includes(n)); }
    if (others.length < 2 && key) { answer = key; others = allKeys.filter((k) => k !== key && !s.toLowerCase().includes(k) && k.endsWith('s') === key.endsWith('s')); }
    if (!answer || others.length < 2 || out.some((x) => x.options[0] === answer)) continue;
    const at = s.indexOf(answer, year === answer ? 0 : 1);
    out.push({ kind: 'choice', ask: `Fill the gap: ${s.slice(0, at)}_____${s.slice(at + answer.length)}`, options: [answer, ...shuffle(others, r).slice(0, 2)], why: `The lesson says: ${s}` });
    if (out.length === 5) break;
  }
  return out;
}

const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/ß/g, 'ss').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const slips = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j += 1) d[0][j] = j; for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const bare = (s) => norm(s).replace(/^(?:(?:i think|maybe|it is|it s|its|this is|that is|the answer is|answer is|answer|is it|because of|because|by|with|in|at|on|the|a|an|was|were|called) )+/, '').replace(/ (?:hai|tha|thi|i think|maybe)$/, '');

// true, false, or null when it does not look like an answer at all.
export function judge(q, input) {
  const said = bare(input);
  if (!said) return null;
  if (q.kind === 'number') return numberRight(input, q.answer, q.ask);
  if (q.kind === 'choice') {
    const letter = /^(?:option |choice )?([abc])$/.exec(norm(input))?.[1];
    if (letter) return q.shown['abc'.indexOf(letter)] === q.options[0];
    const exact = q.options.find((o) => o.trim() === String(input).trim()) ?? q.options.find((o) => bare(o) === said);
    const near = exact ? [exact] : q.options.filter((o) => ` ${said} `.includes(` ${bare(o)} `) || (said.length > 3 && ` ${bare(o)} `.includes(` ${said} `)) || (said.length > 4 && slips(said, bare(o)) <= 1));
    const found = near.length > 1 ? near.filter((o) => !near.some((p) => p !== o && bare(p).includes(bare(o)))) : near;
    if (found.length !== 1 || /\bnot\b/.test(norm(input)) !== /\bnot\b/.test(norm(found[0]))) return null;
    return found[0] === q.options[0];
  }
  if (/\b(?:not|or|ya)\b/.test(said)) return false;
  const ok = q.accept.some((a) => { const want = bare(a); return ` ${said} `.includes(` ${want} `) || (want.length > 4 && Math.abs(want.length - said.length) < 3 && slips(want, said) <= (want.length > 7 ? 2 : 1)); });
  return ok || (said.split(' ').length <= 12 ? false : null);
}

// ---------- the learner's own sums ----------

const CHECK = /^(?:(?:please )?(?:check|verify|is)(?: (?:if|this|my answer|my sum|it|whether))*[:,]? )?(.+?)\s*(?:=|\bis\b|\bequals?\b)\s*(-?[\d.,/]+)(?:[\s,]*(?:is (?:that|it|this) (?:right|correct)|right|correct|check(?: it| this| karo)?|sahi hai(?: kya)?|am i right))?[\s?.!]*$/i;
const last = (history) => history.filter((m) => m.role === 'user').at(-1)?.content ?? '';
const value = (text) => /= (-?[\d.,]+)$/.exec(quickAnswer(text) ?? '')?.[1].replace(/,/g, '');

function checkSum(said, history) {
  const asks = /\b(?:check|verify|right|correct|sahi)\b|^is /i.test(said);
  const mine = /^(?:(?:is )?(?:the|my) answer (?:is )?|i got |is it )(-?[\d.,/]+)(?:[\s,]*(?:is (?:that|it) (?:right|correct)|right|correct|check(?: it)?|sahi hai(?: kya)?))?[\s?.!]*$/i.exec(said);
  const m = mine ? [null, last(history), mine[1]] : asks ? CHECK.exec(said) : null;
  const right = m && value(m[1]);
  if (!right) return null;
  return numberRight(m[2], Number(right)) ? `Yes, that is right. ${quickAnswer(m[1])}` : `Not quite. ${quickAnswer(m[1])}`;
}

// ---------- the lesson itself ----------

const button = (label, say = label) => ({ label, say });
const NEXT_B = button('Next');
const STUCK = button('I don\'t understand');
const EXAMPLE_B = button('Give me an example');
const QUIZ_B = button('Quiz me');
const HINT_B = button('Give me a hint');
const SKIP_B = button('I don\'t know');
const answer = (text, tries = [], more = {}) => ({ type: 'lesson', by: 'lessons', text, tries, ...more });

export function createTeacher({ article = null, load = async () => null, save = async () => {}, random = Math.random, now = () => Date.now() } = {}) {
  const keep = async (s) => { await save({ ...s, when: now() }); };
  const credit = (s) => (s.link || s.src === 'book' ? { source: s.source, link: s.link } : {});

  const step = (s) => {
    const end = s.at === s.points.length - 1;
    return answer(`${s.title}, step ${s.at + 1} of ${s.points.length}\n\n${s.points[s.at]}${end && s.example && !s.shownExample ? `\n\nExample: ${s.example}` : ''}${end ? '\n\nThat is the whole lesson. Shall I ask you a few questions?' : ''}`,
      end ? [QUIZ_B, STUCK, button('Repeat', 'Start again')] : [NEXT_B, STUCK, ...(s.example ? [EXAMPLE_B] : []), QUIZ_B], credit(s));
  };

  const questions = (s, count) => {
    if (s.src === 'lesson') return LESSONS.find((l) => l.id === s.id).qs;
    if (s.src === 'words') return wordQuestions(s.id, random);
    if (s.src === 'book') return s.qs;
    if (s.src === 'maths') return Array.from({ length: Math.min(count || 5, 20) }, () => null); // made one at a time, as hard as the last answers allow
    return gaps(s.points, s.title, random);
  };
  const fresh = (s) => SKILLS.find((k) => k.id === s.id).make(random, Math.min(3, 1 + Math.floor((s.run ?? 0) / 2)));

  function ask(s, before = '') {
    const [next, ...rest] = s.queue;
    const q = next ?? fresh(s);
    s.queue = rest;
    s.asked = q.kind === 'choice' ? { ...q, shown: shuffle(q.options, random) } : q;
    s.tried = 0;
    s.number += 1;
    const lines = s.asked.shown ? `\n${s.asked.shown.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n')}` : '';
    return answer(`${before ? `${before}\n\n` : ''}Question ${s.number} of ${s.total}${s.back ? (s.src === 'maths' ? ', like one you missed' : ', one you missed before') : ''}:\n${q.ask}${lines}`, s.asked.shown ? [...s.asked.shown.map((o) => button(o)), HINT_B] : [HINT_B, SKIP_B], s.number === 1 ? credit(s) : {});
  }

  function finish(s, before) {
    if (s.missed.length && !s.back) {
      s.back = true; s.queue = s.src === 'maths' ? s.missed.map(() => null) : s.missed.splice(0); s.total += s.queue.length; s.run = 0;
      return ask(s, before);
    }
    s.mode = 'done'; s.asked = null;
    const all = s.first === s.count;
    const advice = all ? 'You know this well.' : s.first * 2 >= s.count ? 'Good work. The ones you missed came back once more, so look at those again tomorrow.' : 'This one needs another go. Read the lesson again slowly, then try once more.';
    return answer(`${before}\n\nFinished. You got ${s.first} of ${s.count} right without help. ${advice}`, [button(s.src === 'maths' ? 'More questions' : 'Quiz me again', 'Quiz me again'), button('Repeat the lesson', 'Start again'), button('Teach me something else', 'Teach me something')]);
  }

  function quiz(s, count = 0) {
    const list = questions(s, count);
    if (!list.length) return answer(`I could not make fair questions from this text. Try telling me the main idea of ${s.title} in your own words. I cannot mark that, but it is the best way to remember it.`, [button('Repeat the lesson', 'Start again')], credit(s));
    Object.assign(s, { mode: 'quiz', queue: src(list, s, count), number: 0, first: 0, missed: [], back: false, run: 0 });
    s.total = s.queue.length; s.count = s.total;
    return ask(s);
  }
  const src = (list, s, count) => (s.src === 'maths' ? list : shuffle(list, random).slice(0, count || list.length));

  function mark(s, right, passed = false) {
    const q = s.asked;
    if (right) {
      if (!s.tried && !s.back) s.first += 1;
      s.run = s.tried ? 0 : s.run + 1;
      const said = `${s.tried ? 'Yes, now it is right.' : 'Right!'} ${q.why}`;
      return s.queue.length ? ask(s, said) : finish(s, said);
    }
    if (!passed && !s.tried) {
      s.tried = 1; s.run = 0;
      return answer(`Not quite. ${hint(s)}\nTry once more: ${q.ask}`, q.shown ? [...q.shown.map((o) => button(o)), SKIP_B] : [SKIP_B]);
    }
    s.run = 0;
    if (!s.back) s.missed.push(q);
    const said = `${passed ? 'No problem.' : 'Not this time.'} ${q.kind === 'number' ? `The answer is ${show(q.answer)}. ` : `The answer is: ${q.kind === 'text' ? q.accept[0] : q.options[0]}. `}${q.why}`;
    return s.queue.length ? ask(s, said) : finish(s, said);
  }
  // A hint never gives the answer away. For a choice it takes one wrong option out.
  const hint = (s) => {
    const q = s.asked;
    if (q.hint) return `Hint: ${q.hint}`;
    if (q.shown) { const wrong = q.options.slice(1).at(-1); return `Hint: it is not "${wrong}".`; }
    const a = q.accept[0]; return `Hint: it has ${a.replace(/\s/g, '').length} letters and starts with "${a[0].toUpperCase()}".`;
  };

  function stuck(s) {
    s.help = (s.help ?? 0) + 1;
    const ways = [s.simple && `Let me say it more simply.\n\n${s.simple}`, s.example && `Here is an example.\n\n${s.example}`, s.hi && `The main idea in Hinglish:\n\n${s.hi}`].filter(Boolean);
    const way = ways[s.help - 1];
    if (way) { if (way.startsWith('Here is')) s.shownExample = true; return answer(way, [button('I get it now'), STUCK, QUIZ_B], credit(s)); }
    s.help = 0;
    if (s.src === 'maths') return answer(`Let us do one together instead. I will ask an easy one, and you can say "hint" or "I don't know".`, [QUIZ_B, button('Start again')]);
    return answer(ways.length ? `I have told it every way I know. A short video may help more. You can also tell me which word is the problem.` : 'I have no easier text for this one, and I will not make one up. A short video may help. Or take the steps again, one at a time.', [button('Start again'), QUIZ_B], { offerSearch: `${s.title} explained simply video` });
  }

  async function begin(want) {
    const found = own(want.topic);
    let s = found;
    if (!s) {
      const [name, subject] = Object.entries(SUBJECTS).find(([, x]) => rx(x.words).test(want.topic)) ?? [];
      if (subject) return answer(`Yes, let us do ${name}. Where shall we start? Pick one, or tell me any other topic.`, subject.ids.map((id) => button(titleOf(id), `Teach me ${titleOf(id).toLowerCase()}`)));
      if (DOING.test(want.topic)) return answer('That is something to watch and then do, so my written steps would not teach it well. A video will. I can teach you school subjects, maths, English grammar, first words in German, French or Spanish, coding basics and money.', [], { offerSearch: `how to learn ${want.topic.replace(/^(?:how )?to /i, '')} for beginners video` });
      if (!article) return null;
      const read = await article(want.topic).catch((error) => ({ error }));
      if (read?.error) return answer(`${read.error.message} Without the internet I can still teach maths, and the lessons I know by heart.`, [button('What can you teach?')], { offerSearch: want.topic });
      if (!read?.points?.length) return answer(`I have no lesson on "${want.topic}" and found no good source, so I would only be guessing.`, [button('What can you teach?')], { offerSearch: want.topic });
      s = { src: 'read', title: read.title, points: read.points.slice(0, 8), source: read.source, link: read.link };
    }
    s = { ...s, at: 0, mode: 'teach', help: 0 };
    const out = want.quiz ? quiz(s, want.count) : want.easy && s.simple ? (s.help = 1, answer(`${s.title}, the simple way\n\n${s.simple}`, [button('Teach me step by step', 'Start again'), EXAMPLE_B, QUIZ_B], credit(s))) : step(s);
    await keep(s);
    return out;
  }

  // Something from the lesson that speaks to the question, or null.
  function inLesson(s, said) {
    const lesson = LESSONS.find((l) => l.id === s.id);
    const lines = [...s.points, s.simple, s.example, ...(lesson?.qs ?? []).map((q) => q.why)].filter(Boolean).flatMap((p) => p.split(/(?<=[.!?])\s+/));
    const small = /^(?:why|how|what|when|where|does|do|is|are|the|a|an|it|its|this|that|they|them|of|to|in|on|and|or|for|need|needs|happen|happens|if|we|i|you|can|there|be|with|from|have|has|not|so|but|kyun|kaise)$/;
    const stem = (w) => w.replace(/(?:es|s|ing|ed)$/, '');
    const asked = [...new Set(norm(said).split(' ').filter((w) => !small.test(w)).map(stem))];
    const best = lines.map((l) => ({ l, n: asked.filter((w) => norm(l).split(' ').map(stem).includes(w)).length })).sort((a, b) => b.n - a.n)[0];
    return best && best.n >= 2 ? best.l : null;
  }

  async function go(input, history, isCommand) {
    const said = plain(input);
    if (!said || said.length > 200) return null;
    const saved = await load();
    const s = saved && structuredClone(saved);
    const open = Boolean(s) && now() - s.when < HOURS;
    const done = async (out) => { await keep(s); return out; };
    // In a language quiz "hallo" is an answer, not a greeting.
    const talk = !(open && s.mode === 'quiz' && s.src === 'words' && s.id !== 'english') && smallTalk(input);

    if (open && s.mode === 'quiz' && s.asked) {
      const q = s.asked;
      const verdict = judge(q, input);
      if (verdict === true && !(q.kind === 'number' && ABOUT_IT.test(said))) return done(mark(s, true));
      if (PASS.test(said)) return done(mark(s, false, true));
      if (STOP.test(said)) { s.mode = 'done'; s.asked = null; return done(answer(`Okay, we stop here. You got ${s.first} right. Say "quiz me" to go on another time.`)); }
      if (HINT.test(said) || NOT_CLEAR.test(said) || EASIER.test(said)) return done(answer(`${hint(s)}\n\n${q.ask}`, q.shown ? [...q.shown.map((o) => button(o)), SKIP_B] : [SKIP_B]));
      if (AGAIN.test(said)) return answer(q.shown ? `${q.ask}\n${q.shown.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n')}` : q.ask, q.shown ? q.shown.map((o) => button(o)) : [HINT_B, SKIP_B]);
      if (RIGHT_ASK.test(said)) return answer(`I have not marked an answer to this one yet. ${q.ask}`, q.shown ? q.shown.map((o) => button(o)) : [HINT_B, SKIP_B]);
      if (EXAMPLE.test(said) && s.example) return answer(`${s.example}\n\nNow back to the question: ${q.ask}`, [HINT_B, SKIP_B]);
      if (NEXT.test(said) && /next|agla|aage/i.test(said)) return done(mark(s, false, true));
      const sum = quickAnswer(said) && !/^[-−\d\s./%]+$/.test(said);
      const other = talk || sum || COMMANDY.test(said) || readTeach(input) || isCommand(input);
      if (verdict === false && !other) return done(mark(s, false));
      if (verdict === null && !other && said.split(' ').length <= 4) return answer(q.kind === 'number' ? `I need one number for this. ${q.ask}` : `Please pick one of these.\n${q.ask}`, q.shown ? q.shown.map((o) => button(o)) : [HINT_B, SKIP_B]);
    }

    if (SCORE.test(said) && s?.count) return answer(`In ${s.title} you got ${s.first} of ${s.mode === 'quiz' ? s.number - 1 : s.count} right without help.`, [QUIZ_B]);
    if (open && STOP.test(said) && s.mode !== 'done') { s.mode = 'done'; return done(answer('Okay, the lesson stops here. Say "continue my lesson" when you want to go on.')); }
    if (s && RESUME.test(said)) { s.mode = 'teach'; return done(step(s)); }
    if (open && REVISE.test(said)) return done(quiz(s));
    if (open && TEST.test(said)) return done(quiz(s));
    if (open && RIGHT_ASK.test(said) && s.mode === 'teach') return answer('I have not asked you a question yet. Shall I?', [QUIZ_B]);
    if (open && (NOT_CLEAR.test(said) || EASIER.test(said))) return done(stuck(s));
    if (open && EXAMPLE.test(said)) {
      s.shownExample = true;
      if (s.src === 'maths') { const q = fresh(s); return done(answer(`${s.example}\n\nAnother one: ${q.ask}\n${q.why}`, [NEXT_B, STUCK, QUIZ_B])); }
      return done(s.example ? answer(`Example: ${s.example}`, [s.at < s.points.length - 1 ? NEXT_B : QUIZ_B, STUCK]) : answer('My source gives no example for this, and I will not make one up.', [NEXT_B, QUIZ_B], { offerSearch: `${s.title} example` }));
    }
    if (open && IN_HINDI.test(said)) return s.hi ? answer(s.hi, [NEXT_B, QUIZ_B]) : answer('I have this one only in English, sorry. I can say it more simply.', [button('Simpler', 'Explain it more simply'), NEXT_B]);
    if (open && AGAIN.test(said)) { if (/start|beginning/i.test(said)) s.at = 0; s.mode = 'teach'; return done(step(s)); }
    if (open && s.mode === 'teach' && NEXT.test(said)) {
      if (s.at >= s.points.length - 1) return done(quiz(s));
      s.at += 1; s.help = 0;
      return done(step(s));
    }
    if (open && s.mode !== 'done' && s.src !== 'book' && ABOUT_IT.test(said) && !readLookup(input) && !isCommand(input) && !quickAnswer(said)) {
      const line = inLesson(s, said);
      if (line) return answer(`The lesson says: ${line}`, [NEXT_B, STUCK, QUIZ_B], credit(s));
      if (/\b(?:it|this|that|they|them)\b/i.test(said) || /^(?:why|how|kyun|kaise)\b/i.test(said)) return answer('Good question. My lesson does not answer that, and I would be guessing. I can search for it.', [NEXT_B, QUIZ_B], { offerSearch: `${s.title}: ${said}` });
    }

    const checked = checkSum(said, history);
    if (checked) return answer(checked);
    if (open) return null;
    // No lesson is open, so "I don't understand" is about the last fact XO looked up.
    if (NOT_CLEAR.test(said) && !/^(?:what|huh)$/i.test(said) || EASIER.test(said) && /explain|samjhao/i.test(said)) {
      const topic = readLookup(last(history))?.topic;
      return topic ? begin({ topic, easy: true }) : answer('Which topic is it? Say "teach me" and the topic, such as "teach me fractions".', [button('What can you teach?')]);
    }
    if (TEST.test(said) && /me|test|quiz|sawaal|mujh/i.test(said)) return answer('Yes. On what?', ['Fractions', 'Percentages', 'The solar system', "India's independence", 'The past tense'].map((t) => button(t, `Quiz me on ${t.toLowerCase()}`)));
    return null;
  }

  return {
    // A lesson made elsewhere, such as from a chapter of a book: { title, points, qs, source }.
    async open(lesson, asQuiz = false) {
      const s = { ...structuredClone(lesson), src: 'book', at: 0, mode: 'teach', help: 0 };
      const out = asQuiz ? quiz(s) : step(s);
      await keep(s);
      return { ...out, fromBook: true };
    },

    // An answer, or a word such as "next", while a lesson is open. Null when this is about something else.
    // What comes from the person's own book is marked, so that it is not shown to a brain later.
    async follow(input, history = [], isCommand = () => false) {
      const out = await go(input, history, isCommand);
      return out && (await load())?.src === 'book' ? { ...out, fromBook: true } : out;
    },

    // A new lesson, a sum worked out in steps, or a short meaning for a topic XO has a lesson on.
    async start(input) {
      const worked = solve(input) ?? shape(input);
      if (worked) return answer(worked, /=/.test(input) ? [button('Teach me equations')] : [button('Teach me area')]);
      const want = readTeach(input);
      if (want?.bare) return answer(`Yes. I explain in small steps, say it more simply when you are stuck, ask you questions and check your answers. It is free and needs no key.\n\nI know ${SKILLS.length} maths topics and ${LESSONS.length} other lessons by heart, and first words in German, French and Spanish. For any other topic I use Wikipedia and show you the source. What would you like?`, Object.keys(SUBJECTS).map((n) => button(n, `Teach me ${n.toLowerCase()}`)));
      if (want) return begin(want);
      const fact = readLookup(input) ?? { kind: 'fact', topic: /^(.+?) (?:kya|kaun) (?:hai|hain|tha|thi|the|hota hai|hoti hai)$/iu.exec(plain(input))?.[1] ?? '' };
      const l = fact?.kind === 'fact' && own(fact.topic);
      return l ? answer(l.src === 'words' ? l.points[0] : `${l.points.slice(0, 2).join(' ')}`, [button('Teach me this', `Teach me ${l.title.toLowerCase()}`), button('Quiz me', `Quiz me on ${l.title.toLowerCase()}`)]) : null;
    },
  };
}

// True when the teacher would take this message, so no brain is needed for it.
export const teaches = (input) => Boolean(solve(input) ?? shape(input) ?? readTeach(input));
