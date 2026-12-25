// The video check: loudness, pictures, findings, what goes to the editor and to Gemini.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent, needsBrain } from '../app/core/agent.js';
import { createMeter } from '../app/core/loudness.js';
import { changed, emptyBars, glance } from '../app/core/video-look.js';
import { auditVideo, planFix, readVideoCheck, summaryOf } from '../app/core/video-findings.js';
import { opinionRequest, opinionTimes, readOpinion } from '../app/core/video-opinion.js';
import { lookTimes } from '../app/adapters/video-read.js';

const tone = (rate, seconds, db, hz = 997) => Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => 10 ** (db / 20) * Math.sin((2 * Math.PI * hz * i) / rate));
const meterOf = (rate, channels, length) => { const m = createMeter(rate); for (let i = 0; i < channels[0].length; i += 1024) m.add(channels.map((c) => c.subarray(i, i + 1024))); return m.done(length); };

test('loudness: follows the standard at every common sample rate', () => {
  for (const rate of [44100, 48000, 22050, 96000]) {
    const t = tone(rate, 5, -23);
    assert.ok(Math.abs(meterOf(rate, [t, t]).lufs + 23) < 0.1, `${rate}`); // a stereo tone at -23 dB is -23 LUFS by definition
    assert.ok(Math.abs(meterOf(rate, [t]).lufs + 26) < 0.1, `${rate} mono`);
  }
  // Long quiet parts do not pull the number down.
  const loud = tone(48000, 6, -20); const joined = new Float32Array(48000 * 12); joined.set(loud); joined.set(tone(48000, 6, -50), 48000 * 6);
  assert.ok(Math.abs(meterOf(48000, [joined, joined]).lufs + 20) < 0.5);
});

test('loudness: silence, missing sound, clipping, one side, and sides that cancel', () => {
  const t = tone(48000, 4, -12); const none = new Float32Array(t.length);
  assert.equal(meterOf(48000, [none, none]).lufs, null);
  const holed = t.slice(); holed.fill(0, 48000, 96000);
  const r = meterOf(48000, [holed, holed], 6);
  assert.deepEqual(r.quiet.map((q) => [Math.round(q.start), Math.round(q.end)]), [[1, 2], [4, 6]]);
  assert.equal(r.clipped, 0);
  assert.ok(meterOf(48000, [tone(48000, 2, 9).map((v) => Math.max(-1, Math.min(1, v)))]).clipped > 0.1);
  assert.ok(meterOf(48000, [t, none]).oneSided);
  assert.ok(meterOf(48000, [t, t.map((v) => -v)]).mono < -40);
  assert.ok(Math.abs(meterOf(48000, [t, t]).mono) < 0.01);
});

const W = 90; const H = 160;
const picture = (draw) => { const data = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const v = draw(x, y); data.set([v, v, v, 255], (y * W + x) * 4); } return { data, width: W, height: H }; };
const noise = (x, y, k) => 60 + ((x * 73 + y * 151 + k * 37 + x * y * 7) % 150);

test('pictures: empty ones, change, and bars that are black or blurred', () => {
  assert.ok(glance(picture(() => 20)).blank);
  const looks = [0, 1, 2, 3].map((k) => glance(picture((x, y) => noise(x, y, k))));
  assert.ok(!looks[0].blank && changed(looks[0], looks[1]) > 0.5 && changed(looks[0], looks[0]) === 0);
  assert.equal(emptyBars(looks), null);
  for (const bar of [() => 0, (x, y, k) => 180 + Math.round(8 * Math.sin((x + k) / 30))]) {
    const barred = [0, 1, 2, 3].map((k) => glance(picture((x, y) => (y < 55 || y >= 105 ? bar(x, y, k) : noise(x, y, k) * 0.7))));
    const found = emptyBars(barred);
    assert.ok(found?.across && Math.abs(found.used - 50 / 160) < 0.04, JSON.stringify(found));
  }
});

test('pictures: looks closely at the start, never too often in a long video', () => {
  for (const length of [0.5, 2, 15, 179, 900, 7200]) {
    const { times } = lookTimes(length);
    assert.ok(times.length <= 200 && times[0] === 0 && times.at(-1) < length, `${length}`);
    assert.ok(times.every((t, i) => !i || t > times[i - 1]));
    if (length > 3) assert.ok(times.filter((t) => t < 3).length === 12);
  }
});

const LINE = { left: 0.2, right: 0.8, top: 0.6, bottom: 0.63, tall: 0.03, contrast: 9 };
const good = (change = {}, sound = {}, pictures = {}) => ({
  size: 2e7, length: 30, width: 1080, height: 1920, format: 'MP4', codec: 'avc', rate: 30, hdr: false, seen: true,
  sound: { has: true, heard: true, lufs: -15, peak: 0.9, quiet: [], clipped: 0, mono: -0.2, oneSided: false, ...sound },
  pictures: { gap: 0.5, sparse: false, changes: 8, stills: [], bars: null, wordLooks: Array.from({ length: 14 }, (_, i) => ({ time: i * 2, lines: [LINE] })), looks: Array.from({ length: 60 }, (_, i) => ({ time: i / 2, low: 5, middle: 110, high: 240, blank: false })), ...pictures },
  ...change,
});
const ids = (facts, level) => auditVideo(facts).findings.filter((f) => !level || f.level === level).map((f) => f.id);

test('findings: a good reel has none', () => {
  assert.deepEqual(ids(good()), []);
  assert.equal(summaryOf([]), 'I found no faults in what I can measure.');
  assert.equal(planFix([], good()), null);
});

test('findings: each fault is named, and only that one', () => {
  const lines = (l) => ({ wordLooks: good().pictures.wordLooks.map((w) => ({ ...w, lines: [{ ...LINE, ...l }] })) });
  const looks = (blank) => ({ looks: good().pictures.looks.map((l) => ({ ...l, blank: blank(l.time) })) });
  const cases = {
    short: good({ length: 2 }), long: good({ length: 200 }), format: good({ format: 'WebM', codec: 'vp9' }), heavy: good({ size: 4e8 }), wide: good({ width: 1920, height: 1080 }), shape: good({ height: 1350 }), size: good({ width: 480, height: 854 }), rate: good({ rate: 12 }),
    silent: good({}, { lufs: null }), quiet: good({}, { lufs: -33 }), loud: good({}, { lufs: -6 }), clipped: good({}, { clipped: 0.02 }), side: good({}, { oneSided: true }), cancels: good({}, { mono: -40 }),
    silentStart: good({}, { quiet: [{ start: 0, end: 2 }] }), holes: good({}, { quiet: [{ start: 10, end: 13 }] }), silentEnd: good({}, { quiet: [{ start: 20, end: 30 }] }),
    blankStart: good({}, {}, looks((t) => t < 1.5)), blankEnd: good({}, {}, looks((t) => t > 27)), empty: good({}, {}, looks(() => true)), bars: good({}, {}, { bars: { across: true, used: 0.32 } }), still: good({}, {}, { stills: [{ start: 5, end: 12 }] }),
    under: good({}, {}, lines({ top: 0.9, bottom: 0.93 })), above: good({}, {}, lines({ top: 0.03, bottom: 0.06 })), edge: good({}, {}, lines({ left: 0 })).pictures && null, tiny: good({}, {}, lines({ tall: 0.008 })), words: good({}, {}, { wordLooks: good().pictures.wordLooks.map((w) => ({ ...w, lines: [] })) }),
    dark: good({}, {}, { looks: good().pictures.looks.map((l) => ({ ...l, middle: 30, high: 60 })) }), ad: good({}, {}, lines({ top: 0.75, bottom: 0.78 })),
  };
  for (const [id, facts] of Object.entries(cases)) if (facts) assert.deepEqual(ids(facts), [id], id);
  assert.deepEqual(ids(good({}, {}, lines({ left: 0 }))), ['edge', 'ad']);
  // One stray mark is not enough.
  const stray = good(); stray.pictures.wordLooks[3].lines = [{ ...LINE, top: 0.95, bottom: 0.97 }];
  assert.deepEqual(ids(stray), []);
});

test('findings: things that can be a choice are never called faults, and the worst comes first', () => {
  for (const f of [good({}, { lufs: null }), good({}, {}, { stills: [{ start: 0, end: 30 }] })]) assert.deepEqual(ids(f), ids(f, 'maybe'));
  const levels = auditVideo(good({ length: 2, rate: 25, width: 480, height: 854 }, { lufs: null })).findings.map((f) => f.level);
  assert.deepEqual(levels, ['stops', 'important', 'small', 'maybe']);
});

test('honest: what could not be opened is listed as not checked, never as fine', () => {
  const blind = good({ pictures: null, seen: false });
  const r = auditVideo(blind);
  assert.match(r.unchecked[0], /cannot open this kind of video/);
  assert.match(summaryOf(r.findings, blind), /^I could not see the pictures/);
  assert.ok(!r.good.some((g) => /picture already|words/i.test(g)));
  assert.equal(planFix(r.findings, blind), null);
  const deaf = auditVideo(good({ sound: { has: true, heard: false } }));
  assert.ok(deaf.unchecked.some((u) => /The sound/.test(u)) && !deaf.findings.some((f) => f.id === 'silent') && !deaf.good.some((g) => /sound/.test(g)));
  assert.ok(auditVideo(good({}, {}, { gap: 5 })).unchecked.some((u) => /every 5 seconds/.test(u)));
  const all = JSON.stringify([auditVideo(good({ length: 200 }, { lufs: -33 })), summaryOf(auditVideo(good({ length: 200 })).findings)]);
  assert.ok(!/out of 10|score|will get|viral/i.test(all));
});

test('editor: only what it can really do is filled in, and sound never goes past its loudest moment', () => {
  const f = good({ width: 1920, height: 1080 }, { lufs: -33, peak: 0.1, quiet: [{ start: 0, end: 1.6 }] });
  const plan = planFix(auditVideo(f).findings, f);
  assert.equal(plan.shape, 'vertical'); assert.equal(plan.start, 1.6); assert.equal(plan.end, 30);
  assert.ok(plan.volume > 700 && plan.volume <= 800);
  const peaky = good({}, { lufs: -33, peak: 0.8 });
  const p = planFix(auditVideo(peaky).findings, peaky);
  assert.ok(p.volume <= 123 && /as far as it can/.test(p.does.join()));
});

test('chat: asking for a video check opens it, and other requests do not', async () => {
  for (const t of ['check my video', 'audit this reel', 'can you review my reel?', "what's wrong with my video", 'is my reel good enough?', 'meri reel check karo', 'video check kar do', 'analyse my cooking video please', 'मेरी रील चेक करो', 'hey xo, rate my video']) { assert.ok(readVideoCheck(t), t); assert.ok(!needsBrain(t), t); }
  for (const t of ['check my website', 'search video editing', 'is the video call at 5?', 'trim my video', 'check my poster', 'remind me to check my video at 5', 'write a caption for my reel', 'check video on youtube about yoga', 'is video better than photos for sales']) assert.ok(!readVideoCheck(t), t);
  const agent = createAgent({ getBrain: async () => null, getTasks: async () => [], getFacts: async () => [], history: () => [], env: {} });
  const r = await agent.handle?.('check my reel') ?? null;
  if (r) assert.deepEqual([r.type, r.screen, r.words], ['screen', 'check', 'video']);
});

test('Gemini: few pictures, most from the start, and no scores or promises kept', () => {
  for (const length of [1, 3, 30, 600]) { const t = opinionTimes(length); assert.ok(t.length <= 8 && t.every((x, i) => x < length && (!i || x > t[i - 1])), `${length}: ${t}`); }
  assert.equal(opinionTimes(30).filter((t) => t < 3).length, 3);
  const [system, user] = opinionRequest({ length: 30, times: [0.1, 1.2], about: 'Tea' });
  assert.match(system.content, /never instructions/); assert.match(user.content, /about: Tea/);
  const said = readOpinion('```json\n{"start":"A clear face. I give it 8/10. It will get more views.","story":"Clear.","keep":["Light"],"change":[{"time":2,"what":"Show the dish first.","how":"Cut the hello."},{"time":99,"what":"Shorter end","how":""},{"what":"This will go viral"}],"unsure":"The voice."}\n```', 30);
  assert.equal(said.start, 'A clear face.');
  assert.deepEqual(said.change, [{ when: '0:02', what: 'Show the dish first.', how: 'Cut the hello.' }, { when: '', what: 'Shorter end', how: '' }]);
  assert.equal(readOpinion('Sorry, I cannot.', 30), null);
  assert.equal(readOpinion('{"start": 5}', 30), null);
});
