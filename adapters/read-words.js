// Reads the words in a picture, on this device. Nothing is sent anywhere.
// Tesseract (Apache licence) and its English data come with XO, about 7 MB, and are loaded only when needed.
// The data is packed, but its name does not say so, because Android's tools unpack and rename files that end in .gz.

const at = (file) => new URL(`../vendor/${file}`, import.meta.url).href;
const WIDTH = 1300; // enough for small grey letters on a phone's screenshot
let ready = null;

async function start(mode = '11') {
  const { default: tesseract } = await import('../vendor/tesseract.js');
  const worker = await tesseract.createWorker('eng', 1, { langPath: at(''), gzip: false, workerPath: at('tesseract-worker.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), workerBlobURL: false, cacheMethod: 'none', errorHandler: () => {} });
  await worker.setParameters({ tessedit_pageseg_mode: mode, user_defined_dpi: '200' }); // 11: find words anywhere, as an app screen is not a page of text
  return worker;
}

// Grey, at a steady size, with dark letters on light, whichever theme the phone uses.
async function prepare(file) {
  let picture;
  try { picture = await createImageBitmap(file); } catch { throw new Error('XO could not open that picture. Take a normal screenshot and choose it again.'); }
  const scale = Math.min(3, Math.max(WIDTH / picture.width, picture.width > 2200 ? 2000 / picture.width : 0));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  // On a phone the words are in the upper part. Below them is the grid of posts, which only slows this down.
  const part = picture.height > picture.width * 1.5 ? 0.65 : 1;
  canvas.height = Math.round(picture.height * scale * part);
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, 0, 0, canvas.width, picture.height * scale);
  picture.close();
  const image = pen.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  const shades = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) { const g = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114); data[i] = g; shades[g] += 1; }
  const dark = shades.indexOf(Math.max(...shades)) < 110;
  for (let i = 0; i < data.length; i += 4) { const g = dark ? 255 - data[i] : data[i]; data[i] = g; data[i + 1] = g; data[i + 2] = g; }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// Returns lines of words with their places, from top to bottom.
export async function readWords(file) {
  const canvas = await prepare(file);
  ready ??= start().catch((error) => { ready = null; throw error; });
  let worker;
  try { worker = await ready; } catch { throw new Error('XO could not load its reader. Connect to the internet once and try again, or type the details below.'); }
  const { data } = await worker.recognize(canvas, {}, { blocks: true, text: false });
  canvas.width = 1;
  return (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).map((l) => ({ words: l.words.map((w) => ({ text: w.text, sure: w.confidence, ...w.bbox })) }));
}

// Frees about 100 MB once the report is there.
export async function stopReading() {
  const old = ready;
  ready = null;
  await (await old?.catch(() => null))?.terminate();
}

// Reads whole pages of scanned books. More than one at a time where the device has the room for it.
export async function createPageReader() {
  const many = (navigator.hardwareConcurrency ?? 4) >= 6 && (navigator.deviceMemory ?? 4) >= 4 ? 2 : 1;
  const workers = await Promise.all(Array.from({ length: many }, () => start('3'))).catch(() => { throw new Error('XO could not load its reader for scanned pages. Connect to the internet once and try again.'); });
  return {
    many,
    // Lines as in core/book-text.js: words, letter size, and whether a new block starts.
    async read(picture, i) {
      const { data } = await workers[i % many].recognize(picture, {}, { blocks: true, text: false });
      return (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines.map((l, n) => [l.words.filter((w) => w.confidence > 25).map((w) => w.text).join(' ').trim(), Math.round((l.bbox.y1 - l.bbox.y0) / 4), n ? 0 : 1])).filter(([t]) => t);
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}
