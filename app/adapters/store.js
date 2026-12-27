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

  // Every table is also kept in memory. Browsers let a page open an app only in the same moment as
  // the person's tap, and waiting for the disk loses that moment. Another open XO tells this one to read again.
  const kept = new Map();
  const load = (t) => {
    if (!kept.has(t)) kept.set(t, done(table(t, 'readonly').getAll()).then((rows) => new Map(rows.map((r) => [r.id, r])), (error) => { kept.delete(t); throw error; }));
    return kept.get(t);
  };
  const others = new BroadcastChannel(`${name}-store`);
  others.onmessage = ({ data }) => kept.delete(data);
  const change = async (t, write, keep) => {
    await done(write(table(t, 'readwrite')));
    keep(await load(t));
    others.postMessage(t);
  };
  const copy = (v) => (v && typeof v === 'object' ? structuredClone(v) : v);

  const store = {
    all: async (t) => [...(await load(t)).values()].map(copy).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)),
    put: (t, row) => { const mine = copy(row); return change(t, (s) => s.put(mine), (rows) => rows.set(mine.id, mine)); },
    remove: (t, id) => change(t, (s) => s.delete(id), (rows) => rows.delete(id)),
    clear: (t) => change(t, (s) => s.clear(), (rows) => rows.clear()),
    get: async (key, fallback) => copy((await load('settings')).get(key)?.value) ?? fallback,
    set: (key, value) => store.put('settings', { id: key, value }),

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
  await Promise.all(TABLES.map(load));
  return store;
}
