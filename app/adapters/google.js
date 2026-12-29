// Google sign-in and requests, with the person's own Google project. There is no server.
//
// Sign-in uses the full-page authorization code flow with PKCE. Google's pop-up library is
// not used: it would need Google's script inside XO, and XO's isolation headers block pop-ups.
// The client details and sign-ins stay in this device's settings, which are never in a backup.

import { CONNECTORS } from '../core/connectors.js';

const SIGN_IN = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = 'https://oauth2.googleapis.com/token';
const PLACES = ['https://www.googleapis.com/calendar/v3/', 'https://gmail.googleapis.com/gmail/v1/'];
const WAIT = 15 * 60000;

const url64 = (data) => btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => url64(crypto.getRandomValues(new Uint8Array(32)));
const problem = (text, extra = {}) => Object.assign(new Error(text), extra);
const again = (id) => problem(`Your ${CONNECTORS[id].name} sign-in has ended. Connect it again in Settings.`, { signIn: true });

export function createGoogle({ settings, address, fetch = (...a) => globalThis.fetch(...a), now = () => Date.now() }) {
  const access = new Map(); // short-lived keys, kept in memory only
  const asking = new Map();
  const { get, set } = settings;

  // Saves take turns, so two at the same moment cannot undo each other.
  let turn = Promise.resolve();
  const change = (key, edit) => {
    const mine = turn.then(async () => {
      const all = { ...await get(key, {}) };
      edit(all);
      await set(key, all);
    });
    turn = mine.catch(() => {});
    return mine;
  };
  const changeSignIns = (edit) => change('googleSignIns', edit);
  async function forget(id) {
    access.delete(id);
    await changeSignIns((all) => { delete all[id]; });
  }

  async function askForToken(details) {
    const client = await get('googleClient');
    if (!client) throw problem('Add your Google details in Settings first.', { signIn: true });
    let response;
    try {
      response = await fetch(TOKEN, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, ...details }).toString() });
    } catch { throw problem('I could not reach Google. Check your internet connection.'); }
    const reply = await response.json().catch(() => ({}));
    if (response.ok && reply.access_token) return reply;
    if (reply.error === 'invalid_client' || reply.error === 'unauthorized_client') throw problem('Google did not accept the client ID and secret. Check both in Settings.', { signIn: true });
    throw problem('Google did not accept the sign-in. Please try again.', { ended: reply.error === 'invalid_grant' });
  }

  const keep = (id, reply) => { access.set(id, { token: reply.access_token, until: now() + (Number(reply.expires_in) || 0) * 1000 - 60000 }); return reply.access_token; };

  async function token(id) {
    const saved = access.get(id);
    if (saved && saved.until > now()) return saved.token;
    if (!asking.has(id)) {
      asking.set(id, (async () => {
        const refresh = (await get('googleSignIns', {}))[id];
        if (!refresh) throw again(id);
        try {
          return keep(id, await askForToken({ grant_type: 'refresh_token', refresh_token: refresh }));
        } catch (error) {
          if (!error.ended) throw error;
          await forget(id);
          throw again(id);
        }
      })().finally(() => asking.delete(id)));
    }
    return asking.get(id);
  }

  return {
    address,
    hasClient: async () => Boolean(await get('googleClient')),
    async setClient(id, secret) {
      const client = { id: id.trim(), secret: secret.trim() };
      if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(client.id)) throw problem('The client ID should end with .apps.googleusercontent.com.');
      if (!/^[\w-]{10,200}$/.test(client.secret)) throw problem('That client secret does not look right. Copy it again.');
      await set('googleClient', client);
    },
    async removeClient() {
      access.clear();
      await set('googleSignIns', {});
      await set('googlePending', {});
      await set('googleClient', undefined);
    },
    isConnected: async (id) => Boolean((await get('googleSignIns', {}))[id]),
    disconnect: forget,

    // The address of Google's sign-in page for one connector. The person taps it as a link.
    async signInLink(id) {
      const client = await get('googleClient');
      const state = random();
      const verifier = random();
      await change('googlePending', (all) => {
        for (const [key, p] of Object.entries(all)) if (now() - p.at > WAIT) delete all[key];
        all[state] = { id, verifier, at: now() };
      });
      const challenge = url64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      return `${SIGN_IN}?${new URLSearchParams({ client_id: client.id, redirect_uri: address, response_type: 'code', scope: CONNECTORS[id].scopes.join(' '), state, code_challenge: challenge, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent' })}`;
    },

    // Reads what Google sent back in the page address. Returns null if it is not from Google.
    async finishSignIn(search) {
      const back = new URLSearchParams(search);
      const state = back.get('state');
      if (!state || !(back.has('code') || back.has('error'))) return null;
      const started = await get('googlePending', {});
      const pending = Object.hasOwn(started, state) ? started[state] : null;
      if (!pending || now() - pending.at > WAIT) throw problem('That sign-in did not start here, or took too long. Press Connect again in this same XO.');
      await set('googlePending', {}); // each sign-in works once
      const { name, scopes } = CONNECTORS[pending.id];
      if (back.has('error')) throw problem(back.get('error') === 'access_denied' ? `${name} was not connected, because you did not allow it.` : `Google could not connect ${name}. Please try again.`);
      const reply = await askForToken({ grant_type: 'authorization_code', code: back.get('code'), code_verifier: pending.verifier, redirect_uri: address });
      const given = String(reply.scope ?? '').split(' ');
      if (!scopes.every((s) => given.includes(s))) throw problem(`${name} was not connected, because a box was left empty on Google's page. Press Connect again and tick every box.`);
      if (!reply.refresh_token) throw problem('Google did not give a lasting sign-in. Press Connect again.');
      await changeSignIns((all) => { all[pending.id] = reply.refresh_token; });
      keep(pending.id, reply);
      return pending.id;
    },

    // One request to Calendar or Gmail. The key goes only to those two places.
    async request(id, place, { method = 'GET', query = [], body, version, signal } = {}) {
      if (!PLACES.some((p) => place.startsWith(p))) throw new Error('XO does not send your sign-in there.');
      const send = async () => {
        const headers = { authorization: `Bearer ${await token(id)}`, ...(body && { 'content-type': 'application/json' }), ...(version && { 'if-match': version }) };
        const ask = new URLSearchParams(query).toString();
        try {
          return await fetch(ask ? `${place}?${ask}` : place, { method, headers, body: body && JSON.stringify(body), signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
        } catch (error) {
          if (error.name === 'AbortError') throw error;
          throw problem(method === 'GET' ? 'I could not reach Google. Check your internet connection.' : `The connection dropped, so I can't tell if it went through. Look in ${CONNECTORS[id].name} before you try again.`);
        }
      };
      let response = await send();
      if (response.status === 401) { // refused before anything happened, so asking once more is safe
        access.delete(id);
        response = await send();
      }
      if (response.ok) return response.status === 204 ? null : response.json();
      const reply = await response.json().catch(() => ({}));
      const reasons = JSON.stringify(reply.error ?? '');
      if (response.status === 401) { await forget(id); throw again(id); }
      if (response.status === 403 && /accessNotConfigured|SERVICE_DISABLED/.test(reasons)) throw problem(`${CONNECTORS[id].name} is not turned on in your Google project yet. Settings has the link to turn it on.`, { signIn: true });
      if (response.status === 403 && /insufficient/i.test(reasons)) throw problem(`Google has not allowed XO to do that. Connect ${CONNECTORS[id].name} again in Settings.`, { signIn: true });
      if (response.status === 429 || /rateLimitExceeded|quotaExceeded|dailyLimitExceeded/i.test(reasons)) throw problem('Google says there were too many requests. Please try again later.');
      if (response.status === 404 || response.status === 410) throw problem('It is no longer there. It may have been deleted.', { status: response.status });
      if (response.status === 412) throw problem('It was changed somewhere else in the meantime, so I left it alone. Ask me to show it again.');
      if (response.status >= 500 && method !== 'GET') throw problem(`Google had a problem, so I can't tell if it went through. Look in ${CONNECTORS[id].name} before you try again.`);
      throw problem(`Google could not do that right now (${response.status}). Please try again.`, { status: response.status });
    },
  };
}
