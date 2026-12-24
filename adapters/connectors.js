// All connected apps in one place. Reading is open to the screens. Changes go through
// `change`, which only the runner may use, so the permission card always comes first.

import { createCalendar } from './google-calendar.js';
import { createMail } from './google-mail.js';
import { createGoogle } from './google.js';

export function createConnectors({ settings, address, available = true, fetch }) {
  const google = createGoogle({ settings, address, ...(fetch && { fetch }) });
  const parts = { calendar: createCalendar(google), mail: createMail(google) };
  const { request, ...signIn } = google; // the screens can sign in and out, but not send requests
  const changes = Object.assign({}, ...Object.values(parts).map((p) => p.change));
  return {
    available,
    google: signIn,
    isConnected: async (id) => available && google.isConnected(id),
    read: (id, what, details, signal) => parts[id].read[what](details, signal),
    canChange: (kind) => available && Object.hasOwn(changes, kind),
    change: (action) => changes[action.kind](action.params),
  };
}
