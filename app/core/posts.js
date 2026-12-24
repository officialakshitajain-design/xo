// Instagram posts: caption rules, the plan, and the sentences that open them.

import { POLITE, TAIL } from './commands.js';
import { findWhen } from './when.js';

export const MAX_CAPTION = 2200;
export const MAX_TAGS = 5; // Instagram's limit since December 2025
const FIRST_LINES = 125; // about what people see before "more"
const TAG = /#[\p{L}\p{M}\p{N}_]+/gu;

export const STATES = { planned: 'Planned', scheduled: 'Scheduled in Instagram', queued: 'Scheduled by XO', posted: 'Posted' };

const tags = (text) => text.match(TAG) ?? [];
const count = (n) => n.toLocaleString('en-IN');

// Each rule with whether the caption follows it. Only `must` rules stop a post.
export function checkCaption(caption, keyword = '') {
  const text = String(caption ?? '').trim();
  const found = tags(text).length;
  const mentions = (text.match(/(?<![\w.])@[\w.]+/g) ?? []).length;
  const key = keyword.trim().toLowerCase();
  return [
    { must: true, ok: text.length <= MAX_CAPTION, text: `${count(text.length)} of ${count(MAX_CAPTION)} characters` },
    { must: true, ok: found <= MAX_TAGS, text: `${found} of ${MAX_TAGS} hashtags` },
    ...(mentions > 20 ? [{ must: true, ok: false, text: `${mentions} of 20 @names` }] : []),
    ...(key && text ? [{ must: false, ok: text.slice(0, FIRST_LINES).toLowerCase().includes(key), text: `"${keyword.trim()}" is near the start` }] : []),
  ];
}

// What the brain is asked. It gets only what the person typed for this caption.
export const captionRequest = ({ topic, keyword = '', details = '' }) => [
  { role: 'system', content: `You write Instagram captions that people find through search. Answer with the caption only: no introduction, no options, no quotation marks.
Rules:
- Write in English, in plain, natural words. Keep it under 900 characters.
- Put the main keyword in the first sentence, which must also make people want to read on. Use it again only where it sounds natural.
- Never invent facts, prices, offers, numbers, results or quotes. Use only what you are told.
- End with one simple question or request.
- Then a last line with 3 to ${MAX_TAGS} specific hashtags.` },
  { role: 'user', content: [`Topic: ${topic}`, keyword && `Main keyword: ${keyword}`, details && `Details: ${details}`].filter(Boolean).join('\n') },
];

// A brain can forget the rules, so the limits are applied here.
export function tidyCaption(reply) {
  let text = String(reply ?? '').trim().replace(/^```\w*\n?|\n?```$/g, '').replace(/^\**(?:caption|here(?:'s| is) [^\n:]{0,60})\**\s*:\**\s*/i, '').replace(/\*\*([^*\n]+)\*\*/g, '$1').trim();
  if (/^["“][\s\S]*["”]$/.test(text)) text = text.slice(1, -1).trim();
  let kept = 0;
  text = text.replace(TAG, (tag) => { kept += 1; return kept <= MAX_TAGS ? tag : ''; }).replace(/[ \t]+$/gm, '');
  if (text.length > MAX_CAPTION) text = text.slice(0, MAX_CAPTION).replace(/\s+\S*$/, '');
  return text.trim();
}

// Planned posts from the rows of the `memory` table, soonest first. `from` and `to` are optional dates.
// Posts without a time come last, and only when no range is asked for.
export function plannedPosts(rows, from = null, to = null) {
  const at = (r) => (r.when ? new Date(r.when).getTime() : Infinity);
  return rows
    .filter((r) => r.type === 'post' && r.state !== 'posted' && (!(from || to) || (r.when && (!from || at(r) >= +from) && (!to || at(r) < +to))))
    .sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)))
    .map(({ id, text, caption, when, state }) => ({ id, title: text, caption, when: when || null, state }));
}

const ELSEWHERE = /\b(?:whatsapp|youtube|linkedin|twitter|facebook|threads|tiktok|chatgpt|claude|gemini|email)\b/i;
const CAPTION = /^(?:write|make|create|suggest|draft|generate|give me|i need|build)\s+(?:me\s+)?(?:(?:an?|the|some|my)\s+)?(?:(?:good|nice|seo|instagram|insta|reel|post|short)\s+)*captions?(?:\s+(?:for|about|on)\s+(.+))?$/i;
const PLAN = /^(?:plan|schedule)\s+(?:(?:an?|my|the)\s+)?(?:new\s+)?(?:(?:instagram|insta)\s+)?(?:post|reel)\b\s*(.*)$/i;
const SHOW = /^(?:(?:show|list|open|see)\s+(?:me\s+)?|what are\s+)?my\s+(?:planned\s+|scheduled\s+|upcoming\s+)?(?:instagram\s+|insta\s+)?(?:posts|reels|content calendar|content plan)$|^what (?:posts|reels) (?:are|have i) planned$/i;
const ADS = /^(?:how are|how're|show(?: me)?|check|open|see)\s+my\s+(?:meta\s+|instagram\s+|insta\s+|facebook\s+)?(?:ads?|campaigns?)(?:\s+(?:doing|performing|going|results?))?$|^(?:my\s+)?(?:meta|instagram)\s+ads?$|^(?:run|make|create|start)\s+(?:an?\s+|some\s+)?(?:meta\s+|instagram\s+|insta\s+)?ads?(?:\s+(?:on|for)\s+(?:instagram|insta|meta))?$|^(?:boost|promote)\s+(?:an?|my)\s+(?:instagram\s+|insta\s+|last\s+|latest\s+)?(?:post|reel)$/i;

export function readPostCommand(input, now = new Date()) {
  const text = String(input).trim().replace(/[’‘]/g, "'").replace(POLITE, '').replace(TAIL, '').trim();
  if (ADS.test(text)) return { type: 'ads', write: false };
  if (SHOW.test(text)) return { type: 'post_list', write: false };
  if (ELSEWHERE.test(text)) return null;
  const caption = text.match(CAPTION);
  if (caption) return { type: 'post_draft', write: Boolean(caption[1]), draft: { text: (caption[1] ?? '').trim() } };
  const plan = text.match(PLAN);
  if (!plan) return null;
  const { date, rest } = findWhen(plan[1], now);
  const topic = (date ? rest : plan[1]).replace(/^(?:on instagram\s+)?(?:about|on|for|called|of)\s+/i, '').replace(/\s+(?:on|to)\s+(?:instagram|insta)$/i, '').replace(/[\s,]+(?:on|at|for)$/i, '').trim();
  return { type: 'post_draft', write: false, draft: { text: /^(?:on|at|for|about)?$/i.test(topic) ? '' : topic, when: date?.toISOString() ?? null } };
}
