// Turns time words in other languages into words core/when.js already reads.
// It is strict: if anything is left that it does not know, it gives '' and XO asks for the time.

const DIGITS = '०१२३४५६७८९૦૧૨૩૪૫૬૭૮૯০১২৩৪৫৬৭৮৯٠١٢٣٤٥٦٧٨٩';
const DAYS = {
  sunday: 'रविवारी|રવિવારે|রবিবার|ஞாயிற்றுக்கிழமை|ఆదివారం|el domingo|dimanche|يوم الأحد|الأحد',
  monday: 'सोमवारी|સોમવારે|সোমবার|திங்கட்கிழமை|సోమవారం|el lunes|lundi|يوم الاثنين|الاثنين',
  tuesday: 'मंगळवारी|મંગળવારે|মঙ্গলবার|செவ்வாய்க்கிழமை|మంగళవారం|el martes|mardi|يوم الثلاثاء|الثلاثاء',
  wednesday: 'बुधवारी|બુધવારે|বুধবার|புதன்கிழமை|బుధవారం|el miércoles|mercredi|يوم الأربعاء|الأربعاء',
  thursday: 'गुरुवारी|ગુરુવારે|বৃহস্পতিবার|வியாழக்கிழமை|గురువారం|el jueves|jeudi|يوم الخميس|الخميس',
  friday: 'शुक्रवारी|શુક્રવારે|শুক্রবার|வெள்ளிக்கிழமை|శుక్రవారం|el viernes|vendredi|يوم الجمعة|الجمعة',
  saturday: 'शनिवारी|શનિવારે|শনিবার|சனிக்கிழமை|శనివారం|el sábado|samedi|يوم السبت|السبت',
};
const WORDS = {
  ...DAYS,
  'day after tomorrow': 'परवा|પરમ દિવસે|পরশু|நாளை மறுநாள்|ఎల్లుండి|pasado mañana|après-demain|بعد غد',
  morning: 'सकाळी|સવારે|সকালে|সকাল|காலை|காலையில்|ఉదయం|de la mañana|por la mañana|du matin|matin|صباحا|صباحًا',
  tomorrow: 'उद्या|કાલે|আগামীকাল|কাল|நாளை|రేపు|mañana|demain|غدا|غدًا',
  noon: 'mediodía|midi',
  tonight: 'esta noche|ce soir|الليلة',
  today: 'आज|આજે|আজ|இன்று|ఈరోజు|hoy|aujourd\'hui|اليوم',
  afternoon: 'दुपारी|બપોરે|দুপুরে|দুপুর|மதியம்|மதியத்தில்|మధ్యాహ్నం|de l\'après-midi|ظهرا|ظهرًا',
  evening: 'संध्याकाळी|સાંજે|সন্ধ্যায়|সন্ধ্যা|বিকেলে|বিকেল|மாலை|மாலையில்|సాయంత్రం|de la tarde|por la tarde|du soir|soir|مساء|مساءً',
  night: 'रात्री|રાત્રે|রাতে|রাত|இரவு|రాత్రి|de la noche|por la noche|ليلا',
  minutes: 'मिनिटांनी|मिनिटांनंतर|मिनिटात|મિનિટ|મિનિટમાં|মিনিট|মিনিটের|நிமிடத்தில்|நிமிடங்களில்|நிமிடம்|நிமிடங்கள்|నిమిషాల్లో|నిమిషాల|నిమిషాలు|minutos|minutes|دقيقة|دقائق',
  hours: 'तासांनी|तासांनंतर|तासात|કલાક|કલાકમાં|ঘণ্টা|ঘণ্টার|மணி நேரம்|மணி நேரத்தில்|గంటల్లో|గంటల|horas|heures|heure|ساعات|ساعة',
};
const FILLER = 'वाजता|વાગ્યે|টায়|টার সময়|பிறகு|கழித்து|மணிக்கு|గంటలకు|తర్వాత|પછી|পরে|মধ্যে|a las|a la|en|dentro de|à|dans|d\'ici|الساعة|بعد|خلال|في|le|el';

const SHARED = new Set(['आज', 'minutes']); // also Hindi and English, so these alone prove nothing

const escape = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TABLE = [...Object.entries(WORDS).flatMap(([to, from]) => from.split('|').map((w) => [w.normalize('NFC'), to])), ...FILLER.split('|').map((w) => [w.normalize('NFC'), ''])]
  .sort((a, b) => b[0].length - a[0].length);
const FIND = new RegExp(`(?<![\\p{L}\\p{M}])(?:${TABLE.map(([w]) => escape(w)).join('|')})(?![\\p{L}\\p{M}])`, 'giu');
const TO = new Map(TABLE);

// Gives null when there is no word from these languages, so the usual reading applies.
export function translateWhen(input) {
  const text = String(input ?? '').normalize('NFC').toLowerCase().replace(/’/g, "'")
    .replace(/[०-९૦-૯০-৯٠-٩]/gu, (d) => DIGITS.indexOf(d) % 10)
    .replace(/(\d{1,2})\s?h\s?(\d{2})?(?![\p{L}\d])/gu, (_, h, m) => `${h}:${m ?? '00'} à`);
  const found = [];
  let foreign = false;
  const left = text.replace(FIND, (w) => { found.push(TO.get(w)); foreign ||= !SHARED.has(w); return ' '; });
  if (!foreign) return null;
  const numbers = left.match(/\d{1,2}(?:[:.]\d{2})?/g) ?? [];
  if (left.replace(/\d{1,2}(?:[:.]\d{2})?/g, '').replace(/[\s,.!?؟।]/g, '') || numbers.length > 1) return '';
  const parts = [...new Set(found.filter(Boolean))];
  const unit = parts.find((p) => p === 'minutes' || p === 'hours');
  if (unit) return numbers.length && parts.length === 1 ? `in ${numbers[0]} ${unit}` : '';
  if (parts.includes('tonight')) parts.splice(parts.indexOf('tonight'), 1, 'today', 'night');
  if (!numbers.length) return parts.join(' ');
  // "7" with "tonight" in Spanish or French is seven in the evening, which night also gives.
  return `${parts.join(' ')} ${numbers[0].replace('.', ':')} baje`.trim();
}
