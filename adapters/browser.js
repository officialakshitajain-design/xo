// The link to XO's add-on for Chrome and Edge on the laptop. The add-on has the final say on every step.

const ADD_ON = 'lkgbeebnkoaiogfjcmboplcfnbdacioa';

function connect(runtime, onStop) {
  const port = runtime.connect(ADD_ON);
  const waiting = new Map();
  let n = 0;
  let closed = '';
  const close = (why) => {
    closed ||= why;
    for (const { reject } of waiting.values()) reject(new Error(closed));
    waiting.clear();
  };
  port.onMessage.addListener((m) => {
    if (m.stopped) { onStop?.(m.stopped); close(`Stopped. ${m.stopped}`); return; }
    const w = waiting.get(m.n);
    waiting.delete(m.n);
    if (m.error) w?.reject(new Error(m.error)); else w?.resolve(m.value);
  });
  port.onDisconnect.addListener(() => { void runtime.lastError; close('Stopped. The link to XO\'s browser add-on closed.'); });
  return {
    call: (name, extra = {}) => new Promise((resolve, reject) => {
      if (closed) { reject(new Error(closed)); return; }
      n += 1;
      waiting.set(n, { resolve, reject });
      port.postMessage({ ...extra, do: name, n });
    }),
    close: (why) => { close(why); port.disconnect(); },
  };
}

export function createBrowserLink({ runtime = globalThis.chrome?.runtime } = {}) {
  return {
    // The add-on's version, or '' when it is not there.
    async version() {
      if (!runtime?.connect) return '';
      let link;
      try {
        link = connect(runtime);
        const late = new Promise((resolve) => { setTimeout(resolve, 3000); });
        return (await Promise.race([link.call('hello'), late]))?.version || '';
      } catch { return ''; } finally { link?.close('Done.'); }
    },
    // Runs `work` with the add-on's hands, and always lets go at the end.
    async use({ brain, sites, signal }, work) {
      if (!runtime?.connect) throw new Error('XO\'s browser add-on is not on this browser.');
      const link = connect(runtime);
      const stop = () => link.close('Stopped.');
      if (signal?.aborted) stop();
      signal?.addEventListener('abort', stop, { once: true });
      const awake = setInterval(() => link.call('ping').catch(() => {}), 20000);
      try {
        await link.call('begin', { brain, sites });
        const result = await work((name, extra) => link.call(name, extra));
        await link.call('end', { back: result.back });
        return result;
      } finally {
        clearInterval(awake);
        signal?.removeEventListener('abort', stop);
        link.close('Done.');
      }
    },
  };
}
