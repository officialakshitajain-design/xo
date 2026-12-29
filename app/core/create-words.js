// Notices when a message asks for a picture, a video, handwritten notes or a new game, and what it should be about.
import { POLITE, TAIL } from './commands.js';
import { wantsVoice, withoutVoice } from './voice-words.js';

const PICTURE = '(?:images?|pictures?|photos?|pics?|illustrations?|drawings?|sketch(?:es)?|paintings?|wall ?papers?|cartoons?|art ?work|art|scener(?:y|ies)|tasveer|tasvir|chitra|drowing)';
const VIDEO = '(?:videos?|reels?|animations?|animated (?:video|clip|picture|image)|movies?|films?|short film|shorts|slide ?shows?|clips?|gifs?)';
const PICTURE_HI = '(?:तस्वीर|तसवीर|चित्र|फोटो|फ़ोटो|इमेज|पेंटिंग|ड्राइंग|वॉलपेपर)';
const VIDEO_HI = '(?:वीडियो|विडियो|रील|एनिमेशन|फिल्म)';
const NOTES = '(?:hand ?-?written|hand ?writing|haath se likhe(?: hue)?|hath se likhe(?: hue)?|हाथ से लिखे(?: हुए)?|हस्तलिखित|हैंडरिटन|हैंडराइटिंग)';
const MAKE = '(?:make|create|generate|draw|paint|design|illustrate|produce|build|prepare|sketch|render|give|show)';
const MADE = '(?:bana ?kar (?:do|de do|dijiye|dikhao)|बनाकर (?:दो|दे दो|दीजिए|दिखाओ)|बना कर (?:दो|दे दो|दीजिए|दिखाओ)|bana ?do|banao|bana ?de(?:na)?|bana ?dijiye|banana hai|banani hai|bana|chahiye|draw karo|create karo|generate karo|taiyar karo|बनाओ|बना दो|बना दे|बनाना है|बनानी है|बना|चाहिए|बनाइए)';
const FOLLOW = '(?:of|about|for|on|with|showing|where|that shows|in which|from|using|saying|:|-)';
const LINK = '(?:ka|ki|ke|pe|par|ke upar|ke liye|का|की|के|पर|के लिए)';
const re = (s) => new RegExp(s, 'iu');

const EN = (thing) => re(`^(?:(?:i (?:want|need)(?: you)?(?: to)?|let's|help me(?: to)?|try(?: to)?)\\s+)?${MAKE}\\s+(?:me\\s+|us\\s+)?(?:(?:an?|the|some|my|one)\\s+)?(?<kind>(?:[\\w-]+\\s+){0,4}?)${thing}\\b\\s*(?:${FOLLOW}\\s*)?(?<about>.*)$`);
const WANT = (thing) => re(`^i (?:want|need)\\s+(?:an?|some)\\s+(?<kind>(?:[\\w-]+\\s+){0,3}?)${thing}\\b\\s*(?:${FOLLOW}\\s*)?(?<about>.*)$`);
const HI = (thing) => [re(`^${MADE}\\s+(?:ek\\s+|एक\\s+)?(?<kind>(?:[\\p{L}\\p{M}]+\\s+){0,3}?)${thing}\\s*(?<about>.*)$`), re(`^(?:mujhe\\s+|मुझे\\s+|mere liye\\s+|मेरे लिए\\s+)?(?:ek\\s+|एक\\s+)?(?<about>.*?)\\s*(?:\\b${LINK}\\s+|(?<=\\s)${LINK}\\s+)?(?:ek\\s+|एक\\s+)?${thing}\\s+${MADE}(?:\\s+(?<more>.+))?$`)];
const tidy = (t) => String(t ?? '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(POLITE, '').replace(TAIL, '').trim();
const cutLink = (s) => s.replace(re(`\\s+${LINK}$`), '').replace(/^(?:ek|एक|an?|the)\s+/iu, '').trim();
const noHindi = (s) => s.replace(/^(?:in hindi|hindi mein|hindi me)\s+(?:on|about|of)?\s*|^hindi\s+(?:on|about|of)\s+|\s+(?:in hindi|hindi mein|hindi me|हिंदी में|हिन्दी में)$/giu, '');

// Things other parts of XO do: editing one's own files, posters and posts, words for a video, lessons, looking things up.
const OTHER = /\b(?:script|ideas?|captions?|hashtags?|prompt|editing|how to|tutorial|youtube|whatsapp|search|google|remind\w*|chat ?gpt|claude|gemini|canva|midjourney|call|audit|check|poster|flyer|banner|invitation|video call|video editor|photo editor|collage|editor|folder|album|quotes?|slides|presentation|viral|brighter|darker|warmer|warm|cooler|vertical|cinematic|black (?:and|&) white|vintage)\b/iu;
const OWN = /\b(?:my|these|this|meri|mere|apni|apne|in)\s+(?:\d+\s+|own\s+)?(?:photos?|pictures?|pics?|images?|selfies?|tasveer\w*)\b|मेरी (?:फोटो|तस्वीर)|\bphotos? (?:se|into|to)\b|फोटो से/iu;

const LOGO = re(`^(?:(?:i (?:want|need)(?: you)?(?: to)?|help me(?: to)?)\\s+)?(?:${MAKE}\\s+)?(?:me\\s+)?(?:an?\\s+)?(?:(?:[\\w-]+\\s+){0,2}?)logos?(?:\\s+(?:design\\s*)?(?<about>.*))?$`);
const LOGO_HI = re(`^(?:mujhe\\s+|मुझे\\s+)?(?<about>.*?)\\s*(?:\\b${LINK}|(?<=\\s)${LINK})?\\s*(?:ek\\s+|एक\\s+)?(?:logo|लोगो)\\s+${MADE}$`);
const APP = re(`\\b(?:${PICTURE}|${VIDEO})\\s+(?:gallery\\s+)?(?:apps?|games?|boards?|pads?|web ?sites?|pages?|tools?|makers?|calculators?|quiz)\\b|(?:ऐप|एप|गेम|वेबसाइट)`);
const REAL = /\b(?:realistic|real|photo-?like|life-?like|3d|dslr|cinematic|photograph)\b/i;
const DRAW = re(`^(?:draw|sketch|paint|illustrate)\\s+(?:me\\s+)?(?<about>.+)$`);
const DRAW_HI = re('^(?<about>.+?)\\s+(?:draw|paint|sketch)\\s+(?:karo|kar do|kardo)$');
const NOT_DRAWN = /\b(?:conclusion|attention|money|salary|line between|house to paint|my nails|logo)\b/i;

function named(text, thing, thingHindi) {
  for (const pattern of [EN(thing), WANT(thing), ...HI(thing), ...HI(thingHindi)]) {
    const m = text.match(pattern);
    if (m) return { kind: (m.groups.kind ?? '').trim(), about: cutLink([m.groups.about, m.groups.more].filter(Boolean).join(' ')) };
  }
  return null;
}

// Returns { make: 'picture' | 'logo' | 'video' | 'notes', about, photos } or null.
export function readCreate(input) {
  const voice = wantsVoice(tidy(input));
  if (!voice) return readMade(input);
  const made = readMade(withoutVoice(tidy(input)));
  return made?.make === 'video' ? { ...made, voice } : null;
}
function readMade(input) {
  const text = tidy(input);
  if (!text || text.length > 600) return null;
  const notes = readNotes(text);
  if (notes) return notes;
  const own = OWN.test(text);
  if (own && re(`\\b(?:turn|make|create|convert|join|add|put|banao|bana)\\b|बना`).test(text) && re(`\\b${VIDEO}\\b|${VIDEO_HI}`).test(text) && !/\bmy (?:videos?|reels?|clips?)\b/i.test(text)) return { make: 'video', about: aboutPhotos(text), photos: true, words: text };
  const logo = text.match(LOGO_HI) ?? text.match(LOGO);
  if (logo && !/\b(?:ideas?|check|audit|review|remove|add|app|website|video)\b/i.test(text)) return { make: 'logo', about: (logo.groups.about ?? '').trim() };
  if (APP.test(text)) return null; // "make a drawing app" is something to build
  const head = text.split(/\b(?:saying|that says|with (?:the )?(?:text|words))\b|:/i)[0];
  if (OTHER.test(head)) return null;
  if (/^(?:make|create|write|tell)\s.*\b(?:story|book|song|poem|essay)\b/i.test(head)) return null;
  const video = named(text, VIDEO, VIDEO_HI);
  if (video && !own && !/\b(?:my|this|these|the)\b/i.test(video.kind)) return { make: 'video', about: [plainKind(video.kind), video.about].filter(Boolean).join(' '), photos: false, words: text };
  if (own) return null;
  const picture = named(text, PICTURE, PICTURE_HI);
  if (picture) return { make: 'picture', about: [plainKind(picture.kind), picture.about].filter(Boolean).join(' '), photos: false, ...(REAL.test(text) && { real: true }) };
  const drawn = text.match(DRAW) ?? text.match(DRAW_HI);
  if (drawn && !NOT_DRAWN.test(drawn.groups.about)) return { make: 'picture', about: cutLink(drawn.groups.about), photos: false };
  return null;
}
const plainKind = (kind) => kind.replace(/\b(?:new|nice|good|beautiful|cool|cute|short|small|quick|simple|flat|ai|hd|4k|digital|vector|animated|full|amazing|premium|free|realistic|instagram|insta|whatsapp|second|seconds|\d+|an?|the|some|of)\b/gi, ' ').replace(/\s+/g, ' ').trim();
const aboutPhotos = (text) => (text.match(/\b(?:for|about|called|saying)\s+(.+)$/i)?.[1] ?? '').replace(OWN, '').trim();

function readNotes(text) {
  const has = re(NOTES);
  const plainNotes = re(`^(?:${MAKE}|write)\\s+(?:me\\s+)?(?:some\\s+|short\\s+|the\\s+)?(?:study|revision|class|exam|school)\\s+notes\\s+(?:on|about|of|for)\\s+(?<about>.+)$`).exec(text) ?? re(`^(?<about>.+?)\\s+(?:ke|ka|के|का)\\s+(?:short\\s+|study\\s+)?(?:notes|नोट्स|नोट)\\s+(?:${MADE}|likho|likh do|लिखो|लिख दो)$`).exec(text);
  if (!has.test(text)) return plainNotes ? { make: 'notes', about: cutLink(plainNotes.groups.about), hi: /[\u0900-\u097f]/.test(plainNotes.groups.about) } : null;
  if (!re(`\\b(?:notes?|assignment|page|text)\\b|नोट्स|नोट|${MADE}`).test(text)) return null;
  const after = text.match(/\b(?:notes?|page|assignment)\s+(?:on|about|of|for|for the (?:topic|subject)(?: of)?)\s+(.+)$/i)?.[1];
  const about = after ?? text.replace(re(NOTES), ' ').replace(re(`(?:^|\\s)(?:${MAKE}|write|mujhe|मुझे|ek|एक|notes?|नोट्स|नोट|${MADE}|likho|likh do|लिखो|लिख दो|of any subject|any subject)(?=\\s|$)`), ' ').replace(re(`(?:^|\\s)(?:${MADE}|likho|likh do|लिख दो|notes?|नोट्स|नोट|me|some|in|mein|में)(?=\\s|$)`), ' ').replace(/\s+/g, ' ').trim();
  const clean = cutLink(about.replace(re(`(?:^|\\s)(?:notes?|नोट्स|नोट|${MADE}|likho|likh do)(?=\\s|$)`), ' ').trim());
  const topic = /^(?:any|some|koi bhi|kisi bhi)\b/i.test(clean) ? '' : noHindi(clean);
  return { make: 'notes', about: topic, hi: /[\u0900-\u097f]/.test(topic) || /\bin hindi\b|hindi (?:mein|me)\b|हिंदी में|हिन्दी में/iu.test(text) };
}
