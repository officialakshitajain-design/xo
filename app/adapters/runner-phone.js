// What allowed actions do inside XO's Android app. Only runner.js may use this file.

import { APPS } from '../core/apps.js';
import { googleCalendarLink } from '../core/calendar.js';

const CHUNK = 750000; // a multiple of 3, so the pieces join up again

async function sendFile(phone, file) {
  const total = Math.max(1, Math.ceil(file.size / CHUNK));
  for (let index = 0; index < total; index += 1) {
    const bytes = new Uint8Array(await file.slice(index * CHUNK, (index + 1) * CHUNK).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    phone.act('file', { name: file.name, type: file.type, index, total, data: btoa(text) });
  }
}

export function phoneActions(phone, { searchLink, whatsappLink }) {
  const openLink = (link) => phone.act('link', { link });
  const openApp = (id) => phone.act('app', { name: APPS[id].name, package: APPS[id].package || APPS[id].android || '', link: APPS[id].web || '' });
  const later = (type, title, when, link) => phone.act('schedule', { type, title, at: new Date(when).getTime(), link });

  return {
    search: ({ query, place }) => openLink(searchLink[place](query)),
    open_app: ({ app }) => openApp(app),
    call: ({ phone: number }) => openLink(`tel:${number}`),
    whatsapp: (p) => {
      const link = whatsappLink(p);
      return p.when ? later('whatsapp', p.to || 'your chat', p.when, link) : openLink(link);
    },
    reminder: (p) => {
      if (p.via === 'google') return openLink(googleCalendarLink(p));
      if (p.via === 'alarm') return phone.act('alarm', { title: p.title, at: new Date(p.when).getTime() });
      return later('reminder', p.title, p.when, '');
    },
    copy: ({ text }) => phone.act('copy', { text }),
    hand_off: ({ app, task }) => { phone.act('copy', { text: task }); return openApp(app); },
    post_share: ({ caption }, file) => { if (caption) phone.act('copy', { text: caption }); return sendFile(phone, file); },
    share_file: (_, file) => sendFile(phone, file),
  };
}
