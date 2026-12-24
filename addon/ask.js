import { sitePatterns } from './rules.js';

const id = location.hash.slice(1);
const get = (x) => document.getElementById(x);
const line = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
const q = await chrome.runtime.sendMessage({ show: id });
if (!q) window.close();
get('title').textContent = q.title;
get('lines').append(...q.lines.map((t) => line('p', t)));
get('sends').append(...(q.sends || []).map((t) => line('li', t)));
if (q.yes) get('yes').textContent = q.yes;
setTimeout(() => { get('yes').disabled = false; }, 700); // so a click meant for the page cannot land here
get('no').addEventListener('click', () => chrome.runtime.sendMessage({ answer: id, yes: false }));
get('yes').addEventListener('click', async () => {
  // The browser then shows its own question too. Only that one gives access.
  if (q.kind === 'site' && !(await chrome.permissions.request({ origins: sitePatterns(q.host) }))) { get('problem').textContent = 'The browser did not give access.'; return; }
  chrome.runtime.sendMessage({ answer: id, yes: true });
});
