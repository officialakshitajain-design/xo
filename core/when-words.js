// Turns time words in other languages into words core/when.js already reads.
// It is strict: if anything is left that it does not know, it gives '' and XO asks for the time.

const DIGITS = '०१२३४५६७८९૦૧૨૩૪૫૬૭૮૯০১২৩৪৫৬৭৮৯٠١٢٣٤٥٦٧٨٩';
const DAYS = {
  sunday: 'रविवारी|રવિવારે|রবিবার|ஞாயிற்றுக்கிழமை|ఆదివారం|el domingo|dimanche|يوم الأحد|الأحد|am sonntag|sonntag|domenica|no domingo|domingo|в воскресенье|воскресенье|hari minggu',
  monday: 'सोमवारी|સોમવારે|সোমবার|திங்கட்கிழமை|సోమవారం|el lunes|lundi|يوم الاثنين|الاثنين|am montag|montag|lunedì|lunedi|na segunda|na segunda-feira|segunda-feira|segunda|в понедельник|понедельник|hari senin|senin',
  tuesday: 'मंगळवारी|મંગળવારે|মঙ্গলবার|செவ்வாய்க்கிழமை|మంగళవారం|el martes|mardi|يوم الثلاثاء|الثلاثاء|am dienstag|dienstag|martedì|martedi|na terça|na terça-feira|terça-feira|terça|во вторник|вторник|hari selasa|selasa',
  wednesday: 'बुधवारी|બુધવારે|বুধবার|புதன்கிழமை|బుధవారం|el miércoles|mercredi|يوم الأربعاء|الأربعاء|am mittwoch|mittwoch|mercoledì|mercoledi|na quarta|na quarta-feira|quarta-feira|quarta|в среду|среда|hari rabu|rabu',
  thursday: 'गुरुवारी|ગુરુવારે|বৃহস্পতিবার|வியாழக்கிழமை|గురువారం|el jueves|jeudi|يوم الخميس|الخميس|am donnerstag|donnerstag|giovedì|giovedi|na quinta|na quinta-feira|quinta-feira|quinta|в четверг|четверг|hari kamis|kamis',
  friday: 'शुक्रवारी|શુક્રવારે|শুক্রবার|வெள்ளிக்கிழமை|శుక్రవారం|el viernes|vendredi|يوم الجمعة|الجمعة|am freitag|freitag|venerdì|venerdi|na sexta|na sexta-feira|sexta-feira|sexta|в пятницу|пятница|hari jumat|jumat',
  saturday: 'शनिवारी|શનિવારે|শনিবার|சனிக்கிழமை|శనివారం|el sábado|samedi|يوم السبت|السبت|am samstag|samstag|am sonnabend|sonnabend|sabato|no sábado|в субботу|суббота|hari sabtu|sabtu',
};
const WORDS = {
  ...DAYS,
  'day after tomorrow': 'परवा|પરમ દિવસે|পরশু|நாளை மறுநாள்|ఎల్లుండి|pasado mañana|après-demain|بعد غد|übermorgen|dopodomani|depois de amanhã|depois de amanha|послезавтра|lusa',
  morning: 'सकाळी|સવારે|সকালে|সকাল|காலை|காலையில்|ఉదయం|de la mañana|por la mañana|du matin|matin|صباحا|صباحًا|morgens|vormittags|am morgen|am vormittag|vormittag|früh|del mattino|di mattina|della mattina|mattina|mattino|da manhã|de manhã|da manha|de manha|pela manhã|утра|утром|pagi',
  tomorrow: 'उद्या|કાલે|আগামীকাল|কাল|நாளை|రేపు|mañana|demain|غدا|غدًا|morgen|domani|amanhã|amanha|завтра|besok',
  'today morning': 'heute morgen',
  noon: 'mediodía|midi|mittags|am mittag|mezzogiorno|meio-dia|meio dia|полдень',
  tonight: 'esta noche|ce soir|الليلة|heute abend|heute nacht|stasera|stanotte|hoje à noite|hoje a noite|сегодня вечером|nanti malam|malam ini',
  today: 'आज|આજે|আজ|இன்று|ఈరోజు|hoy|aujourd\'hui|اليوم|heute|oggi|hoje|сегодня|hari ini|nanti',
  afternoon: 'दुपारी|બપોરે|দুপুরে|দুপুর|மதியம்|மதியத்தில்|మధ్యాహ్నం|de l\'après-midi|ظهرا|ظهرًا|nachmittags|am nachmittag|nachmittag|del pomeriggio|di pomeriggio|pomeriggio|da tarde|de tarde|à tarde|дня|днём|днем|siang|sore',
  evening: 'संध्याकाळी|સાંજે|সন্ধ্যায়|সন্ধ্যা|বিকেলে|বিকেল|மாலை|மாலையில்|సాయంత్రం|de la tarde|por la tarde|du soir|soir|مساء|مساءً|abends|am abend|abend|вечера|вечером',
  night: 'रात्री|રાત્રે|রাতে|রাত|இரவு|రాత్రి|de la noche|por la noche|ليلا|nachts|di sera|della sera|sera|da noite|de noite|à noite|malam',
  minutes: 'मिनिटांनी|मिनिटांनंतर|मिनिटात|મિનિટ|મિનિટમાં|মিনিট|মিনিটের|நிமிடத்தில்|நிமிடங்களில்|நிமிடம்|நிமிடங்கள்|నిమిషాల్లో|నిమిషాల|నిమిషాలు|minutos|minutes|دقيقة|دقائق|minuten|minute|minuti|минут|минуты|минуту|menit',
  hours: 'तासांनी|तासांनंतर|तासात|કલાક|કલાકમાં|ঘণ্টা|ঘণ্টার|மணி நேரம்|மணி நேரத்தில்|గంటల్లో|గంటల|horas|heures|heure|ساعات|ساعة|stunden|stunde|ore|часа|часов|час',
};
const FILLER = 'वाजता|વાગ્યે|টায়|টার সময়|பிறகு|கழித்து|மணிக்கு|గంటలకు|తర్వాత|પછી|পরে|মধ্যে|a las|a la|en|dentro de|à|dans|d\'ici|الساعة|بعد|خلال|في|le|el|um|gegen|uhr|alle ore|alle|tra|fra|às|as|em|in|daqui a|в|через|lagi|dalam|pada';

const SHARED = new Set(['आज', 'minutes', 'minute', 'as', 'in']); // also Hindi or English, so these alone prove nothing

const escape = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TABLE = [...Object.entries(WORDS).flatMap(([to, from]) => from.split('|').map((w) => [w.normalize('NFC'), to])), ...FILLER.split('|').map((w) => [w.normalize('NFC'), ''])]
  .sort((a, b) => b[0].length - a[0].length);
const FIND = new RegExp(`(?<![\\p{L}\\p{M}])(?:${TABLE.map(([w]) => escape(w)).join('|')})(?![\\p{L}\\p{M}])`, 'giu');
const TO = new Map(TABLE);

// Gives null when there is no word from these languages, so the usual reading applies.
export function translateWhen(input) {
  const text = String(input ?? '').normalize('NFC').toLowerCase().replace(/’/g, "'")
    .replace(/[०-९૦-૯০-৯٠-٩]/gu, (d) => DIGITS.indexOf(d) % 10)
    .replace(/(\d{1,2})\s?h\s?(\d{2})?(?![\p{L}\d])/gu, (_, h, m) => `${h}:${m ?? '00'} à`)
    // "Halb 8" in German is half past seven.
    .replace(/(?<![\p{L}])halb (\d{1,2})(?!\d)/gu, (_, h) => `um ${(Number(h) + 11) % 12 || 12}:30`)
    .replace(/(?<!\p{L})viertel nach (\d{1,2})(?!\d)/gu, 'um $1:15')
    .replace(/(?<!\p{L})viertel vor (\d{1,2})(?!\d)/gu, (_, h) => `um ${(Number(h) + 11) % 12 || 12}:45`)
    .replace(/(\d{1,2}) (?:e mezza|e mezzo|e meia|y media|et demie)(?!\p{L})/gu, '$1:30 à')
    .replace(/(?<!\p{L})(?:un'ora|uma hora|una hora|une heure|einer stunde)(?!\p{L})/gu, '1 ore').replace(/через час(?!\p{L})/gu, 'через 1 часа')
    // The same word means "hours" and "o'clock" in Russian and Indonesian, so the words around it decide.
    .replace(/(?<!через )(?<!\d)(\d{1,2}) (?:часов|часа|час)(?!\p{L})/gu, 'в $1')
    .replace(/(?<!\p{L})(às|as|a las) (\d{1,2}) horas(?!\p{L})/gu, '$1 $2')
    .replace(/(?<!\p{L})(?:jam|pukul) (?=\d)/gu, 'pada ')
    .replace(/(\d) jam(?!\p{L})/gu, '$1 ore');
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
