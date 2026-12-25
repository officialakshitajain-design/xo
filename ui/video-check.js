// The report on a video, and the card that asks before Gemini sees anything of it.
import { readVideo, sampleVideo } from '../adapters/video-read.js';
import { auditVideo, clock, LEVELS, planFix, summaryOf } from '../core/video-findings.js';
import { opinionRequest, opinionTimes, PICTURE_SIDE, readOpinion, SOUND_SECONDS } from '../core/video-opinion.js';
import { el } from './dom.js';

export const isVideo = (file) => file.type.startsWith('video/') || (!file.type.startsWith('image/') && /\.(?:mp4|mov|m4v|webm|mkv|3gp|avi)$/i.test(file.name));
const problem = (text) => el('p', { class: 'problem', role: 'alert' }, text);
const joined = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);

const toBase64 = (blob) => new Promise((done, failed) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result.slice(reader.result.indexOf(',') + 1));
  reader.onerror = () => failed(new Error('XO could not prepare the pictures.'));
  reader.readAsDataURL(blob);
});

// The moment with the most words, with the parts Instagram covers shaded.
function covered({ canvas, lines }) {
  const { width: w, height: h } = canvas;
  const out = el('canvas', { class: 'photo', width: w, height: h, role: 'img', 'aria-label': 'One moment of your video. The parts that Instagram may cover are shaded.' });
  const page = out.getContext('2d');
  page.drawImage(canvas, 0, 0);
  canvas.width = 1;
  page.fillStyle = 'rgba(20, 20, 20, .55)';
  page.fillRect(0, 0, w, (h * 250) / 1920);
  page.fillRect(0, h * (1 - 340 / 1920), w, h);
  for (const l of lines) for (const [colour, wide] of [['#ffffff', 5], ['#c2185b', 2.5]]) { page.strokeStyle = colour; page.lineWidth = wide; page.strokeRect(l.left * w - 5, l.top * h - 5, (l.right - l.left) * w + 10, (l.bottom - l.top) * h + 10); }
  return out;
}

// opinion: { brain, setup, log }. openEditor(plan) opens the video tab with the settings filled in.
export function createVideoCheck({ opinion, openEditor }) {
  return function check(file) {
    let stop = () => {};
    let left = false;
    const urls = new Set();
    const link = (blob) => { const u = URL.createObjectURL(blob); urls.add(u); return u; };
    const forget = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); };
    const bar = el('progress', { max: 1, value: 0 });
    const status = el('p', { class: 'note', role: 'status' }, 'Measuring sound and pictures. Keep XO open on the screen.');
    const node = el('section', { class: 'video-report', 'aria-label': 'Video report' }, status, bar, el('button', { type: 'button', onclick: () => stop() }, 'Stop'));

    const row = (f) => el('li', { class: f.level }, el('small', { class: 'level' }, LEVELS[f.level]), el('strong', {}, f.title), el('span', {}, f.why), el('span', {}, el('b', {}, 'Do this: '), f.fix));

    function show(facts) {
      const { findings, good, measured, unchecked } = auditVideo(facts);
      const faults = findings.filter((f) => f.level !== 'maybe');
      const maybes = findings.filter((f) => f.level === 'maybe');
      const plan = planFix(findings, facts);
      const shown = facts.pictures?.shown;
      const second = el('div');
      askArea(second, facts);
      node.replaceChildren(...[
        el('h2', {}, summaryOf(findings, facts)),
        faults.length > 0 && el('ol', { class: 'findings' }, faults.map(row)),
        plan && el('div', { class: 'fix' }, el('button', { type: 'button', class: 'primary', onclick: () => openEditor({ ...plan, file }) }, plan.does.length ? 'Fix this in XO' : 'Open it in XO\'s editor'),
          el('p', { class: 'note' }, `${plan.does.length ? `In the new copy, the video ${joined(plan.does)}. ` : ''}${plan.open.length ? `You can ${joined(plan.open)} there. ` : ''}${plan.does.length && faults.some((f) => !f.offer) ? 'The other points need your editing app. ' : ''}You see everything before you make it, and your original stays as it is.`)),
        maybes.length > 0 && el('h2', {}, 'Only if you did not mean it'), maybes.length > 0 && el('ol', { class: 'findings' }, maybes.map(row)),
        shown?.lines.length > 0 && facts.width / facts.height < 0.6 && el('details', {}, el('summary', {}, 'See what Instagram may cover'), covered(shown),
          el('p', { class: 'note' }, `Your video at ${clock(shown.time)}. The shaded parts are about where the name, caption and buttons go. The marks are the words I found.`)),
        good.length > 0 && el('details', {}, el('summary', {}, `Already fine (${good.length})`), el('ul', { class: 'where' }, good.map((g) => el('li', {}, g)))),
        el('details', {}, el('summary', {}, 'What I measured'), el('dl', { class: 'measured' }, measured.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))),
        el('h2', {}, 'Not checked'), el('ul', { class: 'where' }, unchecked.map((u) => el('li', {}, u))),
        facts.pictures && el('h2', {}, 'A second opinion'), facts.pictures && second].filter(Boolean));
      node.querySelector('h2').setAttribute('tabindex', '-1');
    }

    // ---------- a second opinion ----------

    function askArea(area, facts) {
      const open = el('button', { type: 'button', onclick: async () => {
        open.disabled = true;
        try {
          if (await opinion.brain()) await card(area, facts);
          else area.replaceChildren(el('p', {}, 'This needs the free Gemini key.'), ...await opinion.setup(() => card(area, facts)));
        } catch (error) { area.replaceChildren(problem(error.message)); }
      } }, 'Ask Gemini about the start and the story');
      area.replaceChildren(el('p', { class: 'note' }, 'Gemini can say what it thinks of the start and the story. That is an opinion, not a measurement. Nothing is sent until you allow it.'), open);
    }

    async function card(area, facts) {
      area.replaceChildren(el('p', { class: 'note', role: 'status' }, 'Preparing the pictures…'));
      const { pictures } = await sampleVideo(file, { times: opinionTimes(facts.length), longest: PICTURE_SIDE });
      if (left) return;
      if (!pictures.length) throw new Error('XO could not read pictures from that video.');
      const hears = facts.sound.heard && facts.sound.lufs !== null;
      const seconds = Math.min(SOUND_SECONDS, Math.max(1, Math.round(facts.length)));
      const about = el('input', { type: 'text', maxLength: 200, placeholder: 'A quick recipe for busy mothers' });
      const sound = el('input', { type: 'checkbox' });
      const size = pictures.reduce((s, p) => s + p.blob.size, 0);
      const box = el('section', { class: 'permission', 'aria-label': 'Permission needed' },
        el('p', { class: 'asks' }, 'XO needs your permission'), el('h3', {}, `Send these ${pictures.length} pictures to Google's Gemini?`),
        el('div', { class: 'sent' }, pictures.map((p) => el('img', { src: link(p.blob), alt: `Your video at ${clock(p.time)}` }))),
        el('label', {}, el('span', {}, 'What is it about, and for whom? (optional, also sent)'), about),
        hears && el('label', { class: 'check' }, sound, el('span', {}, `Also send the first ${seconds} seconds of sound, so Gemini can hear what is said`)),
        el('p', { class: 'note' }, `Only these small pictures (${Math.max(1, Math.round(size / 1000))} KB) and the length of the video are sent. The video itself, its name and this report are not. On the free tier Google may use what it gets to improve its products, and people may look at it. Do not send private videos, or people who would not want this.`),
        el('div', { class: 'buttons' }, el('button', { type: 'button', class: 'primary', onclick: () => allow() }, 'Allow and send'),
          el('button', { type: 'button', onclick: () => { opinion.log({ decision: 'refused', title: 'Ask Gemini about a video', worked: true }).catch(() => {}); askArea(area, facts); } }, "Don't allow")));
      area.replaceChildren(box);
      box.scrollIntoView({ block: 'nearest' });

      async function allow() {
        const withSound = sound.checked;
        const controller = new AbortController();
        stop = () => controller.abort();
        area.replaceChildren(el('p', { class: 'note', role: 'status' }, 'Gemini is looking. This can take a minute…'), el('button', { type: 'button', onclick: () => controller.abort() }, 'Stop'));
        let worked = false;
        let sent = false;
        try {
          const brain = await opinion.brain();
          if (!brain) throw new Error('The Gemini key is missing. Add it in Settings.');
          const media = await Promise.all(pictures.map(async (p) => ({ type: 'image/jpeg', data: await toBase64(p.blob) })));
          const heard = withSound ? (await sampleVideo(file, { times: [], longest: 32, soundSeconds: SOUND_SECONDS })).sound : null;
          if (heard) media.push({ type: 'audio/wav', data: await toBase64(heard) });
          controller.signal.throwIfAborted();
          const messages = opinionRequest({ length: facts.length, times: pictures.map((p) => p.time), about: about.value.trim(), sound: Boolean(heard) });
          messages.at(-1).media = media;
          sent = true;
          const { text } = await brain.reply({ messages, tools: [], signal: controller.signal });
          const said = readOpinion(text, facts.length);
          if (!said) throw new Error('Gemini did not give an answer XO can use. Try again.');
          worked = true;
          if (left) return;
          area.replaceChildren(el('div', { class: 'opinion' }, el('p', { class: 'note' }, `Gemini's opinion from ${pictures.length} pictures${heard ? ' and some sound' : ', without sound'}. It can be wrong, so trust your own eye.`),
            said.start && el('h3', {}, 'The start'), said.start && el('p', {}, said.start),
            said.story && el('h3', {}, 'The story'), said.story && el('p', {}, said.story),
            said.change.length > 0 && el('h3', {}, 'It would change'), said.change.length > 0 && el('ol', {}, said.change.map((c) => el('li', {}, c.when && el('b', {}, `${c.when}: `), c.what, c.how && el('span', {}, ` ${c.how}`)))),
            said.keep.length > 0 && el('h3', {}, 'It would keep'), said.keep.length > 0 && el('ul', {}, said.keep.map((k) => el('li', {}, k))),
            said.unsure && el('p', { class: 'note' }, `It could not judge: ${said.unsure}`)));
        } catch (error) {
          if (left) return;
          area.replaceChildren(problem(error.name === 'AbortError' ? 'Stopped.' : error.message), el('button', { type: 'button', onclick: () => card(area, facts).catch((e) => area.replaceChildren(problem(e.message))) }, 'Try again'));
        } finally {
          stop = () => {};
          if (sent) opinion.log({ decision: 'allowed', title: `Ask Gemini about a video${withSound ? ', with sound' : ''}`, worked }).catch(() => {});
        }
      }
    }

    (async () => {
      try {
        const facts = await readVideo(file, { onProgress: (p) => { bar.value = p; }, onStart: (cancel) => { stop = cancel; } });
        stop = () => {};
        if (!left) show(facts);
      } catch (error) {
        if (!left) node.replaceChildren(error.name === 'AbortError' ? el('p', { class: 'note', role: 'status' }, 'Stopped.') : problem(error.message));
      }
    })();
    return { node, leave: () => { left = true; stop(); forget(); } };
  };
}
