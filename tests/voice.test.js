// Voiceovers: what is asked, what is read, how it is written out for the voice, and how the sound is put together.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAgent } from '../app/core/agent.js';
import { createGate } from '../app/core/gate.js';
import { readHinglish } from '../app/core/hinglish.js';
import { createMeter } from '../app/core/loudness.js';
import { atRate, joinPieces, trim, underVoice } from '../app/core/narration.js';
import { cannotRead, numberWords, readScript, sayable, spokenLines, yearWords } from '../app/core/spoken.js';
import { fitToVoice, planStory } from '../app/core/story.js';
import { FILES, filesFor, sizeOf, VOICES } from '../app/core/voices.js';
import { readCreate } from '../app/core/create-words.js';
import { readVoice, wantsVoice, withoutVoice } from '../app/core/voice-words.js';
import { writeIt } from '../app/core/writer.js';

const plain = (s) => s.normalize('NFD').replace(/\u093c/g, '').normalize('NFC').replace(/ँ/g, 'ं');
const same = (got, want) => assert.equal(plain(got), plain(want));

test('requests for a voiceover, in English, Hinglish and Hindi', () => {
  const asks = {
    'make a voiceover': {}, 'can you create voiceovers': {}, 'voiceover banao': { hi: true }, 'मुझे एक वॉइसओवर चाहिए': { hi: true },
    'Make a voiceover: Hello friends.\nWelcome back.': { script: 'Hello friends.\nWelcome back.' },
    'is script ka voiceover bana do: Aaj hum chai banayenge': { script: 'Aaj hum chai banayenge' },
    'text to speech: hi there': { script: 'hi there' }, 'read this aloud: good morning': { script: 'good morning' }, 'convert this to audio\nLine one': { script: 'Line one' },
    'make a hindi voiceover about coffee': { about: 'Coffee', hi: true }, 'coffee ke baare mein voiceover bana do': { about: 'Coffee' }, 'चाय के बारे में वॉइस ओवर बना दो': { about: 'चाय' },
    'create a 30 second voiceover on skincare in a male voice': { about: 'Skincare', voice: 'M4' }, 'make a female voice over for this: Hi': { script: 'Hi', voice: 'F3' },
  };
  for (const [said, want] of Object.entries(asks)) { const got = readVoice(said); assert.ok(got, said); for (const [k, v] of Object.entries(want)) assert.equal(got[k], v, `${said}: ${k}`); }
  for (const other of ['write a voiceover script for coffee', 'how do i add a voiceover in capcut', 'make a video about diwali', 'read my emails', 'read the news', 'call mom', 'send a voice note to Riya', 'make an audio call to Riya', 'audio call karo', 'create a speech for my sister wedding', 'play audio songs']) assert.equal(readVoice(other), null, other);
});

test('a video with a voice is still that video', () => {
  assert.equal(wantsVoice('make a video about cats'), '');
  assert.equal(withoutVoice('make a reel on monsoon with female voice'), 'make a reel on monsoon');
  const video = readCreate('make a video about diwali with a voiceover');
  assert.equal(video.make, 'video'); assert.equal(video.about, 'diwali'); assert.equal(video.voice, 'F3');
  assert.equal(readCreate('make a video about diwali').voice, undefined);
});

test('the chat opens it at once, whatever the script says, and danger still comes first', async () => {
  const gate = createGate({ run: async () => 'done' });
  const agent = createAgent({ gate, getBrain: async () => null, lookup: { allowed: async () => false }, getFacts: async () => [], getTasks: async () => [], getSkills: async () => [] });
  const made = await agent.handle('Make a voiceover: Call mom. Remind me tomorrow. What is the weather?');
  assert.equal(made.type, 'create'); assert.equal(made.wish.make, 'voice'); assert.match(made.wish.script, /^Call mom\. Remind/);
  assert.equal((await agent.handle('write a voiceover script for coffee')).type, 'write');
});

test('only what is spoken is read', () => {
  assert.deepEqual(spokenLines('**Hook:** Did you know? 😱\n[show bottle]\n0:03 - 0:10 Point 1: Drink water.\n\nVisual: me smiling\n(music fades) Bas itna hi! #water\nCaption: hello\nHashtags:\n#a #b\nMe: Thanks, Dr. Rao!'), ['Did you know?', 'Drink water.', '', 'Bas itna hi!']);
  // XO's own scripts carry directions, times and captions. Only the Say lines are read.
  for (const hi of [false, true]) {
    const lines = spokenLines(writeIt({ kind: 'script', topic: 'Coffee', hi, seconds: 30, version: 0 }));
    assert.equal(lines.length, 5);
    assert.ok(lines.every((l) => !/Show:|Caption|#|\d:\d\d/.test(l)));
  }
  assert.deepEqual(spokenLines('In the end: it works.\nBody lotion is great.'), ['In the end: it works.', 'Body lotion is great.']);
});

test('numbers, prices, dates, times and short forms are written out', () => {
  assert.equal(numberWords(120000), 'one lakh twenty thousand');
  assert.equal(numberWords(1500000, false, true), 'one million five hundred thousand');
  assert.equal(yearWords(2026), 'twenty twenty-six'); assert.equal(yearWords(2005), 'two thousand and five'); assert.equal(yearWords(1905), 'nineteen oh five');
  same(yearWords(1947, true), 'उन्नीस सौ सैंतालीस');
  const cases = {
    'Get 50% off on 12 January 2026 for just ₹1,499.': 'Get fifty percent off on twelve January twenty twenty-six for just one thousand four hundred and ninety-nine rupees.',
    'Call 98765 43210 now.': 'Call nine eight seven six five, four three two one zero now.',
    'It costs $3.5 and takes 2 hrs at 7:30 pm.': 'It costs three point five dollars and takes two hours at seven thirty P.M.',
    'Use the GPT API in the UK.': 'Use the G P T A P I in the U K.', 'STOP SCROLLING RIGHT NOW!': 'stop scrolling right now!', 'Mix 200 ml milk & 2 kg sugar': 'Mix two hundred millilitres milk and two kilos sugar.',
    '10k+ views on the 3rd day': 'ten thousand views on the third day.', 'It is ₹1 lakh': 'It is one lakh rupees.', 'The gap is 5-10 mins': 'The gap is five to ten minutes.',
  };
  for (const [from, to] of Object.entries(cases)) assert.equal(sayable(from).text, to, from);
  same(sayable('सिर्फ ₹1,499 में 50% की छूट').text, 'सिर्फ एक हज़ार चार सौ निन्यानवे रुपये में पचास प्रतिशत की छूट.');
  same(sayable('सुबह 7:30 बजे उठो').text, 'सुबह साढ़े सात बजे उठो.');
  same(sayable('AI se 10x faster kaam karo').text, 'ए आई से दस गुना faster काम करो.');
  for (const text of ['₹2,49,999.50 only', '2.5 kg', '1/2 cup', 'Room 101, 3x3, 99.9%', '१२ जनवरी']) assert.ok(!/[\d०-९₹%]/.test(sayable(text).text), sayable(text).text);
});

test('Hinglish goes to Hindi letters, English words stay, and English is left alone', () => {
  const cases = {
    'Aaj ki video mein main aapko teen simple tips bataungi jo aapki life badal dengi.': 'आज की वीडियो में मैं आपको तीन simple tips बताऊंगी जो आपकी life बदल देंगी.',
    'Ek cup ke liye do level spoon se shuru karo': 'एक कप के लिए दो level spoon से शुरू करो',
    'Kuch log kehte hain ki AI hamari jobs le lega.': 'कुछ लोग कहते हैं कि AI हमारी jobs ले लेगा.',
    'Sabse pehle face ko thande paani se dho lo.': 'सबसे पहले face को ठंडे पानी से धो लो.',
    'Aap sabka swagat hai mere channel par.': 'आप सबका स्वागत है मेरे चैनल पर.',
  };
  for (const [from, to] of Object.entries(cases)) { const got = readHinglish(from); assert.ok(got.hindi); same(got.text, to); }
  for (const english of ['The main reason people are late is traffic.', 'Save this for later, and tell me which one you will try first.', 'Do not go to bed with your phone.', 'Send me a hi if you want the link.', 'I am a designer from Mumbai and I love chai.', 'Yes!']) assert.deepEqual(readHinglish(english), { hindi: false, text: english });
});

test('pieces are short, keep their line, and say when a script cannot be read', () => {
  const long = `${'This sentence keeps going, and it never seems to stop, '.repeat(12)}end.`;
  const pieces = readScript(`Hello. How are you?\n\n${long}`);
  assert.ok(pieces.every((p) => p.text.length < 280));
  assert.deepEqual(pieces.slice(0, 2).map((p) => [p.line, p.pause]), [[0, 0.3], [0, 0.65]]);
  assert.equal(pieces.at(-1).pause, 0);
  assert.equal(readScript('  \n#tag\n').length, 0);
  assert.equal(cannotRead('வணக்கம்'), 'Tamil'); assert.equal(cannotRead('Hello नमस्ते'), '');
  // Every letter that is left can be read by the voice: nothing but Latin, Hindi and simple marks.
  for (const t of ['Café — “great”… 100%! <b>', 'क्या बात है। ॐ', 'a/b & c @xo.app #1']) for (const p of readScript(t)) assert.match(p.text, /^[\p{Script=Latin}\p{Script=Devanagari}\p{M}\s.,!?;:'+-]*$/u, p.text);
});

const RATE = 44100;
const tone = (seconds, level = 0.3, quiet = 0.2) => Float32Array.from({ length: Math.round((seconds + quiet * 2) * RATE) }, (_, i) => { const t = i / RATE - quiet; return t < 0 || t > seconds ? 0 : level * Math.sin(2 * Math.PI * 220 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 3 * t)); });
test('the sound has even gaps, a steady loudness and no clipping', () => {
  assert.ok(Math.abs(trim(tone(1), RATE).length / RATE - 1.13) < 0.03);
  assert.equal(trim(new Float32Array(1000), RATE).length, 0);
  for (const level of [0.05, 0.9]) {
    const { sound, marks } = joinPieces([{ line: 0, pause: 0.3 }, { line: 0, pause: 0.42 }, { line: 1, pause: 0 }], [tone(1, level), tone(1, level), tone(1, level)], RATE);
    const meter = createMeter(RATE); meter.add([sound]); const heard = meter.done();
    assert.ok(Math.abs(heard.lufs + 15) < 1.5, `${heard.lufs}`); assert.ok(heard.peak <= 0.8, `${heard.peak}`);
    assert.equal(marks.length, 2); assert.equal(marks[0].start, 0); assert.ok(Math.abs(marks[1].start - (1.13 * 2 + 0.72)) < 0.08);
  }
});

test('music steps back under the voice, and the voice keeps its speed at another rate', () => {
  const quietThenVoice = new Float32Array(RATE * 4); quietThenVoice.set(tone(1.5, 0.4, 0), RATE * 2);
  const tune = [0, 1].map(() => Float32Array.from({ length: RATE * 5 }, (_, i) => 0.3 * Math.sin(i / 20)));
  const [left] = underVoice(quietThenVoice, tune, RATE);
  const only = underVoice(new Float32Array(RATE * 4), tune, RATE)[0];
  const power = (s, a, b) => Math.sqrt(s.subarray(a * RATE, b * RATE).reduce((x, v) => x + v * v, 0) / ((b - a) * RATE));
  assert.ok(power(left, 1, 1.5) > 0.05); assert.ok(power(only, 2.5, 3) > 0.05);
  const under = left.map((v, i) => v - (quietThenVoice[i] ?? 0));
  assert.ok(power(under, 2.6, 3.2) < power(under, 1, 1.5) * 0.5);
  const up = atRate(tone(1, 0.3, 0), 44100, 48000);
  assert.equal(up.length, 48000);
  let crossings = 0; for (let i = 1; i < up.length; i += 1) if (up[i - 1] < 0 && up[i] >= 0) crossings += 1;
  assert.ok(Math.abs(crossings - 220) <= 2, `${crossings}`);
});

test('shots last as long as their words are spoken', () => {
  const story = planStory({ about: 'diwali' });
  const spoken = story.shots.map((_, i) => 2 + i);
  const fitted = fitToVoice(story, spoken);
  fitted.shots.forEach((s, i) => { assert.ok(s.length >= spoken[i] + 0.7); if (i) assert.ok(Math.abs(s.at - fitted.shots[i - 1].at - fitted.shots[i - 1].length) < 1e-9); });
  assert.ok(Math.abs(fitted.total - fitted.shots.reduce((n, s) => n + s.length, 0)) < 1e-9);
});

test('every voice has its files, and all of them stay under what a phone can hold', () => {
  assert.equal(Object.keys(VOICES).length, 10);
  for (const v of Object.keys(VOICES)) { const size = sizeOf(filesFor(v)); assert.ok(size > 1.2e8 && size < 1.35e8, `${v} ${size}`); }
  for (const [file, bytes, print] of Object.values(FILES).flat()) { assert.match(file, /^\w+-\d\.bin$/); assert.ok(bytes <= 16 * 1024 * 1024); assert.match(print, /^[0-9a-f]{32}$/); }
});

test('a voiceover asked for in spoken Hindi keeps its subject, wherever it stands', () => {
  for (const said of ['एक वॉइस ओवर बना दो मेरी नई रील के लिए कॉफी के बारे में', 'कॉफी के बारे में वॉइसओवर बना दो']) assert.equal(readVoice(said)?.about, 'कॉफी', said);
  assert.equal(readVoice('voiceover bana do meri reel ke liye coffee ke baare mein')?.about, 'Coffee');
  assert.equal(readVoice('इसको आवाज में बदल दो')?.make, 'voice');
  assert.equal(readVoice('वीडियो से ऑडियो हटा दो'), null);
});
