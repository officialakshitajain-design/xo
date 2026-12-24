// Builds and reads email. Pure text, no side effects.

const bytes = (s) => new TextEncoder().encode(s);
const base64 = (data) => { let s = ''; for (const b of data) s += String.fromCharCode(b); return btoa(s); };
const fromUrl = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// Subjects may hold any language. Each piece stays under the length mail servers allow.
function encodeHeader(text) {
  if (/^[ -~]*$/.test(text) && !text.includes('=?')) return text;
  const pieces = [];
  let piece = '';
  for (const letter of text) {
    if (bytes(piece + letter).length > 42) { pieces.push(piece); piece = ''; }
    piece += letter;
  }
  return [...pieces, piece].map((p) => `=?UTF-8?B?${base64(bytes(p))}?=`).join('\r\n ');
}

export function buildMail({ to, subject, body, answers }) {
  const text = base64(bytes(body.replace(/\r?\n/g, '\r\n'))).replace(/.{76}/g, '$&\r\n');
  const mail = [`To: ${to}`, `Subject: ${encodeHeader(subject)}`, ...(answers ? [`In-Reply-To: ${answers}`, `References: ${answers}`] : []),
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', text].join('\r\n');
  return base64(bytes(mail)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…', rupee: '₹', copy: '©' };
const letter = (n) => (n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : ' ');
export const plain = (s) => String(s ?? '').replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (all, d, h, n) => (d ? letter(Number(d)) : h ? letter(parseInt(h, 16)) : NAMED[n.toLowerCase()] ?? all));
// Hidden marks can make text read differently from what it is, so they go.
export const visible = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u00ad\u034f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '');

function htmlToText(html) {
  return plain(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(style|script|head|title)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/\s+/g, ' ').replace(/<(?:br|\/p|\/div|\/tr|\/h\d|\/li)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ''));
}

function findPart(part, type) {
  if (part?.mimeType === type && part.body?.data && !part.filename) return part;
  for (const p of part?.parts ?? []) { const found = findPart(p, type); if (found) return found; }
  return null;
}
const files = (part) => [...(part?.filename ? [visible(part.filename)] : []), ...(part?.parts ?? []).flatMap(files)];

function charset(part) {
  const type = (part.headers ?? []).find((h) => h.name?.toLowerCase() === 'content-type')?.value ?? '';
  return type.match(/charset="?([\w-]+)/i)?.[1] ?? 'utf-8';
}
function decode(part) {
  const data = fromUrl(part.body.data);
  try { return new TextDecoder(charset(part)).decode(data); } catch { return new TextDecoder().decode(data); }
}

// "Riya Shah <riya@example.com>" becomes a name and the real address, which is always shown.
export function readSender(value) {
  const text = visible(value).trim();
  const m = text.match(/^(.*)<([^<>]*)>\s*$/s);
  const address = (m ? m[2] : text).trim();
  return { name: m ? m[1].trim().replace(/^"(.*)"$/s, '$1').replace(/\\(.)/g, '$1') : '', address };
}

export function readMail(message) {
  const header = (name) => (message.payload?.headers ?? []).find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? '';
  const part = findPart(message.payload, 'text/plain');
  const page = part ? null : findPart(message.payload, 'text/html');
  const text = part ? decode(part) : page ? htmlToText(decode(page)) : '';
  return {
    id: message.id, thread: message.threadId, from: readSender(header('From')), subject: visible(header('subject')).trim() || '(no subject)',
    at: new Date(Number(message.internalDate) || 0).toISOString(), unread: (message.labelIds ?? []).includes('UNREAD'),
    preview: visible(plain(message.snippet)).trim(), messageId: header('message-id'), files: files(message.payload),
    text: visible(text).replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 50000),
  };
}
