// Setting up Instagram and Meta ads, in Settings under Connected apps.
import { el } from './dom.js';

const away = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
const RIGHTS = [
  ['instagram_basic, instagram_content_publish, pages_show_list, pages_read_engagement', 'to post on Instagram'],
  ['ads_read, ads_management', 'only if you want XO to work with ads'],
];

function setup(meta, refresh) {
  const key = el('input', { type: 'password', autocomplete: 'off' });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const save = el('button', { type: 'button', class: 'primary', onclick: async () => {
    save.disabled = true;
    problem.textContent = '';
    try { await meta.connect(key.value); refresh(); } catch (error) { problem.textContent = error.message; } finally { save.disabled = false; }
  } }, 'Save and check');
  return [
    el('p', {}, 'You can write captions, plan posts and share to Instagram without this. Set it up only if you want XO to post reels directly or to work with your ads. It is free, except for what you choose to spend on ads. A laptop is easiest.'),
    el('details', { class: 'steps' }, el('summary', {}, 'Set up Instagram and Meta ads'),
      el('ol', {},
        el('li', {}, 'In the Instagram app, switch to a Creator or Business account and link it to your Facebook Page.'),
        el('li', {}, 'Open ', away('https://business.facebook.com/settings', 'Meta Business settings'), ' and make sure your Page, your Instagram account and your ad account are listed there.'),
        el('li', {}, 'Open ', away('https://developers.facebook.com/apps/creation/', 'Meta for Developers'), ' and create an app. Choose the uses for Instagram content and for ads, and connect it to your business.'),
        el('li', {}, 'Back in Business settings, open Users, System users, and add one called XO. Assign it your Page, Instagram account, ad account and the new app.'),
        el('li', {}, 'Press Generate token, choose your app, set it to never expire, and tick:', el('ul', {}, RIGHTS.map(([names, why]) => el('li', {}, el('code', {}, names), ` (${why})`)))),
        el('li', {}, 'Paste the key here. It stays on this device. Anyone who has it can post and spend in your name, so never send it to anybody.')),
      el('div', { class: 'stack' }, el('label', {}, el('span', {}, 'Meta key'), key), problem, save))];
}

export async function metaSettings(meta, { refresh, notice }) {
  const now = await meta.status();
  const box = el('div', { class: 'connectors' }, el('h3', {}, 'Instagram and Meta ads'));
  if (!now.on) { box.append(...setup(meta, refresh)); return box; }
  const row = (what, name, chosen, label) => {
    const list = now.lists[what];
    return el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, name), el('small', {}, chosen ? `Connected: ${label(chosen)}` : 'This key does not cover it.')),
      list.length > 1 && el('select', { 'aria-label': `Account for ${name}`, onchange: async (e) => { await meta.choose(what, e.target.value); refresh(); } }, list.map((a) => el('option', { value: a.id, selected: a.id === chosen?.id }, label(a))))));
  };
  box.append(el('ul', { class: 'list' }, row('instagram', 'Instagram', now.instagram, (a) => `@${a.username}`), row('ads', 'Meta ads', now.ads, (a) => `${a.name || a.id} (${a.currency})`)),
    el('p', { class: 'note' }, 'XO asks every time before it posts, starts an ad or changes a budget.'),
    el('button', { type: 'button', onclick: async () => { await meta.disconnect(); notice('The key is removed from this device. To cancel it completely, remove the system user in Meta Business settings.'); refresh(); } }, 'Disconnect Meta'));
  return box;
}
