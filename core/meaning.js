// Which words mean nearly the same, so that "which part of the cell makes energy" finds the page about mitochondria.
// A table gives each word a short list of numbers; words used in the same way have numbers that are close. A sentence
// is the sum of its words. The table is made by tools/make-meaning.py from an open model (MIT licence). No brain, no internet.

const WIDE = 3; // sentences that are looked at together
const DIGITS = /^\p{N}/u;

// The file: how long the words are, numbers per word, the words, what to multiply by, the numbers.
export function unpackMeaning(buffer) {
  const [size, dim] = new Uint32Array(buffer, 0, 2);
  const words = new TextDecoder().decode(new Uint8Array(buffer, 8, size)).trimEnd().split('\n');
  return { words, dim, scale: new Float32Array(buffer, 8 + size, words.length), data: new Int8Array(buffer, 8 + size + words.length * 4, words.length * dim) };
}

// `data` is Int8Array of words.length * dim, `scale` what each word's numbers are multiplied by.
export function createMeaning({ words, scale, data, dim }) {
  const at = new Map(words.map((w, i) => [w, i]));
  const kept = new Map(); // word to its pieces
  const pieces = (word) => {
    let out = kept.get(word);
    if (out) return out;
    out = [];
    for (let from = 0; from < word.length;) {
      let to = word.length; let id;
      for (; to > from; to -= 1) { id = at.get((from ? '##' : '') + word.slice(from, to)); if (id !== undefined) break; }
      if (id === undefined) { out = []; break; }
      out.push(id); from = to;
    }
    if (kept.size < 60000) kept.set(word, out);
    return out;
  };
  const split = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

  function add(text, out) {
    out.fill(0);
    for (const w of split(text)) {
      if (DIGITS.test(w) && w.length < 3) continue;
      for (const id of pieces(w)) { const s = scale[id]; const o = id * dim; for (let d = 0; d < dim; d += 1) out[d] += s * data[o + d]; }
    }
    return out;
  }
  function vector(text) {
    const out = add(text, new Float32Array(dim));
    let size = 0; for (let d = 0; d < dim; d += 1) size += out[d] * out[d];
    size = Math.sqrt(size) || 1; for (let d = 0; d < dim; d += 1) out[d] /= size;
    return out;
  }

  return {
    dim,
    // One row of small numbers for each sentence together with the two after it: 128 bytes each.
    // `rest` is awaited now and then, so that the screen stays alive while a big book is prepared.
    async table(texts, page, rest = null) {
      const rows = new Int8Array(texts.length * dim);
      const own = Array.from({ length: WIDE }, () => new Float32Array(dim)); // the last three, unscaled
      const sum = new Float32Array(dim);
      for (let i = texts.length - 1; i >= 0; i -= 1) {
        if (rest && i % 1500 === 0) await rest();
        const v = own.pop(); own.unshift(v); add(texts[i], v);
        let size = 0;
        sum.fill(0);
        for (let k = 0; k < WIDE && page[i + k] === page[i]; k += 1) for (let d = 0; d < dim; d += 1) sum[d] += own[k][d] * (1 - k * 0.15);
        for (let d = 0; d < dim; d += 1) size += sum[d] * sum[d];
        size = 254 / (Math.sqrt(size) || 1);
        for (let d = 0; d < dim; d += 1) rows[i * dim + d] = Math.max(-127, Math.min(127, Math.round(sum[d] * size)));
      }
      return rows;
    },
    // How close each row is to the question, about 0 to 1.
    near(rows, question) {
      const q = vector(question); const out = new Float32Array(rows.length / dim);
      for (let i = 0, o = 0; i < out.length; i += 1) { let sum = 0; for (let d = 0; d < dim; d += 1, o += 1) sum += q[d] * rows[o]; out[i] = sum / 254; }
      return out;
    },
  };
}
