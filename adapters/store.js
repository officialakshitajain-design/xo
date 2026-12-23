// Storage on this device only (IndexedDB). Nothing here talks to the internet.

const TABLES = ['messages', 'tasks', 'log', 'memory', 'settings'];
const SAVED = ['messages', 'tasks', 'log', 'memory'];

const done = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function openStore(name = 'xo') {
  const opening = indexedDB.open(name, 1);
  opening.onupgradeneeded = () => {
    for (const t of TABLES) opening.result.createObjectStore(t, { keyPath: 'id' });
  };
  const db = await done(opening);
  const table = (t, mode) => db.transaction(t, mode).objectStore(t);

  const store = {
    all: async (t) => (await done(table(t, 'readonly').getAll())).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)),
    put: (t, row) => done(table(t, 'readwrite').put(row)),
    remove: (t, id) => done(table(t, 'readwrite').delete(id)),
    clear: (t) => done(table(t, 'readwrite').clear()),
    get: async (key, fallback) => (await done(table('settings', 'readonly').get(key)))?.value ?? fallback,
    set: (key, value) => done(table('settings', 'readwrite').put({ id: key, value })),

    // Settings hold the Gemini key, so they are never part of a backup.
    async backup() {
      const saved = {};
      for (const t of SAVED) saved[t] = await store.all(t);
      return JSON.stringify({ xo: 1, savedAt: new Date().toISOString(), ...saved });
    },
    async restore(text) {
      let data;
      try { data = JSON.parse(text); } catch { throw new Error('That is not a XO backup file.'); }
      if (data?.xo !== 1) throw new Error('That is not a XO backup file.');
      let added = 0;
      for (const t of SAVED) {
        const existing = new Map((await store.all(t)).map((r) => [r.id, r]));
        for (const row of Array.isArray(data[t]) ? data[t] : []) {
          if (typeof row?.id !== 'string' || typeof row.at !== 'string') continue;
          const mine = existing.get(row.id);
          if (mine && !((row.changed || row.at) > (mine.changed || mine.at))) continue;
          await store.put(t, row);
          added += 1;
        }
      }
      return added;
    },
  };
  return store;
}
