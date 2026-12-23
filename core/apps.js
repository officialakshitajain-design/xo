// The only apps and sites XO can open. A brain picks a name from this list
// and can never supply a web address of its own.

export const APPS = {
  google: { name: 'Google', web: 'https://www.google.com/', aliases: ['गूगल'] },
  whatsapp: { name: 'WhatsApp', web: 'https://web.whatsapp.com/', android: 'com.whatsapp', androidHost: 'wa.me/', ios: 'whatsapp://', aliases: ['whats app', 'व्हाट्सएप', 'वॉट्सऐप'] },
  instagram: { name: 'Instagram', web: 'https://www.instagram.com/', android: 'com.instagram.android', aliases: ['insta', 'इंस्टाग्राम'] },
  edits: { name: 'Edits', web: 'https://play.google.com/store/apps/details?id=com.instagram.basel', iosWeb: 'https://apps.apple.com/app/id6738967378', aliases: ['instagram edits', 'edits app', 'एडिट्स'], viaStore: true },
  youtube: { name: 'YouTube', web: 'https://www.youtube.com/', android: 'com.google.android.youtube', aliases: ['yt', 'यूट्यूब'] },
  gmail: { name: 'Gmail', web: 'https://mail.google.com/', android: 'com.google.android.gm', aliases: ['mail', 'email'] },
  maps: { name: 'Google Maps', web: 'https://www.google.com/maps', aliases: ['google maps', 'map', 'मैप'] },
  calendar: { name: 'Google Calendar', web: 'https://calendar.google.com/', aliases: ['google calendar', 'कैलेंडर'] },
  drive: { name: 'Google Drive', web: 'https://drive.google.com/', aliases: ['google drive'] },
  photos: { name: 'Google Photos', web: 'https://photos.google.com/', aliases: ['google photos'] },
  spotify: { name: 'Spotify', web: 'https://open.spotify.com/', android: 'com.spotify.music', aliases: [] },
  facebook: { name: 'Facebook', web: 'https://www.facebook.com/', android: 'com.facebook.katana', aliases: ['fb'] },
  canva: { name: 'Canva', web: 'https://www.canva.com/', aliases: [] },
  notion: { name: 'Notion', web: 'https://www.notion.so/', aliases: [] },
  chatgpt: { name: 'ChatGPT', web: 'https://chatgpt.com/', aliases: ['chat gpt', 'gpt'], ai: true },
  claude: { name: 'Claude', web: 'https://claude.ai/new', aliases: [], ai: true },
  gemini: { name: 'Gemini', web: 'https://gemini.google.com/app', aliases: ['google gemini'], ai: true },
  meta: { name: 'Meta AI', web: 'https://www.meta.ai/', aliases: ['meta ai', 'muse', 'muse spark', 'meta muse'], ai: true },
};

export const AI_APPS = Object.keys(APPS).filter((id) => APPS[id].ai);

export function findApp(text) {
  const t = String(text).toLowerCase().trim().replace(/^(the|my)\s+/, '').replace(/\s+app$/, '');
  if (Object.hasOwn(APPS, t)) return t;
  return Object.keys(APPS).find((id) => APPS[id].name.toLowerCase() === t || APPS[id].aliases.includes(t)) || null;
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
