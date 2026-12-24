import { offLimits, siteName, sitePatterns } from './rules.js';

const get = (x) => document.getElementById(x);
const { working } = await chrome.runtime.sendMessage({ working: true });
get('stop').hidden = !working;
get('stop').addEventListener('click', () => { chrome.runtime.sendMessage({ stop: true }); window.close(); });

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const host = /^https?:/.test(tab?.url || '') ? new URL(tab.url).hostname : '';
async function show() {
  const no = host && offLimits(host);
  const on = host && !no && await chrome.permissions.contains({ origins: sitePatterns(host) });
  get('site').textContent = host ? siteName(host) : 'XO cannot work on this page';
  get('about').textContent = !host ? 'Open an ordinary website first.' : no || (on ? 'XO may work here when you ask it to.' : 'XO cannot see this site.');
  get('allow').hidden = !host || Boolean(no) || on;
  const { origins = [] } = await chrome.permissions.getAll();
  const sites = [...new Set(origins.map((o) => siteName(o.replace(/^[^:]*:\/\//, '').replace(/\/.*$/, ''))))].sort();
  get('sites').replaceChildren(...(sites.length ? sites.map((s) => {
    const li = document.createElement('li');
    const remove = document.createElement('button');
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${s}`);
    remove.addEventListener('click', async () => { await chrome.permissions.remove({ origins: sitePatterns(s) }); show(); });
    li.append(s, remove);
    return li;
  }) : ['None yet.']));
}
get('allow').addEventListener('click', async () => { await chrome.permissions.request({ origins: sitePatterns(host) }); show(); });
show();
