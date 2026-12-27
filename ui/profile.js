// The Instagram profile check. XO reads a screenshot on the device, or asks Meta if the person connected it.
// XO never opens or reads Instagram's pages by itself, because Instagram does not allow that.
import { auditProfile, cleanUsername, readCount, readScreen, summary } from '../core/profile.js';
import { readWords, stopReading } from '../adapters/read-words.js';
import { el } from './dom.js';

const LEVEL = { stops: 'Stops new people', important: 'Important', small: 'Small' };
const who = (username) => (username ? `@${username}` : 'an Instagram profile');
const number = (n) => (n === null || n === undefined ? '' : n.toLocaleString('en-IN'));

const finding = (f) => el('li', { class: f.level }, el('small', { class: 'level' }, LEVEL[f.level]), el('strong', {}, f.title), el('span', {}, f.why),
  f.fix && el('span', {}, el('b', {}, 'Fix: '), f.fix.how),
  f.fix?.code && el('textarea', { rows: f.fix.code.split('\n').length + 1, readOnly: true, value: f.fix.code, 'aria-label': `Text to copy: ${f.title}`, onfocus: (e) => e.target.select() }),
  f.fix?.draft && el('small', {}, 'A draft from your own words. Change anything before you use it.'));

export function createProfileCheck({ meta, said, log, onError }) {
  async function card({ username = '', mine = false }) {
    const linked = (await meta.status().catch(() => null))?.instagram;
    const name = username || (mine && linked ? linked.username.toLowerCase() : '');
    const box = el('section', { class: 'permission site-card profile-card', 'aria-label': 'Instagram profile check' });
    if (linked && name) {
      box.append(el('p', { class: 'note', role: 'status' }, `Asking Meta about @${name}…`));
      queueMicrotask(() => meta.read.profile({ username: name }).then((facts) => report(box, { ...facts, fromMeta: true }), (error) => pictures(box, name, `${error.message} A screenshot works too.`)).catch(onError));
    } else pictures(box, name);
    return box;
  }

  function pictures(box, username, trouble = '') {
    const status = el('p', { class: 'note', role: 'status' });
    const problem = el('p', { class: 'problem', role: 'alert' }, trouble);
    const file = el('input', { type: 'file', accept: 'image/*', multiple: true, onchange: () => read().catch(onError) });
    const read = async () => {
      const chosen = [...file.files].slice(0, 4);
      if (!chosen.length) return;
      file.disabled = true;
      problem.textContent = '';
      try {
        let facts = null;
        for (const [i, picture] of chosen.entries()) {
          status.textContent = `Reading ${chosen.length > 1 ? `picture ${i + 1} of ${chosen.length}` : 'the picture'} on this device. The first time takes longer…`;
          const seen = readScreen(await readWords(picture), username);
          if (seen.found && !facts) facts = seen;
          else if (facts && seen.found && seen.bio.length > facts.bio.length) facts = { ...facts, bio: seen.bio, link: seen.link || facts.link };
        }
        status.textContent = '';
        if (facts) await report(box, facts);
        else problem.textContent = 'I could not find the followers count in that picture. Take the screenshot at the very top of the profile, with the bio and the numbers showing.';
      } catch (error) {
        status.textContent = '';
        problem.textContent = error.message;
      } finally { file.disabled = false; file.value = ''; stopReading().catch(() => {}); }
    };
    box.replaceChildren(el('h3', {}, username ? `Check @${username}` : 'Check an Instagram profile'),
      el('p', {}, 'Instagram does not let apps read profiles by themselves, so show me the profile and I will do the rest.'),
      el('ol', {}, el('li', {}, el('a', { href: username ? `https://www.instagram.com/${username}/` : 'https://www.instagram.com/', target: '_blank', rel: 'noopener noreferrer' }, username ? `Open @${username} on Instagram` : 'Open Instagram'), username ? '.' : ' and go to the profile.'),
        el('li', {}, 'Take a screenshot of the top, with the bio and the numbers. If the bio ends in "more", tap it first.'), el('li', {}, 'Choose it here.')),
      el('label', { class: 'file' }, el('span', {}, 'Screenshot of the profile'), file), status, problem,
      el('p', { class: 'note' }, 'The picture is read on this device and is not sent or kept.'),
      el('button', { type: 'button', onclick: () => report(box, { username, typed: true }).catch(onError) }, 'Type it instead'));
  }

  async function report(box, start) {
    const facts = { name: '', bio: '', link: '', posts: null, followers: null, following: null, about: '', lastPost: null, isPrivate: false, ...start };
    const head = el('p', { class: 'summary', role: 'status' });
    const list = el('ol', { class: 'findings' });
    const fine = el('ul', { class: 'where' });
    const fineTitle = el('summary', {});
    const gaps = el('ul', { class: 'where' });
    const title = el('h3', {});
    let result;
    const draw = () => {
      result = auditProfile(facts);
      if (start.fromMeta) result.unchecked.push('The name in bold and how many accounts it follows. Meta does not share those.');
      title.textContent = facts.username ? `@${facts.username}` : 'Instagram profile';
      const nothing = !facts.name && !facts.bio && facts.posts === null && facts.followers === null;
      for (const part of [head, list, fine.parentElement, gaps, gaps.previousElementSibling]) if (part) part.hidden = nothing;
      head.textContent = `${summary(result.findings)}${result.findings.length > 1 ? ' Start at the top.' : ''}`;
      list.replaceChildren(...result.findings.map(finding));
      fine.replaceChildren(...result.good.map((g) => el('li', {}, g)));
      fineTitle.textContent = `Already fine (${result.good.length})`;
      gaps.replaceChildren(...result.unchecked.map((g) => el('li', {}, g)));
    };
    const field = (label, key, { read = (v) => v.trim(), show = (v) => v ?? '', ...props } = {}) => {
      const input = el(props.rows ? 'textarea' : 'input', { ...(props.rows ? {} : { type: 'text' }), ...props, value: show(facts[key]), oninput: () => { facts[key] = read(input.value); draw(); } });
      return el('label', {}, el('span', {}, label), input);
    };
    const digits = { inputMode: 'decimal', read: readCount, show: number };
    const fields = el('details', { open: Boolean(start.typed) || !facts.name || !facts.bio }, el('summary', {}, start.typed ? 'Type what the profile shows' : start.fromMeta ? 'What Meta told me' : 'What I read. Correct anything that is wrong'),
      field('Username', 'username', { read: cleanUsername, autocapitalize: 'none', spellcheck: false }), field('Name in bold', 'name'), field('Bio', 'bio', { rows: 4 }), field('Link', 'link', { autocapitalize: 'none', spellcheck: false }),
      field('Posts', 'posts', digits), field('Followers', 'followers', digits), field('Following', 'following', digits),
      !start.fromMeta && field('Days since the newest post (optional)', 'lastPost', digits));
    const about = field('What is this profile about? A few words, such as "wedding photographer in Jaipur"', 'about', { maxLength: 80 });
    const more = el('details', {}, fineTitle, fine);
    box.className = 'site-report profile-report';
    box.replaceChildren(title, head, el('div', { class: 'about' }, about), list, more, el('h4', {}, 'Not checked'), gaps, fields);
    draw();
    box.scrollIntoView({ block: 'nearest' });
    if (start.typed) return;
    await log({ decision: 'commanded', title: `Check the Instagram profile ${who(facts.username)}`, worked: true });
    await said(`I checked ${who(facts.username)}. ${summary(result.findings)}`);
  }

  return { card };
}
