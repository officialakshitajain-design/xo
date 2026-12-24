// Skills a person teaches XO in their own words: a name to say, and a list of
// ordinary requests. XO handles each step as if the person had typed it, so every
// step meets the same permission gate.

const MAX_STEPS = 10;
const tidy = (s) => String(s).replace(/’/g, "'").replace(/[“”]/g, '"').trim();
const clean = (s) => tidy(s).replace(/^["'\s]+|["'\s.!?।,]+$/g, '').replace(/\s+/g, ' ');

const DOES = "(?:show|tell|open|search|google|play|add|remind|set|whatsapp|message|send|call|ask|check|find|start|launch|take|read|give|translate|write|remember|calculate|look up|what(?:'s| is)|who is|how many|flip|roll|(?:the |my |today's )?(?:weather|tasks|date|time)\\b)";
const STARTS = new RegExp(`^${DOES}`, 'i');
const ENDS = /\s(?:kholo|khol do|batao|bata do|dikhao|dikha do|karo|kar do|chalao|bolo|bol do|lagao|laga do|bhejo|bhej do)$/i;
const JOIN = /(\s*\n\s*|\s*;\s*|\s*,\s*(?:(?:and|then|aur|phir)\s+)*|\s+(?:and then|aur phir|and|then|aur|phir)\s+)/i;

// Dictation leaves out commas: "show my tasks tell me the weather open Spotify".
// Requests that carry free text, such as a message, are never cut.
const FREE_TEXT = /^(?:whatsapp|message|send|text|call|ask|remind|set|add|search|google|look up|find|write|translate|remember|tell (?!me\b))/i;
const unrun = (step) => (FREE_TEXT.test(step) ? [step] : step.split(/\s+(?=(?:tell me|show (?:me|my)|open|play|remind me|add task|check the weather)\s)/i));

// "show my tasks, tell me the weather and open WhatsApp" has three steps, but
// "search Google for salt and pepper" has one.
export function splitSteps(text) {
  const parts = tidy(text).replace(/^(?:then|please|you should|do)\s+/i, '').split(JOIN);
  const steps = [];
  for (let i = 0; i < parts.length; i += 2) {
    const part = parts[i].trim();
    const joiner = parts[i - 1] ?? '';
    if (!part) continue;
    if (!steps.length || /[\n;]/.test(joiner) || STARTS.test(part) || (ENDS.test(part) && ENDS.test(steps.at(-1)))) steps.push(part);
    else steps[steps.length - 1] += joiner + part;
  }
  return steps.flatMap(unrun).map((s) => s.replace(/[\s.,!।]+$/, '')).filter(Boolean);
}

// Finds where the name ends. Spoken sentences have no commas, so the first
// word that starts a step counts too.
function splitName(text) {
  const quoted = text.match(/^(["'])(.+?)\1[\s,:]*(.*)$/s);
  if (quoted) return [quoted[2], quoted[3]];
  const mark = text.match(/^(.+?)\s*(?:[,:]|\s(?:then|you should|please|do)\s)\s*(.+)$/is);
  const verb = text.match(new RegExp(`^(\\S.*?)\\s+(${DOES}.*)$`, 'is'));
  const [first] = [mark, verb].filter(Boolean).sort((a, b) => a[1].length - b[1].length);
  return first ? [first[1], first[2]] : [text, ''];
}

const norm = (s) => clean(s).toLowerCase().replace(/^(?:hey |ok )?xo[\s,]+/, '').replace(/\s+(?:please|xo)$/, '');

export function findSkill(input, skills) {
  const said = norm(input);
  const short = said.replace(/^(?:start|run|do|begin)\s+/, '').replace(/^(?:my|the)\s+/, '');
  return skills.find((s) => norm(s.text) === said) ?? skills.find((s) => norm(s.text) === short) ?? null;
}

const draft = (name, steps, old) => ({ type: 'skill_draft', id: old?.id ?? null, name: clean(name), steps });

// Reads teaching, changing, listing and deleting. Returns null for anything else.
export function readSkill(input, skills = []) {
  const text = tidy(input).replace(/^(?:hey |ok )?xo[\s,]+/i, '').replace(/^please\s+/i, '');
  const named = (name) => findSkill(name, skills) ?? findSkill(`${clean(name)} routine`, skills);
  const teach = (name, rest) => { const old = findSkill(name, skills); return draft(old?.text ?? name, splitSteps(rest), old); };
  let m;

  if ((m = text.match(/^(?:when(?:ever)?|if|every time) i (?:say|type|tell you)\s+(.+)$/is))) return teach(...splitName(m[1]));
  if ((m = text.match(/^jab (?:main|mein|me)\s+(.+?)\s+(?:bolu|bolun|boloon|kahu|kahun|kahoon|likhu|likhun)\s*,?\s*(?:(?:to|toh|tab)\s+)?(.+)$/is))) return teach(m[1], m[2]);
  if ((m = text.match(/^(?:learn|teach (?:you|yourself)|add|create|make|save)?\s*(?:an?\s+)?(?:new\s+)?skill\s*(?:called|named)?\s*:?\s+(.+?)\s*:\s*(.+)$/is))) return teach(m[1], m[2]);
  if (/^(?:(?:can|could) (?:you|i|xo) )?(?:please )?(?:(?:learn|teach (?:you|xo)|add|create|make)\s+)?(?:an?\s+|some\s+)?(?:new\s+)?skills?\??$/i.test(text) && /learn|teach|add|create|make|new/i.test(text)) return draft('', []);
  if (/^(?:(?:show|list|see|what are)(?: me)?\s+)?(?:my|your|all|the)\s+skills\??$|^(?:what|which) skills (?:do you (?:have|know)|have you learn(?:ed|t))\??$/i.test(text)) return { type: 'skill_list' };

  if ((m = text.match(/^(?:change|edit|update)\s+(?:my\s+|the\s+)?(?:skill\s+)?(.+?)(?:\s+skill)?(?:\s+(?:to|so (?:it|that it))\s+(.+))?[.!?]*$/is))) {
    const old = named(m[1]);
    if (old) return draft(old.text, m[2] ? splitSteps(m[2]) : old.steps, old);
  }
  if ((m = text.match(/^add\s+(.+?)\s+to\s+(?:my\s+|the\s+)?(?:skill\s+)?(.+?)(?:\s+skill)?[.!?]*$/is))) {
    const old = named(m[2]);
    if (old) return draft(old.text, [...old.steps, ...splitSteps(m[1])], old);
  }
  if ((m = text.match(/^(?:delete|remove|forget)\s+(?:my\s+|the\s+)?(?:skill\s+)?(.+?)(?:\s+skill)?[.!?]*$/is))) {
    const old = named(m[1]);
    if (old) return { type: 'skill_delete', skill: old };
  }
  return null;
}

// Checks a skill before it is saved.
export function checkSkill({ id = null, name, steps }, skills = []) {
  const text = clean(name).slice(0, 60);
  if (!text) throw new Error('Give the skill a name. That is what you will say to start it.');
  if (readSkill(text, skills)) throw new Error('XO needs those words for managing skills. Choose another name.');
  const taken = findSkill(text, skills);
  if (taken && taken.id !== id) throw new Error(`You already have a skill called ${taken.text}. Choose another name, or change that one.`);
  const list = steps.map((s) => tidy(s).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').slice(0, 500).trim()).filter(Boolean);
  if (!list.length) throw new Error('Add at least one step.');
  if (list.length > MAX_STEPS) throw new Error(`A skill can have up to ${MAX_STEPS} steps.`);
  if (list.some((s) => norm(s) === norm(text))) throw new Error('A skill cannot start itself.');
  return { type: 'skill', text, steps: list };
}
