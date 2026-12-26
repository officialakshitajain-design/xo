// German puts the verb last after "dass", and adds "zu" after "daran". A message or a
// reminder reads better the usual way round: "ich später komme" becomes "ich komme später".
const SUBJECT = /^(?:(?:ich|du|er|sie|es|wir|ihr|man|alles)|(?:der|die|das|mein|meine|dein|deine|sein|seine|ihre|unser|unsere|euer|eure)\s+\p{L}+)(?=\s)/iu;
// "anrufe" is two words in a plain sentence: "ich rufe an".
const SPLIT = /^(an|ab|auf|aus|ein|mit|vorbei|vor|nach|zurück|los|weg)((?:komm|ruf|geh|fahr|hol|bring|mach|nehm|schick|fang|steh|sag|bleib)\p{L}*)$/iu;

export function plainGerman(message, sentence) {
  const at = sentence.indexOf(message);
  if (at < 0 || !/\bdass\s+$/iu.test(sentence.slice(0, at))) return message;
  const subject = SUBJECT.exec(message)?.[0];
  const rest = subject && message.slice(subject.length).trim().split(/\s+/);
  if (!subject || /[,;:.!?]/.test(message)) return message;
  const verb = rest.pop();
  const split = SPLIT.exec(verb);
  return [subject, split ? split[2] : verb, ...rest, ...(split ? [split[1]] : [])].join(' ');
}

export const plainTask = (title, sentence) => (/\b(?:daran|dran|erinnere?|vergessen)\b/iu.test(sentence) ? title.replace(/(^|\s)zu (\p{Ll}+e?n)$/u, '$1$2') : title);
