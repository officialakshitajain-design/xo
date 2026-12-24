// Gmail: reads messages, and sends the email a person allowed. It cannot delete or change any.

import { buildMail, readMail } from '../core/mail.js';

const MESSAGES = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';

export function createMail(google) {
  const one = (id) => `${MESSAGES}/${encodeURIComponent(id)}`;
  const headers = ['From', 'Subject', 'Message-ID'].map((h) => ['metadataHeaders', h]);
  return {
    read: {
      async messages({ query }, signal) {
        const found = await google.request('mail', MESSAGES, { signal, query: { q: query, maxResults: 10 } });
        return Promise.all((found.messages ?? []).map(async ({ id }) => readMail(await google.request('mail', one(id), { signal, query: [['format', 'metadata'], ...headers] }))));
      },
      message: async ({ id }, signal) => readMail(await google.request('mail', one(id), { signal, query: { format: 'full' } })),
    },
    change: {
      mail_send: (p) => google.request('mail', `${MESSAGES}/send`, { method: 'POST', body: { raw: buildMail(p), ...(p.thread && { threadId: p.thread }) } }),
    },
  };
}
