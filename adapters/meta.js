// Talks to Instagram and Meta ads with the person's own key. There is no server.
// The key stays in this device's settings, which are never in a backup.

import { adParts, CAMPAIGN_FIELDS, readCampaign, toCoins } from '../core/ads.js';

const GRAPH = 'https://graph.facebook.com/v26.0/';
const UPLOAD = 'https://rupload.facebook.com/';
const CHECKS = [5, 10, 15, 30, 60, 60, 60, 60, 60]; // seconds between looks at a video Instagram is preparing
const BIGGEST = 300 * 1024 * 1024;

const problem = (text, extra = {}) => Object.assign(new Error(text), extra);
const BUSY = [4, 17, 32, 613];

export function createMeta({ settings, fetch = (...a) => globalThis.fetch(...a), now = () => Date.now(), wait = (seconds) => new Promise((next) => { setTimeout(next, seconds * 1000); }) }) {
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
    if (!access) throw problem('Instagram and ads are not connected yet. Add your key in Settings, Connected apps.', { signIn: true });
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
    // The key may cover Instagram only, and that is fine.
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

  // ---------- Instagram ----------

  let posting = 0; // XO must not reload itself while a video is on its way
  const publish = (p, file) => { posting += 1; return post(p, file).finally(() => { posting -= 1; }); };

  async function post({ account, caption }, file) {
    if (!file?.size || !file.type.startsWith('video/')) throw problem('Choose a video first. Photos go through Share to Instagram.');
    if (file.size > BIGGEST) throw problem('Instagram takes videos up to 300 MB. Make this one smaller first.');
    const nothing = 'Nothing was posted.';
    let box;
    try {
      box = await send(`${account}/media`, { media_type: 'REELS', upload_type: 'resumable', share_to_feed: true, caption });
    } catch (error) { throw problem(`${error.message} ${nothing}`); }
    if (!String(box.uri).startsWith(UPLOAD)) throw problem(`Meta gave an upload address XO does not know. ${nothing}`);
    const { key } = await saved();
    try {
      const response = await fetch(box.uri, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Authorization: `OAuth ${key}`, offset: '0', file_size: String(file.size) }, body: file });
      if (!response.ok) throw new Error('refused');
    } catch { throw problem(`The video did not reach Instagram. ${nothing} Use Share to Instagram instead.`); }

    const look = async () => (await request(box.id, { details: { fields: 'status_code' } })).status_code;
    let state = '';
    for (const seconds of CHECKS) {
      await wait(seconds);
      state = await look().catch((error) => { if (error.lost) return ''; throw problem(`${error.message} ${nothing}`); });
      if (['FINISHED', 'ERROR', 'EXPIRED'].includes(state)) break;
    }
    if (state !== 'FINISHED') throw problem(state === 'ERROR' ? `Instagram could not use this video. ${nothing} It needs an MP4 or MOV file, 3 seconds to 15 minutes long.` : `Instagram is taking too long. ${nothing} Try again later.`);
    try {
      await send(`${account}/media_publish`, { creation_id: box.id });
    } catch (error) {
      if (!error.lost) throw problem(`${error.message} ${nothing}`);
      // The answer got lost, so ask what happened. Never post again by itself.
      await wait(5);
      if (await look().catch(() => '') !== 'PUBLISHED') throw problem('I can\'t tell if it was posted, because the connection dropped. Look at your Instagram before you try again.');
    }
  }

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

  return {
    account: { connect, choose, status, disconnect, busy: () => posting > 0 },
    read: {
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
    change: { instagram_post: publish, ad_draft: draft, ad_start: start, ad_pause: pause, ad_budget: budget },
  };
}
