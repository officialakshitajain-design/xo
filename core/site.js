// Spots a request to check a website, and makes sure the address is a public one.

const HOST = '(?:[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]*[\\p{L}\\p{N}])?\\.)+\\p{L}{2,}';
const ADDRESS = new RegExp(`(?<![@\\p{L}\\p{N}.-])(?:https?://[^\\s"'<>]+|${HOST}(?::\\d+)?(?:[/?][^\\s"'<>]*)?)`, 'iu');
const START = /^(?:(?:hey|ok|okay|hi|please|xo|can you|could you|will you|i want (?:you )?to|help me(?: to)?|zara)\b[\s,:]*)*/iu;
const SITE = '(?:web\\s?sites?|web\\s?pages?|sites?|landing page|home\\s?page|portfolio|blog|online store)';
const VERB = '(?:audit|check|test|review|analy[sz]e|inspect|scan|rank|improve|optimi[sz]e)';
const DO = '(?:karo|kar do|kardo|kar|karna|kara do|karao|karwao|karwa do|करो|कर दो)';
const MINE = '(?:my|our|this|the|a|meri|mera|apni|hamari|मेरी)';
const LEAD = `^(?:(?:do|run|start)\\s+(?:an?\\s+)?)?(?:(?:full|quick|complete)\\s+)?`;

const ASKS = [
  new RegExp(`${LEAD}(?:seo|speed|website|site)?\\s*${VERB}\\b(?=.*\\b(?:${SITE}|seo)\\b)`, 'iu'),
  new RegExp(`${LEAD}(?:seo|website|site)?\\s*audit\\b(?=.*@@)`, 'iu'),
  new RegExp(`^(?:seo|rank)\\b(?=.*@@)`, 'iu'),
  new RegExp(`${LEAD}${VERB}\\b(?=.*@@.*\\b(?:seo|speed|google|ranking)\\b)`, 'iu'),
  new RegExp(`${LEAD}${VERB}\\s+(?:the\\s+)?(?:seo|speed|ranking)\\s+(?:of|for|on)\\s+@@`, 'iu'),
  new RegExp(`^(?:check|test|scan)\\s+https?@@$`, 'iu'),
  new RegExp(`^(?:make|get|help)\\s+(?:${MINE}\\s+)?(?:${SITE}|@@)\\s+(?:to\\s+)?(?:rank|show up|appear|come up)\\b`, 'iu'),
  new RegExp(`^(?:why (?:is|does|are)n['’]?t|why (?:is|does)|how (?:do|can|should) (?:i|we))\\b.*(?:\\bmy ${SITE}|@@).*\\b(?:google|rank|ranking|slow)\\b`, 'iu'),
  new RegExp(`^how (?:do|can|should) (?:i|we)\\s+(?:rank|audit|improve)\\s+(?:${MINE}\\s+)?(?:${SITE}|@@)`, 'iu'),
  new RegExp(`^(?:${MINE}\\s+)?(?:${SITE}|वेबसाइट|@@)(?:\\s+@@)?\\s+(?:ka|ki|ko|का|की|को)?\\s*(?:google\\s+(?:pe|par)\\s+)?(?:seo|speed|audit)?\\s*(?:check|audit|rank|test|improve|चेक)\\s+${DO}$`, 'iu'),
];

const PHRASE = /\brank(?:ing)?\b.*?\s(?:for|when (?:people|someone) search(?:es)?(?: for)?)\s+["“]?(.+?)["”]?$/iu;

// Returns { address, phrase } or null. The address is what was typed, not checked yet.
export function readSiteCheck(input) {
  const text = String(input).replace(/\s+/g, ' ').trim().replace(START, '').replace(/[\s.!?।]+$/u, '').replace(/\s+(?:for me|please|on google for me)$/iu, '');
  if (!text || text.length > 600) return null;
  const address = text.match(ADDRESS)?.[0].replace(/[),;:!?.]+$/, '') ?? '';
  const plain = address ? text.replace(address, /^https?:/i.test(address) ? 'https@@' : '@@') : text;
  const loose = plain.replace('https@@', '@@');
  if (!ASKS.some((re) => re.test(plain) || re.test(loose))) return null;
  const phrase = loose.match(PHRASE)?.[1] ?? '';
  return { address, phrase: /@@/.test(phrase) ? '' : phrase.replace(/\s+on google$/i, '').slice(0, 80) };
}

const TRACKING = /^(?:utm_.*|fbclid|gclid|igshid|msclkid)$/i;

// Gives a clean public address, or throws a sentence the person can act on.
export function checkAddress(typed) {
  const text = String(typed ?? '').trim();
  if (!text) throw new Error('Type the website\'s address first, like example.com.');
  let url;
  try { url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`); } catch { throw new Error('That does not look like a web address. Try one like example.com.'); }
  if (!/^https?:$/.test(url.protocol)) throw new Error('XO can only check addresses that start with http or https.');
  if (url.username || url.password) throw new Error('That address has a password in it, so XO will not send it. Remove the part before the @.');
  const host = url.hostname.replace(/\.$/, '');
  if (!host.includes('.') || /^[\d.]+$|[[\]:]/.test(host) || /\.(?:local|localhost|internal|intranet|lan|home|corp|test|invalid|onion|arpa)$/i.test(host)) throw new Error('That is not a public website address, so XO cannot check it online.');
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
  return url.href;
}

// Does a robots.txt pattern match? `*` is any text and `$` at the end means "ends here".
function matches(pattern, path) {
  const whole = pattern.endsWith('$');
  const parts = (whole ? pattern.slice(0, -1) : pattern).split('*');
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (const part of parts.slice(1, -1)) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  if (parts.length === 1) return !whole || path.length === at;
  const last = parts.at(-1);
  return whole ? path.length - last.length >= at && path.endsWith(last) : path.indexOf(last, at) >= 0;
}

// Reads robots.txt the way Google describes it: Googlebot's own group if there is one,
// otherwise the group for everyone. The longest matching rule wins, and a tie allows.
export function readRobots(text, address) {
  const url = new URL(address);
  const path = url.pathname + url.search;
  const groups = [];
  const sitemaps = [];
  let group = null;
  let naming = false;
  for (const line of String(text).slice(0, 500000).split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === 'sitemap') { sitemaps.push(m[2]); continue; }
    if (key === 'user-agent') {
      if (!naming) { group = { agents: [], rules: [] }; groups.push(group); }
      group.agents.push(m[2].toLowerCase());
      naming = true;
    } else {
      naming = false;
      if (group && /^(?:dis)?allow$/.test(key) && m[2]) group.rules.push({ allow: key === 'allow', pattern: m[2] });
    }
  }
  const named = groups.filter((g) => g.agents.includes('googlebot'));
  const rules = (named.length ? named : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);
  const hit = rules.filter((r) => matches(r.pattern, path)).sort((a, b) => b.pattern.length - a.pattern.length || b.allow - a.allow)[0];
  return { blocked: Boolean(hit && !hit.allow), rule: hit && !hit.allow ? hit.pattern : '', sitemaps };
}

export const looksLikeRobots = (text) => /^\s*(?:user-agent|disallow|allow|sitemap)\s*:/im.test(text);
