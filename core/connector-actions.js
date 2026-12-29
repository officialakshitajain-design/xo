// The changes XO can make in connected apps. Merged into the list in actions.js.
// They run on the person's own command. Deleting asks first. `internal` keeps them from brains:
// Google does not let AI-driven tools use these services directly.

const LENGTHS = { 15: '15 minutes', 30: '30 minutes', 45: '45 minutes', 60: '1 hour', 90: '1½ hours', 120: '2 hours', 180: '3 hours', 240: '4 hours' };
const ALERTS = { none: 'No alert', 0: 'At that time', 10: '10 minutes before', 30: '30 minutes before', 60: '1 hour before', 1440: '1 day before' };

// Plain addresses only, so a look-alike letter or a hidden second address cannot slip in.
const ADDRESS = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;
export const isAddress = (v) => ADDRESS.test(String(v ?? '').trim());

export function connectorActions({ clean, need, toDate, showTime }) {
  const line = (v, max) => clean(v, max).replace(/\s*\n\s*/g, ' ');
  const lasts = (v) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 5 && n <= 20160 ? String(n) : '60';
  };
  const words = (n) => LENGTHS[n] || (n % 60 ? `${n} minutes` : `${n / 60} hours`);
  const code = (v, what) => { const id = String(v ?? ''); if (!/^[\w@.-]{1,1024}$/.test(id)) throw new Error(`${what} could not be found.`); return id; };
  const mark = (v) => { const tag = String(v ?? ''); return /^"[\w=+/.-]{1,200}"$/.test(tag) ? tag : ''; };

  return {
    calendar_add: {
      about: 'Add an event to Google Calendar.', args: {}, required: ['title', 'when'], internal: true, connector: 'calendar',
      check: (p) => ({
        title: need(line(p.title, 200), 'The event'), when: toDate(p.when, true), minutes: lasts(p.minutes),
        alert: Object.hasOwn(ALERTS, p.alert) ? String(p.alert) : '30', place: line(p.place, 200),
      }),
      asks: (p, now) => new Date(p.when) <= now,
      title: () => 'Add this to your Google Calendar',
      fields: [
        { key: 'title', label: 'Event' }, { key: 'when', label: 'Starts', type: 'datetime-local' },
        { key: 'minutes', label: 'Lasts', options: LENGTHS, other: words }, { key: 'alert', label: 'Alert', options: ALERTS }, { key: 'place', label: 'Place (optional)' },
      ],
      note: (p, now) => (new Date(p.when) <= now ? 'That time has already passed. Check it first.' : 'XO saves it straight away. Google Calendar alerts you on every device where you use it.'),
      done: 'Added to your Google Calendar',
    },
    calendar_change: {
      about: 'Change an event in Google Calendar.', args: {}, required: ['id', 'title', 'when'], internal: true, connector: 'calendar',
      check: (p) => ({
        id: code(p.id, 'That event'), version: mark(p.version), was: line(p.was, 300), repeats: p.repeats === true,
        title: need(line(p.title, 200), 'The event'), when: toDate(p.when, true), minutes: lasts(p.minutes),
      }),
      asks: (p, now) => new Date(p.when) <= now,
      title: (p) => `Change "${p.was}"`,
      fields: [{ key: 'title', label: 'Event' }, { key: 'when', label: 'Starts', type: 'datetime-local' }, { key: 'minutes', label: 'Lasts', options: LENGTHS, other: words }],
      note: (p, now) => [new Date(p.when) <= now && 'That time has already passed. Check it first.', p.repeats && 'Only this one changes, not the rest of the series.', 'Google does not email any guests about it.'].filter(Boolean).join(' '),
      done: 'Changed in your Google Calendar',
    },
    calendar_delete: {
      about: 'Delete an event from Google Calendar.', args: {}, required: ['id', 'title'], internal: true, connector: 'calendar',
      check: (p) => ({ id: code(p.id, 'That event'), version: mark(p.version), title: line(p.title, 200) || 'Untitled event', when: toDate(p.when, true), allDay: p.allDay === true, repeats: p.repeats === true }),
      asks: true,
      yes: 'Delete',
      title: (p) => `Delete "${p.title}" from your Google Calendar`,
      fields: [],
      note: (p) => [p.allDay ? `It is on ${new Date(p.when).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, all day.` : `It is on ${showTime(p.when)}.`, p.repeats && 'Only this one goes, not the rest of the series.', 'Google does not email any guests about it.'].filter(Boolean).join(' '),
      done: 'Deleted from your Google Calendar',
    },
    // A whole plan at once, made in core/planner.js. It can only take out events that XO itself put there for a plan.
    calendar_plan: {
      about: 'Put a plan in Google Calendar.', args: {}, required: [], internal: true, connector: 'calendar',
      check: (p) => {
        const own = (v) => { if (!/^[a-v0-9]{16,64}$/.test(String(v))) throw new Error('That plan could not be found.'); return String(v); };
        const add = (Array.isArray(p.add) ? p.add : []).slice(0, 150).map((e) => ({ id: own(e.id), title: need(line(e.title, 200), 'The event'), when: toDate(e.when, true), minutes: lasts(e.minutes) }));
        const remove = (Array.isArray(p.remove) ? p.remove : []).slice(0, 150).map(own);
        need(add.length + remove.length, 'The plan');
        return { add, remove };
      },
      title: ({ add, remove }) => (add.length && remove.length ? 'Move the plan in your Google Calendar' : add.length ? `Put ${add.length === 1 ? 'it' : `these ${add.length}`} in your Google Calendar` : 'Take the plan out of your Google Calendar'),
      fields: [],
      note: ({ add }) => (add.length ? 'Google Calendar alerts you 10 minutes before each one.' : 'Only what I had planned goes. Your own events stay.'),
      done: 'Your Google Calendar is up to date',
    },
    mail_send: {
      undo: 5,
      yes: 'Send',
      about: 'Send an email from Gmail.', args: {}, required: ['to', 'body'], internal: true, connector: 'mail',
      check: (p) => {
        const to = [...new Set(String(p.to ?? '').split(/[,;]/).map((a) => a.trim()).filter(Boolean))];
        need(to.length, 'The email address');
        if (to.length > 10) throw new Error('XO sends to at most 10 people at a time.');
        const wrong = to.find((a) => !isAddress(a));
        if (wrong) throw new Error(`"${line(wrong, 80)}" is not an email address.`);
        return {
          to: to.join(', '), subject: line(p.subject, 300), body: need(clean(p.body, 20000), 'The message'),
          thread: /^[\w-]{1,64}$/.test(p.thread ?? '') ? p.thread : '', answers: /^<[!-;=?-~]{3,900}>$/.test(p.answers ?? '') ? p.answers : '',
        };
      },
      title: (p) => (p.thread ? 'Send this reply from your Gmail' : 'Send this email from your Gmail'),
      fields: [{ key: 'to', label: 'To' }, { key: 'subject', label: 'Subject' }, { key: 'body', label: 'Message', long: true }],
      note: (p) => `${p.subject ? '' : 'It has no subject yet. '}XO waits a few seconds, so you can stop it. After that it cannot be taken back.`,
      done: 'Sent from your Gmail',
    },
  };
}
