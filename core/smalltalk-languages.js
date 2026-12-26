// Greetings and simple conversation in the other languages XO understands, answered in
// the same language. The whole message must be made of phrases from one list, so
// "Hallo, wie geht's?" is small talk and "Hallo, öffne YouTube" is still a command.
// Hindi is answered in English, like the rest of XO's Hindi and Hinglish.

const TALK = {
  de: {
    hello: 'hallo|hallöchen|hi|hey|servus|moin|moin moin|grüß gott|grüß dich|grüezi|guten morgen|morgen|guten tag|guten abend|na|tach',
    how: 'wie gehts|wie geht es|wie geht es dir|wie geht es ihnen|wie gehts dir|wie gehts ihnen|wie gehts dir heute|wie geht es dir heute|alles klar|alles gut|alles okay|was geht|was geht ab|wie läufts|wie läuft es|was machst du|was machst du gerade|und dir|und selbst',
    thanks: 'danke|danke schön|dankeschön|danke dir|danke sehr|vielen dank|vielen lieben dank|besten dank|tausend dank|herzlichen dank',
    bye: 'tschüss|tschüs|tschau|auf wiedersehen|bis bald|bis später|bis dann|bis morgen|bis gleich|gute nacht|schönen tag noch|schönen abend noch|machs gut|schlaf gut',
    who: 'wer bist du|was bist du|wie heißt du|wie ist dein name|stell dich vor',
    help: 'hilfe|hilf mir|was kannst du|was kannst du alles|was kannst du für mich tun|was kannst du machen',
    speak: 'sprichst du deutsch|kannst du deutsch|verstehst du deutsch|kannst du deutsch sprechen',
    say: ['Hallo! Was kann ich für dich tun?', 'Mir geht es gut, danke! Was kann ich für dich tun?', 'Gern geschehen!', 'Tschüss! Deine Aufgaben und Erinnerungen sind gespeichert.', 'Ich bin XO, dein persönlicher Assistent. Ich laufe auf deinem eigenen Gerät und frage, bevor ich etwas tue.', 'Du kannst zum Beispiel sagen: „Öffne YouTube“, „Erinnere mich morgen um 9 Uhr an den Zahnarzt“ oder „Schreib Anna: Ich komme später“. Ich frage immer zuerst.', 'Ja, einfache Sätze und Aufgaben verstehe ich auf Deutsch. Die Karten sind noch auf Englisch.'],
  },
  fr: {
    hello: 'bonjour|bonsoir|salut|coucou|allo|bonjour à toi|rebonjour|hello',
    how: 'ça va|ça va bien|comment ça va|comment vas tu|comment tu vas|comment allez vous|tu vas bien|vous allez bien|quoi de neuf|ça roule|et toi|et vous|comment va|tu fais quoi',
    thanks: 'merci|merci beaucoup|merci bien|un grand merci|mille mercis|merci à toi|merci à vous|je te remercie|je vous remercie',
    bye: 'au revoir|à bientôt|à demain|à plus|à plus tard|à tout à lheure|bonne nuit|bonne journée|bonne soirée|adieu|à la prochaine',
    who: 'qui es tu|tu es qui|tes qui|qui êtes vous|cest quoi ton nom|comment tu tappelles|comment tappelles tu|quel est ton nom|présente toi',
    help: 'aide|aide moi|à laide|que peux tu faire|quest ce que tu peux faire|tu peux faire quoi|que sais tu faire|tu sais faire quoi',
    speak: 'tu parles français|parles tu français|parlez vous français|tu comprends le français|est ce que tu parles français',
    say: ['Bonjour ! Que puis-je faire pour toi ?', 'Ça va bien, merci ! Que puis-je faire pour toi ?', 'Avec plaisir !', 'Au revoir ! Tes tâches et tes rappels sont enregistrés.', 'Je suis XO, ton assistant personnel. Je fonctionne sur ton propre appareil et je demande avant d’agir.', 'Tu peux dire par exemple : « Ouvre YouTube », « Rappelle-moi demain à 9h d’appeler le dentiste » ou « Dis à Anna que je suis en retard ». Je demande toujours avant.', 'Oui, je comprends les phrases et les demandes simples en français. Les cartes sont encore en anglais.'],
  },
  es: {
    hello: 'hola|holi|hola hola|buenas|buenos días|buen día|buenas tardes|buenas noches|muy buenas|qué hubo',
    how: 'cómo estás|cómo está|cómo están|cómo está usted|cómo estás hoy|qué tal|qué tal estás|cómo te va|cómo va|cómo va todo|cómo andas|qué pasa|qué haces|y tú|todo bien|qué onda',
    thanks: 'gracias|muchas gracias|mil gracias|muchísimas gracias|gracias a ti|te lo agradezco|muy amable',
    bye: 'adiós|chao|chau|hasta luego|hasta mañana|hasta pronto|hasta la vista|nos vemos|que descanses|que tengas un buen día',
    who: 'quién eres|quién eres tú|qué eres|cómo te llamas|cuál es tu nombre|preséntate',
    help: 'ayuda|ayúdame|qué puedes hacer|qué sabes hacer|qué puedes hacer por mí|en qué me puedes ayudar',
    speak: 'hablas español|habla español|entiendes español|sabes español|puedes hablar español',
    say: ['¡Hola! ¿Qué puedo hacer por ti?', '¡Muy bien, gracias! ¿Qué puedo hacer por ti?', '¡De nada!', '¡Adiós! Tus tareas y recordatorios están guardados.', 'Soy XO, tu asistente personal. Funciono en tu propio dispositivo y pregunto antes de hacer algo.', 'Puedes decir, por ejemplo: «Abre YouTube», «Recuérdame mañana a las 9 llamar al dentista» o «Dile a Ana que llego tarde». Siempre pregunto antes.', 'Sí, entiendo frases y encargos sencillos en español. Las tarjetas todavía están en inglés.'],
  },
  it: {
    hello: 'ciao|salve|buongiorno|buon giorno|buonasera|buona sera|buon pomeriggio|ehi|ciao ciao',
    how: 'come stai|come sta|come state|come va|come ti va|tutto bene|tutto ok|come stai oggi|che fai|cosa fai|e tu|che si dice',
    thanks: 'grazie|grazie mille|molte grazie|tante grazie|ti ringrazio|grazie tante|grazie infinite',
    bye: 'arrivederci|a dopo|a domani|a presto|ci vediamo|buonanotte|buona notte|buona giornata|buona serata|addio|alla prossima',
    who: 'chi sei|cosa sei|come ti chiami|qual è il tuo nome|presentati|tu chi sei',
    help: 'aiuto|aiutami|cosa puoi fare|cosa sai fare|che cosa puoi fare|che sai fare|cosa puoi fare per me',
    speak: 'parli italiano|capisci litaliano|sai litaliano|parla italiano',
    say: ['Ciao! Cosa posso fare per te?', 'Sto bene, grazie! Cosa posso fare per te?', 'Prego!', 'A presto! Le tue attività e i tuoi promemoria sono salvati.', 'Sono XO, il tuo assistente personale. Funziono sul tuo dispositivo e chiedo prima di fare qualcosa.', 'Puoi dire, per esempio: «Apri YouTube», «Ricordami domani alle 9 di chiamare il dentista» o «Scrivi ad Anna che faccio tardi». Chiedo sempre prima.', 'Sì, capisco frasi e richieste semplici in italiano. Le schede sono ancora in inglese.'],
  },
  pt: {
    hello: 'olá|oi|oie|bom dia|boa tarde|boa noite|e aí|alô|oi oi',
    how: 'tudo bem|tudo bom|como vai|como está|como você está|como estás|como vai você|tudo certo|beleza|como tem passado|e você|e tu|o que você está fazendo|tudo bem com você|tudo bem contigo',
    thanks: 'obrigado|obrigada|muito obrigado|muito obrigada|valeu|brigado|brigada|obrigadão|agradeço|obrigado a você|obrigada a você',
    bye: 'tchau|até logo|até amanhã|até mais|até breve|adeus|até já|durma bem|tenha um bom dia|a gente se vê|falou',
    who: 'quem é você|quem és tu|quem és|o que é você|qual é o seu nome|qual é o teu nome|como você se chama|como te chamas|qual seu nome',
    help: 'ajuda|me ajuda|me ajude|ajuda me|o que você pode fazer|o que você sabe fazer|o que podes fazer|o que sabes fazer',
    speak: 'você fala português|fala português|falas português|entende português|você entende português',
    say: ['Olá! O que posso fazer por você?', 'Tudo bem, obrigado! O que posso fazer por você?', 'De nada!', 'Tchau! Suas tarefas e seus lembretes estão salvos.', 'Eu sou o XO, seu assistente pessoal. Funciono no seu próprio aparelho e pergunto antes de fazer algo.', 'Você pode dizer, por exemplo: “Abra o YouTube”, “Me lembre amanhã às 9 de ligar para o dentista” ou “Avisa a Ana que vou me atrasar”. Eu sempre pergunto antes.', 'Sim, entendo frases e pedidos simples em português. Os cartões ainda estão em inglês.'],
  },
  ru: {
    hello: 'привет|приветик|привет привет|здравствуй|здравствуйте|доброе утро|добрый день|добрый вечер|хай|салют|здорово|privet',
    how: 'как дела|как ты|как вы|как поживаешь|как поживаете|как жизнь|как твои дела|как ваши дела|что делаешь|как настроение|а ты|а у тебя|как сам|kak dela',
    thanks: 'спасибо|большое спасибо|спасибо большое|спасибо тебе|благодарю|спасибки|огромное спасибо|спасибо огромное|spasibo',
    bye: 'пока|пока пока|до свидания|до встречи|до завтра|увидимся|спокойной ночи|доброй ночи|хорошего дня|всего доброго|прощай',
    who: 'кто ты|ты кто|кто вы|как тебя зовут|как вас зовут|представься',
    help: 'помощь|помоги|помоги мне|что ты умеешь|что ты можешь|что умеешь|что ты умеешь делать',
    speak: 'ты говоришь по русски|говоришь по русски|ты понимаешь по русски|вы говорите по русски|ты понимаешь русский',
    say: ['Привет! Чем могу помочь?', 'Всё хорошо, спасибо! Чем могу помочь?', 'Пожалуйста!', 'Пока! Твои задачи и напоминания сохранены.', 'Я XO, твой личный помощник. Я работаю на твоём устройстве и спрашиваю, прежде чем что-то сделать.', 'Можно сказать, например: «Открой YouTube», «Напомни завтра в 9 утра позвонить врачу» или «Напиши Ане, что я опоздаю». Я всегда сначала спрашиваю.', 'Да, я понимаю простые фразы и просьбы по-русски. Карточки пока на английском.'],
  },
  id: {
    hello: 'halo|hai|hei|selamat pagi|selamat siang|selamat sore|selamat malam|pagi|siang|malam|halo halo|assalamualaikum',
    how: 'apa kabar|gimana kabarmu|gimana kabarnya|bagaimana kabarmu|bagaimana kabarnya|bagaimana kabar anda|kamu apa kabar|apa kabarmu|baik baik saja|lagi apa|sedang apa|kamu lagi apa|gimana kabar|kabar baik',
    thanks: 'terima kasih|makasih|terima kasih banyak|makasih banyak|makasih ya|terimakasih|trims|thanks ya',
    bye: 'sampai jumpa|sampai nanti|sampai besok|dadah|dah|selamat tinggal|selamat tidur|selamat jalan|sampai jumpa lagi',
    who: 'kamu siapa|siapa kamu|siapa namamu|nama kamu siapa|anda siapa|siapa anda|kamu itu siapa',
    help: 'bantuan|bantu aku|tolong bantu|kamu bisa apa|bisa apa saja|apa yang bisa kamu lakukan|kamu bisa apa saja',
    speak: 'kamu bisa bahasa indonesia|bisa bahasa indonesia|kamu mengerti bahasa indonesia',
    say: ['Halo! Ada yang bisa aku bantu?', 'Baik, terima kasih! Ada yang bisa aku bantu?', 'Sama-sama!', 'Sampai jumpa! Tugas dan pengingatmu sudah tersimpan.', 'Aku XO, asisten pribadimu. Aku berjalan di perangkatmu sendiri dan bertanya dulu sebelum melakukan sesuatu.', 'Kamu bisa bilang, misalnya: "Buka YouTube", "Ingatkan aku besok jam 9 pagi untuk telepon dokter" atau "Bilang ke Ana aku terlambat". Aku selalu bertanya dulu.', 'Ya, aku mengerti kalimat dan permintaan sederhana dalam bahasa Indonesia. Kartunya masih dalam bahasa Inggris.'],
  },
  ar: {
    hello: 'مرحبا|مرحبًا|أهلا|اهلا|أهلا وسهلا|اهلا وسهلا|السلام عليكم|سلام|سلام عليكم|صباح الخير|مساء الخير|هاي|هلا|هلو|marhaba|salam|ahlan',
    how: 'كيف حالك|كيف الحال|كيفك|كيف حالك اليوم|شلونك|ازيك|إزيك|عامل ايه|عاملة ايه|ما أخبارك|ما اخبارك|اخبارك|كيف أنت|وأنت|ماذا تفعل|كيف حالكم',
    thanks: 'شكرا|شكرًا|شكرا جزيلا|شكرا لك|شكرا كثيرا|ألف شكر|الف شكر|مشكور|تسلم|يعطيك العافية|shukran',
    bye: 'مع السلامة|وداعا|إلى اللقاء|الى اللقاء|باي|تصبح على خير|تصبحين على خير|أراك لاحقا|اراك لاحقا|أراك غدا|ليلة سعيدة|في أمان الله',
    who: 'من أنت|من انت|مين انت|مين أنت|ما اسمك|شو اسمك|عرفني بنفسك|من تكون',
    help: 'مساعدة|ساعدني|ماذا يمكنك أن تفعل|ماذا تستطيع أن تفعل|ماذا يمكنك ان تفعل|شو بتقدر تعمل|ماذا تفعل لي',
    speak: 'هل تتحدث العربية|هل تتكلم العربية|تتكلم عربي|بتحكي عربي|هل تفهم العربية',
    say: ['مرحبا! ماذا أفعل لك؟', 'أنا بخير، شكرا! ماذا أفعل لك؟', 'على الرحب والسعة!', 'مع السلامة! مهامك وتذكيراتك محفوظة.', 'أنا XO، مساعدك الشخصي. أعمل على جهازك وأسأل قبل أن أفعل أي شيء.', 'يمكنك أن تقول مثلا: «افتح يوتيوب» أو «ذكرني غدا الساعة 9 صباحا بموعد الطبيب» أو «أخبر سارة أنني سأتأخر». أسأل دائما أولا.', 'نعم، أفهم الجمل والطلبات البسيطة بالعربية. البطاقات ما زالت بالإنجليزية.'],
  },
  mr: {
    hello: 'नमस्कार मंडळी|शुभ प्रभात|शुभ सकाळ|शुभ संध्याकाळ|राम राम|namaskar mandali',
    how: 'कसा आहेस|कशी आहेस|कसे आहात|कसं काय|काय चाललंय|काय चाललं आहे|तू कसा आहेस|तू कशी आहेस|तुम्ही कसे आहात|काय म्हणतोस|काय म्हणतेस|कसं चाललंय|kasa ahes|kashi ahes|kase ahat|kasa aahes|kashi aahes|kasa kay|kay challay',
    thanks: 'खूप धन्यवाद|खूप आभार|आभार|आभारी आहे|मनापासून धन्यवाद|khup dhanyavad',
    bye: 'शुभ रात्री|पुन्हा भेटू|भेटूया|उद्या भेटू|येतो|येते|निरोप घेतो|काळजी घे|shubh ratri mitra',
    who: 'तू कोण आहेस|तुम्ही कोण आहात|तुझं नाव काय|तुझे नाव काय|तुझं नाव काय आहे|tu kon ahes|tuza nav kay',
    help: 'मदत|मदत कर|मला मदत कर|तू काय करू शकतोस|तू काय करू शकतेस|तुम्ही काय करू शकता|tu kay karu shaktos',
    speak: 'तुला मराठी येते का|तुला मराठी कळते का|मराठी येते का|marathi yete ka',
    say: ['नमस्कार! मी तुमच्यासाठी काय करू?', 'मी मस्त आहे, धन्यवाद! मी तुमच्यासाठी काय करू?', 'तुमचं स्वागत आहे!', 'पुन्हा भेटू! तुमची कामं आणि आठवणी सेव्ह आहेत.', 'मी XO, तुमचा वैयक्तिक सहाय्यक. मी तुमच्याच डिव्हाइसवर चालतो आणि काहीही करण्याआधी विचारतो.', 'तुम्ही असं म्हणू शकता: "यूट्यूब उघड", "उद्या सकाळी 9 वाजता डॉक्टरकडे जायची आठवण कर" किंवा "प्रियाला सांग मला उशीर होईल". मी आधी नेहमी विचारतो.', 'हो, मला साधी मराठी वाक्यं आणि कामं समजतात. कार्ड अजून इंग्रजीत आहेत.'],
  },
  gu: {
    hello: 'નમસ્તે|નમસ્કાર|જય શ્રી કૃષ્ણ|જય જિનેન્દ્ર|જય સ્વામિનારાયણ|શુભ સવાર|સુપ્રભાત|શુભ સાંજ|હેલો|હાય|jai shree krishna|jai jinendra|jay shree krishna|jay jinendra',
    how: 'કેમ છો|કેમ છે|તમે કેમ છો|તું કેમ છે|શું ચાલે છે|શું કરો છો|શું કરે છે|મજામાં|મજામાં ને|કેવું ચાલે છે|kem cho|kem chho|kem che|tame kem cho|shu chale che|su chale che|majama|maja ma',
    thanks: 'આભાર|ખૂબ આભાર|ખૂબ ખૂબ આભાર|તમારો આભાર|ધન્યવાદ|khub aabhar|aabhar|khub khub aabhar',
    bye: 'આવજો|ફરી મળીશું|શુભ રાત્રિ|શુભ રાત્રી|કાલે મળીશું|પછી મળીએ|aavjo|avjo|aavjo tyare',
    who: 'તમે કોણ છો|તું કોણ છે|તમારું નામ શું છે|તારું નામ શું છે|tame kon cho|tu kon che|tamaru naam shu che',
    help: 'મદદ|મદદ કરો|મને મદદ કરો|તમે શું કરી શકો છો|તું શું કરી શકે છે|tame shu kari shako cho',
    speak: 'તમને ગુજરાતી આવડે છે|ગુજરાતી આવડે છે|તમે ગુજરાતી સમજો છો|gujarati aavde che|gujarati avde che',
    say: ['નમસ્તે! હું તમારા માટે શું કરું?', 'હું મજામાં છું, આભાર! હું તમારા માટે શું કરું?', 'તમારું સ્વાગત છે!', 'આવજો! તમારાં કામ અને રિમાઇન્ડર સેવ છે.', 'હું XO, તમારો અંગત સહાયક. હું તમારા જ ડિવાઇસ પર ચાલું છું અને કંઈ કરતા પહેલાં પૂછું છું.', 'તમે આમ કહી શકો: "યુટ્યુબ ખોલો", "કાલે સવારે 9 વાગ્યે ડોક્ટર પાસે જવાનું યાદ કરાવજો" અથવા "પ્રિયાને કહો કે મને મોડું થશે". હું હંમેશાં પહેલાં પૂછું છું.', 'હા, હું સાદાં ગુજરાતી વાક્યો અને કામ સમજું છું. કાર્ડ હજી અંગ્રેજીમાં છે.'],
  },
  bn: {
    hello: 'নমস্কার|নমস্তে|আসসালামু আলাইকুম|সালাম|হ্যালো|হাই|সুপ্রভাত|শুভ সকাল|শুভ সন্ধ্যা|শুভ অপরাহ্ন|nomoskar|nomoshkar|shubho sokal',
    how: 'কেমন আছো|কেমন আছ|কেমন আছেন|কেমন আছিস|তুমি কেমন আছো|আপনি কেমন আছেন|কী খবর|কি খবর|কী করছো|কি করছো|কেমন চলছে|সব ভালো|kemon acho|kemon achen|kemon achho|ki khobor|tumi kemon acho|ki korcho',
    thanks: 'ধন্যবাদ|অনেক ধন্যবাদ|অসংখ্য ধন্যবাদ|তোমাকে ধন্যবাদ|আপনাকে ধন্যবাদ|dhonnobad|onek dhonnobad|dhanyabad',
    bye: 'বিদায়|আবার দেখা হবে|পরে দেখা হবে|কাল দেখা হবে|শুভ রাত্রি|শুভরাত্রি|আসি|টাটা|abar dekha hobe|shubho ratri',
    who: 'তুমি কে|আপনি কে|তোমার নাম কী|তোমার নাম কি|আপনার নাম কী|tumi ke|tomar naam ki|tomar nam ki',
    help: 'সাহায্য|সাহায্য করো|আমাকে সাহায্য করো|তুমি কী করতে পারো|তুমি কি করতে পারো|tumi ki korte paro',
    speak: 'তুমি বাংলা জানো|তুমি কি বাংলা জানো|তুমি বাংলা বোঝো|বাংলা জানো|bangla jano|tumi bangla jano',
    say: ['নমস্কার! আমি তোমার জন্য কী করতে পারি?', 'আমি ভালো আছি, ধন্যবাদ! আমি তোমার জন্য কী করতে পারি?', 'স্বাগতম!', 'আবার দেখা হবে! তোমার কাজ আর রিমাইন্ডার সেভ করা আছে।', 'আমি XO, তোমার ব্যক্তিগত সহকারী। আমি তোমার নিজের ডিভাইসে চলি আর কিছু করার আগে জিজ্ঞেস করি।', 'তুমি বলতে পারো: "ইউটিউব খোলো", "কাল সকাল ৯টায় ডাক্তারের কাছে যেতে মনে করিয়ে দিও" বা "প্রিয়াকে বলো আমার দেরি হবে"। আমি সবসময় আগে জিজ্ঞেস করি।', 'হ্যাঁ, আমি সহজ বাংলা বাক্য আর কাজ বুঝি। কার্ডগুলো এখনও ইংরেজিতে।'],
  },
  ta: {
    hello: 'வணக்கம்|ஹலோ|ஹாய்|காலை வணக்கம்|மாலை வணக்கம்|மதிய வணக்கம்|vanakkam|vanakam|kaalai vanakkam',
    how: 'எப்படி இருக்கீங்க|எப்படி இருக்க|எப்படி இருக்கிறாய்|எப்படி இருக்கிறீர்கள்|நீ எப்படி இருக்கிறாய்|நீங்கள் எப்படி இருக்கிறீர்கள்|நீங்க எப்படி இருக்கீங்க|நலமா|நல்லா இருக்கீங்களா|என்ன செய்றீங்க|என்ன பண்ற|சௌக்கியமா|eppadi irukkinga|eppadi irukinga|epdi iruka|epdi irukinga|eppadi irukka|nalama|enna panra',
    thanks: 'நன்றி|மிக்க நன்றி|ரொம்ப நன்றி|மிகவும் நன்றி|உங்களுக்கு நன்றி|nandri|romba nandri|mikka nandri',
    bye: 'போய் வருகிறேன்|போயிட்டு வரேன்|மீண்டும் சந்திப்போம்|இனிய இரவு|இரவு வணக்கம்|நாளை பார்க்கலாம்|பை|பிறகு பார்க்கலாம்|poyitu varen',
    who: 'நீ யார்|நீங்கள் யார்|நீங்க யாரு|உன் பெயர் என்ன|உங்கள் பெயர் என்ன|உங்க பேரு என்ன|nee yaaru|unga peru enna|un peru enna',
    help: 'உதவி|உதவி செய்|எனக்கு உதவி செய்|நீ என்ன செய்ய முடியும்|உன்னால் என்ன செய்ய முடியும்|உங்களால் என்ன செய்ய முடியும்',
    speak: 'உனக்கு தமிழ் தெரியுமா|தமிழ் தெரியுமா|உங்களுக்கு தமிழ் தெரியுமா|tamil theriyuma',
    say: ['வணக்கம்! நான் உங்களுக்கு என்ன செய்ய வேண்டும்?', 'நான் நலம், நன்றி! நான் உங்களுக்கு என்ன செய்ய வேண்டும்?', 'பரவாயில்லை!', 'மீண்டும் சந்திப்போம்! உங்கள் வேலைகளும் நினைவூட்டல்களும் சேமிக்கப்பட்டுள்ளன.', 'நான் XO, உங்கள் தனிப்பட்ட உதவியாளர். உங்கள் சாதனத்திலேயே இயங்குகிறேன். எதையும் செய்வதற்கு முன் கேட்பேன்.', 'நீங்கள் இப்படிச் சொல்லலாம்: "யூடியூப் திற", "நாளை காலை 9 மணிக்கு மருந்து எடுக்க நினைவூட்டு" அல்லது "பிரியாவுக்கு சொல்லு எனக்கு தாமதமாகும்". எப்போதும் முதலில் கேட்பேன்.', 'ஆம், எளிய தமிழ் வாக்கியங்களும் வேலைகளும் புரியும். அட்டைகள் இன்னும் ஆங்கிலத்தில் உள்ளன.'],
  },
  te: {
    hello: 'నమస్తే|నమస్కారం|హలో|హాయ్|శుభోదయం|శుభ సాయంత్రం|namaskaram|subhodayam',
    how: 'ఎలా ఉన్నారు|ఎలా ఉన్నావు|ఎలా ఉన్నావ్|నువ్వు ఎలా ఉన్నావు|మీరు ఎలా ఉన్నారు|బాగున్నారా|బాగున్నావా|ఏంటి సంగతులు|ఏం చేస్తున్నావు|ఏం చేస్తున్నారు|ela unnaru|ela unnav|ela unnavu|bagunnara|bagunnava|em chestunnav',
    thanks: 'ధన్యవాదాలు|చాలా ధన్యవాదాలు|కృతజ్ఞతలు|థాంక్స్|మీకు ధన్యవాదాలు|dhanyavadalu|chala thanks',
    bye: 'వెళ్ళొస్తాను|మళ్ళీ కలుద్దాం|రేపు కలుద్దాం|శుభ రాత్రి|శుభరాత్రి|బై|వెళ్తాను|తర్వాత కలుద్దాం|malli kaluddam|subha ratri',
    who: 'నువ్వు ఎవరు|మీరు ఎవరు|ఎవరు నువ్వు|నీ పేరు ఏమిటి|మీ పేరు ఏమిటి|నీ పేరేంటి|nuvvu evaru|nee peru enti|mee peru enti',
    help: 'సహాయం|సహాయం చేయి|నాకు సహాయం చేయి|నువ్వు ఏమి చేయగలవు|మీరు ఏమి చేయగలరు|నువ్వు ఏం చేయగలవు',
    speak: 'నీకు తెలుగు వచ్చా|మీకు తెలుగు వచ్చా|తెలుగు వచ్చా|telugu vacha|telugu vaccha',
    say: ['నమస్తే! మీ కోసం ఏమి చేయాలి?', 'నేను బాగున్నాను, ధన్యవాదాలు! మీ కోసం ఏమి చేయాలి?', 'పర్వాలేదు!', 'మళ్ళీ కలుద్దాం! మీ పనులు, రిమైండర్లు సేవ్ అయ్యాయి.', 'నేను XO, మీ వ్యక్తిగత సహాయకుడిని. మీ పరికరంలోనే పనిచేస్తాను, ఏదైనా చేసే ముందు అడుగుతాను.', 'మీరు ఇలా చెప్పవచ్చు: "యూట్యూబ్ తెరువు", "రేపు ఉదయం 9 గంటలకు మందు వేసుకోవాలని గుర్తు చేయి" లేదా "ప్రియకు చెప్పు నాకు లేట్ అవుతుంది". నేను ఎప్పుడూ ముందు అడుగుతాను.', 'అవును, సులభమైన తెలుగు వాక్యాలు, పనులు అర్థమవుతాయి. కార్డులు ఇంకా ఇంగ్లీషులోనే ఉన్నాయి.'],
  },
  hi: {
    hello: 'नमस्कार|नमस्ते|प्रणाम|राम राम|सुप्रभात|शुभ संध्या|हैलो|हाय|राधे राधे|जय श्री कृष्ण|सत श्री अकाल|pranam|radhe radhe|ram ram',
    how: 'कैसे हो|कैसी हो|कैसे हैं|आप कैसे हैं|आप कैसे हो|आप कैसी हैं|तुम कैसे हो|तुम कैसी हो|क्या हाल है|क्या हाल हैं|क्या हाल चाल है|क्या चल रहा है|सब ठीक|सब बढ़िया|और बताओ|क्या कर रहे हो|क्या कर रही हो|kya chal raha hai|kya haal chaal|kya haal chaal hai|kya kar rahe ho|kya kar rahi ho|aur batao|sab theek|sab badhiya|tum kaise ho|tum kaisi ho|aap kaisi hain',
    thanks: 'धन्यवाद|बहुत धन्यवाद|बहुत बहुत धन्यवाद|शुक्रिया|बहुत शुक्रिया|आपका धन्यवाद|थैंक यू|bahut shukriya|bahut dhanyavaad|bahut bahut dhanyavaad|bahut bahut shukriya',
    bye: 'अलविदा|फिर मिलेंगे|शुभ रात्रि|कल मिलते हैं|बाय|चलता हूँ|चलती हूँ|phir milenge|kal milte hain|chalo bye',
    who: 'तुम कौन हो|आप कौन हैं|आप कौन हो|तुम्हारा नाम क्या है|आपका नाम क्या है|aapka naam kya hai|tera naam kya hai',
    help: 'मदद|मदद करो|मेरी मदद करो|तुम क्या कर सकते हो|आप क्या कर सकते हैं|madad|madad karo|meri madad karo',
    speak: 'क्या तुम्हें हिंदी आती है|हिंदी आती है|तुम हिंदी समझते हो|hindi aati hai|tumhe hindi aati hai|kya tumhe hindi aati hai|hindi samajhte ho',
    say: ['Hi! What should I do for you?', 'I\'m doing well, thank you! What should I do for you?', 'You\'re welcome!', 'Bye! Your tasks and reminders are saved.', 'I\'m XO, your personal assistant. I run on your own device and ask before I do anything. Say "help" to see what I can do.', 'You can say things like "YouTube kholo", "kal subah 9 baje dawai ki yaad dilana" or "Priya ko bolo main late hoon". I always ask first. Say "help" for the full list.', 'Yes, I understand Hindi and Hinglish. I answer in English.'],
  },
};
const MEANINGS = ['hello', 'how', 'thanks', 'bye', 'who', 'help', 'speak'];
const MATTERS = ['help', 'who', 'speak', 'how', 'thanks', 'bye', 'hello']; // "Hallo, wie geht's?" is answered as "wie geht's?"

// Same spelling with or without accents, apostrophes and end marks: "Wie gehts" and "Wie geht's?".
const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652'’‘`\u200b-\u200d]/g, '').replace(/ß/g, 'ss')
  .normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

const LISTS = Object.entries(TALK).map(([language, t]) => ({ language, phrases: new Map(MEANINGS.flatMap((m) => t[m].split('|').map((p) => [plain(p), m]))) }));

function meaningIn(words, phrases) {
  const found = [];
  for (let i = 0; i < words.length;) {
    let n = Math.min(7, words.length - i);
    while (n > 0 && !phrases.has(words.slice(i, i + n).join(' '))) n -= 1;
    if (!n) return null;
    found.push(phrases.get(words.slice(i, i + n).join(' ')));
    i += n;
  }
  return MATTERS.find((m) => found.includes(m)) ?? null;
}

// Gives { language, meaning, text }, or null when the message is anything more than small talk.
export function talkIn(input) {
  const words = plain(input).split(' ').filter((w) => w && w !== 'xo');
  if (!words.length || words.length > 14) return null;
  for (const { language, phrases } of LISTS) {
    const meaning = meaningIn(words, phrases);
    if (meaning) return { language, meaning, text: TALK[language].say[MEANINGS.indexOf(meaning)] };
  }
  return null;
}
