// Notices when someone wants words read aloud into a sound file, and takes out the script, the voice and the speed.
const NAME = "(?:voice[ -]?overs?|vo\\b|narrations?|dubbing|audio (?:file|version|clip)s?|ai voice|वॉइस ?ओवर|वॉयस ?ओवर|नैरेशन|ऑडियो(?: फाइल| फ़ाइल)?)";
const SOUND = "(?:audio|speech|voice|spoken words|sound file|mp3)";
const MAKE = '(?:make|create|generate|do|record|give|produce|prepare|turn|convert|want|need|add)';
const MADE = '(?:bana(?:o|do| do| de| dena|kar do| kar do| dijiye)?|banwa do|badal do|kar do|karo|chahiye|de do|taiyar karo|बनाओ|बना दो|बना दे|बनाइए|बनाना है|बनानी है|बना|बदल दो|कर दो|करो|चाहिए|दे दो)';
const re = (s, flags = 'iu') => new RegExp(s, flags);
const POLITE = /^(?:(?:hey |ok |hi )?xo[,!]?\s+)?(?:(?:please|pls|can you|could you|will you|i want(?: you)? to|i need(?: you)? to|help me(?: to)?|now|zara|mujhe|मुझे)\s+)*/iu;

// Writing a script, learning to record one in an app, and settings of other apps are something else.
const OTHER = /\b(?:write|likho|likh do|script (?:for|on|about) (?:an? |the |my )?voice ?-?over|voice ?-?over script|how (?:to|do|does|can)|kaise|which app|capcut|davinci|premiere|imovie|edits app|record my voice|my own voice|remove|delete|check|review|voice ?note to|song|sing)\b|लिखो|लिख दो|कैसे/iu;

const HEAD = [
  // "make a voiceover ...", "convert this to audio", "text to speech"
  re(`^(?:(?:i (?:want|need)\\s+)?${MAKE}\\s+)?(?:me\\s+|us\\s+)?(?:(?:an?|the|some|this|it|my script|this script|this text|the text|in|into|to|as|new|nice|good|short|hindi|hinglish|english|male|female|man'?s?|woman'?s?|deep|slow|fast|instagram|reel|reels|\\d+[- ]?(?:sec(?:ond)?s?|s))\\s+)*${NAME}\\b`),
  re(`^(?:convert|turn|change|make)\\s+(?:this|it|my|the|these)(?:\\s+(?:script|text|lines?|words))?\\s+(?:in|into|to|as)\\s+(?:an?\\s+)?(?:\\w+\\s+)?(?:${NAME}|${SOUND})\\b`),
  re('^text[ -]to[ -](?:speech|voice|audio)\\b|^(?:tts)\\b'),
  re('^(?:read|speak|say|narrate|dub)\\s+(?:out\\s+)?(?:this|it|the following|my script|this script|the script)(?:\\s+(?:script|text|out|aloud|out loud|loud|line|lines))*'),
  re(`^(?:ek |एक |is(?:ka|ki)? |iss? script (?:ka|ko|ki) |इसका |इस स्क्रिप्ट का |mere (?:reel|video) ke liye |mera |meri script ka )?(?:.{1,90}?\\s)?${NAME}\\s+(?:mein |में )?${MADE}`),
  re(`^(?:is ?ko|ise|इसको|इसे)\\s+(?:voice|awaaz|aawaz|audio|आवाज़|आवाज|वॉइस)\\s+(?:mein|me|में)\\s+(?:\\S+\\s+)?${MADE}`),
  re('^(?:is ?ko|ise|इसको|इसे)\\s+(?:padho|padh do|padhkar sunao|bolo|पढ़ो|पढ़ दो|पढ़कर सुनाओ)(?:\\s+(?:awaaz|audio) mein)?$'),
];
const MAN = /\b(?:male|man|man's|men|boy|guy|deep|mard|ladke|aadmi)\b|पुरुष|आदमी|लड़के/iu;
const WOMAN = /\b(?:female|woman|woman's|women|girl|lady|aurat|ladki)\b|महिला|औरत|लड़की/iu;

const wants = (head) => ({
  ...(WOMAN.test(head) ? { voice: 'F3' } : MAN.test(head) ? { voice: 'M4' } : {}),
  ...(/\b(?:slow|slowly|dheere)\b|धीरे/iu.test(head) ? { speed: 0.9 } : /\b(?:fast|quick|quickly|tez)\b|तेज़|तेज/iu.test(head) ? { speed: 1.12 } : {}),
});
const cap = (s) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

// Returns { make: 'voice', script, about, hi, voice?, speed? } or null. `about` is a subject XO should write a script on first.
export function readVoice(input) {
  const raw = String(input ?? '').normalize('NFC').replace(/[’‘]/g, "'").replace(/\r/g, '').trim();
  const text = raw.replace(POLITE, '');
  const found = HEAD.map((h) => text.match(h)).find(Boolean);
  if (!found) return null;
  const rest = text.slice(found[0].length);
  // The script comes after a colon, a new line or a quotation mark. Before that is the request itself.
  const cut = rest.search(/:|\n|["“]|(?:\s[-–—]\s)/u);
  const ask = `${found[0]}${cut < 0 ? rest : rest.slice(0, cut)}`;
  if (ask.length > 220 || OTHER.test(ask) || /\b(?:meeting|calendar|email|whatsapp)\b/i.test(ask)) return null;
  const script = cut < 0 ? '' : rest.slice(cut).replace(/^[\s:–—-]+/u, '').replace(/^["“]([\s\S]*?)["”]?$/u, '$1').trim();
  const hi = /\b(?:hindi|hinglish)\b|हिंदी|हिन्दी|[\u0900-\u097f]/iu.test(ask) || re(`\\s${MADE}(?:\\s|$)`).test(ask);
  const topic = (cut < 0 ? rest : rest.slice(0, cut)).match(/\b(?:about|on|for|regarding)\s+(?!(?:this|it|that|me|the following|following|these|my (?:reels?|videos?)|an? (?:reels?|videos?)|instagram|reels?|videos?|the (?:reel|video|script|text))\b)(.+)$/iu)?.[1]
    ?? ask.match(re(`${NAME}\\s+(?:mein |में )?${MADE}\\s+(?:.*?(?:ke liye|के लिए)\\s+)?(.+?)\\s+(?:ke baare mein|ke bare me|ke upar|के बारे में|के ऊपर)$`))?.[1]
    ?? ask.match(re(`^(.+?)\\s+(?:ke baare mein|ke bare me|ke upar|par|pe|के बारे में|पर)\\s+(?:\\S+ )?${NAME}`))?.[1];
  const about = script ? '' : cap((topic ?? '').replace(/\b(?:in|with|using)\s+(?:an?\s+)?(?:male|female|man's|woman's|deep|hindi|hinglish|english|slow|fast)\b.*$/iu, '').replace(/^(?:an?|the|my)\s+/i, '').replace(/[.?!]+$/, '').trim());
  return { make: 'voice', script, about, hi, ...wants(ask) };
}

// "... with a voiceover", said about a video.
export const wantsVoice = (text) => (re(`(?:\\bwith|\\band|\\bplus|\\baur|\\bke saath|\\bsaath|\\badd|और|के साथ)\\s+(?:(?:an?|the|my|ek|hindi|english|hinglish|male|female|man's|woman's|एक)\\s+)*(?:${NAME}|voice)|${NAME}\\s+(?:ke saath|के साथ|wal[ai]|वाल[ाी])`).test(text) ? wants(text).voice ?? 'F3' : '');
export const withoutVoice = (text) => text.replace(re(`\\s*(?:\\bwith|\\band|\\bplus|\\baur|\\bke saath|और)\\s+(?:(?:an?|the|my|ek|hindi|english|hinglish|male|female|man's|woman's|एक)\\s+)*(?:${NAME}|voice)(?:\\s+(?:on it|in it|too|also|bhi|ke saath|के साथ))?|${NAME}\\s+(?:ke saath|के साथ|wal[ai]|वाल[ाी])\\s*`, 'giu'), ' ').replace(/\s+/g, ' ').trim();
