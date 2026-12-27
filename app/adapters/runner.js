// The action runner: the only code that opens apps, copies text or shares files.
// Only the permission gate may call it. An architecture test enforces this.

import { appLink } from '../core/apps.js';
import { calendarFile, googleCalendarLink } from '../core/calendar.js';
import { phoneActions } from './runner-phone.js';

const SEARCH_LINK = {
  google: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  youtube: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  spotify: (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
  amazon: (q) => `https://www.amazon.in/s?k=${encodeURIComponent(q)}`,
  flipkart: (q) => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`,
  maps: (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
};

export function whatsappLink({ phone, message }) {
  const text = encodeURIComponent(message);
  const number = phone.replace('+', '');
  return `https://wa.me/${number}?text=${text}`;
}

// These sites put the words from the link in their box.
const ASK_LINK = { chatgpt: 'https://chatgpt.com/?q=', claude: 'https://claude.ai/new?q=' };
const aiLink = (app, task, platform) => (Object.hasOwn(ASK_LINK, app) && platform !== 'android' && task.length < 1500 ? ASK_LINK[app] + encodeURIComponent(task) : appLink(app, platform));

export function createRunner({ platform, phone = null, connectors = null, browse = null, mayLeave = () => false, win = window }) {
  const withConnectors = (run) => (action, attachment) => (connectors?.canChange(action.kind) ? connectors.change(action, attachment) : run[action.kind](action.params, attachment));
  if (phone) {
    const run = phoneActions(phone, { searchLink: SEARCH_LINK, whatsappLink });
    return withConnectors(run);
  }
  const open = (link) => {
    if (link.startsWith('https://')) {
      const opened = win.open(link, '_blank');
      if (opened) opened.opener = null;
      // Without a fresh tap, such as after speaking, a browser blocks new windows. Then the page opens in
      // place of XO, a moment later so the chat is saved first. Back returns to XO.
      else if (mayLeave()) win.setTimeout(() => { win.location.href = link; }, 600);
      else throw new Error('Your browser wants one tap for this.');
    } else {
      win.location.href = link; // app links such as mobilenotes:// and intent://
    }
  };
  const download = (file) => {
    const link = win.document.createElement('a');
    link.href = win.URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    win.setTimeout(() => win.URL.revokeObjectURL(link.href), 60000);
  };

  const run = {
    search: ({ query, place }) => open(SEARCH_LINK[place](query)),
    open_app: ({ app }) => open(appLink(app, platform)),
    call: ({ phone: number }) => { win.location.href = `tel:${number}`; },
    whatsapp: (p) => open(whatsappLink(p)),
    reminder: (p) => {
      if (p.via === 'google') return open(googleCalendarLink(p));
      const text = calendarFile(p, { id: `${win.crypto.randomUUID()}@xo` });
      return download(new win.File([text], 'reminder.ics', { type: 'text/calendar' }));
    },
    copy: ({ text }) => win.navigator.clipboard.writeText(text).catch(() => { throw new Error('Your browser did not allow copying. Hold your finger on the text and choose Copy.'); }),
    hand_off: ({ app, task }) => {
      const copied = win.navigator.clipboard.writeText(task);
      open(aiLink(app, task, platform));
      if (aiLink(app, task, platform) !== appLink(app, platform)) return copied.catch(() => {}); // the link carries the task too
      return copied.catch(() => { throw new Error('The app opened, but the task could not be copied. Copy it from the chat above.'); });
    },
    post_share: ({ caption }, file) => {
      // Both must start inside the tap, so neither waits for the other.
      const copied = caption ? win.navigator.clipboard.writeText(caption) : Promise.resolve();
      const shared = Promise.resolve(run.share_file({}, file));
      return shared.then(() => copied.catch(() => { throw new Error('The file was shared, but the caption could not be copied. Copy it from the card above.'); }));
    },
    use_browser: ({ plan }) => browse(JSON.parse(plan)),
    share_file: (_, file) => {
      if (platform !== 'desktop' && win.navigator.canShare?.({ files: [file] })) {
        return win.navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') throw e; });
      }
      return download(file);
    },
  };

  return withConnectors(run);
}
