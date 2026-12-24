// Turns plain facts about one page into findings, most important first, with fixes to paste.
// The facts come from a page nobody vouches for, so they are only ever quoted, and always escaped.

import { looksLikeRobots, readRobots } from './site.js';

export const LEVELS = ['stops', 'important', 'small'];
const HEAD = 'Paste it between <head> and </head>. On WordPress, Wix or Shopify, use the page\'s SEO settings instead.';

export const tidy = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\s]+/g, ' ').trim();
const escape = (s) => tidy(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (data) => `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}\n</script>`;
export const short = (s, max) => { const t = tidy(s); return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`; };
const capital = (s) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

const LITTLE = new Set('a an the of in on at for to and or with near my me is are ka ki ke mein'.split(' '));
const wordsOf = (s) => tidy(s).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
// True when every main word of the phrase is there, in any order.
export function mentions(text, phrase) {
  const there = new Set(wordsOf(text));
  const main = wordsOf(phrase).filter((w) => !LITTLE.has(w));
  return main.every((w) => there.has(w) || there.has(`${w}s`) || (w.endsWith('s') && there.has(w.slice(0, -1))));
}

const VAGUE_TITLE = /^(?:home(?:\s?page)?|index|untitled.*|new page|welcome|page \d+|my (?:web)?site|react app|vite app|create next app)$/i;

const siteName = (page, address) => tidy(page.og.site_name) || new URL(address).hostname.replace(/^www\./, '');

function draftTitle(page, address, phrase) {
  const name = short(siteName(page, address), 30);
  const about = (phrase && capital(tidy(phrase))) || page.h1.find((h) => h && !VAGUE_TITLE.test(h)) || tidy(page.og.title) || '[WHAT THIS PAGE OFFERS]';
  if (mentions(about, name)) return short(about, 60);
  return `${short(about, 57 - name.length)} | ${name}`;
}

function draftDescription(page) {
  const own = [page.og.description, page.paragraph].map(tidy).find((t) => t.length >= 60);
  return own ? short(own, 155) : '[SAY IN ONE OR TWO SENTENCES WHAT THE VISITOR GETS HERE, AND WHY FROM YOU]';
}

const sameSite = (a, b) => new URL(a).hostname.replace(/^www\./, '') === new URL(b).hostname.replace(/^www\./, '');
const samePage = (a, b) => { const [x, y] = [new URL(a), new URL(b)]; return x.host === y.host && x.pathname.replace(/\/$/, '') === y.pathname.replace(/\/$/, ''); };

// robots and sitemap: { state: 'found' | 'missing' | 'unknown', text }
export function auditPage(page, { address, phrase = '', robots = { state: 'unknown' }, sitemap = { state: 'unknown' } }) {
  const url = new URL(address);
  const home = url.pathname === '/' && !url.search;
  const findings = [];
  const good = [];
  const unchecked = [];
  const add = (level, id, title, why, fix = null, where = []) => findings.push({ level, id, title, why, fix, where: where.map((w) => short(w, 140)).filter(Boolean).slice(0, 5) });

  // ---------- can Google show it at all ----------
  const hidden = page.robots.find((r) => /\b(?:noindex|none)\b/i.test(r));
  if (hidden) add('stops', 'noindex', 'The page tells Google not to show it', 'A "noindex" tag is on the page. Google leaves such pages out. If you did not mean this, remove it.', { how: 'Delete this tag from the page. On WordPress, also turn off "Discourage search engines" in Settings, Reading.', code: `<meta name="robots" content="${escape(hidden)}">` });

  const says = String(page.header ?? '').match(/(?:^|,)\s*(?:googlebot\s*:\s*)?(?:noindex|none)\b/i);
  if (says) add('stops', 'noindex-header', 'The web server tells Google not to show this page', 'It sends an "X-Robots-Tag: noindex" header, which you cannot see on the page. Google leaves such pages out.', { how: 'Ask your web host or developer to remove the X-Robots-Tag header, or look for a "hide from search engines" setting.' });
  if (page.header === null || page.header === undefined) unchecked.push('Whether the web server itself tells Google to stay away.');

  let sitemaps = [];
  if (robots.state === 'found' && looksLikeRobots(robots.text)) {
    const read = readRobots(robots.text, address);
    sitemaps = read.sitemaps;
    if (read.blocked) add('stops', 'robots', 'The site\'s robots.txt keeps Google away from this page', `The rule "Disallow: ${short(read.rule, 80)}" covers this address, so Google cannot read what is on it.`, { how: `Open ${url.origin}/robots.txt on your site and remove that rule, or add this line in the same group:`, code: `Allow: ${url.pathname}${url.search}` });
    else good.push('robots.txt lets Google read this page');
  } else if (robots.state === 'unknown') unchecked.push('robots.txt, the file that can keep Google out. XO could not fetch it.');
  else good.push('No robots.txt keeps Google out');

  if (!hidden && !says) good.push('Nothing on the page hides it from Google');

  if (page.drawnLate) {
    add('important', 'drawn-late', 'The page is empty until its scripts run', 'Google can usually run them, but it may take longer to see your text. WhatsApp previews and many other readers never do.', { how: 'Ask your developer for "server-side rendering" or "pre-rendering", or put the main heading and text in the page itself.' });
    unchecked.push('Headings, text, pictures, links and forms. Scripts add them later, and the free reader does not run scripts. Google\'s speed test can check some of them.');
  } else if (page.words < 30) add('important', 'empty', 'Almost no text could be read on this page', `XO found ${many(page.words, 'word')}. Google needs words to know what a page is about. If you see more text on your screen, the page may draw it late with scripts or inside pictures.`, { how: 'Put the main text on the page as normal text: what you offer, for whom, where, and how to reach you.' });

  // ---------- title, description, headings ----------
  const titleFix = (how = HEAD) => ({ how, code: `<title>${escape(draftTitle(page, address, phrase))}</title>`, draft: true });
  if (!page.title) add('important', 'title', 'The page has no title', 'The title is usually the blue line people tap in Google.', titleFix());
  else if (VAGUE_TITLE.test(page.title)) add('important', 'title', `The title "${short(page.title, 60)}" says nothing about the page`, 'The title is usually the blue line people tap in Google. It should say what this page offers.', titleFix(`Replace the old title. ${HEAD}`));
  else {
    if (phrase && !mentions(page.title, phrase)) add('important', 'phrase-title', `The title does not mention "${short(phrase, 60)}"`, `It is now "${short(page.title, 90)}". Saying plainly what people look for helps them and Google see that the page fits. Only do this if the page really is about it.`, titleFix(`Replace the old title. ${HEAD}`));
    else good.push(phrase ? 'The title mentions your search phrase' : 'The page has a real title');
    if (page.title.length > 65) add('small', 'title-long', 'Google may cut off the title', `It has ${page.title.length} characters. There is no fixed limit, but only about the first 60 usually show. Put the most important words first.`, null, [page.title]);
  }
  if (page.titles > 1) add('small', 'titles', `The page has ${page.titles} titles`, 'Google may pick the wrong one. Keep only one <title>.');

  const describe = { how: HEAD, code: `<meta name="description" content="${escape(draftDescription(page))}">`, draft: true };
  if (!page.description) add('important', 'description', 'The page has no description', 'Google can show this text under the title. Without it, Google picks a piece of the page. It does not lift your place, but it can win more taps.', describe);
  else if (page.description.length < 50) add('small', 'description', 'The description is very short', `It has ${page.description.length} characters. One or two full sentences give people a reason to tap.`, { ...describe, how: `Replace the old one. ${HEAD}` }, [page.description]);
  else {
    good.push('The page has a description');
    if (page.description.length > 170) add('small', 'description-long', 'Google may cut off the description', `It has ${page.description.length} characters, and only about the first 155 usually show. Put the main point first.`);
  }

  const heading = phrase ? capital(tidy(phrase)) : page.title && !VAGUE_TITLE.test(page.title) ? page.title.split(/\s[|–—-]\s/)[0] : '[WHAT THIS PAGE OFFERS]';
  if (!page.drawnLate && !page.h1.some(Boolean)) add('important', 'h1', 'The page has no main heading', 'A main heading (H1) tells visitors, Google and screen readers what the page is about.', { how: 'Put it at the top of the page\'s content. In a page builder, choose the style "Heading 1".', code: `<h1>${escape(short(heading, 90))}</h1>`, draft: true });
  else if (!page.drawnLate) good.push('The page has a main heading');

  if (phrase && page.words >= 30) {
    if (!mentions(page.text, phrase)) add('important', 'phrase-text', `The page's text does not cover "${short(phrase, 60)}"`, 'Google rarely shows a page for something it does not talk about.', { how: 'Add a short section that answers what someone searching this wants to know: what you offer, where, the price or range, and examples. Write it once, naturally. Repeating the words does not help and can count as spam.' });
    else good.push('The page\'s text uses the words of your search phrase');
  }

  // ---------- phones and safety ----------
  if (!/width\s*=\s*device-width/i.test(page.viewport)) add('important', 'viewport', 'The page is not set up for phones', 'Phones will shrink it like a laptop page, with tiny text. Google judges the phone version of a page.', { how: HEAD, code: '<meta name="viewport" content="width=device-width, initial-scale=1">' });
  else {
    good.push('The page is set up for phone screens');
    const zoom = page.viewport.match(/maximum-scale\s*=\s*([\d.]+)/i);
    if (/user-scalable\s*=\s*(?:no|0)/i.test(page.viewport) || (zoom && Number(zoom[1]) < 2)) add('small', 'zoom', 'People cannot zoom in', 'People with weak eyesight need to enlarge the page.', { how: 'Replace the old viewport tag with this one.', code: '<meta name="viewport" content="width=device-width, initial-scale=1">' });
  }
  if (url.protocol === 'http:') add('important', 'https', 'The address is not secure (http)', 'Browsers warn visitors about it, and Google prefers https. If the https address works too, use that one everywhere.', { how: 'Turn on the free SSL certificate at your web host, then send all http visitors to https.' });
  else if (page.mixed.length) add('important', 'mixed', `${many(page.mixed.length, 'file')} on this secure page ${page.mixed.length === 1 ? 'uses' : 'use'} an insecure address`, 'Browsers may block them, so parts of the page can be missing.', { how: 'Change http:// to https:// in these addresses.' }, page.mixed);

  // ---------- one address per page ----------
  if (page.canonical) {
    if (!sameSite(page.canonical, address)) add('important', 'canonical', 'The page says the original is on another website', 'Google may show that other address instead of yours.', { how: 'If yours is the original, replace the old canonical tag with this one.', code: `<link rel="canonical" href="${escape(address)}">` }, [page.canonical]);
    else if (!samePage(page.canonical, address)) add('important', 'canonical', 'The page says another page is the original', 'Google may show that other page and leave this one out. That is right for copies, and wrong for a page of its own.', { how: 'If this page should appear in Google by itself, replace the old canonical tag with this one.', code: `<link rel="canonical" href="${escape(address)}">` }, [page.canonical]);
    else good.push('The page names its own main address');
  } else add('small', 'canonical', 'The page does not name its main address', 'If the page opens at more than one address, this tells Google which one to show.', { how: HEAD, code: `<link rel="canonical" href="${escape(address)}">` });

  // ---------- people using screen readers ----------
  if (!page.lang) add('small', 'lang', 'The page does not say which language it is in', 'Screen readers need it to pronounce words, and browsers use it to offer a translation.', { how: 'Change the opening <html> tag. Use "hi" for Hindi.', code: '<html lang="en">' });
  if (page.noAlt.length) add('important', 'alt', `${many(page.noAlt.length, 'picture')} ${page.noAlt.length === 1 ? 'has' : 'have'} no description`, 'People who cannot see them miss out, and Google uses these words to understand pictures.', { how: 'Say what each picture shows, in a few words. If one is only decoration, leave the quotes empty.', code: page.noAlt.slice(0, 5).map((src) => `<img src="${escape(src.startsWith('data:') ? '[YOUR PICTURE]' : src)}" alt="[WHAT IT SHOWS]">`).join('\n') });
  else if (page.images) good.push('Every picture has a description or is marked as decoration');
  const label = { how: 'Give each box a label like this.', code: '<label for="email">Email</label>\n<input id="email" type="email" autocomplete="email">' };
  if (page.noLabel.length) add('important', 'label', `${many(page.noLabel.length, 'form box', 'form boxes')} ${page.noLabel.length === 1 ? 'has' : 'have'} no label`, 'Screen readers cannot say what to type there.', label, page.noLabel);
  if (page.hintOnly.length) add('small', 'hint', `${many(page.hintOnly.length, 'form box', 'form boxes')} ${page.hintOnly.length === 1 ? 'has' : 'have'} only grey hint text`, 'The hint disappears as soon as someone types, so they can forget what the box is for.', label, page.hintOnly);
  if (page.noName.length) add('important', 'names', `${many(page.noName.length, 'link or button', 'links or buttons')} ${page.noName.length === 1 ? 'has' : 'have'} no words`, 'These are often icons. Screen readers only say "link" or "button".', { how: 'Add what it does, like this.', code: '<a href="[ADDRESS]" aria-label="[WHAT IT OPENS]">' }, page.noName);
  if (page.vague.length) add('small', 'link-text', `${many(page.vague.length, 'link')} ${page.vague.length === 1 ? 'does' : 'do'} not say where ${page.vague.length === 1 ? 'it goes' : 'they go'}`, 'Words like "click here" tell visitors and Google nothing about the next page.', { how: 'Name the thing instead, such as "See wedding prices".' }, page.vague);

  // ---------- extra information for Google and for sharing ----------
  const broken = page.data.filter((d) => !d.ok);
  if (broken.length) add('important', 'data-broken', 'The page\'s structured data has a typing mistake', 'Google ignores the whole block until it is fixed. It is often a missing comma or quote.', { how: 'Find the <script type="application/ld+json"> block, correct it, and test it at validator.schema.org.' }, broken.map((d) => d.start));
  if (!page.data.length) {
    if (home) {
      const name = siteName(page, address);
      const about = { '@type': 'Organization', '@id': `${url.origin}/#org`, name, url: `${url.origin}/`, ...(page.phone && { telephone: page.phone }), ...(page.social.length && { sameAs: page.social }) };
      add('small', 'data', 'The page has no structured data', 'This hidden summary tells Google your site\'s name and profiles. It helps Google understand you. It does not lift your place by itself.', { how: `Check that every line is true. If the site is about one person, change Organization to Person. ${HEAD}`, code: jsonLd({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', name, url: `${url.origin}/`, publisher: { '@id': `${url.origin}/#org` } }, about] }), draft: true });
    }
  } else if (!broken.length) good.push(`Structured data is there${page.data.some((d) => d.types.length) ? `: ${short([...new Set(page.data.flatMap((d) => d.types))].join(', '), 100)}` : ''}`);

  const missing = ['title', 'description', 'image'].filter((k) => !page.og[k]);
  if (missing.length) {
    const tags = { title: draftTitle(page, address, ''), description: page.description || draftDescription(page), image: `${url.origin}/[YOUR PICTURE, 1200 x 630].jpg` };
    if (page.title && !VAGUE_TITLE.test(page.title)) tags.title = page.title;
    add('small', 'share', 'Links to this page may look plain in WhatsApp and Instagram', `The page does not give a ${missing.join(', ').replace(/, ([^,]*)$/, ' or $1')} for link previews.`, { how: HEAD, code: missing.map((k) => `<meta property="og:${k}" content="${escape(short(tags[k], 200))}">`).join('\n'), draft: true });
  } else good.push('Shared links show a title, text and picture');

  if (sitemaps.length || sitemap.state === 'found') good.push('The site has a sitemap');
  else if (sitemap.state === 'missing') {
    const pages = [...new Set([`${url.origin}/`, ...page.internal])].slice(0, 50);
    add('small', 'sitemap', 'No sitemap was found', 'It is a list of your pages for Google. A small site whose pages link to each other can do without one.', { how: `XO made this from the links on this page, so add any that are missing. Save it as sitemap.xml at ${url.origin}/sitemap.xml, then add it in Google Search Console. WordPress, Wix and Shopify make one for you.`, code: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${escape(p)}</loc></url>`).join('\n')}\n</urlset>`, draft: true });
  } else unchecked.push('Whether the site has a sitemap');

  return { findings: inOrder(findings), good, unchecked, drawnLate: Boolean(page.drawnLate) };
}

export const inOrder = (findings) => LEVELS.flatMap((l) => findings.filter((f) => f.level === l));

export function summary(findings) {
  const n = (l) => findings.filter((f) => f.level === l).length;
  const parts = [n('stops') && `${many(n('stops'), 'thing')} that ${n('stops') === 1 ? 'stops' : 'stop'} Google from showing it`, n('important') && `${n('important')} important`, n('small') && `${n('small')} small`].filter(Boolean);
  return parts.length ? `Found: ${parts.join(', ')}.` : 'XO found nothing to fix in what it could check.';
}
