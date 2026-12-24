// What XO may do in the browser. No browser calls here, so every rule can be tested.
// The add-on enforces these itself. Neither XO's page, a brain nor a website can switch them off.

const MONEY_SITE = [
  /(^|\.)bank(\.in)?$/, /bank/, /(^|\.)(sbi|onlinesbi|pnb|bobibanking|hdfc|icici|kotak|axis)\./,
  /(^|\.)(paypal|paytm|phonepe|razorpay|billdesk|ccavenue|payu|payumoney|cashfree|stripe|wise|cred|mobikwik|bhimupi|npci)\./,
  /(^|\.)(pay|payments?|checkout|wallet|secure-?pay)\./,
  /(^|\.)(zerodha|groww|upstox|angelone|binance|coinbase|coindcx|wazirx|gemini)\.(com|in)$/,
];
const ACCOUNT_SITE = /^(accounts|myaccount|passwords|login|signin|auth|sso|appleid|account)\./;
// Google's rules on AI tools cover these, so a brain never reads them through XO.
const NO_BRAIN_SITE = /^(mail|docs|drive|calendar|contacts|keep|chat|meet|sheets|slides|photos)\.google\.com$/;

export function readAddress(address) {
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(address) ? address : `https://${address}`); } catch { throw new Error('That web address does not look right.'); }
  if (!/^https?:$/.test(url.protocol)) throw new Error('XO only opens ordinary web pages.');
  if (url.username || url.password) throw new Error('XO does not open addresses with a sign-in inside them.');
  return url;
}

// Why XO stays away from a site completely, or ''.
export function offLimits(host, withBrain = false) {
  const h = host.toLowerCase().replace(/\.$/, '');
  if (h !== 'gemini.google.com' && MONEY_SITE.some((re) => re.test(h))) return `${h} looks like a bank, payment or trading site. XO stays away from those.`;
  if (ACCOUNT_SITE.test(h)) return `${h} is for signing in or account settings. Please do that part yourself.`;
  if (withBrain && NO_BRAIN_SITE.test(h)) return `XO does not let an AI brain read ${h}.`;
  return '';
}

// One site, with and without www. Other parts of the same company's address are asked about separately.
export function sitePatterns(host) {
  const bare = host.replace(/^www\./, '');
  return bare.includes('.') && !/^[\d.]+$/.test(bare) ? [`*://${bare}/*`, `*://www.${bare}/*`] : [`*://${bare}/*`];
}
export const siteName = (host) => host.replace(/^www\./, '');

const NEVER = /\b(pay|pay now|pay with|proceed to pay|transfer|send money|withdraw|deposit|add card)\b|भुगतान/i;
const SPENDS = /\b(buy|order|purchase|checkout|check out|subscribe|upgrade|book|donate|bid|cart|bag)\b|खरीद/i;
const REMOVES = /\b(delete|remove|erase|clear|discard|deactivate|close account|cancel|unfollow|block|leave)\b|हटा|मिटा/i;
const RISKY_LINK = /\b(send|post|publish|share|reply|submit|confirm|approve|accept|agree|save|apply|follow|like|log ?out|sign ?out|unsubscribe|revoke|reset|enable|disable|turn (on|off)|download|install)\b|भेज/i;
const RISKY_ADDRESS = /(delete|remove|log-?out|sign-?out|unsubscribe|deactivate|cancel|checkout|purchase|confirm|approve|revoke|payment)/i;

// Decides about one press or one entry. `facts` come from the page itself, so anything
// not clearly harmless is asked about. Returns { go }, { ask: reason } or { no: reason }.
export function judge(what, facts) {
  if (facts.secret) return { no: 'That box is for a password, code or card number. XO never fills those in.' };
  if (facts.signIn) return { no: 'That is part of a sign-in form. Please sign in yourself, then ask XO again.' };
  if (what === 'type' || what === 'choose') return facts.disabled ? { no: 'That box cannot be changed right now.' } : { go: true };

  const label = facts.label || '';
  if (NEVER.test(label)) return { no: `"${label}" looks like it moves money. XO never does that.` };
  if (facts.disabled) return { no: `"${label}" cannot be pressed right now.` };
  if (SPENDS.test(label) && !(facts.link && /^(orders?|my orders|your orders|books?|cart|bag)$/i.test(label))) return { ask: 'This may buy or book something.' };
  if (REMOVES.test(label)) return { ask: 'This may remove or cancel something.' };
  if (facts.link && !facts.download && !RISKY_LINK.test(label) && !RISKY_ADDRESS.test(facts.path || '')) return { go: true };
  if (facts.search) return { go: true };
  // Only a press can just open a menu. Enter in the same box, or a button that sends the form, does more.
  if (what === 'click' && facts.opens && (!facts.submit || facts.kind === 'tick') && !RISKY_LINK.test(label)) return { go: true };
  if (facts.sends?.length || facts.submit) return { ask: 'This sends what is filled in on the page.' };
  return { ask: 'XO cannot tell what this will do.' };
}
