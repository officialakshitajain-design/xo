// Where books are kept: a database of their own on this device, so that a big book never slows down the rest of XO.
// Only the words are kept, packed small, in parts of 50 pages. The file itself is not copied.

const NAME = 'xo-books';
export const PART = 50;

const done = (request) => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
const through = async (data, stream) => new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer();
const pack = async (value) => through(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip'));
const unpack = async (data) => JSON.parse(new TextDecoder().decode(await through(data, new DecompressionStream('gzip'))));

export function createBookStore(name = NAME) {
  let opening = null;
  const open = () => {
    opening ??= (async () => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => { request.result.createObjectStore('books', { keyPath: 'id' }); request.result.createObjectStore('parts'); };
      return done(request);
    })().catch((error) => { opening = null; throw error; });
    return opening;
  };
  const table = async (t, mode = 'readonly') => (await open()).transaction(t, mode).objectStore(t);

  return {
    all: async () => (await done((await table('books')).getAll())).sort((a, b) => (a.at < b.at ? -1 : 1)),
    get: async (id) => done((await table('books')).get(id)),
    put: async (meta) => done((await table('books', 'readwrite')).put(meta)),
    // Lines of pages from `first`, at most one part. Returns how many bytes it took.
    async savePart(id, first, pages) {
      const data = await pack(pages);
      await done((await table('parts', 'readwrite')).put(data, [id, first / PART]));
      return data.byteLength;
    },
    async pages(id) {
      const parts = await done((await table('parts')).getAll(IDBKeyRange.bound([id, 0], [id, Infinity])));
      const out = [];
      for (const part of parts) out.push(...await unpack(part)); // one after another, so memory stays low
      return out;
    },
    async remove(id) {
      await done((await table('parts', 'readwrite')).delete(IDBKeyRange.bound([id, 0], [id, Infinity])));
      await done((await table('books', 'readwrite')).delete(id));
    },
  };
}
