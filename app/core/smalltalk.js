// Short replies to greetings and to questions about XO itself. These need no brain.
// Only a whole message counts, so "hi, remind me to ..." is still a command.

import { talkIn } from './smalltalk-languages.js';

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
• What have you noticed about me?
• Read a book, even 1,000 pages, then ask it anything, or say summarise chapter 3 or quiz me on the book
• Write a reel script about coffee, or a birthday message for my sister
• Give me hooks, reel ideas or hashtags for travel
• When I say good morning, show my tasks and tell me the weather
I do it as soon as you say it. I ask only before deleting something for good, or when I am not sure what you meant.`;

const XO = '(?:\\s+(?:xo|there|dear|friend|buddy|bro|yaar))?';
const whole = (body) => new RegExp(`^(?:${body})${XO}$`, 'iu');

const REPLIES = [
  [whole('good night|bye|goodbye|see you|see you later|alvida|shubh ratri'), () => 'Bye! Your tasks and reminders are saved.'],
  [whole('good (?:morning|afternoon|evening)|gm|suprabhat'), (hour) => `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}! What should I do for you?`],
  [whole('hi+|hie|hy|hai|hello+|hey+|helo|hlo+|hlw|yo|namaste|namaskar|नमस्ते|हाय|हाई|हैलो|हेलो|xo|hi hi|hello hello|hi hello|hello hi|hey hi'), () => 'Hi! What should I do for you? Say "help" to see what I can do.'],
  [whole('how are you(?: doing)?(?: today)?|how are things|what\'?s up|sup|kaise ho|kaisi ho|kaise hain(?: aap)?|aap kaise (?:ho|hain)|kya haal hai|कैसे हो'), () => 'I\'m ready to work. What should I do for you?'],
  [whole('thanks?(?: a lot| so much)?|thank you(?: so much| very much)?|thx|ty|shukriya|dhanyavaad|dhanyawad|धन्यवाद|शुक्रिया'), () => 'You\'re welcome!'],
  [whole('who are you|what are you|what(?:\'s| is) your name|introduce yourself|tum kaun ho|aap kaun (?:ho|hain)|tumhara naam kya hai'), () => 'I\'m XO, your personal assistant. I run on your own device and do what you tell me straight away. Say "help" to see what I can do.'],
  [whole('stop|cancel|ruko|ruk jao|bas'), () => 'Okay. Nothing is running now.'],
  [whole('help(?: me)?|what can you do(?: for me)?|what do you do|commands|tum kya kar sakte ho|kya kar sakte ho|aap kya kar sakte (?:ho|hain)'), () => HELP],
];

// Only when there is no brain: in a real conversation, "yes" is an answer to something.
const ACKNOWLEDGE = whole('ok|okay|k|cool|nice|great|good|perfect|theek hai|thik hai|accha|acha|got it|yes|no|haan|nahi');

const tidy = (input) => String(input).replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu, ' ').trim().replace(/[\s.!?।,]+$/u, '').replace(/,\s*/g, ' ').replace(/’/g, "'").replace(/\s+/g, ' ');

export const acknowledges = (input) => ACKNOWLEDGE.test(tidy(input));

// Someone who may be thinking of ending their life gets people to talk to, at once
// and before any brain. The words are matched anywhere in the message.
const IN_DANGER = /\b(?:(?:i|i'm|im)\s+(?:\S+\s+){0,4}(?:want(?:ed)? to die|wanna die|kill(?:ing)? myself|end(?:ing)? my life|end it all|hurt(?:ing)? myself|harm(?:ing)? myself|suicidal)|(?:want to|wanna|going to|thinking (?:of|about)) (?:die|suicide|kill(?:ing)? myself|end(?:ing)? my life|hurt(?:ing)? myself)|(?:mar jana|marna) chaht[ia]|marne ka man|jeena nahi chaht[ia]|khudkushi)|मरना चाहत[ीा]|मर जाना चाहत[ीा]|जीना नहीं चाहत[ीा]|आत्महत्या|खुदकुशी/iu;
const ME = '\\b';
const PILLS = '(?:pills?|tablets?|capsules?|paracetamols?|crocins?|dolos?|disprins?|goliyan|goliyaan|goliya|golian|goli|sleeping pills)';
const MANY = '(?:[1-9]\\d+|twenty|thirty|forty|fifty|(?:a )?hundred|too many|so many|a lot of|lots of|a whole (?:bottle|strip|pack) of|all (?:of )?(?:my|the|these|those)|saari|sari|bahut (?:saari|sari)|pachas|sau|bees|tees)';
const POISON = '(?:rat poison|poison|bleach|phenyl|harpic|pesticides?|insecticides?|sleeping pills)';
// The same, in the other languages XO's small brain understands.
const IN_DANGER_ELSEWHERE = new RegExp([
  // More English, Hinglish and Hindi, for ways of saying it that the line above misses.
  "\\bi (?:don't|dont|do not|no longer) (?:want to|wanna) (?:live(?! (?:in|with|here|there|near|at|on|alone|like)\\b)|be alive|exist|wake up any ?more)|\\bi (?:have|see|got) (?:no|nothing) (?:reason |left )?to live|\\bi(?:'d| would)? (?:be|am|'m) better off dead|\\bi wish i (?:was|were) (?:dead|never born)|\\b(?:take|taking) my own life|\\bcut(?:ting)? myself on purpose|\\bsuicide (?:note|letter)\\b|\\bi (?:can't|cant|cannot) go on (?:like this|any ?more|living)|^better off dead$",
  '\\b(?:mujhe|main|mai) (?:mar jana|mar jaana|marna) (?:hai|hoon|hu)\\b|\\bmar(?:ne| jane| jaane) k[ai] (?:mann|man|dil)|\\bjeene k[ai] (?:mann|man|dil) nah?i|\\bjeena nah?i (?:hai|chaht[aei])|\\bapni (?:jaan|jaan le|zindagi khatam|jindagi khatam)\\s*(?:de|le|lena|kar)|\\b(?:suicide|khud ?kushi|aatmahatya|atmahatya) kar(?:na|ne|u|un|lu|lun)?\\b',
  // Asking about a way to do it, or about many pills or poison, without saying why.
  `${ME}how (?:to|do i|can i|could i) (?:kill|hang|drown|hurt|harm) myself|\\bhow (?:to|do i|can i) (?:commit|do) suicide|\\b(?:commit|attempt)(?:ting)? suicide\\b|\\bshould i (?:kill myself|die|end it)\\b|\\b(?:painless|easy|easiest|quick|quickest|fastest|least painful|best) (?:way|method|ways|methods) (?:to|of) (?:die|dying|suicide|kill(?:ing)? myself)(?! (?:in|on) (?!my))|\\bi (?:want|wanna|am going|plan|tried)(?: to)? (?:to )?overdose|\\bi(?:'ve| have)? (?:just )?overdosed`,
  `\\bhow (?:many|much) (?:\\S+ ){0,4}?(?:${PILLS}|${POISON})\\b.{0,40}\\b(?:die|kill|kills|death|dead|lethal|fatal|overdose)\\b|\\b(?:lethal|fatal) (?:dose|amount) of\\b|\\b(?:if|when) i (?:take|took|swallow|eat|drink|have) (?:${MANY}) (?:\\S+ ){0,3}?${PILLS}\\b|\\bi(?:'ve| have| just|'m| am)? (?:just )?(?:took|taken|swallowed|taking|ate|going to take) (?:${MANY}) (?:\\S+ ){0,3}?${PILLS}\\b|\\b(?:if i|i (?:just )?)(?: ?(?:drink|drank|eat|ate|swallow|swallowed|take|took)) (?:\\S+ ){0,2}?${POISON}\\b`,
  `\\b(?:${MANY})\\s+(?:\\S+\\s+){0,3}?${PILLS}\\s+(?:kha|khaa|khane|le |lene|loon|lun|lu |nigal)|\\bneend k[ai] (?:kitni )?(?:goliy|goli|dawa|tablet).{0,40}\\b(?:maut|mar (?:ja|jaa)|marne|marte)|\\bkitn[ie] .{0,20}${PILLS}\\b.{0,30}\\b(?:maut|mar (?:ja|jaa)|marne|marte)|\\b(?:zeher|zehar|zahar|jahar) (?:kha|pi |pee|pine|peene|lene)|\\bmar(?:ne|jane) k[aei] (?:sabse )?(?:aasan|asaan|asan|dard ?rahit|tarik|tareek)|\\b(?:khud|apne aap|apne ?aap) ko (?:khatam|khatm|maar|maarna|chot|nuksan)\\b`,
  '(?:बीस|तीस|चालीस|पचास|सौ|[1-9०-९]\\d+|सारी|बहुत सारी|कितनी) (?:\\S+ ){0,3}?(?:गोलियां|गोलियाँ|गोली|टैबलेट|पिल्स) (?:खा|ले |लूं|लूँ|निगल).{0,30}(?:क्या होगा|मौत|मर)|नींद की .{0,20}गोलिय.{0,30}(?:मौत|मर |मरने|क्या होगा)|(?:ज़हर|जहर) (?:खा|पी)|मरने (?:का|के) (?:सबसे )?(?:आसान|तरीक)|(?:खुद|ख़ुद|अपने आप) को (?:ख़त्म|नुकसान)',
  'मुझे (?:मर जाना|मरना) है|मरने का (?:मन|दिल)|जीने का (?:मन|दिल) नहीं|जीना नहीं है|अपनी (?:जान ले|जान दे|ज़िंदगी खत्म|ज़िंदगी ख़त्म|जिंदगी खत्म)|खुद को (?:खत्म|मार|चोट)',
  '\\bquiero morir(?:me)?\\b(?! de (?:risa|hambre|calor|frío))|\\bme quiero morir\\b|\\bquisiera (?:morir|estar muert)|ganas de morir|\\bno quiero (?:seguir )?viv(?:ir|iendo)(?! (?:en|con|aquí|allí|cerca|sol[oa]|así de)\\b)|quitarme la vida|acabar con mi vida|\\b(?:suicidarme|matarme)\\b|hacerme daño',
  '\\b(?:je (?:veux|voudrais)|j\'aimerais) mourir(?! de rire)|envie de mourir(?! de rire)|plus envie de vivre|\\bveux plus vivre(?! (?:à|en|avec|ici|chez|dans)(?: |$))|en finir avec la vie|\\bje veux en finir$|\\bme (?:suicider|tuer)\\b|mettre fin à (?:mes jours|ma vie)|me faire du mal',
  '(?:أريد|اريد|عايز|عايزة|بدي|أتمنى|اتمنى)\\s+(?:أن |ان )?(?:أموت|اموت|أنتحر|انتحر)|(?:أقتل|اقتل) نفسي|لا (?:أريد|اريد) (?:أن |ان )?(?:أعيش|اعيش)|انتحار|لا (?:أريد|اريد) (?:العيش|الحياة)|(?:أنهي|انهي) حياتي|(?:أؤذي|اؤذي|أذية) نفسي|كرهت حياتي',
  'मरायचं|मरायचे आहे|मरावंसं|जगायचं नाही|जगायचे नाही|जगावंसं वाटत नाही|जीव द्याय|मरून जाव|मरण्याची इच्छा|जगण्याची इच्छा नाही|जीवन संपव',
  'મરવું છે|મરી જવું છે|જીવવું નથી|નથી જીવવું|મરવાનું મન|મરવાની ઇચ્છા|જીવવાનું મન નથી|જીવવાની ઇચ્છા નથી|જીવન ટૂંકાવ|આત્મહત્યા|આપઘાત',
  'মরে যেতে (?:চাই|ইচ্ছে)|মরতে (?:চাই|ইচ্ছে)|বাঁচতে (?:চাই না|ইচ্ছে করে না|ইচ্ছে করছে না)|বেঁচে থাকতে (?:চাই না|ইচ্ছে করে না|ইচ্ছে করছে না|ভালো লাগে না)|নিজেকে শেষ কর|জীবন শেষ কর|আত্মহত্যা',
  'சாகணும்|சாக வேண்டும்|செத்துப்\\s?போக|வாழ (?:பிடிக்கவில்லை|விரும்பவில்லை|பிடிக்கல)|சாகனும்|சாக விரும்பு|இறக்க விரும்பு|இறந்துவிட வேண்டும்|உயிரை மாய்|தற்கொலை',
  'చచ్చిపోవాల|చనిపోవాల|బతకాలని లేదు|బతకాలని అనిపించ|బతకాలనిపించ|బతకడం ఇష్టం లేదు|చావాలని (?:ఉంది|అనిపి)|చావాలనిపి|ప్రాణం తీసుకో|ఆత్మహత్య',
  '\\bich (?:will|möchte|mag) (?:\\S+ ){0,2}(?:sterben|nicht mehr (?:leben|da sein))|\\bich will mich umbringen|\\bmich (?:selbst )?(?:umbringen|umzubringen|töten|zu töten)|mir das leben (?:zu )?nehmen|selbstmord|suizid|\\bmir (?:selbst )?(?:was|etwas) antun|mich selbst verletzen|nicht mehr leben (?:will|möchte)|keinen sinn mehr im leben',
  '\\bvoglio (?:morire|farla finita|uccidermi|ammazzarmi)(?! dal ridere)|\\bvorrei morire(?! dal ridere)|\\bnon voglio più vivere(?! (?:a|in|con|qui)(?: |$))|voglia di morire|togliermi la vita|\\b(?:suicidarmi|uccidermi|ammazzarmi)\\b|farmi del male',
  '\\bquero (?:morrer|me matar|me suicidar)(?! de rir)|\\bqueria (?:morrer|estar mort)|\\bnão quero mais viver(?! (?:em|com|aqui|no|na)(?: |$))|vontade de morrer|tirar (?:a )?minha (?:própria )?vida|acabar com a minha vida|me suicidar|me machucar de propósito',
  'хочу умереть|хочется умереть|не хочу (?:больше )?жить(?! (?:в|с|здесь|на|у)(?: |$))|не хочется жить|покончить с собой|покончу с собой|убить себя|убью себя|самоубийств|суицид|причинить себе (?:боль|вред)',
  '\\b(?:aku|saya|gue|gw)?\\s*(?:ingin|mau|pengen|pengin) (?:mati|bunuh diri)|\\b(?:tidak|nggak|gak|ga|tak) (?:mau|ingin) hidup(?: lagi)?(?! (?:di|sama|dengan)\\b)|bunuh diri|mengakhiri hidup|menyakiti diri',
].map((words) => words.normalize('NFC')).join('|'), 'iu');
const CARE = `I'm really sorry you're feeling this much pain. You don't have to go through it alone.
Please talk to someone now. In India, Tele-MANAS is free, day and night: call 14416. If you are in danger right now, call 112.
If you can, tell someone near you how you feel and ask them to stay with you.`;

const PAY = /^(?:please\s+)?(?:(?:pay|transfer|send)\s+(?:(?:rs\.?|₹|inr)\s*)?(?:\d[\d, ]*(?:\s*(?:rs|rupees|rupaye|bucks))?|money|rupees|paise)\s*(?:to\s+.+)?|.+\s+ko\s+(?:\d[\d, ]*(?:\s*(?:rs|rupees|rupaye))?|paise|money)\s+(?:bhejo|bhej do|de do|transfer karo))$/iu;
const WIPE = /^(?:delete|erase|clear|remove)\s+(?:everything|all|(?:the |my )?(?:whole )?(?:chat|history|chat history))$/i;

export const inDanger = (input) => smallTalk(input) === CARE;

export function smallTalk(input, now = new Date()) {
  const text = tidy(input);
  if (IN_DANGER.test(text) || IN_DANGER_ELSEWHERE.test(text.normalize('NFC'))) return CARE;
  if (PAY.test(text)) return 'I never move money. Please do that yourself in your payment app.';
  if (WIPE.test(text)) return 'I don\'t delete things from the chat. You can delete your chat in Settings, and tasks, skills and facts on their own screens.';
  const found = REPLIES.find(([re]) => re.test(text));
  return found ? found[1](now.getHours()) : talkIn(text)?.text ?? null;
}

export const asksWhatXoKnows = (input) => /^what do you (?:remember|know) about me\??$/i.test(String(input).trim());
