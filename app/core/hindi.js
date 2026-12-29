// Spoken Hindi and Hinglish, the way people really say it: long, with small words around the command,
// and often written in Hindi script by the microphone, English words included. `hear` turns that into
// the short sentences XO's rules know. Names, messages and titles are given back in the person's own words.

import { APPS, findApp } from './apps.js';
import { findWhen } from './when.js';

// English or Hinglish word: how the microphone writes it in Hindi script. Written without the dot under letters.
const WORDS = {
  // small words
  main: 'मैं', mujhe: 'मुझे|मुझको|मेरेको', mera: 'मेरा', meri: 'मेरी', mere: 'मेरे', tum: 'तुम|तू', aap: 'आप', hum: 'हम', hume: 'हमें', yeh: 'यह|ये', woh: 'वह|वो', is: 'इस', us: 'उस', usme: 'उसमें', isme: 'इसमें',
  ka: 'का', ki: 'की|कि', ke: 'के', ko: 'को', se: 'से', pe: 'पे|पर', me: 'में|मे', aur: 'और|एंड', ya: 'या', bhi: 'भी', to: 'तो|टू', na: 'ना|न', nahi: 'नहीं|नही', liye: 'लिए|लिये', baare: 'बारे', upar: 'ऊपर', paas: 'पास', wala: 'वाला', wali: 'वाली', wale: 'वाले', sabse: 'सबसे', acche: 'अच्छे', accha: 'अच्छा', acchi: 'अच्छी', sa: 'सा', si: 'सी', koi: 'कोई', kuch: 'कुछ', sab: 'सब', saare: 'सारे|सभी', saari: 'सारी', ek: 'एक', hai: 'है', hain: 'हैं', ho: 'हो', hu: 'हूं|हूँ', tha: 'था', thi: 'थी', the: 'थे', kal: 'कल', aaj: 'आज', abhi: 'अभी', parso: 'परसों', subah: 'सुबह|सवेरे', dopahar: 'दोपहर', shaam: 'शाम', raat: 'रात', roz: 'रोज', har: 'हर', baje: 'बजे', baad: 'बाद', minute: 'मिनट|मिनिट', ghante: 'घंटे|घंटा', din: 'दिन', saal: 'साल', mahine: 'महीने', hafte: 'हफ्ते', tarikh: 'तारीख',
  free: 'फ्री|फ्रि', khali: 'खाली', phir: 'फिर', uske: 'उसके', iske: 'इसके', pehle: 'पहले', tak: 'तक', beech: 'बीच', hafta: 'हफ्ता', agle: 'अगले', pura: 'पूरा', poore: 'पूरे', apna: 'अपना', apne: 'अपने', apni: 'अपनी', dobara: 'दोबारा|दुबारा', baar: 'बार', aadha: 'आधा|आधे', pauna: 'पौना', week: 'वीक', weekend: 'वीकेंड|वीकएंड', day: 'डे', month: 'मंथ', hour: 'आवर|ऑवर', hours: 'आवर्स|ऑवर्स', minutes: 'मिनट्स', routine: 'रूटीन|रुटीन', timetable: 'टाइमटेबल|टाइम टेबल', organise: 'ऑर्गनाइज|ऑर्गेनाइज', slot: 'स्लॉट', urgent: 'अर्जेंट|अर्जेन्ट', zaroori: 'जरूरी', milega: 'मिलेगा', karwani: 'करवानी',
  // questions
  kya: 'क्या', kaun: 'कौन', kaunsa: 'कौनसा', kaunsi: 'कौनसी', kahan: 'कहां|कहाँ', kab: 'कब', kaise: 'कैसे', kaisa: 'कैसा', kaisi: 'कैसी', kitna: 'कितना', kitne: 'कितने', kitni: 'कितनी', kyu: 'क्यों', jab: 'जब',
  // fluff
  arre: 'अरे|अरी|ओ', suno: 'सुनो|सुन|सुनिए', xo: 'एक्सो|एक्स ओ|एक्सओ|एक्स-ओ|इक्सो', yaar: 'यार', bhai: 'भाई', zara: 'जरा', please: 'प्लीज|प्लीस|कृपया', jaldi: 'जल्दी', chahti: 'चाहती', chahta: 'चाहता', chahiye: 'चाहिए', sakte: 'सकते', sakti: 'सकती', kaam: 'काम',
  // verbs
  karo: 'करो|कीजिए|करिए|कीजिये', kar: 'कर', do: 'दो|दे|दीजिए|दीजिये|दीजिएगा', dena: 'देना', karna: 'करना', karni: 'करनी', karne: 'करने', karke: 'करके', kholo: 'खोलो|खोलिए', khol: 'खोल', kholna: 'खोलना', chalao: 'चलाओ|चलाइए', chala: 'चला', chalana: 'चलाना', bajao: 'बजाओ', baja: 'बजा', lagao: 'लगाओ|लगाइए', laga: 'लगा', lagana: 'लगाना', dikhao: 'दिखाओ|दिखाइए', dikha: 'दिखा', dekhna: 'देखना', dekhni: 'देखनी', dekho: 'देखो', batao: 'बताओ|बताइए|बतायें', bata: 'बता', batana: 'बताना', sunao: 'सुनाओ|सुनाइए', suna: 'सुना', sunna: 'सुनना', sunne: 'सुनने', bhejo: 'भेजो|भेजिए', bhej: 'भेज', bhejna: 'भेजना', bolo: 'बोलो|बोलिए', bol: 'बोल', bolna: 'बोलना', bolu: 'बोलूं|बोलूँ', kaho: 'कहो', keh: 'कह', kehna: 'कहना', pucho: 'पूछो|पूछिए', puch: 'पूछ', puchna: 'पूछना', likho: 'लिखो|लिखिए', likh: 'लिख', likhna: 'लिखना', likhe: 'लिखे', banao: 'बनाओ|बनाइए', bana: 'बना', banana: 'बनाना', banani: 'बनानी', daalo: 'डालो', daal: 'डाल', dalna: 'डालना', jodo: 'जोड़ो', jod: 'जोड़', hatao: 'हटाओ', hata: 'हटा', dhundo: 'ढूंढो|ढूँढो|खोजो|ढूंढ़ो', dhund: 'ढूंढ|खोज', yaad: 'याद', dila: 'दिला', dilana: 'दिलाना', dilao: 'दिलाओ', rakhna: 'रखना', rakho: 'रखो', hota: 'होता', hoti: 'होती', hote: 'होते', hoga: 'होगा', hogi: 'होगी', hua: 'हुआ', lana: 'लाना', lena: 'लेना', leni: 'लेनी', jana: 'जाना', jane: 'जाने', sakta: 'सकता', milao: 'मिलाओ', mila: 'मिला',
  // days
  monday: 'सोमवार|मंडे', tuesday: 'मंगलवार|ट्यूजडे', wednesday: 'बुधवार|वेडनेसडे|वेन्सडे', thursday: 'गुरुवार|बृहस्पतिवार|वीरवार|थर्सडे', friday: 'शुक्रवार|फ्राइडे', saturday: 'शनिवार|सैटरडे', sunday: 'रविवार|इतवार|संडे', tomorrow: 'टुमारो|टुमॉरो|टूमारो', today: 'टुडे', tonight: 'टुनाइट', morning: 'मॉर्निंग', evening: 'ईवनिंग', am: 'एएम|ए.एम.', pm: 'पीएम|पी.एम.', at: 'एट',
  // English commands in Hindi script
  open: 'ओपन', search: 'सर्च', play: 'प्ले', call: 'कॉल', phone: 'फोन|फ़ोन', message: 'मैसेज|मेसेज|संदेश', send: 'सेंड', add: 'ऐड|एड|एड्ड', show: 'शो', set: 'सेट', check: 'चेक', edit: 'एडिट', start: 'स्टार्ट', schedule: 'शेड्यूल|स्केड्यूल', plan: 'प्लान', post: 'पोस्ट', posts: 'पोस्ट्स', write: 'राइट', make: 'मेक', build: 'बिल्ड', remember: 'रिमेंबर', remind: 'रिमाइंड', reminder: 'रिमाइंडर|रिमाइन्डर', alarm: 'अलार्म', timer: 'टाइमर', what: 'व्हाट', for: 'फॉर', my: 'माय|माई', in: 'इन', on: 'ऑन', near: 'नियर', saying: 'सेइंग', translate: 'ट्रांसलेट', calculate: 'कैलकुलेट',
  torch: 'टॉर्च|टोर्च', jala: 'जला', jalao: 'जलाओ', bluetooth: 'ब्लूटूथ', volume: 'वॉल्यूम|वॉल्युम', battery: 'बैटरी', band: 'बंद', bas: 'बस', ruko: 'रुको', rehne: 'रहने', chhodo: 'छोड़ो|छोड़ो', netflix: 'नेटफ्लिक्स', hotstar: 'हॉटस्टार', matlab: 'मतलब', shayari: 'शायरी', bhag: 'भाग', iska: 'इसका', train: 'ट्रेन',
  naya: 'नया|नई', silent: 'साइलेंट', notes: 'नोट्स', utha: 'उठा', jaga: 'जगा', amazon: 'अमेजन|अमेज़न|एमेजॉन|अमेजॉन', andar: 'अंदर', camera: 'कैमरा', task: 'टास्क', tasks: 'टास्क्स', list: 'लिस्ट|सूची', calendar: 'कैलेंडर|कैलेन्डर', email: 'ईमेल|ई-मेल|इमेल', emails: 'ईमेल्स', mail: 'मेल', unread: 'अनरेड', settings: 'सेटिंग्स|सेटिंग', app: 'ऐप|एप|ऍप|एप्प', maps: 'मैप्स|मैप', website: 'वेबसाइट', video: 'वीडियो|विडियो', videos: 'वीडियोज', photo: 'फोटो|फ़ोटो|तस्वीर', photos: 'फोटोज', reel: 'रील', reels: 'रील्स', script: 'स्क्रिप्ट', caption: 'कैप्शन', hashtags: 'हैशटैग्स|हैशटैग|हैश टैग', hooks: 'हुक्स|हुक', ideas: 'आइडियाज|आइडिया|आईडिया|आईडियाज', bio: 'बायो', poster: 'पोस्टर', flyer: 'फ्लायर', banner: 'बैनर', invitation: 'इनविटेशन', logo: 'लोगो', quiz: 'क्विज', game: 'गेम', calculator: 'कैलकुलेटर',
  news: 'न्यूज|न्यूज़|खबर|खबरें|खबरे|समाचार', newspaper: 'न्यूजपेपर|न्यूज़पेपर|अखबार', taza: 'ताजा', cricket: 'क्रिकेट', weather: 'वेदर|मौसम', temperature: 'टेंपरेचर|टेम्परेचर|तापमान', baarish: 'बारिश', joke: 'जोक|चुटकुला', time: 'टाइम|समय', date: 'डेट', movie: 'मूवी|मूव्ही', movies: 'मूवीज', song: 'सॉन्ग', songs: 'सॉन्ग्स|गाने|गानें', gaana: 'गाना', music: 'म्यूजिक', recipe: 'रेसिपी', rasta: 'रास्ता', nazdeeki: 'नजदीकी', atm: 'एटीएम', percent: 'परसेंट|प्रतिशत|पर्सेंट', gst: 'जीएसटी', guna: 'गुना|इंटू', plus: 'प्लस', minus: 'माइनस', dollar: 'डॉलर|डॉलर्स', rupaye: 'रुपए|रुपये|रुपया|रूपये|रुपीज', feet: 'फीट|फुट', centimeter: 'सेंटीमीटर', meter: 'मीटर', kilometer: 'किलोमीटर', kilo: 'किलो', gram: 'ग्राम',
  // things people say in English
  meeting: 'मीटिंग', birthday: 'बर्थडे|जन्मदिन', happy: 'हैप्पी', anniversary: 'एनिवर्सरी', good: 'गुड', night: 'नाइट', rent: 'रेंट', pay: 'पेमेंट', late: 'लेट', gym: 'जिम', doctor: 'डॉक्टर', dentist: 'डेंटिस्ट', best: 'बेस्ट', cafe: 'कैफे', cafes: 'कैफेज', restaurant: 'रेस्टोरेंट', petrol: 'पेट्रोल', pump: 'पंप', hotel: 'होटल', flight: 'फ्लाइट', flights: 'फ्लाइट्स', ticket: 'टिकट', shoes: 'शूज', black: 'ब्लैक', white: 'व्हाइट', dress: 'ड्रेस', makeup: 'मेकअप', tutorial: 'ट्यूटोरियल', lofi: 'लोफी|लो-फाई|लोफाई', meditation: 'मेडिटेशन', workout: 'वर्कआउट', yoga: 'योगा', travel: 'ट्रैवल|ट्रेवल', coffee: 'कॉफी', pottery: 'पॉटरी', food: 'फूड', fashion: 'फैशन', skincare: 'स्किनकेयर', business: 'बिजनेस', instagram: 'इंस्टा', diet: 'डाइट', sale: 'सेल', short: 'शॉर्ट', long: 'लॉन्ग', video_call: 'वीडियो कॉल', diwali: 'दिवाली|दीवाली', holi: 'होली', eid: 'ईद', christmas: 'क्रिसमस', year: 'ईयर', new: 'न्यू',
  hello: 'हेलो|हैलो', hi: 'हाय', thank: 'थैंक', thanks: 'थैंक्स', you: 'यू', so: 'सो', much: 'मच', how: 'हाउ', are: 'आर',
  // people
  mummy: 'मम्मी|मम्मा', papa: 'पापा', maa: 'मां|माँ', didi: 'दीदी', bhaiya: 'भैया|भईया', behen: 'बहन|बहिन', dost: 'दोस्त', pati: 'पति', patni: 'पत्नी', nani: 'नानी', dadi: 'दादी',
  dhyan: 'ध्यान', bhav: 'भाव', daam: 'दाम', keemat: 'कीमत|क़ीमत', sir: 'सर', madam: 'मैडम|मैम',
  // feelings and small talk
  sadhe: 'साढ़े', sava: 'सवा', paune: 'पौने', dedh: 'डेढ़', dhai: 'ढाई', aas: 'आस', rahega: 'रहेगा|रहेगी', raha: 'रहा', rahi: 'रही', rahe: 'रहे', gaya: 'गया', gayi: 'गई|गयी', bahut: 'बहुत', thak: 'थक', neend: 'नींद', aa: 'आ', mood: 'मूड', kharab: 'खराब', udaas: 'उदास', bore: 'बोर', tumhe: 'तुम्हें|तुम्हे', kisne: 'किसने', banaya: 'बनाया', banwaya: 'बनवाया', likha: 'लिखा', likhi: 'लिखी', samajhte: 'समझते|समझती', hindi: 'हिंदी|हिन्दी', english: 'इंग्लिश|अंग्रेजी', baat: 'बात', tumhara: 'तुम्हारा', aapka: 'आपका', naam: 'नाम', motivational: 'मोटिवेशनल', quote: 'कोट', followers: 'फॉलोअर्स|फॉलोवर्स', views: 'व्यूज', likes: 'लाइक्स', badhaye: 'बढ़ाएं|बढ़ाये|बढ़ाऊं', rajdhani: 'राजधानी', india: 'भारत|इंडिया', kholkar: 'खोलकर|खोलके', link: 'लिंक', design: 'डिजाइन', 'to do': 'टू डू|टूडू|टू-डू', flipkart: 'फ्लिपकार्ट', amazon: 'अमेजन|एमेजॉन|अमेजॉन', gate: 'गेट', airport: 'एयरपोर्ट', station: 'स्टेशन', mall: 'मॉल', hospital: 'हॉस्पिटल', shopping: 'शॉपिंग', grocery: 'ग्रोसरी', client: 'क्लाइंट', brand: 'ब्रांड', red: 'रेड', blue: 'ब्लू', green: 'ग्रीन', cooking: 'कुकिंग', hair: 'हेयर', price: 'प्राइस', rate: 'रेट',
  // cities
  delhi: 'दिल्ली', mumbai: 'मुंबई|मुम्बई', jaipur: 'जयपुर', pune: 'पुणे', bangalore: 'बैंगलोर|बेंगलुरु|बेंगलोर', kolkata: 'कोलकाता', chennai: 'चेन्नई', hyderabad: 'हैदराबाद', ahmedabad: 'अहमदाबाद', lucknow: 'लखनऊ', kanpur: 'कानपुर', indore: 'इंदौर', bhopal: 'भोपाल', surat: 'सूरत', nagpur: 'नागपुर', noida: 'नोएडा', gurgaon: 'गुड़गांव|गुरुग्राम', chandigarh: 'चंडीगढ़', goa: 'गोवा', udaipur: 'उदयपुर', jodhpur: 'जोधपुर', kota: 'कोटा', ajmer: 'अजमेर', agra: 'आगरा', varanasi: 'वाराणसी|बनारस', patna: 'पटना', ranchi: 'रांची', shimla: 'शिमला', manali: 'मनाली', dehradun: 'देहरादून', amritsar: 'अमृतसर', dubai: 'दुबई', london: 'लंदन',
};
// From zero to ninety-nine.
const NUMBERS = 'शून्य|एक|दो|तीन|चार|पांच,पाँच|छह,छः,छे|सात|आठ|नौ|दस|ग्यारह|बारह|तेरह|चौदह|पंद्रह|सोलह|सत्रह|अठारह|उन्नीस|बीस|इक्कीस|बाईस|तेईस|चौबीस|पच्चीस,पचीस|छब्बीस|सत्ताईस|अट्ठाईस|उनतीस|तीस|इकतीस|बत्तीस|तैंतीस|चौंतीस|पैंतीस|छत्तीस|सैंतीस|अड़तीस|उनतालीस|चालीस|इकतालीस|बयालीस|तैंतालीस|चौवालीस|पैंतालीस|छियालीस|सैंतालीस|अड़तालीस|उनचास|पचास|इक्यावन|बावन|तिरपन|चौवन|पचपन|छप्पन|सत्तावन|अट्ठावन|उनसठ|साठ|इकसठ|बासठ|तिरसठ|चौंसठ|पैंसठ|छियासठ|सड़सठ|अड़सठ|उनहत्तर|सत्तर|इकहत्तर|बहत्तर|तिहत्तर|चौहत्तर|पचहत्तर|छिहत्तर|सतहत्तर|अठहत्तर|उनासी|अस्सी|इक्यासी|बयासी|तिरासी|चौरासी|पचासी|छियासी|सत्तासी|अट्ठासी|नवासी|नब्बे|इक्यानवे|बानवे|तिरानवे|चौरानवे|पचानवे|छियानवे|सत्तानवे|अट्ठानवे|निन्यानवे';
const SPELT = 'ek|do|teen|char|paanch|panch|chhe|chah|che|saat|aath|nau|das|dus|gyarah|barah|baarah';
const SPELT_AS = { ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, chhe: 6, chah: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10, dus: 10, gyarah: 11, barah: 12, baarah: 12 };

// One spelling for letters that can be written two ways: no dot below, one kind of nasal sign.
const plain = (w) => w.normalize('NFD').replace(/\u093c/g, '').normalize('NFC').replace(/ँ/g, 'ं');
const LATIN = new Map();
for (const [latin, list] of Object.entries(WORDS)) for (const w of list.split('|')) LATIN.set(plain(w), latin.replace('_', ' '));
for (const [id, app] of Object.entries(APPS)) for (const a of app.aliases ?? []) if (/[\u0900-\u097f]/.test(a) && !LATIN.has(plain(a))) LATIN.set(plain(a), id === 'maps' ? 'google maps' : app.name.toLowerCase());
export const FIGURES = new Map(NUMBERS.split('|').flatMap((list, n) => list.split(',').map((w) => [plain(w), n])));
const LONGEST = Math.max(...[...LATIN.keys()].map((w) => w.split(' ').length));
const HINDI = /[\u0900-\u097f]/;
const COUNTED = /^(?:बजे|आवर|ऑवर|आवर्स|मिनट्स|घंटों|बार|मिनट|मिनिट|घंटे|घंटा|दिन|परसेंट|प्रतिशत|गुना|प्लस|माइनस|डॉलर|रुपए|रुपये|फीट|फुट|किलो|मीटर|किलोमीटर|सेंटीमीटर|सौ|हजार|लाख|तारीख)$/;

// Hindi letters in English ones, for names no list can hold: नरेंद्र becomes narendra.
const LETTERS = { अ: 'a', आ: 'aa', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e', क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l' };
const SIGNS = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
export const spell = (text) => plain(text).replace(/[\u0900-\u097f]+/g, (w) => {
  const parts = []; // [consonant, vowel]; an unspoken "a" is '~' until the end
  for (const c of w) {
    const last = parts.at(-1);
    if (SIGNS[c] !== undefined) { if (last) last[1] = SIGNS[c]; }
    else if (c === '्') { if (last) last[1] = ''; }
    else if (c === 'ं') parts.push(['n', '']);
    else if (/[अ-औऑऍ]/.test(c)) parts.push(['', LETTERS[c]]);
    else if (LETTERS[c]) parts.push([LETTERS[c], '~']);
  }
  // The last short "a" is silent after one consonant, and so is one between two spoken vowels.
  if (parts.length > 1 && parts.at(-1)[1] === '~' && parts.at(-2)[1] !== '') parts.at(-1)[1] = '';
  for (let i = parts.length - 2; i > 0; i--) if (parts[i][1] === '~' && parts[i - 1][1] !== '' && parts[i + 1][1] !== '' && parts[i + 1][1] !== '~') parts[i][1] = '';
  return parts.map(([c, v]) => c + (v === '~' ? 'a' : v)).join('');
});

// Word by word. `words` keeps what each one was.
function read(text) {
  const words = text.normalize('NFC').replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d)).replace(/([।!?,.:;])(?=\s|$)/g, ' $1').split(/\s+/).filter(Boolean);
  const out = []; // [read as, was said]
  let known = 0;
  let hindi = 0;
  for (let i = 0; i < words.length; i++) {
    const w = plain(words[i]);
    if (!HINDI.test(w)) { out.push([words[i], words[i]]); continue; }
    hindi += 1;
    if (w === 'पे' && /^(?:टू|तो)$/.test(words[i - 1] ?? '') && /रिमाइंड|यू|टू/.test(text)) { out.push(['pay', words[i]]); known += 1; continue; } // "to pay"
    if (w === 'मी' && plain(words[i - 1] ?? '') === 'रिमाइंड') { out.push(['me', words[i]]); known += 1; continue; }
    const next = plain(words[i + 1] ?? '');
    if (FIGURES.has(w) && (COUNTED.test(next) || FIGURES.has(next) || (FIGURES.get(w) > 2 && !/^(?:एक|दो)$/.test(w)))) { const n = String(FIGURES.get(w)); out.push([n, words[i]]); known += 1; continue; }
    let size = Math.min(LONGEST, words.length - i);
    while (size && !LATIN.has(words.slice(i, i + size).map(plain).join(' '))) size -= 1;
    if (!size) { out.push([words[i], words[i]]); continue; }
    const latin = LATIN.get(words.slice(i, i + size).map(plain).join(' '));
    out.push([latin, words.slice(i, i + size).join(' ')]);
    hindi += size - 1;
    known += size;
    i += size - 1;
  }
  return { text: out.map(([w]) => w).join(' ').replace(/ ([।!?,.:;])/g, '$1'), words: out, known, hindi };
}

const TEN = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const amounts = (t) => t
  .replace(/\b((?:mon|tues|wednes|thurs|fri|satur|sun)day) ko\b/gi, '$1')
  .replace(new RegExp(`\\b(${Object.keys(TEN).join('|')}) (?=(?:a\\.?m|p\\.?m|o'?clock)\\b)`, 'gi'), (_, n) => `${TEN[n.toLowerCase()]} `)
  .replace(new RegExp(`\\b(${SPELT}) (?=(?:baje|minutes?|ghante|ghanta|hours?|percent|guna)\\b)`, 'gi'), (_, n) => `${SPELT_AS[n.toLowerCase()]} `)
  .replace(/\b(?:sadhe|saadhe|साढ़े|साढे) (\d{1,2}) baje/gi, '$1:30 baje').replace(/\b(?:dedh|डेढ़) baje/gi, '1:30 baje').replace(/\b(?:dhai|ढाई) baje/gi, '2:30 baje')
  .replace(/\b(?:sava|सवा) (\d{1,2}) baje/gi, '$1:15 baje').replace(/\b(?:paune|पौने) (\d{1,2}) baje/gi, (_, h) => `${(Number(h) + 11) % 12 || 12}:45 baje`)
  .replace(/(?:(\d+) )?(?:सौ|\bsau\b)(?: (\d{1,2})\b)?/g, (_, n, rest) => String((Number(n) || 1) * 100 + (Number(rest) || 0)))
  .replace(/(?:(\d+) )?(?:हजार|हज़ार|\b(?:hazaar|hazar|hajar)\b)(?: (\d{1,3})\b)?/g, (_, n, rest) => String((Number(n) || 1) * 1000 + (Number(rest) || 0)))
  .replace(/(?:(\d+) )?(?:लाख|\blakh\b)/g, (_, n) => String((Number(n) || 1) * 100000));

// ---------- the small words around a command ----------

const FRONT = new RegExp(`^(?:${[
  '(?:hey|arre|ok|okay|accha|acha|(?:bhai|dost)(?! (?:ko|se|ke|ka|ki)\\b)|yaar|yar|please|pls|plz|zara|jara|thoda|kripya|jaldi(?: se)?|abhi)', '(?:suno|sunna|sun)(?: (?:na|zara|yaar|xo))?', 'dekho', 'xo', 'na', '\\S+ si baat hai(?: ki)?', 'baat (?:yeh|ye) hai(?: ki)?', '(?:hello|hi|namaste) (?:xo|yaar|bhai)(?= \\S+ \\S+ \\S+)',
  '(?:mere liye )?ek (?:chhota sa |chota sa )?kaam (?:karo|kar do)(?: (?:mere liye|ki))?', 'main (?:yeh )?(?:chahti|chahta) (?:hu|hoon|hun|hai) ki(?: (?:tum|aap))?', 'mai (?:chahti|chahta) (?:hu|hoon|hun) ki(?: (?:tum|aap))?', 'mujhe (?:yeh )?chahiye ki(?: (?:tum|aap))?',
  'kya (?:tum|aap)(?= .*(?:sakte|sakti|doge|dogi|denge|do)\\b)', '(?:tum|aap)(?= .*(?:karo|do|batao|dikhao|kholo|chalao|sunao|likho|banao|dhundo|sakte ho|sakti ho)$)', 'mere liye', 'meri (?:help|madad) karo(?: aur)?',
  "i (?:want|need|would like) you to", "i(?:'d| would) like to(?= (?:open|search|play|call|send))", '(?:can|could|will|would) you(?: (?:please|just|quickly))*', 'just', 'quickly', 'go ahead and',
].join('|')})[\\s,]+`, 'i');
const BACK = new RegExp(`[\\s,]+(?:${['please|pls|plz|na|yaar|yar|bhai|xo|jaldi(?: se)?|abhi|abhi ke abhi|zara|mere liye|for me|right now|quickly|theek hai|ok|okay|thank you|thanks', "(?:and|aur) (?:don'?t|dont|do not) ask (?:me )?(?:anything|again|for permission)?", '(?:mujhse )?(?:mat|kuch mat) (?:pucho|puchna)', '(?:aur )?(?:mujhse )?(?:kuch|kuch bhi) mat (?:pucho|puchna)'].join('|')})[\\s.!?।]*$`, 'i');

// "khol sakte ho", "khol dijiye" and "khol do na" all mean "khol do".
const ASK = '(?:sakte ho|sakti ho|sakte hain?|sakte|sakti|doge|dogi|denge|dijiye|dijiyega|dijie|dena|de|do na|dona|do|dijiyo)';
const VERBS = [['khol', 'khol do'], ['chala', 'chala do'], ['baja', 'chala do'], ['dikha', 'dikhao'], ['bata', 'batao'], ['suna', 'sunao'], ['laga', 'laga do'], ['bhej', 'bhej do'], ['bana', 'bana do'], ['likh', 'likh do'], ['daal', 'daal do'], ['dal', 'daal do'], ['dila', 'dila dena'], ['dhund', 'dhundo'], ['dhoond', 'dhundo'], ['bol', 'bol do'], ['keh', 'bol do'], ['puch', 'pucho'], ['jod', 'jodo'], ['kar', 'kar do'], ['mila', 'laga do']];
const SAME = { kholiye: 'khol do', kholiyega: 'khol do', kholo: 'kholo', chalaiye: 'chala do', dikhaiye: 'dikhao', bataiye: 'batao', sunaiye: 'sunao', lagaiye: 'laga do', bhejiye: 'bhej do', banaiye: 'bana do', likhiye: 'likh do', kariye: 'kar do', kijiye: 'kar do', karwao: 'kar do', karwa: 'kar', dikhado: 'dikhao', batado: 'batao', kardo: 'kar do', chalado: 'chala do', lagado: 'laga do', bhejdo: 'bhej do', banado: 'bana do', likhdo: 'likh do', kholdo: 'khol do', mein: 'me', mai: 'main', par: 'pe', per: 'pe', hoon: 'hu', hun: 'hu', khabar: 'news', khabrein: 'news', khabre: 'news', samachar: 'news', akhbaar: 'newspaper', akhbar: 'newspaper', mausam: 'weather', gaane: 'songs', gane: 'songs', gaano: 'songs', tasveer: 'photo' };

// The part before "ki ..." is the command. What follows is somebody's own words, and stays untouched.
const SPLIT = /^(.*?\b(?:bolo|bol do|bolna|batao|bata do|bata dena|kaho|keh do|kehna|(?:message|msg|whatsapp)(?: (?:karo|kar do|kar dena|karna hai|bhejo|bhej do|bhej dena))?|pucho|puch lo|(?:yaad|remind) (?:dila\w*(?: (?:do|dena|dijiye))?|rakh\w*|karwa\w*)|reminder (?:laga do|lagao|set karo|set kar do))) (?:ki|ke|that) (.+)$/is;

function tidyCommand(input) {
  let t = input.trim();
  let was;
  do { was = t; t = t.replace(FRONT, ''); } while (t !== was && t);
  do { was = t; t = t.replace(BACK, ''); } while (t !== was && t);
  t = t.replace(/^mujhe na /i, 'mujhe ').split(' ').map((w) => SAME[w.toLowerCase()] ?? w).join(' ');
  t = t.replace(new RegExp(`\\b(${VERBS.map(([v]) => v).join('|')}) ${ASK}$`, 'i'), (_, v) => VERBS.find(([x]) => x === v.toLowerCase())[1]);
  return t.trim() || input.trim();
}

// ---------- whole sentences ----------

const SEEK = '(?:dekho|dekh ke batao|dekh kar batao|check karo|check karke batao|search (?:karo|kar do|karna hai|karke batao|karke dikhao|kar)|search|dhundo|dhund ke batao|dhund kar batao)';
const PLAYS = '(?:chalao|chala do|chala|laga do|lagao|play karo|play kar do|sunao|sunna hai|sun(?:na|ne|ni) hain? (?:chala do|chalao|laga do)|sunne hain?|dikhao|dekhna hai|dekhni hai)';
const SITE = '(?:google maps|google|youtube|spotify|amazon|flipkart)';
const SAY = '(?:bol do|bolo|batao|message (?:karo|kar do|bhejo|bhej do|karna hai|bhejna hai)|whatsapp (?:karo|kar do|bhejo|bhej do|karna hai)|bhejo|bhej do|message|likh do|likho)';
const MADE = '(?:design karo|design kar do|banana hai|banani hai|do|batao|chahiye|chahiye hai|likho|likh do|bana do|banao|sunao|dikhao|suggest karo)';
const strip = (s) => s.replace(/\s+/g, ' ').trim();
const site = (s) => s.toLowerCase().replace('google maps', 'maps');
// The words that say when, moved behind the rest.
const timed = (text, make) => {
  const { date, rest } = findWhen(text, new Date());
  if (!date) return make(strip(text), '');
  const left = rest.split(/\s+/).filter(Boolean);
  const when = text.split(/\s+/).filter((w) => { const i = left.indexOf(w); if (i < 0) return true; left.splice(i, 1); return false; }).join(' ');
  return make(strip(rest.replace(/^(?:ko|ki|ka|ke)\s+|\s+(?:ko|ki|ka|ke)$/g, '')), when.replace(/\bko\b/g, '').trim());
};
const KINDS = 'reel ideas|content ideas|video ideas|post ideas|ideas|hashtags|hooks|reel ki script|reel script|video script|script|caption|captions|bio|poster|flyer|banner|invitation';
const made = (kind, topic) => {
  const k = kind.toLowerCase().replace('reel ki script', 'reel script').replace(/^captions$/, 'caption').replace(/^ideas$/, 'reel ideas').replace(/^script$/, 'reel script');
  const about = strip(topic.replace(/^(?:mere|meri|mera|my)\s+(?:instagram\s+)?(?:post|reel)\s+ke liye(?=\s|$)/i, '').replace(/\b(?:ek|accha sa|acchi si|accha|acchi|chhota sa)\b/gi, ' ').replace(/\s+(?:ke baare me|ke upar|pe|ke liye|ka|ki|ke)$/i, '').replace(/^(?:ke liye|ke baare me|pe)\s+/i, '').replace(/\s+(?:wali|wala|ki|ka) (?:reel|post|video)$/i, ''));
  if (/poster|flyer|banner|invitation/.test(k)) return about ? `make a ${k} for ${about}` : `make a ${k}`;
  if (/ideas|hashtags|hooks/.test(k)) return `give me ${k}${about ? ` for ${about}` : ''}`;
  return `write a ${k}${about ? ` about ${about}` : ''}${/script|bio/.test(k) ? ' in hinglish' : ''}`;
};

const RULES = [
  [/^jab (?:bhi )?(?:main|me) (?:bolu|bolun|kahu|kahun) (.+?) (?:to|toh|tab) (.+)$/i, (m) => `when I say ${m[1]}, ${m[2]}`],
  [/^(?:mujhe )?(?:mere|meri|mera|apne) (?:pending |open |saare |sab |aaj ke )*(?:tasks?|list|to ?do)(?: list)? (?:dikhao|batao|sunao|kya hai|kya hain)$|^(?:saare |sab )tasks? (?:dikhao|batao)$/i, () => 'show my tasks'],
  [/^(?:mujhe )?(?:mere )?aaj (?:ke )?(?:saare |sab )?(?:tasks?|kaam) (?:dikhao|batao|sunao|kya hain|kya hai)(?: \S+ hain?)?$/i, () => 'show my tasks'],
  [/^(?:mujhe )?(?:mera |mere |ek |naya |new )*(?:task|kaam) (?:add|daal|likh|jod)(?: do| karo| kar do)? (?:ki )?(.+)$/i, (m) => `add task ${m[1]}`],
  [/^(?:mere |meri |ek )?(?:tasks?|list|to ?do)(?: list)? me (.+?)(?: ko)? (?:add|daal|likh|jodo?)(?: do| karo| kar do| kar)?$/i, (m) => `add task ${m[1]}`],
  [/^(?:mere |meri )?(?:tasks?|list)(?: list)? me (?:add|daal|likh|jodo?)(?: do| karo| kar do) (?:ki )?(.+)$/i, (m) => `add task ${m[1]}`],
  [/^(.+?)(?: ko)? (?:mere |meri )?(?:tasks?|list|to ?do)(?: list)? me (?:add|daal|likh|jodo?)(?: do| karo| kar do)?$/i, (m) => `add task ${m[1]}`],
  [/^(?:(?:aaj|mujhe) )*(?:kya kya|kya) (?:karna|kaam) hai$/i, () => 'what should i do today'],
  // WhatsApp
  [new RegExp(`^whatsapp (?:pe|me|se) (.+?) ko ${SAY}(?: ki)? (.+)$`, 'i'), (m) => `${m[1]} ko whatsapp karo ki ${m[2]}`],
  [new RegExp(`^(.+?) ko whatsapp (?:pe|me|se) ${SAY}(?: ki)? (.+)$`, 'i'), (m) => `${m[1]} ko whatsapp karo ki ${m[2]}`],
  [/^(.+?) ko (?:whatsapp|message|msg) (?:karna hai|bhejna hai|karna|bhejna) ki (.+)$/i, (m) => `${m[1]} ko whatsapp karo ki ${m[2]}`],
  [/^(.+?) ko ek message (?:karo|kar do|bhejo|bhej do) ki (.+)$/i, (m) => `${m[1]} ko whatsapp karo ki ${m[2]}`],
  [/^whatsapp (?:kholo|khol do|open karo|kholkar) (?:aur |and |phir )?(.+?) ko (?:message|whatsapp) (?:karo|kar do|bhejo|bhej do) (?:ki )?(.+)$/i, (m) => `${m[1]} ko whatsapp karo ki ${m[2]}`],
  [/^(\S+(?: \S+){0,2}?) ko (?:message|msg|whatsapp) (?:karo|kar do|bhejo|bhej do) (?!ki\b)(.+)$/i, (m) => `${m[1]} ko whatsapp karo ki ${m[2]}`],
  [/^(.+?) ko (?:message|msg|whatsapp) (?:karke|kar ke|pe) (?:bolo|bol do|batao|bata do|kaho|keh do|likho|likh do) (?:ki )?(.+)$/i, (m) => `${m[1]} ko whatsapp karo ki ${m[2]}`],
  [/^(?:is|iss|ye|yeh) link (?:ko )?(?:kholo|khol do|open karo) (\S+\.\S+)$/i, (m) => `open ${m[1]}`],
  // another language
  [/^(?:mujhe |isko |isse |ise )?(?:(english|hindi) me )?translate (?:karo|kar do|karke batao)[:,]? (.+)$/i, (m) => `search google for translate to ${(m[1] ?? 'english').toLowerCase()}: ${m[2]}`],
  [/^(.+?) (?:ko )?(english|hindi) me (?:translate (?:karo|kar do)|(?:kya )?(?:bolte|kehte) hain)$/i, (m) => `search google for translate to ${m[2].toLowerCase()}: ${m[1]}`],
  [/^(?:kya )?(?:tum |tumhe |aap |aapko )?hindi (?:samajhte|bolte|jaante|aati|samajh aati) (?:ho|hai|hain)$|^hindi me (?:baat|jawab) (?:karo|do)$/i, () => 'do you know hindi'],
  [/^(?:mujhe )?(?:ek |koi )*(?:accha sa )?(?:motivational )?quote (?:sunao|batao|do|bhejo)$/i, () => 'motivational quote'],
  [/^(.+?) ki rajdhani (?:kya hai|batao|kaunsi hai)$/i, (m) => `capital of ${m[1]}`],
  // calls
  [/^(?:mujhe )?(.+?) (?:ko|se) (?:call|phone|baat) (?:laga do|lagao|karo|kar do|karna hai|karni hai|karwa do|milao|kar)$/i, (m) => (/\d|\b(?:kal|aaj|parso|baje|subah|shaam|raat)\b/.test(m[1]) ? null : `${m[1]} ko call karo`)],
  // other AIs
  [/^(chat ?gpt|claude|gemini|meta ai) (?:se|ko) (?:pucho|puch lo|bolo|bol do|kaho|puchna hai) (?:ki )?(.+)$/i, (m) => `ask ${m[1]} to ${m[2]}`],
  // looking for something in one place
  [/^(?:mujhe )?(netflix|hotstar|prime video) (?:pe|me) .*(?:chalao|chala do|laga do|lagao|dikhao|dekhna hai|dekhni hai|dekhne hain?)$/i, (m) => `open ${m[1]}`],
  [/^(?:mujhe )?instagram (?:pe|me) (.+?) (?:dikhao|dhundo|search (?:karo|kar do)|dekhna hai|dekhni hai)$/i, (m) => (/\b(?:reels?|story|stories|post|posts)$/i.test(m[1]) ? null : `search google for ${m[1]} instagram`)],
  [/^(?:mujhe )?(.+? se .+? (?:ki|ka|ke liye) (?:train|trains|bus|flights?|ticket|tickets))(?: ka time)? (?:dekhna hai|dekhni hai|dekhne hain?|batao|dikhao|dhundo|chahiye|book karo|book kar do)$/i, (m) => `search google for ${m[1]}`],
  [/^(?:mujhe )?(.*?(?:diet plan|workout plan|recipe|exercise|gharelu nuskhe)) (?:chahiye|batao|bata do|do|de do|dikhao)$/i, (m) => `search google for ${m[1]}`],
  [/^(?:mujhe )?(?:iska|is shabd ka) matlab (?:batao|kya hai|kya hota hai) (.+)$|^(?:mujhe )?(.+?) ka matlab (?:batao|kya hai|kya hota hai)$/i, (m) => `search google for ${m[1] ?? m[2]} meaning`],
  [/^(?:mujhe )?(?:(?:ek|koi|accha|acchi|si|sa) )*(shayari|poem|kahani) (?:sunao|batao|suna do|likho)$/i, (m) => `search google for ${m[1]}`],
  [new RegExp(`^(?:mujhe )?(${SITE}) (?:pe|me|se) (.+?) (?:${SEEK}) (.+? (?:ke andar|ke niche|tak|wala|wali|wale))$`, 'i'), (m) => `search ${site(m[1])} for ${m[2]} ${m[3]}`],
  [/^(?:google )?maps? (?:pe|me) (?:mujhe )?(.+?) (?:ka|ki|tak ka|jane ka) rasta (?:batao|dikhao)$/i, (m) => `directions to ${m[1]}`],
  [/^(?:mujhe )?(.+?) (?:jaana|jana) hai (?:to )?(?:mujhe )?(?:ka )?rasta (?:batao|dikhao)$/i, (m) => `directions to ${m[1]}`],
  [new RegExp(`^(?:mujhe )?(${SITE}) (?:kholo|khol do|open karo|open kar do|kholkar|khol kar|khol ke) (?:(?:aur|or|and|phir) )?(?:(?:us|usme|isme|waha|wahan|us pe) )?(?:(?:pe|me) )?(.+?) (?:${SEEK}|${PLAYS})$`, 'i'), (m) => `search ${site(m[1])} for ${m[2]}`],
  [new RegExp(`^(?:mujhe )?(${SITE}) (?:pe|me|se) (?:${SEEK}) (?:ki )?(.+)$`, 'i'), (m) => `search ${site(m[1])} for ${m[2]}`],
  [new RegExp(`^(?:mujhe )?(${SITE}) (?:pe|me|se) (.+?) (?:${SEEK}|${PLAYS})$`, 'i'), (m) => `search ${site(m[1])} for ${m[2]}`],
  [new RegExp(`^(?:mujhe )?(.+?) (${SITE}) (?:pe|me) (?:${SEEK}|${PLAYS})$`, 'i'), (m) => `search ${site(m[2])} for ${m[1]}`],
  [/^search karo (.+)$/i, (m) => `search google for ${m[1]}`],
  [new RegExp(`^(?:mujhe )?(?:koi |kuch |ek )*(?:accha sa |acche )?(?:songs|gaana|music) ${PLAYS}$`, 'i'), () => 'search youtube for songs'],
  [new RegExp(`^(?:mujhe )?(.+? (?:songs|gaana|music|videos?|bhajan)) ${PLAYS}$`, 'i'), (m) => (/\b(?:edit|mera|meri|mere)\b/.test(m[1]) ? null : `search youtube for ${m[1]}`)],
  [/^(?:mere |mujhe )?(?:(?:aas ?)?paas|nazdeeki|najdiki|sabse paas) (?:ke |ka |ki |wala |wale |me )?(.+?) (?:dikhao|batao|dhundo|kahan hai|kahan hain|kaha hai)$/i, (m) => `search maps for ${m[1].replace(/^(?:(?:koi|ek|kuch) )+/i, '')} near me`],
  [/^(?:mujhe )?(.+?) (?:ka|ki|tak ka|jane ka) rasta (?:batao|dikhao)$/i, (m) => `directions to ${m[1]}`],
  // weather and news
  [/^(?:(?:mujhe|aaj|abhi|kal) )*(?:(.+?) (?:ka|me|ki) )?(?:(aaj|kal|abhi) )?(?:ka )?(?:weather|temperature|baarish)(?: (?:aaj|kal|abhi))?(?: (?:kaisa|kaisi|kitna|hogi|hoga|rahega|kya))*(?: (?:hai|hoga|hogi|rahega|kya|batao))*$/i, (m, all) => `weather${/\bkal\b/.test(all) ? ' tomorrow' : ''}${m[1] && !/^(?:aaj|kal|abhi|mujhe|yahan)$/.test(m[1]) ? ` in ${m[1].replace(/\b(?:aaj|kal|abhi|mujhe) /g, '')}` : ''}`],
  [/^(?:mujhe )?(?:aaj ki |aaj ka |abhi ki |taza |latest )*news (?:batao|sunao|dikhao|do|kya hai|chahiye|sunna hai)$/i, () => 'news'],
  [/^(?:mujhe )?(?:aaj ki )?(.+?) (?:ki|ke baare me|se judi) (?:taza |latest )?news (?:batao|sunao|dikhao|do|chahiye)$/i, (m) => `${m[1]} news`],
  [/^(?:aaj )?(?:mera )?(?:aaj ka )?din kaisa (?:rahega|hai|hoga)(?: batao)?$/i, () => 'my newspaper'],
  [/^(?:mera |aaj ka |mujhe )*newspaper (?:dikhao|kholo|khol do|sunao|do)$/i, () => 'my newspaper'],
  [/^(?:(?:koi|ek|accha sa|mast) )*joke (?:sunao|batao|bolo|do)$/i, () => 'tell me a joke'],
  [/^(?:abhi )?(?:time )?(?:kya|kitne|kitna) (?:time |baje )?(?:hua|hue|ho raha|baje|bje)(?: hai| hain| rahe hain)?$|^(?:abhi )?time (?:batao|kya hai)$/i, () => 'what time is it'],
  [/^aaj (?:kaun ?si|kaun ?sa|kya|kitni) (?:tarikh|date|din|day)(?: hai)?$|^aaj ki (?:date|tarikh) (?:batao|kya hai)$/i, () => 'what day is it'],
  [/^(?:tum |aap )?(?:kya kya|kya) (?:kar )?(?:sakte|sakti) (?:ho|hain?)$|^(?:tum |aap )?(?:kya kya) (?:kar do|karte ho)$/i, () => 'what can you do'],
  // sums and units
  [/^([\d,.]+) (?:ko|me) ([\d,.]+) (?:se )?(?:bhag|divide) (?:do|karo|kar do)$/i, (m) => `${m[1]} / ${m[2]}`],
  [/^([\d,.]+) (?:ka|me se|ke) ([\d.]+) ?(?:percent|%)(?: (?:kitna|kya|nikalo|batao))?(?: (?:hota hai|hoga|hua|hai))?$/i, (m) => `${m[2]}% of ${m[1]}`],
  [/^([\d,.]+) (?:rupaye?|rupees?|rs\.?) (?:ka|pe|me) ([\d.]+) ?(?:percent|%)(?: gst)?(?: (?:kitna|kya|batao))?(?: (?:hota hai|hoga|hua|hai))?$/i, (m) => `${m[2]}% of ${m[1]}`],
  [/^([\d,.]+) (?:me|pe) ([\d.]+) ?(?:percent|%)(?: gst)? (?:jodo|add karo|add kar do|laga do|lagao)$/i, (m) => `${m[1]} + ${m[2]}%`],
  [/^([\d,.]+) (guna|plus|minus) ([\d,.]+)(?: (?:kitna|kya))?(?: (?:hota hai|hoga|hua|hai|batao))?$/i, (m) => `${m[1]} ${{ guna: '*', plus: '+', minus: '-' }[m[2].toLowerCase()]} ${m[3]}`],
  [/^([\d,.]+) dollar (?:kitne|kitna|me kitne) rupaye?(?: (?:hote hain|hota hai|hai|hain|hue|ka hai))?$/i, (m) => `search google for ${m[1]} dollars in rupees`],
  [/^([\d,.]+) (feet|foot|inch|kilometer|meter|centimeter|kilo|gram|mile|miles) (?:me )?(?:kitne|kitna|matlab kitne) (feet|foot|inch|kilometer|meter|centimeter|kilo|gram|mile|miles|pound|pounds)(?: (?:hote hain|hota hai|hai|hain))?$/i, (m) => `${m[1]} ${m[2]} in ${m[3]}`],
  [/^(?:mujhe )?.+ (?:ka|ki|ke) (?:rate|bhav|price|daam|keemat)(?: (?:aaj|abhi))?(?: (?:kya|kitna|kitni|kitne))?(?: (?:hai|hain|batao|chal raha hai))*(?: (?:aaj|abhi))?$/i, (m) => `search google for ${m[0].replace(/^mujhe /i, '')}`],
  // who, what, where
  [/^(.+?) (?:kisne|kis ne) (?:banaya|banwaya|likha|likhi|khoja|gaya|jeeta|jita)(?: (?:tha|thi|hai))?$/i, (m) => (/\b(?:tum|tumhe|tumhen|aap|aapko|xo)\b/i.test(m[1]) ? null : `search google for ${m[0]}`)],
  [/^(.+?) (?:kaun|kon) (?:hai|hain|tha|the|thi)$/i, (m) => (/^(?:yeh|woh|tum|aap|main)$/.test(m[1]) ? null : `who is ${m[1]}`)],
  [/^(?:is saal )?(.+?) kab (?:hai|hoga|hogi|aayega|aayegi|padega)$/i, (m) => (/\b(?:mera|meri|mere)\b/.test(m[1]) ? null : `search google for ${m[1]} date this year`)],
  [/^(.+?) (?:kahan|kaha) (?:hai|hain|pe hai)$/i, (m) => (/\b(?:mera|meri|mere|tum|aap)\b/.test(m[1]) ? null : `search maps for ${m[1]}`)],
  [/^(?:mujhe )?(?:meri |mere )?(?:reels?|video|post|instagram) ke liye (?:\S+ )??(ideas|hooks|hashtags|caption|script) (?:do|batao|chahiye|likho|likh do) (.+?)(?: (?:pe|ke liye|ke baare me|ke upar|ka|ki))?$/i, (m) => made(m[1], m[2])],
  // photos, videos, pages and websites
  [/^(?:mujhe |apni |apna |meri |mera |mere |ek |yeh |is )*(photo|video|reel) (?:ko )?edit(?: (?:karo|kar do|karna hai|karni hai|karna|karwani hai))?$/i, (m) => `edit my ${m[1]}`],
  [/^(?:mujhe )?(?:meri |mera |apni |yeh |is )*website (?:check|test) (?:karo|kar do|karni hai)(?: (.+))?$/i, (m) => `check my website${m[1] ? ` ${m[1]}` : ''}`],
  [/^(?:mujhe )?(?:meri |mera |apni )*website (\S+\.\S+)(?: ko)? check (?:karo|kar do|karni hai)$|^(\S+\.[a-z]{2,}) (?:ko )?check (?:karo|kar do)$/i, (m) => `check my website ${m[1] ?? m[2]}`],
  // posts and writing
  [/^(?:mere |meri |apne )+(?:planned |saare )?(?:posts?|reels?) (?:dikhao|batao)$/i, () => 'show my posts'],
  [/^(.+?) (?:ke baare me|ke upar|pe|ki|ka)? ?(?:ek )?(?:post|reel) (?:schedule|plan) (?:karo|kar do|karna hai|karni hai)$/i, (m) => timed(m[1], (topic, when) => `plan a post about ${topic.replace(/\s+(?:ke baare me|ke upar|pe|ki|ka)$/, '')}${when ? ` ${when}` : ''}`)],
  [new RegExp(`^(?:mujhe )?(.*?) ?(?:ke liye |pe |ke baare me |ke upar |ka |ki )?(?:ek )?(?:accha sa |acchi si |kuch |koi )?(${KINDS}) ${MADE}$`, 'i'), (m) => made(m[2], m[1])],
  [new RegExp(`^(?:mujhe )?(?:.*?ke liye )?(?:ek )?(?:accha sa |acchi si |kuch )?(${KINDS}) ${MADE} (?!ki\\b)(.+?)(?: (?:ke liye|ke baare me|pe|ke upar))$`, 'i'), (m) => made(m[1], m[2])],
  [/^(?:mujhe )?(?:ek )?(happy birthday|birthday|anniversary|good morning|diwali|holi|eid|new year|christmas)(?: ka| ki| wala)? (?:message|wish|msg) (?:likho|likh do|bana do|do|chahiye)(?: (?:meri |mere |apni |apne )?(.+?) ke liye)?$/i, (m) => `write a ${m[1].replace('happy ', '')} message${m[2] ? ` for my ${{ behen: 'sister', bhai: 'brother', bhaiya: 'brother', dost: 'friend', pati: 'husband', patni: 'wife' }[m[2].toLowerCase()] ?? m[2]}` : ''} in hinglish`],
  // reminders, alarms and the calendar
  [/^(.+? )reminder (?:lagao|laga do|set karo|set kar do) (.+?)(?: (?:ka|ke|ki|ke liye))?$/i, (m) => (findWhen(m[1], new Date()).date ? `yaad dilana ki ${m[2]} ${strip(m[1])}` : null)],
  [/^(?:mujhe )?((?:kal |parso )?(?:subah )?)(\d{1,2}(?::\d\d)?) baje (?:utha|jaga)(?:na| dena| do| dijiye)?$/i, (m) => `wake me up at ${m[2]} am${/kal/i.test(m[1]) ? ' tomorrow' : ''}`],
  [/^(.+?) (?:yaad|dhyan) (?:rakhna|rakho|rakh lo)$/i, (m) => (/^(?:mujhe|yeh|ye|is baat ka|baat)$/i.test(m[1]) || findWhen(m[1], new Date()).date && !/\b(?:birthday|anniversary)\b/i.test(m[1]) ? null : `remember that ${m[1]}`)],
  [/^(?:mujhe )?(?:mere |apne )?notes? me (?:likhna hai|likho|likh do|likh lo|daal do|add karo|add kar do) (?:ki )?(.+)$/i, (m) => `remember that ${m[1]}`],
  [/^(.*?) ?(?:mujhe )?(?:yaad (?:dila\w*|karwa\w*)|remind (?:kar\w*|karwa\w*))(?: (?:do|dena|dijiye))? (?:ki|ke) (.+)$/i, (m) => { const when = strip(m[1].replace(/\bmujhe\b/gi, ' ')); return when && findWhen(when, new Date()).date ? `yaad dilana ki ${m[2]} ${when}` : null; }],
  [/^(?:mujhe )?(.+?) (?:yaad dila\w*|remind kar\w*)(?: (?:do|dena|dijiye))? (?!ki\b|ke\b)(.+)$/i, (m) => (!strip(findWhen(m[2], new Date()).rest ?? m[2]) ? `yaad dilana ki ${m[1]} ${m[2]}` : null)],
  [/^(?:(?:is baat ka|yeh|ye|mera|iska) )*(?:dhyan|yaad) (?:rakhna|rakho|rakh lo) (?:ki )?(.+)$/i, (m) => `remember that ${m[1]}`],
  [/^(?:mujhe )?(.*?)(\d{1,2}(?::\d\d)?) baje ka alarm (?:laga do|lagao|set karo|set kar do|laga)$/i, (m) => `set an alarm for ${/\bkal\b/.test(m[1]) ? 'kal ' : ''}${m[1].match(/\b(?:subah|shaam|raat|dopahar)\b/)?.[0] ?? (Number.parseInt(m[2], 10) >= 4 && Number.parseInt(m[2], 10) <= 11 ? 'subah' : '')} ${m[2]} baje`],
  [/^(?:mujhe )?(\d{1,3}) (minute|ghante|ghanta) ka (?:timer|alarm) (?:laga do|lagao|set karo|set kar do|start karo)$/i, (m) => `set a timer in ${m[1]} ${/^m/i.test(m[2]) ? 'minutes' : 'hours'}`],
  [/^reminder (?:set karo|set kar do|laga do|lagao|set|add karo) (.+?)(?: (?:ka|ke liye|ki))?$/i, (m) => timed(m[1], (what, when) => (what && when ? `remind me to ${what} ${when}` : null))],
  [/^(.+?) (?:ko )?(?:mere |apne |mera )?calendar me (?:add|daal|likh|save)(?: karo| kar do| do)?$/i, (m) => timed(m[1], (what, when) => (what && when ? `add ${what} to my calendar ${when}` : null))],
  [/^(?:(aaj|kal) )?(?:mere |mera )?calendar (?:me|pe) (?:(aaj|kal) )?(?:kya(?: kya)?|kuch) (?:hai|hain)$/i, (m) => `what is on my calendar ${(m[1] ?? m[2] ?? 'aaj').toLowerCase() === 'kal' ? 'tomorrow' : 'today'}`],
  [/^(?:mere |meri )?(?:unread|naye|new) (?:emails?|mails?) (?:dikhao|batao|check karo|padho)$/i, () => 'show my unread emails'],
  [/^(?:mere |meri |mera )?(?:emails?|mails?) (?:dikhao|check karo|check kar do)$/i, () => 'show my emails'],
  [/^(?:mujhe )?settings (?:kholo|khol do|dikhao|open karo)$/i, () => 'open settings'],
];

// "Open Netflix, I want to watch a movie": the reason around the command does not matter.
const OPENS = [/^(?:mujhe )?(\S+(?: \S+)?) pe (?:ek |kuch |apna |apni )*\S+(?: \S+)? (?:banana hai|banani hai|edit karna hai|karna hai)$/i, /^(?:mujhe |mera |meri |mere |apna )*(.+?)(?: app)? (?:kholo|khol do|kholna hai|open karo|open kar do|chala do|chalao|start karo)(?:[\s,]+(?!aur\b|or\b|and\b)(?:mujhe|kyunki|taaki|main)\b.*)?$/i, /^(?:i (?:want|need|have) to [^,]{1,60}[, ]+(?:so |just |please )*)?(?:open|launch)\s+(?:my |the )?(\S+(?: \S+)?)(?: app)?$/i];

function understand(text) {
  const m = text.match(SPLIT);
  const head = tidyCommand(amounts(m ? m[1] : text));
  const whole = m ? `${head} ki ${m[2]}` : head;
  for (const [re, make] of RULES) {
    const hit = whole.match(re);
    const now = hit && make(hit, whole.toLowerCase());
    if (now) return strip(now);
  }
  if (!m) for (const re of OPENS) {
    const app = whole.match(re)?.[1]?.replace(/^(?:mera|meri|mere|mujhe|my)\s+/i, '');
    if (app && findApp(app)) return `open ${app}`;
  }
  return whole;
}

const ownWords = (words) => {
  // The same run of words as it was said. Words that were moved are looked up one by one.
  return (t) => {
    const given = t.replace(/([।!?,.:;])(?=\s|$)/g, ' $1').split(/\s+/).filter(Boolean);
    const want = given.map((w) => w.toLowerCase());
    const flat = words.flatMap(([w, was]) => w.toLowerCase().split(' ').map((x, i) => [x, i ? '' : was]));
    const join = (list) => list.filter(Boolean).join(' ').replace(/ ([।!?,.:;])/g, '$1');
    for (let at = flat.length - want.length; at >= 0; at--) if (want.every((w, i) => flat[at + i][0] === w)) return join(flat.slice(at, at + want.length).map(([, was]) => was));
    return join(want.map((w, i) => flat.find(([x]) => x === w)?.[1] ?? given[i]));
  };
};

// Only the spelling changes here: no small words are dropped, and any length is fine. For lists of things to do.
export function spoken(said) {
  if (!HINDI.test(said)) return { text: said, own: (t) => t };
  const lines = said.split('\n').map(read);
  return { text: lines.map((l) => l.text).join('\n'), own: ownWords(lines.flatMap((l) => l.words)) };
}

// Gives the sentence in words XO knows, and `own`, which turns those words back into what was said.
export function hear(input) {
  const said = String(input).trim();
  const same = { text: said, own: (t) => t, spelt: (t) => t };
  if (!said || said.length > 400 || said.includes('\n')) return same;
  const hindi = HINDI.test(said);
  const heard = hindi ? read(said) : { text: said };
  // Marathi and Nepali use these letters too. XO's own small brain knows those better.
  if (hindi && heard.known * 2 < heard.hindi) return same;
  if (!hindi) return { ...same, text: understand(heard.text) };
  const own = ownWords(heard.words);
  // A name for a lookup or a contact, in English letters: रिया becomes Riya.
  const spelt = (t) => spell(t).replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  return { text: understand(heard.text), own, spelt };
}
