// Works out short or vague requests from what came before, the way an attentive person would:
// "same for Vivek", "call her", "the usual", "what about Pune?". See docs/insight.md.
//
// Returns null when the words stand on their own, otherwise one of
//   { text, took }    the full request in words XO knows, and how XO read it
//   { action, took }  the same, for something that must keep its exact content
//   { result }        an answer

import { readCommand } from './commands.js';
import { readBulletin } from './bulletins.js';
import { rephrase } from './everyday.js';
import { hear, spell } from './hindi.js';
import { readLookup } from './lookup.js';
import { personKey } from './names.js';
import { dueNow, habits, isPrivate, moments, report } from './observe.js';

const DAY = 864e5;
const E = '(?=$|\\s)'; // \b does not work after Hindi letters
const plain = (s) => rephrase(hear(s).text); // earlier messages, in words XO knows
const tidy = (s) => String(s).replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
  .replace(/^(?:(?:hey|ok|okay|so|and|now|accha|acha|achha|aur|ab|to|xo|yaar|please|pls|अच्छा|और|अब|तो|यार|एक्सओ|प्लीज़?)(?:\s*,\s*|\s+))+/iu, '')
  .replace(/(?:[\s,]+(?:please|pls|yaar|na|xo|ना|यार|प्लीज़?))*[\s.!?।]*$/iu, '');
const rx = (body) => new RegExp(`^(?:${body})$`, 'iu');

const NOTICED = [
  rx("what (?:have|did|do|can) you (?:noticed?|observed?|see|figured? out|deduced?|pick(?:ed)? up)(?: (?:about|on|in) (?:me|my habits))?(?: so far| lately| today)?|(?:read|analy[sz]e|observe|study|deduce|profile) me(?: like .+)?|(?:what are|show me|tell me|show) my (?:habits|patterns)|tell me something (?:about (?:me|myself)|i (?:don't|do not) know about myself)|(?:any )?observations?(?: about me)?|(?:what|anything) (?:am i|i am|i'm) missing"),
  /(?:mere|meri|mera) (?:baare|bare) (?:mein|me|main) .*(?:notice|observe|dekha|samjh|pata chala)/i,
  /(?:meri|mere) (?:aadat(?:ein|e|en)?|habits?) (?:batao|bata do|kya)/i,
  /मेरे बारे में .*(?:नोटिस|ऑब्ज़?र्व|देखा|समझ|पता चला)|मेरी (?:आदत|आदतें|हैबिट्स?) (?:बताओ|बता दो|क्या)/u,
];
const MIND = rx("(?:can you )?(?:read|guess) my mind|guess what i (?:want|need|am thinking|'m thinking)(?: now)?|(?:do you )?know what i (?:want|need)(?: now)?|what do i (?:want|need)(?: now)?|(?:batao |guess karo )?(?:mujhe kya chahiye|main kya soch rah[ai] (?:hoon|hu|hun))|(?:बताओ )?(?:मुझे क्या चाहिए|मैं क्या सोच रह[ाी] (?:हूं|हूँ))|are you (?:a )?(?:psychic|mind ?reader|detective)|are you (?:like )?(?:patrick jane|the mentalist|sherlock(?: holmes)?)");
const HOW = rx("(?:but )?how (?:did|do|could|would) you (?:know|guess|figure)(?: (?:that|this|it))?(?: out)?|why (?:did|do) you (?:say|think|suggest) (?:that|this|so)|(?:tumhe|tumko|aapko|tujhe) (?:kaise|kese) pata(?: chala)?|(?:kaise|kese) pata(?: chala)?(?: (?:tumhe|tumko|aapko))?|(?:तुम्हें|तुमको|आपको|तुझे )? ?कैसे पता(?: चला)?");
const STOP = rx("(?:stop|don't|do not) (?:noticing|observing|watching|tracking|studying)(?: (?:me|things|my habits))*|mind your own business|(?:notice|observe) karna band (?:karo|kar do)|नोटिस करना बंद (?:करो|कर दो)");
const START = rx('(?:start|resume) (?:noticing|observing)(?: (?:me|things|my habits|again))*|notice my habits(?: again)?');

const USUAL = rx("(?:do |open |play |start |show me |give me |get me )?(?:the |my )?(?:usual|regular)(?: (?:thing|stuff|one|please|time))?|you know what (?:to do|i want)|(?:wahi|vahi) (?:roz|hamesha|rozana) (?:wala|wali|ka)(?: (?:karo|kar do|kholo|khol do|chalao|chala do))?|(?:roz|hamesha) (?:wala|wali|ka)(?: (?:kaam|cheez))?(?: (?:karo|kar do|kholo|khol do|chalao|chala do))?|(?:वही )?(?:रोज़?|हमेशा) (?:वाला|वाली|का)(?: (?:काम|चीज़?))?(?: (?:करो|कर दो|खोलो|खोल दो|चलाओ|चला दो))?");
const AGAIN = rx("(?:do |open |play |send |try |say |run |show )?(?:it |that |this |the same(?: thing)? )?(?:once )?(?:again|once more|one more time)|(?:do |open |play |send )(?:the )?same(?: thing)?|same(?: thing| again)?|repeat(?: (?:that|it))?|(?:phir ?se|dobara|dubara|ek baar aur|wapas)(?: (?:karo|kar do|kholo|khol do|chalao|chala do|bhejo|bhej do|dikhao|bolo))?|(?:wahi|vahi|same)(?: (?:wala|wali|cheez))?(?: (?:phir ?se|dobara))?(?: (?:karo|kar do|kholo|khol do|chalao|bhejo|bhej do))?|(?:वही )?(?:फिर से|दोबारा|एक बार और)(?: (?:करो|कर दो|खोलो|खोल दो|चलाओ|भेजो|भेज दो|दिखाओ|बोलो))?|वही(?: वाला| वाली)?(?: (?:करो|कर दो|खोलो|खोल दो|चलाओ|भेजो|भेज दो))?");
const NAME = "((?!(?:me|us|it|you|i|that|this|good|nice|great|thanks?|love|now|today|tomorrow|mujhe|usko|use|unko|isko|मुझे|उसको|उसे|इसको|उनको)(?:$|\\s))[\\p{L}\\p{M}.']+(?: [\\p{L}\\p{M}.']+)?)";
const TOO = [
  rx(`(?:send |do |say |tell )?(?:the )?same (?:thing |message |text )?(?:for|to|with) ${NAME}(?: (?:too|also|as well))?`),
  rx(`(?:to |tell |send (?:it |that |this )?to |call |message )?${NAME} (?:too|also|as well)`),
  rx(`${NAME} (?:ko|को) (?:bhi|भी)(?: (?:yahi|wahi|same|यही|वही|सेम))?(?: (?:bhejo|bhej do|bolo|bol do|batao|bata do|karo|kar do|call karo|message karo|msg karo|भेजो|भेज दो|बोलो|बोल दो|बताओ|बता दो|करो|कर दो|कॉल करो|मैसेज करो))?`),
];
const WHO = '(?:usko|use|usse|unko|unhe|unhein|isko|उसको|उसे|उनको|उन्हें|इसको)';
const TELL_EN = /^(?:tell|text|message|msg|whatsapp) (?:him|her|them)(?: (?:that|saying))? (.+)$/iu;
const SEND_EN = /^send (?:him|her|them) (?:a |another )?(?:message|msg|text|whatsapp)(?: (?:that|saying))? (.+)$/iu;
const TELL_HI = new RegExp(`^${WHO} (?:(?:whatsapp|व्हाट्सएप|व्हाट्सऐप) (?:pe|par|पर|पे) )?(?:(?:whatsapp|message|msg|व्हाट्सएप|मैसेज) (?:karo|kar do|bhejo|bhej do|करो|कर दो|भेजो|भेज दो)|bolo|bol do|bata do|batao|kaho|keh do|बोलो|बोल दो|बता दो|बताओ|कहो|कह दो)${E}(?: (?:ki|कि)${E})? (.+)$`, 'iu');
const CALL_ONE = rx(`(?:call|phone|ring) (?:him|her|them)(?: (?:up|back|now|again))*|${WHO} (?:call|phone|कॉल|फोन|फ़ोन) (?:karo|kar do|lagao|laga do|milao|करो|कर दो|लगाओ|लगा दो|मिलाओ)`);
const ABOUT = [/^(?:aur|और) (?!.*(?:batao|bata do|sunao|kuch|kya|बताओ|बता दो|सुनाओ|कुछ|क्या))(.{2,40}?)(?: (?:ka|ki|mein|me|का|की|में))?$/iu, /^(?:what about|how about|and what about) (.{2,60})$/i, /^and (?:in |for )?(.{2,40})$/i, /^(.{2,40}?) (?:ka|ki|mein|me) (?:kya|bhi)(?: (?:hai|haal hai|batao))?$/i, /^(.{2,40}?) (?:का|की|में) (?:क्या|भी)(?: (?:है|बताओ))?$/u];

const ago = (ms) => { const m = Math.round(ms / 6e4); if (m < 1) return 'just now'; if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`; const h = Math.round(m / 60); return h < 24 ? `${h} hour${h === 1 ? '' : 's'} ago` : 'yesterday'; };
const answer = (text, more = {}) => ({ result: { type: 'answer', text, by: 'noticed', ...more } });
const evidence = (notes) => notes.map((n) => `${n.text}\n${n.because}`).join('\n\n');

export function createDeducer({ getTrail, enabled = async () => true, now = () => new Date() }) {
  let waiting = null; // after "Riya or Vivek?", so the next message can be just the name
  let basis = ''; // why XO said its last clever thing, for "how did you know?"

  // `text` is redone only when doing it twice is harmless.
  const FOLLOW = (text) => { const t = tidy(text); return [USUAL, AGAIN, HOW, MIND, ...TOO, ...ABOUT].some((re) => re.test(t)); };
  const before = (messages, current) => {
    const said = messages.filter((m) => m.role === 'user');
    if (said.at(-1)?.content === current) said.pop(); // the message being answered is already saved
    return said.findLast((m) => !FOLLOW(m.content)) ?? null;
  };

  // Whoever was contacted last. Someone else within the hour before that makes it unclear.
  function lately(log, at) {
    const people = new Map();
    for (const r of log.toReversed()) {
      const age = at - new Date(r.at);
      if (['whatsapp', 'call'].includes(r.kind) && r.worked && r.decision !== 'refused' && r.params?.to && age < DAY && !people.has(personKey(r.params.to))) people.set(personKey(r.params.to), r);
    }
    const [last, ...others] = people.values();
    return last ? [last, ...others.filter((r) => new Date(last.at) - new Date(r.at) < 36e5)].slice(0, 3) : [];
  }

  // `sentence` is the message exactly as it was typed or spoken, which is how it is saved.
  async function read(input, sentence = input) {
    const open = waiting;
    waiting = null;
    // "and in Pune?" needs its first word, which tidy takes off.
    const text = tidy(input);
    const joined = String(input).trim().replace(/[\s?.!।]+$/u, '');
    if (!text || text.length > 400) return null;

    const picked = open?.people.find((p) => personKey(p.to) === personKey(spell(text)));
    if (picked) return { action: open.request(picked), took: '' };

    if (STOP.test(text)) { basis = ''; return { result: { type: 'noticing', on: false, text: 'Fair. I will keep my eyes to myself. Say "start noticing" if you change your mind.', by: 'noticed' } }; }
    if (START.test(text)) return { result: { type: 'noticing', on: true, text: 'Eyes open. I will speak up only when I have something.', by: 'noticed' } };
    if (HOW.test(text)) return basis ? answer(`${basis} No magic. I just count.`, { private: true }) : null;

    const on = await enabled();
    const at = now();
    const wantsReport = NOTICED.some((re) => re.test(text));
    if ((wantsReport || MIND.test(text)) && !on) return answer('You told me to stop noticing, so I have. Say "start noticing" to change that.');

    if (wantsReport) {
      const trail = await getTrail();
      const notes = report(trail, at);
      const seen = moments(trail, at);
      if (!notes.length) return answer(`Not enough yet, and I would rather be right than quick. I have ${seen.length === 1 ? 'one thing' : `${seen.length} things`} to go on from this device. Use me for a few days, then ask again.`);
      basis = notes.map((n) => n.because).join('\n');
      return answer(evidence(notes), { private: true, tries: notes.filter((n) => n.ask).slice(0, 3).map((n) => n.ask) });
    }
    if (MIND.test(text)) {
      const list = moments(await getTrail(), at);
      const [likely] = dueNow(list, at);
      if (!likely) return answer('I can\'t read minds. I count, and at this hour nothing you do repeats often enough for an honest guess. Tell me instead?');
      basis = `You ${likely.last.did} on ${likely.n} of the last ${likely.of} ${likely.dayName ? `${likely.dayName}s` : 'days'} around this time.`;
      return answer(`I can't read minds. But at this hour, my money is on ${likely.last.noun}.\n${basis}`, { private: true, tries: [{ label: likely.last.say[0].toUpperCase() + likely.last.say.slice(1), say: likely.last.say }] });
    }

    // From here on it is about following the talk, which works even with noticing turned off.
    const tell = text.match(TELL_EN) ?? text.match(SEND_EN) ?? text.match(TELL_HI);
    const calls = CALL_ONE.test(text);
    if (tell || calls) {
      const { log } = await getTrail();
      const people = lately(log, at);
      if (!people.length) return answer('Who do you mean? I have not seen you message or call anyone from here in the last day. Say it with the name.');
      const request = (person) => ({ kind: calls ? 'call' : 'whatsapp', params: { to: person.to, ...(person.phone && { phone: person.phone }), ...(tell && { message: tell[1] }) } });
      if (people.length > 1) {
        const names = people.map((r) => r.params.to);
        waiting = { people: people.map((r) => r.params), request };
        basis = `You were in touch with ${names.join(' and ')} within the same hour.`;
        return answer(`Who do you mean, ${names.join(' or ')}?`, { tries: names.map((name) => ({ label: name, say: name })) });
      }
      const [last] = people;
      basis = `${last.params.to} is the last person you ${last.kind === 'call' ? 'called' : 'wrote to'} from here, ${ago(at - new Date(last.at))}.`;
      return { action: request(last.params), took: `I take that to mean ${last.params.to}.` };
    }

    const too = TOO.map((re) => text.match(re)?.[1]).find(Boolean);
    if (too) {
      const { log } = await getTrail();
      const last = log.findLast((r) => r.worked && r.decision !== 'refused');
      if (last && ['whatsapp', 'call'].includes(last.kind) && last.params && at - new Date(last.at) < 36e5) {
        const to = /^[a-z]/.test(too) ? too[0].toUpperCase() + too.slice(1) : spell(too).replace(/^\p{Ll}/u, (c) => c.toUpperCase());
        const { message, when } = last.params;
        basis = `The last thing you did was ${last.kind === 'call' ? `call ${last.params.to || 'someone'}` : `write to ${last.params.to || 'someone'}`}, ${ago(at - new Date(last.at))}.`;
        return { action: last.kind === 'call' ? { kind: 'call', params: { to } } : { kind: 'whatsapp', params: { to, message, ...(when && new Date(when) > at && { when }) } }, took: last.kind === 'call' ? `Now ${to}.` : `The same message, now for ${to}.` };
      }
      return null;
    }

    if (USUAL.test(text)) {
      if (!on) return null;
      const list = moments(await getTrail(), at);
      const due = dueNow(list, at)[0];
      const pick = due ?? habits(list, at).find((h) => h.last.say && !h.dayName);
      if (!pick) return answer('You don\'t have a usual with me yet. Once you do something at about the same time on a few days, I will know what you mean.');
      basis = `You ${pick.last.did} on ${pick.n} of the last ${pick.of} ${pick.dayName ? `${pick.dayName}s` : 'days'}${due ? ' around this time' : ''}.`;
      return { text: pick.last.say, took: `Your usual: ${pick.last.noun}.` };
    }

    if (AGAIN.test(text)) {
      const { log, messages } = await getTrail();
      const said = before(messages, sentence);
      const did = log.findLast((r) => r.worked && r.decision !== 'refused');
      const latest = did && at - new Date(did.at) < DAY && (!said || did.at >= said.at) ? did : null;
      if (latest) {
        if (!['search', 'open_app', 'call', 'whatsapp', 'hand_off'].includes(latest.kind) || !latest.params) return null;
        const { when, ...params } = latest.params;
        basis = `It was the last thing you did here, ${ago(at - new Date(latest.at))}.`;
        return { action: { kind: latest.kind, params: when && new Date(when) > at ? latest.params : params }, took: 'Once more.' };
      }
      if (!said || at - new Date(said.at) > DAY) return null;
      const known = readCommand(plain(said.content), at).type;
      if (known === 'task' || known === 'remember') return null; // adding the same thing twice helps nobody
      const need = hint(tidy(said.content), { log, messages, tasks: [], facts: [] }, at);
      if (need) return need;
      return { text: said.content, took: '' };
    }

    const topic = ABOUT.map((re) => joined.match(re)?.[1]).find(Boolean);
    if (topic && topic.split(' ').length <= 5 && readCommand(rephrase(topic), at).type === 'chat') {
      const { messages } = await getTrail();
      const said = before(messages, sentence);
      if (!said || at - new Date(said.at) > 6e5) return null;
      const first = plain(said.content);
      const look = readLookup(first);
      const when = /^(?:today|tomorrow|tonight|aaj|kal)$/i.test(topic);
      const took = (x) => { basis = `You had just asked: "${said.content}".`; return { text: x, took: '' }; };
      if (look?.kind === 'weather') return took(when ? `weather ${look.topic ? `in ${look.topic} ` : ''}${topic}` : `weather in ${topic}${look.tomorrow ? ' tomorrow' : ''}`);
      if (when) return null;
      if (look?.kind === 'fact') return took(/^who\b|kaun/i.test(first) ? `who is ${topic}` : `what is ${topic}`);
      if (readBulletin(first)?.kind === 'news') return took(`${topic} news`);
      const command = readCommand(first, at);
      if (command.action?.kind === 'search') return took(`search ${command.action.params.place || 'google'} for ${topic}`);
      if (command.action?.kind === 'open_app') return took(`open ${topic}`);
      return null;
    }
    return hint(text, on ? await getTrail() : { log: [], messages: [], tasks: [], facts: [] }, at);
  }

  // Things people say when they need something but have not asked for it.
  function hint(text, trail, at) {
    if (LATE.test(text)) {
      const [person] = report({ log: trail.log }, at).filter((n) => n.kind === 'person');
      const name = person && trail.log.findLast((r) => r.params?.to && person.id === `person:${r.params.to.toLowerCase()}`)?.params.to;
      if (!name || isPrivate(name)) return answer('Then don\'t spend time on me. Say "tell" and a name, like "whatsapp Riya saying I am running late", and I will write it.');
      basis = person.because;
      return answer(`Then don't spend time on me. If it is ${name} who is waiting, one tap.`, { private: true, tries: [{ label: `Tell ${name}`, say: `whatsapp ${name} saying I am running late, sorry. See you soon.` }] });
    }
    if (HUNGRY.test(text)) return answer('Out, or in?', { tries: [{ label: 'Places near me', say: 'find restaurants near me' }, { label: 'Order food', say: 'order food' }, { label: 'Something quick to cook', say: 'recipe for a quick dinner' }] });
    if (UNWELL.test(text)) return answer('Sorry to hear it. I can\'t judge how serious it is, but I can find help close to you. If it is bad or getting worse, call 112.', { tries: [{ label: 'Chemist near me', say: 'find chemist near me' }, { label: 'Doctor near me', say: 'find doctor near me' }] });
    const choice = text.match(TORN);
    if (choice) return answer(`Flip a coin: heads is ${choice[1].trim()}, tails is ${choice[2].trim()}. Don't obey it. Notice which side you hope for while it is in the air.`, { tries: [{ label: 'Flip a coin', say: 'flip a coin' }] });
    if (FORGOT.test(text)) {
      const open = (trail.tasks ?? []).filter((t) => !t.done);
      const notes = report({ facts: trail.facts, tasks: trail.tasks }, at).filter((n) => ['date', 'waiting'].includes(n.kind));
      const lines = [...notes.map((n) => n.text), ...open.filter((t) => !notes.some((n) => n.id === `waiting:${t.id}`)).slice(0, 5).map((t) => `• ${t.title}`)];
      return lines.length ? answer(`Here is what I have. One of these, perhaps:\n${lines.join('\n')}`, { private: true }) : answer('If so, you never told me. You have no open tasks and no dates close by.');
    }
    return null;
  }

  return { read, because: (why) => { basis = why; } };
}

const LATE = rx("(?:i(?:'m| am) )?(?:running |getting |so |very )*late(?: for .+)?|(?:mujhe |main |mai )?(?:bahut )?(?:late ho rah[ai] (?:hoon|hu|hun)|der ho rahi hai|late ho gay[ai](?: (?:hoon|hu|hun))?)|(?:मुझे |मैं )?(?:बहुत )?(?:देर हो (?:रही|गई) (?:है)?|लेट हो (?:रहा|रही|गया|गई)(?: (?:हूं|हूँ))?)");
const HUNGRY = rx("(?:i(?:'m| am) )?(?:so |very |really )?(?:hungry|starving)|(?:mujhe )?(?:bahut )?(?:zor (?:se|ki) )?bh?ook+h? lag(?:i| rahi) hai|(?:मुझे )?(?:बहुत )?(?:ज़ोर (?:से|की) )?भूख लग(?:ी| रही) है");
const UNWELL = rx("(?:i (?:have|'ve got|got) )(?:a |an )?(?:bad |terrible |slight )?(?:headache|fever|cold|cough|stomach ?ache|toothache)|i(?:'m| am| feel| am feeling|'m feeling) (?:sick|unwell|ill|not well)|(?:i(?:'m| am) )?not feeling well|(?:mera |mere |mujhe )?(?:sar|sir|pet|daant)(?: mein)? (?:mein )?dard (?:hai|ho raha hai)|(?:mujhe )?(?:bukhar|bukhaar) hai|(?:meri )?tabiyat (?:kharab|theek nahi|thik nahi) (?:hai|lag rahi hai)|(?:मेरी )?तबीयत (?:खराब|ख़राब|ठीक नहीं) है|(?:मेरे |मेरा |मुझे )?(?:सर|सिर|पेट)(?: में)? दर्द (?:है|हो रहा है)|(?:मुझे )?बुखार है");
const TORN = /^i (?:can't|cannot|can not|don't know how to) (?:decide|choose|pick)(?: between)? (.{2,60}?) (?:and|or) (.{2,60})$/i;
const FORGOT = rx("(?:i think )?i(?:'m| am| have|'ve)? ?(?:forgot|forgotten|forgetting|missed|missing) something|what (?:did|have|am) i (?:forget|forgotten|forgetting)|(?:main |mai )?kuch bhool (?:rah[ai] (?:hoon|hu|hun)|gay[ai](?: (?:hoon|hu|hun))?)|(?:मैं )?कुछ भूल (?:रह[ाी]|गया|गई)(?: (?:हूं|हूँ))?");
