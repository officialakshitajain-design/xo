// Everyday writing without a brain: reel scripts, hooks, ideas, captions, hashtags, profile lines and messages.
// It fills in words a person wrote (writer-words.js). It never invents facts, prices or results.

import { POLITE, TAIL } from './commands.js';
import { HOOKS, IDEAS, INTRO, NOTES, OFFER, PACKS, STORIES } from './writer-words.js';

export const KINDS = { script: 'Reel script', hooks: 'First lines', ideas: 'Reel ideas', caption: 'Caption', hashtags: 'Hashtags', bio: 'Profile text', note: 'Message' };
export const TOPICS = ['Coffee', 'Cooking', 'Skincare', 'Fashion', 'Fitness', 'Travel', 'Design', 'Small business', 'Study tips', 'Saving money'];
export const LENGTHS = [15, 30, 60];
const MOST = 160;

const DO = 'write|make|create|give|draft|generate|suggest|prepare|need|want|get|help|likho|likhdo|likh|likhna|banao|bana|banado|do|dedo|de|dijiye|chahiye|batao|bata|sujhao|लिखो|लिख|लिखना|बनाओ|बना|बताओ|बता|दो|दे|चाहिए';
const FILL = `${DO}|karo|kar|kuch|koi|koyi|ek|mujhe|mere|meri|mera|please|xo|a|an|the|some|any|me|my|i|us|to|with|for|about|on|of|in|new|good|nice|best|short|quick|simple|catchy|viral|trending|cool|great|more|few|trial|reels?|videos?|shorts?|posts?|instagram|insta|ig|youtube|yt|channel|page|profile|account|content|full|complete|sample|example|start(?:ing)?|first|second|seconds|sec|secs|minute|min|\\d+|one|two|three|five|ten|hinglish|hindi|english|ke|ki|ka|liye|par|pe|baare|mein|me|now|today|aaj|once|again|una?|रील|की|के|का|लिए|पर|में|मेरी|मेरे|मुझे|एक|इंस्टाग्राम`;
const ENDS = new RegExp(`^(?:(?:${FILL})(?=$|[\\s,.:;!?-])[\\s,.:;!?-]*)+|(?:(?:^|[\\s,.:;!?-]+)(?:${FILL}))+[\\s.!?-]*$`, 'giu');
const VERB = new RegExp(`(?:^|\\s)(?:${DO})(?=$|\\s)`, 'iu');
const HINGLISH = /\b(?:likh\w*|banao|bana ?do|chahiye|batao|bata ?do|ke liye|ke baare|meri|mere|mujhe|hinglish|dedo|de do|par|sujhao)\b|\bin hindi\b|[\u0900-\u097f]/iu;

const WHAT = [
  ['hashtags', /\b(?:hash ?tags?|हैशटैग)\b/iu],
  ['hooks', /\b(?:hooks?|(?:first|opening|starting) lines?)\b/iu],
  ['ideas', /\b(?:(?:reels?|content|videos?|posts?|instagram|insta)\s+(?:content\s+)?ideas?|ideas?\s+(?:for|about|on)\s+(?:(?:my|a|an|new|some|instagram|insta)\s+)*(?:reels?|content|videos?|posts?))\b/iu],
  ['script', /(?:\b(?:script|voice ?over|dialogues?)\b|स्क्रिप्ट)/iu],
  ['caption', /(?:\bcaptions?\b|कैप्शन)/iu],
  ['bio', /\b(?:instagram|insta|profile|my)\s+bio\b|\bbio\s+(?:for|of)\s+(?:my\s+)?(?:instagram|insta|profile|page|account)\b/iu],
];
// Computer scripts, other people's scripts and questions about these words are something else.
const NOT = /\b(?:python|bash|shell|java ?script|sql|code|coding|app script|movie script|film script|script writer|what(?:'s| is| are| does)|how (?:to|do|does|can|many)|why|meaning|difference|ask (?:chat ?gpt|claude|gemini|meta)|chat ?gpt|remind|reminder|add task|schedule|plan a|open|search|google|find|play|song|check|review|send|bhejo|bhej|delete|post this|suicide|love letter|fish|crochet|curtain|screenplay|manu)\b/iu;
const NOTE = /\b(?:messages?|msgs?|wish(?:es)?|notes?|letters?|e?mails?|text|texts|applications?|greetings?|invit(?:e|es|ation|ations)|reminder message|apology|sandesh|shubhkaamna\w*|badhai)\b/iu;
const NOT_NOTE = /\b(?:what(?:'s| is| are)|how (?:to|do|does|can|many)|when|ask (?:chat ?gpt|claude|gemini|meta)|remind me|reminder to|set a|add task|schedule|open|search|google|find|check|read|show|unread|new emails?|send|bhejo|bhej|delete|sticky|voice|meeting notes?|take|save|design|print(?:able)?|poster|visiting|business card|credit|debit|remember)\b/iu;

const tidy = (v) => String(v ?? '').normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const strip = (t) => { let was; let now = t.trim(); do { was = now; now = now.replace(ENDS, '').trim(); } while (now !== was); return now.replace(/^["'“(]+|["'”)]+$/g, '').trim(); };

const CLOSE = { mom: 'Mom', mother: 'Mom', mum: 'Mom', mummy: 'Mummy', maa: 'Maa', dad: 'Dad', father: 'Dad', papa: 'Papa', sister: 'sis', brother: 'bro', bhai: 'bhai', didi: 'didi', friend: 'my friend', 'best friend': 'my best friend', wife: 'my love', husband: 'my love', girlfriend: 'my love', boyfriend: 'my love', parents: 'Mom and Dad', grandmother: 'Grandma', grandfather: 'Grandpa', nani: 'Nani', dadi: 'Dadi', son: 'my dear', daughter: 'my dear', uncle: 'Uncle', aunt: 'Aunty', aunty: 'Aunty', boss: '', client: '', customer: '', manager: '', teacher: '', sir: 'Sir', madam: "Ma'am", mam: "Ma'am", colleague: '', everyone: 'everyone', family: 'everyone', friends: 'everyone' };
function nameIn(text) {
  const relation = Object.keys(CLOSE).sort((a, b) => b.length - a.length).find((r) => new RegExp(`\\b${r}(?:'s)?\\b`, 'i').test(text));
  const named = text.match(/\b(?:for|to|wish)\s+(?:my\s+(?:\w+\s+){0,2}?)?(\p{Lu}[\p{L}\p{M}]+)(?:'s)?\b/u)?.[1] ?? text.match(/(?:^|\s)(\p{Lu}[\p{L}\p{M}]+)\s+(?:ke liye|ko)\b/u)?.[1];
  const occasion = named && NOTES.some((n) => n.is.test(named));
  return named && !occasion && !/^(?:my|the|a|instagram|whatsapp|christmas|new)$/i.test(named) && CLOSE[named.toLowerCase()] === undefined ? named : (relation ? CLOSE[relation] : '');
}
const FESTIVALS = { deepavali: 'Diwali', rakhi: 'Raksha Bandhan', rakshabandhan: 'Raksha Bandhan' };
const NAMES_OF = (f) => FESTIVALS[f.toLowerCase().replace(/\s/g, '')] ?? f.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());

// What the person wants written, or null when this is about something else.
export function readWriting(input) {
  const text = tidy(input).replace(POLITE, '').replace(TAIL, '').trim();
  if (!text || text.length > 400) return null;
  // "Vivek ko bolo ki ..." already holds the words, so it is a message to send, not one to write.
  if (/^\S+(?: \S+){0,3}? ko (?:\S+ )*?(?:bolo|bol do|kaho|keh do|batao|bata do|(?:message|msg|whatsapp) (?:karo|kar do|bhejo|bhej do)) (?:ki|कि) /iu.test(text)) return null;
  const hi = HINGLISH.test(text);
  const words = text.split(' ').length;
  const [kind, noun] = NOT.test(text) ? [] : WHAT.find(([, re]) => re.test(text)) ?? [];
  if (kind) {
    const all = new RegExp(noun.source, 'giu');
    const parts = text.split(all).map((p) => strip(p ?? '')).filter(Boolean);
    const topic = (parts.sort((a, b) => b.length - a.length)[0] ?? '').slice(0, MOST);
    // Without "write" or "give me", only a short line that starts with the thing itself counts: "hooks for coffee".
    const starts = strip(text.slice(0, text.search(noun))) === '';
    if (!VERB.test(text) && !(starts && words <= 12)) return null;
    const seconds = Number(text.match(/\b(\d{1,3})[- ]?(?:s|sec|secs|seconds?)\b/i)?.[1]) || (/\b(?:1|one|a) ?-?min(?:ute)?\b/i.test(text) ? 60 : 0);
    return { kind, topic, hi, version: 0, ...(kind === 'script' && { seconds: nearest(seconds || (/\byou ?tube\b/i.test(text) && !/shorts?/i.test(text) ? 60 : 30)), trial: /\btrial\b/i.test(text) }) };
  }
  if (/^(?:e?mail|text|note|invite|wish|(?:message|msg)(?! for\b))\b/i.test(text) || NOT_NOTE.test(text) || !(NOTE.test(text) && (VERB.test(text) || words <= 9))) return null;
  // "a message for my sister" with no occasion needs a brain or the person's own words.
  const note = NOTES.find((n) => n.is.test(text) && !n.not?.test(text));
  if (!note) return null;
  const festival = note.id === 'festival' ? NAMES_OF(text.match(note.is)[1]) : '';
  return { kind: 'note', note: note.id, topic: note.name, to: nameIn(tidy(input)), festival, hi, version: 0 };
}
const nearest = (n) => LENGTHS.reduce((best, l) => (Math.abs(l - n) < Math.abs(best - n) ? l : best));

export const needsTopic = (w) => w.kind !== 'note' && !w.topic;
const turn = (list, by, n) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(by * n + i) % list.length]);
const pick = (list, by) => list[by % list.length];

const packFor = (topic) => PACKS.find((p) => p.is.test(topic));
const small = (topic) => (/^\p{Lu}\p{Ll}+(?:\s|$)/u.test(topic) && TOPICS.some((t) => t.toLowerCase() === topic.toLowerCase()) ? topic.toLowerCase() : topic);
const fill = (line, topic) => upper(line.replaceAll('{t}', small(topic))).replace(/([.?!] )(\p{Ll})/gu, (_, end, c) => end + c.toUpperCase());
const isOffer = (topic) => /\b(?:sale|offers?|discount|launch\w*|new arrivals?|collection|orders?|candles?|products?|handmade|gift\w*)\b/i.test(topic);

export function tagsFor(topic) {
  const own = topic.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean);
  const joined = own.length <= 3 ? own.join('') : '';
  return [...new Set([joined, ...(packFor(topic)?.tags ?? [...own.filter((w) => w.length > 3).slice(0, 2), 'reelsinstagram', 'behindthescenes'])])].filter(Boolean).slice(0, 5).map((t) => `#${t}`).join(' ');
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const own = (points) => String(points ?? '').split('\n').map((p) => p.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim()).filter(Boolean).slice(0, 8);

function script({ topic, hi, version = 0, seconds = 30, trial, points }) {
  const l = hi ? 1 : 0;
  const count = { 15: 2, 30: 3, 60: 5 }[seconds] ?? 3;
  const mine = own(points);
  const intro = /^(?:me|myself|introduc\w*(?: (?:me|myself))?|about me)$/i.test(topic);
  const pack = !intro && packFor(topic);
  const story = intro ? INTRO : isOffer(topic) ? OFFER : pick(STORIES, version);
  const body = mine.length ? mine.map((p) => ({ say: upper(p), show: hi ? 'Jo bol rahe ho wahi dikhao' : 'Show exactly what you are saying' }))
    : (pack ? turn(pack.points, version, Math.min(count, pack.points.length)) : story.points.slice(0, count)).map((p) => ({ say: p[l], show: p[2] }));
  // "3 tips" has to match how many there really are.
  const n = body.length;
  const tips = mine.length > 0 || pack;
  const hooks = turn(HOOKS.slice(0, 9), version, 9).map((h) => fill(h[l], topic).replace('3 tips', `${n} tips`).replace(/\b1 tips\b/, '1 tip'));
  const hook = tips ? hooks[0] : fill(story.hook[l], topic);
  const others = (tips ? hooks.slice(1) : story.others ? story.others.map((h) => fill(h[l], topic)) : hooks.filter((h) => !/\d+ tips|save this|save karo|missed|miss kar|try this|try karo/i.test(h))).slice(0, 2);
  const end = tips ? [['Save this for later, and tell me which one you will try first.', 'Ise save karo, aur batao pehle kaunsa try karoge.'], ['Send this to a friend who needs it.', 'Yeh us dost ko bhejo jise iski zaroorat hai.']][version % 2][l] : story.end[l];
  const step = (seconds - 3 - 4) / n;
  const block = (from, to, name, say, show) => `${clock(from)} to ${clock(to)}  ${name}\nSay: "${say}"\nShow: ${show}`;
  return [
    `${trial ? 'Trial reel' : 'Reel'} script: ${intro ? 'who you are' : small(topic)}\nAbout ${seconds} seconds`,
    `${block(0, 3, 'Hook', hook, tips ? 'You, close to the camera, already moving' : 'The most interesting second of the whole video')}\nText on screen: ${hook}`,
    ...body.map((b, i) => block(3 + step * i, 3 + step * (i + 1), tips ? `Point ${i + 1}` : `Shot ${i + 1}`, b.say, b.show)),
    block(seconds - 4, seconds, 'End', end, 'Back to you, or the finished result'),
    `${trial ? 'For the trial, post the same reel again with one of these first lines, and compare' : 'Other first lines to try'}:\n${others.map((h) => `• ${h}`).join('\n')}`,
    `Caption: ${intro ? INTRO_CAPTION[l] : captionLine(topic, hi, version)}\n${intro ? '#introduction #reelsinstagram #behindthescenes' : tagsFor(topic)}`,
    ...(trial ? ['Instagram shows a trial reel to people who do not follow you first. So this script does not expect them to know you.'] : []),
  ].join('\n\n');
}

const INTRO_CAPTION = ['Hi, I am new to your feed. Say hello in the comments.', 'Hi, yeh meri shuruaat hai. Comment mein hello bolo.'];
const captionLine = (topic, hi, version) => fill(isOffer(topic) ? ['{t}: here now. [Price and dates]. Message me to order.', '{t}: aa gaya. [Price aur dates]. Order ke liye message karo.'][hi ? 1 : 0] : pick([
  ['{t}, the simple way. Save this for later.', '{t}, simple tarike se. Baad ke liye save karo.'],
  ['A little about {t} today. What would you add?', 'Aaj thoda {t} ke baare mein. Tum kya add karoge?'],
  ['For everyone who loves {t}. Send this to one of them.', '{t} pasand karne walon ke liye. Unme se ek ko bhejo.'],
], version)[hi ? 1 : 0], topic);

export function writeCaption({ topic, details = '', keyword = '', hi = false, version = 0 }) {
  const l = hi ? 1 : 0;
  const about = keyword && !topic.toLowerCase().includes(keyword.toLowerCase()) ? `${keyword}: ${topic}` : topic;
  if (isOffer(topic) && !details) return [captionLine(about, hi, version), tagsFor(keyword || topic)].join('\n\n');
  const pack = packFor(topic);
  const opening = fill(pick([
    ['{t}, in one little post.', '{t}, ek chhoti si post mein.'], ['This one is about {t}.', 'Yeh post {t} ke baare mein hai.'], ['{t}. That is the whole mood today.', '{t}. Aaj ka poora mood yahi hai.'],
  ], version)[l], about);
  const middle = details ? own(details).map((d) => upper(d)).join('\n') : pack ? pick(pack.points, version)[l] : '';
  const ask = pick([['What would you add? Tell me in the comments.', 'Tum kya add karoge? Comment mein batao.'], ['Save this for later, or send it to someone who would love it.', 'Save karo, ya use bhejo jise yeh pasand aayega.'], ['Yes or no? I am reading every comment.', 'Haan ya na? Comment mein batao.']], version)[l];
  return [opening, middle, ask, tagsFor(keyword || topic)].filter(Boolean).join('\n\n');
}

export function writeIt(w) {
  const { kind, topic, hi, version = 0 } = w;
  const l = hi ? 1 : 0;
  if (kind === 'script') return script(w);
  if (kind === 'hooks') return turn(HOOKS, version, 6).map((h, i) => `${i + 1}. ${fill(h[l], topic)}`).join('\n');
  if (kind === 'ideas') return turn(IDEAS, version, 6).map((h, i) => `${i + 1}. ${fill(h[l], topic)}`).join('\n');
  if (kind === 'caption') return writeCaption({ ...w, details: w.points });
  if (kind === 'hashtags') return tagsFor(topic);
  if (kind === 'bio') {
    const t = small(topic);
    return pick([`${upper(t)}, made simple\nNew reels every week\nMessage me to work together`, `I share what I learn about ${t}\nReal process, no filter\nNew here? Start with the pinned post`, `Your daily dose of ${t}\nTips you can use today\nSay hi in the messages`], version);
  }
  const note = NOTES.find((n) => n.id === w.note);
  return pick(hi ? note.hi : note.en, version).replaceAll('{n}', w.to ? `, ${w.to}` : '').replaceAll('{f}', w.festival ?? '');
}

export const versions = (w) => (w.kind === 'note' ? NOTES.find((n) => n.id === w.note)[w.hi ? 'hi' : 'en'].length : w.kind === 'hashtags' ? 1 : w.points && w.kind === 'script' ? 3 : 30);

// Only plain, known values come back from storage.
export function cleanWriting(w) {
  if (!Object.hasOwn(KINDS, w?.kind) || (w.kind === 'note' && !NOTES.some((n) => n.id === w.note))) return null;
  const text = (v, max) => String(v ?? '').slice(0, max);
  return { kind: w.kind, topic: text(w.topic, MOST), hi: Boolean(w.hi), version: Math.max(0, Math.floor(Number(w.version)) || 0), seconds: LENGTHS.includes(w.seconds) ? w.seconds : 30, trial: Boolean(w.trial), points: text(w.points, 2000), note: text(w.note, 20), to: text(w.to, 60), festival: text(w.festival, 40), ...(typeof w.edited === 'string' && { edited: w.edited.slice(0, 8000) }) };
}
