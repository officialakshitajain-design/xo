// The Posts screen: captions, planned posts, and ads. Nothing here posts or spends:
// it only prepares requests, and the gate runs them. Ads are switched off, because they cost money.
import { ADS_ON, ADS_OFF, canStart, money, weekText } from '../core/ads.js';
import { showTime } from '../core/actions.js';
import { captionRequest, checkCaption, plannedPosts, STATES, tidyCaption } from '../core/posts.js';
import { writeCaption } from '../core/writer.js';
import { el } from './dom.js';
import { waitingPart } from './poster.js';

const pad = (n) => String(n).padStart(2, '0');
const local = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const button = (text, onclick, props = {}) => el('button', { type: 'button', ...props, onclick }, text);

export function createPosts({ store, newRow, meta, poster, getBrain, act, remindMe, show, notice, onError }) {
  const rows = async () => (await store.all('memory')).filter((m) => m.type === 'post');
  const save = async (row, changes) => {
    // Read it again: a post can finish long after its card was made.
    const latest = (await rows()).find((r) => r.id === row.id) ?? row;
    await store.put('memory', { ...latest, ...changes, changed: new Date().toISOString() });
  };

  // ---------- writing a caption ----------

  function editor(draft = {}, { write = false, onSaved } = {}) {
    const topic = el('input', { type: 'text', value: draft.text ?? '', placeholder: 'What the post is about' });
    const keyword = el('input', { type: 'text', value: draft.keyword ?? '', placeholder: 'What people would search for' });
    const details = el('textarea', { rows: 2, placeholder: 'Optional facts: place, price, date, offer' });
    const caption = el('textarea', { rows: 6, value: draft.caption ?? '' });
    const when = el('input', { type: 'datetime-local', value: local(draft.when) });
    const rules = el('ul', { class: 'checks', 'aria-label': 'Caption check' });
    const status = el('p', { class: 'note', role: 'status' });
    const problem = el('p', { class: 'problem', role: 'alert' });
    let stop = null;
    let version = 0;
    const check = () => rules.replaceChildren(...checkCaption(caption.value, keyword.value).map((r) => el('li', { class: r.ok ? 'ok' : r.must ? 'bad' : '' }, `${r.ok ? '✓' : r.must ? '✗' : '○'} ${r.text}`)));
    caption.addEventListener('input', check);
    keyword.addEventListener('input', check);

    const byMyself = () => {
      caption.value = writeCaption({ topic: topic.value.trim(), keyword: keyword.value.trim(), details: details.value.trim(), hi: draft.hi, version });
      version += 1;
      status.textContent = 'XO wrote this by itself. Add details above to make it yours, or press the button again for another one.';
    };
    const compose = async () => {
      if (stop) { stop.abort(); return; }
      problem.textContent = '';
      if (!topic.value.trim()) { problem.textContent = 'Say what the post is about first.'; topic.focus(); return; }
      stop = new AbortController();
      make.textContent = 'Stop';
      const before = caption.value;
      try {
        const brain = await getBrain().catch(() => null);
        if (!brain?.canSuggest) { byMyself(); return; }
        status.textContent = 'Writing…';
        const reply = await brain.reply({ messages: captionRequest({ topic: topic.value.trim(), keyword: keyword.value.trim(), details: details.value.trim() }), tools: [], signal: stop.signal, onText: (t) => { caption.value = t; } });
        caption.value = tidyCaption(reply.text);
        if (!caption.value) throw new Error('I got an empty answer. Please try again.');
        status.textContent = 'Check that every fact is right before you post it.';
      } catch (error) {
        caption.value = before;
        status.textContent = '';
        if (error.name !== 'AbortError') byMyself(); // the extra brain is busy or gone
      } finally {
        stop = null;
        make.textContent = 'Write the caption';
        check();
      }
    };
    const make = button('Write the caption', compose);

    const form = el('form', { class: 'stack post-editor', onsubmit: async (e) => {
      e.preventDefault();
      problem.textContent = '';
      const wrong = checkCaption(caption.value).find((r) => r.must && !r.ok);
      if (!topic.value.trim()) problem.textContent = 'Say what the post is about first.';
      else if (wrong) problem.textContent = `Instagram does not allow this caption: ${wrong.text}.`;
      if (problem.textContent) return;
      const values = { text: topic.value.trim(), keyword: keyword.value.trim(), caption: caption.value.trim(), when: when.value ? new Date(when.value).toISOString() : null };
      try {
        if (draft.id) await save(draft, values); else await store.put('memory', newRow({ type: 'post', state: 'planned', ...values }));
        stop?.abort();
        onSaved?.(form);
      } catch (error) { onError(error); }
    } },
    el('label', {}, el('span', {}, 'Topic'), topic), el('label', {}, el('span', {}, 'Main keyword'), keyword), el('label', {}, el('span', {}, 'Details'), details),
    make, status, el('label', {}, el('span', {}, 'Caption'), caption), rules,
    el('label', {}, el('span', {}, 'Planned for (optional)'), when), problem,
    el('button', { class: 'primary' }, draft.id ? 'Save changes' : 'Save to my plan'));
    check();
    if (write && topic.value) queueMicrotask(compose);
    form.leave = () => stop?.abort();
    return form;
  }

  // ---------- one planned post ----------

  function postRow(post, script = { on: false }) {
    const queued = post.state === 'queued' && script.on; // the script has it, so it is changed only by cancelling
    const area = el('div');
    const preview = el('div', { class: 'preview' });
    let file = null;
    let link = '';
    const clear = () => { if (link) URL.revokeObjectURL(link); link = ''; };
    const refresh = () => show('posts');
    const put = (raw, attachment, after) => {
      try { area.replaceChildren(act(raw, attachment, after)); area.scrollIntoView({ block: 'nearest' }); } catch (error) { onError(error); }
    };
    const mark = async (state) => { await save(post, { state }); };
    const share = button('Share to Instagram', () => put({ kind: 'post_share', params: { name: file.name, caption: post.caption } }, file, () => {
      area.append(el('p', { class: 'note' }, 'To schedule it for free, open More options on Instagram\'s last screen and choose Schedule this post. Instagram posts it even when your devices are off, up to 75 days ahead. This needs a Creator or Business account.'),
        el('div', { class: 'buttons' }, button('I scheduled it', async () => { await mark('scheduled'); refresh(); }), button('I posted it', async () => { await mark('posted'); refresh(); })));
    }), { disabled: true });
    const later = script.on && button('Post by itself', async () => {
      later.disabled = true;
      try {
        if (!post.when) throw new Error('Press Edit and choose a time first.');
        if (file.size > poster.biggest) throw new Error('The script takes reels up to 45 MB. Make this one smaller in Edit, or use Share to Instagram.');
        const id = crypto.randomUUID();
        put({ kind: 'post_schedule', params: { id, sha256: await poster.fingerprintOf(file), size: file.size, username: script.username, name: file.name, caption: post.caption, when: post.when } }, file, async ({ params }) => {
          await save(post, { state: 'queued', script: id, caption: params.caption, when: params.when });
          refresh();
        });
      } catch (error) { onError(error); } finally { later.disabled = false; }
    }, { disabled: true });
    const pick = el('input', { type: 'file', accept: 'image/*,video/*', onchange: () => {
      [file] = pick.files;
      clear();
      const video = file?.type.startsWith('video/');
      share.disabled = !file;
      if (later) later.disabled = !video;
      area.replaceChildren();
      if (!file) { preview.replaceChildren(); return; }
      link = URL.createObjectURL(file);
      preview.replaceChildren(video ? el('video', { src: link, controls: true, playsInline: true }) : el('img', { src: link, alt: 'The photo you chose' }));
    } });
    const row = el('li', {},
      el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, post.text), el('small', {}, `${STATES[post.state] ?? STATES.planned}${post.when ? ` · ${showTime(post.when)}` : ' · no time yet'}`)),
        !queued && button('Edit', () => { const form = editor(post, { onSaved: refresh }); area.replaceChildren(form); }, { class: 'quiet', 'aria-label': `Edit ${post.text}` }),
        !queued && button('Delete', async (e) => {
          const b = e.currentTarget;
          if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; return; }
          await store.remove('memory', post.id);
          refresh();
        }, { class: 'quiet', 'aria-label': `Delete ${post.text}` })),
      post.caption && el('p', { class: 'caption' }, post.caption),
      post.state !== 'posted' && !queued && el('details', {}, el('summary', {}, 'Post or schedule'),
        el('div', { class: 'stack' }, el('label', { class: 'file' }, el('span', {}, `Photo or video for ${post.text}`), pick), preview,
          el('div', { class: 'buttons' }, share, later, post.when && new Date(post.when) > new Date() && button('Remind me then', async () => { try { area.replaceChildren(act(await remindMe(`Post on Instagram: ${post.text}`, post.when))); } catch (error) { onError(error); } })))),
      area);
    row.leave = () => { clear(); area.querySelector('form')?.leave(); };
    return row;
  }

  // ---------- ads ----------

  function adRow(c) {
    const area = el('div');
    const put = (raw) => () => {
      try { area.replaceChildren(act(raw, null, () => area.append(button('Refresh', () => show('posts'))))); area.scrollIntoView({ block: 'nearest' }); } catch (error) { onError(error); }
    };
    const { id: campaign, name, currency, budget, per } = c;
    const soon = new Date(Date.now() + 5 * 864e5);
    const ends = c.ends && new Date(c.ends) - Date.now() > 864e5 ? c.ends : soon.toISOString();
    return el('li', {}, el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, name),
      el('small', {}, [c.state, budget && `${money(budget, currency)} ${per === 'total' ? 'in total' : 'a day'}`, c.on && c.ends && `stops ${showTime(c.ends)}`].filter(Boolean).join(' · ')), el('small', {}, weekText(c))),
    c.on && button('Pause', put({ kind: 'ad_pause', params: { campaign, name } }), { class: 'quiet', 'aria-label': `Pause ${name}` }),
    canStart(c) && button('Start', put({ kind: 'ad_start', params: { campaign, name, currency, budget, per, adset: c.adset, ads: c.ads, ends } }), { class: 'quiet', 'aria-label': `Start ${name}` }),
    c.budgetOn && button('Budget', put({ kind: 'ad_budget', params: { campaign, name, currency, per, holder: c.budgetOn, was: budget, budget, on: c.on } }), { class: 'quiet', 'aria-label': `Change budget of ${name}` })),
    !c.on && !canStart(c) && el('p', { class: 'note' }, 'This one has more parts than XO can describe, so start it in Ads Manager.'), area);
  }

  // Loads when shown, so the plan never waits for the internet.
  function adsPart(now) {
    const box = el('div', { class: 'linked' });
    const stop = new AbortController();
    if (!now.ads) {
      box.append(el('p', { class: 'empty' }, now.on ? 'Your Meta key does not cover an ad account.' : 'To see and run your ads, connect Meta once.'), button('Open Connected apps', () => show('settings')));
      return box;
    }
    const list = el('div', {}, el('p', { class: 'note' }, 'Loading your ads…'));
    const choose = el('div');
    const fail = (where) => (error) => { if (error.name !== 'AbortError') where.replaceChildren(el('p', { class: 'problem', role: 'alert' }, error.message)); };
    meta.read.ads({}, stop.signal).then((all) => list.replaceChildren(all.length ? el('ul', { class: 'list' }, all.map(adRow)) : el('p', { class: 'empty' }, 'No ads yet.')), fail(list));
    const boost = now.instagram && button('Make an ad from a post', () => {
      choose.replaceChildren(el('p', { class: 'note' }, 'Loading your posts…'));
      meta.read.posts({}, stop.signal).then((posts) => {
        const area = el('div');
        const { instagram: { id: instagram, page }, ads: { id: account, currency } } = now;
        choose.replaceChildren(posts.length ? el('ul', { class: 'list' }, posts.map((p) => el('li', {}, el('div', { class: 'row' },
          el('span', { class: 'grow' }, p.what, el('small', {}, showTime(p.at), p.link && ' · ', p.link && el('a', { href: p.link, target: '_blank', rel: 'noopener' }, 'See it'))),
          p.canBoost ? button('Use this', () => {
            try { area.replaceChildren(act({ kind: 'ad_draft', params: { account, currency, page, instagram, media: p.id, what: p.what, budget: '500' } }, null, () => area.append(button('Show it in my ads', () => show('posts'))))); area.scrollIntoView({ block: 'nearest' }); } catch (error) { onError(error); }
          }, { class: 'quiet', 'aria-label': `Make an ad from ${p.what}` }) : el('small', {}, 'Meta does not allow an ad from this one.'))))) : el('p', { class: 'empty' }, 'No posts yet.'), area);
      }).catch(fail(choose));
    });
    box.append(list, boost || '', choose);
    box.leave = () => stop.abort();
    return box;
  }

  // Brings the plan up to date with what the script did. True if anything changed.
  async function sync(posts) {
    let changed = false;
    for (const row of (await rows()).filter((r) => r.state === 'queued')) {
      const real = posts.find((p) => p.id === row.script);
      if (real && ['waiting', 'preparing', 'ready', 'posting'].includes(real.state)) continue;
      await save(row, { state: real?.state === 'posted' ? 'posted' : 'planned', script: null });
      changed = true;
    }
    return changed;
  }

  // ---------- the screen ----------

  async function screen() {
    const [all, now, script] = [await rows(), await meta.status(), await poster.status()];
    const byId = new Map(all.map((r) => [r.id, r]));
    const open = plannedPosts(all).map((p) => byId.get(p.id));
    const posted = all.filter((r) => r.state === 'posted').reverse().slice(0, 20);
    const list = open.map((p) => postRow(p, script));
    const fresh = editor({}, { onSaved: () => show('posts') });
    const ads = ADS_ON && adsPart(now);
    const waiting = script.on ? waitingPart(poster, { act, sync, onError, refresh: () => show('posts') }) : null;
    const page = el('div', { class: 'page posts' }, el('h1', {}, 'Posts'),
      el('h2', {}, 'My plan'), list.length ? el('ul', { class: 'list linked' }, list) : el('p', { class: 'empty' }, 'Nothing planned. Write a caption below, or tell XO "plan a post about … on Friday at 6 pm".'),
      el('details', { class: 'steps', open: !list.length }, el('summary', {}, 'New post'), fresh),
      waiting && el('h2', {}, 'Going out by itself'), waiting,
      posted.length > 0 && el('details', {}, el('summary', {}, `Posted (${posted.length})`), el('ul', { class: 'list linked' }, posted.map((p) => postRow(p)))),
      ads && el('h2', {}, 'Ads'), ads);
    page.leave = () => [...list, fresh, ads, waiting].forEach((part) => part?.leave?.());
    return page;
  }

  // A post with a topic is planned straight away, with a caption XO writes. It can be changed in Posts.
  async function plan(draft) {
    const row = newRow({ type: 'post', state: 'planned', keyword: '', caption: writeCaption({ topic: draft.text, keyword: '', details: '', version: 0 }), ...draft });
    await store.put('memory', row);
    return row;
  }

  // What the chat shows for a sentence about posts. Returns the text and what goes under it.
  async function inChat(result) {
    if (result.type === 'post_draft' && !result.write && result.draft.text && result.draft.when) {
      const row = await plan(result.draft);
      return { text: `Planned: ${row.text}, ${showTime(row.when)}. I wrote this caption:\n\n${row.caption}`, part: button('Open Posts', () => show('posts')) };
    }
    if (result.type === 'post_draft') {
      return { text: result.write ? 'Here is your caption draft. Add a keyword if you want people to find it in search.' : 'Check it, then save it to your plan.', part: editor(result.draft, { write: result.write, onSaved: (form) => { form.replaceWith(el('p', { class: 'note' }, 'Saved to your plan.'), button('Open Posts', () => show('posts'))); } }) };
    }
    if (result.type === 'post_list') {
      const list = plannedPosts(await rows());
      return { text: list.length ? `Your planned posts:\n${list.map((p) => `• ${p.title}: ${p.when ? showTime(p.when) : 'no time yet'}${p.state === 'scheduled' ? ', scheduled in Instagram' : ''}`).join('\n')}` : 'You have no planned posts. Say "plan a post about ... on Friday at 6 pm" to add one.', part: button('Open Posts', () => show('posts')) };
    }
    if (!ADS_ON) return { text: `${ADS_OFF} These are free: I can write a caption or a reel script, plan your posts, or tell you how to get more views.`, part: button('Open Posts', () => show('posts')) };
    return { text: 'Your ads are on the Posts screen, with their results for the last 7 days.', part: button('Open Posts', () => show('posts')) };
  }

  return { screen, inChat };
}
