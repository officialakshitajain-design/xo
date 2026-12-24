// Short lessons for editing apps, in XO's own words. Each says where the steps come from and when they were read.
// Menus change, so every lesson links to its source. A lesson is added only after reading its source.

export const CHECKED = 'December 2026';
export const EDITORS = {
  edits: { name: 'Edits', words: /\b(?:instagram )?edits(?: app)?\b/i, home: 'https://help.instagram.com/583491847610362' },
  capcut: { name: 'CapCut', words: /\bcap ?cut\b/i, home: 'https://www.capcut.com/resource/how-to-edit-a-video-on-your-phone' },
  imovie: { name: 'iMovie on iPad', words: /\bi ?movie\b/i, home: 'https://support.apple.com/guide/imovie-ipad/welcome/ipados' },
  resolve: { name: 'DaVinci Resolve', words: /\b(?:da ?vinci(?: resolve)?|resolve)\b/i, home: 'https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-17-Beginners-Guide.pdf' },
  premiere: { name: 'Premiere', words: /\b(?:adobe )?premiere?(?: pro)?\b/i, home: 'https://helpx.adobe.com/premiere/desktop/edit-projects/trim-clips/cut-clips.html' },
};

// Checked in this order, so "slow motion" is speed and "voice over music" is voice.
export const TOPICS = {
  captions: { name: 'Captions', words: /\b(?:captions?|subtitles?|cc)\b/i },
  speed: { name: 'Speed and slow motion', words: /\b(?:speed\w*|slow[- ]?mo\w*|fast(?:er)?|ramp\w*|velocity|time ?remap\w*|freeze)\b/i },
  voice: { name: 'Voiceover', words: /\bvoice ?-?overs?\b|\brecord (?:my )?voice\b/i },
  music: { name: 'Music and sound', words: /\b(?:music|songs?|audio|sound|gaana|duck\w*)\b/i },
  transition: { name: 'Transitions', words: /\b(?:transitions?|dissolves?|fades?)\b/i },
  colour: { name: 'Colour', words: /\b(?:colou?rs?|grad(?:e|ing)|filters?|luts?|brightness|exposure|adjust)\b/i },
  overlay: { name: 'Overlay', words: /\b(?:overlays?|picture in picture|pip|b-?roll)\b/i },
  cutout: { name: 'Cutout', words: /\b(?:cut ?outs?|remove (?:the )?background)\b/i },
  shape: { name: 'Video shape', words: /\b(?:ratio|vertical|9:16|format|resize)\b/i },
  text: { name: 'Text and titles', words: /\b(?:text|titles?|words)\b/i },
  match: { name: 'Match two shots', words: /\bmatch\w*\b/i },
  split: { name: 'Cut and trim', words: /\b(?:split\w*|cut\w*|trim\w*|razor|delete|remove)\b/i },
  export: { name: 'Save or export', words: /\b(?:export\w*|save|download|render)\b/i },
};

const guide = (page) => `https://support.apple.com/guide/imovie-ipad/${page}/ipados`;
const PRIMAL = 'https://primalvideo.com/video-creation/editing/how-to-use-the-new-instagram-edits-app-step-by-step/';
const NAPOLEON = 'https://napoleoncat.com/blog/instagram-edits/';
const CC_PHONE = 'https://www.capcut.com/resource/how-to-edit-a-video-on-your-phone';
const CC_IPHONE = 'https://www.capcut.com/resource/how-to-edit-videos-on-iphone';
const RESOLVE_START = 'https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-17-Beginners-Guide.pdf';
const RESOLVE_COLOUR = 'https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-18-Colorist-Guide.pdf';

// Instagram's own help page could not be read by XO's makers, so the Edits lessons say they come from other guides.
export const LESSONS = {
  edits: {
    split: { from: PRIMAL, steps: ['Tap your clip on the timeline.', 'Move to the point where you want the cut and tap Split.', 'Tap the part you do not need and delete it.', 'To trim instead, tap the clip and drag its yellow handles.'] },
    captions: { from: PRIMAL, steps: ['Make sure no clip is selected.', 'Tap CC Captions, then Add captions.', 'Fix any words it heard wrong, and change the style or position.', 'To leave a clip out, set its Volume to zero before you start.'] },
    music: { from: PRIMAL, steps: ['Tap Audio and choose music or a sound effect.', 'Trim it and move it into place.', 'Turn on Volume Ducking so the music gets quieter when someone speaks.'] },
    voice: { from: PRIMAL, steps: ['Tap Voiceover.', 'Press record and speak. The recording lands on the timeline.'] },
    text: { from: PRIMAL, steps: ['Tap Text and type your title.', 'Drag it into place, and resize or turn it.', 'Use the tabs at the top for font, colour and animation.'] },
    colour: { from: PRIMAL, steps: ['Select a clip and tap Adjust.', 'Change exposure, contrast and saturation.', 'Tap Apply to all to use it on every clip, or save it as a preset.'] },
    overlay: { from: PRIMAL, steps: ['Tap Overlay and choose a clip from your gallery.', 'Pinch to resize or turn it.', 'Drag its yellow handles to trim it, or press and hold to move it.'] },
    cutout: { from: NAPOLEON, steps: ['Select the clip or picture.', 'Tap Cutout.', 'Adjust the edges and save.'] },
    export: { from: NAPOLEON, steps: ['Tap Export at the top right.', 'Choose Save to device or Open in Instagram.'] },
  },
  capcut: {
    split: { from: CC_PHONE, steps: ['Tap the clip on the timeline.', 'Move to the start of the part you want to remove and tap Split.', 'Move to its end and tap Split again.', 'Tap the middle piece and tap Delete.', 'To trim, drag the left or right edge of the clip.'] },
    captions: { from: CC_IPHONE, steps: ['Tap Captions, then Auto captions.', 'Choose the language you speak and tap Generate.', 'Read them through and fix mistakes.', 'If CapCut asks you to pay, use Text, then Add text instead.'] },
    speed: { from: 'https://www.capcut.com/resource/how-to-do-velocity-on-capcut', steps: ['Tap the clip, then Speed, then Curve.', 'Choose Custom.', 'Drag the points up to go faster and down to go slower.', 'Turn on smooth slow-mo if slow parts look jumpy.'] },
    music: { from: CC_IPHONE, steps: ['Tap Audio, then Sounds, and add a track.', 'Tap the track and lower its Volume under speech.'] },
    text: { from: CC_PHONE, steps: ['Tap Text, then Add text, and type.', 'Drag the ends of the text strip to set when it shows.'] },
    transition: { from: 'https://www.capcut.com/resource/how-to-use-capcut', note: 'These steps are for CapCut on a computer.', steps: ['Click Transitions in the left panel.', 'Choose a style and put it between two clips.'] },
    colour: { from: 'https://www.capcut.com/resource/how-to-use-capcut', note: 'These steps are for CapCut on a computer.', steps: ['Click the clip, then Adjustment in the right panel.', 'Basic holds the main colour settings, HSL changes one colour at a time, and Curves gives finer control.', 'For a ready look, click Filters in the left panel.'] },
    shape: { from: CC_PHONE, steps: ['Tap an empty area so no clip is selected.', 'Tap Ratio (some versions say Format).', 'Choose 9:16 for Reels.'] },
    export: { from: CC_IPHONE, steps: ['Tap the quality setting beside Export and check the resolution and frame rate.', 'Tap Export and wait for it to finish.'] },
  },
  imovie: {
    split: { from: guide('arrange-video-clips-and-photos-knac788312'), steps: ['Move the timeline so the line is where you want the cut.', 'Tap the clip, tap Actions, then Split.', 'To remove a piece, tap it and tap Delete.', 'To trim, tap the clip and drag a yellow handle.'] },
    speed: { from: guide('adjust-video-speed-kna47ca84b07'), steps: ['Tap the clip, then the Speed button.', 'To change only a part, drag the yellow handles.', 'Drag the slider right for faster or left for slower.', 'For a frozen picture, move to it, tap the clip, tap Speed, then Freeze.'] },
    music: { from: guide('add-music-and-soundtracks-kna257fc2a9'), steps: ['Tap Add Media at the top right, then Audio.', 'Choose Soundtracks for free built-in music, or My Music for your own.', 'Tap a track to hear it, then tap Add Audio.'] },
    text: { from: guide('add-titles-kna14aaa4db'), steps: ['Tap a clip, then the Titles button.', 'Choose a style.', 'Tap the sample title, tap Edit, and type your words.', 'Drag the title to move it.'] },
    colour: { from: guide('add-video-filters-knadd2f16ea7'), steps: ['Tap a clip, then the Filter button.', 'Tap a filter to see it.', 'Drag the slider to make it weaker or stronger.', 'To use one filter everywhere, tap Project Settings and choose it there.'] },
    transition: { from: guide('adjust-transitions-kna737b471f'), steps: ['Tap the transition icon between two clips.', 'Choose a style, such as Cross-dissolve or Fade.', 'Tap the time shown to change how long it lasts, up to 2 seconds.'] },
  },
  resolve: {
    split: { from: RESOLVE_START, steps: ['Open the cut page.', 'Move the playhead to where you want the cut.', 'Click Split Clips at the top left of the timeline.'] },
    transition: { from: RESOLVE_START, steps: ['On the cut page, move the playhead near the join.', 'Click Dissolve. It adds a one-second dissolve.'] },
    music: { from: RESOLVE_START, steps: ['On the edit page, double-click the music to open it in the source viewer.', 'Drag it from the viewer to the timeline, below your other sound.', 'Select it, open the Inspector and lower the Volume slider.'] },
    text: { from: RESOLVE_START, steps: ['On the edit page, click Effects Library, then Titles.', 'Drag a title to the timeline, above the video.', 'Open the Inspector and type in the Text field.'] },
    colour: { from: RESOLVE_COLOUR, steps: ['Open the color page, select a clip and set the Primaries palette to Color Wheels.', 'Open the Scopes and choose Waveform, so you can see how bright the picture is.', 'Drag the Lift wheel for shadows, Gamma for the middle and Gain for highlights.', 'Use Temp and Tint to fix the colour.', 'Press Ctrl+D on Windows to compare before and after.'] },
    match: { from: RESOLVE_COLOUR, steps: ['On the color page, select the clip you want to change.', 'Press Alt+S on Windows to add a node.', 'Right-click the clip you want to copy and choose Shot Match to This Clip.', 'Then fine-tune it with the wheels.'] },
    export: { from: RESOLVE_START, steps: ['On the cut page, click Quick Export at the top right.', 'Choose H.264.', 'Click Export, choose a place and click Save.'] },
  },
  premiere: {
    split: { from: 'https://helpx.adobe.com/hk_en/premiere-pro/using/split-or-cut-clips.html', steps: ['Choose the Razor tool in the toolbar.', 'Click the clip where you want the cut.', 'To cut only the picture or only the sound, hold Alt on Windows while you click.'] },
    captions: { from: 'https://helpx.adobe.com/lu_en/premiere-pro/using/working-with-captions.html', steps: ['Open the Captions and Graphics workspace.', 'In the Text panel, create a transcript and correct it.', 'Click Create captions to put them on the timeline.', 'Select a caption to change its font, position and colours.'] },
  },
};

const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
const HOW = /\b(?:how|teach|learn|lesson|steps?|explain|show me|guide|kaise|sikha\w*|where (?:is|do))\b/i;
const ELSEWHERE = /\b(?:youtube|google|search|remind|whatsapp|yaad)\b/i;

export const lessonText = (editor, topic) => {
  const lesson = LESSONS[editor][topic];
  return [`${TOPICS[topic].name} in ${EDITORS[editor].name}:`, ...lesson.steps.map((s, i) => `${i + 1}. ${s}`), ...(lesson.note ? [lesson.note] : []), `I read these steps in ${CHECKED}. Buttons can move when the app updates.`].join('\n');
};

// Answers "how do I add captions in CapCut". Null means this is not a question for a lesson.
export function findLesson(text) {
  if (ELSEWHERE.test(text)) return null;
  const editor = Object.keys(EDITORS).find((id) => EDITORS[id].words.test(text));
  if (!editor || !HOW.test(text)) return null;
  // "edits" is also an ordinary word, so it needs a capital letter or "in/on edits".
  if (editor === 'edits' && !/\bEdits\b|\b(?:in|on|instagram) edits\b|\bedits app\b/.test(text)) return null;
  // "Premier" alone could be anything, such as the Premier League.
  if (editor === 'premiere' && !/premiere|premier pro/i.test(text)) return null;
  const rest = text.replace(EDITORS[editor].words, ' ');
  const topic = Object.keys(TOPICS).find((id) => TOPICS[id].words.test(rest));
  if (topic && LESSONS[editor][topic]) return { known: true, text: lessonText(editor, topic), link: LESSONS[editor][topic].from };
  const have = list(Object.keys(LESSONS[editor]).map((id) => TOPICS[id].name.toLowerCase()));
  return { known: false, text: `I don't have checked steps for that in ${EDITORS[editor].name} yet. I can teach you ${have}.`, link: EDITORS[editor].home };
}
