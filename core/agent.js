// Decides what to do with a message: a built-in command first, then the chosen brain.
// It can only suggest actions through the gate. It has no way to run one. `unsure` marks a guess, which
// the screen asks about. Everything else is the person's own command, and runs at once.

import { toolList } from './actions.js';
import { APPS } from './apps.js';
import { quickAnswer } from './answers.js';
import { looksLikeStory, solveMaths, solveStory } from './maths.js';
import { newsReport, readBulletin, readHistory } from './bulletins.js';
import { readBook } from './book-words.js';
import { readBrowse } from './browse.js';
import { readCommand } from './commands.js';
import { everydayReply, rephrase } from './everyday.js';
import { readConnectorCommand } from './connector-commands.js';
import { hear } from './hindi.js';
import { readIntent } from './intent.js';
import { readLookup } from './lookup.js';
import { asksForPaper } from './paper.js';
import { readPlanning } from './plan-words.js';
import { readPostCommand } from './posts.js';
import { readProfileCheck } from './profile.js';
import { readSiteCheck } from './site.js';
import { findSkill, readSkill } from './skills.js';
import { acknowledges, asksWhatXoKnows, inDanger, smallTalk } from './smalltalk.js';
import { readDesign, rulesText } from './design-words.js';
import { readCreate } from './create-words.js';
import { readVoice } from './voice-words.js';
import { changeWords } from './scene.js';
import { kindFor, readBuild } from './prototype.js';
import { readStudio } from './studio.js';
import { teaches } from './teach.js';
import { needsTopic, readWriting } from './writer.js';
import { readVideoCheck } from './video-findings.js';

const HISTORY = 12;

export const rules = (now, facts = []) => `You are XO, a personal assistant. Always answer in English, even when the person writes in Hindi or Hinglish. Be brief, direct and honest. If you are not sure of a fact, say so.
You cannot see the internet, apps, files or messages. To search, open an app, prepare a WhatsApp message, set a reminder or hand a task to another AI, call the matching tool. Call a tool only when the person asked for exactly that, because XO does it at once. Never say it is done; XO shows that.
The time now is ${now.toString()}.${facts.length ? `\nThings this person asked you to remember:\n${facts.map((f) => `- ${f}`).join('\n')}` : ''}`;

const NO_BRAIN = 'I can\'t answer that one by myself. I can search for it, or hand it to an AI app you already have.';

function cannotOpen(name, env) {
  if (env.phoneApp) return `I can't find an app called ${name} on this phone. Check the name, or open it from your Home Screen.`;
  if (env.platform === 'ios') return `I can't open ${name} on an iPad. Apple only lets a web app like XO open certain apps, and I have no working link for this one. Please open it from your Home Screen.`;
  return `I can't open ${name} from a browser. I can open apps with a website, such as YouTube, Instagram and Gmail.`;
}

// Questions and writing requests need no sorting, which saves a small model's time.
// Anything that may need today's information is still sorted.
const ASKS = /^(?:why|how (?:do|does|did|can|could|should|to|are|is|much|many)|what(?:'s| is| are| does| do| should| if)|who|explain|define|write|draft|suggest|give me|help me|tell me|(?:can|could) you (?:give|help|write|explain|suggest|draft|polish|translate|summari[sz]e)|please (?:write|suggest|explain)|thanks?|thank you|hi|hello)\b/i;
const ASKS_BOOK = /^(?:what|who|whom|whose|which|when|where|why|how|did|does|is|are|was|were|explain|define|describe|tell me (?:about|why|how|what|who))\b|\b(?:kya|kaun|kab|kyu?o?n|kahan|kaise|kisne)\b|क्या|कौन|कब|क्यों|कहाँ|कहां|कैसे|किसने/iu;
const LIVE = /\b(?:today|tonight|tomorrow|now|near|nearby|nearest|weather|prices?|score|traffic|latest|current|news|route|tickets?|aaj|abhi|kal|whatsapp|remind|calendar)\b/i;
export const isPlainQuestion = (text) => ASKS.test(text.trim()) && !LIVE.test(text);

// Below this, XO says it is guessing. Chosen on tests/everyday.js and everyday-fresh.js.
const SURE = 0.8;

const MY_TASKS = /^(?:(?:what are|show|show me|list|read)\s+)?my (?:tasks|to-?do(?: list)?)\??$|^(?:mere|meri) (?:tasks?|list) (?:dikhao|batao|kya hai)$/i;

// "What is my plan for today": asks to see a plan, not to make one.
const MY_PLAN = /^(?:what(?:'s|s| is| are)|show(?: me)?|tell me|read)\s+(?:my|the)\s+plans?(?:\s+(?:for\s+)?(today|tomorrow|(?:this |the |my )?week))?[?.!]*$|^(?:mera |meri )?(?:(aaj|kal|is hafte|is week) (?:ka |ke liye )?)?(?:mera )?plan (?:kya hai|dikhao|batao|bata do|dikha do)[?.!]*$/i;
const readMyPlan = (text) => { const m = String(text).trim().match(MY_PLAN); return m && ({ tomorrow: 1, kal: 1, today: 0, aaj: 0 }[(m[1] ?? m[2] ?? 'today').toLowerCase()] ?? 'week'); };
const planTime = (d, day) => new Date(d).toLocaleString('en-IN', { ...(day && { weekday: 'short', day: 'numeric', month: 'short' }), hour: 'numeric', minute: '2-digit' });

// True when only a brain such as Gemini could handle this message.
export const needsBrain = (said, sort = null, now = new Date()) => (readBuild(said) ? !kindFor(said) : !smallTalk(said, now) && !readPlanning(said, now) && readMyPlan(hear(said).text) === null && !everydayReply(said) && !everydayReply(hear(said).text) && unknown(rephrase(hear(said).text), sort, now));
const unknown = (text, sort, now) => !solveMaths(text) && !readBook(text)?.clear && !teaches(text) && !readVoice(text) && !readCreate(text) && !readProfileCheck(text) && !readSiteCheck(text) && !readWriting(text) && !(readBuild(text) && kindFor(text)) && !smallTalk(text, now) && !readDesign(text) && !readStudio(text) && !readVideoCheck(text) && !MY_TASKS.test(text.trim()) && !quickAnswer(text, now) && readCommand(text, now).type === 'chat' && !readConnectorCommand(text, now) && !(readPostCommand(text, now)?.write === false) && !readLookup(text) && !asksForPaper(text) && !readBulletin(text) && !readHistory(text) && ['goal', undefined].includes(readBrowse(text)?.mode)
  && !(sort && !isPlainQuestion(text) && readIntent(sort(text), text, now).type !== 'chat');

const CHANGES = /^(?:please |now |and |also )*(?:make|turn|change|add|put|remove|draw)\s|\s(?:kar do|karo|bana do|banao|hatao|hata do|jodo|jod do|कर दो|करो|बना दो|बनाओ|हटाओ|हटा दो|जोड़ो|जोड़ दो)$/iu;
const NOT_CHANGES = /\b(?:tasks?|list|reminder|alarm|calendar|picture of|photo of|video|logo|notes|game|poster)\b|याद|अलार्म|टास्क|लिस्ट/iu;

const CREATING = {
  picture: ({ about }) => (about ? `Drawing it now: ${about}.` : 'Drawing something for you now.'),
  video: ({ about, photos }) => (photos ? 'Choose your photos, and I will turn them into a video straight away.' : about ? `Making the video now: ${about}.` : 'Making a short video now. Tell me what it should show, and I will make another.'),
  logo: () => 'Drawing a few logos now.',
  voice: ({ script, about }) => (script ? 'Making the voiceover now.' : about ? `I wrote a short script about ${about}, and I am reading it now. You can change the words.` : 'Yes. Your script goes on the screen that just opened. If I wrote one for you just now, I am already reading it.'),
  notes: ({ about }) => (about ? `Writing the notes by hand now: ${about}.` : 'Yes. Which subject? Write it on the screen that just opened.'),
};

// What the chat says above a piece of writing.
const wrote = (writing) => ({ type: 'write', writing, by: 'commands', text: needsTopic(writing) ? 'Yes. What is it about? Pick one, or type it.' : 'Here you go. You can change any word.' });

export function createAgent({ gate, getBrain, getFacts = async () => [], getTasks = async () => [], getSkills = async () => [], getCity = async () => '', getSorter = null, lookup = null, bulletins = null, connectors = null, browser = null, deduce = null, teacher = null, planner = null, books = null, env = {}, findPhone = async () => '', now = () => new Date() }) {
  // Puts back the person's own words where another person or app will read them.
  const inOwnWords = ({ kind, params }, heard) => {
    const next = { ...params };
    for (const key of ['message', 'title', 'task']) if (next[key]) next[key] = heard.own(next[key]);
    if (next.query && /[\u0900-\u097f]/.test(next.query)) next.query = heard.own(next.query);
    if (['whatsapp', 'call'].includes(kind) && next.to) next.to = heard.spelt(next.to);
    return { kind, params: next };
  };

  // Fills in a number the person used before. The card still shows it.
  const suggest = async (said, heard = null) => {
    const raw = heard ? inOwnWords(said, heard) : said;
    const numbered = ['whatsapp', 'call'].includes(raw.kind) && !raw.params?.phone && /^(.*?)\s+(?:(?:on|at|pe|par|ka)\s+)?(\+?\d[\d\s-]{8,}\d)$/i.exec(raw.params?.to ?? '');
    if (numbered) return gate.suggest({ ...raw, params: { ...raw.params, to: numbered[1], phone: numbered[2] } });
    if (['whatsapp', 'call'].includes(raw.kind) && raw.params?.to && !raw.params.phone) {
      const phone = await findPhone(raw.params.to);
      if (phone) return gate.suggest({ ...raw, params: { ...raw.params, phone } });
    }
    return gate.suggest(raw);
  };

  let drawn = ''; // what the last picture showed, so "make it night" can change it
  let askedTopic = null; // set after "What is it about?", so the next message can be just "coffee"
  let askedCity = null; // set after "Which city?", so the next message can be just "Delhi"

  // Facts and weather from the internet, unless the person switched look-ups off.
  async function look(text, asked, signal) {
    const wanted = asked.topic || asked.kind !== 'weather' ? asked : { ...asked, topic: await getCity() };
    if (!wanted.topic) {
      askedCity = wanted;
      return { type: 'answer', text: 'For which city?', by: 'lookup' };
    }
    if (!(await lookup.allowed())) return wanted.kind === 'weather' ? { type: 'answer', text: 'Looking things up is switched off in Settings.', by: 'lookup', offerSearch: text } : null;
    try {
      const found = await lookup[wanted.kind](wanted, signal);
      if (found) return { type: 'answer', by: 'lookup', ...found, ...(wanted.answersCity && { rememberCity: wanted.topic }) };
      return wanted.kind === 'weather' ? { type: 'answer', text: `I could not find a place called ${wanted.topic}.`, by: 'lookup', offerSearch: text } : null;
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      return { type: 'answer', text: error.message, by: 'lookup', offerSearch: text };
    }
  }

  // News, official warnings and this day in history, unless the person switched them off.
  // The headlines travel in `items`, which is only shown: it is never saved to the chat or given to a brain.
  async function tell(text, wanted, signal) {
    if (!(await bulletins.allowed())) return { type: 'answer', text: 'News and warnings are switched off.', by: 'bulletins', offerBulletins: text };
    if (wanted.kind === 'danger') return { type: 'answer', by: 'bulletins', ...(await bulletins.check(signal)) };
    if (wanted.kind === 'news') return { type: 'answer', by: 'bulletins', ...newsReport(await bulletins.news(wanted.topic, signal), wanted.topic, now().getTime()), ...(wanted.topic && { offerSearch: `${wanted.topic} news` }) };
    try {
      return { type: 'answer', by: 'bulletins', text: 'On this day in history:', items: await bulletins.today(signal) };
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      return { type: 'answer', by: 'bulletins', text: 'I could not reach Wikipedia. Please try again later.', offerSearch: text };
    }
  }

  // Work in the browser, through XO's add-on on the laptop. Returns null when this is about something else.
  async function browse(text) {
    const plan = readBrowse(text);
    if (!plan) return null;
    if (!(await browser?.version())) {
      const clearly = plan.mode !== 'steps' || plan.steps.length > 1 || /\bmy browser\b/i.test(text);
      if (!clearly) return null;
      return { type: 'answer', by: 'commands', text: env.platform === 'desktop' ? 'I can do that once XO\'s free browser add-on is on this laptop. The steps are in Settings, under "Your browser".' : 'I can only work in a browser on your laptop. Browsers on the iPad and phone do not let me.' };
    }
    const brain = plan.mode === 'goal' ? await getBrain() : null;
    if (plan.mode === 'goal' && !brain?.canSuggest) return { type: 'answer', by: 'commands', text: 'I can\'t plan an open task like that by myself. I can follow exact steps, such as "open example.com, click Contact and type hello in Message".' };
    return { type: 'request', requests: [gate.suggest({ kind: 'use_browser', params: { plan: JSON.stringify(plan), brain: brain?.id } })], text: '', by: 'commands' };
  }

  return {
    async handle(sentence, history = [], { onText, signal, step = false } = {}) {
      const heard = hear(sentence);
      let text = sentence;
      // `step` marks a line of a skill. A step cannot start, teach or delete a skill.
      if (!step) {
        const skills = await getSkills();
        const about = readSkill(text, skills) ?? readSkill(heard.text, skills);
        if (about?.type === 'skill_list') return { type: 'answer', by: 'commands', text: skills.length ? `Your skills:\n${skills.map((s) => `• ${s.text}: ${s.steps.join(', ')}`).join('\n')}` : 'You have not taught me a skill yet. Try: "When I say morning routine, show my tasks, tell me the weather and open WhatsApp".' };
        if (about) return about;
        const skill = findSkill(text, skills) ?? findSkill(heard.text, skills);
        if (skill) return { type: 'skill', skill };
      }

      // A script to read aloud can hold any words, so it is noticed before they are taken for a request. Danger comes first.
      const voiceover = inDanger(text) || (books && readBook(sentence)?.do === 'open') ? null : readVoice(sentence);
      if (voiceover) return { type: 'create', wish: voiceover, by: 'commands', text: CREATING.voice(voiceover) };

      const before = step ? '' : drawn;
      if (!step) drawn = '';
      const waitingTopic = step ? null : askedTopic;
      if (!step) askedTopic = null;
      const chat = smallTalk(text, now());
      const isCommand = (t) => [t, heard.text].some((x) => readCommand(x, now()).type !== 'chat' || readLookup(x)?.kind === 'weather' || MY_TASKS.test(x.trim()) || readMyPlan(x) !== null || books?.isCommand(x));
      // Planning a day comes early, because its list of things to do can hold any words. Danger still comes first.
      if (!chat && readMyPlan(heard.text) === null && !inDanger(text) && !inDanger(heard.text)) {
        const planned = await planner?.handle(sentence, (t) => isCommand(t) || isPlainQuestion(heard.text), signal);
        if (planned) return planned;
      }
      // A book on this device: "summarise chapter 3", "what does the book say about ...". See docs/books.md.
      if (books && !inDanger(text)) {
        const read = await books.command(sentence, heard.spelt) ?? (heard.text === sentence ? null : await books.command(heard.text));
        if (read) return read;
      }
      // While a lesson is open, an answer such as "danke" or a word such as "next" is for the teacher. Danger always comes first.
      if (!step && !inDanger(text)) {
        const taught = await teacher?.follow(sentence, history, isCommand);
        if (taught) return taught;
      }
      if (chat) return { type: 'answer', text: chat, by: 'commands' };
      text = heard.text;
      const asked = /[\u0900-\u097f]/.test(sentence) ? sentence : text;

      // "Make it night" right after a picture is about that picture.
      const changed = before && CHANGES.test(sentence) && !NOT_CHANGES.test(sentence) && (changeWords(before, sentence) ?? changeWords(before, text));
      if (changed) {
        drawn = changed;
        return { type: 'create', wish: { make: 'picture', about: changed }, by: 'commands', text: CREATING.picture({ about: changed }) };
      }

      // A vague request is worked out from what came before, then handled as the full one. See docs/insight.md.
      const meant = step ? null : await deduce?.(sentence) ?? (text === sentence ? null : await deduce?.(text, sentence));
      if (meant?.result) return meant.result;
      if (meant?.action) {
        try {
          return { type: 'request', requests: [await suggest(meant.action, heard)], text: meant.took, by: 'noticed' };
        } catch (error) {
          return { type: 'answer', text: error.message, by: 'noticed' };
        }
      }
      if (meant) {
        const full = await this.handle(meant.text, history, { onText, signal, step: true });
        return { ...full, text: [meant.took, full.text].filter(Boolean).join('\n') };
      }

      // What was said stays in the chat. From here on XO works with the same request in words it knows.
      const everyday = everydayReply(text, { tasks: await getTasks(), facts: await getFacts() });
      if (everyday) return { type: 'answer', by: 'commands', ...everyday, ...(everyday.search && { offerSearch: everyday.search }), ...(everyday.open && !(APPS[everyday.open].appleOnly && env.platform !== 'ios') && { offerOpen: everyday.open }) };
      text = rephrase(text);
      if (text !== sentence) {
        const second = smallTalk(text, now());
        if (second) return { type: 'answer', text: second, by: 'commands' };
      }

      if (asksForPaper(text)) return { type: 'answer', text: 'Here is your newspaper.', by: 'commands', openScreen: 'paper' };
      // Calendar and email are handled before any brain, and what they hold never reaches one.
      const connected = await connectors?.(text, signal);
      // XO's own plan is in the tasks too, so it can be shown before Google Calendar is connected.
      if (connected && !(connected.offerConnect && readMyPlan(text) !== null)) return connected;
      const profile = readProfileCheck(sentence) ?? readProfileCheck(text);
      if (profile) return { type: 'answer', by: 'commands', text: profile.username ? `Let us look at @${profile.username}.` : profile.mine ? 'Let us look at your profile.' : 'Yes. I can check any profile you can open.', offerProfile: profile };
      const post = readPostCommand(text, now());
      if (post) return { by: 'commands', ...post };

      // Pictures, videos and handwritten notes are made on their own screen, which starts at once.
      const create = readCreate(sentence) ?? readCreate(text);
      if (create?.make === 'picture' && !step) drawn = create.about;
      if (create) return { type: 'create', wish: create, by: 'commands', text: CREATING[create.make](create) };

      // XO writes everyday things itself. A strong brain, if the person added one, writes them better.
      const writing = readWriting(text);
      if (writing?.kind === 'caption') return { type: 'post_draft', write: Boolean(writing.topic), draft: { text: heard.own(writing.topic), hi: writing.hi }, by: 'commands' };
      if (writing && !(await getBrain().catch(() => null))?.canSuggest) {
        if (needsTopic(writing) && !step) askedTopic = writing;
        return wrote(writing);
      }

      // "Test my website" opens it in the browser when the add-on is there. Anything about Google goes to the website check.
      const tests = readBrowse(text)?.mode === 'test' && /\btest\b/i.test(text) && !/\b(?:seo|speed|google|rank\w*)\b/i.test(text);
      const site = readSiteCheck(text);
      if (site && !(tests && await browser?.version())) return { type: 'answer', by: 'commands', text: site.address ? 'Checking that page now.' : 'I can check your website. Which page?', offerSite: site };

      // Building happens on its own screen, which opens at once. Its code never enters the chat.
      const build = !writing && (readBuild(sentence) ?? readBuild(text));
      if (build) return { type: 'build', words: build.words, by: 'commands', text: build.words ? 'I am building it on the Build screen, where you can use it and change it.' : 'Your prototypes are on the Build screen.' };

      if (asksWhatXoKnows(text)) {
        const facts = await getFacts();
        return { type: 'answer', text: facts.length ? `You asked me to remember:\n${facts.map((f) => `• ${f}`).join('\n')}` : 'Nothing yet. Tell me with "remember that ...".', by: 'commands' };
      }

      const which = readMyPlan(text);
      if (which !== null) {
        const start = new Date(now()); start.setHours(0, 0, 0, 0); if (which === 1) start.setDate(start.getDate() + 1);
        const end = new Date(start); end.setDate(end.getDate() + (which === 'week' ? 7 : 1));
        const name = which === 'week' ? 'the next 7 days' : which ? 'tomorrow' : 'today';
        const list = (await getTasks()).filter((t) => !t.done && t.when && !t.allDay && new Date(t.when) >= start && new Date(t.when) < end).sort((a, b) => new Date(a.when) - new Date(b.when));
        return { type: 'answer', by: 'commands', text: list.length ? `Your plan for ${name}:\n${list.map((t) => `• ${planTime(t.when, which === 'week')}: ${t.title}`).join('\n')}` : `Nothing is planned in XO for ${name} yet. Say "plan my ${which === 'week' ? 'week' : 'day'}" and what you need to do.` };
      }
      if (MY_TASKS.test(text.trim())) {
        const open = (await getTasks()).filter((t) => !t.done).slice(-20);
        return { type: 'answer', text: open.length ? `Your open tasks:\n${open.map((t) => `• ${t.title}${t.when && !t.allDay ? `, ${planTime(t.when, true)}` : ''}`).join('\n')}` : 'You have no open tasks. Say "add task ..." to add one.', by: 'commands' };
      }
      // Photo and video editing happens on its own screen, which opens at once.
      const design = readDesign(text);
      if (design?.kind === 'design_rules') return { type: 'answer', text: `${rulesText()}\nTo use them, say "make a poster for ..." or "check my poster".`, by: 'lessons' };
      if (design) return { type: 'screen', screen: design.screen, words: design.words, text: design.screen === 'design' ? 'Yes. I will put your words into a few finished designs. You can add a photo there.' : 'Yes. Choose the graphic, and I will tell you what to change and why.', by: 'commands' };
      if (readVideoCheck(text)) return { type: 'screen', screen: 'check', words: 'video', text: 'Yes. Choose the video, and I will measure it here and tell you what to fix first.', by: 'commands' };
      const studio = readStudio(text);
      if (studio?.kind === 'screen') {
        const what = studio.screen === 'photo' ? 'photo and I will change its light and colours' : 'video and I will edit it';
        return { type: 'screen', screen: studio.screen, words: studio.words, text: `Yes. Choose a ${what} on this device. Your original stays as it is.`, by: 'commands' };
      }
      if (studio?.known) return { type: 'answer', text: studio.text, source: 'Source of these steps', link: studio.link, by: 'lessons' };
      const quick = quickAnswer(text, now());
      if (quick) return { type: 'answer', text: quick, by: 'commands' };

      // Exact maths. A command stays a command: "add task solve 2x = 4" is a task.
      const free = [sentence, text].every((t) => ['chat', 'action'].includes(readCommand(t, now()).type) && [undefined, 'search'].includes(readCommand(t, now()).action?.kind));
      const solved = free ? solveMaths(sentence) ?? (text === sentence ? null : solveMaths(text)) : null;
      if (solved) return { type: 'answer', text: solved.text, by: 'maths' };

      const inBrowser = await browse(text);
      if (inBrowser) return inBrowser;

      let command = readCommand(text, now());
      if (command.type === 'chat' && text !== sentence) command = readCommand(sentence, now());
      let by = 'commands';
      let brain = null;
      let unsure = false;
      if (command.type === 'chat') {
        // A short story with a sum in it. A strong brain, if the person added one, reads those itself.
        const story = !step && looksLikeStory(sentence) && !(await getBrain().catch(() => null))?.canSuggest && await solveStory(sentence);
        if (story) return { type: 'answer', text: story.text, by: 'maths' };
        // While a book is open, a question it really covers is answered from it.
        const page = !step && ASKS_BOOK.test(text.trim()) && !LIVE.test(text) && !readLookup(text)?.kind?.startsWith('weather') && await books?.maybe(text);
        if (page) return page;
        // A strong brain, if the person added one, teaches more freely.
        const lesson = !step && teacher && !(await getBrain().catch(() => null))?.canSuggest && (await teacher.start(sentence) ?? await teacher.start(text));
        if (lesson) return lesson;
        const bulletin = bulletins && readBulletin(text);
        if (bulletin) return tell(text, bulletin, signal);
        if (waitingTopic && text.trim().split(/\s+/).length <= 12 && !isPlainQuestion(text)) return wrote({ ...waitingTopic, topic: text.trim().replace(/^(?:it(?:'s| is) )?(?:about|on)\s+/i, '').replace(/[.!]+$/, '') });
        brain = await getBrain();
        const city = step ? null : askedCity;
        if (!step) askedCity = null;
        const wanted = lookup && (readLookup(text) ?? readHistory(text) ?? (city && text.trim().split(/\s+/).length <= 4 ? { ...city, topic: text.trim(), answersCity: true } : null));
        // A strong brain explains facts better, but no brain here can see today's weather.
        if (wanted && (wanted.kind === 'weather' || !brain || brain.id === 'device')) {
          const found = await look(text, wanted.topic ? { ...wanted, topic: /[\u0900-\u097f]/.test(wanted.topic) ? heard.spelt(wanted.topic) : wanted.topic } : wanted, signal);
          if (found) return found;
        }
        // An app XO knows, but not this step: a brain may know it, otherwise say what XO can teach.
        if (studio && !brain) return { type: 'answer', text: studio.text, source: 'Official help', link: studio.link, by: 'lessons', offerSearch: text };
        if (!brain && acknowledges(text)) return { type: 'answer', text: 'Okay. Tell me when you need something.', by };
        // XO's own small brain sorts what the commands missed. Gemini and Ollama do this themselves.
        const sorts = getSorter && (!brain || brain.sort) && !isPlainQuestion(text);
        if (sorts) {
          const form = (await getSorter())(asked);
          command = readIntent(form, sentence, now());
          if (command.type !== 'chat') {
            by = 'tiny';
            // A guess about another person is always checked first, however sure it is.
            const person = ['whatsapp', 'call'].includes(command.action?.kind);
            // In Hindi a message or a call always says "ko" or "se". Without it the guess is wrong.
            if (person && text !== sentence && !/(?:^|\s)(?:ko|se|को|से)(?=\s)/i.test(sentence)) command = { type: 'chat' };
            // Not sure it is a search: the answer below has a button for that, and asks nothing.
            else if (form.sure < SURE && command.action?.kind === 'search') command = { type: 'chat' };
            else unsure = person || form.sure < SURE;
          }
        }
        if (!brain && command.type === 'chat') {
          const book = !step && ASKS_BOOK.test(text.trim()) && await books?.openTitle();
          return { type: 'answer', text: book ? `${NO_BRAIN} I was not sure that ${book} answers it either, but I can show the closest pages.` : NO_BRAIN, by, offerApps: asked, offerSearch: asked, ...(book && { tries: [{ label: 'Look in the book', say: `In the book, ${asked}` }] }) };
        }
        // A small model cannot call tools reliably, but it can sort a sentence.
        if (!sorts && brain?.sort && !isPlainQuestion(text)) {
          command = readIntent(await brain.sort(text, { signal }), text, now());
          by = brain.id;
        }
      }
      if (unsure && command.type === 'task') return { type: 'answer', text: `Did you mean a task? If so, say "add task ${command.title}".`, by, offerSearch: text };
      if (unsure && command.type === 'remember') return { type: 'answer', text: `Should I remember that? If so, say "remember that ${command.fact}".`, by };
      if (command.type === 'task') return { type: 'task', title: heard.own(command.title) };
      if (command.type === 'remember') return { type: 'remember', fact: heard.own(command.fact) };
      if (command.type === 'unknown_app') return { type: 'answer', text: cannotOpen(command.name, env), by, offerSearch: command.name };
      if (command.type === 'ask') return { type: 'answer', text: command.text, by };
      if (command.type === 'action') {
        try {
          return { type: 'request', requests: [await suggest(command.action, heard)], text: '', by, unsure };
        } catch (error) {
          return { type: 'answer', text: error.message, by };
        }
      }

      // Words from the person's own books stay on the device.
      const recent = history.slice(-HISTORY).map(({ role, content, book }) => ({ role, content: book ? '(I answered from a book that stays on this device.)' : content }));
      while (recent.length && recent[0].role !== 'user') recent.shift();
      const messages = [{ role: 'system', content: rules(now(), (await getFacts()).slice(-40)) }, ...recent, { role: 'user', content: sentence }];
      let reply;
      try {
        reply = await brain.reply({ messages, tools: brain.canSuggest ? toolList() : [], onText, signal });
      } catch (error) {
        if (error.name === 'AbortError') throw error;
        // The brain is busy, offline or its free limit is used up. XO still does what it can.
        if (writing) return { ...wrote(writing), text: 'I wrote this one myself.' };
        // Never about a key: the extra brain is optional, and this works without it.
        return { type: 'answer', text: error.status ? NO_BRAIN : `${error.message} ${NO_BRAIN}`, by: 'commands', offerApps: asked, offerSearch: asked };
      }

      const requests = [];
      const problems = [];
      for (const call of (reply.calls || []).slice(0, 3)) {
        const known = toolList().some((t) => t.name === call.name);
        try {
          if (!known) throw new Error('XO does not know that action.');
          requests.push(await suggest({ kind: call.name, params: call.args }));
        } catch (error) {
          problems.push(`I could not prepare that action. ${error.message}`);
        }
      }
      const said = [reply.text?.trim(), ...problems].filter(Boolean).join('\n\n');
      if (requests.length) return { type: 'request', requests, text: said, by: brain.id };
      return { type: 'answer', text: said || 'I got an empty answer. Please try again.', by: brain.id };
    },
  };
}
