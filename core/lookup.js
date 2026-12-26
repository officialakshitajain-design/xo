// Spots questions that Wikipedia or a weather service can answer.
// Only the topic or the city is ever sent, not the conversation.

const tidy = (s) => s.trim().replace(/^["'“”]+|["'“”?.!।\s]+$/g, '').trim();
const TIME = '(?:today|tonight|tomorrow|now|right now|this week|aaj|kal|abhi)';
const WEATHER = /\b(?:weather|mausam|temperature|forecast)\b|\b(?:rain|raining|baarish|barish)\b.*\b(?:today|tomorrow|aaj|kal|in)\b|\b(?:aaj|kal)\b.*\b(?:baarish|barish)\b|मौसम|बारिश/iu;
const FILLER = new RegExp(`\\b(?:${TIME.slice(3, -1)}|what's|whats|what|is|the|how|how's|hows|tell|me|show|check|will|it|be|going|to|like|current|weather|mausam|temperature|forecast|rain|raining|baarish|barish|hogi|hoga|kya|kaisa|kaisi|hai|rahega|ka|ki|ke|mein|me|in|at|for|of|please|does|do|outside|batao|bata|do)\\b|मौसम|बारिश`, 'giu');

const FACT = [
  /^(?:what(?:'s| is| are| was| were)|who(?:'s| is| was| are| were)|where(?:'s| is| was)|tell me (?:something )?(?:interesting )?about|define|(?:what is the )?meaning of|explain|when (?:is|was))\s+(?:the\s+(?:meaning|definition) of\s+)?(?:an?\s+|the\s+)?(.+)$/i,
  /^(.+?)\s+(?:kya (?:hai|hota hai|hoti hai|hote hain)|kaun (?:hai|hain|tha|the|thi)|ke baare mein batao|kahan hai|क्या है|कौन है)$/iu,
];
const PERSONAL = /\b(?:my|mine|me|i|i'm|your|you|our|we|us|mera|meri|mere|tum|tumhara|aap|this|that|it|best|better|should|difference between)\b/i;

export function readLookup(input) {
  const text = tidy(String(input).replace(/’/g, "'").replace(/\s+/g, ' '));
  if (!text || text.length > 160) return null;
  if (WEATHER.test(text)) {
    const place = tidy(text.replace(FILLER, ' ').replace(/[,?]/g, ' ').replace(/\s+/g, ' '));
    if (place.split(' ').length > 4) return null;
    return { kind: 'weather', topic: place, tomorrow: /\b(?:tomorrow|kal)\b/i.test(text) };
  }
  for (const re of FACT) {
    const topic = text.match(re)?.[1];
    if (topic && !PERSONAL.test(topic) && topic.split(' ').length <= 9) return { kind: 'fact', topic: tidy(topic) };
  }
  return null;
}
