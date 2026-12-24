// Short replies to greetings and to questions about XO itself. These need no brain.
// Only a whole message counts, so "hi, remind me to ..." is still a command.

const HELP = `You can say things like:
• Search Google for cheap flights to Goa
• Open YouTube
• WhatsApp Riya saying I will be late
• Remind me to pay rent tomorrow at 10 am
• Add task buy milk
• Remember that I prefer short answers
• 18% of 2,450, or 5 feet in cm
• Weather in Delhi, or who is Kalpana Chawla
• When I say good morning, show my tasks and tell me the weather
I ask before I open or send anything, except what you choose to always allow.`;

const XO = '(?:\\s+(?:xo|there|dear|friend|buddy|bro|yaar))?';
const whole = (body) => new RegExp(`^(?:${body})${XO}$`, 'iu');

const REPLIES = [
  [whole('good night|bye|goodbye|see you|see you later|alvida|shubh ratri'), () => 'Bye! Your tasks and reminders are saved.'],
  [whole('good (?:morning|afternoon|evening)|gm|suprabhat'), (hour) => `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}! What should I do for you?`],
  [whole('hi+|hie|hy|hai|hello+|hey+|helo|hlo+|hlw|yo|hola|namaste|namaskar|नमस्ते|हाय|हाई|हैलो|हेलो|xo|hi hi|hello hello|hi hello|hello hi|hey hi'), () => 'Hi! What should I do for you? Say "help" to see what I can do.'],
  [whole('how are you(?: doing)?(?: today)?|how are things|what\'?s up|sup|kaise ho|kaisi ho|kaise hain(?: aap)?|aap kaise (?:ho|hain)|kya haal hai|कैसे हो'), () => 'I\'m ready to work. What should I do for you?'],
  [whole('thanks?(?: a lot| so much)?|thank you(?: so much| very much)?|thx|ty|shukriya|dhanyavaad|dhanyawad|धन्यवाद|शुक्रिया'), () => 'You\'re welcome!'],
  [whole('who are you|what are you|what(?:\'s| is) your name|introduce yourself|tum kaun ho|aap kaun (?:ho|hain)|tumhara naam kya hai'), () => 'I\'m XO, your personal assistant. I run on your own device and ask before I do anything. Say "help" to see what I can do.'],
  [whole('help(?: me)?|what can you do(?: for me)?|what do you do|commands|tum kya kar sakte ho|kya kar sakte ho|aap kya kar sakte (?:ho|hain)'), () => HELP],
];

// Only when there is no brain: in a real conversation, "yes" is an answer to something.
const ACKNOWLEDGE = whole('ok|okay|k|cool|nice|great|good|perfect|theek hai|thik hai|accha|acha|got it|yes|no|haan|nahi');

const tidy = (input) => String(input).replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu, ' ').trim().replace(/[\s.!?।,]+$/u, '').replace(/,\s*/g, ' ').replace(/’/g, "'").replace(/\s+/g, ' ');

export const acknowledges = (input) => ACKNOWLEDGE.test(tidy(input));

export function smallTalk(input, now = new Date()) {
  const text = tidy(input);
  const found = REPLIES.find(([re]) => re.test(text));
  return found ? found[1](now.getHours()) : null;
}

export const asksWhatXoKnows = (input) => /^what do you (?:remember|know) about me\??$/i.test(String(input).trim());
