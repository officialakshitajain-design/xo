// The Create screen: a picture, a video or handwritten notes from a few words. It starts by itself when XO was asked in the chat.
import { missingBytes, readAloud, removeVoice, restVoice } from '../adapters/voice.js';
import { soundAsVideo, soundFile, wavFile } from '../adapters/sound-file.js';
import { saveFilm } from '../adapters/film.js';
import { notesPdf, pageFile, writeByHand } from '../adapters/hand.js';
import { drawLogo } from '../adapters/logo.js';
import { openScene } from '../adapters/scene.js';
import { notesText, PENS, readOwnNotes } from '../core/hand.js';
import { planLogos, readLogo } from '../core/logo.js';
import { changeWords, drewNothing, readScene, seedFrom } from '../core/scene.js';
import { fitToVoice, MOODS, planStory, VOICE_IN } from '../core/story.js';
import { RATE } from '../core/mix.js';
import { toLatin } from '../core/hinglish.js';
import { atRate, joinPieces, underVoice } from '../core/narration.js';
import { cannotRead, guessSeconds, readScript, spokenLines } from '../core/spoken.js';
import { writeTune } from '../core/tune.js';
import { SPEEDS, VOICE_RATE, VOICES } from '../core/voices.js';
import { writeIt } from '../core/writer.js';
import { el } from './dom.js';

const TABS = { picture: 'Picture', video: 'Video', voice: 'Voice', notes: 'Notes', logo: 'Logo' };
const SIZES = { post: ['Post 4:5', 1080, 1350], square: ['Square 1:1', 1080, 1080], story: ['Story 9:16', 1080, 1920], wide: ['Wide 16:9', 1920, 1080] };
const QUICK = ['Morning', 'Daytime', 'Sunset', 'Night', 'Rain', 'Snow'];
const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
const fileName = (words, start) => `${start}-${String(words).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'new'}`;

const MOST_LETTERS = 9000; // about ten minutes
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const megabytes = (n) => Math.round(n / 1e6);

export function createCreate({ share, lookup, lesson, openBuild, choices = { get: async (_, other) => other, set: async () => {} }, lastScript = async () => '' }) {
  const button = (label, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, label);
  const field = (label, input) => el('label', {}, el('span', {}, label), input);
  const problem = (text) => el('p', { class: 'problem', role: 'alert' }, text);
  const choice = (options, value) => el('select', {}, Object.entries(options).map(([id, name]) => el('option', { value: id, selected: id === value }, name)));

  // Says what the voice is doing, for the voiceover and the video. The time left comes from what it has done so far.
  function voiceStage(status, bar) {
    let began = 0;
    return ({ stage, done, of }) => {
      bar.hidden = false;
      bar.value = stage === 'open' ? 1 : done / of;
      if (stage === 'download') status.textContent = `Getting the voice: ${megabytes(done)} of ${megabytes(of)} MB. Only this first time. After that it works without internet.`;
      else if (stage === 'open') status.textContent = 'Waking the voice up…';
      else {
        if (!done) began = performance.now();
        const left = done ? Math.round(((performance.now() - began) / done) * (of - done) / 1000) : 0;
        status.textContent = `Reading it now. Keep XO open.${left > 4 ? ` About ${left > 90 ? `${Math.round(left / 60)} minutes` : `${left} seconds`} left.` : ''}`;
      }
    };
  }

  // ---------- a voiceover ----------

  function voicePart({ script = '', about = '', hi = false, voice: wanted = '', speed: pace = 1, start }) {
    let stop = null;
    let url = '';
    let take = 1;
    let made = null;
    const text = el('textarea', { rows: 7, value: script, placeholder: 'Paste or type your script here, in English, Hindi or Hinglish.' });
    const voice = choice(VOICES, wanted || 'F3');
    const speed = choice(SPEEDS, String(pace));
    const music = choice({ none: 'No music', calm: 'Calm', happy: 'Happy', festive: 'Festive' }, 'none');
    const status = el('div', { class: 'note', role: 'status' });
    const bar = el('progress', { max: 1, value: 0, hidden: true });
    const result = el('div');
    const make = el('button', { class: 'primary' }, 'Make the voiceover');
    const fit = () => { text.style.height = 'auto'; text.style.height = `${Math.min(text.scrollHeight + 4, 420)}px`; };
    const ready = choices.get('voice', '').then((v) => { if (!wanted && VOICES[v]) voice.value = v; }).catch(() => {});
    voice.addEventListener('change', () => { choices.set('voice', voice.value).catch(() => {}); });

    const channels = () => (made.music === 'none' ? [made.sound] : (made.mixed ??= underVoice(made.sound, writeTune({ mood: made.music, seconds: made.sound.length / VOICE_RATE + 0.6, seed: seedFrom(made.words), rate: VOICE_RATE }), VOICE_RATE)));
    function show() {
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(wavFile(channels(), VOICE_RATE, 'play'));
      const player = el('audio', { src: url, controls: true, 'aria-label': 'Your voiceover' });
      const area = el('div');
      const name = fileName(made.words.slice(0, 60).replace(/[\u0900-\u097f]+/g, toLatin), 'xo-voiceover'); // some browsers drop Hindi letters from a file's name
      const save = (label, get, props) => { const b = button(label, async () => { b.disabled = true; try { area.replaceChildren(share(await get())); area.scrollIntoView({ block: 'nearest' }); } catch (error) { area.replaceChildren(problem(error.message)); } finally { b.disabled = false; } }, props); return b; };
      result.replaceChildren(player,
        el('div', { class: 'row wrap' }, save('Share or save', () => soundFile(channels(), VOICE_RATE, name), { class: 'primary' }), button('Say it another way', () => { take += 1; read(); })),
        area,
        made.marks.length > 1 ? el('details', {}, el('summary', {}, 'When each line starts'), el('ol', { class: 'times' }, made.marks.map((m, i) => el('li', {}, button(`${clock(m.start)}  ${made.lines[i] ?? ''}`, () => { player.currentTime = m.start; player.play().catch(() => {}); }, { class: 'quiet' }))))) : '',
        el('details', {}, el('summary', {}, 'Other files'), el('div', { class: 'row wrap' }, save('WAV, full quality', async () => wavFile(channels(), VOICE_RATE, name)), save('As a video', () => soundAsVideo(channels(), VOICE_RATE, name)))),
        el('p', { class: 'note' }, 'In Edits: Audio, then Import, then your file. If Edits only shows videos there, save it "As a video" first. This voice is made by a computer, so say "AI voice" in your caption. Its makers ask for that.'));
    }
    async function read() {
      if (stop) { stop(); return; }
      await ready;
      const strange = cannotRead(text.value);
      const pieces = readScript(text.value);
      const say = (words) => { status.textContent = words; text.focus(); };
      if (strange) { say(`I can read English, Hindi and Hinglish, but not ${strange} yet.`); return; }
      if (!pieces.length) { say('Write or paste what I should say, then press the button.'); return; }
      const letters = pieces.reduce((sum, p) => sum + p.text.length, 0);
      if (letters > MOST_LETTERS) { say(`That is about ${Math.round(guessSeconds(pieces) / 60)} minutes of talking. I can do about ten at a time, so make it in parts.`); return; }
      const stopper = new AbortController();
      stop = () => stopper.abort();
      make.textContent = 'Stop';
      result.replaceChildren();
      try {
        const sounds = await readAloud(pieces, { voice: voice.value, speed: Number(speed.value), seed: take, signal: stopper.signal, onStage: voiceStage(status, bar) });
        made = { ...joinPieces(pieces, sounds, VOICE_RATE), words: spokenLines(text.value).filter(Boolean).join(' '), lines: spokenLines(text.value).filter(Boolean), music: music.value };
        show();
        const seconds = made.sound.length / VOICE_RATE;
        status.textContent = `Done: ${seconds < 90 ? `${Math.round(seconds)} seconds` : `${clock(seconds)} minutes`}.`;
        result.scrollIntoView({ block: 'nearest' });
      } catch (error) { if (error.name === 'AbortError') status.textContent = 'Stopped.'; else status.replaceChildren(problem(error.message)); } finally { stop = null; bar.hidden = true; make.textContent = 'Make the voiceover'; drawStorage(); }
    }
    music.addEventListener('change', () => { if (made) { made.music = music.value; made.mixed = null; show(); } });
    text.addEventListener('input', fit);
    const storage = el('div');
    async function drawStorage() {
      const missing = await missingBytes(voice.value).catch(() => 1);
      storage.replaceChildren(...(missing ? [el('p', { class: 'note' }, `The first time, XO downloads the voice, about ${megabytes(missing)} MB. Wi-Fi is best. After that it works without internet.`)]
        : [el('p', { class: 'note' }, 'The voice is on this device and works without internet.'), button('Remove the voice from this device', async () => { await removeVoice(); drawStorage(); }, { class: 'quiet' })]));
    }
    drawStorage();
    const node = el('div', {}, el('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); read(); } }, field('What should I say?', text), el('div', { class: 'two wide' }, field('Voice', voice), field('Speed', speed), field('Music', music)), make), status, bar, result,
      el('p', { class: 'note' }, 'Your script stays on this device. XO skips hashtags, links and notes in [brackets], and says prices, dates and times in full.'), storage);
    const begin = (words) => { if (words) { text.value = words; requestAnimationFrame(fit); } if (start && text.value.trim()) read(); else if (start) { status.textContent = 'Paste your script here, and I will read it.'; } };
    if (script) begin(script);
    else if (about) { begin(spokenLines(writeIt({ kind: 'script', topic: about, hi, seconds: 30, version: 0 })).join('\n')); } else if (start) lastScript().then((last) => { if (!text.value.trim()) begin(spokenLines(last).filter(Boolean).join('\n')); }, () => begin(''));
    return { node, leave: () => { stop?.(); restVoice(); if (url) URL.revokeObjectURL(url); } };
  }

  // ---------- a picture ----------

  function picturePart({ about = '', real = false, start }) {
    let seed = null;
    let turn = 0;
    let view = null;
    let frame = 0;
    let shown = false;
    const words = el('textarea', { rows: 2, value: about, placeholder: 'A tiger in the forest at sunset' });
    const size = choice(Object.fromEntries(Object.entries(SIZES).map(([id, [name]]) => [id, name])), 'post');
    const canvas = el('canvas', { class: 'made', role: 'img', hidden: true });
    const status = el('p', { class: 'note', role: 'status' });
    const saved = el('div');
    const change = el('input', { type: 'text', placeholder: 'Make it night, add two birds', 'aria-label': 'What to change' });
    const live = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = () => { cancelAnimationFrame(frame); view = null; };

    async function draw() {
      turn += 1;
      const mine = turn;
      stop();
      saved.replaceChildren();
      status.textContent = 'Drawing…';
      try {
        const scene = readScene(words.value, { seed });
        const [, w, h] = SIZES[size.value];
        const made = await openScene(scene, w, h);
        if (mine !== turn) return;
        canvas.width = w; canvas.height = h; canvas.hidden = false; after.hidden = false;
        canvas.setAttribute('aria-label', `Picture: ${scene.words || 'XO\'s own idea'}`);
        made.paint(canvas.getContext('2d'), 1);
        view = made;
        if (!shown) canvas.scrollIntoView({ block: 'start' });
        shown = true;
        status.textContent = [scene.things.length > 1 && /\b(?:riding|rides?|holding|holds|driving|fighting|kissing|feeding|chasing|eating|carrying|throwing)\b|सवार/i.test(words.value) ? 'I can only put things next to each other, so nobody rides, holds or eats anything here.' : '', real ? 'This is a drawing. I cannot make a picture that looks like a real photo.' : '', scene.surprise ? 'You did not say what to draw, so this one is my own idea. Write yours above.' : '',
          drewNothing(scene) ? `I can't draw ${list(scene.missing.slice(0, 4))}, so I only drew a place. Try animals, people, food, vehicles, buildings or nature.` : scene.missing.length ? `I could not draw: ${list(scene.missing.slice(0, 6))}. The rest is there.` : ''].filter(Boolean).join(' ') || 'Done.';
        if (live()) { let last = 0; const from = performance.now(); const move = (now) => { if (view !== made || !canvas.isConnected) return; if (now - last > 40) { last = now; made.paint(canvas.getContext('2d'), 1 + (now - from) / 1000); } frame = requestAnimationFrame(move); }; frame = requestAnimationFrame(move); }
      } catch (error) { if (mine === turn) status.replaceChildren(problem(error.message)); }
    }
    const apply = (said) => {
      const next = changeWords(words.value, said);
      if (next === null) { status.textContent = 'I can add or remove things, and change the time, the weather or the place. Try "make it night" or "add two birds".'; return; }
      seed ??= seedFrom(words.value); // the same picture, with the change
      words.value = next;
      draw();
    };
    const save = async () => {
      saved.replaceChildren();
      const sheet = Object.assign(document.createElement('canvas'), { width: view.width, height: view.height });
      view.paint(sheet.getContext('2d'), 1);
      const blob = await new Promise((done) => { sheet.toBlob(done, 'image/png'); });
      if (!blob) throw new Error('This device could not save the picture. Close other apps and try again.');
      saved.replaceChildren(share(new File([blob], `${fileName(words.value, 'xo-picture')}.png`, { type: 'image/png' })));
    };
    const after = el('div', { hidden: true },
      el('div', { class: 'quick', role: 'group', 'aria-label': 'Quick changes' }, QUICK.map((q) => button(q, () => apply(`make it ${q.toLowerCase()}`)))),
      el('form', { class: 'inline', onsubmit: (e) => { e.preventDefault(); if (change.value.trim()) { apply(change.value.trim()); change.value = ''; } } }, change, el('button', {}, 'Change')),
      el('div', { class: 'row wrap' }, button('Share or save', () => save().catch((e) => saved.replaceChildren(problem(e.message))), { class: 'primary' }), button('Draw it another way', () => { seed = Math.floor(Math.random() * 1e9); draw(); }), button('Make it a video', () => open('video', { about: words.value, start: true }))), saved);
    size.addEventListener('change', () => { if (shown) draw(); });
    const node = el('div', {}, el('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); seed = null; draw(); } }, field('What should I draw?', words), field('Shape', size), el('button', { class: 'primary' }, 'Draw it')),
      status, canvas, after, el('p', { class: 'note' }, 'XO draws flat illustrations here on your device, free and without internet. It cannot make realistic, photo-like pictures.'));
    if (start) draw();
    return { node, leave: () => { turn += 1; stop(); } };
  }

  // ---------- a video ----------

  function videoPart({ about = '', words = '', photos: wantsPhotos = false, voice: wantedVoice = '', start }) {
    let stop = null;
    let url = '';
    let story = null;
    let asked = words || about; // the whole request, which can hold a name or an occasion
    const text = el('textarea', { rows: 2, value: about, placeholder: 'A sailboat at sunset, or Diwali wishes for Riya' });
    const lines = el('textarea', { rows: 4, placeholder: 'One line for each shot. Leave it empty for no words.' });
    const photos = el('input', { type: 'file', accept: 'image/*', multiple: true });
    const shape = choice({ vertical: 'Vertical 9:16, for Reels', square: 'Square 1:1', wide: 'Wide 16:9' }, 'vertical');
    const mood = choice(MOODS, 'calm');
    const voice = choice({ none: 'No voice', ...VOICES }, wantedVoice || 'none');
    const status = el('div', { class: 'note', role: 'status' });
    const bar = el('progress', { max: 1, value: 0, hidden: true });
    const result = el('div', { class: 'sheets' });
    const make = el('button', { class: 'primary' }, 'Make the video');

    const plan = (own) => planStory({ about: text.value, words: asked, photos: photos.files.length, lines: own });
    const fill = () => { story = plan(null); lines.value = story.words.join('\n'); mood.value = story.mood; };
    async function film() {
      if (stop) { stop(); return; }
      const stopper = new AbortController();
      stop = () => stopper.abort();
      result.replaceChildren();
      bar.hidden = false; bar.value = 0;
      make.textContent = 'Stop';
      story = plan(lines.value.split('\n'));
      status.textContent = `Making a ${Math.round(story.total)} second video. Keep XO open.`;
      try {
        let spoken = null;
        const pieces = voice.value === 'none' ? [] : story.shots.flatMap((shot, i) => readScript('', { lines: [shot.words] }).map((p) => ({ ...p, pause: p.pause || 0.4, line: i })));
        if (pieces.length) {
          const strange = cannotRead(story.words.join(' '));
          if (strange) throw new Error(`I can read English, Hindi and Hinglish aloud, but not ${strange} yet. Choose "No voice" to make the video without one.`);
          const { sound, marks } = joinPieces(pieces, await readAloud(pieces, { voice: voice.value, signal: stopper.signal, onStage: voiceStage(status, bar) }), VOICE_RATE);
          story = fitToVoice(story, story.shots.map((_, i) => { const m = marks.find((x) => x.line === i); return m ? m.end - m.start : 0; }));
          restVoice(); // the video needs the memory
          spoken = new Float32Array(Math.ceil(story.total * RATE));
          for (const m of marks) spoken.set(atRate(sound.subarray(Math.round(m.start * VOICE_RATE), Math.round(m.end * VOICE_RATE)), VOICE_RATE, RATE), Math.round((story.shots[m.line].at + VOICE_IN) * RATE));
          status.textContent = `Making a ${Math.round(story.total)} second video with the voice. Keep XO open.`;
        }
        const out = await saveFilm(story, { shape: shape.value, photos: [...photos.files], mood: mood.value, voice: spoken, signal: stopper.signal, onProgress: (p) => { bar.value = p; } });
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(out.file);
        const area = el('div');
        result.replaceChildren(el('video', { src: url, controls: true, playsInline: true, loop: true, class: 'made' }), el('p', { class: 'note' }, `${out.seconds.toFixed(0)} seconds, ${out.width} × ${out.height}, ${(out.file.size / 1e6).toFixed(1)} MB.${out.music ? ' XO wrote the music, so nobody else owns it.' : ''}${out.voice ? ' The voice is made by a computer, so say "AI voice" in your caption.' : voice.value !== 'none' && pieces.length ? ' This browser could not add the sound.' : ''}`),
          button('Share or save', () => area.replaceChildren(share(new File([out.file], `${fileName(text.value, 'xo-video')}.${out.file.name.split('.').pop()}`, { type: out.file.type }))), { class: 'primary' }), area);
        status.textContent = story.missing.length && !photos.files.length ? `I could not draw: ${list(story.missing.slice(0, 6))}.` : 'Done. Change the words, music or shape above and make it again.';
        result.scrollIntoView({ block: 'start' });
      } catch (error) { status.replaceChildren(error.name === 'AbortError' ? 'Stopped.' : problem(error.message)); } finally { stop = null; bar.hidden = true; make.textContent = 'Make the video'; }
    }
    text.addEventListener('change', () => { asked = text.value; fill(); });
    photos.addEventListener('change', () => { if (!photos.files.length) return; const own = lines.value; fill(); if (own.trim()) lines.value = own; film(); });
    const pick = el('label', { class: 'file' }, el('span', {}, 'Photos to use (optional)'), photos);
    if (wantsPhotos) pick.classList.add('first');
    const node = el('div', {}, el('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); if (!story) fill(); film(); } }, wantsPhotos && pick, field('What is the video about?', text), field('Words on the screen', lines), !wantsPhotos && pick, el('div', { class: 'two wide' }, field('Shape', shape), field('Music', mood), field('Voice', voice)), make), status, bar, result,
      el('p', { class: 'note' }, 'XO films its own moving drawings, or your photos, on your device. It cannot film real scenes. To cut or join clips you recorded, use Edit, Video.'));
    if (about || start) fill();
    if (start && wantsPhotos) status.textContent = 'Choose your photos, and I will make the video straight away.';
    else if (start) film();
    return { node, leave: () => { stop?.(); if (url) URL.revokeObjectURL(url); } };
  }

  // ---------- handwritten notes ----------

  function notesPart({ about = '', hi = false, start }) {
    let turn = 0;
    let stop = null;
    let notes = null;
    const topic = el('input', { type: 'text', value: about, placeholder: 'Photosynthesis' });
    const language = choice({ en: 'English', hi: 'Hindi' }, hi ? 'hi' : 'en');
    const own = el('textarea', { rows: 10, placeholder: 'Title\n- First point\n1. A heading\n- A point under it' });
    const pen = choice(Object.fromEntries(Object.keys(PENS).map((p) => [p, `${p[0].toUpperCase()}${p.slice(1)}`])), 'blue');
    const hand = choice({ neat: 'Flowing', round: 'Round' }, 'neat');
    const status = el('div', { class: 'note', role: 'status' });
    const pages = el('div', { class: 'sheets' });
    const saved = el('div');
    const after = el('div', { hidden: true });

    async function write() {
      turn += 1;
      const mine = turn;
      saved.replaceChildren();
      const canvases = await writeByHand(notes, { pen: pen.value, round: hand.value === 'round' });
      if (mine !== turn) return;
      canvases.forEach((c, i) => { c.className = 'made'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i + 1} of the notes on ${notes.title}`); });
      pages.replaceChildren(...canvases);
      after.hidden = false;
      const name = fileName(notes.title, 'xo-notes');
      const send = (get) => async () => { try { saved.replaceChildren(share(await get())); } catch (error) { saved.replaceChildren(problem(error.message)); } };
      after.replaceChildren(el('div', { class: 'row wrap' }, button('Save as PDF', send(() => notesPdf(canvases, name)), { class: 'primary' }), ...canvases.map((c, i) => button(canvases.length > 1 ? `Page ${i + 1} as a picture` : 'Save as a picture', send(() => pageFile(c, `${name}-${i + 1}`))))), saved);
    }
    async function find() {
      stop?.abort();
      stop = new AbortController();
      const { signal } = stop;
      const wanted = topic.value.trim();
      if (!wanted) { status.textContent = 'Which subject? Write it here, like "Photosynthesis" or "Mughal Empire".'; topic.focus(); return; }
      status.textContent = `Reading about ${wanted}…`;
      try {
        // A lesson XO already knows comes first, and Wikipedia adds the rest. Either one is enough.
        const checked = language.value === 'en' ? await lesson(wanted) : null;
        const reading = (await lookup.allowed()) ? lookup.article({ topic: wanted, hi: language.value === 'hi' }, signal) : null;
        const slow = new Promise((next) => { setTimeout(next, 7000, null); });
        const article = reading ? await (checked ? Promise.race([reading, slow]) : reading).catch((error) => { if (checked && error.name !== 'AbortError') return null; throw error; }) : null;
        const found = !checked ? article : { ...checked, points: checked.points.flatMap((p) => p.split('\n')), sections: article ? [{ title: 'More about it', points: article.points }, ...article.sections.slice(0, 5)] : [], source: [checked.source, article?.source].filter(Boolean).join(' and '), link: article?.link };
        if (signal.aborted) return;
        if (!found) { status.textContent = `I could not find ${language.value === 'hi' ? 'a Hindi article' : 'an article'} about ${wanted}. Try another name for it, or write your own points below.`; return; }
        notes = found;
        own.value = notesText(notes);
        await write();
        pages.scrollIntoView({ block: 'start' });
        status.replaceChildren(el('span', {}, 'Facts: '), found.link ? el('a', { href: found.link, target: '_blank', rel: 'noopener' }, found.source) : found.source ?? 'XO\'s own lessons', el('span', {}, `. Check them against your book before an exam.`));
      } catch (error) { if (error.name !== 'AbortError') status.replaceChildren(problem(error.message)); }
    }
    const rewrite = () => { if (notes) write().catch((e) => status.replaceChildren(problem(e.message))); };
    for (const s of [pen, hand]) s.addEventListener('change', rewrite);
    const node = el('div', {}, el('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); find(); } }, field('Subject', topic), el('div', { class: 'two' }, field('Language', language), field('Pen', pen), field('Handwriting', hand)), el('button', { class: 'primary' }, 'Write the notes')), status, pages, after,
      el('details', {}, el('summary', {}, 'Change the words, or write your own'), field('One point on each line. A line like "1. Heading" starts a part.', own),
        button('Write this by hand', () => { const mine = readOwnNotes(own.value); if (!mine.title) { status.textContent = 'Write a title and some points first.'; return; } const same = notes && own.value === notesText(notes); notes = same ? notes : { ...mine, source: notes?.source && `${notes.source}, changed by you`, example: notes?.example }; write().then(() => { pages.scrollIntoView({ block: 'start' }); }).catch((e) => status.replaceChildren(problem(e.message))); })));
    if (start) find();
    return { node, leave: () => { turn += 1; stop?.abort(); } };
  }

  // ---------- a logo ----------

  function logoPart({ about = '', start }) {
    const asked = readLogo(about);
    let turn = 0;
    let seed;
    const name = el('input', { type: 'text', value: about ? asked.name : '', maxLength: 40, placeholder: 'Sweet Crumbs' });
    const trade = el('input', { type: 'text', value: about && asked.art ? asked.art.replace(/-/g, ' ') : '', placeholder: 'Bakery, camera, sunflower… or leave it empty for letters' });
    const status = el('p', { class: 'note', role: 'status' });
    const grid = el('div', { class: 'logos' });
    const saved = el('div');
    async function draw() {
      turn += 1;
      const mine = turn;
      saved.replaceChildren();
      const title = name.value.trim();
      if (!title) { status.textContent = 'Which name should be on it?'; name.focus(); return; }
      const art = trade.value.trim() ? readLogo(trade.value).art : '';
      try {
        const made = await Promise.all(planLogos({ name: title, art, seed }).map(async (logo) => ({ logo, canvas: await drawLogo(logo, 540) })));
        if (mine !== turn) return;
        grid.replaceChildren(...made.map(({ logo, canvas }, i) => { canvas.className = 'made'; canvas.setAttribute('aria-hidden', 'true'); return button(canvas, () => pick(logo, i), { 'aria-label': `Logo ${i + 1} for ${title}`, 'aria-pressed': 'false' }); }));
        status.textContent = [trade.value.trim() && !art ? `I have no drawing for "${trade.value.trim()}", so I used letters.` : '', asked.asked && title === asked.name ? 'Write the real name above and draw again.' : '', 'Tap one to save it.'].filter(Boolean).join(' ');
      } catch (error) { if (mine === turn) status.replaceChildren(problem(error.message)); }
    }
    function pick(logo, i) {
      [...grid.children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
      const send = (clear) => async () => { try { const canvas = await drawLogo(logo, 2048, { clear }); const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); }); if (!blob) throw new Error('This device could not save the picture. Close other apps and try again.'); area.replaceChildren(share(new File([blob], `${fileName(logo.name, 'xo-logo')}.png`, { type: 'image/png' }))); } catch (error) { area.replaceChildren(problem(error.message)); } };
      const area = el('div');
      saved.replaceChildren(el('div', { class: 'row wrap' }, button('Share or save', send(false), { class: 'primary' }), button('Without the background', send(true))), area);
      saved.scrollIntoView({ block: 'nearest' });
    }
    const node = el('div', {}, el('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); seed = undefined; draw(); } }, field('Name on the logo', name), field('What to show', trade), el('div', { class: 'row wrap' }, el('button', { class: 'primary' }, 'Draw logos'), button('Other colours', () => { seed = Math.floor(Math.random() * 1e9); draw(); }))),
      status, grid, saved, el('p', { class: 'note' }, 'These are simple starting points. The drawings are free for everyone, so other people can use the same ones. A logo to register should be made by a designer.'));
    if (start) draw();
    return { node, leave: () => { turn += 1; } };
  }

  // ---------- the screen ----------

  let open = () => {};
  const PARTS = { picture: picturePart, video: videoPart, voice: voicePart, notes: notesPart, logo: logoPart };
  return async function createScreen({ make = 'picture', ...wish } = {}) {
    let part = null;
    const area = el('div');
    const bar = el('div', { class: 'tabs', role: 'group', 'aria-label': 'What to make' });
    open = (id, more = {}) => {
      part?.leave();
      part = PARTS[id](more);
      area.replaceChildren(part.node);
      for (const b of bar.children) b.setAttribute('aria-pressed', String(b.dataset.tab === id));
      page.closest('main')?.scrollTo?.(0, 0);
    };
    const page = el('div', { class: 'page create' }, el('div', { class: 'row title' }, el('h1', { class: 'grow' }, 'Create'), button('Build a page, app or game', openBuild)), bar, area);
    bar.append(...Object.entries(TABS).map(([id, label]) => { const b = button(label, () => open(id)); b.dataset.tab = id; return b; }));
    open(TABS[make] ? make : 'picture', wish);
    page.leave = () => part.leave();
    return page;
  };
}
