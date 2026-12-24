// Puts the parts together: storage, brains, the permission gate and the screens.
import { createAgent } from '../core/agent.js';
import { addInstalledApps, AI_APPS, APPS } from '../core/apps.js';
import { showTime } from '../core/actions.js';
import { createGate } from '../core/gate.js';
import { createDeviceBrain, DEVICE_MODELS, removeDeviceModel, testDeviceModel } from '../adapters/brain-device.js';
import { createGeminiBrain, GEMINI_MODEL } from '../adapters/brain-gemini.js';
import { createOllamaBrain, listOllamaModels } from '../adapters/brain-ollama.js';
import { connectPhone } from '../adapters/phone.js';
import { detectPlatform } from '../adapters/platform.js';
import { createRunner } from '../adapters/runner.js';
import { openStore } from '../adapters/store.js';
import { editVideo } from '../adapters/video.js';
import { permissionCard } from './card.js';
import { el, icon } from './dom.js';

const store = await openStore();
const platform = detectPlatform();
const phone = connectPhone(); // only inside XO's Android app
if (phone) addInstalledApps(phone.apps());
const env = { phoneApp: Boolean(phone), platform };
const newRow = (row) => ({ id: crypto.randomUUID(), at: new Date().toISOString(), ...row });

const gate = createGate({
  run: createRunner({ platform, phone }),
  env,
  record: (entry) => { store.put('log', newRow(entry)).catch(() => notice('XO could not save the permission log.')); },
});

async function getBrain() {
  const choice = await store.get('brain', 'commands');
  if (choice === 'gemini') {
    const key = await store.get('geminiKey', '');
    if (!key) throw new Error('Add your free Gemini key in Settings first.');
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
const agent = createAgent({
  gate, getBrain, env,
  getFacts: async () => (await memory('fact')).map((m) => m.text),
  findPhone: async (name) => (await memory('contact')).find((m) => m.text.toLowerCase() === name.toLowerCase())?.phone || '',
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

// ---------- permission cards ----------

async function learnContact(action) {
  const { to, phone } = action.params;
  if (!['whatsapp', 'call'].includes(action.kind) || !to || !phone) return;
  const known = (await memory('contact')).find((m) => m.text.toLowerCase() === to.toLowerCase());
  if (known?.phone === phone) return;
  await store.put('memory', { ...(known || newRow({ type: 'contact', text: to })), phone, changed: new Date().toISOString() });
  notice(`XO will remember this number for ${to}. You can remove it in Memory.`);
}
const showRequest = (request) => permissionCard(request, gate, { onDone: (a) => learnContact(a).catch(oops), onError: oops });

// ---------- chat ----------

const feed = el('div', { class: 'feed', role: 'log', 'aria-label': 'Conversation' });
let stopReply = null;

const bubble = (role, text) => el('div', { class: `message ${role}` }, text);
const remember = (role, content) => store.put('messages', newRow({ role, content }));
const toEnd = () => { const box = feed.parentElement; if (box) box.scrollTop = box.scrollHeight; };

function welcome() {
  const examples = ['WhatsApp Riya at 6 pm saying I will be late', 'Remind me to pay rent tomorrow at 10 am', 'YouTube pe lofi music search karo', 'Remember that I prefer short answers'];
  return el('div', { class: 'welcome' },
    el('h1', {}, 'What should XO do?'),
    el('p', {}, 'Type it, or use the microphone on your keyboard. XO asks before it opens or sends anything.'),
    el('div', { class: 'examples' }, examples.map((t) => el('button', { type: 'button', onclick: () => { ask.value = t; ask.focus(); } }, t))));
}

const ask = el('textarea', { rows: 1, placeholder: 'Ask XO, or give it a task', 'aria-label': 'Message to XO', enterKeyHint: 'send' });
const send = el('button', { class: 'send', type: 'submit', 'aria-label': 'Send' }, icon('send'));
const grow = () => { ask.style.height = 'auto'; ask.style.height = `${Math.min(ask.scrollHeight, 160)}px`; };
ask.addEventListener('input', grow);
ask.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); composer.requestSubmit(); } });
const composer = el('form', { class: 'composer', onsubmit: (e) => { e.preventDefault(); if (stopReply) stopReply(); else submit(); } }, ask, talkButton(), send);

// Ends listening at once. Words can still arrive after the microphone stops, and
// they must not land in the box after the message was sent or edited by hand.
let stopTalking = () => {};
ask.addEventListener('input', () => stopTalking());
document.addEventListener('visibilitychange', () => { if (document.hidden) stopTalking(); });

// Talk to XO, where the browser offers speech input. Only listens after a tap.
function talkButton() {
  if (phone) return el('button', { class: 'talk', type: 'button', 'aria-label': 'Talk', onclick: () => { try { phone.listen(); } catch (error) { oops(error); } } }, icon('mic'));
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  // Safari's speech input is unreliable once XO is on the iPad's Home Screen. The keyboard's microphone works there.
  if (!Speech || (platform === 'ios' && navigator.standalone)) return null;
  let listening = null;
  const button = el('button', { class: 'talk', type: 'button', 'aria-label': 'Talk', 'aria-pressed': 'false' }, icon('mic'));
  const mark = (on) => { button.setAttribute('aria-pressed', String(on)); ask.placeholder = on ? 'Listening…' : 'Ask XO, or give it a task'; };
  button.addEventListener('click', () => {
    if (listening) { stopTalking(); ask.focus(); return; }
    listening = new Speech();
    const finish = () => { listening = null; stopTalking = () => {}; mark(false); };
    stopTalking = () => {
      listening.onresult = null;
      listening.onerror = null;
      listening.onend = null;
      listening.abort();
      finish();
    };
    listening.lang = 'en-IN';
    listening.interimResults = true;
    listening.onresult = (e) => { ask.value = [...e.results].map((r) => r[0].transcript).join(''); grow(); };
    listening.onerror = (e) => { if (!['aborted', 'no-speech'].includes(e.error)) notice(e.error === 'not-allowed' ? 'XO is not allowed to use the microphone. Change that in your browser settings.' : 'Speech did not work. You can use the microphone on your keyboard.'); };
    listening.onend = () => { finish(); ask.focus(); };
    listening.start();
    mark(true);
  });
  return button;
}

function busy(controller) {
  stopReply = controller ? () => controller.abort() : null;
  send.replaceChildren(icon(controller ? 'stop' : 'send'));
  send.setAttribute('aria-label', controller ? 'Stop' : 'Send');
}

async function submit() {
  const text = ask.value.trim();
  if (!text) return;
  stopTalking();
  ask.value = '';
  grow();
  feed.querySelector('.welcome')?.remove();
  const controller = new AbortController();
  busy(controller);
  const live = bubble('assistant thinking', 'Thinking…');
  try {
    const history = (await store.all('messages')).slice(-12).map(({ role, content }) => ({ role, content }));
    feed.append(bubble('user', text), live);
    toEnd();
    await remember('user', text);
    const result = await agent.handle(text, history, {
      signal: controller.signal,
      onText: (t) => { live.className = 'message assistant'; live.textContent = t; toEnd(); },
    });
    await showResult(result, live);
  } catch (error) {
    live.className = 'message assistant';
    live.textContent = error.name === 'AbortError' ? `${live.textContent === 'Thinking…' ? '' : live.textContent} (stopped)`.trim() : error.message;
  } finally {
    busy(null);
    toEnd();
  }
}

async function showResult(result, live) {
  live.className = 'message assistant';
  if (result.type === 'task') {
    await store.put('tasks', newRow({ title: result.title, done: false }));
    live.textContent = `Added to your tasks: ${result.title}`;
  } else if (result.type === 'remember') {
    await store.put('memory', newRow({ type: 'fact', text: result.fact }));
    live.textContent = `I will remember: ${result.fact}`;
  } else if (result.type === 'request') {
    if (result.text) live.textContent = result.text; else live.remove();
    feed.append(...result.requests.map(showRequest));
    await remember('assistant', [result.text, ...result.requests.map((r) => `(I asked for permission: ${r.title})`)].filter(Boolean).join('\n'));
    return;
  } else {
    live.textContent = result.text;
    if (result.offerSearch) {
      feed.append(el('div', { class: 'offer' }, el('button', { type: 'button', onclick: (e) => {
        e.currentTarget.remove();
        feed.append(showRequest(gate.suggest({ kind: 'search', params: { query: result.offerSearch } })));
        toEnd();
      } }, 'Google it')));
    }
  }
  await remember('assistant', live.textContent);
}

async function chatScreen() {
  if (!feed.childElementCount) {
    const old = (await store.all('messages')).slice(-60);
    feed.append(...(old.length ? old.map((m) => bubble(m.role, m.content)) : [welcome()]));
  }
  return el('div', { class: 'chat' }, el('div', { class: 'scroll' }, feed), composer);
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
      area.replaceChildren(showRequest(gate.suggest({ kind: 'hand_off', params: { app: pick.value, task: task.title } })));
      pick.value = '';
    } }, el('option', { value: '' }, 'Give to…'), AI_APPS.map((id) => el('option', { value: id }, APPS[id].name)));
    return el('li', { class: task.done ? 'done' : '' },
      el('div', { class: 'row' },
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: task.done, onchange: async (e) => {
          await store.put('tasks', { ...task, done: e.target.checked, changed: new Date().toISOString() });
          show('tasks');
        } }), el('span', {}, task.title)),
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

// ---------- video ----------

async function videoScreen() {
  let source = null;
  let stop = null;
  const urls = [];
  const url = (file) => { urls.push(URL.createObjectURL(file)); return urls.at(-1); };
  const preview = el('video', { controls: true, playsInline: true, hidden: true });
  const start = el('input', { type: 'number', min: 0, step: 0.1, value: 0 });
  const end = el('input', { type: 'number', min: 0, step: 0.1 });
  const vertical = el('input', { type: 'checkbox', checked: true });
  const caption = el('textarea', { rows: 2, placeholder: 'Optional' });
  const make = el('button', { class: 'primary', type: 'submit' }, 'Make video');
  const bar = el('progress', { max: 1, value: 0, hidden: true });
  const result = el('div');
  const mark = (input) => el('button', { type: 'button', onclick: () => { input.value = preview.currentTime.toFixed(1); } }, 'Use current moment');
  const options = el('form', { class: 'stack', hidden: true, onsubmit: async (e) => {
    e.preventDefault();
    if (stop) { stop(); return; }
    result.replaceChildren();
    bar.hidden = false;
    bar.value = 0;
    make.textContent = 'Stop';
    stop = () => {};
    try {
      const out = await editVideo(source, { start: Number(start.value), end: Number(end.value), vertical: vertical.checked, caption: caption.value },
        { onProgress: (p) => { bar.value = p; }, onStart: (cancel) => { stop = cancel; } });
      const area = el('div');
      result.append(el('h2', {}, 'Your new video'),
        el('video', { src: url(out.file), controls: true, playsInline: true }),
        el('p', { class: 'note' }, `${out.seconds.toFixed(1)} seconds, ${out.width} × ${out.height}.${out.lostSound ? ' This device could not keep the sound.' : ''}`),
        el('button', { type: 'button', class: 'primary', onclick: () => { area.replaceChildren(showRequest(gate.suggest({ kind: 'share_file', params: { name: out.file.name } }, out.file))); area.scrollIntoView({ block: 'nearest' }); } }, 'Share to Edits or save'), area);
    } catch (error) {
      if (error.name !== 'ConversionCanceledError') result.append(el('p', { class: 'problem', role: 'alert' }, error.message));
    } finally {
      stop = null;
      bar.hidden = true;
      make.textContent = 'Make video';
    }
  } },
  el('div', { class: 'pair' }, el('label', {}, el('span', {}, 'Start (seconds)'), start), mark(start)),
  el('div', { class: 'pair' }, el('label', {}, el('span', {}, 'End (seconds)'), end), mark(end)),
  el('label', { class: 'check' }, vertical, el('span', {}, 'Make it vertical (9:16) for Reels')),
  el('label', {}, el('span', {}, 'Caption'), caption), make, bar);
  const file = el('input', { type: 'file', accept: 'video/*', onchange: () => {
    [source] = file.files;
    if (!source) return;
    preview.src = url(source);
    preview.hidden = false;
    options.hidden = false;
    result.replaceChildren();
    start.value = 0;
    end.value = '';
    // The length can arrive late, so it must not replace an end the person already typed.
    preview.onloadedmetadata = () => { if (!end.value && Number.isFinite(preview.duration)) end.value = Math.floor(preview.duration * 10) / 10; };
  } });
  const page = el('div', { class: 'page' }, el('h1', {}, 'Video'), el('p', {}, 'Trim a clip, make it vertical and add a caption. It all happens on this device, and your original stays as it is.'),
    el('label', { class: 'file' }, el('span', {}, 'Choose a video'), file), preview, options, result);
  page.leave = () => { stop?.(); urls.forEach((u) => URL.revokeObjectURL(u)); };
  return page;
}

// ---------- memory and log ----------

async function memoryScreen() {
  const rows = await store.all('memory');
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
    rows.length ? el('ul', { class: 'list' }, rows.map((m) => el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, m.type === 'contact' ? `${m.text}: ${m.phone}` : m.text),
      el('button', { type: 'button', class: 'quiet', 'aria-label': `Forget ${m.text}`, onclick: async () => { await store.remove('memory', m.id); show('memory'); } }, 'Forget')))))
      : el('p', { class: 'empty' }, 'Nothing yet. Try "remember that I prefer short answers".'),
    el('h2', {}, 'Permission log'),
    log.length ? el('ul', { class: 'list log' }, log.map((l) => el('li', {}, el('div', { class: 'row' },
      el('span', { class: 'grow' }, l.title), el('span', { class: l.decision }, l.decision === 'refused' ? 'Not allowed' : l.worked ? 'Allowed' : 'Allowed, failed'), el('time', { dateTime: l.at }, showTime(l.at))))))
      : el('p', { class: 'empty' }, 'Every Allow and Don\'t allow is listed here.'));
}

// ---------- settings ----------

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
    gemini: async () => {
      const key = el('input', { type: 'password', autocomplete: 'off', value: await store.get('geminiKey', '') });
      const model = el('input', { type: 'text', value: await store.get('geminiModel', GEMINI_MODEL) });
      return [
        el('p', { class: 'note' }, 'Get a free key at ', el('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener' }, 'Google AI Studio'), '. Do not add billing if you want it to stay free. On the free tier, Google may use what you send to improve its products.'),
        el('label', {}, el('span', {}, 'Gemini key (kept on this device)'), key),
        el('label', {}, el('span', {}, 'Model'), model),
        el('button', { type: 'button', class: 'primary', onclick: async () => {
          await store.set('geminiKey', key.value.trim());
          await store.set('geminiModel', model.value.trim() || GEMINI_MODEL);
          status.textContent = 'Checking the key…';
          try {
            await (await getBrain()).reply({ messages: [{ role: 'user', content: 'Reply with the word ready.' }], tools: [] });
            status.textContent = 'Gemini is ready.';
          } catch (error) { status.textContent = error.message; }
        } }, 'Save and check')];
    },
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
  const names = { commands: ['Built-in commands only', 'Free, private, works offline'], device: ['Small model on this device', 'Free, private, works offline after one download'], gemini: ['Gemini with a free key', 'Free within daily limits, needs internet'], ollama: ['Ollama on this laptop', 'Free and private, laptop only'] };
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
  return el('div', { class: 'page' }, el('h1', {}, 'Settings'), el('h2', {}, 'Brain for open questions'),
    el('fieldset', { class: 'choices' }, el('legend', { class: 'hidden' }, 'Brain'), Object.entries(names).map(([id, [name, about]]) => el('label', {},
      el('input', { type: 'radio', name: 'brain', value: id, checked: id === choice, onchange: async () => { await store.set('brain', id); await openPanel(id); } }),
      el('span', {}, el('strong', {}, name), el('small', {}, about))))),
    extra, bar, status,
    phone && el('h2', {}, 'Reminders on this phone'), phone && el('p', {}, 'Xiaomi phones stop apps in the background. So that reminders arrive on time, turn on Autostart for XO and set Battery saver to No restrictions.'),
    phone && el('button', { type: 'button', onclick: () => phone.openAppSettings() }, 'Open XO\'s phone settings'),
    el('h2', {}, 'Your data'), el('p', {}, 'Everything is stored on this device. To move it to another device, save a backup here and restore it there. Your Gemini key is not included.'),
    el('button', { type: 'button', onclick: async () => {
      const file = new File([await store.backup()], `xo-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
      backupArea.replaceChildren(showRequest(gate.suggest({ kind: 'share_file', params: { name: file.name } }, file)));
    } }, 'Save a backup'), backupArea,
    el('label', { class: 'file' }, el('span', {}, 'Restore a backup'), restore),
    el('button', { type: 'button', class: 'danger', onclick: async (e) => {
      const button = e.currentTarget;
      if (!button.dataset.sure) { button.dataset.sure = '1'; button.textContent = 'Tap again to delete the whole chat'; return; }
      await store.clear('messages');
      feed.replaceChildren();
      show('settings');
      notice('Chat history deleted.');
    } }, 'Delete chat history'));
}

// ---------- screens ----------

const SCREENS = { chat: ['Chat', chatScreen], tasks: ['Tasks', tasksScreen], video: ['Video', videoScreen], memory: ['Memory', memoryScreen], settings: ['Settings', settingsScreen] };
let currentScreen = null;

async function show(id) {
  try {
    const page = await SCREENS[id][1]();
    currentScreen?.leave?.();
    currentScreen = page;
    main.replaceChildren(page);
    for (const b of nav.querySelectorAll('button')) b.toggleAttribute('aria-current', b.dataset.id === id);
    if (id === 'chat') toEnd();
  } catch (error) { oops(error); }
}
nav.append(el('div', { class: 'brand', 'aria-hidden': 'true' }, 'X', el('i', {}, 'O')),
  ...Object.entries(SCREENS).map(([id, [name]]) => {
    const button = el('button', { type: 'button', onclick: () => show(id) }, icon(id), el('span', {}, name));
    button.dataset.id = id;
    return button;
  }));
await show('chat');
document.documentElement.dataset.ready = 'yes';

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
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => notice('XO has been updated. Close it and open it again to use the new version.'), { once: true });
  navigator.serviceWorker.register('./sw.js').catch(() => notice('XO works, but could not be saved for offline use.'));
}
