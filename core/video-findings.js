// Turns what was measured in a video into plain findings, most important first. There is no score, and no guess about views.
// The limits and where they come from are in docs/video-check.md.

const pad = (n) => String(n).padStart(2, '0');
export const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${pad(Math.floor(Math.max(0, s) % 60))}`;
const long = (s) => (s.toFixed(1) === '1.0' ? '1 second' : s < 60 ? `${s < 10 ? s.toFixed(1).replace('.0', '') : Math.round(s)} seconds` : `${clock(s)} minutes`);
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const spans = (list) => { const s = list.slice(0, 3).map((q) => `${clock(q.start)} to ${clock(q.end)}`); return `${s.join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}`; };
export const LEVELS = { stops: 'Fix first', important: 'Important', small: 'Small', maybe: 'Only if you did not mean it' };
const ORDER = Object.keys(LEVELS);
const CODECS = { avc: 'H.264', hevc: 'HEVC', vp9: 'VP9', vp8: 'VP8', av1: 'AV1', prores: 'ProRes' };

export const QUIET = -23; // LUFS. Finished reels are usually near -14 to -16.
const AIM = -15;
const TOP = 250 / 1920; const BOTTOM = 1 - 340 / 1920; // what Instagram's own buttons and names cover, about
const AD = { top: 0.14, bottom: 0.65, side: 0.06 }; // Meta's advice for ads

export function auditVideo(facts) {
  const { width, height, length, rate, sound, pictures: seen } = facts;
  const findings = [];
  const good = [];
  const say = (id, level, title, why, fix, more = {}) => findings.push({ id, level, title, why, fix, ...more });
  const shape = width / height;
  const tall = shape < 0.6;

  // ---------- length and file ----------
  if (length < 3) say('short', 'stops', 'It is shorter than 3 seconds', `It is ${long(length)} long.`, 'Make it at least 3 seconds. Posting tools refuse shorter reels.');
  else if (length > 180) say('long', 'important', 'It is longer than 3 minutes', `It is ${long(length)} long. Instagram says it does not recommend reels over 3 minutes to new people.`, 'Cut it below 3 minutes, or make two parts, if you want to reach people who do not follow you.', { offer: 'trim' });
  else good.push(`The length, ${long(length)}, can be shown to new people.`);
  if (!['MP4', 'QuickTime File Format', 'QuickTime', 'MOV'].includes(facts.format) || !['avc', 'hevc'].includes(facts.codec)) say('format', 'important', 'The file type may be refused', `This is ${facts.format} with ${CODECS[facts.codec] ?? 'an unknown kind of'} video. Instagram's posting page asks for MP4 or MOV with H.264 or HEVC.`, 'Export it as MP4, H.264.', { offer: 'copy' });
  if (facts.size > 300e6) say('heavy', 'small', 'The file is very large', `It is ${Math.round(facts.size / 1e6)} MB. Tools that post for you stop at 300 MB.`, 'Export at 1080 × 1920. If you upload in the Instagram app itself, use good Wi-Fi.', { offer: 'copy' });

  // ---------- shape and size ----------
  if (shape > 1.05) say('wide', 'important', 'It is wider than it is tall', `It is ${width} × ${height}. On a phone held upright, a reel like this fills only about a third of the screen.`, 'Use 9:16, which is 1080 × 1920. XO can cut the sides off, so check that nothing important is there.', { offer: 'vertical' });
  else if (!tall) say('shape', 'small', 'It does not fill the whole screen', `It is ${width} × ${height}. A reel fills the screen at 9:16.`, 'Use 1080 × 1920.', { offer: 'vertical' });
  else good.push('It has the upright shape of a reel.');
  const narrow = Math.min(width, height);
  if (narrow < 700) say('size', 'important', 'The picture is too small', `It is ${width} × ${height}. Instagram asks for at least 720, so it will look soft. Videos saved from WhatsApp are often this small.`, 'Export again from the original at 1080 × 1920. Making this copy larger does not help.');
  else if (narrow < 1000) say('size', 'small', 'The picture could be sharper', `It is ${width} × ${height}. Reels can be 1080 wide.`, 'Export at 1080 × 1920 if your original is that large.');
  else good.push('It has enough pixels for a phone.');
  if (rate < 22.5) say('rate', 'important', 'Movement will look jerky', `It has only about ${Math.round(rate)} pictures a second.`, 'Film and export at 30. This cannot be repaired afterwards.');
  else if (rate < 28.5) say('rate', 'small', `It has ${Math.round(rate)} pictures a second`, 'Instagram asks for at least 30. Many finished reels use 24 or 25, and they look normal.', 'Choose 30 in your camera and editing app next time.');
  else good.push(`Movement is recorded at ${Math.round(rate)} pictures a second.`);

  // ---------- sound ----------
  const silent = !sound.has || (sound.heard && (sound.lufs === null || sound.lufs < -60));
  if (silent) say('silent', 'maybe', 'There is no sound', sound.has ? 'The file has a sound track, but nothing can be heard in it.' : 'The file has no sound track.', 'Add your voice or music, unless you plan to add a song inside Instagram.', { offer: 'music' });
  else if (sound.heard) {
    const { lufs, quiet } = sound;
    if (lufs < QUIET) {
      const level = lufs < -30 ? 'important' : 'small';
      say('quiet', level, lufs < -30 ? 'It is far too quiet' : 'It is quiet', `The average loudness is ${lufs.toFixed(0)} LUFS. The finished reels XO was tested on were between -14 and -16, so this one will sound weak next to others.`, 'Turn the sound up before you export.', { offer: 'louder' });
    } else if (lufs > -9) say('loud', 'small', 'It is very loud', `The average loudness is ${lufs.toFixed(0)} LUFS. Finished reels are usually near -14 to -16.`, 'Turn it down a little, so it does not feel harsh.', { offer: 'softer' });
    else good.push(`The sound is loud enough, at ${lufs.toFixed(0)} LUFS.`);
    if (sound.clipped > 0.002) say('clipped', 'important', 'The sound is distorted', 'The loud moments hit the limit and are cut flat, which sounds rough.', 'Go back to your editing app, lower the clip or music volume, and export again. Turning this copy down does not repair it.');
    if (sound.oneSided) say('side', 'important', 'Sound comes from one side only', 'With earphones, people hear it in one ear.', 'In your editing app, set the voice clip to mono, or copy the full side to the empty one.');
    else if (sound.mono < -10) say('cancels', 'important', 'The sound nearly disappears on some phones', 'The left and right sides are opposites. On a phone with one speaker they cancel each other out.', 'In your editing app, set the clip to mono using one side only. This usually comes from a microphone setting or a widening effect.');
    const start = quiet.find((q) => q.start < 0.15);
    const end = quiet.find((q) => q.end > length - 0.15 && q !== start);
    const holes = quiet.filter((q) => q !== start && q !== end && q.end - q.start >= 1.5);
    if (start && start.end >= 0.8) say('silentStart', start.end >= 1.5 ? 'important' : 'small', `Nothing is heard for the first ${long(start.end)}`, 'People decide in the first moments whether to stay.', 'Cut the start, or begin the voice or music at once.', { offer: 'start', at: [0], cut: start.end });
    if (holes.length) say('holes', 'maybe', 'The sound stops in the middle', `Silence at ${spans(holes)}.`, 'If it is not a planned pause, cut it or let music run through.', { at: holes.map((q) => q.start) });
    if (end && end.end - end.start >= 2) say('silentEnd', 'small', `The last ${long(end.end - end.start)} are silent`, `The sound ends at ${clock(end.start)}, but the video goes on.`, 'Cut the end, or let the music run to the end.', { offer: 'end', at: [end.start], cut: end.start });
  }

  // ---------- pictures ----------
  let texts = [];
  if (seen) {
    const { looks, stills, bars, wordLooks } = seen;
    const lit = looks.filter((l) => !l.blank);
    if (!lit.length) say('empty', 'stops', 'I see only an empty picture', 'Every moment I looked at is one plain colour.', 'Export the video again.');
    else {
      const [begin, finish] = [lit[0].time, lit.at(-1).time];
      const tail = length - finish;
      if (begin >= 0.5) say('blankStart', 'important', `Empty for the first ${long(begin)}`, 'The video opens on one plain colour, so people see nothing while they decide whether to stay.', 'Cut the start, so that the first picture already shows something.', { offer: 'start', at: [0], cut: begin });
      else if (begin > 0) say('blankStart', 'small', 'The very first picture is empty', 'It lasts less than half a second, but it can end up as the cover.', 'Cut the first moment, or choose a cover yourself when you post.', { offer: 'start', at: [0], cut: begin });
      else good.push('The first picture already shows something.');
      if (tail > 0.75 && looks.at(-1).blank) say('blankEnd', 'small', 'The end is empty', `From about ${clock(finish)} there is one plain colour.`, 'Cut it. Reels start again by themselves, and an empty end makes people leave.', { offer: 'end', at: [finish], cut: looks[looks.findIndex((l) => l.time === finish) + 1].time });
      if (bars) say('bars', 'important', 'Part of the screen is wasted', `The real picture fills only about ${Math.round(bars.used * 100)}% of the ${bars.across ? 'height' : 'width'}. The rest is empty or blurred.`, 'In your editing app, enlarge the clip until it fills 9:16, or film upright. This copy cannot get the missing part back.');
      const whole = stills.some((s) => s.end - s.start > length * 0.9);
      const long4 = stills.filter((s) => s.end - s.start >= 4);
      if (whole) say('still', 'maybe', 'It is one picture that does not move', 'I saw no movement from start to end.', 'A slow zoom, or a second picture, gives people a reason to keep watching.');
      else if (long4.length) say('still', 'maybe', 'The picture stands still for a while', `At ${spans(long4)}.`, 'If the video froze, export it again. If it is a slide, check that people need that long to read it.', { at: long4.map((s) => s.start) });
      const dark = !facts.hdr && middle(lit.map((l) => l.high)) < 85 && middle(lit.map((l) => l.middle)) < 56;
      if (dark) say('dark', 'maybe', 'It is very dark', 'Even the brightest parts are dark, so it is hard to see on a phone outdoors.', 'Make it brighter, unless this is the look you want.', { offer: 'brighter' });
    }

    // ---------- words on the screen ----------
    texts = wordLooks.filter((w) => w.lines.length);
    // A mark counts only when words are seen there at two moments or more.
    const often = (test) => { const hit = wordLooks.filter((w) => w.lines.some(test)); return hit.length >= Math.min(2, wordLooks.length) ? hit : []; };
    if (tall && texts.length) {
      const under = often((l) => l.top + (l.bottom - l.top) / 2 > BOTTOM);
      const above = often((l) => l.top + (l.bottom - l.top) / 2 < TOP * 0.75);
      const edge = often((l) => l.left < 0.015 || l.right > 0.985);
      if (under.length) say('under', 'important', 'Words are low, where Instagram puts its own', `Seen at ${under.slice(0, 3).map((w) => clock(w.time)).join(', ')}. Your name, the caption and the buttons cover about the lowest sixth of the screen.`, 'Move them up, to the middle or just below it.', { at: under.map((w) => w.time) });
      if (above.length) say('above', 'small', 'Words are very close to the top', `Seen at ${above.slice(0, 3).map((w) => clock(w.time)).join(', ')}. The camera, the clock and Instagram's own buttons can cover them.`, 'Move them down, below the top 250 pixels.', { at: above.map((w) => w.time) });
      if (edge.length) say('edge', 'small', 'Words touch the side', `Seen at ${edge.slice(0, 3).map((w) => clock(w.time)).join(', ')}.`, 'Keep about 65 pixels free on each side.', { at: edge.map((w) => w.time) });
      if (!under.length && !above.length) good.push('The words I saw are clear of Instagram\'s buttons.');
      const tiny = wordLooks.filter((w) => w.lines.length && Math.max(...w.lines.map((l) => l.tall)) * height * (1080 / width) < 24);
      if (tiny.length >= 2 && tiny.length > texts.length / 2) say('tiny', 'maybe', 'The words I found are very small', 'They would be hard to read on a phone. I can miss large, decorated words, so look for yourself.', 'Make the words people need at least twice as large, and show fewer at a time.', { at: tiny.map((w) => w.time) });
      const ad = often((l) => l.bottom > AD.bottom || l.top < AD.top || l.left < AD.side || l.right > 1 - AD.side);
      if (ad.length && !under.length && !above.length) say('ad', 'maybe', 'If you use this as an ad, some words sit too low, too high or too near a side', 'For ads, Meta advises keeping words out of the top 14%, the bottom 35% and 6% at each side.', 'For an ordinary reel, leave it. For an ad, move the words towards the middle.', { at: ad.map((w) => w.time) });
    }
    if (lit.length && !silent && texts.length <= wordLooks.length * 0.15) say('words', 'maybe', 'I saw no words on the screen', `I looked at ${wordLooks.length} moments. Many people watch without sound.`, 'If someone speaks, add captions. If there are words already, they may be too small or too pale for me, and then also for some people.', { offer: 'captions' });
    else if (texts.length > wordLooks.length * 0.6) good.push('There are words on the screen for most of the video.');
  }
  findings.sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level));
  return { findings, good, measured: measured(facts, texts), unchecked: unchecked(facts) };
}

function measured(facts, texts) {
  const { sound, pictures: p } = facts;
  return [
    ['Length', long(facts.length)], ['Size', `${facts.width} × ${facts.height}`], ['Pictures a second', String(Math.round(facts.rate * 10) / 10)],
    ['File', `${(facts.size / 1e6).toFixed(1)} MB, ${facts.format === 'MP4' ? 'MP4' : facts.format}, ${CODECS[facts.codec] ?? facts.codec ?? 'unknown'}${facts.hdr ? ', HDR' : ''}`],
    ['Sound', !sound.has ? 'none' : !sound.heard ? 'could not be opened' : sound.lufs === null ? 'silent' : `${sound.lufs.toFixed(1)} LUFS on average`],
    p && ['Big changes of picture', p.gap > 0.6 ? 'not counted, because the video is long' : `at least ${p.changes}`],
    p && ['Words on screen', `seen in ${texts.length} of ${p.wordLooks.length} moments`],
  ].filter(Boolean);
}

function unchecked(facts) {
  const p = facts.pictures;
  return [
    !p && 'The pictures. This device cannot open this kind of video, so I checked only the file and what I could hear.',
    facts.sound.has && !facts.sound.heard && 'The sound. This device cannot open this kind of sound.',
    p && p.gap > 0.6 && `Every moment. In a long video I look about every ${Math.round(p.gap)} seconds, so I can miss something short.`,
    facts.hdr && 'Brightness and colour. This is an HDR video, and this device shows me only a rough version.',
    'Whether the start grabs people, whether the story works, and how many will watch. Nothing here measures that.',
    'What is said or written. I see where words are, but I do not read them, so check spelling and timing yourself.',
    'Blurred or shaky pictures, music rights, and whether the music covers the voice.',
  ].filter(Boolean);
}

export function summaryOf(findings, facts = null) {
  const partly = facts && !facts.pictures ? 'I could not see the pictures on this device, so this is only part of a check. ' : facts?.sound.has && !facts.sound.heard ? 'I could not hear the sound on this device, so this is only part of a check. ' : '';
  return partly + counted(findings);
}

function counted(findings) {
  const n = (level) => findings.filter((f) => f.level === level).length;
  const [must, small, maybe] = [n('stops') + n('important'), n('small'), n('maybe')];
  const maybes = maybe ? ` ${maybe} ${maybe === 1 ? 'thing depends' : 'things depend'} on what you wanted.` : '';
  if (!must && !small) return `I found no faults in what I can measure.${maybes}`;
  if (!must) return `Nothing important is wrong. ${small} small ${small === 1 ? 'thing' : 'things'} could be better.${maybes}`;
  return `${must} ${must === 1 ? 'thing' : 'things'} to fix${small ? `, and ${small} small ${small === 1 ? 'one' : 'ones'}` : ''}.${maybes}`;
}

// What XO's own editor can do about the findings, as settings the person still sees and can change.
export function planFix(findings, facts) {
  const offers = new Set(findings.map((f) => f.offer).filter(Boolean));
  const cuts = (kind) => findings.filter((f) => f.offer === kind).map((f) => f.cut);
  const plan = { start: 0, end: facts.length, words: '' };
  const does = [];
  if (offers.has('start')) { plan.start = Math.min(facts.length / 2, Math.ceil(Math.max(...cuts('start')) * 10) / 10); does.push(`loses the first ${long(plan.start)}`); }
  if (offers.has('end')) { plan.end = Math.max(plan.start + 1, Math.floor(Math.min(...cuts('end')) * 10) / 10); does.push(`ends at ${clock(plan.end)}`); }
  if (offers.has('vertical')) { plan.shape = 'vertical'; does.push('becomes 9:16'); }
  if (offers.has('louder') || offers.has('softer')) {
    // Never past the loudest moment, or it would distort.
    const wish = 10 ** ((AIM - facts.sound.lufs) / 20);
    const volume = Math.round(Math.min(wish, 0.98 / facts.sound.peak, 40) * 100);
    if (volume > 115 || volume < 95) { plan.volume = volume; does.push(volume > 100 ? `${volume < wish * 90 ? 'gets louder, as far as it can without distortion' : 'gets louder'}` : 'gets a little softer'); }
  }
  if (offers.has('brighter')) { plan.words = 'brighter'; does.push('gets brighter'); }
  if (offers.has('captions')) plan.captions = true;
  if (offers.has('copy') && facts.pictures) does.push('is saved again, as MP4 where this device can make one');
  const open = [plan.captions && 'type captions', offers.has('trim') && 'cut it shorter', offers.has('music') && 'add music'].filter(Boolean);
  return (does.length || open.length) && facts.pictures ? { ...plan, does, open } : null;
}

// ---------- understanding the request ----------
const VIDEO = '(?:videos?|reels?|clips?|footage)';
const CHECK = new RegExp(`^(?:(?:hey |ok )?xo[, ]+)?(?:(?:please|can you|could you|will you|i want you to|zara)\\s+)*(?:review|check|audit|analy[sz]e|critique|rate|judge|give (?:me )?feedback (?:on|about)|find (?:the )?(?:problems?|mistakes?|faults?) (?:in|with)|what(?:'s| is) wrong with|how (?:good )?is|is)\\s+(?:out\\s+)?(?:(?:my|this|the|a|an|our)\\s+)*(?:\\w+\\s+)?${VIDEO}\\b(?:\\s+(?:for me|please|now|good|good enough|ok|okay|fine|ready(?: to post)?|before i post(?: it)?|for (?:instagram|reels|mistakes|problems)))*[.?!]*$`, 'iu');
const CHECK_HINDI = new RegExp(`^(?:(?:meri|mera|mere|is|iss|ye|yeh)\\s+)?(?:\\w+\\s+)?${VIDEO}\\s+(?:ko\\s+)?(?:check|audit|review|analy[sz]e)\\s*(?:karo|kar do|kardo|kar|karna|kijiye)?[.?!]*$|(?:मेरी|मेरा|यह|ये|इस)?\\s*(?:वीडियो|रील)\\s+(?:को\\s+)?(?:चेक|जाँच|जांच)\\s*(?:करो|कर दो|करें)?[.?!।]*$`, 'iu');
export const readVideoCheck = (input) => { const text = String(input).trim(); return text.length < 160 && (CHECK.test(text) || CHECK_HINDI.test(text)); };
