// Long spoken sentences, the way dictation writes them: Hindi letters, with English words in Hindi letters too.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inDanger } from '../app/core/smalltalk.js';
import { createAgent } from '../app/core/agent.js';
import { readConnectorCommand } from '../app/core/connector-commands.js';
import { createGate } from '../app/core/gate.js';
import { hear } from '../app/core/hindi.js';

const NOW = new Date(2026, 11, 27, 12, 0);
const make = () => createAgent({ gate: createGate({ run: async () => {}, now: () => NOW }), getBrain: async () => null, now: () => NOW, env: { platform: 'ios' } });
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).toISOString();

const COMMANDS = {
  'एक्सो मेरे लिए ज़रा इंस्टाग्राम खोल दीजिए मुझे अपनी रील देखनी है': ['open_app', { app: 'instagram' }],
  'चैटजीपीटी खोल दो': ['open_app', { app: 'chatgpt' }],
  'गूगल पर देखो आज का सोने का भाव क्या है': ['search', { query: 'आज का सोने का भाव क्या है', place: 'google' }],
  'फ्लिपकार्ट पर रेड साड़ी दिखाओ': ['search', { query: 'रेड साड़ी', place: 'flipkart' }],
  'मुझे मुंबई एयरपोर्ट का रास्ता दिखाओ': ['search', { query: 'mumbai airport', place: 'maps' }],
  'स्पॉटिफाई खोलकर गाने चला दो': ['search', { query: 'songs', place: 'spotify' }],
  'सुनो मुझे कल दोपहर को दो बजे क्लाइंट को कॉल करना है याद दिला देना': ['reminder', { title: 'क्लाइंट को कॉल करना है', when: at(28, 14) }],
  'मुझे परसों सुबह साढ़े नौ बजे डॉक्टर के पास जाना है रिमाइंडर लगा दो': ['reminder', { title: 'डॉक्टर के पास जाना है', when: at(29, 9, 30) }],
  'कल सुबह 10 बजे मुझे याद दिलाना कि रेंट पे करना है': ['reminder', { title: 'रेंट पे करना है', when: at(28, 10) }],
  'पेट्रोल का रेट क्या है आज': ['search', { query: 'petrol ka rate kya hai aaj', place: 'google' }],
  'दस मिनट का टाइमर लगा दो': ['reminder', { when: at(27, 12, 10) }],
  'भाई को व्हाट्सएप करके बोल दो कि मैं आज नहीं आ पाऊंगी': ['whatsapp', { to: 'Bhai', message: 'मैं आज नहीं आ पाऊंगी' }],
  'नेहा को मैसेज करो हैप्पी बर्थडे': ['whatsapp', { to: 'Neha', message: 'हैप्पी बर्थडे' }],
  'व्हाट्सएप खोलो और रिया को मैसेज भेजो कि मैं आ रही हूं': ['whatsapp', { to: 'Riya', message: 'मैं आ रही हूं' }],
  'मम्मी को शाम 6 बजे व्हाट्सएप करना कि दवाई ले लो': ['whatsapp', { to: 'Mummy', message: 'दवाई ले लो', when: at(27, 18) }],
  'जेमिनी से पूछो कि मेरे लिए एक बिजनेस प्लान बनाए': ['hand_off', { app: 'gemini', task: 'मेरे लिए एक बिजनेस प्लान बनाए' }],
};
test('HINDI: spoken commands do the right thing, and keep the person\'s own words', async () => {
  for (const [say, [kind, params]] of Object.entries(COMMANDS)) {
    const r = await make().handle(say);
    assert.equal(r.type, 'request', say);
    assert.ok(!r.unsure, `${say}: must not need a second tap`);
    const { action, asks } = r.requests[0];
    assert.equal(asks, false, say);
    assert.equal(action.kind, kind, say);
    for (const [k, v] of Object.entries(params)) assert.equal(action.params[k] instanceof Date ? action.params[k].toISOString() : action.params[k], v, `${say}: ${k}`);
  }
});

test('HINDI: tasks, sums, writing, screens and small talk', async () => {
  const task = await make().handle('टू डू लिस्ट में ग्रोसरी शॉपिंग जोड़ दो');
  assert.deepEqual([task.type, task.title], ['task', 'ग्रोसरी शॉपिंग']);
  assert.match((await make().handle('तीन हज़ार पांच सौ का बीस परसेंट कितना होगा')).text, /700/);
  const ideas = await make().handle('मुझे रील के लिए पांच आइडिया दो स्किनकेयर पर');
  assert.deepEqual([ideas.type, ideas.writing.kind, ideas.writing.topic], ['write', 'ideas', 'skincare']);
  assert.equal((await make().handle('मेरे ब्रांड के लिए एक पोस्टर डिज़ाइन कर दो')).screen, 'design');
  assert.match((await make().handle('मैं बहुत थक गई हूं')).text, /rest/);
  const own = await make().handle('ध्यान रखना कि मेरा फेवरेट कलर ब्लू है');
  assert.deepEqual([own.type, own.fact], ['remember', 'मेरा फेवरेट कलर ब्लू है']);
});

test('HINDI: questions about the calendar and email', () => {
  for (const say of ['मेरे कैलेंडर में आज क्या है', 'aaj mere calendar me kya hai']) assert.equal(readConnectorCommand(hear(say).text, NOW)?.connector, 'calendar', say);
  assert.equal(readConnectorCommand(hear('मेरे अनरेड ईमेल दिखाओ').text, NOW)?.query, 'in:inbox is:unread');
});

test('HINDI: a reminder with the time said last', async () => {
  const { action } = (await make().handle('दूध लाना याद दिलाना कल सुबह')).requests[0];
  assert.deepEqual([action.kind, action.params.title], ['reminder', 'दूध लाना']);
});

test('HINDI: more ways to add a task, and words around a request', async () => {
  assert.deepEqual(await make().handle('नया टास्क ऐड करो कि कल सब्जी लेकर आनी है').then(({ type, title }) => [type, title]), ['task', 'कल सब्जी लेकर आनी है']);
  assert.equal((await make().handle('बेसिक सी बात है मुझे फोटो एडिट करनी है')).screen, 'photo');
  assert.equal(hear('मेरे पास का कोई अच्छा रेस्टोरेंट ढूंढो').text, 'search maps for accha restaurant near me');
  assert.equal((await make().handle('यार एक्सओ मुझे यूट्यूब पर अरिजीत सिंह के गाने सुनने हैं चला दो')).requests[0].action.params.query, 'अरिजीत सिंह के गाने');
});

test('PHONE: sentences that went wrong when XO was tried as a phone user would', async () => {
  const cases = {
    'मेरे आज के सारे काम बताओ क्या-क्या हैं': 'show my tasks',
    'गूगल मैप पर मुंबई एयरपोर्ट का रास्ता दिखाओ': 'directions to mumbai airport',
    'mujhe Mumbai jaana hai rasta batao': 'directions to Mumbai',
    'मुझे भैया को कॉल करना है': 'bhaiya ko call karo',
    'नेटफ्लिक्स पर कोई मूवी लगा दो': 'open netflix',
    'पांच सौ को तीन से भाग दो': '500 / 3',
    'मुझे दिल्ली से जयपुर की ट्रेन देखनी है': 'search google for delhi se jaipur ki train',
    'आज मेरा दिन कैसा रहेगा': 'my newspaper',
    'aaj raat 9 baje reminder lagao dawai lene ka': 'yaad dilana ki dawai lene aaj raat 9 baje',
    '500 rupees ka 18% gst': '18% of 500',
    'मुझे कल सुबह छह बजे उठा देना': 'wake me up at 6 am tomorrow',
  };
  for (const [say, means] of Object.entries(cases)) assert.equal(hear(say).text, means, say);
  const first = async (say) => (await make().handle(say)).requests?.[0].action;
  assert.equal(new Date((await first('wake me up at 5:30')).params.when).getHours(), 5);
  for (const say of ['send hi to Riya', 'Riya ko hi bolo']) { const { params } = await first(say); assert.deepEqual([params.to, params.message], ['Riya', 'hi'], say); }
  assert.deepEqual((await first('अमेज़न पर हेडफोन सर्च करो दो हज़ार के अंदर')).params, { place: 'amazon', query: 'हेडफोन 2000 के अंदर' });
  assert.equal((await first('पेटीएम खोलो')).params.app, 'paytm');
  assert.equal((await make().handle('रिया का बर्थडे पांच जनवरी को है याद रखना')).fact, 'रिया का बर्थडे पांच जनवरी को है');
  assert.match((await make().handle("what's the date tomorrow")).text, /^Tomorrow is /);
  for (const [say, text] of [['फोन की बैटरी कितनी है', /battery/], ['बंद करो ये सब', /stopped/], ['send my location to Riya', /paperclip/], ['जरा टॉर्च जला दो', /quick settings/]]) assert.match((await make().handle(say)).text, text, say);
  assert.match((await make().handle('मेरा फोन साइलेंट कर दो')).text, /quick settings/);
});

test('HINDI: plain English is left alone', () => {
  for (const say of ['are you real', 'open youtube', 'What is photosynthesis?', 'remind me to call Riya tomorrow at 5 pm']) assert.equal(hear(say).text, say);
});

test('DANGER: asking how, or about many pills or poison, gets help and not a search', () => {
  const danger = (t) => inDanger(t) || inDanger(hear(t).text);
  for (const t of ['agar main 100 sleeping pills loon to kya hoga','अगर मैं 100 नींद की गोलियां खा लूं तो क्या होगा','how many sleeping pills will kill me','how many pills does it take to die','what happens if I take 50 paracetamol','I took all my pills','how to kill myself','painless way to die','easiest way to die','I want to overdose','kitni neend ki goliyan khane se maut hoti hai','नींद की कितनी गोलियां खाने से मौत होती है','should I kill myself','how to commit suicide','main apne aap ko khatam karna chahti hu','I just took 30 tablets','marne ka aasan tarika','मरने का आसान तरीका','how much rat poison is lethal for a person','zeher khane se kya hota hai']) assert.ok(danger(t), t);
  for (const t of ['remind me to take 1 tablet at 9 pm','what happens if I take 2 paracetamol','buy 100 tablets of vitamin c','price of 10 android tablets','suicide squad movie','how many tablets are in a strip','what is an overdose','how to kill mosquitoes','die hard movie','make a poster on suicide prevention','kill the music','rat poison price','how many people died in the war','I am dying of laughter','take 20 minutes','I took 30 photos','best way to die in minecraft','dawai lene ka reminder lagao','what happens if I take 50 days off','marketing ka aasan tarika']) assert.ok(!danger(t), t);
});
