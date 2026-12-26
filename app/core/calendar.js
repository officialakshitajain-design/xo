// Builds calendar links and files. Pure text, no side effects.

const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapeIcs = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

function times(when) {
  const start = new Date(when);
  return [stamp(start), stamp(new Date(start.getTime() + 15 * 60000))];
}

const RULES = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY', yearly: 'FREQ=YEARLY' };

export function googleCalendarLink({ title, when, repeat }) {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: times(when).join('/'), ...(RULES[repeat] && { recur: `RRULE:${RULES[repeat]}` }) });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export function calendarFile({ title, when, repeat }, { id, now = new Date() }) {
  const [start, end] = times(when);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//XO//EN', 'BEGIN:VEVENT', `UID:${id}`, `DTSTAMP:${stamp(now)}`,
    `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${escapeIcs(title)}`, ...(RULES[repeat] ? [`RRULE:${RULES[repeat]}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcs(title)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
