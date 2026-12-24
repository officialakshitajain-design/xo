// Turns made code into a page that is safe to run in the closed preview frame, or to save as a file.
// It only reads the code. DOMParser makes a dead copy: it runs no scripts and loads nothing.

import { parse } from '../vendor/acorn.js';

export const LONGEST_CODE = 400000;
const LOOPS = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement']);
const isScript = (type) => !type || /^(?:module|text\/javascript|application\/javascript)$/i.test(type);

// The policy inside the page. Only these exact scripts may run, and nothing may be fetched.
const policy = (prints) => `default-src 'none'; script-src ${prints.map((p) => `'sha256-${p}'`).join(' ') || "'none'"}; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none'`;

async function fingerprint(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return btoa(String.fromCharCode(...bytes));
}

function read(code, module) {
  try {
    return parse(code, { ecmaVersion: 'latest', sourceType: module ? 'module' : 'script', allowReturnOutsideFunction: false });
  } catch (error) {
    throw new Error(`The code has a mistake on line ${error.loc?.line ?? '?'}: ${error.message.replace(/\s*\(\d+:\d+\)$/, '')}.`);
  }
}

// Puts a call to `name` at the start of the script, of every function and of every loop.
export function addGuards(code, name, module = false) {
  const tree = read(code, module);
  const edits = [];
  const put = (at, text, order = 0) => edits.push({ at, text, order });
  const call = `${name}();`;
  let imports = false;

  // `depth` keeps wrapped parts nested correctly when several start or end at the same place.
  const visit = (node, depth) => {
    if (!node || typeof node.type !== 'string') return;
    if (/^(?:Import|Export(?:All|Named|Default))/.test(node.type)) imports = true;
    const { body } = node;
    if (LOOPS.has(node.type)) {
      if (body.type === 'BlockStatement') put(body.start + 1, call, depth);
      else { put(body.start, `{${call}`, depth); put(body.end, '}', -depth); }
    } else if (/Function/.test(node.type) && body) {
      if (body.type === 'BlockStatement') {
        // "use strict" must stay the first thing in a function.
        const last = body.body.filter((s) => s.directive).at(-1);
        put(last ? last.end : body.start + 1, last ? `;${call}` : call, depth);
      } else {
        // An arrow's short body may sit in brackets, which belong around it: x => (guard(), (body)).
        const from = code.lastIndexOf('=>', body.start) + 2;
        put(afterArrow(code, node, from), `(${name}(),(`, depth);
        put(node.end, '))', -depth);
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'type' || key === 'start' || key === 'end') continue;
      if (Array.isArray(value)) for (const v of value) visit(v, depth + 1);
      else if (value && typeof value === 'object') visit(value, depth + 1);
    }
  };
  visit(tree, 1);
  if (imports) throw new Error('The code loads or shares parts with other files ("import" or "export"). It must be one complete file.');

  const first = tree.body.filter((s) => s.directive).at(-1);
  put(first ? first.end : (code.startsWith('#!') ? code.indexOf('\n') : 0), first ? `;${call}` : call, 0);
  edits.sort((a, b) => a.at - b.at || a.order - b.order);
  let out = '';
  let at = 0;
  for (const e of edits) { out += code.slice(at, e.at) + e.text; at = e.at; }
  return out + code.slice(at);
}

// The place just after an arrow, found from the end of its inputs so that text inside them cannot fool it.
function afterArrow(code, node, fallback) {
  let at = node.params.length ? node.params.at(-1).end : node.start;
  for (; at < node.body.start; at += 1) {
    if (code.startsWith('//', at)) at = code.indexOf('\n', at);
    else if (code.startsWith('/*', at)) at = code.indexOf('*/', at) + 1;
    else if (code.startsWith('=>', at)) return at + 2;
  }
  return fallback;
}

// Text that cannot end the script it is written in.
const inScript = (code) => code.replace(/<(?=\/script|!--)/gi, '\\x3C');

// Reads made code once. Gives the dead page, its scripts and what had to be left out.
export function readPage(html) {
  const text = String(html ?? '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
  if (!text.trim()) throw new Error('There is no code yet.');
  if (text.length > LONGEST_CODE) throw new Error('This is too long to run here. XO is for small pages and apps.');
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const left = [];
  // The insides of <template> are kept apart by the browser, so each is cleaned like the page itself.
  const parts = [doc];
  for (const part of parts) parts.push(...[...part.querySelectorAll('template')].map((t) => t.content));
  const find = (what) => parts.flatMap((p) => [...p.querySelectorAll(what)]);
  const leave = (node, what) => { left.push(what); node.remove(); };

  for (const node of find('meta[http-equiv], base')) node.remove();
  for (const node of find('iframe, frame, object, embed, portal, fencedframe')) leave(node, 'a page inside the page');
  for (const node of find('link')) if (/^https?:|^\/\//i.test(node.getAttribute('href') ?? '')) leave(node, /style|font/i.test(node.rel + node.href) ? 'a style or font from the internet' : 'a link to another file'); else node.remove();
  for (const node of find('img, source, video, audio, image')) {
    const from = node.getAttribute('src') ?? node.getAttribute('href') ?? node.getAttribute('xlink:href') ?? '';
    if (from && !/^(?:data|blob):/i.test(from)) { left.push('a picture or sound that is not inside the file'); for (const a of ['src', 'srcset', 'href', 'xlink:href']) node.removeAttribute(a); }
    node.removeAttribute('srcset');
  }

  const scripts = [];
  for (const node of [...doc.querySelectorAll('script')]) {
    if (node.hasAttribute('src')) { leave(node, 'code from the internet'); continue; }
    if (!isScript(node.type)) { if (node.type === 'importmap' || node.type === 'speculationrules') node.remove(); continue; }
    scripts.push({ node, code: node.textContent, module: /module/i.test(node.type) });
  }

  // onclick="..." becomes a normal listener, because the policy lets no code run from inside a tag.
  const handlers = [];
  for (const node of doc.querySelectorAll('*')) {
    for (const { name, value } of [...node.attributes]) {
      if (/^on/i.test(name) && name in node) {
        node.removeAttribute(name);
        if (!value.trim()) continue;
        if (!node.dataset.xo) node.dataset.xo = String(handlers.length + 1);
        const target = ['BODY', 'HTML'].includes(node.tagName) && /^on(?:load|resize|hashchange|beforeunload)$/i.test(name) ? 'window' : `document.querySelector('[data-xo="${node.dataset.xo}"]')`;
        handlers.push(`${target}.addEventListener(${JSON.stringify(name.slice(2).toLowerCase())}, function (event) { if ((function (event) { ${value}\n}).call(this, event) === false) event.preventDefault(); });`);
      } else if (/^(?:href|action|formaction|xlink:href)$/i.test(name) && /^\s*javascript:/i.test(value)) node.setAttribute(name, '#');
    }
  }
  if (handlers.length) {
    const node = doc.createElement('script');
    doc.body.append(node);
    // It goes first, so a listener for "load" is there in time, but the page's own functions are looked up only when used.
    scripts.push({ node, code: handlers.join('\n'), module: false });
  }
  for (const s of scripts) read(s.code, s.module); // a mistake is reported before anything runs
  return { doc, scripts, left: [...new Set(left)] };
}

async function finish({ doc, scripts }, change, before = '') {
  const codes = scripts.map((s) => inScript(change(s.code, s.module)));
  scripts.forEach((s, i) => { s.node.textContent = codes[i]; for (const a of ['nonce', 'integrity', 'async', 'defer']) s.node.removeAttribute(a); });
  const meta = doc.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  const starts = before ? [before] : [];
  meta.content = policy(await Promise.all([...starts, ...codes].map(fingerprint)));
  if (before) meta.content += "; require-trusted-types-for 'script'"; // see `trustedTypes` in preview.js
  const first = starts.map((code) => { const s = doc.createElement('script'); s.textContent = code; return s; });
  if (!doc.querySelector('meta[name=viewport]')) {
    const view = doc.createElement('meta');
    view.name = 'viewport';
    view.content = 'width=device-width, initial-scale=1';
    doc.head.prepend(view);
  }
  const charset = doc.createElement('meta');
  charset.setAttribute('charset', 'utf-8');
  doc.head.querySelectorAll('meta[charset]').forEach((m) => m.remove());
  doc.head.prepend(charset, meta, ...first);
  // This text goes only into the closed frame or a saved file, never into XO's own page.
  return `<!doctype html>\n${doc.documentElement.outerHTML}\n`;
}

// The page for the preview: with checks in every loop, and `start` running before everything else.
export function pageToRun(html, { name, start }) {
  const page = readPage(html);
  return finish(page, (code, module) => addGuards(code, name, module), inScript(start)).then((text) => ({ text, left: page.left }));
}

// The page as a file to keep: the same code without XO's checks.
export const pageToSave = (html) => finish(readPage(html), (code) => code);
