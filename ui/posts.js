// The Posts screen: captions, planned posts, and ads. Nothing here posts or spends:
// it only prepares requests, and the permission card decides.
import { canStart, money, weekText } from '../core/ads.js';
import { showTime } from '../core/actions.js';
import { captionRequest, checkCaption, plannedPosts, STATES, tidyCaption } from '../core/posts.js';
import { el } from './dom.js';

const pad = (n) => String(n).padStart(2, '0');
const local = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const button = (text, onclick, props = {}) => el('button', { type: 'button', ...props, onclick }, text);

export function createPosts({ store, newRow, meta, getBrain, addBrain, ask, remindMe, show, notice, onError }) {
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
    const extra = el('div');
    let stop = null;
    const check = () => rules.replaceChildren(...checkCaption(caption.value, keyword.value).map((r) => el('li', { class: r.ok ? 'ok' : r.must ? 'bad' : '' }, `${r.ok ? '✓' : r.must ? '✗' : '○'} ${r.text}`)));
    caption.addEventListener('input', check);
    keyword.addEventListener('input', check);

    const compose = async () => {
      if (stop) { stop.abort(); return; }
      problem.textContent = '';
      extra.replaceChildren();
      if (!topic.value.trim()) { problem.textContent = 'Say what the post is about first.'; topic.focus(); return; }
      stop = new AbortController();
      make.textContent = 'Stop';
      const before = caption.value;
      try {
        const brain = await getBrain();
        if (!brain) {
          status.textContent = 'I need a brain to write it. Google\'s Gemini is free. You can also write the caption yourself, and I check it.';
          extra.replaceChildren(button('Add the free brain', async () => extra.replaceChildren(...await addBrain(() => { extra.replaceChildren(); return compose(); }))));
          return;
        }
        status.textContent = 'Writing…';
        const reply = await brain.reply({ messages: captionRequest({ topic: topic.value.trim(), keyword: keyword.value.trim(), details: details.value.trim() }), tools: [], signal: stop.signal, onText: (t) => { caption.value = t; } });
        caption.value = tidyCaption(reply.text);
        if (!caption.value) throw new Error('I got an empty answer. Please try again.');
        status.textContent = 'Check that every fact is right before you post it.';
      } catch (error) {
        caption.value = before;
        status.textContent = '';
        if (error.name !== 'AbortError') problem.textContent = error.message;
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
    make, status, extra, el('label', {}, el('span', {}, 'Caption'), caption), rules,
    el('label', {}, el('span', {}, 'Planned for (optional)'), when), problem,
    el('button', { class: 'primary' }, draft.id ? 'Save changes' : 'Save to my plan'));
    check();
    if (write && topic.value) queueMicrotask(compose);
    form.leave = () => stop?.abort();
    return form;
  }

  // ---------- one planned post ----------

  function postRow(post, account) {
    const area = el('div');
    const preview = el('div', { class: 'preview' });
    let file = null;
    let link = '';
    const clear = () => { if (link) URL.revokeObjectURL(link); link = ''; };
    const refresh = () => show('posts');
    const put = (raw, attachment, after) => {
      try { area.replaceChildren(ask(raw, attachment, after)); area.scrollIntoView({ block: 'nearest' }); } catch (error) { onError(error); }
    };
    const mark = async (state) => { await save(post, { state }); };
    const share = button('Share to Instagram', () => put({ kind: 'post_share', params: { name: file.name, caption: post.caption } }, file, () => {
      area.append(el('p', { class: 'note' }, 'To schedule it for free, open More options on Instagram\'s last screen and choose Schedule this post. Instagram posts it even when your devices are off, up to 75 days ahead. This needs a Creator or Business account.'),
        el('div', { class: 'buttons' }, button('I scheduled it', async () => { await mark('scheduled'); refresh(); }), button('I posted it', async () => { await mark('posted'); refresh(); })));
    }), { disabled: true });
    const post_now = account && button('Post reel now', () => put({ kind: 'instagram_post', params: { account: account.id, username: account.username, name: file.name, caption: post.caption } }, file, async () => {
      await mark('posted');
      notice(`Posted on Instagram: ${post.text}`);
    }), { disabled: true });
    const pick = el('input', { type: 'file', accept: 'image/*,video/*', onchange: () => {
      [file] = pick.files;
      clear();
      const video = file?.type.startsWith('video/');
      share.disabled = !file;
      if (post_now) post_now.disabled = !video;
      area.replaceChildren();
      if (!file) { preview.replaceChildren(); return; }
      link = URL.createObjectURL(file);
      preview.replaceChildren(video ? el('video', { src: link, controls: true, playsInline: true }) : el('img', { src: link, alt: 'The photo you chose' }),
        !video && account ? el('p', { class: 'note' }, 'Meta lets XO post only videos by itself. A photo goes through Share to Instagram.') : '');
    } });
    const row = el('li', {},
      el('div', { class: 'row' }, el('span', { class: 'grow' }, el('strong', {}, post.text), el('small', {}, `${STATES[post.state] ?? STATES.planned}${post.when ? ` · ${showTime(post.when)}` : ' · no time yet'}`)),
        button('Edit', () => { const form = editor(post, { onSaved: refresh }); area.replaceChildren(form); }, { class: 'quiet', 'aria-label': `Edit ${post.text}` }),
        button('Delete', async (e) => {
          const b = e.currentTarget;
          if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; return; }
          await store.remove('memory', post.id);
          refresh();
        }, { class: 'quiet', 'aria-label': `Delete ${post.text}` })),
      post.caption && el('p', { class: 'caption' }, post.caption),
      post.state !== 'posted' && el('details', {}, el('summary', {}, 'Post or schedule'),
        el('div', { class: 'stack' }, el('label', { class: 'file' }, el('span', {}, `Photo or video for ${post.text}`), pick), preview,
          el('div', { class: 'buttons' }, share, post_now, post.when && new Date(post.when) > new Date() && button('Remind me then', async () => { try { area.replaceChildren(ask(await remindMe(`Post on Instagram: ${post.text}`, post.when))); } catch (error) { onError(error); } })))),
      area);
    row.leave = () => { clear(); area.querySelector('form')?.leave(); };
    return row;
  }

  // ---------- ads ----------

  function adRow(c) {
    const area = el('div');
    const put = (raw) => () => {
      try { area.replaceChildren(ask(raw, null, () => area.append(button('Refresh', () => show('posts'))))); area.scrollIntoView({ block: 'nearest' }); } catch (error) { onError(error); }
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
            try { area.replaceChildren(ask({ kind: 'ad_draft', params: { account, currency, page, instagram, media: p.id, what: p.what, budget: '500' } }, null, () => area.append(button('Show it in my ads', () => show('posts'))))); area.scrollIntoView({ block: 'nearest' }); } catch (error) { onError(error); }
          }, { class: 'quiet', 'aria-label': `Make an ad from ${p.what}` }) : el('small', {}, 'Meta does not allow an ad from this one.'))))) : el('p', { class: 'empty' }, 'No posts yet.'), area);
      }).catch(fail(choose));
    });
    box.append(list, boost || '', choose);
    box.leave = () => stop.abort();
    return box;
  }

  // ---------- the screen ----------

  async function screen() {
    const [all, now] = [await rows(), await meta.status()];
    const byId = new Map(all.map((r) => [r.id, r]));
    const open = plannedPosts(all).map((p) => byId.get(p.id));
    const posted = all.filter((r) => r.state === 'posted').reverse().slice(0, 20);
    const list = open.map((p) => postRow(p, now.instagram));
    const fresh = editor({}, { onSaved: () => show('posts') });
    const ads = adsPart(now);
    const page = el('div', { class: 'page posts' }, el('h1', {}, 'Posts'),
      el('h2', {}, 'My plan'), list.length ? el('ul', { class: 'list linked' }, list) : el('p', { class: 'empty' }, 'Nothing planned. Write a caption below, or tell XO "plan a post about … on Friday at 6 pm".'),
      el('details', { class: 'steps', open: !list.length }, el('summary', {}, 'New post'), fresh),
      posted.length > 0 && el('details', {}, el('summary', {}, `Posted (${posted.length})`), el('ul', { class: 'list linked' }, posted.map((p) => postRow(p, null)))),
      el('h2', {}, 'Ads'), ads);
    page.leave = () => [...list, fresh, ads].forEach((part) => part.leave?.());
    return page;
  }

  // What the chat shows for a sentence about posts. Returns the text and what goes under it.
  async function inChat(result) {
    if (result.type === 'post_draft') {
      return { text: result.write ? 'Here is your caption draft. Add a keyword if you want people to find it in search.' : 'Check it, then save it to your plan.', part: editor(result.draft, { write: result.write, onSaved: (form) => { form.replaceWith(el('p', { class: 'note' }, 'Saved to your plan.'), button('Open Posts', () => show('posts'))); } }) };
    }
    if (result.type === 'post_list') {
      const list = plannedPosts(await rows());
      return { text: list.length ? `Your planned posts:\n${list.map((p) => `• ${p.title}: ${p.when ? showTime(p.when) : 'no time yet'}${p.state === 'scheduled' ? ', scheduled in Instagram' : ''}`).join('\n')}` : 'You have no planned posts. Say "plan a post about ... on Friday at 6 pm" to add one.', part: button('Open Posts', () => show('posts')) };
    }
    return { text: 'Your ads are on the Posts screen, with their results for the last 7 days.', part: button('Open Posts', () => show('posts')) };
  }

  return { screen, inChat };
}
