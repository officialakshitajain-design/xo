// Gets one public page for the website check. Two services, both only after the person allowed it:
// Jina Reader fetches the page, because browsers do not let XO read other sites, and
// Google PageSpeed Insights tests it with the person's own free key.

const READER = 'https://r.jina.ai/';
const SPEED = 'https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed';
const LONGEST = 5e6;

const BUSY = 'The free page reader is busy. Wait a minute and try again, or paste the page\'s code instead.';
const REFUSED = 'The free page reader does not accept your internet connection. This can happen with a VPN or a shared network. Try another network, or paste the page\'s code instead.';
const NOT_READ = 'XO could not read that page. It may block readers, need a sign-in, or be down. You can paste its code instead.';

// Where the site sent the reader in the end, if that is still a web address.
function settled(final, address) {
  try {
    const url = new URL(final);
    url.hash = '';
    return /^https?:$/.test(url.protocol) ? url.href : address;
  } catch { return address; }
}

// A text file arrives wrapped in a small page. Only this form keeps its line breaks.
const plain = (html) => (html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i)?.[1] ?? html).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export function createSiteReader({ fetch = (...a) => globalThis.fetch(...a) } = {}) {
  async function ask(address, { signal, seconds, headers }) {
    const timer = new AbortController();
    const stop = () => timer.abort();
    const clock = setTimeout(stop, seconds * 1000);
    signal?.addEventListener('abort', stop);
    try {
      signal?.throwIfAborted();
      const response = await fetch(address, { headers, signal: timer.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      return { status: response.status, body: await response.json().catch(() => null) };
    } catch {
      signal?.throwIfAborted();
      return { status: 0, body: null };
    } finally {
      clearTimeout(clock);
      signal?.removeEventListener('abort', stop);
    }
  }

  // state: found, missing (the site itself said there is no such page), busy, or unknown.
  async function get(address, signal) {
    const { status, body } = await ask(READER + address, { signal, seconds: 60, headers: { accept: 'application/json', 'x-respond-with': 'html', 'x-no-cache': 'true', 'x-assert-status-code': '200' } });
    if (status === 401) return { state: 'refused' };
    if (status === 429 || status === 402) return { state: 'busy' };
    const { html, finalUrl, responseHeaders } = body?.data ?? {};
    if (status === 200 && typeof html === 'string') return { state: 'found', html: html.slice(0, LONGEST), finalUrl, headers: responseHeaders };
    const code = Number(String(body?.readableMessage ?? body?.message ?? '').match(/Expected status code 200 but got (\d{3})/)?.[1]);
    return { state: code === 404 || code === 410 ? 'missing' : 'unknown', code };
  }

  return {
    async page(address, signal) {
      const got = await get(address, signal);
      if (got.state === 'refused') throw new Error(REFUSED);
      if (got.state === 'busy') throw new Error(BUSY);
      if (got.code >= 400) throw new Error(`That address answers with an error (${got.code}), so there is no page to check. Look for a typing mistake.${got.code === 403 ? ' It may also be turning readers away. You can paste the page\'s code instead.' : ''}`);
      if (got.state !== 'found' || !got.html.trim()) throw new Error(NOT_READ);
      const final = settled(got.finalUrl, address);
      const page = { ...readPage(got.html, final), address: final, header: got.headers ? String(got.headers['x-robots-tag'] ?? '') : null };
      if (page.robotCheck) throw new Error('The site showed a robot check instead of its page, so XO could not read it. You can paste the page\'s code instead.');
      return page;
    },

    // robots.txt and the sitemap. A failure here is "unknown", never "fine".
    async files(address, signal) {
      const { origin } = new URL(address);
      const got = await get(`${origin}/robots.txt`, signal);
      const robots = { state: got.state === 'found' ? 'found' : got.state === 'missing' ? 'missing' : 'unknown', text: plain(got.html ?? '') };
      if (robots.state === 'found' && !/^\s*(?:user-agent|disallow|allow|sitemap)\s*:/im.test(robots.text)) robots.state = robots.text.trim() ? 'unknown' : 'missing'; // an empty file blocks nothing
      if (robots.state === 'found' && /^\s*sitemap\s*:/im.test(robots.text)) return { robots, sitemap: { state: 'found' } };
      const sitemap = await get(`${origin}/sitemap.xml`, signal);
      if (sitemap.state === 'found' && !/urlset|sitemapindex|&lt;loc|<loc/i.test(sitemap.html)) sitemap.state = 'unknown';
      return { robots, sitemap: { state: ['found', 'missing'].includes(sitemap.state) ? sitemap.state : 'unknown' } };
    },

    async speed(address, key, signal) {
      const query = new URLSearchParams([['url', address], ['strategy', 'mobile'], ['locale', 'en'], ...['performance', 'accessibility', 'seo'].map((c) => ['category', c])]);
      const { status, body } = await ask(`${SPEED}?${query}`, { signal, seconds: 150, headers: { 'x-goog-api-key': key } });
      if (status === 200 && body?.lighthouseResult) return body.lighthouseResult;
      const said = JSON.stringify(body?.error ?? '');
      if (/API_KEY_INVALID|API key not valid|API key expired/i.test(said)) throw Object.assign(new Error('Google did not accept the saved speed key. You can change or remove it in Settings.'), { badKey: true });
      if (status === 403) throw Object.assign(new Error('The saved speed key is not allowed to test pages. You can change or remove it in Settings.'), { badKey: true });
      if (status === 429) throw new Error('Google\'s free test limit is used up for now. Try again later.');
      if (status === 0) throw new Error('Google\'s speed test did not answer. Check your internet connection and try again.');
      throw new Error('Google could not test that page. Try again in a few minutes.');
    },
  };
}

// ---------- reading the code of a page ----------

const VAGUE = /^(?:click(?: here)?|here|read more|more|learn more|see more|view more|link|this|this link|details|continue|यहाँ क्लिक करें|और पढ़ें)[\s.…»›→>]*$/iu;
const SOCIAL = /^(?:www\.|in\.|m\.)?(?:instagram|facebook|youtube|linkedin|x|twitter|threads|pinterest|tiktok|github)\.(?:com|net)$/;
const SHARES = /\/(?:share|sharer|intent|sharing|dialog|pin\/create)\b|[?&](?:u|url|text)=/i;
const WAITING = /just a moment|attention required|access denied|are you (?:a )?(?:human|robot)|verify(?:ing)? (?:you are|that you are) (?:a )?human|robot check|security check(?:point)?|captcha|checking your browser/i;

const clean = (s, max = 2000) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// DOMParser makes a dead copy: it runs no scripts and loads no pictures.
export function readPage(html, address) {
  const doc = new DOMParser().parseFromString(String(html).slice(0, LONGEST), 'text/html');
  const all = (query) => [...doc.querySelectorAll(query)];
  const attribute = (query, name) => clean(doc.querySelector(query)?.getAttribute(name));
  const full = (link, from) => { try { const u = new URL(link, from); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
  const base = full(attribute('base[href]', 'href') || address, address) ?? address;

  const text = [];
  let size = 0;
  const walker = doc.createTreeWalker(doc.body ?? doc.documentElement, 4 /* text */);
  while (walker.nextNode() && size < 200000) {
    const node = walker.currentNode;
    if (node.parentElement?.closest('script, style, noscript, template, svg, [hidden]') || !node.data.trim()) continue;
    text.push(node.data);
    size += node.data.length;
  }
  const words = clean(text.join(' '), 200000);
  const count = [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(words)].filter((w) => w.isWordLike).length;

  // The words of a part, without styles and scripts that sit inside it.
  const wordsIn = (node) => {
    if (!node?.querySelector('style, script, noscript, template')) return clean(node?.textContent);
    const copy = node.cloneNode(true);
    copy.querySelectorAll('style, script, noscript, template').forEach((n) => n.remove());
    return clean(copy.textContent);
  };
  const byId = (ids) => ids.split(/\s+/).map((id) => wordsIn(doc.getElementById(id))).join(' ').trim();
  const nameOf = (node) => clean(node.getAttribute('aria-label')) || byId(node.getAttribute('aria-labelledby') ?? '') || wordsIn(node)
    || clean([...node.querySelectorAll('img[alt], [aria-label]')].map((i) => i.getAttribute('alt') || i.getAttribute('aria-label') || '').join(' ')) || clean(node.getAttribute('title')) || clean(node.getAttribute('value'));
  const unseen = (node) => Boolean(node.closest('[hidden], [aria-hidden=true], template, noscript'));
  const about = (node) => clean(node.getAttribute('href') || node.id || node.className || node.getAttribute('name') || node.tagName.toLowerCase(), 140);

  const links = all('a[href]').filter((a) => !unseen(a));
  const targets = links.map((a) => full(a.getAttribute('href'), base)).filter(Boolean);
  const { origin } = new URL(address);
  const images = all('img').filter((i) => !unseen(i));
  const boxes = all('input, select, textarea').filter((i) => !unseen(i) && !/^(?:hidden|submit|button|reset|image)$/i.test(i.getAttribute('type') ?? ''));
  const labelled = (box) => box.closest('label') || box.getAttribute('aria-label') || box.getAttribute('aria-labelledby') || box.getAttribute('title') || all('label[for]').some((l) => box.id && l.getAttribute('for') === box.id);
  const title = clean(doc.querySelector('head > title, title:not(svg title)')?.textContent, 500);

  const types = (value) => [value].flat().flatMap((v) => (v && typeof v === 'object' ? [...[v['@type']].flat().filter((t) => typeof t === 'string'), ...types(v['@graph'] ?? [])] : [])).map((t) => clean(t, 40));
  const data = all('script[type="application/ld+json" i]').map((s) => {
    try { return { ok: true, types: types(JSON.parse(s.textContent)) }; } catch { return { ok: false, types: [], start: clean(s.textContent, 120) }; }
  });
  if (!data.length && doc.querySelector('[itemscope][itemtype]')) data.push({ ok: true, types: all('[itemtype]').slice(0, 5).map((i) => clean(i.getAttribute('itemtype'), 80).split('/').pop()) });

  const canonical = full(attribute('link[rel~=canonical i][href]', 'href') || 'none:', base);
  return {
    title, titles: all('title').filter((t) => !t.closest('svg')).length,
    description: attribute('meta[name=description i]', 'content'),
    robots: all('meta[name=robots i], meta[name=googlebot i]').map((m) => clean(m.getAttribute('content'), 200)),
    canonical: canonical?.href ?? '',
    lang: attribute('html', 'lang'),
    viewport: attribute('meta[name=viewport i]', 'content'),
    h1: all('h1').filter((h) => !unseen(h)).map((h) => nameOf(h).slice(0, 200)),
    words: count, text: words,
    drawnLate: count < 30 && Boolean(doc.querySelector('script[src], script[type=module]')), // the reader runs no scripts
    paragraph: all('main p, article p, p').filter((p) => !unseen(p) && !p.closest('footer, nav, form, dialog, [class*=cookie i], [id*=cookie i], [class*=consent i]')).map((p) => wordsIn(p).slice(0, 400)).find((t) => t.length >= 60) ?? '',
    images: images.length,
    noAlt: images.filter((i) => !i.hasAttribute('alt') && !i.getAttribute('aria-label') && !/^(?:presentation|none)$/.test(i.getAttribute('role') ?? '')).map((i) => clean(i.getAttribute('src') || i.getAttribute('data-src') || '[YOUR PICTURE]', 300)),
    noLabel: boxes.filter((b) => !labelled(b) && !clean(b.getAttribute('placeholder'))).map((b) => clean(b.getAttribute('name') || b.id || b.tagName.toLowerCase(), 80)),
    hintOnly: boxes.filter((b) => !labelled(b) && clean(b.getAttribute('placeholder'))).map((b) => clean(b.getAttribute('placeholder'), 80)),
    noName: [...links, ...all('button, [role=button]').filter((b) => !unseen(b))].filter((n) => !nameOf(n) && !n.querySelector('svg title, img:not([alt])')).map(about), // a picture without a description is reported as that
    vague: links.filter((a) => VAGUE.test(nameOf(a))).map((a) => `${nameOf(a)}: ${clean(a.getAttribute('href'), 100)}`),
    internal: [...new Set(targets.filter((u) => u.origin === origin && !/\.(?:jpe?g|png|gif|webp|svg|pdf|zip|mp4|css|js|xml)$/i.test(u.pathname)).map((u) => u.origin + u.pathname))],
    social: [...new Set(targets.filter((u) => SOCIAL.test(u.hostname) && u.pathname.length > 1 && !SHARES.test(u.pathname + u.search)).map((u) => u.origin + u.pathname))].slice(0, 6),
    phone: clean(links.map((a) => a.getAttribute('href')).find((h) => /^tel:\+?[\d\s()-]{6,}$/i.test(h))?.slice(4), 30),
    mixed: [...new Set(all('img[src], script[src], iframe[src], video[src], audio[src], source[src], link[rel~=stylesheet i][href]').map((n) => clean(n.getAttribute('src') ?? n.getAttribute('href'))).filter((s) => /^http:\/\//i.test(s)))],
    data,
    og: Object.fromEntries(['title', 'description', 'image', 'site_name'].map((k) => [k, clean(doc.querySelector(`meta[property="og:${k}" i], meta[name="og:${k}" i]`)?.getAttribute('content'), 500)])),
    robotCheck: count < 200 && WAITING.test(`${title} ${words.slice(0, 600)}`),
  };
}
