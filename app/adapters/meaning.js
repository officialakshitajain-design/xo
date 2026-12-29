// Loads the table of word meanings that comes with XO, about 9 MB, the first time a book is asked something.
import { createMeaning, unpackMeaning } from '../core/meaning.js';

let ready = null;
// Null when it cannot be loaded, such as the first time with no internet. Books then work with the words alone.
export function wordMeaning() {
  ready ??= fetch(new URL('../vendor/meaning.bin', import.meta.url)).then(async (r) => { if (!r.ok) throw new Error('missing'); return createMeaning(unpackMeaning(await r.arrayBuffer())); }).catch(() => { ready = null; return null; });
  return ready;
}
