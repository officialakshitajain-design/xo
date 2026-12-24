// Turns the result of Google's test (Lighthouse) into XO's findings, in plain words.

import { inOrder, short, tidy } from '../core/audit.js';

// Lighthouse checks that XO already does itself on the page.
const SAME = { 'document-title': 'title', 'meta-description': 'description', 'html-has-lang': 'lang', 'image-alt': 'alt', 'link-text': 'link-text', 'link-name': 'names', 'button-name': 'names', label: 'label', 'meta-viewport': 'zoom', canonical: 'canonical', 'robots-txt': 'robots', 'is-crawlable': 'noindex-header', viewport: 'viewport', 'viewport-insight': 'viewport' };
const STOPS = new Set(['is-crawlable', 'http-status-code']);
const PLAIN = {
  'is-crawlable': ['Google is told not to show this page', 'The page or the web server sends a "noindex" or blocks Google. Ask your web host or developer about the X-Robots-Tag header if you cannot see it on the page.'],
  'http-status-code': ['The page answers with an error code', 'Google does not show pages that report an error, even if they look fine.'],
  'color-contrast': ['Some text is hard to read against its background', 'Make the text darker or the background lighter.'],
  'target-size': ['Some buttons or links are too small or too close together', 'Fingers miss them. Make each at least 24 by 24 pixels, better 44.'],
  'heading-order': ['Headings skip a level', 'Screen reader users jump by headings. Go from H1 to H2 to H3 in order.'],
  'landmark-one-main': ['The main part of the page is not marked', 'Wrap the main content in <main> and </main>.'],
  'image-delivery-insight': ['Pictures are bigger than they need to be', 'Save them as WebP or AVIF, at the size they are shown.'],
  'render-blocking-insight': ['Some files hold back the first view of the page', 'Load scripts with "defer", and remove styles and plugins you do not use.'],
  'document-latency-insight': ['The web server is slow to answer', 'Turn on caching or a CDN such as Cloudflare\'s free plan, or ask your web host.'],
  'lcp-discovery-insight': ['The main picture loads late', 'Do not lazy-load the first big picture, and give it fetchpriority="high".'],
  'cls-culprits-insight': ['Things jump while the page loads', 'Give pictures, videos and ads a width and height.'],
  'font-display-insight': ['Text waits for its font', 'Add font-display: swap to your fonts.'],
  'cache-insight': ['Returning visitors download everything again', 'Ask your web host to keep pictures, styles and scripts cached for longer.'],
  'third-parties-insight': ['Tools from other companies slow the page', 'Remove chat boxes, trackers and widgets you do not need.'],
  'legacy-javascript-insight': ['The page sends old-style code to new browsers', 'A developer can update the build settings.'],
  'dom-size-insight': ['The page is very large', 'Split it up, or remove sections nobody uses.'],
};
const METRICS = [
  ['largest-contentful-paint', 'Main content shows', 2500, 4000], ['first-contentful-paint', 'Something first shows', 1800, 3000],
  ['total-blocking-time', 'Time it is too busy to react', 200, 600], ['cumulative-layout-shift', 'Jumping while it loads', 0.1, 0.25],
];

// Reads Lighthouse's own result. `known` holds the ids XO already reported or passed itself.
export function readSpeed(result, { pageWasRead = true } = {}) {
  const audits = result?.audits;
  const score = result?.categories?.performance?.score;
  if (!audits || result.runtimeError?.code) throw new Error('Google could not open that page for its test.');
  const failed = (category) => (result.categories?.[category]?.auditRefs ?? []).map((r) => audits[r.id])
    .filter((a) => a && typeof a.score === 'number' && a.score < 0.9 && ['binary', 'numeric', 'metricSavings'].includes(a.scoreDisplayMode));
  const findings = [];
  const seen = new Set();
  const add = (audit, level) => {
    // XO saw the page itself, except that only Google sees what the web server says about hiding it.
    if (seen.has(audit.id) || (pageWasRead && SAME[audit.id] && audit.id !== 'is-crawlable')) return;
    seen.add(audit.id);
    const [title, why] = PLAIN[audit.id] ?? [tidy(audit.title), ''];
    findings.push({ level, id: `google-${audit.id}`, same: SAME[audit.id] ?? '', title: short(title, 140), why, fix: null, where: [] });
  };
  for (const a of failed('seo')) add(a, STOPS.has(a.id) ? 'stops' : 'important');
  const saves = (a) => Object.entries(a.metricSavings ?? {}).reduce((sum, [k, v]) => sum + (k === 'CLS' ? v * 5000 : v), 0);
  for (const a of failed('performance').filter((x) => x.scoreDisplayMode === 'metricSavings' && saves(x) > 0).sort((a, b) => saves(b) - saves(a)).slice(0, 4)) add(a, score < 0.5 ? 'important' : 'small');
  for (const a of failed('accessibility')) add(a, 'small');
  const metrics = METRICS.map(([id, name, fine, poor]) => {
    const a = audits[id];
    if (typeof a?.numericValue !== 'number') return null;
    return { name, value: tidy(a.displayValue), rating: a.numericValue <= fine ? 'good' : a.numericValue <= poor ? 'could be better' : 'slow' };
  }).filter(Boolean).map((m) => (m.name === 'Jumping while it loads' && m.rating === 'slow' ? { ...m, rating: 'a lot' } : m));
  return { score: typeof score === 'number' ? Math.round(score * 100) : null, metrics, findings: inOrder(findings) };
}
