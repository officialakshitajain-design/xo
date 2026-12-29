// Puts the parts together: storage, brains, the permission gate and the screens.
import { createAgent, needsBrain } from '../core/agent.js';
import { createConnectorAgent } from '../core/connector-agent.js';
import { createPlanAgent } from '../core/plan-agent.js';
import { CONNECTORS } from '../core/connectors.js';
import { addInstalledApps, AI_APPS, APPS } from '../core/apps.js';
import { ACTIONS, showTime } from '../core/actions.js';
import { findContact } from '../core/names.js';
import { createDeducer } from '../core/deduce.js';
import { createTeacher, lessonFor } from '../core/teach.js';
import { createLibrarian } from '../core/book.js';
import { createGate } from '../core/gate.js';
import { checkSkill } from '../core/skills.js';
import { cleanWriting, writeIt } from '../core/writer.js';
import { VERSION } from '../core/version.js';
import { createDeviceBrain, DEVICE_MODELS, removeDeviceModel, testDeviceModel } from '../adapters/brain-device.js';
import { createGeminiBrain, GEMINI_MODEL } from '../adapters/brain-gemini.js';
import { createOllamaBrain, listOllamaModels } from '../adapters/brain-ollama.js';
import { createBrowserLink } from '../adapters/browser.js';
import { createBulletins } from '../adapters/bulletins.js';
import { createConnectors } from '../adapters/connectors.js';
import { createLookup } from '../adapters/lookup.js';
import { connectPhone } from '../adapters/phone.js';
import { detectPlatform } from '../adapters/platform.js';
import { createRunner } from '../adapters/runner.js';
import { createSiteReader } from '../adapters/site.js';
import { openStore } from '../adapters/store.js';
import { createAlerts, itemList } from './alerts.js';
import { createPaper } from './paper.js';
import { createBooks } from './books.js';
import { createBrowse } from './browse.js';
import { canPick, pickNumber } from '../adapters/contacts.js';
import { copyButton, doneCard, pastCard, permissionCard } from './card.js';
import { connectorResult, connectorSettings } from './connectors.js';
import { el, icon } from './dom.js';
import { metaSettings } from './meta.js';
import { createNotes } from './notes.js';
import { posterSettings } from './poster.js';
import { createPosts } from './posts.js';
import { createPlans } from './planner.js';
import { createCreate } from './create.js';
import { createPrototypes } from './prototypes.js';
import { createProfileCheck } from './profile.js';
import { createSiteCheck } from './site.js';
import { deleteSkillCard, skillCard } from './skills.js';
import { createStudio } from './studio.js';
import { writingCard } from './writer.js';

const store = await openStore();
const platform = detectPlatform();
const phone = connectPhone(); // only inside XO's Android app
if (phone) addInstalledApps(phone.apps());
const env = { phoneApp: Boolean(phone), platform };
const newRow = (row) => ({ id: crypto.randomUUID(), at: new Date().toISOString(), ...row });

// Google does not allow its sign-in inside the Android app, so connected apps need a browser.
const connectors = createConnectors({ settings: store, address: new URL('./', location.href).href, available: !phone });

let doingSteps = false; // true while a skill runs, so XO stays open for its next step
const link = createBrowserLink();
const browse = createBrowse({ link, getBrain, platform });
const gate = createGate({
  run: createRunner({ platform, phone, connectors, browse: browse.run, mayLeave: () => !doingSteps }),
  env,
  // The log keeps what was done, but not the text of emails or other details from connected apps.
  record: ({ params, ...entry }) => { store.put('log', newRow(ACTIONS[entry.kind].connector ? entry : { ...entry, params })).catch(() => notice('XO could not save the list of what it did.')); },
});

async function getBrain() {
  const choice = await store.get('brain', 'commands');
  if (choice === 'gemini') {
    const key = await store.get('geminiKey', '');
    if (!key) return null;
    return createGeminiBrain({ key, model: await store.get('geminiModel', GEMINI_MODEL) });
  }
  if (choice === 'device') return createDeviceBrain({ size: await store.get('deviceModel', 'small') });
  if (choice === 'ollama') {
    const model = await store.get('ollamaModel', '');
    if (!model) throw new Error('Choose an Ollama model in Settings first.');
    return createOllamaBrain({ model });
  }
  return null;
}

const memory = async (type) => (await store.all('memory')).filter((m) => m.type === type);
const getSorter = async () => (await import('../core/tiny.js')).sortSentence; // 2 MB, so only when needed
const bulletins = createBulletins();
const alerts = createAlerts({ store, source: bulletins, log: (entry) => store.put('log', newRow(entry)), openScreen: (id) => show(id), onError: (error) => oops(error) });
const lookup = createLookup();
const paper = createPaper({
  store, source: bulletins, alerts, weather: lookup.weather, openScreen: (id) => show(id), onError: (error) => oops(error),
  getCity: async () => (await memory('city'))[0]?.text || (await alerts.place())?.district || '',
  addPlan: ({ title, when, allDay }) => store.put('tasks', newRow({ title, done: false, ...(when && { when, allDay }) })),
  waiting: () => (phone ? phone.upcoming() : null),
});
// What XO notices. It reads what is saved on this device and nothing else.
const getTrail = async () => {
  const [log, messages, tasks, facts, skills] = await Promise.all([store.all('log'), store.all('messages'), store.all('tasks'), memory('fact'), memory('skill')]);
  return { log, messages, tasks, facts: facts.map((f) => f.text), skills };
};
const noticing = () => store.get('noticing', true);
const deducer = createDeducer({ getTrail, enabled: noticing });
const notes = createNotes({ store, getTrail, enabled: noticing, because: deducer.because, command: (text) => command(text), onError: (error) => oops(error) });
const teacher = createTeacher({
  load: () => store.get('lesson', null),
  save: (lesson) => store.set('lesson', lesson),
  // Longer articles when the look-up can give them, or else the short fact, one sentence for each step.
  article: async (topic) => {
    if (!(await store.get('lookups', true))) return null;
    if (lookup.article) return lookup.article({ topic, simple: true });
    const fact = await lookup.fact({ topic });
    return fact && { title: fact.source.replace(/^Wikipedia: /, ''), points: fact.text.split(/(?<=[.!?])\s+(?=\p{Lu})/u), source: fact.source, link: fact.link };
  },
});
const books = createBooks({
  settings: store, onError: (error) => oops(error), log: (entry) => store.put('log', newRow(entry)),
  command: async (text) => { await show('chat'); if (text) await command(text); else ask.focus(); },
  tell: async (result) => { const live = bubble('assistant', ''); feed.querySelector('.welcome')?.remove(); feed.append(live); await showResult(result, live, ''); toEnd(); notice(result.text.split('. ')[0] + '.'); },
});
books.setOpener((options) => show('books', options));
const agent = createAgent({
  teacher,
  planner: createPlanAgent({
    isConnected: connectors.isConnected, read: connectors.read, getTasks: () => store.all('tasks'), getLog: () => store.all('log'),
    waiting: () => (phone ? phone.upcoming() : null),
  }),
  books: createLibrarian({ shelf: books.shelf, teacher }),
  deduce: deducer.read,
  bulletins: { ...bulletins, allowed: alerts.allowed, check: alerts.check },
  gate, getBrain, env,
  browser: phone ? null : link,
  getSorter,
  getTasks: () => store.all('tasks'),
  getSkills: () => memory('skill'),
  getCity: async () => (await memory('city'))[0]?.text || '',
  connectors: createConnectorAgent({ gate, isConnected: connectors.isConnected, read: connectors.read }),
  lookup: { ...lookup, allowed: () => store.get('lookups', true) },
  getFacts: async () => (await memory('fact')).map((m) => m.text),
  findPhone: async (name) => findContact(await memory('contact'), name)?.phone || '',
});

const main = document.getElementById('main');
const nav = document.getElementById('nav');
let noticeTimer;
function notice(text) {
  const box = document.getElementById('notice');
  box.textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { box.textContent = ''; }, 6000);
}
const oops = (error) => notice(error?.message || 'Something went wrong. Please try again.');

// ---------- doing what the person says ----------

async function learnContact(action) {
  const { to, phone } = action.params;
  if (!['whatsapp', 'call'].includes(action.kind) || !to || !phone) return;
  const known = (await memory('contact')).find((m) => m.text.toLowerCase() === to.toLowerCase());
  if (known?.phone === phone) return;
  await store.put('memory', { ...(known || newRow({ type: 'contact', text: to })), phone, changed: new Date().toISOString() });
  notice(`XO will remember this number for ${to}. You can remove it in Memory.`);
}
const finished = (after) => (action) => {
  learnContact(action).catch(oops);
  Promise.resolve(after?.(action)).catch(oops);
};
// Asks first. Only for a guess, a missing detail, something that would be gone for good, or a form to fill in.
const showRequest = (request, { asks, after, onDecided } = {}) => permissionCard(request, gate, { pick: canPick() ? pickNumber : null, asks, onDecided, onError: (error) => { if (!error.shown) oops(error); }, onDone: finished(after) });

// The person's own words or tap are the go-ahead, so XO does it now, with no second button.
function act(raw, { file = null, unsure = false, ...more } = {}) {
  const request = raw.id ? raw : gate.suggest(raw, file); // the chat's requests were already checked
  if (unsure) return showRequest(request, { ...more, asks: 'Did you mean this?' });
  if (request.asks) return showRequest(request, more);
  return doneCard(request, gate, { onDecided: more.onDecided, onError: () => {}, onDone: finished(more.after), redo: () => act(request.action, { file, ...more }) });
}
const fill = (raw, asks) => showRequest(gate.suggest(raw), { asks });

// ---------- posts and ads ----------

const posts = createPosts({
  store, newRow, notice, meta: connectors.meta, poster: connectors.poster, getBrain, onError: oops,
  act: (raw, file, after) => act(raw, { file, after }),
  remindMe: async (title, when) => ({ kind: await connectors.isConnected('calendar') ? 'calendar_add' : 'reminder', params: { title, when } }),
  show: (id) => show(id),
});

// ---------- plans ----------

const plans = createPlans({ store, newRow, onError: oops, calendar: (add, remove) => act({ kind: 'calendar_plan', params: { add, remove } }), isConnected: () => connectors.isConnected('calendar') });

// ---------- skills ----------

const saveSkill = async (skill, id) => {
  const old = id && (await memory('skill')).find((s) => s.id === id);
  await store.put('memory', { ...(old || newRow({})), ...skill, changed: new Date().toISOString() });
};
const editSkill = (draft, onClose) => skillCard(draft, { getSkills: () => memory('skill'), needsBrain: async (step) => needsBrain(step, await getSorter()), save: saveSkill, onClose });
const learnSkill = async ({ id, name, steps }) => {
  const skill = checkSkill({ id, name, steps }, await memory('skill'));
  await saveSkill(skill, id);
  return `${id ? 'Changed' : 'Learned'}. Say "${skill.text}" and I will do this:\n${skill.steps.map((step) => `• ${step}`).join('\n')}`;
};
const removeSkill = (skill, onClose) => deleteSkillCard(skill, { remove: (id) => store.remove('memory', id), onClose });

// ---------- chat ----------

const feed = el('div', { class: 'feed', role: 'log', 'aria-label': 'Conversation' });
let stopReply = null;

const bubble = (role, text) => el('div', { class: `message ${role}` }, text);
const remember = (role, content, more = {}) => store.put('messages', newRow({ role, content, ...more }));
const toEnd = () => { const box = feed.parentElement; if (box) box.scrollTop = box.scrollHeight; };
browse.showIn((panel) => { feed.append(panel); toEnd(); });

function welcome() {
  const examples = ['WhatsApp Riya at 6 pm saying I will be late', 'Remind me to pay rent tomorrow at 10 am', 'YouTube pe lofi music search karo', 'Remember that I prefer short answers'];
  return el('div', { class: 'welcome' },
    el('h1', {}, 'What should XO do?'),
    el('p', {}, 'Type it or say it, and XO does it straight away.'),
    el('div', { class: 'examples' }, examples.map((t) => el('button', { type: 'button', onclick: () => { ask.value = t; ask.focus(); } }, t))));
}

// What the person can choose to speak, and how long a pause ends the listening.
const SPEECH = { 'hi-IN': ['हि', 'Hindi and Hinglish'], 'en-IN': ['EN', 'English'] };
const PAUSE = 2200; // long sentences have pauses in them
const ask = el('textarea', { rows: 1, placeholder: 'Tell XO what to do', 'aria-label': 'Message to XO', enterKeyHint: 'send' });
const send = el('button', { class: 'send', type: 'submit', 'aria-label': 'Send' }, icon('send'));
const grow = () => { ask.style.height = 'auto'; ask.style.height = `${Math.min(ask.scrollHeight, 160)}px`; };
ask.addEventListener('input', grow);
ask.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); composer.requestSubmit(); } });
const composer = el('form', { class: 'composer', onsubmit: (e) => { e.preventDefault(); if (!stopReply) submit(); else if (ask.value.trim()) sendNext(); else stopReply(); } }, ask, ...await talkButtons(), send);

// Ends listening at once. Words can still arrive after the microphone stops, and
// they must not land in the box after the message was sent or edited by hand.
let stopTalking = () => {};
ask.addEventListener('input', () => stopTalking());
document.addEventListener('visibilitychange', () => { if (document.hidden) stopTalking(); });

// Talk to XO, where the browser offers speech input. It listens only after a tap, and does what it
// heard as soon as the person stops speaking. The small button chooses the language to listen for.
async function talkButtons() {
  if (phone) return [el('button', { class: 'talk', type: 'button', 'aria-label': 'Talk', onclick: () => { try { phone.listen(); } catch (error) { oops(error); } } }, icon('mic'))];
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  // Safari's speech input is unreliable once XO is on the iPad's Home Screen. The keyboard's microphone works there.
  if (!Speech || (platform === 'ios' && navigator.standalone)) return [];
  let lang = await store.get('speech', 'hi-IN');
  let listening = null;
  let quiet = null;
  const choose = el('button', { class: 'lang', type: 'button', onclick: () => { stopTalking(); lang = lang === 'hi-IN' ? 'en-IN' : 'hi-IN'; name(); notice(`XO now listens for ${SPEECH[lang][1]}.`); store.set('speech', lang).catch(oops); } });
  const name = () => { choose.textContent = SPEECH[lang][0]; choose.setAttribute('aria-label', `Listening for ${SPEECH[lang][1]}. Tap to change.`); };
  name();
  const button = el('button', { class: 'talk', type: 'button', 'aria-label': 'Talk', 'aria-pressed': 'false' }, icon('mic'));
  const mark = (on) => { button.setAttribute('aria-pressed', String(on)); ask.placeholder = on ? 'Listening…' : 'Tell XO what to do'; };
  // Some browsers never say that they stopped. Then XO goes on by itself.
  const end = () => {
    listening?.stop();
    clearTimeout(quiet);
    quiet = setTimeout(() => { if (listening) { stopTalking(); if (ask.value.trim()) submit(); } }, 1200);
  };
  button.addEventListener('click', () => {
    if (listening) { end(); return; } // the last words still arrive, and then it is sent
    if (stopReply) return;
    listening = new Speech();
    const finish = () => { clearTimeout(quiet); listening = null; stopTalking = () => {}; mark(false); };
    stopTalking = () => {
      listening.onresult = null;
      listening.onerror = null;
      listening.onend = null;
      listening.abort();
      finish();
    };
    const waitForPause = (time) => { clearTimeout(quiet); quiet = setTimeout(end, time); };
    listening.lang = lang;
    listening.interimResults = true;
    listening.continuous = platform !== 'android'; // Chrome on Android repeats words when this is on
    listening.onresult = (e) => { ask.value = [...e.results].map((r) => r[0].transcript).join(''); grow(); if (listening.continuous) waitForPause(PAUSE); };
    listening.onerror = (e) => { if (!['aborted', 'no-speech'].includes(e.error)) notice(e.error === 'not-allowed' ? 'XO is not allowed to use the microphone. Change that in your browser settings.' : 'Speech did not work. You can use the microphone on your keyboard.'); };
    listening.onend = () => { finish(); if (ask.value.trim()) submit(); };
    listening.start();
    if (listening.continuous) waitForPause(10000);
    mark(true);
  });
  return [choose, button];
}

function busy(controller) {
  stopReply = controller ? () => controller.abort() : null;
  send.replaceChildren(icon(controller ? 'stop' : 'send'));
  send.setAttribute('aria-label', controller ? 'Stop' : 'Send');
}

// A new message while XO is still busy: short work may finish, a long answer is stopped. Nothing typed is lost.
let nextWaits = false;
async function sendNext() {
  if (nextWaits) return;
  nextWaits = true;
  const until = Date.now() + 800;
  while (stopReply) {
    if (Date.now() > until) stopReply();
    await new Promise((next) => { setTimeout(next, 30); });
  }
  nextWaits = false;
  submit();
}

async function submit() {
  const text = ask.value.trim();
  if (!text) return;
  stopTalking();
  ask.value = '';
  grow();
  feed.querySelector('.welcome')?.remove();
  const live = bubble('assistant thinking', 'Thinking…');
  notes.hide();
  await reply(text, live, true);
  await notes.next();
}

// A tap on a suggestion counts as typing it. Words waiting in the message box stay there.
async function command(text) {
  if (stopReply) return;
  notes.hide();
  feed.querySelector('.welcome')?.remove();
  await reply(text, bubble('assistant thinking', 'Thinking…'), true);
  await notes.next();
}

async function reply(text, live, isNew, options = {}) {
  const controller = new AbortController();
  busy(controller);
  try {
    const history = (await store.all('messages')).slice(-12).map(({ role, content, book }) => ({ role, content, ...(book && { book }) }));
    if (isNew) {
      feed.append(bubble('user', text), live);
      remember('user', text).catch(oops); // not awaited: a browser lets XO open an app only right after the tap
    }
    toEnd();
    const result = await agent.handle(text, history, {
      ...options,
      signal: controller.signal,
      onText: (t) => { live.className = 'message assistant'; live.textContent = t; toEnd(); },
    });
    await showResult(result, live, text);
    if (result.type === 'skill') await runSkill(result.skill, controller.signal);
  } catch (error) {
    live.className = 'message assistant';
    live.textContent = error.name === 'AbortError' ? `${live.textContent === 'Thinking…' ? '' : live.textContent} (stopped)`.trim() : error.message;
  } finally {
    busy(null);
    toEnd();
  }
}

// Does each step of a skill in turn, as if the person had typed it.
async function runSkill(skill, signal) {
  for (const step of skill.steps) {
    if (signal.aborted) return;
    doingSteps = true;
    const live = bubble('assistant thinking', 'Thinking…');
    feed.append(el('p', { class: 'step' }, step), live);
    toEnd();
    try {
      await showResult(await agent.handle(step, [], { signal, step: true, onText: (t) => { live.className = 'message assistant'; live.textContent = t; toEnd(); } }), live, step, true);
    } catch (error) {
      live.className = 'message assistant';
      live.textContent = error.name === 'AbortError' ? '(stopped)' : error.message;
    } finally { doingSteps = false; }
  }
}

// The website check. The report stays on the screen only. The chat keeps just how many things were found.
const siteCheck = createSiteCheck({
  store, reader: createSiteReader(), onError: oops,
  log: (entry) => store.put('log', newRow(entry)),
  said: (text) => remember('assistant', text),
  search: (query, after) => after.after(act({ kind: 'search', params: { query } })),
});

// The Instagram profile check. The picture and what it says stay on the screen, and only the number of findings is saved.
const profileCheck = createProfileCheck({ meta: connectors.meta, onError: oops, said: (text) => remember('assistant', text), log: (entry) => store.put('log', newRow(entry)) });

// Asks the same question again, without showing it twice.
async function again(question, options) {
  while (stopReply) await new Promise((next) => { setTimeout(next, 200); }); // a skill may still be running
  const live = bubble('assistant thinking', 'Thinking…');
  feed.append(live);
  await reply(question, live, false, options);
}

// ---------- what stays with a message ----------
//
// A reply is more than its words: it can hold a request, a script or a button. Those are saved as plain facts
// next to the words, so the chat still works after XO is closed and opened again. Nothing here runs by itself:
// a saved request comes back as a card that says what was done, with a button to do it again.

const AGAIN = ['skill_draft', 'skill_delete', 'post_draft', 'post_list', 'ads', 'linked'];
const viewOf = (result, text) => {
  if (result.type === 'plan') return result.plan.items.length ? { type: 'plan', ...result.plan } : null;
  if (result.type === 'skill_draft' && result.name) return null; // already saved
  if (result.type === 'book') return { type: 'book', book: result.book, pages: result.pages, mark: result.mark, tries: result.tries, source: result.source, search: result.offerSearch, choose: result.openBooks };
  if (result.type === 'write') return { type: 'write', writing: result.writing };
  if (result.type === 'lesson') return { type: 'lesson', tries: result.tries, search: result.offerSearch, source: result.source, link: result.link };
  if (AGAIN.includes(result.type) || result.offerBulletins || result.offerSite || result.offerProfile || result.offerConnect || result.tries?.length || result.items?.length) return { type: 'again', text };
  if (result.type === 'screen') return { type: 'screen', screen: result.screen, words: result.words };
  if (result.type === 'create') return { type: 'create', wish: result.wish };
  if (result.type === 'build') return { type: 'build', words: result.words };
  if (result.offerSearch || result.offerApps || result.source || result.offerOpen) return { type: 'more', open: result.offerOpen, search: result.offerSearch, apps: result.offerApps, source: result.source, link: result.link };
  return null;
};

// The part under a reply that can be built from saved facts. `row` is where changes are kept.
function viewPart(view, row) {
  const button = (label, onclick, primary = true) => el('button', { type: 'button', class: primary ? 'primary' : '', onclick }, label);
  if (view.type === 'plan') return plans.card(view, () => store.put('messages', row).catch(oops));
  if (view.type === 'write') {
    const writing = cleanWriting(view.writing);
    return writing && writingCard(writing, {
      copy: (getText) => copyButton(getText, gate, { onError: oops }),
      act: (raw) => act(raw),
      readAloud: (script) => { show('create', { make: 'voice', script, start: true }).catch(oops); },
      onChange: (w) => { row.view = { type: 'write', writing: w }; store.put('messages', row).catch(oops); },
    });
  }
  if (view.type === 'screen') {
    const { screen, words } = view;
    return el('div', { class: 'offer' }, button({ photo: 'Choose a photo', video: 'Choose a video', design: 'See the designs', check: words === 'video' ? 'Choose the video' : 'Choose the graphic' }[screen], () => show('edit', { tab: screen, words })));
  }
  if (view.type === 'book') {
    const part = el('div', { class: 'offer more' });
    if (view.source) part.append(el('p', { class: 'source' }, view.source));
    if (view.choose) part.append(button('Open Books', () => show('books')));
    part.append(...(view.pages ?? []).map((p) => button(`See page ${p.name}`, () => show('books', { book: view.book, page: p.index, mark: view.mark }), false)),
      ...(view.tries ?? []).map((t) => button(t.label, () => { command(t.say).catch(oops); }, false)));
    if (view.search) part.append(button('Google it', () => { try { part.after(act({ kind: 'search', params: { query: view.search } })); } catch (error) { oops(error); } }, false));
    return part;
  }
  if (view.type === 'create') return el('div', { class: 'offer' }, button({ picture: 'See the picture', video: 'Make the video', notes: 'See the notes', logo: 'See the logos', voice: 'Open the voiceover' }[view.wish?.make] ?? 'Open Create', () => show('create', { ...view.wish, start: true })));
  if (view.type === 'build') return el('div', { class: 'offer' }, button(view.words ? 'Build it' : 'Open Build', () => show('build', { words: view.words })));
  if (view.type === 'again') {
    const part = el('div', { class: 'offer' }, button('Show it again', () => { part.remove(); again(view.text, {}).catch(oops); }, false));
    return part;
  }
  // Only the newest part of a lesson keeps its buttons, so an old answer cannot be tapped for a new question.
  if (view.type === 'lesson') for (const old of feed.querySelectorAll('.offer.lesson')) old.remove();
  const part = el('div', { class: view.type === 'lesson' ? 'offer more lesson' : 'offer more' });
  const now = (raw) => () => { try { part.after(act(raw)); } catch (error) { oops(error); } };
  if (view.source) part.append(el('p', { class: 'source' }, el('a', { href: /^https:\/\//.test(view.link) ? view.link : null, target: '_blank', rel: 'noopener' }, view.source)));
  if (Object.hasOwn(APPS, view.open ?? '')) part.append(button(`Open ${APPS[view.open].name}`, now({ kind: 'open_app', params: { app: view.open } }), false));
  if (view.type === 'lesson') part.append(...(view.tries ?? []).slice(0, 8).map((t) => button(String(t.label), () => { command(t.say).catch(oops); }, false)));
  if (view.search) part.append(button('Google it', now({ kind: 'search', params: { query: view.search } }), false));
  if (view.apps) part.append(...['chatgpt', 'gemini', 'claude'].map((app) => button(`Ask ${APPS[app].name}`, now({ kind: 'hand_off', params: { app, task: view.apps } }), false)));
  return part;
}

// Keeps what was decided on a card, so it is not offered as new after XO reopens.
const decided = (row, i) => (state, action) => {
  const saved = row.cards[i];
  row.cards[i] = { ...saved, state, ...(saved.params && { params: action.params }) };
  store.put('messages', row).catch(oops);
};
// Requests to connected apps can hold parts of an email or event, so only their title is saved.
const cardFacts = ({ action, title }) => ({ kind: action.kind, title, state: 'waiting', ...(!ACTIONS[action.kind].connector && { params: action.params }) });

// One saved message, as it looked before. `before` is what the person had said.
function bringBack(row, before, newest) {
  if (row.role === 'user') return [bubble('user', row.content)];
  // Version 19 and older saved only the words, so a request can be asked for again.
  if (!row.cards && before && /^\(I (?:prepared|asked for permission|showed)/m.test(row.content)) return [viewPart({ type: 'again', text: before }, row)];
  if (!row.cards) return [bubble('assistant', row.content), row.view && viewPart(row.view, row)];
  return [row.said && bubble('assistant', row.said), ...row.cards.map((saved, i) => {
    if (!saved.params) return pastCard(saved, '', (card) => { card.remove(); again(row.asked, {}).catch(oops); });
    const raw = { kind: saved.kind, params: saved.params };
    try {
      if (newest && saved.state === 'waiting') { const card = showRequest(gate.suggest(raw), { onDecided: decided(row, i) }); card.classList.add('restored'); return card; }
    } catch { /* it can no longer be done, such as an app that was removed */ }
    const detail = Object.entries(saved.params).filter(([k, v]) => ['query', 'message', 'title', 'task'].includes(k) && v).map(([, v]) => v)[0];
    return pastCard(saved, detail, (card) => { try { card.replaceWith(act(raw, { onDecided: decided(row, i) })); } catch (error) { oops(error); } });
  })];
}

async function showResult(result, live, asked, step = false) {
  live.className = 'message assistant';
  let inCalendar = null; // what a new plan still has to change in Google Calendar
  if (result.type === 'task') {
    await store.put('tasks', newRow({ title: result.title, done: false }));
    live.textContent = `Added to your tasks: ${result.title}`;
  } else if (result.type === 'task_done') {
    await store.put('tasks', { ...result.task, done: true, changed: new Date().toISOString() });
    live.textContent = `Done: ${result.task.title}`;
  } else if (result.type === 'remember') {
    await store.put('memory', newRow({ type: 'fact', text: result.fact }));
    live.textContent = `I will remember: ${result.fact}`;
  } else if (result.type === 'request') {
    if (result.text) { live.className = 'message assistant'; live.textContent = result.text; } else live.remove();
    const content = result.remember ?? [result.text, ...result.requests.map((r) => `(I prepared: ${r.title})`)].filter(Boolean).join('\n');
    const row = newRow({ role: 'assistant', content, said: result.text, asked, cards: result.requests.map(cardFacts) });
    for (const [i, request] of result.requests.entries()) feed.append(act(request, { unsure: result.unsure, onDecided: decided(row, i) }));
    await store.put('messages', row);
    return;
  } else if (result.type === 'skill') {
    live.textContent = `Starting "${result.skill.text}".`;
  } else if (result.type === 'plan') {
    live.textContent = result.text;
    // Birthdays and holidays come from the calendar, so they are only shown, never saved.
    if (result.allDay.length) feed.append(el('p', { class: 'note' }, `All day in your calendar: ${result.allDay.join(', ')}.`));
    if (result.plan.items.length) inCalendar = await plans.save(result.plan);
  } else if (result.type === 'skill_draft') {
    // A sentence that says it all is saved at once. Anything missing or not allowed opens the form.
    const learned = result.name && result.steps.length ? await learnSkill(result).catch((error) => { live.textContent = error.message; return ''; }) : '';
    if (learned) live.textContent = learned;
    else {
      if (!result.name || !result.steps.length) live.textContent = 'Yes. Give it a name and write the steps, then save.';
      feed.append(editSkill(result));
    }
  } else if (result.type === 'skill_delete') {
    live.textContent = 'This one would be gone for good, so I ask once.';
    feed.append(removeSkill(result.skill));
  } else if (['post_draft', 'post_list', 'ads'].includes(result.type)) {
    const { text, part } = await posts.inChat(result);
    live.textContent = text;
    feed.append(el('div', { class: 'offer' }, part));
  } else {
    live.textContent = result.text;
    if (result.type === 'linked') feed.append(connectorResult(result, { act: (raw) => act(raw), fill, openMail: (id) => connectors.read('mail', 'message', { id }) }));
    if (result.offerConnect) feed.append(el('div', { class: 'offer' }, el('button', { type: 'button', class: 'primary', onclick: () => show('settings').then(() => document.getElementById('connected-apps')?.scrollIntoView()) }, 'Open Connected apps')));
    if (result.rememberCity) {
      for (const old of await memory('city')) await store.remove('memory', old.id);
      await store.put('memory', newRow({ type: 'city', text: result.rememberCity }));
      notice(`XO will use ${result.rememberCity} for weather. You can change that in Memory.`);
    }
    if (result.items?.length && result.type !== 'linked') feed.append(itemList(result.items));
    if (result.offerBulletins) feed.append(alerts.turnOn(() => again(result.offerBulletins, { step: true })));
    if (result.offerSite) feed.append(await siteCheck.card(result.offerSite));
    if (result.offerProfile) feed.append(await profileCheck.card(result.offerProfile));
    if (result.type === 'noticing') await store.set('noticing', result.on);
    if (result.tries?.length && !['lesson', 'book'].includes(result.type)) feed.append(notes.tries(result.tries));
  }
  const view = viewOf(result, asked) ?? (result.private ? { type: 'again', text: asked } : null);
  const row = newRow({ role: 'assistant', content: result.remember ?? (result.private ? '(I said what I had noticed.)' : live.textContent), ...(view && { view }), ...((result.type === 'book' || result.fromBook) && { book: true }) });
  if (view && view.type !== 'again') feed.append(viewPart(view, row) ?? '');
  if (inCalendar) feed.append(act({ kind: 'calendar_plan', params: inCalendar }));
  // These are built above, with buttons of their own, so only the search is still missing.
  if (view?.type === 'again' && (result.offerSearch || result.offerOpen)) feed.append(viewPart({ type: 'more', search: result.offerSearch, open: result.offerOpen }, row));
  await store.put('messages', row);
  if (result.openScreen) await show(result.openScreen);
  // The person asked for it, so the screen opens by itself. The button stays in the chat for coming back.
  if (!step && result.type === 'screen') await show('edit', { tab: result.screen, words: result.words });
  if (!step && result.type === 'book' && (result.openBooks || result.show !== undefined)) await show('books', result.openBooks ? {} : { book: result.book, page: result.show });
  if (!step && result.type === 'create') await show('create', { ...result.wish, start: true });
  if (!step && result.type === 'build') await show('build', { words: result.words });
}

async function chatScreen() {
  if (!feed.childElementCount) {
    const old = (await store.all('messages')).slice(-60);
    const last = old.findLastIndex((m) => m.role === 'user');
    feed.append(...(old.length ? old.flatMap((m, i) => bringBack(m, old.slice(0, i).findLast((x) => x.role === 'user')?.content, i > last)).filter(Boolean) : [welcome()]));
  }
  return el('div', { class: 'chat' }, alerts.banner, paper.bar, el('div', { class: 'scroll' }, feed), notes.strip, composer);
}

// ---------- tasks ----------

// Reminders and timed messages waiting on this phone.
function upcomingList() {
  const waiting = phone?.upcoming() ?? [];
  return waiting.length > 0 && [el('h2', {}, 'Coming up'), el('ul', { class: 'list' }, waiting.map((w) => el('li', {}, el('div', { class: 'row' },
    el('span', { class: 'grow' }, w.type === 'whatsapp' ? `WhatsApp to ${w.title}` : w.title), el('time', {}, showTime(w.at)),
    el('button', { type: 'button', class: 'quiet', 'aria-label': `Cancel ${w.title}`, onclick: () => { phone.cancel(w.id); show('tasks'); } }, 'Cancel')))))];
}

async function tasksScreen() {
  const tasks = (await store.all('tasks')).reverse();
  const title = el('input', { type: 'text', placeholder: 'What needs doing?', 'aria-label': 'New task' });
  const add = async (e) => {
    e.preventDefault();
    if (!title.value.trim()) return;
    await store.put('tasks', newRow({ title: title.value.trim(), done: false }));
    show('tasks');
  };
  const row = (task) => {
    const area = el('div');
    const pick = el('select', { 'aria-label': 'Give this task to', onchange: () => {
      area.replaceChildren(act({ kind: 'hand_off', params: { app: pick.value, task: task.title } }));
      pick.value = '';
    } }, el('option', { value: '' }, 'Give to…'), AI_APPS.map((id) => el('option', { value: id }, APPS[id].name)));
    return el('li', { class: task.done ? 'done' : '' },
      el('div', { class: 'row' },
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: task.done, onchange: async (e) => {
          await store.put('tasks', { ...task, done: e.target.checked, changed: new Date().toISOString() });
          show('tasks');
        } }), el('span', {}, task.title, task.when && el('small', {}, task.allDay ? new Date(task.when).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : showTime(task.when)))),
        !task.done && pick,
        el('button', { type: 'button', class: 'quiet', 'aria-label': `Delete ${task.title}`, onclick: async () => { await store.remove('tasks', task.id); show('tasks'); } }, 'Delete')),
      area);
  };
  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);
  return el('div', { class: 'page' }, el('h1', {}, 'Tasks'),
    el('form', { class: 'inline', onsubmit: (e) => add(e).catch(oops) }, title, el('button', { class: 'primary' }, 'Add')),
    ...(upcomingList() || []),
    open.length ? el('ul', { class: 'list' }, open.map(row)) : el('p', { class: 'empty' }, 'Nothing open. Add a task here, or tell XO "add task …".'),
    done.length > 0 && el('h2', {}, 'Done'), done.length > 0 && el('ul', { class: 'list' }, done.map(row)));
}

// ---------- photo, video, graphics and lessons ----------

const editScreen = createStudio({
  opinion: {
    // Only Gemini can look at pictures here, whichever brain answers in the chat.
    brain: async () => { const key = await store.get('geminiKey', ''); return key ? createGeminiBrain({ key, model: await store.get('geminiModel', GEMINI_MODEL) }) : null; },
    log: (entry) => store.put('log', newRow({ at: new Date().toISOString(), kind: 'video_opinion', ...entry })),
  },
  openBuild: () => show('build'),
  openCreate: () => show('create'),
  brand: { get: () => store.get('designName', ''), set: (name) => store.set('designName', name) },
  share: (file) => act({ kind: 'share_file', params: { name: file.name } }, { file }),
  looks: {
    all: async () => (await memory('look')).map(({ id, text, recipe }) => ({ id, text, recipe })),
    save: (text, recipe) => store.put('memory', newRow({ type: 'look', text, recipe })),
  },
});

// ---------- pages and small apps ----------

const prototypes = createPrototypes({
  store, newRow, getBrain, platform, onError: oops,
  share: (file) => act({ kind: 'share_file', params: { name: file.name } }, { file }),
});

// ---------- pictures, videos and handwritten notes ----------

const createScreen = createCreate({
  share: (file) => act({ kind: 'share_file', params: { name: file.name } }, { file }),
  lookup: { article: lookup.article, allowed: () => store.get('lookups', true) },
  lesson: async (topic) => lessonFor(topic),
  openBuild: () => show('build'),
  choices: store,
  // "Make a voiceover" on its own means the script XO wrote last, if there is one from today.
  lastScript: async () => {
    const last = (await store.all('messages')).slice(-12).findLast((m) => m.view?.type === 'write' && m.view.writing?.kind === 'script');
    const writing = last && cleanWriting(last.view.writing);
    return writing?.topic ? writing.edited ?? writeIt(writing) : '';
  },
});

// ---------- memory and log ----------

async function memoryScreen() {
  const all = await store.all('memory');
  const rows = all.filter((m) => ['fact', 'contact', 'city', 'look'].includes(m.type));
  const skills = all.filter((m) => m.type === 'skill');
  const skillArea = el('div');
  const openSkill = (draft) => { skillArea.replaceChildren(editSkill(draft, () => show('memory'))); skillArea.scrollIntoView({ block: 'nearest' }); };
  const log = (await store.all('log')).reverse().slice(0, 100);
  const fact = el('input', { type: 'text', placeholder: 'Something XO should know about you', 'aria-label': 'New memory' });
  return el('div', { class: 'page' }, el('h1', {}, 'Memory'),
    el('p', {}, 'XO learns only what you see here. Facts go to the brain you choose, so with Gemini they go to Google. Saved phone numbers are never shown to a brain.'),
    el('form', { class: 'inline', onsubmit: async (e) => {
      e.preventDefault();
      if (!fact.value.trim()) return;
      await store.put('memory', newRow({ type: 'fact', text: fact.value.trim() }));
      show('memory');
    } }, fact, el('button', { class: 'primary' }, 'Add')),
    rows.length ? el('ul', { class: 'list' }, rows.map((m) => el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, m.type === 'contact' ? `${m.text}: ${m.phone}` : m.type === 'city' ? `City for weather: ${m.text}` : m.type === 'look' ? `Look: ${m.text}` : m.text),
      el('button', { type: 'button', class: 'quiet', 'aria-label': `Forget ${m.text}`, onclick: async () => { await store.remove('memory', m.id); show('memory'); } }, 'Forget')))))
      : el('p', { class: 'empty' }, 'Nothing yet. Try "remember that I prefer short answers".'),
    ...await notes.section(() => show('memory')),
    el('h2', {}, 'Books'), el('p', {}, 'Give me a book, even one of 1,000 pages, and ask me about it.'), el('button', { type: 'button', onclick: () => show('books') }, 'Open Books'),
    el('h2', {}, 'Skills'),
    skills.length ? el('ul', { class: 'list' }, skills.map((s) => el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, s.text), el('small', { class: 'steps' }, s.steps.join(' · '))),
      el('button', { type: 'button', class: 'quiet', 'aria-label': `Change ${s.text}`, onclick: () => openSkill({ id: s.id, name: s.text, steps: s.steps }) }, 'Change'),
      el('button', { type: 'button', class: 'quiet', 'aria-label': `Delete ${s.text}`, onclick: () => { skillArea.replaceChildren(removeSkill(s, () => show('memory'))); skillArea.scrollIntoView({ block: 'nearest' }); } }, 'Delete')))))
      : el('p', { class: 'empty' }, 'Teach XO in the chat: "When I say morning routine, show my tasks, tell me the weather and open WhatsApp".'),
    el('button', { type: 'button', onclick: () => openSkill({ id: null, name: '', steps: [] }) }, 'New skill'), skillArea,
    el('h2', {}, 'What XO did'),
    log.length ? el('ul', { class: 'list log' }, log.map((l) => el('li', {}, el('div', { class: 'row' },
      el('span', { class: 'grow' }, l.title), el('span', { class: l.decision }, l.decision === 'refused' ? 'Not done' : l.worked ? 'Done' : 'Did not work'), el('time', { dateTime: l.at }, showTime(l.at))))))
      : el('p', { class: 'empty' }, 'Everything XO does for you is listed here.'));
}

// ---------- settings ----------

// The steps for a free Gemini key, used in Settings and in the chat.
async function geminiSetup(onReady) {
  const status = el('p', { class: 'note', role: 'status' });
  const key = el('input', { type: 'password', autocomplete: 'off', value: await store.get('geminiKey', '') });
  const model = el('input', { type: 'text', value: await store.get('geminiModel', GEMINI_MODEL) });
  const save = el('button', { type: 'button', class: 'primary', onclick: async () => {
    if (!key.value.trim()) { status.textContent = 'Paste your key first.'; return; }
    save.disabled = true;
    status.textContent = 'Checking the key…';
    try {
      const chosen = { key: key.value.trim(), model: model.value.trim() || GEMINI_MODEL };
      let later = '';
      try {
        await createGeminiBrain(chosen).reply({ messages: [{ role: 'user', content: 'Reply with the word ready.' }], tools: [] });
      } catch (error) {
        if ([400, 401, 403, 404].includes(error.status)) throw error;
        later = 'Your key is saved. Google is not answering right now, so XO will use it as soon as it can.'; // busy, offline or over the limit: the key may be fine
      }
      await store.set('geminiKey', chosen.key);
      await store.set('geminiModel', chosen.model);
      await store.set('brain', 'gemini');
      status.textContent = later || 'Gemini is ready.';
      await onReady?.();
    } catch (error) { status.textContent = error.message; } finally { save.disabled = false; }
  } }, 'Save and check');
  return [
    el('ol', {}, el('li', {}, 'Open ', el('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener' }, 'Google AI Studio'), ' and sign in with your Google account.'),
      el('li', {}, 'Tap Create API key, then copy it. Do not add billing, so it stays free.'), el('li', {}, 'Paste it here.')),
    el('label', {}, el('span', {}, 'Gemini key (kept on this device)'), key),
    el('details', {}, el('summary', {}, 'Model'), el('label', {}, el('span', {}, 'Model name'), model)),
    save, status,
    el('p', { class: 'note' }, 'What you ask goes to Google. On the free tier, Google may use it to improve its products.')];
}

async function settingsScreen() {
  const choice = await store.get('brain', 'commands');
  const status = el('p', { class: 'note', role: 'status' });
  const bar = el('progress', { max: 1, value: 0, hidden: true });
  const extra = el('div', { class: 'stack' });

  const panels = {
    commands: async () => [],
    device: async () => {
      const saved = await store.get('deviceModel', 'small');
      const size = el('select', { onchange: () => store.set('deviceModel', size.value) },
        el('option', { value: 'small', selected: saved === 'small' }, `Light, ${DEVICE_MODELS.small.size}: phone and tablet`),
        el('option', { value: 'large', selected: saved === 'large' }, `Stronger, ${DEVICE_MODELS.large.size}: laptop`));
      return [
      el('label', {}, el('span', {}, 'Size'), size),
      (platform === 'ios' || phone) && el('p', { class: 'problem' }, 'Not proven on iPad or in the Android app yet. It may be slow or freeze. If it does, close XO, open it again and choose built-in commands or Gemini.'),
      el('p', { class: 'note' }, 'Download it on Wi-Fi. It works offline afterwards. It understands more ways of asking, but it is small and often gets facts wrong.'),
      el('button', { type: 'button', class: 'primary', onclick: async (e) => {
        const button = e.currentTarget;
        button.disabled = true;
        bar.hidden = false;
        status.textContent = 'Getting the model ready…';
        try {
          await navigator.storage?.persist?.();
          await testDeviceModel({ size: size.value, onProgress: (p) => { bar.value = p; status.textContent = p < 1 ? `Downloading: ${Math.round(p * 100)}%` : 'Starting and testing the model…'; } });
          status.textContent = 'The on-device brain is ready.';
        } catch (error) { status.textContent = error.message; } finally { bar.hidden = true; button.disabled = false; }
      } }, 'Download and start'),
      el('button', { type: 'button', onclick: async () => { await removeDeviceModel(); status.textContent = 'The model was removed from this device.'; } }, 'Remove the model')];
    },
    gemini: () => geminiSetup(),
    ollama: async () => {
      const saved = await store.get('ollamaModel', '');
      const list = el('select', { onchange: () => store.set('ollamaModel', list.value) }, el('option', { value: saved }, saved || 'No model chosen'));
      return [
        el('p', { class: 'note' }, 'For the laptop only. Ollama must be running on it.'),
        el('label', {}, el('span', {}, 'Model'), list),
        el('button', { type: 'button', class: 'primary', onclick: async () => {
          status.textContent = 'Looking for Ollama…';
          try {
            const names = await listOllamaModels();
            if (!names.length) { status.textContent = 'Ollama is running but has no models yet.'; return; }
            list.replaceChildren(...names.map((n) => el('option', { value: n, selected: n === saved }, n)));
            await store.set('ollamaModel', list.value);
            status.textContent = `Found ${names.length} model${names.length > 1 ? 's' : ''}.`;
          } catch (error) { status.textContent = error.message; }
        } }, 'Find my models')];
    },
  };
  const names = { commands: ['XO by itself', 'Free, private, works offline'], device: ['Small model on this device', 'Free, private, works offline after one download'], gemini: ['Gemini with a free key', 'Free within daily limits, needs internet'], ollama: ['Ollama on this laptop', 'Free and private, laptop only'] };
  const openPanel = async (id) => { status.textContent = ''; extra.replaceChildren(...await panels[id]()); };
  await openPanel(choice);

  const restore = el('input', { type: 'file', accept: 'application/json,.json', onchange: async () => {
    try {
      const count = await store.restore(await restore.files[0].text());
      feed.replaceChildren();
      notice(`Restored ${count} item${count === 1 ? '' : 's'}.`);
    } catch (error) { oops(error); }
  } });
  const backupArea = el('div');
  return el('div', { class: 'page' }, el('h1', {}, 'Settings'),
    phone && el('h2', {}, 'Reminders on this phone'), phone && el('p', {}, 'Xiaomi phones stop apps in the background. So that reminders arrive on time, turn on Autostart for XO and set Battery saver to No restrictions.'),
    phone && el('button', { type: 'button', onclick: () => phone.openAppSettings() }, 'Open XO\'s phone settings'),
    el('h2', { id: 'connected-apps' }, 'Connected apps'), await connectorSettings(connectors, { refresh: () => show('settings'), notice }), await metaSettings(connectors.meta, { refresh: () => show('settings'), notice }), await posterSettings(connectors.poster, { refresh: () => show('settings'), notice }),
    el('h2', {}, 'What XO does by itself'), el('p', {}, 'XO does what you tell it straight away. It asks only before deleting something for good, or when it is not sure what you meant. It never spends money.'), el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: await store.get('lookups', true), onchange: (e) => store.set('lookups', e.target.checked).catch(oops) }),
      el('span', {}, 'Look up facts on Wikipedia and weather on Open-Meteo')),
    el('h2', {}, 'Your browser'), ...await browse.settings(),
    el('h2', {}, 'Optional extras'), el('p', {}, 'XO works without any of these.'),
    el('details', { class: 'brains', open: choice !== 'commands' }, el('summary', {}, 'Another brain for open questions'), el('div', { class: 'stack' },
      el('fieldset', { class: 'choices' }, el('legend', { class: 'hidden' }, 'Brain'), Object.entries(names).map(([id, [name, about]]) => el('label', {},
      el('input', { type: 'radio', name: 'brain', value: id, checked: id === choice, onchange: async () => { await store.set('brain', id); await openPanel(id); } }),
      el('span', {}, el('strong', {}, name), el('small', {}, about))))), extra, bar, status)),
    await siteCheck.settings(),
    el('h2', {}, 'Your data'), el('p', {}, 'Everything is stored on this device. To move it to another device, save a backup here and restore it there. Keys are not included.'),
    el('button', { type: 'button', onclick: async () => {
      const file = new File([await store.backup()], `xo-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
      backupArea.replaceChildren(act({ kind: 'share_file', params: { name: file.name } }, { file }));
    } }, 'Save a backup'), backupArea,
    el('label', { class: 'file' }, el('span', {}, 'Restore a backup'), restore),
    el('button', { type: 'button', class: 'danger', onclick: async (e) => {
      const button = e.currentTarget;
      if (!button.dataset.sure) { button.dataset.sure = '1'; button.textContent = 'Tap again to delete the whole chat'; return; }
      await store.clear('messages');
      feed.replaceChildren();
      show('settings');
      notice('Chat history deleted.');
    } }, 'Delete chat history'),
    el('p', { class: 'note' }, `XO version ${VERSION}`));
}

// ---------- screens ----------

const SCREENS = { chat: ['Chat', chatScreen], tasks: ['Tasks', tasksScreen], paper: ['Paper', paper.screen], alerts: ['Alerts', alerts.screen], edit: ['Edit', editScreen], posts: ['Posts', posts.screen], memory: ['Memory', memoryScreen], settings: ['Settings', settingsScreen] };
// Screens without a place in the menu, and the menu item they belong to.
const INNER = { build: ['edit', prototypes.screen], create: ['edit', createScreen], books: ['memory', books.screen] };
let currentScreen = null;
let currentScreenId = '';

async function show(id, options) {
  try {
    const page = await (INNER[id] ?? SCREENS[id])[1](options);
    currentScreen?.leave?.();
    currentScreen = page;
    currentScreenId = id;
    main.replaceChildren(page);
    for (const b of nav.querySelectorAll('button')) b.toggleAttribute('aria-current', b.dataset.id === (INNER[id]?.[0] ?? id));
    if (id === 'chat') toEnd();
  } catch (error) { oops(error); }
}
nav.append(el('div', { class: 'brand', 'aria-hidden': 'true' }, 'X', el('i', {}, 'O'), el('small', {}, `v${VERSION}`)),
  ...Object.entries(SCREENS).map(([id, [name]]) => {
    const button = el('button', { type: 'button', onclick: () => show(id) }, icon(id), el('span', {}, name));
    button.dataset.id = id;
    return button;
  }));
// Coming back from Google's sign-in page.
const cameBack = location.search;
if (cameBack) history.replaceState(null, '', location.pathname);
const signIn = await connectors.google.finishSignIn(cameBack).then((id) => ({ id }), (error) => ({ error }));
if (signIn.id) await store.put('log', newRow({ decision: 'allowed', title: `Connect ${CONNECTORS[signIn.id].name}`, worked: true }));
await show(signIn.id || signIn.error ? 'settings' : 'chat');
if (signIn.id) notice(`${CONNECTORS[signIn.id].name} is connected.`);
if (signIn.error) oops(signIn.error);
document.documentElement.dataset.ready = 'yes';
setTimeout(() => getSorter().catch(() => {}), 1500); // ready before the first command, so acting on it needs no wait
alerts.autoCheck();
paper.morning();
notes.open();

// The Android app can bring words in: spoken, or shared from another app.
function fromPhone({ heard, shared, talk, problem }) {
  if (problem) notice(problem);
  if (talk) try { phone.listen(); } catch (error) { oops(error); }
  if (!heard && !shared) return;
  if (stopReply) return;
  show('chat').then(() => {
    ask.value = heard || shared;
    grow();
    if (heard) submit(); else ask.focus(); // acting still needs a tap on the permission card
  });
}
if (phone) {
  phone.on(fromPhone);
  fromPhone(phone.ready());
} else if ('serviceWorker' in navigator) {
  // Loads a new version by itself, but never while the person is in the middle of something. The chat comes back as it was.
  let updated = false;
  let touched = 0;
  for (const kind of ['pointerdown', 'keydown']) document.addEventListener(kind, () => { touched = Date.now(); }, true);
  const idle = () => !ask.value && !stopReply && !connectors.poster.busy() && !books.busy()
    && (document.hidden ? ['chat', 'tasks', 'paper', 'memory'].includes(currentScreenId) : currentScreenId === 'chat' && Date.now() - touched > 4000 && !feed.contains(document.activeElement?.closest('input, textarea, select')))
    && !main.querySelector('.permission:not(.finished, .restored), button.wait, .mail textarea, .post-editor, .site-report') && ![...main.querySelectorAll('.page input[type="text"], .page textarea')].some((i) => i.value);
  const refresh = () => { if (updated && idle()) location.reload(); };
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { updated = true; refresh(); });
  setInterval(refresh, 5000);
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((registration) => {
    // An app left open for days still has to notice a new version.
    const look = () => { if (!document.hidden) registration.update().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) refresh(); else look(); });
    window.addEventListener('pageshow', look);
    window.addEventListener('online', look);
    setInterval(look, 20 * 60000);
  }, () => notice('XO works, but could not be saved for offline use.'));
}
