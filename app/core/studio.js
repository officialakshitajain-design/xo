// Notices when a message is about editing a photo or video, and which editing screen fits.
import { findLesson } from './lessons.js';

const PHOTO = '(?:photos?|pictures?|pics?|images?|selfies?|tasveer)';
const VIDEO = '(?:videos?|clips?|reels?|footage)';
const START = '^(?:(?:hey |ok )?xo[, ]+)?(?:(?:please|can you|could you|will you|i want to|i need to|let me|help me|zara|do you know how to|does (?:it|xo) know how to|are you able to)\\s+)*';
const LOOKS = '(?:colou?r|warm\\w*|cool\\w*|bright\\w*|dark\\w*|cinematic|vintage|moody|golden|black (?:and|&) white|b&w|contrast|filters?|vibrant|pastel|neon|airy|saturat\\w+|faded?|retro)';
const GRADE = '(?:colou?r[- ]?(?:grad|correct)\\w*)';
const near = (a, b) => `(?=.*\\b${a}\\b)(?=.*\\b${b}\\b)`;
const re = (s) => new RegExp(s, 'iu');

const PHOTO_ASK = [
  re(`${START}(?:edit|fix|improve|enhance|brighten|darken|retouch|filter)\\s+(?:up\\s+)?(?:(?:the|my|this|a|an|some|these)\\s+)*(?:\\w+\\s+)?${PHOTO}\\b`),
  re(`${START}${GRADE}(?=.*\\b${PHOTO}\\b|\\s*[.?!]*$)`),
  re(`${START}(?:make|turn|give)\\s${near(PHOTO, LOOKS)}`),
  re(`^${near(PHOTO, LOOKS)}.*\\b(?:karo|kar do|kardo|bana do|banao|chahiye)\\b`),
];
const VIDEO_ASK = [
  re(`${START}(?:trim|cut|join|merge|combine|stitch|crop|edit|shorten)\\s+(?:together\\s+)?(?:(?:the|my|this|a|an|some|these|two|three|2|3)\\s+)*(?:\\w+\\s+)?${VIDEO}\\b`),
  re(`${START}(?:add|put)\\s+(?:\\w+\\s+){0,3}?(?:captions?|subtitles?|music|songs?|text)\\b.*\\b(?:to|on|in)\\b.*\\b${VIDEO}\\b`),
  re(`${START}${GRADE}.*\\b${VIDEO}\\b`),
  re(`${START}(?:make|turn|give)\\s(?=.*\\b${VIDEO}\\b)(?=.*\\b(?:vertical|${LOOKS})\\b)`),
  re(`^(?:meri |mere |is |iss )?.*\\b${VIDEO}\\b.*\\b(?:trim|cut|join|jodo|jod do|music|caption|edit)\\b.*\\b(?:karo|kar do|kardo|jodo|do|lagao|laga do|daalo|dalo)\\b`),
];
const OTHER = /\b(?:youtube|google|whatsapp|remind|yaad|search|chat ?gpt|claude|gemini|capcut|call|message|script|ideas?|task|list)\b/iu;

export function readStudio(input) {
  const text = String(input).trim();
  const lesson = findLesson(text);
  if (lesson) return { kind: 'lesson', ...lesson };
  if (OTHER.test(text) || text.length > 200) return null;
  if (VIDEO_ASK.some((r) => r.test(text))) return { kind: 'screen', screen: 'video', words: re(LOOKS).test(text) || re(GRADE).test(text) ? text : '' };
  if (PHOTO_ASK.some((r) => r.test(text))) return { kind: 'screen', screen: 'photo', words: text };
  return null;
}
