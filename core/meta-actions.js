// The changes XO can make on Instagram and in Meta ads. Merged into the list in actions.js.
// None has an `always`: posting and anything about ad money must ask every time.
// `internal` keeps them from brains. Only the Posts screen suggests them.

import { money, readAmount } from './ads.js';
import { checkCaption } from './posts.js';

const DAYS = { 1: '1 day', 3: '3 days', 5: '5 days', 7: '7 days', 14: '14 days', 30: '30 days' };
const COUNTRIES = { IN: 'India', AE: 'United Arab Emirates', AU: 'Australia', CA: 'Canada', GB: 'United Kingdom', NP: 'Nepal', SG: 'Singapore', US: 'United States' };
const AGES = Object.fromEntries([18, 21, 25, 30, 35, 40, 45, 50, 55, 60, 65].map((n) => [n, n === 65 ? '65 and over' : String(n)]));

export function metaActions({ clean, need, toDate, showTime }) {
  const line = (v, max) => clean(v, max).replace(/\s*\n\s*/g, ' ');
  const number = (v, what) => { const id = String(v ?? ''); if (!/^\d{3,40}$/.test(id)) throw new Error(`${what} could not be found.`); return id; };
  const currency = (v) => { if (!/^[A-Z]{3}$/.test(v ?? '')) throw new Error('The currency of your ad account is missing.'); return v; };
  const pick = (options, v, usual) => (Object.hasOwn(options, v) ? String(v) : usual);
  const caption = (v) => {
    const text = clean(v, 5000);
    const wrong = checkCaption(text).find((r) => r.must && !r.ok);
    if (wrong) throw new Error(`Instagram does not allow this caption: ${wrong.text}.`);
    return text;
  };
  const per = (v) => (v === 'total' ? 'total' : 'day');
  const daysTo = (end, now) => Math.max(1, Math.ceil((new Date(end) - now) / 864e5));

  return {
    post_share: {
      about: 'Share a photo or video to Instagram.', args: {}, required: ['name'], internal: true, connector: 'instagram',
      check: (p) => ({ name: need(line(p.name, 120), 'The file'), caption: caption(p.caption) }),
      title: () => 'Share this to Instagram',
      fields: [{ key: 'caption', label: 'Caption to copy', long: true }],
      note: () => 'XO copies the caption and your device asks where to send the file. Choose Instagram and paste the caption. Nothing is public until you press Share there.',
    },
    instagram_post: {
      about: 'Post a reel to Instagram.', args: {}, required: ['account'], internal: true, connector: 'instagram',
      check: (p) => ({ account: number(p.account, 'Your Instagram account'), username: need(line(p.username, 60), 'Your Instagram name'), name: need(line(p.name, 120), 'The video'), caption: caption(p.caption) }),
      title: (p) => `Post this reel on @${p.username} now`,
      fields: [{ key: 'caption', label: 'Caption', long: true }],
      note: (p) => `${p.caption ? '' : 'It has no caption yet. '}The video is ${p.name}. Everyone who can see your account can see it. Keep XO open until it says Posted. To delete it later, use Instagram.`,
      done: 'Posted on Instagram',
    },
    ad_draft: {
      about: 'Prepare a paused ad.', args: {}, required: ['budget'], internal: true, connector: 'ads',
      check: (p) => {
        if (p.special === 'yes') throw new Error('Meta has special rules for these ads. Please make this one in Ads Manager.');
        const youngest = pick(AGES, p.youngest, '18');
        const oldest = pick(AGES, p.oldest, '65');
        if (Number(youngest) > Number(oldest)) throw new Error('The youngest age is above the oldest age.');
        return {
          account: number(p.account, 'Your ad account'), currency: currency(p.currency), page: number(p.page, 'Your Facebook Page'), instagram: number(p.instagram, 'Your Instagram account'), media: number(p.media, 'That post'),
          what: line(p.what, 80) || 'Instagram post', budget: readAmount(p.budget, p.currency), days: pick(DAYS, p.days, '5'), country: pick(COUNTRIES, p.country, 'IN'), youngest, oldest, special: 'no',
        };
      },
      title: (p) => `Prepare a paused ad for "${p.what}"`,
      fields: [
        { key: 'budget', label: 'Most it may spend in total', inputMode: 'decimal' }, { key: 'days', label: 'Runs for', options: DAYS }, { key: 'country', label: 'Shown in', options: COUNTRIES },
        { key: 'youngest', label: 'Youngest age', options: AGES }, { key: 'oldest', label: 'Oldest age', options: AGES },
        { key: 'special', label: 'Is it about jobs, housing, credit or politics?', options: { no: 'No', yes: 'Yes' } },
      ],
      note: (p) => `This spends nothing. After you start it, it can spend at most ${money(p.budget, p.currency)} in total. Tax may be added.`,
      done: 'The ad is ready and paused',
    },
    ad_start: {
      about: 'Start an ad.', args: {}, required: ['campaign'], internal: true, connector: 'ads',
      check: (p) => ({
        campaign: number(p.campaign, 'That ad'), adset: number(p.adset, 'That ad'), ads: need(String(p.ads ?? '').split(',').filter((id) => /^\d{3,40}$/.test(id)).join(','), 'The ad inside this campaign'),
        name: line(p.name, 120), currency: currency(p.currency), budget: readAmount(p.budget, p.currency), per: per(p.per), ends: toDate(p.ends, true),
      }),
      title: (p) => `Start "${p.name}" and spend ${p.per === 'total' ? `up to ${money(p.budget, p.currency)}` : `about ${money(p.budget, p.currency)} a day`}`,
      fields: [{ key: 'ends', label: 'Stops at', type: 'datetime-local' }],
      note: (p, now) => {
        if (new Date(p.ends) - now < 864e5) return 'Choose an end at least 24 hours from now.';
        const all = p.per === 'total' ? `It can spend at most ${money(p.budget, p.currency)} in total, counting anything it has already spent.` : `Until then that is about ${money(Number(p.budget) * daysTo(p.ends, now), p.currency)} in total. Meta may spend more on one day and less on another.`;
        return `This spends real money until ${showTime(p.ends)}. ${all} Tax may be added.`;
      },
      done: 'Started. Meta checks the ad before it shows',
    },
    ad_pause: {
      about: 'Pause an ad.', args: {}, required: ['campaign'], internal: true, connector: 'ads',
      check: (p) => ({ campaign: number(p.campaign, 'That ad'), name: line(p.name, 120) }),
      title: (p) => `Pause "${p.name}"`,
      fields: [],
      note: () => 'It stops showing and spending. You can start it again later.',
      done: 'Paused',
    },
    ad_budget: {
      about: 'Change the budget of an ad.', args: {}, required: ['campaign', 'budget'], internal: true, connector: 'ads',
      check: (p) => ({
        campaign: number(p.campaign, 'That ad'), holder: number(p.holder, 'That budget'), name: line(p.name, 120), currency: currency(p.currency),
        was: readAmount(p.was, p.currency), budget: readAmount(p.budget, p.currency), per: per(p.per), on: p.on === true,
      }),
      title: (p) => `Change the budget of "${p.name}"`,
      fields: [{ key: 'budget', label: 'New budget', inputMode: 'decimal' }],
      note: (p) => {
        const each = p.per === 'total' ? ' in total' : ' a day';
        const way = Number(p.budget) > Number(p.was) ? 'This raises it' : Number(p.budget) < Number(p.was) ? 'This lowers it' : 'This keeps it the same,';
        return `${way} from ${money(p.was, p.currency)} to ${money(p.budget, p.currency)}${each}. ${p.on ? 'The ad is running, so this changes what it spends from now on.' : 'The ad is paused, so nothing is spent yet.'} Tax may be added.`;
      },
      done: 'The budget is changed',
    },
  };
}
