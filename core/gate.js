// The permission gate. This is the only way to reach the action runner.
//
// An action runs only when a person allows it, the content is exactly what they
// saw, and that approval has not been used before.

import { checkAction, describeAction, fingerprint } from './actions.js';

export function createGate({ run, env = {}, record = () => {}, now = () => new Date(), newId = () => crypto.randomUUID() }) {
  const waiting = new Map();

  const view = (id, entry) => ({ id, action: entry.action, print: fingerprint(entry.action), ...describeAction(entry.action, now(), env) });
  const log = (decision, action, extra = {}) => record({ at: now().toISOString(), decision, kind: action.kind, title: describeAction(action, now(), env).title, params: action.params, ...extra });

  return {
    suggest(raw, attachment = null) {
      const entry = { action: checkAction(raw, env), attachment };
      const id = newId();
      waiting.set(id, entry);
      return view(id, entry);
    },

    change(id, params) {
      const entry = waiting.get(id);
      if (!entry) throw new Error('This request is no longer waiting.');
      entry.action = checkAction({ kind: entry.action.kind, params: { ...entry.action.params, ...params } }, env);
      return view(id, entry);
    },

    // Called straight from the person's tap. The runner starts in the same moment,
    // because browsers only let a page open an app during a tap.
    allow(id, printSeen) {
      const entry = waiting.get(id);
      if (!entry) throw new Error('This request was already used or dismissed.');
      if (fingerprint(entry.action) !== printSeen) throw new Error('This request changed. Check it again before allowing it.');
      waiting.delete(id);
      let result;
      try {
        result = Promise.resolve(run(entry.action, entry.attachment));
      } catch (error) {
        result = Promise.reject(error);
      }
      return result.then(
        (value) => { log('allowed', entry.action, { worked: true }); return value; },
        (error) => { log('allowed', entry.action, { worked: false }); throw error; },
      );
    },

    refuse(id) {
      const entry = waiting.get(id);
      if (!entry) return;
      waiting.delete(id);
      log('refused', entry.action);
    },

    waitingCount: () => waiting.size,
  };
}
