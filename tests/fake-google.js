// Runs the real posting script with stand-ins for Google's services and for Meta. The clock is set by the test.
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';

export const META_KEY = `EAAB${'m'.repeat(60)}`;
const SCRIPT = fs.readFileSync(new URL('../app/poster.txt', import.meta.url), 'utf8');

export function fakeGoogle({ code, now = Date.now() }) {
  const g = { now, props: { META_KEY }, triggers: [], mails: [], files: {}, sessions: [], posted: [], boxes: {}, calls: [], sent: [], limit: 50 * 1024 * 1024, answer: null, onPublish: null, busy: false };
  const reply = (status, body = {}, headers = {}) => ({ getResponseCode: () => status, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)), getHeaders: () => headers, getBlob: () => ({ bytes: body }) });
  const bytesOf = (payload) => Buffer.from(payload?.bytes ?? payload ?? '');

  function fetch(url, o = {}) {
    const u = new URL(url);
    const method = (o.method ?? 'get').toUpperCase();
    const body = bytesOf(o.payload?.bytes || typeof o.payload === 'string' ? o.payload : '');
    if (body.length > g.limit) throw new Error('Limit Exceeded: URLFetch POST Size.');
    g.calls.push(`${method} ${u.host}${u.pathname}`);
    const special = g.answer?.({ url: u, method, form: o.payload });
    if (special instanceof Error) throw special;
    if (special) return reply(special.status, special.body);
    const auth = o.headers?.Authorization;
    if (u.host === 'www.googleapis.com') {
      if (auth !== 'Bearer GOOGLE') return reply(401);
      if (u.pathname.startsWith('/upload/')) {
        if (method === 'POST') { const id = `file${g.sessions.length}`; g.sessions.push(id); g.sessions[id] = { data: Buffer.alloc(0), size: Number(o.headers['X-Upload-Content-Length']) }; return reply(200, '', { Location: `https://www.googleapis.com/upload/session?id=${id}` }); }
        const id = u.searchParams.get('id');
        const [, from, to, size] = o.headers['Content-Range'].match(/^bytes (\d+)-(\d+)\/(\d+)$/).map(Number);
        const f = g.sessions[id];
        if (from !== f.data.length || to - from + 1 !== body.length || size !== f.size || (to + 1 !== size && body.length % 262144)) return reply(400);
        f.data = Buffer.concat([f.data, body]);
        if (to + 1 < size) return reply(308);
        g.files[id] = f; // a file exists only once it is complete
        return reply(200, { id });
      }
      const id = u.pathname.split('/').pop();
      const f = g.files[id];
      if (!f) return reply(404);
      if (method === 'DELETE') { delete g.files[id]; return reply(204, ''); }
      if (u.searchParams.get('alt') === 'media') return reply(200, f.data);
      return reply(200, { size: String(f.data.length), sha256Checksum: crypto.createHash('sha256').update(f.data).digest('hex') });
    }
    if (u.host === 'rupload.facebook.com') {
      if (auth !== `OAuth ${META_KEY}` || Number(o.headers.file_size) !== body.length) return reply(400);
      g.sent.push(body);
      g.boxes[u.pathname.split('/').pop()] = 'FINISHED';
      return reply(200, { success: true });
    }
    if (auth !== `Bearer ${META_KEY}`) return reply(400, { error: { code: 190, message: 'bad' } });
    const path = u.pathname.replace('/v26.0/', '');
    if (path === 'me/accounts') return reply(200, { data: [{ instagram_business_account: { id: '333', username: 'tea.house' } }, {}] });
    if (path === '333/media') { const id = String(700 + Object.keys(g.boxes).length); g.boxes[id] = 'IN_PROGRESS'; g.captions = { ...g.captions, [id]: o.payload.caption }; return reply(200, { id, uri: `https://rupload.facebook.com/ig-api-upload/v26.0/${id}` }); }
    if (path === '333/media_publish') {
      const id = o.payload.creation_id;
      g.onPublish?.();
      g.boxes[id] = 'PUBLISHED';
      g.posted.push({ caption: g.captions[id], at: g.now });
      return reply(200, { id: '1' });
    }
    return reply(200, { status_code: g.boxes[path] });
  }

  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [g.now])); } static now() { return g.now; } }
  const context = vm.createContext({
    Date: Clock, console: { error: (x) => { (g.logs ??= []).push(String(x)); } },
    UrlFetchApp: { fetch }, ScriptApp: {
      getOAuthToken: () => 'GOOGLE', getProjectTriggers: () => [...g.triggers],
      newTrigger: (name) => ({ timeBased: () => ({ everyMinutes: (n) => ({ create: () => { g.triggers.push({ name, n, getHandlerFunction: () => name }); } }) }) }),
      deleteTrigger: (t) => { g.triggers = g.triggers.filter((x) => x !== t); },
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => g.props[k] ?? null, getProperties: () => ({ ...g.props }), deleteProperty: (k) => { delete g.props[k]; },
      setProperty: (k, v) => { if (Buffer.byteLength(v) > 9216) throw new Error('Argument too large'); g.props[k] = v; },
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !g.busy, releaseLock: () => {} }) },
    MailApp: { sendEmail: (to, subject, body) => g.mails.push({ to, subject, body }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'me@example.com' }) },
    Utilities: { base64Decode: (s) => Buffer.from(s, 'base64'), newBlob: (bytes) => ({ bytes }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text) => ({ text, setMimeType() { return this; } }) },
  });
  vm.runInContext(`const PAIRING = '${code}';\n${SCRIPT}`, context);
  g.run = (name) => vm.runInContext(`${name}()`, context);
  g.post = (text) => { context.incoming = { postData: { contents: text } }; return vm.runInContext('doPost(incoming)', context).text; };
  // Moves the clock on in 5-minute steps, as Google's timer would.
  g.pass = (minutes) => { for (let i = 0; i < minutes; i += 5) { g.now += 5 * 60000; if (g.triggers.length) g.run('tick'); } };
  return g;
}
