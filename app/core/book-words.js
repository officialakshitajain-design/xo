// Notices when a message is about a book on this device: reading it, asking it, a chapter, a page or a quiz.
import { toNumber } from './book-text.js';
import { POLITE, TAIL } from './commands.js';

// Hindi letters to the words below. Only what is about books is changed.
const HINDI = [['किताबों|किताबें|पुस्तकें', 'books'], ['किताब|पुस्तक|बुक', 'book'], ['पीडीएफ', 'pdf'], ['अध्याय|पाठ|चैप्टर', 'chapter'], ['पन्ना|पन्ने|पेज|पृष्ठ', 'page'], ['सारांश|समरी', 'summary'], ['पढ़ लो|पढ़ो|पढ़ना|पढ़ें|पढ़िए', 'padho'], ['पढ़ाओ|पढ़ा दो', 'padhao'], ['समझाओ|समझा दो', 'samjhao'], ['बताओ|बता दो|बताइए', 'batao'], ['दिखाओ|दिखा दो', 'dikhao'], ['खोलो|खोल दो', 'kholo'], ['सवाल|प्रश्न', 'questions'], ['पूछो', 'poocho'], ['टेस्ट', 'test'], ['क्विज़|क्विज', 'quiz'], ['लो', 'lo'], ['में', 'mein'], ['से', 'se'], ['का', 'ka'], ['की', 'ki'], ['के', 'ke'], ['को', 'ko'], ['पर', 'par'], ['इस', 'is'], ['मेरी', 'meri'], ['मेरा', 'mera'], ['एक', 'ek'], ['पूरी', 'puri'], ['क्या', 'kya'], ['है', 'hai'], ['दो', 'do'], ['करो', 'karo']]
  .map(([from, to]) => [new RegExp(`(?<![\\p{L}\\p{M}])(?:${from.normalize('NFC')})(?![\\p{L}\\p{M}])`, 'gu'), to]);

const SUMMARY = '(?:summar(?:y|ies|i[sz]e)|short notes|key points|main points|main ideas?|gist|overview|saar|saransh|revision)';
const BOOK = '(?:e-?books?|books?|pdfs?|epubs?|novels?|text ?books?|kitab(?:ein|en|on)?|kitaab(?:ein|en|on)?|pustak(?:ein)?)';
const THE = '(?:(?:this|the|that|my|a|an|one|whole|entire|full|is|iss|ye|yeh|meri|mera|puri|poori|ek|big|long|fat|thick|new|another|any|some|\\d[\\d,]*[ -]?pages?(?: long)?|of|ki|ka)\\s+)*';
const NUM = '(?<n>[\\divxlc०-९]+(?:st|nd|rd|th)?|(?:twenty[ -])?[a-z]+)';
const CHAPTER = `(?:chapter|chap|ch|unit|lesson|adhyay|paath)`;
const rx = (s) => new RegExp(s, 'iu');

const PAGES = rx(`\\b(?:pages?|pg|p\\.)\\s*(?:number\\s*|no\\.?\\s*)?(?<a>\\d{1,4})(?:\\s*(?:to|-|–|se|till|until|and)\\s*(?:page\\s*)?(?<b>\\d{1,4}))?\\b`);
const CHAP = rx(`\\b${CHAPTER}\\s*(?:number\\s*|no\\.?\\s*)?${NUM}\\b`);
const CHAP_AFTER = rx(`\\b(?<n>first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\\d{1,3}(?:st|nd|rd|th)|last|next|previous|pehla|pehle|dusra|dusre|teesra|teesre)\\s+${CHAPTER}\\b`);
const PART = rx('\\b(?:book|part|volume)\\s+(?<n>\\d{1,2}|[ivx]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|first|second|third)\\b');
const IN_BOOK = rx(`\\b(?:in|from|of|about|by|does|do|did|as per|according to)\\s+${THE}${BOOK}\\b|\\b${BOOK}\\s+(?:mein|me|main|ke (?:hisab|anusar|according)|se|says?|tells?|mention)\\b|\\b${BOOK}\\s+(?:ka|ki|ke|par|pe)\\s+(?:${SUMMARY}|quiz|test|questions?|sawaa?l|chapters?)\\b`);

const READ = [
  rx(`^(?:(?:can|could|will|would) (?:you|it|xo) |i (?:want|need)(?: you)? to |please |let'?s |help me(?: to)? )*(?:read|study|learn|open|load|add|upload|import|scan|go through)(?: from)? ${THE}${BOOK}(?: (?:for me|now|with me|file|of mine|here))*$`),
  rx(`^(?:(?:kya )?(?:tum|aap|xo) )?(?:mujhe )?${THE}${BOOK}(?: file)?(?: ko)? (?:padho|padh lo|padhlo|padh do|padhna|padhna hai|padhni hai|padh sakt[ei] ho|read karo|study karo|add karo|kholo|upload karo|upload karni hai)$`),
  rx('^(?:(?:can|could) you |please )?(?:read|study|summari[sz]e|go through) (?:this|my|a|the) (?:(?:whole|big|long) )?(?:file|doc(?:ument)?)(?: for me)?$'),
  rx(`^(?:i have |here is |here's |take )${THE}${BOOK}$`),
];
const LIST = rx(`^(?:(?:show|list|open|see|which|what)(?: me)? )?(?:are )?(?:all )?(?:my|meri|the) (?:books|kitab(?:ein|en)|library|bookshelf)(?: (?:dikhao|do (?:i|you) have))?$|^(?:which|what) books (?:do (?:you|i) have|have you read|are there)$|^books$`);
const CLOSE = rx(`^(?:close|stop|leave|exit|put away) ${THE}${BOOK}$|^(?:answer|stop asking) without the book$|^${BOOK} band (?:karo|kar do)$`);
const CHAPTERS = rx(`^(?:(?:show|list|give|tell)(?: me)? )?(?:all )?(?:the |its )?(?:chapters?|contents|table of contents|chapter list)(?: list)?(?: (?:in|of) ${THE}${BOOK})?(?: (?:dikhao|batao))?$|^${THE}${BOOK} ke (?:sab |saare )?chapters?(?: (?:dikhao|batao|kya hai))?$|\\bhow many chapters\\b|\\bkitne chapters?\\b`);
const COUNT = /\b(\d{1,2})\s+(?:questions?|sawaa?l)\b/i;
const QUIZ = /\b(?:quiz|test|questions?|sawaal|sawal|mcqs?|practi[cs]e)\b/i;
const TEACH = /\b(?:teach|explain|learn|study|samjhao|padhao|sikhao|lesson)\b/i;
const OPEN_PAGE = rx(`^(?:(?:please )?(?:open|show|see|read|go to|turn to|what(?:'s| is)(?: written)? on|display)(?: me)? )?(?:the )?(?:page|pg)\\s*(?:number |no\\.? )?\\d{1,4}(?: (?:of|in|from) ${THE}${BOOK})?(?: (?:dikhao|kholo|padho|pe kya hai|par kya hai|please))*$`);
const FIND = rx(`^(?:find|search(?: for)?|look for|where (?:is|does|do)|dhundo)\\s+(?:the )?(?:words?|phrase|name|term)?\\s*["“']?(?<t>.+?)["”']?\\s+(?:appear |come up |mentioned |used |written )?(?:in|from|inside)\\s+${THE}${BOOK}$`);
// A book as a thing to buy, write, find or book, not one to read here.
const OTHER = rx(`\\b(?:buy|order|amazon|flipkart|price|review|recommend|suggest|best|write|publish|design|cover|poster|logo|picture|table|ticket|cab|taxi|hotel|flight|train|appointment|facebook|notebook|passbook|cheque ?book|macbook|send|whatsapp|remind\\w*|add task|download|kindle|bookmark|youtube|google|quote)\\b|\\bbook (?:a|an|my|the|me|tickets?)\\b`);

const chapterIn = (s) => {
  const word = (CHAP_AFTER.exec(s) ?? CHAP.exec(s))?.groups.n;
  if (!word) return null;
  if (/^(?:last|next|previous)$/i.test(word)) return word.toLowerCase();
  return toNumber({ pehle: 'pehla', dusre: 'dusra', teesre: 'teesra' }[word.toLowerCase()] ?? word);
};

const strip = (s) => s.replace(new RegExp(PAGES.source, 'giu'), ' ')
  .replace(new RegExp(`\\b(?:in|from|of|about|as per|according to|by)\\s+${THE}${BOOK}\\b`, 'giu'), ' ')
  .replace(new RegExp(`\\bwhat (?:does|do|did)\\s+${THE}${BOOK}\\s+(?:say|tell|mention|teach|explain)(?: (?:me|us))?(?: (?:about|on|of))?\\b`, 'giu'), ' what is ')
  .replace(new RegExp(`\\b${THE}${BOOK}\\s+(?:mein|me|main|ke (?:hisab|anusar|according)(?: se)?|se|ka|ki|ke|par|pe|kya kehti hai)\\b`, 'giu'), ' ')
  .replace(/\s+/g, ' ').trim();

// Gives { do, ... } or null. `clear` is false when the words could mean something else, so they count only
// while a book is open: "summarise chapter 3" needs a book, "my books" does not.
export function readBook(input) {
  let s = String(input).normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  if (!s || s.length > 300) return null;
  if (/[\u0900-\u097f]/.test(s)) for (const [re, to] of HINDI) s = s.replace(re, to);
  s = s.replace(POLITE, '').replace(TAIL, '').replace(/[?!.।]+$/u, '').trim();
  if (READ.some((re) => re.test(s))) return { do: 'open', clear: true };
  if (LIST.test(s)) return { do: 'list', clear: true };
  if (CLOSE.test(s)) return { do: 'close', clear: true };
  const called = new RegExp(`\\b${CHAPTER} called ["“'](?<t>.+)["”']`, 'iu').exec(s)?.groups.t;
  if (called) return { do: QUIZ.test(s.split(called)[0]) ? 'quiz' : /^teach/i.test(s) ? 'teach' : 'summary', topic: called, chapterNamed: true, clear: true };
  const same = /^(?:(?<q>quiz|test) me (?:on|about) |summari[sz]e |teach me )(?:this|it|that)(?: chapter)?$/i.exec(s);
  if (same) return { do: same.groups.q ? 'quiz' : /^teach/i.test(s) ? 'teach' : 'summary', this: true, clear: false };
  if (/\bvoice-?\s?overs?\b|\b(?:aloud|out loud)$|\b(?:male|female) voice\b|^read out\b/i.test(s)) return null; // the voice maker does these
  const list = CHAPTERS.test(s);
  if (!list && OTHER.test(s) && !IN_BOOK.test(s)) return null;
  const about = IN_BOOK.test(s) || rx(`\\b(?:this|the|my|is|meri|whole|entire)\\s+(?:whole |entire )?${BOOK}\\b`).test(s);
  const found = FIND.exec(s);
  if (found) return { do: 'find', topic: found.groups.t.trim(), clear: true };
  if (list) return { do: 'chapters', clear: about };
  if (OPEN_PAGE.test(s)) return { do: 'page', page: Number(PAGES.exec(s).groups.a), clear: about };
  const chapter = chapterIn(s);
  const part = PART.exec(s)?.groups.n;
  const p = PAGES.exec(s)?.groups;
  const pages = p ? [Number(p.a), Number(p.b ?? p.a)].sort((a, b) => a - b) : null;
  const where = { ...(chapter !== null && { chapter }), ...(part && { part: toNumber(part) }), ...(pages && { pages }) };
  const placed = chapter !== null || pages;
  const named = new RegExp(`\\b(?:the )?${CHAPTER} (?:on|about|called|named) (?<t>.+)$`, 'iu').exec(s)?.groups.t;
  if (named && !placed) return { do: QUIZ.test(s) ? 'quiz' : TEACH.test(s) ? 'teach' : 'summary', topic: named.trim(), chapterNamed: true, clear: true };
  if (!placed && !about) return null;
  const clear = about || chapter !== null;
  const whole = rx(`^(?:(?:please|give|me|make|a|an|the|of|short|quick|full|and|write|on|from|ka|ki|ke|do|karo|batao|bana|banao|lo|mera|meri|mujhse|my|is|this|whole|entire|puri|some|\\d+|in|about|all|book|part|one|two|three|${SUMMARY}|quiz|test|questions?|sawaa?l|mcqs?|practi[cs]e|teach|explain|learn|study|samjhao|padhao|sikhao|lesson|poocho|pucho|kya|hai|what|happens|tell|next|last|previous|first|second|third|chapter|page|ch|unit|${BOOK}|[\\divxlc]+)(?:\\s+|$))+$`);
  const topic = strip(s).replace(CHAP, ' ').replace(CHAP_AFTER, ' ').replace(/\s+/g, ' ').trim();
  if (rx(SUMMARY).test(s)) {
    const t = topic.replace(rx(`\\b${SUMMARY}\\b`), ' ').replace(/\b(?:give|me|a|an|the|make|write|short|of|on|about|ka|ki|ke|do|karo|batao|bana|please|and)\b/giu, ' ').replace(/\s+/g, ' ').trim();
    return { do: 'summary', ...where, ...(!placed && t && !whole.test(s) && { topic: t }), clear };
  }
  if (QUIZ.test(s) && !/^(?:what|why|how|who|when|where)\b/i.test(s)) {
    const on = /\b(?:on|about)\s+(.+)$/i.exec(topic)?.[1];
    return { do: 'quiz', ...where, count: Number(COUNT.exec(s)?.[1]) || 0, ...(!placed && on && !whole.test(s) && { topic: on }), clear };
  }
  if (TEACH.test(s) && placed && whole.test(s)) return { do: 'teach', ...where, clear };
  if (placed && whole.test(s)) return { do: pages && !rx(`\\b${CHAPTER}\\b`).test(s) && /^(?:page|pg)/i.test(s) ? 'page' : 'summary', ...(pages && { page: pages[0] }), ...where, clear };
  const question = topic.replace(/^what (?:does|do|did) say (?:about|on)\b/i, 'what is').replace(/\s+(?:in|from|of)$/i, '').trim();
  return question ? { do: 'ask', question, ...where, clear: about } : null;
}
