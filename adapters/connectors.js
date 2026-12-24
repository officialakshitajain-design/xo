// All connected apps in one place. Reading is open to the screens. Changes go through
// `change`, which only the runner may use, so the permission card always comes first.

import { createCalendar } from './google-calendar.js';
import { createMail } from './google-mail.js';
import { createGoogle } from './google.js';
import { createMeta } from './meta.js';
import { createPoster } from './poster.js';

export function createConnectors({ settings, address, available = true, fetch }) {
  const google = createGoogle({ settings, address, ...(fetch && { fetch }) });
  const parts = { calendar: createCalendar(google), mail: createMail(google) };
  const { account, ...meta } = createMeta({ settings, ...(fetch && { fetch }) });
  const poster = createPoster({ settings, ...(fetch && { fetch }) });
  const { request, ...signIn } = google; // the screens can sign in and out, but not send requests
  // Google blocks its sign-in inside the Android app. Meta's key works there too.
  const changes = Object.assign({}, ...(available ? Object.values(parts).map((p) => p.change) : []), meta.change, poster.change);
  return {
    available,
    google: signIn,
    meta: { ...account, read: meta.read },
    poster: { ...poster.account, read: poster.read },
    isConnected: async (id) => available && google.isConnected(id),
    read: (id, what, details, signal) => parts[id].read[what](details, signal),
    canChange: (kind) => Object.hasOwn(changes, kind),
    change: (action, attachment) => changes[action.kind](action.params, attachment),
  };
}
