// Edits a video file on this device: trim, make vertical, add a caption.
// The file is never uploaded. The original is never changed.

let libraryLoading = null;
const library = () => (libraryLoading ??= import('../vendor/mediabunny.js'));

const even = (n) => Math.max(2, Math.round(n / 2) * 2);

function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

function drawCaption(ctx, text, width, height) {
  const size = Math.round(Math.min(width, height) * 0.075);
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const lines = wrap(ctx, text, width * 0.84);
  // Sits above the bottom area that Reels covers with its own buttons.
  let y = height * 0.76 - ((lines.length - 1) * size * 1.2) / 2;
  for (const line of lines) {
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = 'rgba(0,0,0,.8)';
    ctx.strokeText(line, width / 2, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(line, width / 2, y);
    y += size * 1.2;
  }
}

export async function editVideo(file, { start = 0, end, vertical = false, caption = '' }, { onProgress, onStart } = {}) {
  const lib = await library();
  const input = new lib.Input({ source: new lib.BlobSource(file), formats: lib.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('XO could not find a video in that file.');
  const length = await input.computeDuration();
  const from = Math.max(0, start);
  const to = Math.min(length, end || length);
  if (!(to > from)) throw new Error('The end must be after the start, and inside the video.');

  const sourceWidth = await track.getDisplayWidth();
  const sourceHeight = await track.getDisplayHeight();
  let width;
  let height;
  if (vertical) {
    height = even(Math.min(1920, Math.max(sourceHeight, 1280)));
    width = even((height * 9) / 16);
  } else {
    const scale = Math.min(1, 1920 / Math.max(sourceWidth, sourceHeight));
    width = even(sourceWidth * scale);
    height = even(sourceHeight * scale);
  }

  const mp4 = await lib.canEncodeVideo('avc', { width, height });
  const format = mp4 ? new lib.Mp4OutputFormat() : new lib.WebMOutputFormat();
  // Phones and Edits expect AAC sound in an MP4, so use it wherever the device can make it.
  const aac = mp4 && await lib.canEncodeAudio('aac');
  const output = new lib.Output({ format, target: new lib.BufferTarget() });

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { alpha: false });
  const words = caption.trim();
  const conversion = await lib.Conversion.init({
    input, output, tracks: 'primary',
    trim: { start: from, end: to },
    ...(aac && { audio: { codec: 'aac' } }),
    video: {
      width, height, fit: 'cover', codec: mp4 ? 'avc' : 'vp9', quality: lib.QUALITY_HIGH, allowTransformationMetadata: false,
      ...(words && {
        processedWidth: width, processedHeight: height,
        process: (sample) => { sample.draw(ctx, 0, 0, width, height); drawCaption(ctx, words, width, height); return canvas; },
      }),
    },
  });
  if (!conversion.isValid || !conversion.utilizedTracks.some((t) => t.type === 'video')) throw new Error('This device cannot edit that kind of video.');
  const lostSound = conversion.discardedTracks.some((d) => d.track.type === 'audio');
  conversion.onProgress = (p) => onProgress?.(p);
  onStart?.(() => conversion.cancel());
  await conversion.execute();

  const type = mp4 ? 'mp4' : 'webm';
  const name = `${file.name.replace(/\.[^.]+$/, '') || 'video'}-xo.${type}`;
  return { file: new File([output.target.buffer], name, { type: `video/${type}` }), seconds: to - from, width, height, lostSound };
}
