// Builds calendar links and files. Pure text, no side effects.

const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapeIcs = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

function times(when) {
  const start = new Date(when);
  return [stamp(start), stamp(new Date(start.getTime() + 15 * 60000))];
}

export function googleCalendarLink({ title, when }) {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: times(when).join('/') });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export function calendarFile({ title, when }, { id, now = new Date() }) {
  const [start, end] = times(when);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//XO//EN', 'BEGIN:VEVENT', `UID:${id}`, `DTSTAMP:${stamp(now)}`,
    `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${escapeIcs(title)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcs(title)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
