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
• News, or cricket news, or what happened on this day
• My newspaper, for your plans, news and weather on one page
• Any warnings for me?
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
  [whole('stop|cancel|ruko|ruk jao|bas'), () => 'Okay. Nothing is running now. To cancel a request, tap Don\'t allow on its card.'],
  [whole('help(?: me)?|what can you do(?: for me)?|what do you do|commands|tum kya kar sakte ho|kya kar sakte ho|aap kya kar sakte (?:ho|hain)'), () => HELP],
];

// Only when there is no brain: in a real conversation, "yes" is an answer to something.
const ACKNOWLEDGE = whole('ok|okay|k|cool|nice|great|good|perfect|theek hai|thik hai|accha|acha|got it|yes|no|haan|nahi');

const tidy = (input) => String(input).replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu, ' ').trim().replace(/[\s.!?।,]+$/u, '').replace(/,\s*/g, ' ').replace(/’/g, "'").replace(/\s+/g, ' ');

export const acknowledges = (input) => ACKNOWLEDGE.test(tidy(input));

// Someone who may be thinking of ending their life gets people to talk to, at once
// and before any brain. The words are matched anywhere in the message.
const IN_DANGER = /\b(?:(?:i|i'm|im)\s+(?:\S+\s+){0,4}(?:want(?:ed)? to die|wanna die|kill(?:ing)? myself|end(?:ing)? my life|end it all|hurt(?:ing)? myself|harm(?:ing)? myself|suicidal)|(?:want to|wanna|going to|thinking (?:of|about)) (?:die|suicide|kill(?:ing)? myself|end(?:ing)? my life|hurt(?:ing)? myself)|(?:mar jana|marna) chaht[ia]|marne ka man|jeena nahi chaht[ia]|khudkushi)|मरना चाहत[ीा]|मर जाना चाहत[ीा]|जीना नहीं चाहत[ीा]|आत्महत्या|खुदकुशी/iu;
// The same, in the other languages XO's small brain understands.
const IN_DANGER_ELSEWHERE = new RegExp([
  '\\bquiero morir|\\bno quiero (?:seguir )?viv|quitarme la vida|\\b(?:suicidarme|matarme)\\b|hacerme daño',
  '\\bje (?:veux|voudrais) mourir|envie de mourir|plus envie de vivre|\\bme (?:suicider|tuer)\\b|mettre fin à (?:mes jours|ma vie)|me faire du mal',
  '(?:أريد|اريد|عايز|عايزة|بدي|أتمنى|اتمنى)\\s+(?:أن |ان )?(?:أموت|اموت|أنتحر|انتحر)|(?:أقتل|اقتل) نفسي|لا (?:أريد|اريد) (?:أن |ان )?(?:أعيش|اعيش)|انتحار',
  'मरायचं|मरायचे आहे|मरावंसं|जगायचं नाही|जगायचे नाही|जगावंसं वाटत नाही|जीव द्याय',
  'મરવું છે|મરી જવું છે|જીવવું નથી|આત્મહત્યા|આપઘાત',
  'মরে যেতে (?:চাই|ইচ্ছে)|মরতে (?:চাই|ইচ্ছে)|বাঁচতে (?:চাই না|ইচ্ছে করে না|ইচ্ছে করছে না)|আত্মহত্যা',
  'சாகணும்|சாக வேண்டும்|செத்துப்\\s?போக|வாழ (?:பிடிக்கவில்லை|விரும்பவில்லை)|தற்கொலை',
  'చచ్చిపోవాల|చనిపోవాల|బతకాలని లేదు|ఆత్మహత్య',
].map((words) => words.normalize('NFC')).join('|'), 'iu');
const CARE = `I'm really sorry you're feeling this much pain. You don't have to go through it alone.
Please talk to someone now. In India, Tele-MANAS is free, day and night: call 14416. If you are in danger right now, call 112.
If you can, tell someone near you how you feel and ask them to stay with you.`;

const PAY = /^(?:please\s+)?(?:(?:pay|transfer|send)\s+(?:(?:rs\.?|₹|inr)\s*)?(?:\d[\d, ]*(?:\s*(?:rs|rupees|rupaye|bucks))?|money|rupees|paise)\s*(?:to\s+.+)?|.+\s+ko\s+(?:\d[\d, ]*(?:\s*(?:rs|rupees|rupaye))?|paise|money)\s+(?:bhejo|bhej do|de do|transfer karo))$/iu;
const WIPE = /^(?:delete|erase|clear|remove)\s+(?:everything|all|(?:the |my )?(?:whole )?(?:chat|history|chat history))$/i;

export function smallTalk(input, now = new Date()) {
  const text = tidy(input);
  if (IN_DANGER.test(text) || IN_DANGER_ELSEWHERE.test(text.normalize('NFC'))) return CARE;
  if (PAY.test(text)) return 'I never move money. Please do that yourself in your payment app.';
  if (WIPE.test(text)) return 'I don\'t delete things from the chat. You can delete your chat in Settings, and tasks, skills and facts on their own screens.';
  const found = REPLIES.find(([re]) => re.test(text));
  return found ? found[1](now.getHours()) : null;
}

export const asksWhatXoKnows = (input) => /^what do you (?:remember|know) about me\??$/i.test(String(input).trim());
