// The only apps and sites XO can open. A brain picks a name from this list
// and can never supply a web address of its own.

export const APPS = {
  google: { package: 'com.google.android.googlequicksearchbox', name: 'Google', web: 'https://www.google.com/', aliases: ['गूगल', 'ગૂગલ', 'গুগল', 'கூகுள்', 'గూగుల్', 'جوجل', 'гугл'] },
  whatsapp: { name: 'WhatsApp', web: 'https://web.whatsapp.com/', android: 'com.whatsapp', androidHost: 'wa.me/', aliases: ['whats app', 'व्हाट्सएप', 'वॉट्सऐप', 'व्हॉट्सअॅप', 'વોટ્સએપ', 'হোয়াটসঅ্যাপ', 'வாட்ஸ்அப்', 'వాట్సాప్', 'واتساب', 'ватсап', 'вотсап'] },
  instagram: { name: 'Instagram', web: 'https://www.instagram.com/', android: 'com.instagram.android', aliases: ['insta', 'इंस्टाग्राम', 'इंस्टा', 'ઇન્સ્ટાગ્રામ', 'ইনস্টাগ্রাম', 'இன்ஸ்டாகிராம்', 'ఇన్స్టాగ్రామ్', 'انستغرام', 'إنستغرام', 'инстаграм', 'инстаграмм'] },
  edits: { name: 'Edits', web: 'https://play.google.com/store/apps/details?id=com.instagram.basel', iosWeb: 'https://apps.apple.com/app/id6738967378', package: 'com.instagram.basel', aliases: ['instagram edits', 'edits app', 'एडिट्स'], viaStore: true },
  youtube: { name: 'YouTube', web: 'https://www.youtube.com/', android: 'com.google.android.youtube', aliases: ['yt', 'यूट्यूब', 'યુટ્યુબ', 'ইউটিউব', 'யூடியூப்', 'యూట్యూబ్', 'يوتيوب', 'ютуб', 'ютюб'] },
  gmail: { name: 'Gmail', web: 'https://mail.google.com/', android: 'com.google.android.gm', aliases: ['mail', 'email', 'जीमेल', 'જીમેલ', 'জিমেইল', 'ஜிமெயில்', 'జీమెయిల్', 'جيميل'] },
  maps: { package: 'com.google.android.apps.maps', name: 'Google Maps', web: 'https://www.google.com/maps', aliases: ['google maps', 'map', 'मैप', 'गूगल मैप', 'गूगल मॅप', 'ગૂગલ મેપ', 'গুগল ম্যাপ', 'கூகுள் மேப்', 'గూగుల్ మ్యాప్స్', 'خرائط جوجل', 'гугл карты'] },
  calendar: { package: 'com.google.android.calendar', name: 'Google Calendar', web: 'https://calendar.google.com/', aliases: ['google calendar', 'कैलेंडर', 'calendario', 'calendrier', 'kalender', 'calendário', 'календарь'] },
  drive: { package: 'com.google.android.apps.docs', name: 'Google Drive', web: 'https://drive.google.com/', aliases: ['google drive'] },
  photos: { package: 'com.google.android.apps.photos', name: 'Google Photos', web: 'https://photos.google.com/', aliases: ['google photos'] },
  spotify: { name: 'Spotify', web: 'https://open.spotify.com/', android: 'com.spotify.music', aliases: ['स्पॉटिफाई', 'سبوتيفاي', 'спотифай'] },
  telegram: { name: 'Telegram', web: 'https://web.telegram.org/', package: 'org.telegram.messenger', aliases: ['टेलीग्राम', 'टेलिग्राम', 'ટેલિગ્રામ', 'টেলিগ্রাম', 'டெலிகிராம்', 'టెలిగ్రామ్', 'تيليجرام', 'телеграм', 'телеграмм'] },
  netflix: { name: 'Netflix', web: 'https://www.netflix.com/', package: 'com.netflix.mediaclient', aliases: ['नेटफ्लिक्स', 'નેટફ્લિક્સ', 'নেটফ্লিক্স', 'நெட்ஃபிளிக்ஸ்', 'నెట్ఫ్లిక్స్', 'نتفليكس', 'нетфликс'] },
  amazon: { name: 'Amazon', web: 'https://www.amazon.in/', package: 'in.amazon.mShop.android.shopping', aliases: ['अमेज़न', 'अमेझॉन', 'એમેઝોન', 'আমাজন', 'அமேசான்', 'అమెజాన్', 'أمازون'], money: true },
  flipkart: { name: 'Flipkart', web: 'https://www.flipkart.com/', package: 'com.flipkart.android', aliases: [], money: true },
  zomato: { name: 'Zomato', web: 'https://www.zomato.com/', package: 'com.application.zomato', aliases: ['zomatto'], money: true },
  swiggy: { name: 'Swiggy', web: 'https://www.swiggy.com/', package: 'in.swiggy.android', aliases: ['swigy'], money: true },
  uber: { name: 'Uber', web: 'https://m.uber.com/', package: 'com.ubercab', aliases: [], money: true },
  youtube_studio: { name: 'YouTube Studio', web: 'https://studio.youtube.com/', package: 'com.google.android.apps.youtube.creator', aliases: ['yt studio', 'youtube studio'] },
  snapchat: { name: 'Snapchat', web: 'https://www.snapchat.com/', package: 'com.snapchat.android', aliases: ['snap'] },
  linkedin: { name: 'LinkedIn', web: 'https://www.linkedin.com/', package: 'com.linkedin.android', aliases: ['linked in'] },
  pinterest: { name: 'Pinterest', web: 'https://www.pinterest.com/', package: 'com.pinterest', aliases: [] },
  threads: { name: 'Threads', web: 'https://www.threads.com/', package: 'com.instagram.barcelona', aliases: [] },
  x: { name: 'X', web: 'https://x.com/', package: 'com.twitter.android', aliases: ['twitter'] },
  facebook: { name: 'Facebook', web: 'https://www.facebook.com/', android: 'com.facebook.katana', aliases: ['fb', 'फेसबुक', 'ફેસબુક', 'ফেসবুক', 'ஃபேஸ்புக்', 'ఫేస్బుక్', 'فيسبوك', 'фейсбук'] },
  canva: { package: 'com.canva.editor', name: 'Canva', web: 'https://www.canva.com/', aliases: ['कैनवा', 'कॅनव्हा', 'કેનવા', 'ক্যানভা', 'கேன்வா', 'కాన్వా', 'كانفا'] },
  keep: { package: 'com.google.android.keep', name: 'Google Keep', web: 'https://keep.google.com/', aliases: ['google keep', 'keep notes'] },
  notion: { package: 'notion.id', name: 'Notion', web: 'https://www.notion.so/', aliases: [] },
  // A web page cannot start these on Android, so XO opens their Play Store page, which has an Open button.
  phonepe: { package: 'com.phonepe.app', name: 'PhonePe', web: 'https://www.phonepe.com/', aliases: ['phone pe', 'फोनपे', 'फोन पे', 'फ़ोनपे'], store: true, money: true },
  google_pay: { package: 'com.google.android.apps.nbu.paisa.user', name: 'Google Pay', web: 'https://pay.google.com/', aliases: ['gpay', 'g pay', 'गूगल पे', 'जीपे', 'जी पे'], store: true, money: true },
  paytm: { package: 'net.one97.paytm', name: 'Paytm', web: 'https://paytm.com/', aliases: ['pay tm', 'पेटीएम'], store: true, money: true },
  contacts: { package: 'com.google.android.contacts', name: 'Google Contacts', web: 'https://contacts.google.com/', aliases: ['contact', 'contact list', 'my contacts', 'कॉन्टैक्ट्स', 'कॉन्टैक्ट'] },
  play_store: { package: 'com.android.vending', name: 'Play Store', web: 'https://play.google.com/store', aliases: ['google play', 'playstore', 'app store', 'प्ले स्टोर', 'प्लेस्टोर'] },
  // Apple's own apps. They have no website, so these links work only on an iPad or iPhone.
  // `elsewhere` is the app that does the same job on other devices.
  notes: { name: 'Notes', ios: 'mobilenotes://', appleOnly: true, elsewhere: 'keep', aliases: ['apple notes', 'note', 'नोट्स'] },
  reminders: { name: 'Reminders', ios: 'x-apple-reminderkit://', appleOnly: true, elsewhere: 'calendar', aliases: ['apple reminders'] },
  apple_calendar: { name: 'Apple Calendar', ios: 'calshow://', appleOnly: true, elsewhere: 'calendar', aliases: ['ipad calendar'] },
  apple_photos: { name: 'Apple Photos', ios: 'photos-redirect://', appleOnly: true, elsewhere: 'photos', aliases: ['ipad photos', 'gallery'] },
  files: { name: 'Files', ios: 'shareddocuments://', appleOnly: true, aliases: ['file'] },
  music: { name: 'Apple Music', ios: 'music://', appleOnly: true, aliases: ['apple music'] },
  shortcuts: { name: 'Shortcuts', ios: 'shortcuts://', appleOnly: true, aliases: ['shortcut'] },
  chatgpt: { package: 'com.openai.chatgpt', name: 'ChatGPT', web: 'https://chatgpt.com/', aliases: ['chat gpt', 'gpt', 'चैटजीपीटी', 'चैट जीपीटी', 'चॅटजीपीटी', 'ચેટજીપીટી', 'চ্যাটজিপিটি', 'சாட்ஜிபிடி', 'చాట్జీపీటీ', 'شات جي بي تي', 'чатгпт'], ai: true },
  claude: { package: 'com.anthropic.claude', name: 'Claude', web: 'https://claude.ai/new', aliases: ['क्लॉड', 'ક્લોડ', 'ক্লড', 'கிளாட்', 'క్లాడ్', 'كلود'], ai: true },
  gemini: { package: 'com.google.android.apps.bard', name: 'Gemini', web: 'https://gemini.google.com/app', aliases: ['google gemini', 'जेमिनी', 'જેમિની', 'জেমিনি', 'ஜெமினி', 'జెమిని', 'جيميني'], ai: true },
  meta: { name: 'Meta AI', web: 'https://www.meta.ai/', aliases: ['meta ai', 'muse', 'muse spark', 'meta muse', 'मेटा एआई'], ai: true },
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
  const t = String(text).toLowerCase().replace(/[\u200b-\u200d]/g, '').trim().replace(/^(the|my)\s+/, '').replace(/\s+app$/, '');
  if (Object.hasOwn(APPS, t)) return t;
  const names = Object.keys(APPS);
  // "der Kalender", "il calendario", "o calendário": the bare name is tried too.
  const bare = t.replace(/^(?:der|die|das|den|mein|meine|meinen|il|lo|la|el|le|les|o|a|os|as) /, '');
  const exact = names.find((id) => [t, bare].some((n) => APPS[id].name.toLowerCase() === n || APPS[id].aliases.includes(n)));
  if (exact) return exact;
  // "PhonePe" for "PhonePe: UPI, Recharge", but only when one app fits.
  const close = t.length > 2 ? names.filter((id) => APPS[id].name.toLowerCase().split(/[\s:,-]+/).join(' ').startsWith(`${t} `)) : [];
  return close.length === 1 ? close[0] : null;
}

export function appLink(id, platform) {
  const app = APPS[id];
  if (platform === 'ios') return app.ios || app.iosWeb || app.web;
  if (platform === 'android' && app.store) return `https://play.google.com/store/apps/details?id=${app.package}`;
  if (platform === 'android' && app.android) {
    const target = app.androidHost || app.web.replace(/^https:\/\//, '');
    return `intent://${target}#Intent;scheme=https;package=${app.android};S.browser_fallback_url=${encodeURIComponent(app.web)};end`;
  }
  return app.web;
}
