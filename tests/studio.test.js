// Photo and video editing: words, colours, captions, timing, sound and lessons.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent, needsBrain } from '../app/core/agent.js';
import { captionAt, readCaptions } from '../app/core/captions.js';
import { EDITORS, findLesson, LESSONS, TOPICS } from '../app/core/lessons.js';
import { applyTable, autoFix, buildTable, cleanRecipe, gradeColour, isNeutral, LOOKS, measure, readLook, SLIDERS } from '../app/core/look.js';
import { createSound, edgeFade, RATE, soften } from '../app/core/mix.js';
import { readStudio } from '../app/core/studio.js';
import { planVideo, visibility } from '../app/core/timeline.js';

const grey = (recipe, v) => gradeColour(cleanRecipe(recipe), v, v, v);
const flat = (r, g, b, n = 400) => new Uint8ClampedArray(Array.from({ length: n }, () => [r, g, b, 255]).flat());

test('looks: doing nothing changes nothing, to the last step', () => {
  const pixels = new Uint8ClampedArray(256 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 256));
  assert.ok(isNeutral(cleanRecipe()));
  assert.deepEqual([...applyTable(pixels.slice(), buildTable(cleanRecipe()))], [...pixels]);
});

test('looks: each slider moves the picture the way its name says', () => {
  assert.ok(grey({ light: 30 }, 0.4)[0] > 0.45 && grey({ light: -30 }, 0.4)[0] < 0.35);
  assert.ok(grey({ contrast: 40 }, 0.75)[0] > 0.75 && grey({ contrast: 40 }, 0.25)[0] < 0.25);
  assert.ok(grey({ contrast: -40 }, 0.75)[0] < 0.75);
  const warm = grey({ warmth: 40 }, 0.5);
  assert.ok(warm[0] > warm[2] + 0.1);
  const pink = grey({ tint: 40 }, 0.5);
  assert.ok(pink[0] > pink[1] && pink[2] > pink[1]);
  assert.ok(grey({ shadows: 40 }, 0.2)[0] > 0.23 && Math.abs(grey({ shadows: 40 }, 0.95)[0] - 0.95) < 0.01);
  assert.ok(grey({ highlights: -40 }, 0.8)[0] < 0.77 && Math.abs(grey({ highlights: -40 }, 0.03)[0] - 0.03) < 0.01);
  assert.ok(grey({ fade: 50 }, 0)[0] > 0.05);
  const [r, g, b] = gradeColour(cleanRecipe({ colour: -100 }), 0.9, 0.2, 0.4);
  assert.ok(Math.abs(r - g) < 1e-9 && Math.abs(g - b) < 1e-9);
  const dark = grey({ teal: 60 }, 0.25);
  const light = grey({ teal: 60 }, 0.8);
  assert.ok(dark[2] > dark[0] && light[0] > light[2]);
});

test('looks: brighter never becomes darker, for every slider and every ready look', () => {
  const recipes = [...Object.keys(SLIDERS).flatMap((k) => [{ [k]: 100 }, { [k]: -100 }]), ...Object.values(LOOKS).map((l) => l.set)];
  for (const set of recipes) {
    let before = -1;
    for (let v = 0; v <= 1.0001; v += 1 / 64) {
      const [r, g, b] = grey(set, Math.min(1, v));
      const level = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      assert.ok(level >= before - 0.004, `${JSON.stringify(set)} reverses at ${v.toFixed(2)}`);
      before = level;
    }
  }
});

test('looks: the table matches the exact maths closely', () => {
  const recipe = cleanRecipe(LOOKS.cinematic.set);
  const table = buildTable(recipe);
  let worst = 0;
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
    const exact = gradeColour(recipe, r / 255, g / 255, b / 255);
    const got = applyTable(new Uint8ClampedArray([r, g, b, 255]), table);
    for (let k = 0; k < 3; k += 1) worst = Math.max(worst, Math.abs(got[k] - exact[k] * 255));
  }
  assert.ok(worst < 6, `off by ${worst.toFixed(1)} of 255`);
});

test('looks: strength 0 is the original, and see-through parts stay see-through', () => {
  assert.ok(isNeutral(cleanRecipe({ ...LOOKS.moody.set, strength: 0 })));
  assert.equal(applyTable(new Uint8ClampedArray([9, 9, 9, 40]), buildTable(cleanRecipe(LOOKS.moody.set)))[3], 40);
});

test('looks: auto brightens a dark photo and cools an orange one, gently', () => {
  assert.ok(autoFix(measure(flat(40, 40, 40))).light > 10);
  const fix = autoFix(measure(flat(180, 130, 80)));
  assert.ok(fix.warmth < -10 && fix.warmth >= -35);
  assert.ok(Math.abs(autoFix(measure(flat(120, 120, 120))).warmth) < 2);
});

test('looks: copying another picture moves the colours towards it', () => {
  const facts = measure(flat(120, 120, 120));
  const { mean, spread } = measure(flat(200, 130, 70));
  const [r, , b] = gradeColour(cleanRecipe({ match: { mean, spread } }), 120 / 255, 120 / 255, 120 / 255, facts);
  assert.ok(r > b + 0.15);
});

test('words: understands plain requests in English and Hinglish', () => {
  const read = (t, now, extra) => readLook(t, now, extra).recipe;
  const same = (t, id) => assert.deepEqual(read(t), cleanRecipe(LOOKS[id].set), t);
  same('make it cinematic', 'cinematic');
  same('black and white please', 'mono');
  same('bright and airy', 'airy');
  same('golden hour', 'golden');
  const two = read('warm and cinematic');
  assert.ok(two.teal === 50 && two.warmth === 25);
  assert.ok(read('a bit brighter').light > 0 && read('a bit brighter').light < read('brighter').light);
  assert.ok(read('much brighter').light > read('brighter').light);
  assert.ok(read('less contrast').contrast < 0);
  assert.ok(read('it is too dark').light > 0);
  assert.ok(read('it is too bright').light < 0);
  assert.ok(read('too yellow').warmth < 0);
  assert.ok(read('remove the green').tint > 0);
  assert.ok(read('thoda warm karo').warmth > 0);
  assert.ok(read('contrast kam karo').contrast < 0);
  assert.ok(read('brighten the shadows').shadows > 0);
  assert.equal(read('brighten the shadows').light, 0);
  assert.ok(read('darker shadows').shadows < 0);
  assert.ok(read('less highlights').highlights < 0);
  assert.equal(read('brighter', { light: 10 }).light, 32);
  assert.equal(read('subtle cinematic').strength, 60);
  assert.ok(isNeutral(read('reset', LOOKS.moody.set)));
  assert.ok(read('fix this photo', {}, { facts: measure(flat(40, 40, 40)) }).light > 10);
  assert.deepEqual(read('use my goa look', {}, { saved: [{ text: 'Goa', recipe: { warmth: 12 } }] }), cleanRecipe({ warmth: 12 }));
  assert.deepEqual(readLook('colour grade this photo').understood, []);
  assert.deepEqual(readLook('hello there').understood, []);
});

test('words: a damaged saved look cannot break anything', () => {
  assert.deepEqual(cleanRecipe({ light: 'x', contrast: 900, match: { mean: [1], spread: null }, evil: 1 }), cleanRecipe({ contrast: 100 }));
});

test('captions: one line fills the video, several share it in order', () => {
  assert.deepEqual(readCaptions('Hello', 8), [{ start: 0, end: 8, text: 'Hello' }]);
  const list = readCaptions('Hi\nThis one is quite a lot longer\n\nBye', 12);
  assert.equal(list.length, 3);
  assert.ok(list[1].end - list[1].start > list[0].end - list[0].start);
  assert.ok(Math.abs(list[2].end - 12) < 1e-9);
  assert.equal(readCaptions('10 tips for you', 5)[0].text, '10 tips for you');
  assert.deepEqual(readCaptions('  \n', 5), []);
});

test('captions: reads times and SRT, and explains mistakes', () => {
  assert.deepEqual(readCaptions('0:01 One\n0:03-0:04 Two', 20), [{ start: 1, end: 3, text: 'One' }, { start: 3, end: 4, text: 'Two' }]);
  const srt = readCaptions('1\n00:00:01,000 --> 00:00:02,500\nHello\nthere\n\n2\n00:00:03,000 --> 00:00:04,000\n<i>Bye</i>\n', 9);
  assert.deepEqual(srt, [{ start: 1, end: 2.5, text: 'Hello\nthere' }, { start: 3, end: 4, text: 'Bye' }]);
  assert.equal(captionAt(srt, 2), 'Hello\nthere');
  assert.equal(captionAt(srt, 2.7), '');
  assert.throws(() => readCaptions('0:30 Late', 10), /after the video ends/);
  assert.throws(() => readCaptions('0:05-0:03 Back', 10), /ends before it starts/);
});

test('video plan: joins parts, picks a size and refuses what will not fit', () => {
  const clip = { length: 10, width: 3840, height: 2160 };
  const plan = planVideo({ clips: [{ ...clip, start: 2, end: 5 }, { ...clip, end: 4 }], shape: 'vertical' });
  assert.deepEqual([plan.total, plan.width, plan.height, plan.parts[1].at], [7, 1080, 1920, 3]);
  assert.deepEqual(['original', 'wide', 'square'].map((shape) => { const p = planVideo({ clips: [clip], shape }); return [p.width, p.height]; }), [[1920, 1080], [1920, 1080], [1920, 1920]]);
  const small = planVideo({ clips: [{ length: 3, width: 640, height: 360 }] });
  assert.deepEqual([small.width, small.height], [640, 360]);
  assert.throws(() => planVideo({ clips: [{ ...clip, start: 6, end: 5 }] }), /end must be after the start/);
  assert.throws(() => planVideo({ clips: [clip, { ...clip, start: 11 }] }), /Clip 2/);
  assert.throws(() => planVideo({ clips: [{ ...clip, length: 3600 }], limitBytes: 250e6 }), /MB.*Keep it under \d minutes/s);
  assert.equal(visibility(plan.parts, 0, 0), 1);
  assert.ok(visibility(plan.parts, 0, 2.99) < 0.1 && visibility(plan.parts, 1, 3) === 0);
});

// A steady tone delivered in uneven pieces, as real files do.
const tone = (rate, seconds, size = 1024) => {
  let at = 0;
  return async () => {
    const n = Math.min(size, Math.round(rate * seconds) - at);
    if (n <= 0) return null;
    const data = Float32Array.from({ length: n }, (_, i) => Math.sin(((at + i) / rate) * 2 * Math.PI * 440) * 0.5);
    const chunk = { rate, start: Math.round((at / rate) * 1e6) / 1e6, channels: [data] };
    at += n;
    return chunk;
  };
};
for (const rate of [44100, 48000, 22050]) {
  test(`sound: a ${rate} Hz file keeps its pitch, timing and smoothness across blocks`, async () => {
    const sound = createSound(tone(rate, 2));
    let worst = 0;
    const block = 24000;
    for (let b = 0; b < 4; b += 1) {
      const out = [new Float32Array(block), new Float32Array(block)];
      await sound.add(out, 0, (b * block) / RATE, block, () => 1);
      for (let i = 0; i < block; i += 1) {
        const t = (b * block + i) / RATE;
        if (t < 1.99) worst = Math.max(worst, Math.abs(out[0][i] - Math.sin(t * 2 * Math.PI * 440) * 0.5));
        assert.equal(out[0][i], out[1][i]);
      }
    }
    assert.ok(worst < 0.005, `worst difference ${worst}`);
  });
}

test('sound: trimming starts at the right moment, and loud mixes stay in range', async () => {
  const sound = createSound(async function next() { if (next.done) return null; next.done = true; return { rate: RATE, start: 1, channels: [Float32Array.from({ length: RATE }, (_, i) => i / RATE)] }; });
  const out = [new Float32Array(10), new Float32Array(10)];
  await sound.add(out, 0, 1.5, 10, () => 1);
  assert.ok(Math.abs(out[0][0] - 0.5) < 1e-3);
  const loud = Float32Array.from([1.9, -1.9, 0.5]);
  soften(loud);
  assert.ok(loud[0] <= 1 && loud[1] >= -1 && loud[2] === 0.5);
  assert.equal(edgeFade(0, 1), 0);
  assert.equal(edgeFade(0.5, 1), 1);
});

test('chat: editing requests open the right screen', () => {
  const photo = ['Does it know how to colour grade pictures?', 'colour grade my photo', 'color grading', 'edit a photo', 'make my photo warm and cinematic', 'can you make this picture black and white', 'brighten this selfie', 'is photo ko warm karo', 'please fix my picture'];
  const video = ['trim my video', 'join two clips', 'add captions to my video', 'add some music to this reel', 'edit my video', 'make my video vertical', 'colour grade my video', 'make this reel cinematic', 'meri video mein music lagao'];
  for (const t of photo) assert.equal(readStudio(t)?.screen, 'photo', t);
  for (const t of video) assert.equal(readStudio(t)?.screen, 'video', t);
});

test('chat: other messages are left alone', () => {
  for (const t of ['search youtube how to edit video in capcut', 'remind me to edit the video tomorrow at 5 pm', 'WhatsApp Riya saying the photo is dark', 'add task edit my video', 'open capcut', 'write a caption for my photo', 'give me ideas for a video', 'make a video script about travel', 'how do I cook rice', 'she edits a lot, how nice', 'how does premier league scoring work', 'what is the weather', 'make me a warm soup recipe', 'open photos', 'how do I resolve a fight with my friend']) {
    const got = readStudio(t);
    assert.ok(!got?.known && got?.kind !== 'screen', `${t} -> ${JSON.stringify(got)}`);
  }
});

test('lessons: every lesson has clear steps and an https source', () => {
  for (const [editor, topics] of Object.entries(LESSONS)) {
    assert.ok(EDITORS[editor], editor);
    for (const [topic, { steps, from }] of Object.entries(topics)) {
      assert.ok(TOPICS[topic], topic);
      assert.ok(steps.length >= 2 && steps.every((s) => /\.$/.test(s)), `${editor} ${topic}`);
      assert.match(from, /^https:\/\/(?:www\.capcut\.com|support\.apple\.com|helpx\.adobe\.com|documents\.blackmagicdesign\.com|primalvideo\.com|napoleoncat\.com)\//);
    }
  }
});

test('lessons: finds the right one, and is honest when it has none', () => {
  const first = (t) => findLesson(t)?.text.split('\n')[0];
  assert.equal(first('how do I add captions in CapCut?'), 'Captions in CapCut:');
  assert.equal(first('How do I do a speed ramp in cap cut'), 'Speed and slow motion in CapCut:');
  assert.equal(first('teach me to split a clip in iMovie'), 'Cut and trim in iMovie on iPad:');
  assert.equal(first('how to colour grade in DaVinci Resolve'), 'Colour in DaVinci Resolve:');
  assert.equal(first('Edits mein music kaise lagaye'), 'Music and sound in Edits:');
  assert.equal(findLesson('how do I use the multicam tool in Premiere Pro').known, false);
});

test('agent: offers the editing screen and lessons with no brain, also inside a skill', async () => {
  const agent = createAgent({ gate: { suggest: () => { throw new Error('nothing to suggest'); } }, getBrain: async () => null });
  assert.equal((await agent.handle('make my photo warm')).type, 'screen');
  assert.equal((await agent.handle('make my photo warm', [], { step: true })).type, 'screen');
  assert.match((await agent.handle('how do I add captions in CapCut?')).text, /Auto captions/);
  assert.match((await agent.handle('how do I use multicam in Premiere Pro?')).text, /don't have checked steps/);
  assert.equal(needsBrain('make my photo warm'), false);
});
