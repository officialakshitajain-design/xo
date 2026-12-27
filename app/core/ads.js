// XO must never cost money, so ads are switched off here. The gate refuses these actions and the
// Posts screen leaves ads out. The rest of this file stays for a person who turns it on in the code.
export const ADS_ON = false;
export const ADS_OFF = 'Ads cost money, so I keep them switched off.';
const SPENDING = ['ad_draft', 'ad_start', 'ad_budget'];
export const isSpending = (kind) => !ADS_ON && SPENDING.includes(kind);

// Meta ads: money, what a campaign looks like, and the exact settings of a new ad.
// Meta counts budgets in the smallest coin (paise), but spending in whole money (rupees).

const NO_COINS = ['CLP', 'COP', 'CRC', 'HUF', 'IDR', 'ISK', 'JPY', 'KRW', 'PYG', 'TWD', 'VND'];
const coins = (currency) => (NO_COINS.includes(currency) ? 1 : 100);
export const toCoins = (amount, currency) => Math.round(Number(amount) * coins(currency));
export const fromCoins = (amount, currency) => Number(amount) / coins(currency);

export function money(amount, currency) {
  const whole = Number.isInteger(Number(amount));
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(amount);
}

export function readAmount(v, currency) {
  const text = String(v ?? '').replace(/[,\s]/g, '');
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(text) || Number(text) <= 0) throw new Error('The budget must be a number, such as 500.');
  if (coins(currency) === 1 && text.includes('.')) throw new Error('This currency has no smaller coins. Use a whole number.');
  return String(Number(text));
}

export const CAMPAIGN_FIELDS = 'id,name,status,effective_status,daily_budget,lifetime_budget,insights.date_preset(last_7d){spend,reach,inline_link_clicks,actions},adsets.limit(3){id,status,daily_budget,lifetime_budget,end_time},ads.limit(25){id,status}';

const WORDS = { ACTIVE: 'Running', PAUSED: 'Paused', IN_PROCESS: 'Meta is preparing it', WITH_ISSUES: 'Has a problem. Open Ads Manager.', PENDING_REVIEW: 'Meta is checking it' };

export function readCampaign(raw, currency) {
  const [seen = {}] = raw.insights?.data ?? [];
  const sets = raw.adsets?.data ?? [];
  const holder = [raw, ...(sets.length === 1 ? sets : [])].find((x) => Number(x.lifetime_budget) > 0 || Number(x.daily_budget) > 0);
  const total = Number(holder?.lifetime_budget) > 0;
  const act = (type) => Number(seen.actions?.find((a) => a.action_type === type)?.value ?? 0);
  return {
    id: String(raw.id), name: String(raw.name ?? '').trim() || 'Unnamed campaign',
    on: raw.status === 'ACTIVE', state: WORDS[raw.effective_status] ?? 'Not running',
    week: { spend: Number(seen.spend ?? 0), reach: Number(seen.reach ?? 0), clicks: Number(seen.inline_link_clicks ?? 0), engagement: act('post_engagement') },
    budget: holder ? String(fromCoins(total ? holder.lifetime_budget : holder.daily_budget, currency)) : '',
    per: total ? 'total' : 'day',
    budgetOn: holder ? String(holder.id) : '',
    adset: sets.length === 1 ? String(sets[0].id) : '',
    ends: sets.length === 1 ? sets[0].end_time ?? null : null,
    ads: (raw.ads?.data ?? []).map((a) => String(a.id)).join(','),
    currency,
  };
}

// XO starts only what it can describe completely: one ad set, a known budget, and ads.
export const canStart = (c) => !c.on && Boolean(c.adset && c.budget && c.ads);

export function weekText({ week, currency }) {
  if (!week.spend && !week.reach) return 'Nothing spent in the last 7 days.';
  const each = week.engagement ? `, ${money(Math.round((week.spend / week.engagement) * 100) / 100, currency)} each` : '';
  return [`Last 7 days: ${money(week.spend, currency)} spent`, `${week.reach.toLocaleString('en-IN')} people reached`, `${week.engagement.toLocaleString('en-IN')} engagements${each}`, `${week.clicks.toLocaleString('en-IN')} link clicks`].join(' · ');
}

// The four parts of an ad that shows an existing Instagram post. Every part that can be paused is.
export function adParts(p, now) {
  const name = `XO: ${p.what}`.slice(0, 100);
  return {
    campaign: { name, objective: 'OUTCOME_ENGAGEMENT', status: 'PAUSED', special_ad_categories: ['NONE'], buying_type: 'AUCTION', is_adset_budget_sharing_enabled: false },
    adset: {
      name, status: 'PAUSED', lifetime_budget: toCoins(p.budget, p.currency), end_time: new Date(now + Number(p.days) * 864e5).toISOString(),
      billing_event: 'IMPRESSIONS', optimization_goal: 'POST_ENGAGEMENT', destination_type: 'ON_POST', bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
      targeting: { geo_locations: { countries: [p.country] }, age_min: Number(p.youngest), age_max: Number(p.oldest), publisher_platforms: ['instagram'], targeting_automation: { advantage_audience: 0 } },
    },
    creative: { name, object_id: p.page, instagram_user_id: p.instagram, source_instagram_media_id: p.media },
    ad: { name, status: 'PAUSED' },
  };
}
