// The optional posting script: its setup in Settings, and the reels that wait in it.
import { showTime } from '../core/actions.js';
import { el } from './dom.js';

const away = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
const copyBox = (label, value) => el('label', {}, el('span', {}, label), el('textarea', { rows: 4, readOnly: true, value, onfocus: (e) => e.target.select() }));
const PERMISSIONS = 'instagram_basic, instagram_content_publish, pages_show_list, pages_read_engagement';

export const WAITING = { waiting: 'Scheduled', preparing: 'Being uploaded', ready: 'Ready to post', posting: 'Being posted', posted: 'Posted', failed: 'Not posted', missed: 'Not posted', cancelled: 'Cancelled', unsure: 'Please check Instagram' };

async function setup(poster, refresh) {
  const { code, manifest } = await poster.script();
  const address = el('input', { type: 'url', autocomplete: 'off', placeholder: 'https://script.google.com/macros/s/…/exec' });
  const other = el('input', { type: 'password', autocomplete: 'off' });
  const problem = el('p', { class: 'problem', role: 'alert' });
  const save = el('button', { type: 'button', class: 'primary', onclick: async () => {
    save.disabled = true;
    problem.textContent = '';
    try { await poster.connect(address.value, other.value); refresh(); } catch (error) { problem.textContent = error.message; } finally { save.disabled = false; }
  } }, 'Connect and check');
  return el('details', { class: 'steps' }, el('summary', {}, 'Set up the posting script'),
    el('p', {}, el('strong', {}, 'Know this first. '), 'The script holds a Meta key that can post on Instagram in your name. Anyone who can open your Google account or this script could use it. With the permissions below it cannot spend money on ads, read your messages or change your password. To stop it at any time, delete the system user in Meta Business settings.'),
    el('ol', {},
      el('li', {}, 'In the Instagram app, switch to a Creator or Business account and link it to your Facebook Page. Create an app at ', away('https://developers.facebook.com/apps/creation/', 'Meta for Developers'), ' and connect it to your business. Then, in ', away('https://business.facebook.com/settings', 'Meta Business settings'), ', add a system user only for this, called XO posting. Assign it your Page, your Instagram account and your app. Generate a token that never expires, with only: ', el('code', {}, PERMISSIONS)),
      el('li', {}, 'Open ', away('https://script.google.com/home/projects/create', 'a new Google script'), ', delete what is there, and paste this:', copyBox('Script', code)),
      el('li', {}, 'In Project Settings, tick "Show appsscript.json". Open that file in the editor and replace everything with this:', copyBox('Settings file', manifest)),
      el('li', {}, 'In Project Settings, under Script properties, add ', el('code', {}, 'META_KEY'), ' with the token from step 1.'),
      el('li', {}, 'In the editor, choose ', el('code', {}, 'start'), ', press Run and allow it. Google warns that it has not checked the app, because it is your own. You get a test email.'),
      el('li', {}, 'Press Deploy, New deployment, Web app. Run it as Me, with access for Anyone. Copy the web app address and paste it here.')),
    el('div', { class: 'stack' }, el('label', {}, el('span', {}, 'Web app address'), address),
      el('details', {}, el('summary', {}, 'Already set up on another device?'), el('label', {}, el('span', {}, 'Pairing code from that device'), other)), problem, save));
}

export async function posterSettings(poster, { refresh, notice }) {
  const now = await poster.status();
  const box = el('div', { class: 'connectors' }, el('h3', {}, 'Post reels at a set time'));
  if (!now.on) {
    box.append(el('p', {}, 'Optional, free and new: not yet tried with a real account. A small script in your own Google account can post a reel at the time you choose, even with every device off. Only reels you schedule go out. It takes reels up to 45 MB. Photos need Instagram\'s own scheduler.'), await setup(poster, refresh));
    return box;
  }
  const code = el('div');
  box.append(el('p', {}, `Connected to your script. It posts on @${now.username}.`),
    el('div', { class: 'buttons' }, el('button', { type: 'button', onclick: async () => code.replaceChildren(copyBox('Pairing code. Paste it only in XO on your own device.', await poster.pairing())) }, 'Use on another device'),
      el('button', { type: 'button', onclick: async () => { await poster.disconnect(); notice('XO forgot the script on this device. Reels already waiting still go out. To stop the script, delete it in Google Apps Script.'); refresh(); } }, 'Disconnect')), code);
  return box;
}

// The reels in the script, from any device. `sync` tells the plan how each one ended.
export function waitingPart(poster, { act, sync, onError, refresh }) {
  const stop = new AbortController();
  const list = el('div', { class: 'linked' }, el('p', { class: 'note' }, 'Asking your script…'));
  poster.read.posts({}, stop.signal).then(async (posts) => {
    if (await sync(posts)) { refresh(); return; }
    list.replaceChildren(posts.length ? el('ul', { class: 'list' }, posts.map((p) => {
      const area = el('div');
      const title = p.caption.split('\n')[0].slice(0, 80) || p.name;
      return el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, title), el('small', {}, `${WAITING[p.state] ?? 'Unknown'} · ${showTime(p.when)} · @${p.username}`), p.note && el('small', {}, p.note)),
        ['waiting', 'preparing', 'ready'].includes(p.state) && el('button', { type: 'button', class: 'quiet', 'aria-label': `Cancel ${title}`, onclick: () => { try { area.replaceChildren(act({ kind: 'post_cancel', params: { id: p.id, what: title, when: p.when } }, null, refresh)); } catch (error) { onError(error); } } }, 'Cancel')), area);
    })) : el('p', { class: 'empty' }, 'No reel is waiting.'));
  }).catch((error) => { if (error.name !== 'AbortError') list.replaceChildren(el('p', { class: 'problem', role: 'alert' }, `${error.message} Reels already scheduled still go out.`)); });
  list.leave = () => stop.abort();
  return list;
}
