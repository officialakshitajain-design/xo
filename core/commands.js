// Built-in commands: XO's own understanding, with no AI model and no internet.
// Turns a sentence into a suggested action, a new task, or "not a command".

import { findApp, AI_APPS } from './apps.js';
import { findWhen, takeRepeat } from './when.js';

const strip = (s) => s.trim().replace(/^["'“”]+|["'“”]+$/g, '').trim();
export const POLITE = /^(?:(?:hey|ok|okay|hi|bhai(?! (?:ko|se|ka|ki|ke)\b)|yaar)\b\s*[,:]?\s*)?(?:(?:xo|x o|jarvis|siri|google|assistant)\b\s*,\s*|(?:xo|x o|jarvis|siri)\b\s*:?\s*)?(?:(?:please|pls|plz|can you|could you|will you|i want you to|zara|kripya)\s+)*/iu;
export const TAIL = /(?:[\s,]+(?:please|na|yaar|plz|for me))*[\s.!?।]*$/iu;

const PLACE = { google: 'google', गूगल: 'google', youtube: 'youtube', amazon: 'amazon', flipkart: 'flipkart', spotify: 'spotify', यूट्यूब: 'youtube', 'google maps': 'maps', maps: 'maps' };
const PLACES = Object.keys(PLACE).sort((a, b) => b.length - a.length).join('|');

const DO = '(?:karo|kar do|kardo|karna|kar dena|करो|कर दो|करना|कर देना)';

const SEARCH = [
  [new RegExp(`^(?:search|find|look up|google)\\s+(?:on\\s+)?(${PLACES})\\s+(?:for\\s+)?(.+)$`, 'iu'), 1, 2],
  [new RegExp(`^(${PLACES})\\s+(?:pe|par|per|mein|me|पर|पे|में)\\s+(.+?)\\s+(?:search|dhundo|dhoondo|dhundho|सर्च|ढूंढो|खोजो)(?:\\s+${DO})?$`, 'iu'), 1, 2],
  [new RegExp(`^(?:search|find|look up|play)\\s+(?:for\\s+)?(.+?)\\s+(?:on|in)\\s+(${PLACES})$`, 'iu'), 2, 1],
  [new RegExp(`^(.+?)\\s+(${PLACES})\\s+(?:pe|par|पर|पे)\\s+(?:search|dhundo|dhoondo|सर्च|ढूंढो)(?:\\s+${DO})?$`, 'iu'), 2, 1],
  [/^(?:search(?:\s+for)?|google|look up)\s+(.+)$/iu, 0, 1],
  [new RegExp(`^(${PLACES})\\s+(?:pe|par|per|पर|पे)\\s+(.+?)\\s+(?:lagao|laga do|chalao|chala do|bajao|baja do|dikhao|dikha do|लगाओ|चलाओ|दिखाओ)$`, 'iu'), 1, 2],
  [/^(?:show me the way|(?:show|give) me directions|(?:i need |get )?directions|take me|navigate)\s+to\s+(.+)$/iu, 'maps', 1],
  [/^(?:find(?:\s+me)?|show me|where is)\s+(?:an?\s+|the\s+)?(.+?\s+(?:near me|nearby|near here))$/iu, 'maps', 1],
  [/^(?:find(?:\s+me)?|where is)\s+(?:the\s+)?(nearest\s+.+)$/iu, 'maps', 1],
  [/^((?:nearest|paas ka|paas wala|mere paas (?:ka|wala|wale|ke))\s+.+?)\s+(?:dikhao|dikha do|batao|bata do|kahan hai|kaha hai|dhundo|dhoondo)$/iu, 'maps', 1],
  [/^find\s+(?:me\s+)?(?!out\b)(.+)$/iu, 0, 1],
  [/^(?:i want to |i need to |let me )?(?:look something up|search something|google something)\s*[:,-]\s*(.+)$/iu, 0, 1],
  [/^(?:i (?:want|need) to )?(?:look up|search for|check)\s+(.+?)(?:\s+(?:online|on the internet|on the web))$/iu, 0, 1],
  [/^(.+?)\s+(?:dhundo|dhoondo|dhundho|dhund do|dhoond do|ढूंढो|खोजो|ढूंढ दो)$/iu, 0, 1],
  [new RegExp(`^(.+?)\\s+(?:search|google|सर्च)\\s+${DO}$`, 'iu'), 0, 1],
];

const WHATSAPP = [
  // whatsapp Riya at 6pm saying hello
  /^(?:send\s+)?(?:a\s+)?(?:whatsapp|व्हाट्सएप)(?:\s+(?:message|msg))?\s+(?:to\s+)?(?<to>.+?)\s*(?:\s(?:saying|that says|that|ki|कि)[\s:]+|:\s*)(?<message>.+)$/isu,
  // send / schedule a message to Riya on whatsapp at 6pm saying hello
  /^(?:send|schedule|message|write)\s+(?:a\s+)?(?:(?:whatsapp\s+)?(?:message|msg)\s+)?(?:to\s+)?(?<to>.+?\s+(?:on|via|pe|par)\s+whatsapp.*?)\s*(?:\s(?:saying|that says|that|ki)[\s:]+|:\s*)(?<message>.+)$/isu,
  /^schedule\s+(?:a\s+)?whatsapp(?:\s+(?:message|msg))?\s+(?:to\s+|for\s+)?(?<to>.+?)\s*(?:\s(?:saying|that says|that)[\s:]+|:\s*)(?<message>.+)$/isu,
  // Mummy ko kal 9 baje whatsapp karo ki main aa rahi hoon
  /^(?<to>.+?)\s+(?:ko|को)\s+(?<extra>.*?)\s*(?:whatsapp|व्हाट्सएप)(?:\s+(?:message|msg|pe message|par message|पर मैसेज))?\s*(?:karo|kar do|kardo|bhejo|bhej do|karna|करो|कर दो|भेजो|भेज दो)\s*(?:ki|कि|:|,)?\s+(?<message>.+)$/isu,
  // Mummy ko kal 9 baje message karo ki main aa rahi hoon
  /^(?<to>.+?)\s+(?:ko|को)\s+(?<extra>.*?)\s*(?:message|msg|text|मैसेज)\s*(?:karo|kar do|kardo|bhejo|bhej do|karna|karke bolo|करो|कर दो|भेजो|भेज दो)\s*(?:ki|कि|:|,)?\s+(?<message>.+)$/isu,
  // Papa ko bolo ki main ghar pahunch gayi
  /^(?<to>.+?)\s+(?:ko|को)\s+(?:bolo|bol do|bata do|batao|kaho|keh do|बोलो|बोल दो|बता दो)\s+(?:ki|कि)\s+(?<message>.+)$/isu,
  // tell mom on WhatsApp I have reached
  /^(?:tell|text|ping|let|wish|drop|send)\s+(?<to>\S+(?:\s+\S+)?)\s+(?:know\s+)?(?:on|via|over)\s+whatsapp\s*(?:saying\s+|that\s+|:\s*)?(?<message>.+)$/isu,
  // drop Sameer a message saying the files are ready
  /^(?:drop|send|shoot)\s+(?<to>\S+(?:\s+\S+)?)\s+a\s+(?:whatsapp|message|msg|text)(?:\s+(?:message|on whatsapp))?\s*(?<extra>.*?)\s*(?:\s(?:saying|that says|that)[\s:]+|:\s*)(?<message>.+)$/isu,
  // send hi to Riya, Riya ko hi bolo
  /^(?:send|say)\s+(?:a\s+)?(?<message>hi|hello|hey|namaste|good (?:morning|night|evening)|thank you|thanks|sorry|congratulations|happy birthday)\s+(?:message\s+)?to\s+(?<to>.+)$/isu,
  /^(?<to>.+?)\s+ko\s+(?<message>hi|hello|hey|namaste|good (?:morning|night|evening)|thank you|thanks|sorry|congratulations|happy birthday)\s+(?:bolo|bol do|bhejo|bhej do|kaho|keh do|likho)$/isu,
  // message Rohan that the meeting is cancelled
  /^(?:message|text|msg)\s+(?<to>\S+(?:\s+(?!that\b|saying\b)\S+)?)\s+(?:that|saying)\s+(?<message>.+)$/isu,
  /^text\s+(?!(?:me|us|the|a|an|to|message|editor)\b)(?<to>\S+)\s+(?<message>.+)$/isu,
];

const ALARM = /^(?:set\s+(?:an?\s+)?(?:alarm|timer)|wake me up)\b/iu;
const REMIND = [
  /^remind me\s+(?<body>.+)$/isu,
  /^(?:set|add|create)\s+(?:a\s+)?reminder\s+(?:to\s+|for\s+)?(?<body>.+)$/isu,
  /^(?:mujhe\s+|मुझे\s+)?(?<body>.+?)\s+(?:ka reminder (?:lagao|laga do|set karo)|(?:ki\s+|ke liye\s+)?yaad (?:dilana|dila dena|dilao)|(?:की\s+|के लिए\s+)?याद (?:दिलाना|दिला देना|दिलाओ))$/isu,
  /^(?:please\s+)?(?:(?:don['’]?t|do not) let me forget|don['’]?t forget)\s+(?<body>.+)$/isu,
  /^set\s+(?:an?\s+)?(?:alarm|timer)\s+(?:for me\s+)?(?<body>.+)$/isu,
  /^(?:mujhe\s+)?(?<body>.+?)[,.]?\s+reminder\s+(?:set\s+)?(?:kar do|kardo|karo|laga do|lagao)$/isu,
  /^(?:i need|give me)\s+a\s+reminder\s+(?<body>.+)$/isu,
  /^(?:i have\s+)?(?:an?\s+)?(?<body>.+?)[,.]?\s+(?:put|add|save)\s+(?:it|this|that)\s+(?:in|to|on)\s+(?:my\s+)?calendar$/isu,
  /^(?<body>wake me up\s+.+)$/isu,
  /^(?:mujhe\s+)?yaad (?:dilana|dila dena)\s+(?:ki\s+)?(?<body>.+)$/isu,
];

const CALL = [
  /^(?:call|phone|ring|dial)\s+(?:up\s+)?(?!(?:it|me|this|that)\b)(?<to>.{2,60})$/isu,
  /^(?<to>.{2,60}?)\s+(?:ko|को)\s+(?:call|phone|फोन|कॉल)\s*(?:karo|kar do|kardo|lagao|laga do|milao|mila do|करो|कर दो|लगाओ)$/isu,
];
const HAND_OFF = /^(?:ask|tell|get|have|let|give(?:\s+this)?\s+to|send\s+this\s+to)\s+(chat ?gpt|claude|gemini|google gemini|meta ai|muse|meta muse)\s*(?:to\s+|:\s*|about\s+|,\s*)?(.+)$/isu;
const HAND_OFF_HI = /^(chat ?gpt|claude|gemini|meta ai|muse)\s+(?:se|ko)\s+(?:pucho|poocho|puchho|bolo|bol do|kaho|keh do)\s*(?:ki\s+)?(.+)$/isu;
const TASK = /^(?:add(?:\s+a)?\s+(?:task|to-?do)|new task|task|to-?do)\s*[:\-]?\s*(?:to\s+)?(.+)$/isu;
const TASK_LIST = [
  /^(?:add|put)\s+(.+?)\s+(?:to|on|in)\s+(?:my\s+|the\s+)?(?:(?:daily\s+)?tasks?|to-?do|to do|list)(?:\s*list)?$/isu,
  /^(?:meri\s+|mere\s+)?(?:list|task list|tasks?|to-?do(?:\s+list)?)\s+(?:mein|me|में)\s+(.+?)\s+(?:add karo|add kar do|daalo|dalo|daal do|dal do|likho|likh do)$/isu,
];
const REMEMBER = /^(?:remember|note(?:\s+down)?|yaad rakhna|yaad rakho|याद रखना|याद रखो)(?:\s+(?:that|ki|कि))?\s+(.+)$/isu;
const OPEN = [/^(?:open(?:\s+up)?|launch|start|run|take me to|go to|(?:i want to |let me )(?:use|open|see))\s+(.+)$/iu, /^(?:mujhe\s+)?(.+?)\s+(?:start karo|start kar do|dekhna hai|kholna hai|chalana hai)$/iu, /^(.+?)\s+(?:kholo|kholna|khol do|chalao|open karo|open kar do|खोलो|खोल दो|चलाओ)$/iu];

const OPEN_ANY = [/^(?:open(?:\s+up)?|launch)\s+(?:the\s+|my\s+)?(?!(?:an?|this|that|it|up)\b)(\S+(?:\s+\S+){0,2}?)(?:\s+app)?$/iu, /^(?!mujhe\b)(\S+(?:\s+\S+)?)(?:\s+app)?\s+(?:kholo|khol do|open karo|open kar do|खोलो|खोल दो)$/iu];
const action = (kind, params) => ({ type: 'action', action: { kind, params } });

export function readCommand(input, now = new Date()) {
  const whole = String(input).trim();
  const text = whole.replace(POLITE, '').trim();
  const short = text.replace(TAIL, '').trim();
  if (!short) return { type: 'chat' };
  let m;

  if ((m = text.match(TASK))) return { type: 'task', title: strip(m[1]) };

  for (const re of TASK_LIST) if ((m = short.match(re))) return { type: 'task', title: strip(m[1]) };

  if (/^(?:my name is|mera naam)\s+\S/iu.test(text)) return { type: 'remember', fact: short };
  if ((m = text.match(REMEMBER))) return { type: 'remember', fact: strip(m[1]) };

  if ((m = text.match(HAND_OFF) || text.match(HAND_OFF_HI))) {
    const app = findApp(m[1]);
    if (AI_APPS.includes(app)) return action('hand_off', { app, task: strip(m[2]) });
  }

  for (const re of WHATSAPP) {
    if (!(m = text.match(re))) continue;
    // A time counts only outside the message, so "meet me at 6" stays a message.
    const about = `${m.groups.to} ${m.groups.extra || ''}`.replace(/\s+(?:on|via|pe|par)\s+whatsapp/iu, ' ');
    const { date, rest } = findWhen(about, now);
    const who = strip(rest.replace(/^(?:this\s+)?(?:to|for)\s+/iu, ''));
    const isNumber = /^\+?[\d\s()-]{8,}$/.test(who);
    return action('whatsapp', { to: isNumber ? '' : who, phone: isNumber ? who : '', message: strip(m.groups.message), when: date });
  }

  for (const re of REMIND) {
    if (!(m = short.match(re))) continue;
    const { repeat, rest: once } = takeRepeat(m.groups.body);
    // Nobody asks to be woken in the evening without saying so.
    const { date, rest } = findWhen(once.replace(/^(wake me up .*?\b(?:[3-9]|1[01])(?:[:.]\d\d)?)(?=$| (?:today|tomorrow)$)/i, '$1 am'), now);
    let title = strip(rest.replace(/^(?:to|that|about|for|ki|कि)\s+/iu, '').replace(/^to\s+/iu, '').replace(/\s+(?:to|ko|ka|ki|ke|को|का|की|के)$/iu, ''));
    if (ALARM.test(short) && /^(?:for|me|up|an?|in|at)?$/i.test(title.replace(/^wake me up$/i, ''))) title = title.toLowerCase() === 'wake me up' ? 'Wake up' : /\btimer\b/i.test(short) ? 'Timer' : 'Alarm';
    if (!title || /^(?:mujhe|मुझे|me)$/iu.test(title)) return { type: 'ask', text: 'What should I remind you about? Say it with a time, like "remind me to call Mom at 6 pm".' };
    if (!date) return { type: 'ask', text: `When should I remind you to ${title}? Say it with a time, like "remind me to ${title} tomorrow at 6 pm".` };
    return action('reminder', { title, when: date, ...(repeat && { repeat }), ...(ALARM.test(short) && { via: 'alarm' }) });
  }

  for (const re of CALL) {
    if (!(m = short.match(re))) continue;
    const who = strip(m.groups.to);
    const isNumber = /^\+?[\d\s()-]{8,}$/.test(who);
    return action('call', { to: isNumber ? '' : who, phone: isNumber ? who : '' });
  }

  for (const re of OPEN) {
    if (!(m = short.match(re))) continue;
    const app = findApp(m[1]);
    if (app) return action('open_app', { app });
  }
  // "Open Camera": clearly an app, but not one XO can open.
  if ((m = OPEN_ANY.map((re) => short.match(re)).find(Boolean))) return { type: 'unknown_app', name: strip(m[1]) };

  for (const [re, place, query] of SEARCH) {
    if (!(m = short.match(re))) continue;
    const where = typeof place === 'string' ? place : place ? PLACE[m[place].toLowerCase()] : 'google';
    return action('search', { query: strip(m[query]), place: where });
  }

  return { type: 'chat' };
}
