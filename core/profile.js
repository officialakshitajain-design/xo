// The Instagram profile check: understands the request, reads what a screenshot says, and judges only what was seen.
// Where each rule comes from is in docs/profile-check.md. Nothing here guesses at reach or growth.

export const MAX_BIO = 150;
const GRID = 9; // three full rows, about what a first visit shows
const TAGS = 5;
const USER = '[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?';
const count = (n) => n.toLocaleString('en-IN');
const plural = (n, one, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
const short = (s, n) => { const all = [...String(s)]; return all.length > n ? `${all.slice(0, n - 1).join('')}…` : all.join(''); };

// ---------- understanding the request ----------

const INSTA = '(?:instagram|insta|ig|इंस्टाग्राम|इन्स्टाग्राम|इंस्टा|इन्स्टा)';
const PAGE = '(?:profile|account|page|handle|bio|प्रोफाइल|प्रोफ़ाइल|अकाउंट|पेज|बायो)';
const VERB = '(?:audit(?:ing)?|review(?:ing)?|check(?:ing)?|analy[sz](?:e|ing)|critique|rate|judge|inspect|evaluate|improve|fix|feedback|how(?:\'s| is)|wrong with|ऑडिट|रिव्यू|चेक|जांच|जाँच|सुधार)';
const LINK = /(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([a-z0-9._]{1,30})\/?(?:\?\S*)?(?=$|[\s,.!?])/iu;
const OTHER = /\b(?:reels?|videos?|posts?|captions?|ads?|campaigns?|messages?|dms?|notifications?|stor(?:y|ies)|comments?|graphics?|posters?|website|youtube|linkedin|facebook|twitter|tiktok|threads|whatsapp|bank|gmail|email|password)\b/iu;
const LATER = /^(?:please\s+)?(?:remind|whatsapp|message|text|tell|ask|email|mail|call|schedule|write|open|remember|add|when|every|search|google|kal)\b|\b(?:yaad dila|reminder|login|log in|hacked)/iu;
const has = (part, text) => new RegExp(`(?<![\\p{L}\\p{M}])${part}(?![\\p{L}\\p{M}])`, 'iu').test(text);
const NOT_NAMES = /^(?:p|reel|reels|explore|stories|accounts|direct|about|legal|developer)$/i;

// Returns { username, mine } or null. `username` is empty when none was named.
export function readProfileCheck(input) {
  const text = String(input ?? '').replace(/\s+/g, ' ').trim();
  if (!text || text.length > 300 || LATER.test(text) || !has(VERB, text)) return null;
  const link = text.match(LINK)?.[1] ?? '';
  if (link && NOT_NAMES.test(link)) return null;
  const at = text.match(new RegExp(`(?<![\\w.])@(${USER})(?![\\w@])`, 'iu'))?.[1] ?? '';
  const rest = text.replace(LINK, ' ').replace(/@[\w.]+/g, ' ');
  const insta = Boolean(link) || has(INSTA, rest);
  if (!insta && !(at && has(PAGE, rest))) return null;
  if (OTHER.test(rest)) return null;
  // "natgeo on instagram", "natgeo's instagram", "the instagram profile natgeo" name a profile without an @.
  const plain = rest.match(new RegExp(`${VERB}\\s+(${USER})(?:'s|’s)?\\s+(?:on\\s+|ka\\s+|ki\\s+)?${INSTA}(?![\\p{L}])`, 'iu'))?.[1]
    ?? rest.match(new RegExp(`${INSTA}\\s+(?:profile|account|page|handle)\\s+(?:of\\s+|for\\s+|called\\s+|named\\s+)?(${USER})`, 'iu'))?.[1] ?? '';
  // Hinglish: "zomato ka insta profile audit karo".
  const hindi = rest.match(new RegExp(`(?:^|\\s)(${USER})\\s+(?:ka|ki|ke)\\s+${INSTA}(?![\\p{L}])`, 'iu'))?.[1] ?? '';
  const word = new RegExp(`^${VERB}$|^(?:karo|karna|uska|iska|sab|kisi)$|${/^(?:my|our|the|this|that|an?|any|some|your|his|her|their|its|me|on|of|for|out|please|now|and|with|in|to|using|from|whole|full|complete|public|brand|other|profile|account|page|handle|bio|instagram|insta|ig|karo|kar|karna|kardo|do|ka|ki|ko|meri|mera|mere|apna|apni|xo)$/.source}`, 'iu');
  const guess = [hindi, plain].find((w) => w && !word.test(w)) ?? '';
  const username = (link || at || guess).toLowerCase();
  if (!username && !has(PAGE, rest) && !new RegExp(`(?:audit(?:ing)?|review(?:ing)?|analy[sz](?:e|ing)|critique|ऑडिट)`, 'iu').test(rest)) return null;
  return { username, mine: !username && /(?<![\p{L}\p{M}])(?:my|our|mera|meri|mere|apna|apni|मेरा|मेरी|मेरे|अपना|अपनी)(?![\p{L}\p{M}])/iu.test(rest) };
}

export function cleanUsername(typed) {
  const text = String(typed ?? '').trim();
  const name = (text.match(LINK)?.[1] ?? text.replace(/^@/, '')).toLowerCase();
  return new RegExp(`^${USER}$`).test(name) && !name.includes('..') ? name : '';
}

// ---------- numbers ----------

const TIMES = { '': 1, k: 1e3, m: 1e6, b: 1e9, l: 1e5, lakh: 1e5, lakhs: 1e5, cr: 1e7, crore: 1e7, crores: 1e7, thousand: 1e3, million: 1e6 };
const NUMBER = /^(\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d+)?)\s*([a-z]*)$/i;

// "12.4K", "1,234" or "2 lakh". Returns null when it is not a number.
export function readCount(text) {
  const m = String(text ?? '').trim().match(NUMBER);
  const times = m && TIMES[m[2].toLowerCase()];
  return times ? Math.round(Number(m[1].replace(/,/g, '')) * times) : null;
}

// ---------- reading a screenshot ----------

const LABELS = { posts: /^posts?$/i, followers: /^followers?$/i, following: /^following$/i };
const STOP = /^(?:follow(?:ing)?(?: back)?|follow message.*|following message.*|message|edit profile.*|share profile.*|professional dashboard.*|contact|email|call|view shop|subscribe|get tickets|book now|directions|followed by.*|see translation|highlights?|new|insights.*|ad tools.*|threads)\b/i;
const DOMAIN = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:com|in|co|org|net|me|io|ai|app|shop|store|link|ee|bio|page|site|online|studio|art|blog|info|dev|ly|gl|be|uk|us|to|so)(?:\/[^\s]*)?/i;
const middle = (b) => (b.x0 + b.x1) / 2;

// `lines` is [{ words: [{ text, x0, y0, x1, y1, sure }] }] from top to bottom.
// What was not seen stays '' or null, so it is never reported as missing.
export function readScreen(lines, named = '') {
  // The reader gives loose words, so they are put back into rows by their place.
  const loose = lines.flatMap((l) => l.words).filter((w) => w.sure >= 45 && (/[\p{L}\p{N}@&]/u.test(w.text) || (w.sure >= 70 && /^[|•·–-]$/.test(w.text)))).sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1);
  const groups = [];
  for (const w of loose) {
    const row = groups.findLast((g) => { const y = (w.y0 + w.y1) / 2; return y > g[0].y0 && y < g[0].y1; });
    if (row) row.push(w); else groups.push([w]);
  }
  const rows = groups.map((g) => {
    const kept = g.sort((a, b) => a.x0 - b.x0);
    // A lone "I" at the start is often read as a line.
    const text = kept.map((w) => w.text).join(' ').replace(/^\|(?= \p{Ll})/u, 'I').replace(/^[^\p{L}\p{N}@#]+/u, '').trim();
    const noise = text.length < 4 && kept.every((w) => w.sure < 75); // usually a small picture or an emoji
    return { words: kept, text: noise ? '' : text, y0: Math.min(...kept.map((w) => w.y0)), y1: Math.max(...kept.map((w) => w.y1)), x0: kept[0].x0 };
  }).filter((r) => r && r.text).sort((a, b) => a.y0 - b.y0);
  const all = rows.flatMap((r) => r.words);
  const facts = { username: named, name: '', bio: '', link: '', posts: null, followers: null, following: null, isPrivate: false, own: false };

  // The three counts: the number stands left of its label, or above it.
  const places = {};
  for (const [key, re] of Object.entries(LABELS)) {
    for (const label of all.filter((w) => re.test(w.text.replace(/[^\p{L}]/gu, '')))) {
      const high = label.y1 - label.y0;
      const near = all.map((w, i) => {
        const next = all[i + 1];
        const value = readCount(w.text.replace(/[^\d.,a-z]/gi, '')) ?? null;
        const joined = value !== null && next && next !== label && /^(?:lakhs?|crores?|million|thousand)$/i.test(next.text) ? readCount(`${w.text} ${next.text}`) : null;
        if (value === null) return null;
        const beside = Math.abs((w.y0 + w.y1 - label.y0 - label.y1) / 2) < high && w.x1 <= label.x0 + 2 && label.x0 - (joined === null ? w.x1 : next.x1) < high * 1.6;
        const above = w.y1 <= label.y0 + high * 0.4 && label.y0 - w.y1 < high * 2 && Math.abs(middle(w) - middle(label)) < high * 3.5;
        return beside || above ? { value: joined ?? value, away: beside ? 0 : Math.abs(middle(w) - middle(label)), top: Math.min(w.y0, label.y0) } : null;
      }).filter(Boolean).sort((a, b) => a.away - b.away)[0];
      if (near && facts[key] === null) { facts[key] = near.value; places[key] = { label, top: near.top }; }
    }
  }
  const labels = Object.values(places);
  if (labels.length < 2) return { ...facts, found: false };
  const top = Math.min(...labels.map((p) => p.top));
  const bottom = Math.max(...labels.map((p) => p.label.y1));

  const before = rows.filter((r) => r.y1 <= top + 4);
  const after = rows.filter((r) => r.y0 >= bottom - 4);
  if (!named) {
    const one = before.flatMap((r) => r.words).map((w) => w.text.replace(/^[^a-z0-9_]+|[^a-z0-9_]+$/g, '')).find((t) => t.length > 2 && /[a-z]/.test(t) && cleanUsername(t) === t && !/^(?:follow|following|message|edit|profile|am|pm|lte|wifi|sim)$/.test(t));
    facts.username = one ?? '';
  }
  const last = before.at(-1);
  const isName = (r) => r && !STOP.test(r.text) && !/\b(?:follow|following|message|edit profile)\b/i.test(r.text) && (cleanUsername(r.text) !== facts.username || before.indexOf(r) > before.findIndex((x) => cleanUsername(x.text) === facts.username)) && !/^\d{1,2}[:.]\d\d/.test(r.text) && /\p{L}{2}/u.test(r.text);
  // Newer phone screens put the name above the counts, beside the picture. Others put it below them.
  const beside = isName(last) && last.x0 > Math.min(...labels.map((p) => p.label.x0)) - (last.y1 - last.y0) * 5 && top - last.y1 < (last.y1 - last.y0) * 3;
  if (beside) facts.name = last.text;
  const about = [];
  let below = bottom;
  for (const r of after) {
    if (/^this account is private/i.test(r.text)) { facts.isPrivate = true; break; }
    if (STOP.test(r.text) || r.y0 - below > (r.y1 - r.y0) * 5) break;
    below = r.y1;
    about.push(r.text);
  }
  if (!facts.name && about.length) facts.name = about.shift();
  const at = about.findLastIndex((t) => DOMAIN.test(t) && !/\S@\S/.test(t));
  if (at >= 0) { about.length = at + 1; facts.link = about[at].match(DOMAIN)[0]; const left = about[at].replace(DOMAIN, '').replace(/\s*(?:and|\+)\s*\d+\s*(?:more|others?)?.*$/i, '').replace(/^\W+|\W+$/g, ''); about.splice(at, 1, ...(left.length > 3 ? [left] : [])); }
  facts.bio = about.join('\n');
  facts.isPrivate ||= rows.some((r) => /this (?:account|profile) is private/i.test(r.text));
  facts.own = rows.some((r) => /edit profile|professional dashboard/i.test(r.text));
  return { ...facts, found: true };
}

// ---------- judging ----------

// Words that ask for something wherever they stand, and words that do so only at the start of a sentence ("click the link", not "one click").
const ASK = /\b(?:dm|contact|whatsapp|enquir\w+|inquir\w+|subscribe|sign up|e-?mail|link in bio|order (?:now|here|on|at|from)|shop (?:now|here|our|the)|book (?:now|here|a|an|your|on)|call (?:now|us|me)|(?:join|follow|message|visit) (?:us|me|for|our|my|the|to))\b|👇|⬇|👉|🔗|\+?\d[\d\s-]{8,}\d|(?:^|[.!?|•·,:\n]\s*)(?:shop|buy|order|book|message|call|mail|join|download|watch|listen|read|learn|visit|get|grab|try|apply|register|follow|click|tap|see|explore|discover|submit|tag|donate)\b(?! (?:lover|worm|shop|club)\b)/iu;
const plain = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
const words = (s) => String(s ?? '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const ORDER = { stops: 0, important: 1, small: 2 };
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const DAY = 864e5;

// facts: what was read or typed. `about` is what the person says the profile is for. `media` comes only from Meta.
export function auditProfile(facts, now = Date.now()) {
  const findings = [];
  const good = [];
  const unchecked = [];
  const { username = '', name = '', bio = '', link = '', posts = null, followers = null, following = null, about = '', media = null, lastPost = null } = facts;
  const add = (level, id, title, why, how, code = '') => findings.push({ level, id, title, why, where: [], fix: how && { how, code, draft: Boolean(code) } });
  const size = [...bio].length;
  const topic = words(about).filter((w) => w.length > 2 && !/^(?:and|the|for|from|with|who|that)$/.test(w));
  const inside = (text) => topic.filter((t) => words(text).some((w) => w === t || (t.length > 4 && (w.startsWith(t.slice(0, -1)) || (w.length > 4 && t.startsWith(w))))));

  if (facts.isPrivate) add('stops', 'private', 'The account is private', 'Instagram recommends only public accounts, so nobody new can find these posts.', 'If you want to be found, open Settings, Account privacy, and turn off Private account.');

  // The name. Instagram says the username and name are the best chance of appearing in search.
  if (!name && !username) unchecked.push('The name and username, because I could not read them.');
  else if (!name) unchecked.push('The name shown in bold on the profile, because I could not read it.');
  else if (topic.length) {
    const found = inside(`${name} ${username.replace(/[._]/g, ' ')}`);
    if (found.length || topic.some((t) => t.length > 3 && plain(username).includes(t))) good.push(`The name or username says what the profile is about: "${short(name, 40)}".`);
    else add('important', 'name', `The name "${short(name, 40)}" does not say what you do`, 'Instagram says the username and name are your best chance of showing up in a search.', 'Add what people would search for to the name, not only to the bio.', nameDraft(name, about));
  } else if (plain(name) && (plain(username).includes(plain(name)) || plain(name) === plain(username))) {
    if (followers >= 1e6) good.push(`The name "${short(name, 40)}" is the one people already know, which suits a very big account.`);
    else add('important', 'name', `The name "${short(name, 40)}" only repeats the username`, 'Instagram says the username and name are your best chance of showing up in a search, so this wastes one of the two.', `Add what people would search for, such as "${short(name, 24)} | Wedding photographer".`);
  } else good.push(`The name "${short(name, 40)}" adds something to the username.`);

  if (username && (/\d{3,}/.test(username) || (username.match(/[._]/g) ?? []).length > 2 || /[._]{2}/.test(username))) add('small', 'username', `The username "${username}" is hard to say aloud`, 'Long numbers, and many dots or underscores, are easy to mistype.', 'If a simpler one is free, change it. Old links and tags to the old name can stop working, so tell people.');

  // The bio.
  // An empty box on a form the person fills in is unknown. On a screenshot, or from Meta, it means nothing was there.
  if (!size && facts.typed) unchecked.push('The bio, because it is not filled in.');
  else if (!size) add('important', 'bio-empty', 'I see no bio', 'A visitor cannot tell what the profile is about, and Instagram search uses the words in a bio.', 'Say who it is for and what they get, then one thing to do.', about ? bioDraft(facts) : '');
  else {
    if (topic.length) {
      const missing = topic.filter((t) => !inside(bio).includes(t));
      if (missing.length === topic.length) add('important', 'bio-topic', 'The bio does not say what the profile is about', `None of these words are in it: ${topic.join(', ')}. Instagram says to put keywords about what you do in the bio.`, 'Start the bio with it.', bioDraft(facts));
      else good.push(`The bio mentions ${inside(bio).join(', ')}.`);
    } else unchecked.push('Whether the bio uses the words people search for. Tell me above what the profile is about, and I will check.');
    if (size > MAX_BIO) add('small', 'bio-long', `The bio I read has ${size} characters, and Instagram allows ${MAX_BIO}`, 'I may have read something extra.', 'Correct it below, and I will check again.');
    else if (size < 40) add('small', 'bio-short', `The bio uses ${size} of ${MAX_BIO} characters`, 'There is room to say who it is for and what they get.', 'Add one plain line about what a follower gets here.');
    else good.push(`The bio uses ${size} of ${MAX_BIO} characters.`);
    if (!ASK.test(bio)) add('small', 'bio-ask', 'The bio does not ask the visitor to do anything', 'People who like the profile are not told the next step.', link ? 'End with one short line that says what is behind the link.' : 'End with one short line, such as "Message me to book".');
    else good.push('The bio tells visitors what to do next.');
    if ((bio.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 2) add('small', 'bio-tags', 'The bio is full of hashtags', 'Each one leads people away from your profile.', 'Keep one, or use plain words.');
  }

  if (link) good.push(`There is a link: ${short(link, 60)}.`);
  else if (facts.typed) unchecked.push('The link, because it is not filled in.');
  else add('important', 'link', 'I see no link', 'The link is what takes people from the profile to your shop, form or website.', 'Add one in Edit profile, Links. If you have no website, a WhatsApp link (wa.me/ and your number) is free.');

  // The numbers.
  if (posts !== null) {
    if (posts < GRID) add('important', 'posts-few', `There ${posts === 1 ? 'is' : 'are'} only ${plural(posts, 'post')}`, 'A new visitor sees a half-empty page and has little to judge by.', `Fill the first ${GRID} places with your best work before you invite people.`);
    else good.push(`There are ${count(posts)} posts, enough to fill the first screen.`);
  }
  if (following !== null && following >= 7000) add('important', 'following', `It follows ${count(following)} accounts, and Instagram's limit is 7,500`, 'Soon it cannot follow anyone else.', 'Unfollow accounts you no longer look at, a few each day.');

  let last = lastPost;
  if (media?.length) {
    const dates = media.map((m) => new Date(m.at).getTime()).filter(Number.isFinite).sort((a, b) => b - a);
    if (dates.length) last = Math.floor((now - Math.max(...dates)) / DAY);
    judgePosts(media, { add, good, unchecked, followers, dates });
  } else unchecked.push('Reach, likes, saves and how often you post. A picture of the profile does not show them. Instagram shows yours in Professional dashboard.');
  if (last !== null) {
    if (last > 30) add('important', 'quiet', `Nothing new for ${plural(last, 'day')}`, 'A visitor may think nobody is here any more.', 'Post one thing this week. If you are on a break, say in the bio when you are back.');
    else good.push(last < 1 ? 'The newest post is from today.' : `The newest post is ${plural(last, 'day')} old.`);
  }
  unchecked.push('The look of the photo, covers and highlights. I read words, not style.');
  findings.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  return { findings, good, unchecked };
}

// Only facts Meta gave about the newest posts. Comparisons are with the profile's own posts, never with a made-up standard.
function judgePosts(media, { add, good, unchecked, followers, dates }) {
  const n = media.length;
  const bare = media.filter((m) => words(m.caption.replace(/#[\p{L}\p{N}_]+/gu, '')).length < 4);
  if (bare.length > n / 3) add('important', 'captions', `${bare.length} of the last ${n} posts have almost no caption`, 'Instagram says to put keywords in the caption, because search uses them.', 'Write one or two plain sentences that say what the post shows.');
  else good.push(`${n - bare.length} of the last ${n} posts have a real caption.`);
  const stuffed = media.filter((m) => (m.caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > TAGS);
  if (stuffed.length) add('small', 'tags', `${stuffed.length} of the last ${n} posts have more than ${TAGS} hashtags`, `Instagram has allowed ${TAGS} since December 2025.`, 'Pick the few that describe the post exactly.');
  if (dates.length > 3) {
    const gaps = dates.slice(1).map((d, i) => (dates[i] - d) / DAY);
    const longest = Math.max(...gaps);
    if (longest > 21) add('small', 'gaps', `There was a break of ${Math.round(longest)} days between two of the last ${n} posts`, `The middle gap is ${median(gaps).toFixed(1)} days.`, 'Choose a pace you can keep, and plan posts on XO\'s Posts screen.');
    else good.push(`The last ${n} posts came about every ${Math.max(0.1, median(gaps)).toFixed(1)} days, with no long break.`);
  }
  const liked = media.filter((m) => m.likes !== null);
  if (liked.length < 4) { unchecked.push('Likes, because this account hides them or has too few posts.'); return; }
  const usual = median(liked.map((m) => m.likes + (m.comments ?? 0)));
  good.push(`A usual post gets ${count(Math.round(usual))} likes and comments${followers ? `, ${((usual / followers) * 100).toFixed(2)}% of the followers` : ''}. This is a measurement, not a grade.`);
  const best = liked.toSorted((a, b) => b.likes + (b.comments ?? 0) - a.likes - (a.comments ?? 0))[0];
  const times = (best.likes + (best.comments ?? 0)) / Math.max(1, usual);
  if (times >= 2) add('small', 'best', `One post did ${times.toFixed(1)} times better than usual`, `It is the ${best.kind} "${short(best.caption.replace(/\s+/g, ' ').trim() || 'without a caption', 70)}".`, 'Make the next one on the same subject, and see if it happens again.');
}

const room = 30;
// Drafts use only the person's own words.
const nameDraft = (name, about) => { const first = short(name.split(/\s*[|•·–-]\s*/)[0], room); const job = about.trim().replace(/^./, (c) => c.toUpperCase()); return `${first} | ${short(job, 40)}`; };
function bioDraft({ about = '', bio = '', link = '' }) {
  const start = about.trim().replace(/^./, (c) => c.toUpperCase());
  const old = bio.replace(/\s*\n\s*/g, '\n').trim();
  const end = link ? 'More at the link' : 'Message me to know more';
  const whole = [start, old, !ASK.test(old) && end].filter(Boolean).join('\n');
  return [...whole].length <= MAX_BIO ? whole : [start, end].join('\n').slice(0, MAX_BIO);
}

export const summary = (findings) => {
  if (!findings.length) return 'I found nothing to fix in what I could see.';
  const some = (level, one, many) => { const n = findings.filter((f) => f.level === level).length; return n ? `${n} ${n === 1 ? one : many}` : ''; };
  return `Found: ${[some('stops', 'thing that stops new people', 'things that stop new people'), some('important', 'important thing', 'important things'), some('small', 'small thing', 'small things')].filter(Boolean).join(', ')}.`;
};
