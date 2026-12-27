// Runs made code in a closed frame that cannot reach XO, the internet or the device. See docs/prototypes.md.

import { pageToRun } from './prototype-code.js';

const QUIET = 4000; // a running prototype says "alive" twice a second
const FLOOD = 400; // messages in one second
export const MOST_DATA = 200000;

// This runs inside the frame, before the made code. It is turned into text, so it can use only what it is given.
/* eslint-disable */
function inside(name, origin, saved, most) {
  const up = window.parent.parent;
  const send = up.postMessage.bind(up);
  const tell = (message) => { try { send(message, origin); } catch (e) {} };
  const now = performance.now.bind(performance);
  const later = window.setTimeout.bind(window);
  const cut = (v) => String(v && v.message || v).slice(0, 300);

  // Links to the phone or to a browser add-on are not for made code.
  for (const link of ['XOPhone', 'chrome', 'browser', 'webkit', 'RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport']) {
    try { delete window[link]; } catch (e) {}
    try { Object.defineProperty(window, link, { value: undefined, writable: false, configurable: false }); } catch (e) {}
  }

  // The policy already blocks every request. But before a blocked request, a browser may look up the site's name or
  // open an empty connection to it, so moves to other pages and tags that load pages are refused here first.
  const banned = /^(?:iframe|frame|frameset|object|embed|link|base|portal|fencedframe)$/i;
  if (window.navigation) window.navigation.addEventListener('navigate', (e) => { if (!e.hashChange && !e.downloadRequest && e.cancelable) { e.preventDefault(); e.stopImmediatePropagation(); } });
  for (const [key, at] of [['createElement', 0], ['createElementNS', 1]]) {
    const make = Document.prototype[key];
    Object.defineProperty(Document.prototype, key, { value: function (...a) {
      a[at] = `${a[at]}`; // read once, so it cannot change between the check and the use
      if (banned.test(a[at].replace(/^.*:/, ''))) throw new Error(`Prototypes cannot use <${a[at]}>.`);
      return make.apply(this, a);
    } });
  }
  delete DOMImplementation.prototype.createDocument;
  delete window.XSLTProcessor;
  delete window.customElements;
  if (window.trustedTypes) window.trustedTypes.createPolicy('default', { createHTML: (s) => s.replace(/<(?=\/?(?:i?frame|frameset|object|embed|link|base|portal|fencedframe)(?![\w-]))/gi, '&lt;') });

  // Every loop and function calls this. Too long without a pause ends the prototype.
  const pause = new MessageChannel();
  let began = 0, busy = false, dead = false, n = 0, every = 1, last = 0, deep = 0;
  const ended = () => tell({ xo: 'stopped' });
  pause.port1.onmessage = () => { busy = false; if (dead) ended(); };
  const again = pause.port2.postMessage.bind(pause.port2);
  const guard = () => {
    if (dead) throw new Error('This prototype was stopped.');
    n += 1;
    if (busy && n % every) return;
    let t;
    // Code that calls itself without end can leave no room even to read the clock.
    try { t = now(); } catch (e) { deep += 1; if (deep > 100) dead = true; throw e; }
    if (!busy) { again(0); busy = true; began = t; last = t; every = 1; n = 0; deep = 0; return; }
    if (t - last < 1 && every < 4096) every *= 2; else if (t - last > 20 && every > 1) every = Math.ceil(every / 8);
    last = t;
    if (t - began < 1200) return;
    dead = true;
    ended();
    throw new Error('This prototype was stopped.');
  };
  Object.defineProperty(window, name, { value: guard, writable: false, configurable: false });

  // A stand-in for storage, which a closed frame does not have. XO keeps the text for this prototype only.
  const storage = (start, keep) => {
    const map = new Map(Object.entries(start));
    let waiting = false;
    const changed = () => { if (keep && !waiting) { waiting = true; later(() => { waiting = false; tell({ xo: 'data', text: JSON.stringify(Object.fromEntries(map)) }); }, 150); } };
    const api = {
      getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
      setItem: (k, v) => {
        let size = String(k).length + String(v).length;
        for (const [a, b] of map) if (a !== String(k)) size += a.length + b.length;
        if (size > most * .8) throw new DOMException('There is no more room to save.', 'QuotaExceededError');
        map.set(String(k), String(v)); changed();
      },
      removeItem: (k) => { map.delete(String(k)); changed(); },
      clear: () => { map.clear(); changed(); },
      key: (i) => [...map.keys()][i] ?? null,
    };
    return new Proxy(api, {
      get: (t, k) => (k === 'length' ? map.size : k in t ? t[k] : typeof k === 'string' && map.has(k) ? map.get(k) : undefined),
      set: (t, k, v) => { t.setItem(k, v); return true; },
      deleteProperty: (t, k) => { t.removeItem(k); return true; },
      ownKeys: () => [...map.keys()], has: (t, k) => k in t || map.has(k),
      getOwnPropertyDescriptor: (t, k) => (map.has(k) ? { value: map.get(k), writable: true, enumerable: true, configurable: true } : undefined),
    });
  };
  Object.defineProperty(window, 'localStorage', { value: storage(saved, true) });
  Object.defineProperty(window, 'sessionStorage', { value: storage({}, false) });

  let errors = 0;
  const problem = (text) => { errors += 1; if (!dead && errors <= 10) tell({ xo: 'error', text: cut(text) }); };
  // Browsers report this harmless layout notice as an error. Nothing is wrong with the page then.
  window.addEventListener('error', (e) => /^ResizeObserver loop/.test(e.message) || problem(`${cut(e.error || e.message)}`), true);
  window.addEventListener('unhandledrejection', (e) => problem(e.reason));
  document.addEventListener('securitypolicyviolation', (e) => problem(
    /script/.test(e.effectiveDirective) ? 'The page tried to run code from a place XO does not allow, such as onclick inside text it made.' : 'The page tried to use the internet. Prototypes cannot.'));

  // Small messages inside the page, because a closed frame shows no pop-ups and opens no links.
  const note = (text) => {
    const box = document.createElement('div');
    box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;width:fit-content;margin:0 auto;padding:12px 16px;border-radius:10px;background:#17202a;color:#fff;font:15px/1.4 system-ui,sans-serif;z-index:2147483647;overflow-wrap:anywhere';
    box.textContent = String(text).slice(0, 300);
    (document.body || document.documentElement).append(box);
    later(() => box.remove(), 3500);
  };
  window.alert = note;
  window.open = (link) => { note(`In the saved file this opens ${link}`); return null; };
  document.addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || /^#/.test(link.getAttribute('href'))) return;
    if (!e.defaultPrevented) note(`In the saved file this opens ${link.href.replace(/^(tel|mailto):/, '')}`);
    e.preventDefault();
  });

  const beat = () => { if (!dead) { tell({ xo: 'alive' }); later(beat, 500); } };
  beat();
  window.addEventListener('load', () => later(() => tell({ xo: 'ready' }), 0));
}
/* eslint-enable */

const safe = (value) => JSON.stringify(value).replace(/[<\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

// Shows one prototype inside `place`. Call it only after the person asked to see it.
export function createPreview(place, { onError = () => {}, onStopped = () => {}, onData = () => {}, win = window } = {}) {
  let frame = null; // XO's own holder page
  let box = null; // the closed frame inside it
  let watch = 0;
  let turn = 0;
  let ready = () => {};

  const close = () => {
    turn += 1;
    clearInterval(watch);
    frame?.remove();
    frame = null;
    box = null;
    ready();
  };
  const stop = (why) => { close(); onStopped(why); };

  let heard = 0;
  let count = 0;
  let since = 0;
  const listen = (event) => {
    if (!box || event.source !== box.contentWindow) return;
    const now = performance.now();
    if (now - since > 1000) { since = now; count = 0; }
    count += 1;
    if (count > FLOOD) { stop('It sent XO far too many messages, so XO closed it.'); return; }
    heard = now;
    const m = event.data;
    const text = typeof m?.text === 'string' ? m.text : '';
    if (m?.xo === 'ready') ready();
    else if (m?.xo === 'error') onError(text.slice(0, 300) || 'Something went wrong in the code.');
    else if (m?.xo === 'data' && text.length <= MOST_DATA) onData(text);
    else if (m?.xo === 'stopped') stop('The code went round and round without a pause, so XO stopped it.');
  };
  win.addEventListener('message', listen);

  return {
    // Resolves when the page has loaded. `left` lists what could not be used, such as pictures from the internet.
    async run(html, { data = '{}', title = 'Prototype' } = {}) {
      close();
      const mine = turn;
      const name = `xo_${[...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(36)).join('')}`;
      let saved = {};
      try { saved = Object.fromEntries(Object.entries(JSON.parse(data)).filter(([, v]) => typeof v === 'string')); } catch { /* start empty */ }
      const start = `(${inside})(${safe(name)}, ${safe(win.location.origin)}, ${safe(saved)}, ${MOST_DATA});`;
      const { text, left } = await pageToRun(html, { name, start });
      if (mine !== turn) return { left, closed: true };

      const outer = win.document.createElement('iframe');
      outer.title = title;
      outer.src = new URL('./preview.html', win.location.href.replace(/[?#].*/, '')).href;
      const loaded = new Promise((resolve) => { outer.addEventListener('load', resolve, { once: true }); });
      frame = outer;
      place.replaceChildren(outer);
      await loaded;
      if (mine !== turn) return { left, closed: true };

      const inner = outer.contentDocument.createElement('iframe');
      // Never add allow-same-origin here: it would let made code read everything XO keeps.
      inner.setAttribute('sandbox', 'allow-scripts allow-forms');
      inner.setAttribute('allow', "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; display-capture 'none'; payment 'none'; usb 'none'; serial 'none'; hid 'none'");
      inner.setAttribute('referrerpolicy', 'no-referrer');
      inner.title = title;
      inner.srcdoc = text;
      const opened = new Promise((resolve) => { ready = resolve; win.setTimeout(resolve, 5000); });
      heard = performance.now();
      count = 0;
      outer.contentDocument.body.replaceChildren(inner);
      box = inner;
      // Time while XO was in the background, or was itself held up, does not count.
      let ticked = performance.now();
      watch = win.setInterval(() => {
        const now = performance.now();
        if (win.document.hidden || now - ticked > 2000) heard = now;
        ticked = now;
        if (now - heard > QUIET) stop('It stopped answering, so XO closed it.');
      }, 500);
      await opened;
      return { left, closed: mine !== turn };
    },
    close,
    running: () => Boolean(box),
    end() { close(); win.removeEventListener('message', listen); },
  };
}
