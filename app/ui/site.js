// The website check: reads the page the person named, then shows the report.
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
  // With an address the check starts at once. Otherwise, or after a problem, the form asks for it.
  async function card({ address = '', phrase = '', form = false }) {
    if (address && !form) {
      const started = el('div');
      queueMicrotask(() => checkNow(started, address, phrase).catch(onError)); // the caller puts it on the screen first
      return started;
    }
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
      close('Checking this page');
      await checkNow(box, to, words.value.trim());
    };
    const pasted = async () => {
      const to = read();
      if (!to) return;
      if (!/<[a-z!][^>]*>/i.test(code.value)) { problem.textContent = 'Paste the page\'s code first. It starts with <!doctype html> or <html.'; return; }
      where.value = to;
      close('Checked on this device. Nothing was sent.');
      await report(box, to, words.value.trim(), code.value);
    };
    const box = el('section', { class: 'permission site-card', 'aria-label': 'Website check' },
      el('p', { class: 'asks' }, 'Which page?'), el('h3', {}, 'Check a website'),
      el('label', {}, el('span', {}, 'Web address of one page'), where),
      el('label', {}, el('span', {}, 'What should people type in Google to find it? (optional)'), words),
      el('p', { class: 'note' }, `XO sends the address to Jina Reader, a free service that fetches the page${key ? ', and to Google for a speed test' : ''}. Your chat and the search words are not sent. Use public pages only. XO changes nothing on the site.`),
      problem,
      el('div', { class: 'buttons' }, el('button', { type: 'button', class: 'primary', onclick: () => online().catch(onError) }, 'Check it')),
      el('details', {}, el('summary', {}, 'Not public yet, or cannot be read? Paste its code'),
        el('p', { class: 'note' }, 'On a laptop, open the page and press Ctrl+U. Copy everything and paste it here. It stays on this device.'),
        el('label', {}, el('span', {}, 'Code of the page'), code), el('button', { type: 'button', onclick: () => pasted().catch(onError) }, 'Check this code')));
    return box;
  }

  async function checkNow(after, address, phrase) {
    let to;
    try { to = checkAddress(address); } catch (error) { after.after(el('p', { class: 'problem', role: 'alert' }, error.message), await card({ address, phrase, form: true })); return; }
    await log({ decision: 'commanded', title: `Check the website ${to}`, worked: true });
    await report(after, to, phrase, null);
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
      if (error.name !== 'AbortError') area.append(el('button', { type: 'button', onclick: async () => { area.after(await card({ address, phrase, form: true })); } }, 'Try again or paste the code'));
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
        if (error.badKey) { onGoogle(error.message); return; }
        speed.replaceChildren(el('p', { class: 'problem' }, error.name === 'AbortError' ? 'Stopped.' : error.message), el('button', { type: 'button', onclick: () => runSpeed(key) }, 'Test speed again'));
      }
    };

    // The test on Google's own page needs nothing. A person who added a key in Settings sees the result here.
    const onGoogle = (problem = '') => speed.replaceChildren(problem && el('p', { class: 'problem' }, problem), el('p', {}, 'Not measured here. Google tests any page for free: ', outside(`https://pagespeed.web.dev/analysis?url=${encodeURIComponent(address)}`, 'test the speed of this page'), '.'));

    const begin = async () => {
      const key = await store.get('speedKey', '');
      if (key) await runSpeed(key);
      else onGoogle();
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

  // For Settings. Optional, because Google's own page does the same test with no key.
  async function settings() {
    const key = el('input', { type: 'password', autocomplete: 'off', value: await store.get('speedKey', '') });
    const note = el('p', { class: 'note', role: 'status' });
    return el('details', {}, el('summary', {}, 'Show Google\'s speed test inside XO'),
      el('div', { class: 'stack' }, el('ol', {}, el('li', {}, 'Open ', outside('https://developers.google.com/speed/docs/insights/v5/get-started', 'Google\'s PageSpeed page'), ' and sign in.'),
        el('li', {}, 'Tap Get a Key and create a project with any name. Do not add billing, so it stays free.'), el('li', {}, 'Copy the key and paste it here.')),
      el('label', {}, el('span', {}, 'PageSpeed key (kept on this device, not in backups)'), key),
      el('button', { type: 'button', onclick: async () => { await store.set('speedKey', key.value.trim()); note.textContent = key.value.trim() ? 'Saved. Google gets the address of each page you check.' : 'Removed.'; } }, 'Save the speed key'), note));
  }

  return { card, settings };
}
