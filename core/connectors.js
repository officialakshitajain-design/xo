// The apps XO can connect to by itself. To add one: describe it here, add its changes to
// connector-actions.js, its sentences to connector-commands.js, and one adapter file.

const GOOGLE = 'https://www.googleapis.com/auth/';

export const CONNECTORS = {
  calendar: {
    name: 'Google Calendar',
    can: 'See your events, and add, change or delete them. Only calendars you own.',
    scopes: [`${GOOGLE}calendar.events.owned`],
    turnOn: 'https://console.cloud.google.com/apis/library/calendar-json.googleapis.com',
  },
  mail: {
    name: 'Gmail',
    can: 'Read your email and send new ones. XO cannot delete or change your email.',
    scopes: [`${GOOGLE}gmail.messages.readonly`, `${GOOGLE}gmail.send`],
    turnOn: 'https://console.cloud.google.com/apis/library/gmail.googleapis.com',
  },
};
