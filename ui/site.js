// The website check: asks before it sends the address, then shows the report.
// Everything from the page is shown as text only, and the report is not saved in the chat.
import { auditPage, inOrder, summary } from '../core/audit.js';
import { checkAddress } from '../core/site.js';
import { readPage } from '../adapters/site.js';
import { readSpeed } from '../adapters/speed.js';
import { el } from './dom.js';

const LEVEL = { stops: 'Stops Google', important: 'Important', small: 'Small' };
const outside = (href, text) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

function findingRow(f) {
  return el('li', { class: f.level }, el('small', { class: 'level' }, LEVEL[f.level]), el('strong', {}, f.title), f.why && el('span', {}, f.why),
    f.where.length > 0 && el('ul', { class: 'where' }, f.where.map((w) => el('li', {}, w))),
    f.fix && el('span', {}, el('b', {}, 'Fix: '), f.fix.how),
    f.fix?.code && el('textarea', { rows: Math.min(8, f.fix.code.split('\n').length + (f.fix.code.length > 90 ? 2 : 1)), readOnly: true, spellcheck: false, value: f.fix.code, 'aria-label': `Text to copy: ${f.title}`, onfocus: (e) => e.target.select() }),
    f.fix?.draft && el('small', {}, 'A draft from the page\'s own words. Read it and correct it before you use it.'));
}

export function createSiteCheck({ store, reader, log, said, search, onError }) {
  // Asks for the address and the permission. It asks every time.
  async function card({ address = '', phrase = '' }) {
    const key = await store.get('speedKey', '');
    const where = el('input', { type: 'text', inputMode: 'url', autocapitalize: 'none', autocomplete: 'off', spellcheck: false, placeholder: 'example.com', value: address });
    const words = el('input', { type: 'text', value: phrase, maxLength: 80, placeholder: 'wedding photographer in Jaipur' });
    const code = el('textarea', { rows: 5, spellcheck: false, placeholder: '<!doctype html>…' });
    const problem = el('p', { class: 'problem', role: 'alert' });
    const close = (text) => {
      box.classList.add('finished');
      box.querySelector('.asks').textContent = text;
      box.querySelectorAll('input').forEach((i) => { i.disabled = true; });
      box.querySelectorAll('.buttons, details, .note, .problem').forEach((n) => n.remove());
    };
    const read = () => {
      problem.textContent = '';
      try { return checkAddress(where.value); } catch (error) { problem.textContent = error.message; return null; }
    };
    const online = async () => {
      const to = read();
      if (!to) return;
      where.value = to;
      close('You allowed this check');
      await log({ decision: 'allowed', title: `Check the website ${to}`, worked: true });
      await report(box, to, words.value.trim(), null);
    };
    const pasted = async () => {
      const to = read();
      if (!to) return;
      if (!/<[a-z!][^>]*>/i.test(code.value)) { problem.textContent = 'Paste the page\'s code first. It starts with <!doctype html> or <html.'; return; }
      where.value = to;
      close('Checked on this device. Nothing was sent.');
      await report(box, to, words.value.trim(), code.value);
    };
    const box = el('section', { class: 'permission site-card', 'aria-label': 'Permission needed' },
      el('p', { class: 'asks' }, 'XO needs your permission'), el('h3', {}, 'Check this website?'),
      el('label', {}, el('span', {}, 'Web address of one page'), where),
      el('label', {}, el('span', {}, 'What should people type in Google to find it? (optional)'), words),
      el('p', { class: 'note' }, `XO sends the address to Jina Reader, a free service that fetches the page${key ? ', and to Google for a speed test' : ''}. Your chat and the search words are not sent. Use public pages only. XO changes nothing on the site.`),
      problem,
      el('div', { class: 'buttons' }, el('button', { type: 'button', class: 'primary', onclick: () => online().catch(onError) }, 'Allow and check'),
        el('button', { type: 'button', onclick: () => { close('You did not allow this'); log({ decision: 'refused', title: 'Check a website', worked: true }).catch(onError); } }, "Don't allow")),
      el('details', {}, el('summary', {}, 'Not public yet, or cannot be read? Paste its code'),
        el('p', { class: 'note' }, 'On a laptop, open the page and press Ctrl+U. Copy everything and paste it here. It stays on this device.'),
        el('label', {}, el('span', {}, 'Code of the page'), code), el('button', { type: 'button', onclick: () => pasted().catch(onError) }, 'Check this code')));
    return box;
  }

  async function report(after, address, phrase, html) {
    const controller = new AbortController();
    const { hostname } = new URL(address);
    const status = el('p', { class: 'note', role: 'status' }, html ? 'Checking the code…' : 'Reading the page. This can take up to a minute…');
    const stop = el('button', { type: 'button', onclick: () => controller.abort() }, 'Stop');
    const area = el('section', { class: 'site-report', 'aria-label': `Report for ${hostname}` }, el('h3', {}, hostname), status, stop);
    after.after(area);
    area.scrollIntoView({ block: 'nearest' });
    try {
      const page = html ? readPage(html, address) : await reader.page(address, controller.signal);
      if (!html) status.textContent = 'Checking what Google may read…';
      const final = page.address ?? address;
      const files = html ? {} : await reader.files(final, controller.signal);
      const result = auditPage(page, { address: final, phrase, ...files });
      show(area, { address: final, hostname, moved: new URL(final).hostname.replace(/^www\./, '') !== hostname.replace(/^www\./, ''), result, local: Boolean(html) });
      await said(`I checked ${hostname}. ${summary(result.findings)}`);
    } catch (error) {
      stop.remove();
      status.className = 'problem';
      status.textContent = error.name === 'AbortError' ? 'Stopped.' : error.message;
      if (error.name !== 'AbortError') area.append(el('button', { type: 'button', onclick: async () => { area.after(await card({ address, phrase })); } }, 'Try again or paste the code'));
    }
    area.scrollIntoView({ block: 'nearest' });
  }

  function show(area, { address, hostname, moved, result, local }) {
    let findings = result.findings;
    let speedDone = false;
    const head = el('p', { class: 'summary' });
    const top = el('ol', { class: 'findings' });
    const rest = el('ol', { class: 'findings' });
    const more = el('details', {}, el('summary', {}), rest);
    const gaps = el('ul', { class: 'where' });
    const speed = el('div', { class: 'speed' });

    const draw = () => {
      const first = findings.filter((f) => f.level !== 'small');
      const open = first.length ? first.slice(0, 5) : findings.slice(0, 3);
      const later = findings.filter((f) => !open.includes(f));
      head.textContent = `${summary(findings)}${findings.length > 1 ? ' Start at the top.' : ''}`;
      top.replaceChildren(...open.map(findingRow));
      rest.replaceChildren(...later.map(findingRow));
      more.hidden = !later.length;
      more.firstChild.textContent = `Show ${later.length} more`;
      gaps.replaceChildren(...[
        'Your place on Google, and how many people search for something. XO has no free source for these, so it does not guess.',
        'Other pages of the site, and anything this page adds later with scripts.',
        !speedDone && 'Speed, colours, and how the page looks on a phone.',
        ...result.unchecked,
      ].filter(Boolean).map((t) => el('li', {}, t)));
    };

    const runSpeed = async (key) => {
      const controller = new AbortController();
      speed.replaceChildren(el('p', { class: 'note', role: 'status' }, 'Google is testing the page as a phone. This can take a minute or two…'), el('button', { type: 'button', onclick: () => controller.abort() }, 'Stop'));
      try {
        const found = readSpeed(await reader.speed(address, key, controller.signal), { pageWasRead: !result.drawnLate });
        speedDone = true;
        const known = new Set(findings.map((f) => f.id));
        findings = inOrder([...findings, ...found.findings.filter((f) => !known.has(f.same))]);
        draw();
        speed.replaceChildren(found.score === null ? '' : el('p', {}, el('strong', {}, `Google's speed score: ${found.score} out of 100. `), 'One test on a pretend slow phone, so it changes a little each time.'),
          el('ul', { class: 'where' }, found.metrics.map((m) => el('li', {}, `${m.name}: ${m.value} (${m.rating})`))));
      } catch (error) {
        const again = error.badKey ? setup(error.message) : [el('p', { class: 'problem' }, error.name === 'AbortError' ? 'Stopped.' : error.message), el('button', { type: 'button', onclick: () => runSpeed(key) }, 'Test speed again')];
        speed.replaceChildren(...again);
      }
    };

    const setup = (problem = '') => {
      const key = el('input', { type: 'password', autocomplete: 'off' });
      const note = el('p', { class: 'problem', role: 'alert' }, problem);
      return [el('ol', {}, el('li', {}, 'Open ', outside('https://developers.google.com/speed/docs/insights/v5/get-started', 'Google\'s PageSpeed page'), ' and sign in.'),
        el('li', {}, 'Tap Get a Key and create a project with any name. Do not add billing, so it stays free.'), el('li', {}, 'Copy the key and paste it here.')),
      el('label', {}, el('span', {}, 'PageSpeed key (kept on this device, not in backups)'), key), note,
      el('button', { type: 'button', class: 'primary', onclick: async () => {
        if (!key.value.trim()) { note.textContent = 'Paste your key first.'; return; }
        await store.set('speedKey', key.value.trim());
        await runSpeed(key.value.trim());
      } }, 'Save and test speed'),
      el('p', { class: 'note' }, 'Google gets the address of the page each time you test.')];
    };

    const begin = async () => {
      const key = await store.get('speedKey', '');
      if (key) await runSpeed(key);
      else speed.replaceChildren(el('p', {}, 'Google can test the speed for free, but it needs your own free key.'), el('button', { type: 'button', onclick: () => speed.replaceChildren(...setup()) }, 'Add the free speed test'));
    };

    draw();
    area.replaceChildren(...[el('h3', {}, hostname), moved && el('p', { class: 'problem' }, `This address sends visitors on to ${new URL(address).hostname}, so XO checked that page.`), head, top, more,
      el('h4', {}, 'Speed'), speed,
      el('h4', {}, 'Not checked'), gaps,
      el('details', {}, el('summary', {}, `Already fine (${result.good.length})`), el('ul', { class: 'where' }, result.good.map((g) => el('li', {}, g)))),
      el('details', {}, el('summary', {}, 'How to climb on Google'), el('ol', {},
        el('li', {}, 'Add your site to ', outside('https://search.google.com/search-console', 'Google Search Console'), '. It is free and shows the real searches you appear for, and your average place.'),
        el('li', {}, 'Fix the list above, then use "Request indexing" there.'),
        el('li', {}, 'Make one good page for each thing people look for, with your own photos, prices and answers.'),
        el('li', {}, 'If customers come to you in person, or you go to them, add a free ', outside('https://business.google.com/', 'Google Business Profile'), ' and ask real customers for reviews.'),
        el('li', {}, 'Link your pages to each other, and link to the site from your Instagram and other profiles.')),
      el('p', { class: 'note' }, 'It usually takes weeks, and nobody can promise the top place. Do not buy links or repeat keywords: Google counts that as spam.')),
      el('button', { type: 'button', onclick: () => search(`site:${new URL(address).hostname.replace(/^www\./, '')}`, area) }, 'See which pages Google knows')].filter(Boolean));
    if (local) speed.replaceChildren(el('p', { class: 'note' }, 'Not tested, because you pasted the code.'));
    else begin().catch(onError);
  }

  return { card };
}
