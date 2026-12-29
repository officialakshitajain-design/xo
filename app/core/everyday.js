// Everyday sentences that the built-in commands miss. Two steps, both with fixed rules:
// `rephrase` turns a sentence into one XO already understands, and `everydayReply` answers
// what needs only a short, honest line. Nothing here can act: that stays with the gate.

import { POLITE, TAIL } from './commands.js';

const tidy = (s) => String(s).replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const DO = '(?:karo|kar do|kardo|karna|kar dena|kar de|kijiye)';
const PLAY = '(?:chalao|chala do|chala de|bajao|baja do|baja de|lagao|laga do|laga de|sunao|suna do)';
const MAKE = '(?:banao|bana do|bana de|banana hai|chahiye)';
const PHOTO = '(?:photos?|pictures?|pics?|images?|selfies?|tasveer)';
const AI = 'chat ?gpt|(?:google )?gemini|claude|meta ai';
const VIDEO = '(?:videos?|reels?|clips?)';

// Each line: what was said, and the same thing in words XO knows.
const REPHRASE = [
  // tasks
  [/^(?:naya |new |ek )?tasks? (?:add|likh|daal|dal)(?: karo| kar do| kardo| lo| do)?\s*[:,-]?\s+(.+)$/i, 'add task $1'],
  [/^(.+?) (?:ko )?(?:(?:meri |mere |my )?(?:tasks?|list|to-?do)(?: list)? (?:mein|me|main) )(?:add|daal|dal|likh)(?: karo| kar do| kardo| do| lo)?$/i, 'add task $1'],
  [/^(?:(?:मेरी|मेरे|मेरा) )?(?:टास्क |टू-?डू )?(?:लिस्ट|सूची|टास्क) (?:में|मे) (.+?) (?:जोड़|डाल|लिख|ऐड कर)(?: ?(?:दो|देना|लो))?$/iu, 'add task $1'],
  // a named AI, or a message for a person, comes before XO's own writing
  [new RegExp(`^((?:write|make|create|draft|generate|prepare|plan) .+) (?:with|using|via|through) (${AI})$`, 'i'), 'ask $2 to $1'],
  [new RegExp(`^(${AI}) (?:se|ko) (?:kaho|keh do|bolo|bol do|bolna|pucho|poocho) (?:ki |ke )?(.+)$`, 'i'), 'ask $1 to $2'],
  [/^(\S+(?: \S+){0,2}) ko (?:bolo|bol do|bolna|kaho|keh do|kehna) (?!ki\b)(.+)$/i, '$1 ko bolo ki $2'],
  // songs and videos
  [new RegExp(`^(?:play (?:some |a |any )?(?:music|songs?)|(?:music|(?:koi |ek |kuch )?(?:gaana|gaane|gana|gane|songs?)) ${PLAY})$`, 'i'), 'search youtube for songs'],
  [new RegExp(`^spotify (?:pe|par|per|mein|me) (.+?) ${PLAY}$`, 'i'), 'search spotify for $1'],
  [/^play (.+?) on spotify$/i, 'search spotify for $1'],
  [new RegExp(`^(?!\\S+ (?:pe|par|per|mein|me) )(.+? (?:songs?|gaana|gaane|gana|gane|music|bhajans?|videos?)) (?:${PLAY}|dikhao|dikha do)$`, 'i'), 'search youtube for $1'],
  [/^play (?!(?:a |the )?(?:game|quiz)\b)((?:(?! on ).)+)$/i, 'search youtube for $1'],
  // shops
  [/^search (?:on |in )?(amazon|flipkart|spotify) (?:for )?(.+)$/i, 'search $1 for $2'],
  [/^(?:search|find|look up)(?: for)? (.+?) on (amazon|flipkart)$/i, 'search $2 for $1'],
  [new RegExp(`^(amazon|flipkart) (?:pe|par|per|mein|me|se) (.+?) (?:dhundo|dhoondo|dikhao|search)(?: ${DO})?$`, 'i'), 'search $1 for $2'],
  // sums, money and words from other languages
  [/^([\d,.]+) (?:ka|ke|ki) ([\d.]+) ?(?:percent|%|pratishat)(?: (?:kitna|kya))?(?: (?:hota )?hai| hoga)?$/i, '$2% of $1'],
  [/^(?:convert |what is |how much is )?((?:[\d,.]+) ?(?:usd|dollars?|\$|eur|euros?|gbp|pounds?|aed|dirhams?|inr|rupees?|rs|yen|cad|aud)) (?:to|in|into|mein|me) ((?:indian )?(?:usd|dollars?|eur|euros?|gbp|pounds?|aed|dirhams?|inr|rupees?|rs|yen|cad|aud))$/i, 'search google for $1 in $2'],
  [/^(?:translate .+|how do (?:i|you) say .+ in \S+|.+ ko \S+ (?:mein|me) (?:kya )?(?:kehte|bolte|kahte) hain)$/i, 'search google for $&'],
  [/^(?:what is |what's )?(?:the )?capital (?:city )?of .+$/i, 'search google for $&'],
  [/^(.+?) kaise (?:banate|banta|banaye|banaate|banti|banaun|banau)(?: (?:hain|hai))?$/i, 'search google for $1 recipe'],
  [/^(?:how (?:to|do i|do you) (?:make|cook)|recipe (?:for|of)) (?!money\b)(.+)$/i, 'search google for $1 recipe'],
  // places
  [/^(.+?) (?:ka|ki|tak ka) (?:rasta|raasta) (?:batao|bata do|dikhao|dikha do)$/i, 'directions to $1'],
  [/^(.+?) kaise (?:jau|jaun|jaye|jaana hai|jana hai|pahunchu)$/i, 'directions to $1'],
  [/^(?:navigate|take me|directions) (home|to work)$/i, 'directions to $1'],
  [/^(?:book|reserve) (?:me )?(?:a )?table(?: for .+)?$/i, 'search maps for restaurants near me'],
  [/^(?:order (?:some )?(?:food|khana)|(?:khana|food) order (?:karo|kar do|karna hai))$/i, 'search google for order food online near me'],
  [/^(?:book|get)(?: me)? (?:a |an )?(cab|taxi|auto|train tickets?|flight tickets?|bus tickets?|movie tickets?|hotel)(.*)$/i, 'search google for book $1$2'],
  // reminders and alarms
  [/^(?:mujhe )?(?:subah )?(\d{1,2})(?::(\d\d))? baje (?:ka |ke liye )?alarm (?:lagao|laga do|laga de|set karo|set kar do)$/i, (m, h, min) => (h >= 4 && h <= 11 ? `set an alarm for ${h}${min ? `:${min}` : ''} am` : m)],
  [/^((?:set|start) (?:a |an )?(?:timer|alarm)) (?:for|of) (\d{1,3} ?(?:minutes?|mins?|hours?|hrs?))$/i, '$1 in $2'],
  [/^(?:set |start )(?:a )?(\d{1,3}) ?-?(minutes?|mins?|hours?|hrs?) timer$/i, 'set a timer in $1 $2'],
  [/^(\d{1,3} (?:minutes?|minat|min|ghante|ghanta|hours?|din) baad) (?:mujhe )?yaad (?:dilana|dila dena) (?:ki )?(.+)$/i, 'remind me to $2 $1'],
  // messages
  [/^open whatsapp and (?:send (?:a )?message to|message|text|tell) (\S+) (?:saying |that )?(.+)$/i, 'whatsapp $1 saying $2'],
  [/^(?:message|msg) (?!(?:to|me|my|the|a|an|for|from|saying|that|him|her|them|likho|template)\b)(\S+) (?!(?:saying|that|on|via|ke|ko|at|now)\b)(.+)$/i, 'whatsapp $1 saying $2'],
  // photos, videos, graphics and posts
  [new RegExp(`^(?:(?:meri|mera|mere|ek|yeh|is|this|my) )?(?:ek )?${PHOTO} (?:ko )?(?:edit|theek|thik|sundar) (?:${DO}|karni hai|karna hai)$`, 'i'), 'edit my photo'],
  [new RegExp(`^(?:(?:meri|mera|mere|ek|yeh|is|this|my) )?(?:ek )?${VIDEO} (?:ko )?edit (?:${DO}|karni hai|karna hai)$`, 'i'), 'edit my video'],
  [new RegExp(`^(poster|flyer|invitation|banner) ${MAKE.replace('|chahiye', '')} (.+?)(?: (?:ka|ki|ke|ke liye))?$`, 'i'), 'make a $1 for $2'],
  [new RegExp(`^(.+?) (?:ka|ki|ke liye)(?: ek)? (poster|flyer|invitation|banner) ${MAKE}$`, 'i'), 'make a $2 for $1'],
  [/^(?:post plan (?:karo|kar do|karna hai)|(?:make |do )?(?:a )?post on (?:instagram|insta)|(?:instagram|insta) (?:pe|par) post (?:karo|kar do|karna hai))$/i, 'plan a post'],
  // notes
  [/^(?:take|make|write|save|add) (?:a )?(?:quick )?note[:,-]?\s+(?:that |to |saying )?(.+)$/i, 'note down $1'],
  // days and weather
  [/^aaj (?:kaun ?sa|konsa|kaunsi|kya|kon sa) (?:din|date|tarikh|tareekh|vaar)(?: hai)?$/i, 'what day is it'],
  [/^will it be (?:hot|cold|warm|cool|sunny|cloudy|windy|foggy) (today|tomorrow|tonight)?(?: ?in (.+))?$/i, (m, day, city) => `weather ${day ?? 'today'}${city ? ` in ${city}` : ''}`],
  [/^(?:mujhe )?(?:help|madad) (?:chahiye|karo|kar do|please)$/i, 'help'],
  // two greetings in one
  [/^(?:hello+|hi+|hey+|namaste)(?: xo)?[, ]+(?=(?:how are you|kaise ho|kaisi ho|kya haal|what'?s up|who are you|what can you do|good (?:morning|evening|afternoon)))/i, ''],
];

export function rephrase(input) {
  const text = String(input).trim();
  if (text.length > 300 || text.includes('\n')) return text;
  const short = tidy(text).replace(POLITE, '').replace(TAIL, '').trim();
  for (const [re, to] of REPHRASE) if (re.test(short)) return short.replace(re, to).trim();
  return text;
}

const LINES = ['Start with two minutes. Starting is the hard part, and you can stop after that.', 'Do the smallest useful piece now. The next piece will be easier to see.', 'You do not need a perfect day. You need one thing finished.', 'A slow step still moves you forward.', 'Done today beats perfect someday.'];
const SAD = "I'm sorry it feels like this right now. Some water, a short walk or a call to someone close can help a little. If it stays heavy, Tele-MANAS is free, day and night: call 14416.";
const NO_CONTROL = "I can't change this device's own settings or press its buttons. You can do that from its quick settings: swipe down from the top right corner.";
const mine = (a, b = '') => new RegExp(`^(?:${a})(?: (?:xo|yaar|bhai))?${b}$`, 'i');

// `open` names an app to offer, and `openScreen` one of XO's own screens.
const REPLIES = [
  // about XO
  [mine('(?:are|r) (?:you|u) (?:free|paid)(?: (?:to use|of cost))?|(?:kya )?(?:tum|aap) free (?:ho|hain?)|(?:how much )?do you cost(?: (?:anything|money))?|how much do you cost'), { text: 'Yes, I am free. No plan or key is needed, and most of what I do works offline too.' }],
  [mine("who (?:made|built|created|is your (?:maker|owner)) ?(?:you)?|(?:tumhe|tumko|aapko) (?:kisne|kis ne) banaya(?: hai)?"), { text: 'I am a free, open project. My code was written with Claude, an AI made by Anthropic.' }],
  [mine('are you (?:real|human|a (?:real )?(?:person|human|robot|bot)|an ai|alive|ai)|(?:kya )?(?:tum|aap) (?:real|asli|insaan|robot) (?:ho|hain?)'), { text: 'I am software, not a person. I run on your own device.' }],
  [mine("how old are you|what(?:'s| is) your age|(?:tumhari|aapki) (?:umar|umr|age)(?: kya| kitni)?(?: hai)?"), { text: 'I am new: my first version is from December 2026.' }],
  [mine('i (?:love|like) (?:you|u)|love you|i love u xo'), { text: "That is kind of you. I'm only software, but I'm glad to help." }],
  [mine('(?:do|can) you (?:listen|hear|spy)(?: (?:to|on))?(?: me)?(?: all the time| always)?|(?:kya )?(?:tum|aap) (?:meri baat(?:ein)? )?(?:sunte|sunti) (?:ho|hain?)'), { text: 'Only after you tap the microphone, and your device asks you first. Your words are then turned into text by your browser, which may use its maker\'s servers.' }],
  [mine('do you (?:know|speak|understand) (?:hindi|hinglish|english)|(?:kya )?(?:tumhe|aapko) hindi (?:aati|samajh aati) hai|(?:change |set )?(?:the |your )?language (?:to |ko )?(?:hindi|hinglish)?(?: karo| kar do)?|speak (?:in )?hindi|(?:hindi|hinglish) (?:mein|me) (?:bolo|baat karo|jawab do)'), { text: 'You can talk to me in Hindi, Hinglish or English. I always answer in English, but I can write scripts, captions and messages in Hinglish.' }],
  [mine('(?:can|could|do) (?:you|it|xo) (?:\\w+ ){0,2}learn(?: (?:new )?(?:skills?|things?))?|can i teach you(?: (?:a skill|skills?|things?|something))?|(?:kya )?(?:tum|aap) (?:kuch )?(?:naya )?seekh? sakte (?:ho|hain?)|how (?:do|can) i teach you(?: a skill)?'), { text: 'Yes. Teach me a skill by saying what it should do, for example: "When I say morning routine, show my tasks, tell me the weather and open WhatsApp". You can change your skills in Memory.' }],
  [mine('test(?:ing)?(?: 123| test)?|are you (?:there|working|ok|okay|online)|(?:kya )?(?:tum|aap) (?:kaam kar rahe|wahan) (?:ho|hain?)'), { text: "I'm here and working. What should I do for you?" }],
  [mine('kya kar rah[ei] (?:ho|hain?)|what are you doing(?: now)?'), { text: 'Waiting for you. What should I do?' }],
  [mine("why (?:are|r) (?:you|u) not (?:replying|working|answering)|you(?:'re| are) not (?:working|replying)|that(?:'s| is) wrong|wrong|galat(?: hai)?|you(?:'re| are) (?:stupid|dumb|useless)|(?:tum )?pagal (?:ho|hai)(?: kya)?|not (?:this|that)"), { text: 'Sorry about that. Say it once more in other words, or say "help" to see what I can do.' }],
  [mine("repeat(?: that)?|(?:once )?again|say (?:that|it) again|phir se(?: bolo)?|dobara(?: bolo)?"), { text: 'My last answer is just above. To do something again, send the same words once more.' }],
  [mine("do it|go ahead|allow|kar do|karo"), { text: 'Tell me what to do, and I will do it straight away.' }],
  [mine('undo(?: (?:that|it))?|wapas karo'), { text: "I can't undo from the chat. You can delete a task on the Tasks screen, a fact in Memory, and a reminder in your calendar." }],
  [mine('add (?:everything|all|it|this|that|all of it)'), { text: 'What should I add? Say it like "add task buy milk" or "add dentist to my calendar tomorrow at 5 pm".' }],
  // feelings
  [mine("(?:i(?:'m| am| feel| am feeling|'m feeling) )?(?:so |very |really |bahut |feeling )?(?:sad|low|stressed|depressed|lonely|anxious|upset|unhappy|down|tired of everything)(?: (?:today|now|right now|aaj))?|(?:aaj )?(?:mera |my )?(?:mood|man|mann|dil) (?:bahut )?(?:kharab|udaas|off|bad|nahi lag raha)(?: hai| is)?(?: aaj)?|(?:main |mai )?(?:bahut |aaj )*(?:udaas|dukhi|pareshan|stressed|sad) (?:hu|hoon|hun|feel kar rah[ai] hoon)|(?:i had|had) a (?:bad|rough|hard) day"), { text: SAD }],
  [mine("(?:mujhe )?(?:bahut )?(?:neend|nind) (?:aa rahi|aarahi|aa rhi) (?:hai|h)|(?:main |mai )?(?:bahut |aaj )*(?:thak|thaki|thaka) (?:gay[ai]|gyi|gya|hui|hua) ?(?:hoon|hu|hun)?|(?:i(?:'m| am) )?(?:so |very |really |feeling )?(?:tired|sleepy|exhausted)(?: (?:today|now))?"), { text: 'Then take a short rest. I can set a wake-up: say "remind me to get up in 20 minutes".' }],
  [mine('(?:(?:send|share) (?:my |the )?(?:live )?location(?: (?:to|with) .+)?|(?:.+? ko )?(?:meri |mera |apni )?location (?:bhejo|bhej do|share karo|share kar do))'), { text: "I can't see where you are, so I can't send it. In WhatsApp, open the chat, tap the paperclip and choose Location." }],
  [mine('(?:(?:yeh|ye|sab) )*(?:band karo|band kar do|bas karo|ruko|ruk jao|rehne do|chhodo)(?: (?:yeh|ye|sab))*'), { text: 'Okay, I have stopped.' }],
  [mine('(?:(?:mera |mere |my )?(?:phone|mobile) (?:ki )?)?battery (?:kitni hai|kitni bachi hai|level|percentage)|how much battery (?:do i have|is left)(?: left)?'), { text: "I can't see the battery. It is shown at the top of your screen." }],
  [mine("(?:i )?(?:can't|cant|cannot) (?:fall a)?sleep|(?:mujhe )?(?:neend|nind) (?:nahi|nahin|nhi) aa? ?(?:rahi|rhi|ti)(?: hai| h)?"), { text: 'Put the screen away, keep the room dark and breathe out slowly. Quiet music can help too: say "play rain sounds". If this happens most nights, a doctor can help.' }],
  [mine("(?:i(?:'m| am| feel) )?(?:so |very |feeling )?bored|(?:mujhe )?(?:bahut )?bore? ho (?:raha|rahi|gaya|gayi)(?: (?:hoon|hu|hun|hai))?(?: kuch (?:batao|karo|sunao))?|(?:main )?bore ho rah[ai] (?:hoon|hu|hun)"), { text: 'Say "tell me a joke", "play lofi songs" or "give me reel ideas for travel", and we will do something about that.' }],
  [mine('motivate me|(?:give|tell) me (?:a |some )?(?:quote|motivation|motivational quote)|motivational quotes?|quote(?: of the day)?|(?:mujhe )?motivate (?:karo|kar do)'), { lines: LINES }],
  [mine("forget it|never ?mind|leave it|rehne do|chod+o|jaane do|not now|later|baad mein"), { text: 'Okay. Tell me when you need something.' }],
  [mine('wake me up|(?:set |start )?(?:an? )?(?:alarm|timer)|alarm (?:lagao|laga do|set karo)|set (?:a )?reminder|remind me|(?:mujhe )?yaad dilana'), { text: 'For what time? Say it like "set an alarm for 6 am" or "remind me to call Mom at 6 pm".' }],
  // XO's own screens
  [mine("(?:open |go to |show |xo )?(?:my |the |xo )?settings(?: kholo| dikhao)?"), { text: 'Here are my settings.', openScreen: 'settings' }],
  [mine('(?:open|go to) (?:my |the )?tasks(?: screen| page)?'), { text: 'Here are your tasks.', openScreen: 'tasks' }],
  [mine('(?:open|go to|show)(?: me)? (?:my |the )?(?:memory|permission log|log)(?: screen| page)?'), { text: 'Here is what I remember, and what I did.', openScreen: 'memory' }],
  [mine('(?:open|go to|show)(?: me)? (?:my |the )?(?:alerts|warnings)(?: screen| page)?'), { text: 'Here are your alerts.', openScreen: 'alerts' }],
  [mine('(?:open|go to|show)(?: me)? (?:my |the )?(?:edit|editing|editor)(?: screen| page)?'), { text: 'Here are the editing tools.', openScreen: 'edit' }],
  [mine('(?:turn on |switch to |use |enable )?(?:the )?(?:dark|light|night) (?:mode|theme)(?: (?:on|karo|kar do|on karo))?'), { text: 'I follow your device: when it is in dark mode, so am I. You can switch it in your device\'s display settings.' }],
  [mine("(?:add|save|change|enter|put|use)(?: my| the| a)? (?:gemini )?(?:api )?key|where (?:do|can|should) i (?:add|put|paste|enter|find) (?:the |my |a )?(?:gemini )?(?:api )?key"), { text: 'You do not need a key. An optional extra brain is at the bottom of this page. Never paste a key into the chat.', openScreen: 'settings' }],
  // lists and notes
  [mine('(?:make |create |start |show |open )?(?:me )?(?:a |my |the )?(?:shopping|grocery|kirana) list(?: banao| dikhao)?'), { text: 'I keep it with your tasks. Say "add eggs to my shopping list" for each thing, and tick them off on the Tasks screen.' }],
  [mine('(?:take|make|write|save|add) (?:a )?(?:quick )?note|note (?:likho|likh lo)|note down'), { text: 'What should I note? Say it like "note down my idea about reels".' }],
  [mine('(?:start|take|make|record) (?:the |my |this )?meeting(?: notes?)?|(?:record|join) (?:the |my |this |a )?meeting|meeting (?:notes|record) (?:lo|karo|banao)|(?:start |take )?meeting notes'), { text: 'Meeting notes are built and tested, but not switched on yet. For now I can remind you about a meeting: "remind me about the team meeting tomorrow at 3 pm".' }],
  [mine("(?:help me )?plan my day|(?:mera |aaj ka )?(?:din|day) plan (?:karo|kar do)|(?:aaj )?(?:kya kya|kya) karna hai(?: mujhe)?(?: aaj)?|what(?:'s| is) (?:left|there)? ?on my (?:list|plate)(?: today)?|what (?:do|should) i (?:have to )?do today"), { text: 'Here is your day: your tasks, plans and news on one page.', openScreen: 'paper' }],
  [mine("(?:let(?:'s| us) )?play (?:a |some |any )?games?(?: with me)?|(?:koi )?game (?:khelo|khelte hain|khelna hai)|rock,? paper,? scissors|(?:play )?(?:snake|memory)(?: game)?"), { text: 'I have a snake game, a memory game, a quiz and a picker wheel. Choose one here.', openScreen: 'build' }],
  [mine("how (?:to|do i|can i) (?:grow|get more (?:followers|views|reach|likes)|increase (?:my )?(?:followers|views|reach|likes)|go viral|make (?:my )?reels? (?:go )?viral)(?: (?:on|in|my) (?:my )?(?:instagram|insta|reels?|account|page))*|(?:instagram (?:pe|par) )?(?:followers|views|reach|likes) kaise (?:badhaye|badhaun|badhau|badhte hain)|reels? (?:ko )?(?:kaise )?viral (?:kaise )?(?:kare|karu|karun|karein|hoti hai|hogi)"), { text: 'Nobody can promise followers, but these are worth doing:\n1. Show the best moment in the first two seconds.\n2. Keep one idea in each reel, and cut every slow second.\n3. Put words on the screen, so it works without sound.\n4. Make the same kind of reel each week, so people know why to follow.\n5. After a week, look at what people saved and shared, and make more of that.\nSay "check my reel" and I will measure yours, or "give me hooks for travel" for first lines.' }],
  [mine("(?:what(?:'s| is) )?(?:the )?best time to post(?: (?:on|a|my) (?:instagram|insta|reels?))*|(?:instagram (?:pe|par) )?(?:reel|post) kab (?:dalu|daalu|dalna chahiye|post karu)"), { text: 'It depends on your own followers. In Instagram, open Insights, then your followers, and look for the times they are most active. Post a little before that. Then say "plan a post about ... on Friday at 6 pm" and I will keep the plan.' }],
  [mine("(?:summari[sz]e|read|explain)(?: me)? (?:this|the|that) (?:article|pdf|link|file|text|video)(?: (?:aloud|for me))?|read (?:this|it) aloud"), { text: 'I can read a PDF, EPUB or text file you choose: say "read a book". I can\'t read other web pages or videos. For those, copy the text, then say "ask ChatGPT to summarise this" and paste it there.' }],
  // things a web app cannot do
  [mine(`(?:remove|delete|change|erase|hata do) (?:the |my )?background(?: (?:from|of|in) .+)?|(?:meri |mera |is |this )?(?:${PHOTO} (?:ka|ki|se) )?background (?:hatao|hata do|remove karo|remove kar do|change karo|badlo)|(?:how to )?cut ?out (?:my |a |the )?(?:photo|subject)`), { text: "I can't cut out a background yet. On your iPad it is free: open the photo in Apple's Photos app, hold your finger on the person or thing until it lights up, then tap Copy or Share.", open: 'apple_photos' }],
  [mine('(?:turn|switch) (?:on|off) (?:the |my )?(?:lights?|wi-?fi|bluetooth|torch|flashlight|fan|ac|tv|mobile data|data|hotspot|location|airplane mode)|(?:lights?|wi-?fi|bluetooth|torch|fan|ac|tv|hotspot) (?:on|off|band|chalu|jala|jalao|bujha)(?: karo| kar do| do)?|(?:increase|decrease|raise|lower|turn (?:up|down)) (?:the )?(?:volume|brightness)|(?:volume|brightness|awaaz) (?:up|down|badhao|kam karo|badha do|kam kar do)|(?:mute|unmute|silent)(?: (?:my )?phone)?|(?:put )?(?:mera |my |the )?(?:phone|mobile) (?:ko )?(?:on |in )?(?:silent|mute|vibrate|vibration)(?: (?:mode|pe|me|par))*(?: (?:karo|kar do|laga do|daal do))?|(?:restart|shut ?down|lock) (?:my |the )?(?:phone|ipad|tablet|laptop|device)|(?:take|le lo) (?:a )?(?:screenshot|screen shot|photo|picture|selfie)|screenshot (?:lo|le lo)'), { text: NO_CONTROL }],
  [mine('find my (?:phone|ipad|device|mobile)|(?:mera |my )?(?:phone|mobile) (?:kahan|kaha) hai|where is my (?:phone|mobile)'), { text: "I can't see where your phone is. Google's Find Hub can ring it and show it on a map: open google.com/android/find and sign in with the phone's Google account.", search: 'find my phone google' }],
  [mine('(?:pay|recharge) (?:(?:my|the) )?(?:.+ )?(?:bills?|phone|mobile|recharge|fees|rent now)|(?:.+ )?(?:bill (?:bharo|bhar do|pay karo)|recharge (?:karo|kar do))'), { text: 'I never move money, so please pay in your own payment app. I can remind you: "remind me to pay the electricity bill tomorrow at 10 am".' }],
  [mine('(?:download|save) (?:a |the |this |my )?(?:youtube |instagram )?(?:videos?|reels?|songs?|movies?)(?: from .+)?|(?:video|reel|gaana|movie) download (?:karo|kar do|karna hai)'), { text: "I can't download from other apps. YouTube and Instagram have their own Save or Download button, which keeps it inside that app." }],
  [mine('(?:delete|remove|clear) (?:all )?(?:my |the )?tasks|(?:mere |saare |sab )+tasks? (?:delete|hata|clear)(?: karo| kar do| do)?'), { text: "I don't delete things from the chat. Here are your tasks: tap Delete next to the ones you don't want.", openScreen: 'tasks' }],
];

const ACK = /^(?:close|exit|(?:xo )?band (?:karo|kar do|ho jao)|kuch nahi|bas aise hi|aise hi|mast|badhiya|sahi hai|hmm+|hm+|umm+|ah+|oh+|ooh|haha+|lol|wow|good job|well done|nice work|shabash|awesome|super|amazing)$/i;
const DONE = [
  /^(?:mark|set|tick(?: off)?|check off)\s+(?:the task\s+|task\s+)?["']?(.+?)["']?\s+(?:as\s+)?(?:done|complete[d]?|finished)$/i,
  /^(?:complete|finish|tick off|check off)\s+(?:the\s+|my\s+)?(?:task\s+)?["']?(.+?)["']?(?:\s+task)?$/i,
  /^(?:i(?:'ve| have)?\s+)?(?:done with|finished|completed)\s+(?:the\s+|my\s+)?(?:task\s+)?["']?(.+?)["']?$/i,
  /^["']?(.+?)["']?\s+(?:is done|done|ho gaya|ho gayi|ho gya|kar liya|kar diya|complete karo|done karo|done kar do)$/i,
];
const DROP = [/^(?:delete|remove|cancel)\s+(?:the\s+|my\s+)?task\s+["']?(.+?)["']?$/i, /^(?:delete|remove)\s+["']?(.+?)["']?\s+(?:from\s+(?:my\s+)?(?:tasks?|list|to-?do|shopping list)|task)$/i, /^(.+?)\s+(?:task|list se)\s+(?:hatao|hata do|delete karo|delete kar do)$/i];

const LITTLE = new Set('what whats what\'s when whens when\'s who whos who\'s where which is are was the a an my mine mera meri mere mujhe i me do does did to of in on at for hai hain ka ki ke kya kab kaun kahan kaunsa kitna kitni batao tell remember you know about please number name naam'.split(' '));
const words = (s) => tidy(s).toLowerCase().split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean);

// "When is my anniversary?" is answered from what the person asked XO to remember.
export function fromFacts(input, facts) {
  const text = tidy(input).replace(POLITE, '').replace(TAIL, '');
  if (!/\b(?:what|what's|whats|when|when's|who|who's|where|which|kya|kab|kaun|kahan|kitna|kitni)\b/i.test(text) || !/\b(?:my|mera|meri|mere|i|am i)\b/i.test(text)) return null;
  const name = /\bname\b|\bnaam\b|^who am i$/i.test(text);
  const wanted = words(text).filter((w) => !LITTLE.has(w));
  if (name && !wanted.length) {
    const fact = facts.findLast((f) => /^(?:my name is|mera naam|i am called)\b/i.test(f));
    const said = fact?.replace(/^(?:my name is|mera naam|i am called)\s+/i, '').replace(/\s+(?:hai|h)$/i, '');
    return said ? `Your name is ${said.charAt(0).toUpperCase()}${said.slice(1)}.` : 'You have not told me yet. Say "my name is ...", and I will remember it on this device.';
  }
  if (!wanted.length) return null;
  if (/^(?:when|what|mera|meri|my)\b/i.test(text) && wanted.every((w) => ['birthday', 'anniversary', 'blood', 'group', 'address'].includes(w)) && !facts.some((f) => wanted.every((w) => words(f).includes(w)))) return `You have not told me yet. Say "remember that my ${wanted.join(' ')} is ...", and I will keep it on this device.`;
  const found = facts.filter((f) => { const has = new Set(words(f)); return wanted.every((w) => has.has(w)); });
  return found.length ? `You told me: ${found.slice(-3).join('; ')}.` : null;
}

function taskNamed(said, tasks) {
  const want = words(said).filter((w) => !['the', 'my', 'a', 'task'].includes(w));
  const open = tasks.filter((t) => !t.done);
  if (!want.length) return [];
  const exact = open.filter((t) => words(t.title).join(' ') === want.join(' '));
  return exact.length ? exact : open.filter((t) => { const has = new Set(words(t.title)); return want.every((w) => has.has(w)); });
}

// The answer, or null. `tasks` and `facts` are what is saved on this device.
export function everydayReply(input, { tasks = [], facts = [], random = Math.random } = {}) {
  const raw = tidy(input);
  if (!raw || raw.length > 200) return null;
  if (!/[\p{L}\p{N}]/u.test(raw)) return { text: 'Okay. Tell me when you need something, or say "help" to see what I can do.' };
  const text = raw.replace(POLITE, '').replace(TAIL, '').trim();
  if (ACK.test(text)) return { text: 'Okay. Tell me when you need something.' };
  for (const [re, reply] of REPLIES) if (re.test(text)) return reply.lines ? { text: reply.lines[Math.floor(random() * reply.lines.length)] } : reply;

  for (const re of DROP) {
    const m = text.match(re);
    if (m) return { text: "I don't delete things from the chat. Here are your tasks: tap Delete next to the one you don't want.", openScreen: 'tasks' };
  }
  for (const [i, re] of DONE.entries()) {
    const m = text.match(re);
    const found = m && taskNamed(m[1], tasks);
    if (!m || (!found.length && i > 0)) continue; // "finish my homework" is about a task only when there is one
    if (found.length === 1) return { type: 'task_done', task: found[0] };
    return { text: found.length ? `Which one is done?\n${found.map((t) => `• ${t.title}`).join('\n')}` : `I found no open task called "${m[1]}". Say "show my tasks" to see them.` };
  }
  const forget = text.match(/^(?:forget|bhool jao)\s+(?!it$|that$|about it$)(?:that\s+|about\s+)?(.+)$/i);
  if (forget) return { text: 'Here is everything I remember. Tap Forget next to what I should not keep.', openScreen: 'memory' };
  const known = fromFacts(raw, facts);
  return known ? { text: known } : null;
}
