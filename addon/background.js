// The add-on's guard. XO's page asks; this file checks the rules, asks the person, then lets hands.js act.
import { judge, offLimits, readAddress, siteName, sitePatterns } from './rules.js';

const XO = 'https://officialakshitajain-design.github.io/xo/';
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
let task = null; // one piece of work at a time

// ---------- asking the person, in the add-on's own window, which no website can press ----------

const questions = new Map();
async function askPerson(question) {
  const id = crypto.randomUUID();
  const current = task;
  const answer = new Promise((resolve) => { questions.set(id, { question, resolve, task: current }); });
  const view = await chrome.windows.create({ url: `ask.html#${id}`, type: 'popup', width: 460, height: 480, focused: true });
  const entry = questions.get(id);
  entry.window = view.id;
  if (current?.stopped) entry.resolve(false);
  const yes = await answer;
  questions.delete(id);
  chrome.windows.remove(view.id).catch(() => {});
  if (current?.stopped) throw new Error('Stopped.');
  return yes;
}
chrome.windows.onRemoved.addListener((id) => { for (const q of questions.values()) if (q.window === id) q.resolve(false); });

const OWN = chrome.runtime.getURL('');
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.stop) { stop('You pressed Stop.'); return; }
  if (!sender.url?.startsWith(OWN)) return; // everything below is only for the add-on's own windows
  if (message.working) reply({ working: Boolean(task) });
  else if (message.show) reply(questions.get(message.show)?.question || null);
  else if (message.answer) questions.get(message.answer)?.resolve(message.yes === true);
});

// ---------- which sites ----------

const allowed = (host) => chrome.permissions.contains({ origins: sitePatterns(host) });

// XO may be on a site only if it is not off limits, the person allowed it, and it belongs to this piece of work.
async function admit(url) {
  const current = task;
  const no = offLimits(url.hostname, current.brain);
  if (no) throw new Error(no);
  const site = siteName(url.hostname);
  if (!(await allowed(url.hostname))) {
    const yes = await askPerson({ kind: 'site', host: url.hostname, title: `Let XO work on ${site}?`, lines: ['XO will see what you see there, including when you are signed in. It asks again before it sends, posts, buys or deletes anything.', 'You can take this back from XO\'s button in the toolbar.'] });
    if (!yes || !(await allowed(url.hostname))) throw new Error(`You did not allow XO on ${site}.`);
  } else if (current.brain && !current.sites.has(site)) {
    if (!(await askPerson({ title: `Go to ${site} as well?`, lines: ['This is a different site from the one XO was working on.', url.href.slice(0, 500)], yes: 'Go there' }))) throw new Error(`You did not want XO to go to ${site}.`);
  }
  current.sites.add(site);
}

// ---------- the tab XO works in ----------

const alive = (current) => { if (current.stopped || current !== task) throw new Error('Stopped.'); };

async function settle(current) {
  await wait(250);
  let calm = 0;
  for (let i = 0; i < 100 && calm < 2; i += 1) {
    alive(current);
    const tab = await chrome.tabs.get(current.tab).catch(() => { throw new Error('The tab was closed.'); });
    calm = tab.status === 'complete' ? calm + 1 : 0;
    await wait(150);
  }
}

async function pickTab(current) {
  if (current.tab) return;
  // The page the person looked at last, other than XO itself.
  const tabs = (await chrome.tabs.query({})).filter((t) => t.id !== current.xoTab && !t.incognito).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  if (!tabs.length) throw new Error('There is no other page open. Tell XO which site to open.');
  current.tab = tabs[0].id;
}

const HIDDEN = 'XO is not allowed on that page yet. Go to the page, press XO\'s button in the toolbar and allow the site, then ask again.';

async function here(current) {
  alive(current);
  await pickTab(current);
  const tab = await chrome.tabs.get(current.tab).catch(() => { throw new Error('The tab was closed.'); });
  if (!tab.url || !/^https?:/.test(tab.url)) throw new Error(HIDDEN);
  await admit(new URL(tab.url));
  alive(current);
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['hands.js'] });
  await inPage(current, 'mark', true);
  current.marked.add(tab.id);
  return tab;
}

async function inPage(current, name, ...args) {
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: current.tab }, args: [name, args],
    func: (n, a) => { try { return { value: globalThis.xoHands[n](...a) }; } catch (error) { return { error: error.message }; } } });
  if (!result) throw new Error('XO could not read that page.');
  if (result.error) throw new Error(result.error);
  return result.value;
}

async function open(current, address) {
  const url = readAddress(address);
  await admit(url);
  alive(current);
  if (current.own) await chrome.tabs.update(current.tab, { url: url.href, active: true });
  else {
    current.tab = (await chrome.tabs.create({ url: url.href, active: true })).id; // never over a page the person has open
    current.own = true;
  }
  await settle(current);
}

async function look(current) {
  await here(current);
  const page = await inPage(current, 'look');
  if (page.card) throw new Error('This page asks for card or payment details, so XO stopped here. Please finish it yourself.');
  return page;
}

async function act(current, what, ref, value = '') {
  await here(current);
  const facts = await inPage(current, 'facts', ref);
  const verdict = judge(what, facts);
  if (verdict.no) throw new Error(verdict.no);
  if (verdict.ask) {
    const tab = await chrome.tabs.get(current.tab);
    const site = siteName(new URL(tab.url).hostname);
    const yes = await askPerson({ title: `Press "${facts.label || 'a button with no name'}" on ${site}?`, yes: 'Press it',
      lines: [verdict.ask, ...(facts.to && siteName(facts.to) !== site ? [`It goes to another site: ${facts.to}`] : [])], sends: facts.sends });
    if (!yes) throw new Error(`You did not allow "${facts.label}". Nothing was pressed.`);
  }
  alive(current);
  if (what === 'click' && facts.link && (facts.blank || siteName(new URL(facts.href).hostname) !== siteName(new URL((await chrome.tabs.get(current.tab)).url).hostname))) {
    const url = readAddress(facts.href); // another site or a new tab: check it before going
    await admit(url);
    alive(current);
    await chrome.tabs.update(current.tab, { url: url.href });
  } else await inPage(current, 'act', what, ref, String(value).slice(0, 5000), facts.print);
  await settle(current);
  return { label: facts.label };
}

// ---------- the few things XO's page can ask for ----------

const JOBS = {
  look,
  open: (t, m) => open(t, String(m.address)),
  click: (t, m) => act(t, 'click', m.ref),
  type: (t, m) => act(t, 'type', m.ref, m.value),
  choose: (t, m) => act(t, 'choose', m.ref, m.value),
  enter: (t, m) => act(t, 'enter', m.ref),
  scroll: async (t, m) => { await here(t); await inPage(t, 'scroll', m.down !== false); await wait(300); },
  back: async (t) => { await here(t); await chrome.tabs.goBack(t.tab).catch(() => { throw new Error('There is no earlier page.'); }); await settle(t); },
  // Only tabs on allowed sites have an address here. The browser hides the rest from XO.
  tabs: async (t) => {
    const all = (await chrome.tabs.query({})).filter((x) => x.id !== t.xoTab);
    const seen = all.filter((x) => x.url && /^https?:/.test(x.url) && !offLimits(new URL(x.url).hostname, t.brain) && (!t.brain || t.sites.has(siteName(new URL(x.url).hostname))));
    return { tabs: seen.map((x) => ({ id: x.id, title: (x.title || '').slice(0, 100), site: siteName(new URL(x.url).hostname) })), hidden: all.length - seen.length };
  },
  switch: async (t, m) => {
    const tab = await chrome.tabs.get(m.id).catch(() => null);
    if (!tab?.url) throw new Error(HIDDEN);
    await admit(new URL(tab.url));
    alive(t);
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
    Object.assign(t, { tab: tab.id, own: false });
  },
  audit: async (t, m) => {
    if (m.address) {
      const url = readAddress(String(m.address));
      await admit(url);
      const id = 'xo-errors';
      await chrome.scripting.unregisterContentScripts({ ids: [id] }).catch(() => {});
      await chrome.scripting.registerContentScripts([{ id, js: ['watch-errors.js'], matches: sitePatterns(url.hostname), world: 'MAIN', runAt: 'document_start', persistAcrossSessions: false }]);
      await open(t, url.href);
    }
    await here(t);
    const page = await inPage(t, 'audit');
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: t.tab }, world: 'MAIN', func: () => [...(window.__xoErrors || [])] });
    // Links that might do something when opened are left out of a test.
    const links = page.links.map((l) => ({ ...l, safe: judge('click', { link: true, label: l.label, path: new URL(l.href).pathname + new URL(l.href).search }).go === true }));
    return { ...page, links, errors: (Array.isArray(result) ? result : []).slice(0, 20).map((e) => String(e).slice(0, 200)) };
  },
};

function badge(text) { chrome.action.setBadgeText({ text }); if (text) chrome.action.setBadgeBackgroundColor({ color: '#f2a93b' }); }

function finish(current) {
  if (task === current) task = null;
  badge('');
  chrome.scripting.unregisterContentScripts({ ids: ['xo-errors'] }).catch(() => {});
  for (const q of questions.values()) if (q.task === current) q.resolve(false);
  for (const id of current.marked) chrome.scripting.executeScript({ target: { tabId: id }, func: () => globalThis.xoHands?.mark(false) }).catch(() => {});
}
function stop(reason) {
  if (!task) return;
  const current = task;
  current.stopped = true;
  try { current.port.postMessage({ stopped: reason }); } catch { /* XO's page is already closed */ }
  finish(current);
}

chrome.runtime.onConnectExternal.addListener((port) => {
  if (!port.sender?.url?.startsWith(XO) || port.sender.frameId !== 0) { port.disconnect(); return; }
  let mine = null;
  port.onDisconnect.addListener(() => { if (mine && mine === task) stop('XO was closed.'); });
  port.onMessage.addListener(async (m) => {
    const reply = (extra) => { try { port.postMessage({ n: m.n, ...extra }); } catch { /* closed */ } };
    try {
      if (m.do === 'hello') return reply({ value: { version: chrome.runtime.getManifest().version } });
      if (m.do === 'ping') return reply({ value: true }); // keeps the add-on awake while the person decides
      if (m.do === 'begin') {
        if (task) throw new Error('XO is already working in your browser. Stop that first.');
        mine = { port, brain: m.brain === true, sites: new Set((m.sites || []).map((s) => siteName(readAddress(String(s)).hostname))), xoTab: port.sender.tab.id, marked: new Set(), stopped: false, tab: null, own: false };
        task = mine;
        badge('ON');
        return reply({ value: true });
      }
      if (!mine || mine !== task) throw new Error('Stopped.');
      if (m.do === 'end') {
        if (m.back) await chrome.tabs.update(mine.xoTab, { active: true }).catch(() => {});
        finish(mine);
        return reply({ value: true });
      }
      if (!Object.hasOwn(JOBS, m.do)) throw new Error('XO does not know that step.');
      const value = await JOBS[m.do](mine, m);
      return reply({ value: value ?? true });
    } catch (error) { return reply({ error: error.message }); }
  });
});
