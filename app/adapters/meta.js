// Talks to Meta ads with the person's own key, and reads their Instagram posts. There is no server.
// It cannot post to Instagram: Meta's upload address refuses every web page except Meta's own.
// The key stays in this device's settings, which are never in a backup.

import { adParts, CAMPAIGN_FIELDS, readCampaign, toCoins } from '../core/ads.js';

const GRAPH = 'https://graph.facebook.com/v26.0/';
const problem = (text, extra = {}) => Object.assign(new Error(text), extra);
const BUSY = [4, 17, 32, 613];

export function createMeta({ settings, fetch = (...a) => globalThis.fetch(...a), now = () => Date.now() }) {
  const saved = () => settings.get('metaAccount', null);

  function explain({ code, message = '', error_user_msg: forPeople = '' }, key) {
    if (code === 190) return problem('Your Meta key no longer works. Add a new one in Settings, Connected apps.', { signIn: true });
    if (code === 10 || (code >= 200 && code < 300)) return problem('Meta says this key may not do that. Check its permissions in Settings, Connected apps.');
    if (BUSY.includes(code) || (code >= 80000 && code <= 80014)) return problem('Meta asks XO to wait, because there were too many requests. Try again in an hour.');
    return problem(`Meta said: ${String(forPeople || message || 'something went wrong').split(key).join('…').slice(0, 300)}`);
  }

  // Sends the key inside the form, so the browser needs no extra permission check from Meta.
  async function request(path, { post = false, details = {}, signal, key } = {}) {
    const access = key ?? (await saved())?.key;
    if (!access) throw problem('Meta ads are not connected yet. Add your key in Settings, Connected apps.', { signIn: true });
    const form = new URLSearchParams({ ...Object.fromEntries(Object.entries(details).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)])), access_token: access });
    const options = { credentials: 'omit', referrerPolicy: 'no-referrer', signal };
    let response;
    let reply;
    try {
      response = await (post ? fetch(GRAPH + path, { ...options, method: 'POST', body: form }) : fetch(`${GRAPH}${path}?${form}`, options));
      reply = await response.json();
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw problem('I could not reach Meta. Check your internet connection.', { lost: true });
    }
    if (!response.ok || reply?.error) throw Object.assign(explain(reply?.error ?? {}, access), { lost: response.status >= 500 });
    return reply;
  }
  const send = (path, details) => request(path, { post: true, details });

  // ---------- setup ----------

  async function connect(text) {
    const key = String(text ?? '').trim();
    if (!/^[\w|.-]{40,1000}$/.test(key)) throw problem('That does not look like a Meta key. Copy all of it and paste it again.');
    const pages = await request('me/accounts', { key, details: { fields: 'id,name,instagram_business_account{id,username}', limit: 100 } });
    const instagram = (pages.data ?? []).filter((p) => p.instagram_business_account).map((p) => ({ page: String(p.id), id: String(p.instagram_business_account.id), username: String(p.instagram_business_account.username) }));
    // A missing permission shows as an empty list.
    const accounts = await request('me/adaccounts', { key, details: { fields: 'account_id,name,currency', limit: 100 } }).catch((error) => { if (error.lost || error.signIn) throw error; return {}; });
    const ads = (accounts.data ?? []).map((a) => ({ id: String(a.account_id), name: String(a.name ?? ''), currency: String(a.currency) }));
    if (!instagram.length && !ads.length) throw problem('The key works, but it shows no Instagram account and no ad account. Check step 4: both must be assigned to the system user.');
    await settings.set('metaAccount', { key, instagram, ads, useInstagram: instagram[0]?.id ?? '', useAds: ads[0]?.id ?? '' });
    return status();
  }
  async function choose(what, id) {
    const all = await saved();
    if (all) await settings.set('metaAccount', { ...all, [what === 'ads' ? 'useAds' : 'useInstagram']: id });
  }
  // What the screens may know: everything except the key.
  async function status() {
    const all = await saved();
    if (!all) return { on: false, instagram: null, ads: null, lists: { instagram: [], ads: [] } };
    return { on: true, instagram: all.instagram.find((a) => a.id === all.useInstagram) ?? null, ads: all.ads.find((a) => a.id === all.useAds) ?? null, lists: { instagram: all.instagram, ads: all.ads } };
  }
  const disconnect = () => settings.set('metaAccount', null);

  // ---------- ads ----------

  const campaign = async (id, currency) => readCampaign(await request(id, { details: { fields: CAMPAIGN_FIELDS } }), currency);

  async function draft(p) {
    const parts = adParts(p, now());
    const account = `act_${p.account}`;
    let made = null;
    try {
      made = await send(`${account}/campaigns`, parts.campaign);
      const adset = await send(`${account}/adsets`, { ...parts.adset, campaign_id: made.id });
      const creative = await send(`${account}/adcreatives`, parts.creative);
      await send(`${account}/ads`, { ...parts.ad, adset_id: adset.id, creative: { creative_id: creative.id } });
    } catch (error) {
      if (!made) throw problem(error.lost ? `${error.message} If a campaign named "${parts.campaign.name}" appears in Ads Manager, it is paused and empty.` : `${error.message} No ad was made.`);
      const removed = await send(made.id, { method: 'delete' }).then(() => true, () => false);
      throw problem(`${error.message} ${removed ? 'No ad was made.' : `An unfinished campaign named "${parts.campaign.name}" is left. It is paused, so it cannot spend. Delete it in Ads Manager.`}`);
    }
  }

  async function start(p) {
    if (new Date(p.ends) - now() < 864e5) throw problem('It was not started. Choose an end at least 24 hours from now.');
    const real = await campaign(p.campaign, p.currency);
    if (real.on || real.adset !== p.adset || real.ads !== p.ads || real.per !== p.per || Number(real.budget) !== Number(p.budget)) throw problem('This ad has changed since you opened it, so it was not started. Open Posts again and check it.');
    try {
      await send(p.adset, { end_time: p.ends, status: 'ACTIVE' });
      for (const id of p.ads.split(',')) await send(id, { status: 'ACTIVE' });
      await send(p.campaign, { status: 'ACTIVE' }); // last, because nothing can spend before this
    } catch (error) {
      const stopped = await send(p.campaign, { status: 'PAUSED' }).then(() => true, () => false);
      throw problem(stopped ? `${error.message} The ad stays paused.` : 'I can\'t tell if the ad started, because the connection dropped. Check it in Ads Manager now.');
    }
  }

  async function pause(p) {
    try { await send(p.campaign, { status: 'PAUSED' }); } catch (error) { throw problem(`${error.message} The ad may still be running. Check it in Ads Manager.`); }
  }

  async function budget(p) {
    const real = await campaign(p.campaign, p.currency);
    if (real.budgetOn !== p.holder || real.per !== p.per || Number(real.budget) !== Number(p.was)) throw problem('The budget has changed since you opened it, so XO left it alone. Open Posts again and check it.');
    try {
      await send(p.holder, { [p.per === 'total' ? 'lifetime_budget' : 'daily_budget']: toCoins(p.budget, p.currency) });
    } catch (error) { throw problem(error.lost ? 'I can\'t tell if the budget changed, because the connection dropped. Check it before you try again.' : `${error.message} The budget is unchanged.`); }
  }

  // The words and counts of one public Creator or Business profile, which Meta offers for this purpose (Business Discovery).
  async function profile({ username }, signal) {
    if (!/^[a-z0-9._]{1,30}$/.test(username)) throw problem('That does not look like an Instagram username.');
    const { instagram } = await status();
    if (!instagram) throw problem('No Instagram account is connected.');
    const posts = 'media.limit(24){caption,like_count,comments_count,timestamp,media_type}';
    const { business_discovery: p } = await request(instagram.id, { signal, details: { fields: `business_discovery.username(${username}){username,biography,website,followers_count,media_count,${posts}}` } });
    if (!p) throw problem('Meta did not show that profile.');
    const number = (v) => (Number.isFinite(v) ? v : null);
    return {
      username, bio: String(p.biography ?? ''), link: String(p.website ?? ''), posts: number(p.media_count), followers: number(p.followers_count),
      media: (p.media?.data ?? []).map((m) => ({ caption: String(m.caption ?? ''), at: m.timestamp, likes: number(m.like_count), comments: number(m.comments_count), kind: { VIDEO: 'video', CAROUSEL_ALBUM: 'carousel' }[m.media_type] ?? 'photo' })),
    };
  }

  return {
    account: { connect, choose, status, disconnect },
    read: {
      profile,
      async posts(_, signal) {
        const { instagram } = await status();
        const found = await request(`${instagram.id}/media`, { signal, details: { fields: 'id,caption,media_type,timestamp,permalink,boost_eligibility_info', limit: 12 } });
        return (found.data ?? []).map((m) => ({
          id: String(m.id), what: String(m.caption ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Post without a caption', at: m.timestamp,
          link: /^https:\/\/www\.instagram\.com\//.test(m.permalink) ? m.permalink : '', canBoost: m.boost_eligibility_info?.eligible_to_boost !== false,
        }));
      },
      async ads(_, signal) {
        const { ads } = await status();
        const found = await request(`act_${ads.id}/campaigns`, { signal, details: { fields: CAMPAIGN_FIELDS, limit: 25 } });
        return (found.data ?? []).map((c) => readCampaign(c, ads.currency));
      },
    },
    change: { ad_draft: draft, ad_start: start, ad_pause: pause, ad_budget: budget },
  };
}
