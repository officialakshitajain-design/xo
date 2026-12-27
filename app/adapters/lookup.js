// Looks up facts on Wikipedia and weather on Open-Meteo. Both are free and need no key.
// It sends only a topic or a city name, and only after the person turned look-ups on.

import { readArticle } from '../core/article.js';

const SKY = [[0, 'clear'], [2, 'partly cloudy'], [3, 'cloudy'], [48, 'foggy'], [57, 'drizzling'], [67, 'raining'], [77, 'snowing'], [82, 'showery'], [86, 'snowing'], [99, 'stormy']];
const sky = (code) => SKY.find(([upTo]) => code <= upTo)?.[1] ?? 'mixed';

export function createLookup({ fetch = (...a) => globalThis.fetch(...a) } = {}) {
  const get = async (address, params, signal) => {
    let response;
    try {
      response = await fetch(`${address}?${new URLSearchParams(params)}`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new Error('I could not look that up. Check your internet connection.');
    }
    if (!response.ok) throw new Error('The look-up service is not answering right now. Please try again later.');
    return response.json().catch(() => { throw new Error('The look-up service gave an answer I could not read. Please try again.'); });
  };

  return {
    async fact({ topic }, signal) {
      const data = await get('https://en.wikipedia.org/w/api.php', {
        action: 'query', format: 'json', formatversion: 2, origin: '*', redirects: 1,
        generator: 'search', gsrsearch: topic, gsrlimit: 3, prop: 'extracts|info', inprop: 'url', exintro: 1, explaintext: 1, exlimit: 3,
      }, signal);
      const page = (data.query?.pages ?? []).sort((a, b) => a.index - b.index).find((p) => p.extract?.trim() && !/may (?:also )?refer to:/.test(p.extract.slice(0, 300)));
      if (!page) return null;
      const text = page.extract.replace(/\s*\n+\s*/g, ' ').trim();
      const short = text.length <= 480 ? text : `${text.slice(0, 480).replace(/\s+\S*$/, '')}…`;
      const end = text.length > 480 ? Math.max(short.lastIndexOf('. '), short.lastIndexOf('.” ')) : -1;
      return { text: end > 150 ? short.slice(0, end + 1) : short, source: `Wikipedia: ${page.title}`, link: `https://en.wikipedia.org/?curid=${Number(page.pageid)}` };
    },

    // A whole article as short points, for notes and lessons. `simple` tries the easier Wikipedia first. `hi` wants Hindi.
    async article({ topic, hi = false, simple = false }, signal) {
      const about = (site, more) => get(`https://${site}.wikipedia.org/w/api.php`, { action: 'query', format: 'json', formatversion: 2, origin: '*', redirects: 1, ...more }, signal);
      const read = async (site, name, wanted) => {
        let title = wanted;
        if (!title) {
          const found = await about(site, { generator: 'search', gsrsearch: topic, gsrlimit: 3, prop: 'pageprops', ppprop: 'disambiguation' });
          title = (found.query?.pages ?? []).sort((a, b) => a.index - b.index).find((p) => !p.pageprops)?.title;
        }
        if (!title) return null;
        const page = (await about(site, { titles: title, prop: 'extracts', explaintext: 1, exsectionformat: 'wiki', exlimit: 1 })).query?.pages?.[0];
        const notes = readArticle(page?.extract, { title: page?.title });
        return notes.points.length ? { ...notes, hi: site === 'hi', source: `${name}: ${page.title}`, link: `https://${site}.wikipedia.org/?curid=${Number(page.pageid)}` } : null;
      };
      if (hi) {
        if (/[\u0900-\u097f]/.test(topic)) return read('hi', 'Hindi Wikipedia');
        // The Hindi article about the same thing, which English Wikipedia names.
        const found = await about('en', { generator: 'search', gsrsearch: topic, gsrlimit: 1, prop: 'langlinks', lllang: 'hi' });
        const title = found.query?.pages?.[0]?.langlinks?.[0]?.title;
        return title ? read('hi', 'Hindi Wikipedia', title) : null;
      }
      return (simple && await read('simple', 'Simple Wikipedia').catch((error) => { if (error.name === 'AbortError') throw error; return null; })) || read('en', 'Wikipedia');
    },

    async weather({ topic, tomorrow }, signal) {
      const found = await get('https://geocoding-api.open-meteo.com/v1/search', { name: topic, count: 1, language: 'en', format: 'json' }, signal);
      const place = found.results?.[0];
      if (!place) return null;
      const w = await get('https://api.open-meteo.com/v1/forecast', {
        latitude: place.latitude, longitude: place.longitude, timezone: 'auto', forecast_days: 2,
        current: 'temperature_2m,apparent_temperature,weather_code', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      }, signal);
      const day = tomorrow ? 1 : 0;
      const name = [place.name, place.admin1 !== place.name && place.admin1, place.country].filter(Boolean).join(', ');
      const range = `${Math.round(w.daily.temperature_2m_min[day])}° to ${Math.round(w.daily.temperature_2m_max[day])}°C`;
      const rain = w.daily.precipitation_probability_max?.[day];
      const chance = Number.isFinite(rain) ? ` Chance of rain: ${rain}%.` : '';
      const text = tomorrow
        ? `${name}, tomorrow: ${range}, ${sky(w.daily.weather_code[1])}.${chance}`
        : `${name}: ${Math.round(w.current.temperature_2m)}°C and ${sky(w.current.weather_code)} now, feels like ${Math.round(w.current.apparent_temperature)}°C. Today: ${range}.${chance}`;
      return { text, source: 'Weather data by Open-Meteo.com', link: 'https://open-meteo.com/' };
    },
  };
}
