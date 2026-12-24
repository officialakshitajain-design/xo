// The only apps and sites XO can open. A brain picks a name from this list
// and can never supply a web address of its own.

export const APPS = {
  google: { package: 'com.google.android.googlequicksearchbox', name: 'Google', web: 'https://www.google.com/', aliases: ['गूगल'] },
  whatsapp: { name: 'WhatsApp', web: 'https://web.whatsapp.com/', android: 'com.whatsapp', androidHost: 'wa.me/', aliases: ['whats app', 'व्हाट्सएप', 'वॉट्सऐप'] },
  instagram: { name: 'Instagram', web: 'https://www.instagram.com/', android: 'com.instagram.android', aliases: ['insta', 'इंस्टाग्राम'] },
  edits: { name: 'Edits', web: 'https://play.google.com/store/apps/details?id=com.instagram.basel', iosWeb: 'https://apps.apple.com/app/id6738967378', package: 'com.instagram.basel', aliases: ['instagram edits', 'edits app', 'एडिट्स'], viaStore: true },
  youtube: { name: 'YouTube', web: 'https://www.youtube.com/', android: 'com.google.android.youtube', aliases: ['yt', 'यूट्यूब'] },
  gmail: { name: 'Gmail', web: 'https://mail.google.com/', android: 'com.google.android.gm', aliases: ['mail', 'email'] },
  maps: { package: 'com.google.android.apps.maps', name: 'Google Maps', web: 'https://www.google.com/maps', aliases: ['google maps', 'map', 'मैप'] },
  calendar: { package: 'com.google.android.calendar', name: 'Google Calendar', web: 'https://calendar.google.com/', aliases: ['google calendar', 'कैलेंडर'] },
  drive: { package: 'com.google.android.apps.docs', name: 'Google Drive', web: 'https://drive.google.com/', aliases: ['google drive'] },
  photos: { package: 'com.google.android.apps.photos', name: 'Google Photos', web: 'https://photos.google.com/', aliases: ['google photos'] },
  spotify: { name: 'Spotify', web: 'https://open.spotify.com/', android: 'com.spotify.music', aliases: [] },
  telegram: { name: 'Telegram', web: 'https://web.telegram.org/', package: 'org.telegram.messenger', aliases: [] },
  netflix: { name: 'Netflix', web: 'https://www.netflix.com/', package: 'com.netflix.mediaclient', aliases: [] },
  amazon: { name: 'Amazon', web: 'https://www.amazon.in/', package: 'in.amazon.mShop.android.shopping', aliases: [], money: true },
  flipkart: { name: 'Flipkart', web: 'https://www.flipkart.com/', package: 'com.flipkart.android', aliases: [], money: true },
  snapchat: { name: 'Snapchat', web: 'https://www.snapchat.com/', package: 'com.snapchat.android', aliases: ['snap'] },
  linkedin: { name: 'LinkedIn', web: 'https://www.linkedin.com/', package: 'com.linkedin.android', aliases: ['linked in'] },
  pinterest: { name: 'Pinterest', web: 'https://www.pinterest.com/', package: 'com.pinterest', aliases: [] },
  threads: { name: 'Threads', web: 'https://www.threads.com/', package: 'com.instagram.barcelona', aliases: [] },
  x: { name: 'X', web: 'https://x.com/', package: 'com.twitter.android', aliases: ['twitter'] },
  facebook: { name: 'Facebook', web: 'https://www.facebook.com/', android: 'com.facebook.katana', aliases: ['fb'] },
  canva: { package: 'com.canva.editor', name: 'Canva', web: 'https://www.canva.com/', aliases: [] },
  notion: { package: 'notion.id', name: 'Notion', web: 'https://www.notion.so/', aliases: [] },
  // Apple's own apps. They have no website, so these links work only on an iPad or iPhone.
  notes: { name: 'Notes', ios: 'mobilenotes://', appleOnly: true, aliases: ['apple notes', 'note', 'नोट्स'] },
  reminders: { name: 'Reminders', ios: 'x-apple-reminderkit://', appleOnly: true, aliases: ['apple reminders'] },
  apple_calendar: { name: 'Apple Calendar', ios: 'calshow://', appleOnly: true, aliases: ['ipad calendar'] },
  apple_photos: { name: 'Apple Photos', ios: 'photos-redirect://', appleOnly: true, aliases: ['ipad photos', 'gallery'] },
  files: { name: 'Files', ios: 'shareddocuments://', appleOnly: true, aliases: ['file'] },
  music: { name: 'Apple Music', ios: 'music://', appleOnly: true, aliases: ['apple music'] },
  shortcuts: { name: 'Shortcuts', ios: 'shortcuts://', appleOnly: true, aliases: ['shortcut'] },
  chatgpt: { package: 'com.openai.chatgpt', name: 'ChatGPT', web: 'https://chatgpt.com/', aliases: ['chat gpt', 'gpt'], ai: true },
  claude: { package: 'com.anthropic.claude', name: 'Claude', web: 'https://claude.ai/new', aliases: [], ai: true },
  gemini: { package: 'com.google.android.apps.bard', name: 'Gemini', web: 'https://gemini.google.com/app', aliases: ['google gemini'], ai: true },
  meta: { name: 'Meta AI', web: 'https://www.meta.ai/', aliases: ['meta ai', 'muse', 'muse spark', 'meta muse'], ai: true },
};

// Inside XO's Android app, the person's other installed apps can be opened too.
// The list stays on the phone: brains are never told which apps are installed.
export function addInstalledApps(list) {
  for (const id of Object.keys(APPS)) if (APPS[id].appleOnly) delete APPS[id]; // the phone may have its own Notes
  for (const { name, package: id } of list) {
    const known = Object.values(APPS).find((a) => a.android === id || a.package === id);
    if (known || !name || !id) continue;
    APPS[`phone:${id}`] = { name, package: id, aliases: [], installed: true };
  }
}

export const AI_APPS = Object.keys(APPS).filter((id) => APPS[id].ai);

export function findApp(text) {
  const t = String(text).toLowerCase().trim().replace(/^(the|my)\s+/, '').replace(/\s+app$/, '');
  if (Object.hasOwn(APPS, t)) return t;
  const names = Object.keys(APPS);
  const exact = names.find((id) => APPS[id].name.toLowerCase() === t || APPS[id].aliases.includes(t));
  if (exact) return exact;
  // "PhonePe" for "PhonePe: UPI, Recharge", but only when one app fits.
  const close = t.length > 2 ? names.filter((id) => APPS[id].name.toLowerCase().split(/[\s:,-]+/).join(' ').startsWith(`${t} `)) : [];
  return close.length === 1 ? close[0] : null;
}

export function appLink(id, platform) {
  const app = APPS[id];
  if (platform === 'ios') return app.ios || app.iosWeb || app.web;
  if (platform === 'android' && app.android) {
    const target = app.androidHost || app.web.replace(/^https:\/\//, '');
    return `intent://${target}#Intent;scheme=https;package=${app.android};S.browser_fallback_url=${encodeURIComponent(app.web)};end`;
  }
  return app.web;
}
