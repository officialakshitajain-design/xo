// Shows XO working in the browser: each step, a Stop button and what it found.
import { runBrowse } from '../core/browse.js';
import { el } from './dom.js';

const GUIDE = 'https://github.com/officialakshitajain-design/xo/archive/refs/heads/main.zip';

export function createBrowse({ link, getBrain, platform }) {
  let place = null; // where in the chat the next piece of work is shown

  async function run(plan) {
    const control = new AbortController();
    const steps = el('ol', { class: 'steps-done' });
    const head = el('p', { class: 'asks', role: 'status' }, 'XO is working in your browser');
    const stop = el('button', { type: 'button', class: 'primary', onclick: () => control.abort() }, 'Stop');
    const answer = el('p', { class: 'message found', hidden: true });
    const panel = el('section', { class: 'permission', 'aria-label': 'Browser work' }, head, steps, stop, answer);
    place?.(panel);
    const onStep = (text) => { steps.append(el('li', {}, text)); panel.scrollIntoView({ block: 'nearest' }); };
    const finish = (title, text) => {
      stop.remove();
      panel.classList.add('finished');
      head.textContent = title;
      answer.textContent = text;
      answer.hidden = !text;
      panel.scrollIntoView({ block: 'nearest' });
    };
    try {
      const brain = plan.mode === 'goal' ? await getBrain() : null;
      if (plan.mode === 'goal' && !brain?.canSuggest) throw new Error('I can\'t plan an open task like that by myself. Give me exact steps, such as "open example.com and click Contact".');
      const result = await link.use({ brain: plan.mode === 'goal', sites: plan.sites, signal: control.signal }, (hands) => runBrowse(plan, { hands, onStep, brain, signal: control.signal }));
      finish('XO has finished in your browser', result.text);
    } catch (error) {
      if (control.signal.aborted || /^Stopped/.test(error.message)) { finish('Stopped', ''); return; }
      finish('XO stopped before the end', error.message);
      error.shown = true;
      throw error;
    }
  }

  async function settings() {
    if (platform !== 'desktop') return [el('p', {}, 'XO can work in your browser on the laptop. The iPad and Android versions of Chrome do not allow add-ons, so it cannot do this here.')];
    const version = await link.version();
    if (version) return [el('p', {}, `The browser add-on is connected (version ${version}). To allow or remove a site, press XO's button in the browser's toolbar.`)];
    return [
      el('p', {}, 'With a free add-on for Chrome or Edge, XO can read pages, press links, fill in forms and test websites on this laptop. It sees only the sites you allow.'),
      el('ol', {}, el('li', {}, el('a', { href: GUIDE, target: '_blank', rel: 'noopener' }, 'Download XO\'s files'), ', then right-click the file and choose Extract All.'),
        el('li', {}, 'Type chrome://extensions in the address bar (in Edge: edge://extensions).'),
        el('li', {}, 'Turn on Developer mode, press Load unpacked, and choose the folder called addon inside the extracted folder.'),
        el('li', {}, 'Come back here and reload this page. Keep the extracted folder, because the browser runs the add-on from it.'))];
  }

  return { run, settings, showIn: (put) => { place = put; } };
}
