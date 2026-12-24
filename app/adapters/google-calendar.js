// Google Calendar: reads events, and makes the changes a person allowed.

import { visible } from '../core/mail.js';

const EVENTS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const FIELDS = 'items(id,etag,summary,location,start,end,recurringEventId,eventType)';

function toItem(e) {
  const allDay = Boolean(e.start?.date);
  const start = new Date(allDay ? `${e.start.date}T00:00` : e.start?.dateTime);
  const end = new Date(allDay ? `${e.end?.date ?? e.start.date}T00:00` : e.end?.dateTime ?? e.start?.dateTime);
  return {
    id: e.id, version: e.etag ?? '', title: visible(e.summary).trim() || 'Untitled event', place: visible(e.location).trim(), allDay,
    when: start.toISOString(), end: end.toISOString(), minutes: Math.round((end - start) / 60000), repeats: Boolean(e.recurringEventId),
    // Birthdays and similar entries are managed by Google and cannot be moved.
    plain: !e.eventType || e.eventType === 'default',
  };
}

export function createCalendar(google) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const times = ({ when, minutes }) => ({
    start: { dateTime: when, timeZone: zone }, end: { dateTime: new Date(new Date(when).getTime() + Number(minutes) * 60000).toISOString(), timeZone: zone },
  });
  const one = (id) => `${EVENTS}/${encodeURIComponent(id)}`;
  const quiet = { sendUpdates: 'none' };

  return {
    read: {
      async events({ from, to }, signal) {
        const reply = await google.request('calendar', EVENTS, { signal, query: { timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: true, orderBy: 'startTime', maxResults: 100, fields: FIELDS } });
        return (reply.items ?? []).filter((e) => e.start && e.eventType !== 'workingLocation').map(toItem);
      },
    },
    change: {
      calendar_add: (p) => google.request('calendar', EVENTS, { method: 'POST', query: quiet, body: {
        summary: p.title, ...(p.place && { location: p.place }), ...times(p),
        reminders: { useDefault: false, overrides: p.alert === 'none' ? [] : [{ method: 'popup', minutes: Number(p.alert) }] },
      } }),
      calendar_change: (p) => google.request('calendar', one(p.id), { method: 'PATCH', query: quiet, version: p.version, body: { summary: p.title, ...times(p) } }),
      calendar_delete: (p) => google.request('calendar', one(p.id), { method: 'DELETE', query: quiet, version: p.version }),
    },
  };
}
