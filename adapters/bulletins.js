// Fetches news, official warnings and earthquakes. All free, with no key.
// Nothing about the person is sent. Only a news topic they asked for goes out.

const MIRROR = 'https://india-disaster-alerts-api.vercel.app/v1/alerts/active?limit=500';
const QUAKES = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
const TOO_OLD = 30 * 60000;

const cut = (text, most) => { const s = String(text ?? '').replace(/\s+/g, ' ').trim(); return s.length <= most ? s : `${s.slice(0, most).replace(/\s+\S*$/, '')}…`; };
const webLink = (link) => { try { const u = new URL(link); return ['https:', 'http:'].includes(u.protocol) ? u.href : undefined; } catch { return undefined; } };
// Wikipedia sends small pieces of HTML. Only the words are kept.
const words = (html) => new DOMParser().parseFromString(String(html ?? ''), 'text/html').body.textContent;

export function createBulletins({ fetch = (...a) => globalThis.fetch(...a), now = () => Date.now(), readHtml = words } = {}) {
  async function get(address, { signal, wait = 20000, as = 'json' } = {}) {
    const stop = new AbortController();
    const end = () => stop.abort();
    signal?.addEventListener('abort', end);
    const timer = setTimeout(end, wait);
    try {
      const response = await fetch(address, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      if (!response.ok) throw new Error(`answered ${response.status}`);
      return await response[as]();
    } catch (error) {
      if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', end);
    }
  }

  // GDELT allows one request every 5 seconds, so an answer is kept for 10 minutes.
  const kept = new Map();
  async function indian(topic, signal) {
    const saved = kept.get(topic);
    if (saved && now() - saved.at < 10 * 60000) return saved.items;
    const clean = topic.replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();
    const query = clean ? `${clean.includes(' ') ? `"${clean}"` : clean} sourcelang:english` : 'india sourcecountry:india sourcelang:english';
    const data = await get(`https://api.gdeltproject.org/api/v2/doc/doc?${new URLSearchParams({ query, mode: 'artlist', format: 'json', maxrecords: 40, timespan: clean ? '3d' : '1d', sort: 'hybridrel' })}`, { signal, wait: 30000 });
    const seen = new Set();
    const items = [];
    for (const a of data.articles ?? []) {
      const title = cut(String(a.title ?? '').replace(/\s+([,.:;?!%])/g, '$1'), 180);
      const same = title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 50);
      if (!title || seen.has(same)) continue;
      seen.add(same);
      const at = Date.parse(String(a.seendate).replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z'));
      items.push({ title, link: webLink(a.url), from: `${cut(a.domain, 60)} through GDELT`, at: Number.isFinite(at) ? at : null });
      if (items.length === 8) break;
    }
    kept.set(topic, { at: now(), items });
    return items;
  }

  const wiki = (kind, signal) => {
    const day = new Date(now()).toISOString().slice(0, 10).split('-'); // Wikipedia's days are in UTC
    return get(`https://en.wikipedia.org/api/rest_v1/feed/${kind === 'featured' ? `featured/${day.join('/')}` : `onthisday/selected/${day[1]}/${day[2]}`}`, { signal });
  };
  const page = (p) => webLink(p?.content_urls?.desktop?.page);

  async function world(signal) {
    const data = await wiki('featured', signal);
    const news = (data.news ?? []).slice(0, 5).map((n) => ({ title: cut(readHtml(n.story), 260), link: page(n.links?.[0]), from: 'Wikipedia, in the news' }));
    const read = (data.mostread?.articles ?? []).filter((a) => !/^(?:Main_Page|Special:|Wikipedia:)/.test(a.title ?? '')).slice(0, 5)
      .map((a) => ({ title: cut(a.titles?.normalized ?? a.title, 120), text: cut(a.description, 140), link: page(a), from: 'Trending: most read on Wikipedia yesterday' }));
    return [...news, ...read].filter((n) => n.title);
  }

  return {
    async news(topic, signal) {
      const sources = [['GDELT', indian(topic, signal)], ...(topic ? [] : [['Wikipedia', world(signal)]])];
      const done = await Promise.allSettled(sources.map(([, work]) => work));
      if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      return { items: done.flatMap((d) => d.value ?? []), missed: sources.filter((_, i) => done[i].status === 'rejected').map(([name]) => name) };
    },

    async today(signal) {
      const data = await wiki('today', signal);
      return (data.selected ?? []).slice(0, 8).map((e) => ({ title: `${Number(e.year)}`, text: cut(e.text, 300), link: page(e.pages?.[0]), meta: 'Wikipedia' }));
    },

    // Answers { ok: false, why } instead of throwing, so nobody can forget the "I don't know" case.
    async warnings(signal) {
      try {
        const data = await get(MIRROR, { signal });
        const at = Date.parse(data.meta?.latest_fetched_at);
        if (data.success !== true || !Array.isArray(data.data) || !Number.isFinite(at)) return { ok: false, why: 'The answer was not readable.' };
        if (now() - at > TOO_OLD) return { ok: false, why: 'The list I got is old.' };
        if (data.meta.total_matched > data.data.length) return { ok: false, why: 'The list I got is not complete.' };
        return { ok: true, at, alerts: data.data };
      } catch (error) {
        if (error.name === 'AbortError' && signal?.aborted) throw error;
        return { ok: false, why: 'The warning service did not answer.' };
      }
    },

    async quakes(signal) {
      try {
        const data = await get(QUAKES, { signal });
        if (!Array.isArray(data.features) || !(now() - data.metadata?.generated < 2 * TOO_OLD)) return { ok: false };
        return { ok: true, quakes: data.features.filter((f) => f.properties?.type === 'earthquake' && Number.isFinite(f.properties.mag)).map((f) => ({ size: f.properties.mag, where: cut(f.properties.place, 120), at: f.properties.time, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], link: webLink(f.properties.url) })) };
      } catch (error) {
        if (error.name === 'AbortError' && signal?.aborted) throw error;
        return { ok: false };
      }
    },

    // For distances to earthquakes. Sends only the district's name.
    async findPlace(district, state) {
      const data = await get(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: district, count: 20, language: 'en', format: 'json', countryCode: 'IN' })}`);
      const same = (a, b) => String(a ?? '').toLowerCase().replace(/[^a-z]/g, '') === String(b).toLowerCase().replace(/[^a-z]/g, '');
      const found = (data.results ?? []).find((r) => r.country_code === 'IN' && same(r.admin1, state));
      return found ? { lat: found.latitude, lon: found.longitude } : null;
    },

    // The script for the person's own Google account: the same matching rules, plus the Google part.
    async watcher(place) {
      const [rules, script] = await Promise.all([get('./core/warnings.js', { as: 'text' }), get('./watcher.txt', { as: 'text' })]);
      const { state, district, code, stateCodes } = place;
      return `// XO's warning watcher for ${district}, ${state}. It holds your district, so do not share it.\nconst PLACE = ${JSON.stringify({ state, district, code, stateCodes })};\n\n${rules.replace(/^export /gm, '')}${script}`;
    },
  };
}
