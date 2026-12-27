// The daily newspaper: one page with the person's plans, warnings, weather, news and history.
// The public part is made once a day, on the first open. Plans and warnings are read fresh every time.
import { clock } from '../core/bulletins.js';
import { dayKey, gatherPlans, readPlans } from '../core/paper.js';
import { plannedPosts } from '../core/posts.js';
import { itemList } from './alerts.js';
import { el } from './dom.js';

const settle = (work) => work.then((value) => ({ ok: true, value }), () => ({ ok: false }));

export function createPaper({ store, source, alerts, weather, getCity, addPlan, waiting, openScreen, onError }) {
  const bar = el('div', { class: 'warning-bar', role: 'status', hidden: true });
  let making = null;

  async function fetchParts() {
    const city = await getCity();
    const looksUp = await store.get('lookups', true);
    const [news, today, sky] = await Promise.all([settle(source.news('')), settle(source.today()), city && looksUp ? settle(weather({ topic: city })) : null]);
    const paper = { day: dayKey(Date.now()), madeAt: Date.now(), news: news.value ?? { items: [], missed: ['the news services'] }, today: today.value ?? null, weather: sky && { city, ...(sky.value ?? { failed: true }) } };
    await store.set('paper', paper);
    return paper;
  }
  const make = () => { making ??= fetchParts().finally(() => { making = null; }); return making; };
  const complete = (p) => p.news.missed.length === 0 && p.today && !p.weather?.failed;

  async function todaysPaper() {
    const saved = await store.get('paper');
    return saved?.day === dayKey(Date.now()) ? saved : null;
  }

  // Makes the paper in the background and offers it once a day, above the chat.
  async function morning() {
    if (document.hidden || !(await alerts.allowed())) { bar.hidden = true; return; }
    const day = dayKey(Date.now());
    if ((await store.get('paperRead')) === day) { bar.hidden = true; return; }
    if (!(await todaysPaper())) await make();
    if ((await store.get('paperRead')) === day) return;
    bar.replaceChildren(el('span', {}, 'Your newspaper for today is ready.'), el('button', { type: 'button', onclick: () => openScreen('paper') }, 'Read it'));
    bar.hidden = false;
  }
  const quietly = () => morning().catch(() => {});
  document.addEventListener('visibilitychange', quietly);
  setInterval(quietly, 15 * 60000); // for a page left open past midnight

  const planTime = (p, withDay) => new Date(p.when).toLocaleString('en-IN', { ...(withDay && { weekday: 'short', day: 'numeric', month: 'short' }), ...(!p.allDay && { hour: 'numeric', minute: '2-digit' }) }) ;
  const planList = (plans, withDay) => el('ul', { class: 'plans' }, plans.map((p) => el('li', { class: p.when ? '' : 'undated' }, p.when && el('time', {}, p.allDay && !withDay ? 'Any time' : planTime(p, withDay)), el('span', {}, p.title), el('small', {}, p.from))));

  function planBox() {
    const text = el('textarea', { rows: 4, 'aria-label': 'Your schedule', placeholder: '28 Dec 6 pm: New year reel on Instagram\n30 Dec: Carousel about saving money' });
    const result = el('div', { 'aria-live': 'polite' });
    const look = () => {
      const plans = readPlans(text.value);
      if (!plans.length) { result.replaceChildren(el('p', { class: 'problem' }, 'Write at least one plan first.')); return; }
      const undated = plans.filter((p) => !p.when).length;
      result.replaceChildren(el('p', {}, 'Check the dates, then save.'), planList(plans.map((p) => ({ ...p, from: p.when ? '' : 'No date found. It is saved as an open task.' })), true),
        undated > 0 && el('p', { class: 'note' }, 'To add a date, write it like "28 Dec 6 pm".'),
        el('button', { type: 'button', class: 'primary', onclick: async (e) => {
          e.currentTarget.disabled = true;
          for (const p of plans) await addPlan(p);
          openScreen('paper');
        } }, `Save ${plans.length} plan${plans.length === 1 ? '' : 's'}`));
    };
    return el('details', {}, el('summary', {}, 'Add my schedule'), el('p', { class: 'note' }, 'Write or paste one plan on each line, with its date. Plans are saved on this device, in Tasks.'), text,
      el('button', { type: 'button', onclick: () => { try { look(); } catch (error) { onError(error); } } }, 'Read my schedule'), result);
  }

  async function plansSection() {
    const plans = gatherPlans({ tasks: await store.all('tasks'), log: await store.all('log'), waiting: waiting(), posts: plannedPosts(await store.all('memory')) });
    const part = (name, list, withDay) => list.length > 0 && [el('h3', {}, name), planList(list.slice(0, 20), withDay), list.length > 20 && el('p', { class: 'note' }, `And ${list.length - 20} more in Tasks.`)];
    return el('section', { class: 'lead' }, el('h2', {}, 'Your plans'),
      el('h3', {}, 'Today'), plans.today.length ? planList(plans.today, false) : el('p', {}, 'Nothing is planned for today in XO.'),
      ...(part('Late', plans.late, true) || []), ...(part('Next 7 days', plans.week, true) || []),
      plans.later > 0 && el('p', { class: 'note' }, `${plans.later} more after that.`),
      ...(part('No date yet', plans.open, false) || []),
      el('p', { class: 'note' }, 'From XO on this device only. Changes you made in Google Calendar, WhatsApp or on another device do not show here.'),
      planBox());
  }

  const story = (name, ...body) => el('section', {}, el('h2', {}, name), ...body);
  const newsItems = (items) => itemList(items.map((i) => ({ title: i.title, text: i.text, link: i.link, meta: [i.from, i.at && clock(i.at)].filter(Boolean).join(', ') })));

  function publicSections(p) {
    const from = (re) => p.news.items.filter((i) => re.test(i.from));
    const groups = [['Headlines', from(/GDELT/)], ['Around the world', from(/in the news/)], ['What people are reading', from(/^Trending/)]];
    return [
      story('Weather', p.weather?.text ? el('p', {}, p.weather.text) : el('p', { class: 'note' }, p.weather?.failed ? 'I could not check the weather.' : p.weather ? `I could not find weather for ${p.weather.city}.` : 'To see it here, ask me "weather in" and your city in the chat, and choose always.'),
        p.weather?.text && el('small', { class: 'by' }, `${p.weather.source}, ${clock(p.madeAt)}`)),
      ...groups.filter(([, items]) => items.length).map(([name, items]) => story(name, newsItems(items))),
      p.news.missed.length > 0 && story('Missing today', el('p', {}, `I could not reach ${p.news.missed.join(' or ')}, so some news is missing.`)),
      story('On this day', p.today ? itemList(p.today.slice(0, 5)) : el('p', { class: 'note' }, 'I could not reach Wikipedia.')),
    ];
  }

  async function screen() {
    const now = new Date();
    const status = el('p', { class: 'edition' });
    const warnings = el('section', { class: 'lead' });
    const rest = el('div', { class: 'columns' });
    const page = el('article', { class: 'page paper' },
      el('header', {}, el('h1', {}, 'The XO Daily'), el('p', { class: 'dateline' }, now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), status),
      el('div', { class: 'leads' }, await plansSection(), warnings), rest);

    if (!(await alerts.allowed())) {
      warnings.append(el('h2', {}, 'News and warnings'), alerts.turnOn(() => openScreen('paper')));
      return page;
    }
    const checkWarnings = async () => {
      warnings.replaceChildren(el('h2', {}, 'Official warnings'), el('p', { class: 'note' }, 'Checking…'));
      const report = await alerts.check().catch(() => ({ text: "Something went wrong, so I don't know if there is a danger.", items: [] }));
      warnings.classList.toggle('first', Boolean(report.serious?.length)); // a serious warning goes above the plans
      warnings.replaceChildren(el('h2', {}, 'Official warnings'), el('p', { class: 'report' }, report.text), itemList(report.items), el('button', { type: 'button', onclick: () => openScreen('alerts') }, 'Open Alerts'));
    };
    const print = (p) => {
      status.textContent = `News collected at ${clock(p.madeAt)}`;
      rest.replaceChildren(...publicSections(p).filter(Boolean));
    };
    const renew = async () => { status.textContent = 'Collecting the news…'; print(await make()); };
    const failed = () => { status.textContent = 'I could not make the news part. Please try again.'; };
    page.append(el('button', { type: 'button', onclick: () => { renew().catch(failed); checkWarnings(); } }, 'Get the latest'));
    const saved = await todaysPaper();
    if (saved) print(saved);
    if (!saved || !complete(saved)) renew().catch(failed);
    checkWarnings();
    await store.set('paperRead', dayKey(now));
    bar.hidden = true;
    return page;
  }

  return { bar, screen, morning: quietly };
}
