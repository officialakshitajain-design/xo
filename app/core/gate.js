// The permission gate. This is the only way to reach the action runner.
//
// An action runs only when a person allows it, the content is exactly what they
// saw, and that approval has not been used before. For a few safe actions the
// person can choose "always allow" on the card, and take it back in Settings.

import { alwaysFor, checkAction, describeAction, fingerprint } from './actions.js';

export function createGate({ run, env = {}, record = () => {}, standing = [], saveStanding = () => {}, now = () => new Date(), newId = () => crypto.randomUUID() }) {
  const waiting = new Map();
  const always = new Map(standing.map((s) => [s.key, s.label]));
  const keep = () => saveStanding([...always].map(([key, label]) => ({ key, label })));

  const view = (id, entry) => ({ id, action: entry.action, print: fingerprint(entry.action), always: alwaysFor(entry.action, now(), env), ...describeAction(entry.action, now(), env) });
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
    allow(id, printSeen, { fromNowOn = false } = {}) {
      const entry = waiting.get(id);
      if (!entry) throw new Error('This request was already used or dismissed.');
      if (fingerprint(entry.action) !== printSeen) throw new Error('This request changed. Check it again before allowing it.');
      const scope = alwaysFor(entry.action, now(), env);
      if (fromNowOn) {
        if (!scope) throw new Error('XO must ask every time for this.');
        always.set(scope.key, scope.label);
        keep();
      }
      return start(id, entry, 'allowed');
    },

    // Runs a waiting request only if the person chose "always allow" for exactly this
    // kind of thing. Returns null when XO must show the card.
    allowIfAlways(id) {
      const entry = waiting.get(id);
      const scope = entry && alwaysFor(entry.action, now(), env);
      return scope && always.has(scope.key) ? start(id, entry, 'always') : null;
    },

    alwaysAllowed: () => [...always].map(([key, label]) => ({ key, label })),
    askAgain(key) { always.delete(key); return keep(); },

    refuse(id) {
      const entry = waiting.get(id);
      if (!entry) return;
      waiting.delete(id);
      log('refused', entry.action);
    },

    waitingCount: () => waiting.size,
  };
}
