// Talks to the posting script in the person's own Google account. The script posts; XO cannot.
// The address and pairing code stay in this device's settings, which are never in a backup.

const PIECE = 4 * 1024 * 1024; // Google Drive needs a multiple of 256 KB
const BIGGEST = 45 * 1024 * 1024;
const ADDRESS = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/;
const problem = (text, extra = {}) => Object.assign(new Error(text), extra);

const base64 = (bytes) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
};
const fingerprintOf = async (file) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('');

export function createPoster({ settings, fetch = (...a) => globalThis.fetch(...a) }) {
  const saved = () => settings.get('poster', null);
  let sending = 0;

  // Plain text, so the browser sends it without a permission check, which Google's scripts cannot answer.
  async function request(ask, details = {}, { signal, link } = {}) {
    const { address, code } = link ?? await saved() ?? {};
    if (!address) throw problem('The posting script is not connected. Set it up in Settings, Connected apps.');
    let reply;
    try {
      const response = await fetch(address, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', signal, headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...details, ask, code }) });
      reply = await response.json();
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw problem('I could not reach your posting script. Check the internet, and that the script is deployed for Anyone.', { lost: true });
    }
    if (!reply?.ok) throw problem(String(reply?.error ?? 'The posting script had a problem.').slice(0, 400));
    return reply;
  }

  async function script() {
    let code = await settings.get('posterCode', '');
    if (!code) {
      code = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
      await settings.set('posterCode', code);
    }
    const [text, manifest] = await Promise.all(['./poster.txt', './poster-manifest.txt'].map(async (f) => (await fetch(f)).text()));
    return { code: `const PAIRING = '${code}';\n${text}`, manifest };
  }
  async function connect(address, other = '') {
    const link = { address: String(address).trim(), code: String(other).trim() || await settings.get('posterCode', '') };
    if (!ADDRESS.test(link.address)) throw problem('That is not a web app address. It starts with https://script.google.com/macros/s/ and ends with /exec.');
    if (!/^[0-9a-f]{64}$/.test(link.code)) throw problem('The pairing code is 64 letters and numbers. Copy all of it.');
    const { username } = await request('hello', {}, { link });
    await settings.set('posterCode', link.code);
    await settings.set('poster', { ...link, username: String(username) });
  }
  const status = async () => { const all = await saved(); return { on: Boolean(all), username: all?.username ?? '' }; };
  const disconnect = () => settings.set('poster', null);
  const pairing = () => settings.get('posterCode', '');

  async function schedule(p, file) {
    if (!file || file.size !== p.size || await fingerprintOf(file) !== p.sha256) throw problem('The reel is not the one on the card. Choose it again.');
    sending += 1;
    const { id } = p;
    try {
      await request('begin', { post: p });
      for (let at = 0; at < file.size; at += PIECE) await request('piece', { id, at, data: base64(new Uint8Array(await file.slice(at, at + PIECE).arrayBuffer())) });
      await request('finish', { id });
    } catch (error) {
      if (!error.lost) throw problem(`${error.message.replace(/ Nothing is scheduled\.$/, '')} Nothing is scheduled.`);
      // The last answer may have been lost, so ask what the script really has.
      const posts = await request('list').then((r) => r.posts, () => null);
      if (posts?.some((x) => x.id === id && x.state === 'waiting')) return;
      // A late answer could still schedule it, so it is cancelled to be sure.
      if (posts && await request('cancel', { id }).then((r) => r.cancelled, () => false)) throw problem('The connection dropped. Nothing is scheduled.');
      throw problem('I can\'t tell if it is scheduled, because the connection dropped. Open Posts again and look under Going out by itself.');
    } finally { sending -= 1; }
  }

  async function cancel({ id }) {
    const { cancelled } = await request('cancel', { id }).catch((error) => { throw problem(`${error.message} It may still go out.`); });
    if (!cancelled) throw problem('It is too late to cancel. It is posted, or being posted now. You can delete it in Instagram.');
  }

  return {
    account: { fingerprintOf, biggest: BIGGEST, script, connect, status, disconnect, pairing, busy: () => sending > 0 },
    read: { posts: async (_, signal) => (await request('list', {}, { signal })).posts },
    change: { post_schedule: schedule, post_cancel: cancel },
  };
}
