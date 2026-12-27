// The permission gate. This is the only way to reach the action runner.
//
// An action runs only when the person commanded it in their own words or with a tap, or
// allowed it on a card. Each request runs once, with exactly the content that was checked.
// Deleting for good asks even after a command. Money is never spent.

import { ADS_OFF, isSpending } from './ads.js';
import { checkAction, describeAction, fingerprint, mustAsk } from './actions.js';

export function createGate({ run, env = {}, record = () => {}, now = () => new Date(), newId = () => crypto.randomUUID() }) {
  const waiting = new Map();

  const view = (id, entry) => ({ id, action: entry.action, print: fingerprint(entry.action), asks: mustAsk(entry.action, now(), env), ...describeAction(entry.action, now(), env) });
  const log = (decision, action, extra = {}) => record({ at: now().toISOString(), decision, kind: action.kind, title: describeAction(action, now(), env).title, params: action.params, ...extra });

  const start = (id, entry, decision) => {
    waiting.delete(id);
    let result;
    try {
      result = Promise.resolve(run(entry.action, entry.attachment));
    } catch (error) {
      result = Promise.reject(error);
    }
    return result.then(
      (value) => { log(decision, entry.action, { worked: true }); return value; },
      (error) => { log(decision, entry.action, { worked: false }); throw error; },
    );
  };

  return {
    suggest(raw, attachment = null) {
      if (isSpending(raw?.kind)) throw new Error(ADS_OFF);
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
      return start(id, entry, 'allowed');
    },

    // The person's command is the yes. Returns null when XO must still show the card.
    runCommand(id) {
      const entry = waiting.get(id);
      return entry && !mustAsk(entry.action, now(), env) ? start(id, entry, 'commanded') : null;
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
