// Opens a photo on this device, shows it small for editing, and saves a full-size copy.
// The photo is never uploaded, and the original file is never changed.
import { applyTable } from '../core/look.js';

// Safari on iPad has refused larger drawings. 16.7 million pixels is more than the iPad's own 12-megapixel photos.
export const MOST_PIXELS = 4096 * 4096;
const PREVIEW = 1200;
const STRIP = 256;

export async function openPhoto(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    const apple = /\.(heic|heif)$/i.test(file.name) || /hei[cf]/.test(file.type);
    throw new Error(apple ? 'This browser cannot open HEIC photos. Use XO on your iPad for this one, or save it as a JPEG first.' : 'XO could not open that as a photo.');
  }
  return { image, close: () => { image.src = ''; URL.revokeObjectURL(url); } };
}

function draw(image, scale) {
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(image.naturalWidth * scale)), Math.max(1, Math.round(image.naturalHeight * scale)));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This device does not have enough free memory for that photo. Close other apps and try again.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return ctx;
}

export async function previewPhoto(file) {
  const { image, close } = await openPhoto(file);
  try {
    const { naturalWidth: width, naturalHeight: height } = image;
    const ctx = draw(image, Math.min(1, PREVIEW / Math.max(width, height)));
    return { pixels: ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height), width, height };
  } finally { close(); }
}

export async function savePhoto(file, table) {
  const { image, close } = await openPhoto(file);
  let ctx;
  let made;
  try {
    const scale = Math.min(1, Math.sqrt(MOST_PIXELS / (image.naturalWidth * image.naturalHeight)));
    ctx = draw(image, scale === 1 ? 1 : scale * 0.9999); // rounding must not go back over the limit
    made = { width: ctx.canvas.width, height: ctx.canvas.height, smaller: scale < 1 };
  } finally { close(); }
  // In strips, so the pixels are never in memory twice.
  for (let y = 0; y < made.height; y += STRIP) {
    const part = ctx.getImageData(0, y, made.width, Math.min(STRIP, made.height - y));
    applyTable(part.data, table);
    ctx.putImageData(part, 0, y);
  }
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await ctx.canvas.convertToBlob({ type, quality: 0.95 });
  ctx.canvas.width = 1; // gives the memory back at once
  const name = `${file.name.replace(/\.[^.]+$/, '') || 'photo'}-xo.${type === 'image/png' ? 'png' : 'jpg'}`;
  return { ...made, file: new File([blob], name, { type }) };
}
