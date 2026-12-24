// The Alerts screen, the line above the chat, and the one-time question about news and warnings.
import { AREAS } from '../core/areas.js';
import { clock, dangerReport, makePlace, UNKNOWN_HELP } from '../core/bulletins.js';
import { el } from './dom.js';

const EVERY = 10 * 60000;

export const itemList = (items) => el('ul', { class: 'items' }, items.map((i) => el('li', { class: i.serious ? 'serious' : '' },
  el('strong', {}, i.link ? el('a', { href: i.link, target: '_blank', rel: 'noopener noreferrer' }, i.title) : i.title),
  i.text && el('span', {}, i.text), i.meta && el('small', {}, i.meta))));

export function createAlerts({ store, source, log, openScreen, onError }) {
  const banner = el('div', { class: 'warning-bar', role: 'status', hidden: true });
  let last = null; // the newest check, good or bad
  let running = null;

  const place = async () => { const p = await store.get('place'); return p ? makePlace(p.state, p.code, p) : null; };
  const allowed = () => store.get('bulletins');

  async function check(signal) {
    const [warnings, quakes, where] = await Promise.all([source.warnings(signal), source.quakes(signal), place()]);
    last = { warnings, quakes, triedAt: Date.now() };
    if (warnings.ok) await store.set('lastWarnings', warnings);
    showBanner(where, (await store.get('lastWarnings')) ?? null);
    return dangerReport({ warnings, quakes, place: where });
  }

  function showBanner(where, saved) {
    if (!where || !last) { banner.hidden = true; return; }
    // If this check failed, warnings from the last good one still count until they end.
    const known = last.warnings.ok ? last.warnings : saved;
    const serious = known ? dangerReport({ warnings: known, quakes: { ok: false }, place: where }).serious : [];
    const parts = serious.slice(0, 2).map((w) => `${w.level} warning: ${w.event}, ${where.district}, until ${clock(w.ends)}`);
    if (serious.length > 2) parts.push(`${serious.length - 2} more`);
    if (!last.warnings.ok) parts.push(`Could not check for new warnings at ${clock(last.triedAt)}${saved ? `. Last good check: ${clock(saved.at)}` : ''}`);
    banner.hidden = !parts.length;
    banner.classList.toggle('serious', serious.length > 0);
    banner.replaceChildren(el('span', {}, parts.join('. ')), el('button', { type: 'button', onclick: () => openScreen('alerts') }, 'See alerts'));
  }

  async function autoCheck() {
    if (document.hidden || running || (last && Date.now() - last.triedAt < EVERY - 5000)) return;
    if (!(await allowed()) || !(await place())) return;
    running = check().catch(() => {}).finally(() => { running = null; });
    await running;
  }
  setInterval(autoCheck, EVERY);
  document.addEventListener('visibilitychange', autoCheck);

  async function allow(yes) {
    await store.set('bulletins', yes);
    await log({ decision: yes ? 'allowed' : 'refused', title: 'Get news, official warnings and earthquakes', worked: true });
    if (!yes) { last = null; banner.hidden = true; }
  }

  const ABOUT = 'News comes from GDELT and Wikipedia, official warnings from India\'s SACHET through a free copy run by a volunteer, and earthquakes from the US Geological Survey. XO picks your warnings on this device. It sends a news topic only when you ask for one. You can turn this off in Alerts.';

  function permission(after) {
    const decide = async (yes) => {
      await allow(yes);
      card.querySelector('.asks').textContent = yes ? 'You allowed news and warnings' : 'You did not allow news and warnings';
      card.classList.add('finished');
      card.querySelector('.buttons').remove();
      await after(yes);
    };
    const card = el('section', { class: 'permission', 'aria-label': 'Permission needed' },
      el('p', { class: 'asks' }, 'XO needs your permission'), el('h3', {}, 'Get news and warnings from now on?'), el('p', { class: 'note' }, ABOUT),
      el('div', { class: 'buttons' }, el('button', { type: 'button', class: 'primary', onclick: () => decide(true).catch(onError) }, 'Allow news and warnings'),
        el('button', { type: 'button', onclick: () => decide(false).catch(onError) }, "Don't allow")));
    return card;
  }

  function placeForm(now, saved) {
    const option = (value, name, chosen) => el('option', { value, selected: value === chosen }, name);
    const state = el('select', {}, option('', 'Choose', ''), Object.keys(AREAS).map((s) => option(s, s, now?.state)));
    const district = el('select');
    const fill = () => district.replaceChildren(option('', 'Choose', ''), ...(AREAS[state.value] ?? []).map(([code, name]) => option(code, name, now?.code)));
    state.addEventListener('change', fill);
    fill();
    return el('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault();
      const chosen = makePlace(state.value, district.value);
      if (!chosen) { onError(new Error('Choose your state and district first.')); return; }
      const at = await source.findPlace(chosen.district, chosen.state).catch(() => null);
      await store.set('place', { state: chosen.state, code: chosen.code, ...at });
      last = null;
      saved();
    } },
    el('label', {}, el('span', {}, 'State'), state), el('label', {}, el('span', {}, 'District'), district),
    el('p', { class: 'note' }, 'Saved only on this device. The district\'s name goes to Open-Meteo once, to measure how far earthquakes are.'),
    el('button', { class: 'primary' }, 'Save my district'));
  }

  function watcherHelp(where) {
    const area = el('div', { class: 'stack' });
    const make = async () => {
      const script = el('textarea', { rows: 8, readOnly: true, value: await source.watcher(where), 'aria-label': 'Watcher script', onfocus: (e) => e.target.select() });
      area.replaceChildren(el('ol', {},
        el('li', {}, 'On your laptop, open ', el('a', { href: 'https://script.google.com/create', target: '_blank', rel: 'noopener noreferrer' }, 'script.google.com'), ' and sign in.'),
        el('li', {}, 'Delete the few lines already there. Copy everything from the box below and paste it.'),
        el('li', {}, 'Press Save. In the list next to Debug choose "start", then press Run.'),
        el('li', {}, 'Google asks for permission to read SACHET, Wikipedia, add to your calendar, email you and run on a timer. Google also says the app is not verified, because you made it yourself: choose Advanced, then Go to the project.'),
        el('li', {}, 'A test arrives in about 2 minutes. Check that it shows on your phone, tablet and laptop. Each needs the Google Calendar app, signed in, with notifications on.')),
      script, el('p', { class: 'note' }, 'To stop it, choose "stop" in the same list and press Run. If you change your district, paste a new copy and run "start" again.'));
    };
    area.append(el('button', { type: 'button', onclick: () => make().catch(onError) }, 'Show me how'));
    return area;
  }

  async function screen() {
    const where = await place();
    const on = await allowed();
    const again = () => openScreen('alerts');
    const report = el('div', { 'aria-live': 'polite' });
    const refresh = async () => {
      report.replaceChildren(el('p', { class: 'note' }, 'Checking…'));
      const result = await check();
      report.replaceChildren(el('p', { class: 'report' }, result.text), itemList(result.items), el('p', { class: 'source' }, el('a', { href: result.link, target: '_blank', rel: 'noopener noreferrer' }, result.source)));
    };
    const failed = () => report.replaceChildren(el('p', { class: 'problem' }, `Something went wrong, so I don't know if there is a danger. ${UNKNOWN_HELP}`));
    const page = el('div', { class: 'page' }, el('h1', {}, 'Alerts'));
    if (!on) page.append(permission(again));
    else {
      page.append(report, el('button', { type: 'button', onclick: () => refresh().catch(failed) }, 'Check again'));
      refresh().catch(failed);
    }
    page.append(el('h2', {}, where ? `Your district: ${where.district}, ${where.state}` : 'Your district'), placeForm(where, again));
    if (where) page.append(el('h2', {}, 'Warn me when XO is closed'), el('p', {}, 'XO can only check while it is open. A small free script in your own Google account can keep watching and notify all your devices about serious warnings, usually within 15 to 30 minutes. It also emails you the news part of your newspaper every morning. It is an extra: keep your phone\'s emergency alerts on.'), watcherHelp(where));
    if (on) page.append(el('h2', {}, 'Turn off'), el('button', { type: 'button', onclick: () => allow(false).then(again, onError) }, 'Stop news and warnings'));
    return page;
  }

  return { banner, screen, permission, check, allowed, autoCheck, place };
}
