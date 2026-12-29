// Word problems that have a known formula: interest, profit, discount, tax, speed, work, ages, ratios, "5 pens cost 60".
// English, Hinglish and Hindi. A formula is used only when it explains every number in the question. The answer shows the formula.
import { spell } from './hindi.js';
import { add, asRat, decimal, div, mul, num, pow, simplify, sub, value } from './maths-exact.js';
import { read } from './maths-read.js';
import { countWords, SAID } from './maths-words.js';

const SAY = [...SAID.keys()].filter((w) => !/^(?:do|sat|one|ek|char|double|triple|half|adha|aadha|sau)$/.test(w)).join('|');
/** One plain spelling: Hindi letters in English ones, number words as figures, no commas inside numbers. */
export const plainWords = (input) => countWords(spell(String(input).normalize('NFC').replace(/गईं|गयीं/g, 'गई').replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d)).replace(/।/g, ' . ')).toLowerCase().replace(/(\d),(?=\d{2,3}\b)/g, '$1'))
 .replace(/\$(?=\d)|\\\$/g, ' $').replace(/₹|\brs\.?(?=\s*\d)|\binr\b/g, ' rupees ').replace(/(\d)\s*\/-/g, '$1')
  .replace(/(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|karod|hazaa?r|hajar|thousand|million|k)\b(?!\s*pa+s)/g, (_, n, w) => String(Number((Number(n) * (/^l/.test(w) ? 1e5 : /^(?:cr|kar)/.test(w) ? 1e7 : /^mil/.test(w) ? 1e6 : 1e3)).toPrecision(12))))
  .replace(/\b(two|three) (?=(?:trains?|cars?|bus|buses|pipes?|taps?|men|friends?|persons?|people|brothers?|sisters?|numbers?|consecutive|boats?|cyclists?|sides?|dice|coins?|cards?|towns?|cities|workers?|other|digits?)\b)/g, '$1_ ')
  .replace(new RegExp(`\\b(${SAY})\\b(?!-)`, 'g'), (w) => String(SAID.get(w))).replace(/\b(two|three)_/g, '$1').replace(/\bone (?=hour|day|minute|km|year)/g, '1 ').replace(/\bdo (?=(?:sal|saal|ghante|din|number|sankhya|log|aadmi|minat|minute|kilo)\b)/g, '2 ').replace(/\s+/g, ' ').trim();

// What a number counts, from the word next to it
const UNITS = [
  ['pc', /^ ?(?:%|percent|per cent|pratishat|parsent|paraseint|prcnt)/], ['kmh', /^ ?(?:km\/h|kmph|km\/hr|kph|km per h\w*|kms? (?:an|per|prati) hours?|km (?:prati|har) ghanta|km ghanta|km prati ghante|kilometers? per hour|kilometers? an hour|kilometres? per hour|kilomitar prati ghanta|kilomitar prati ghante|ki\.? ?mi\.? prati ghante)/], ['mph', /^ ?(?:mph|miles? (?:per|an) hour)/], ['ms', /^ ?(?:m\/s|m\/sec|meters? per second|metres? per second|mitar prati sekand)/],
  ['km', /^ ?(?:km|kms|kilometers?|kilometres?|kilomitar|ki\.? ?mi)\b/], ['mile', /^ ?miles?\b/], ['cm', /^ ?(?:cm|centimeters?|centimetres?|sentimitar|semi)\b/], ['m', /^ ?(?:m|meters?|metres?|mitar)\b/], ['ft', /^ ?(?:ft|feet|foot|fut|phut)\b/], ['inch', /^ ?(?:inch(?:es)?|inch)\b/],
  ['hour', /^ ?(?:hours?|hrs?|ghante|ghanta|ghanton)\b/], ['min', /^ ?(?:minutes?|mins?|minat|minaton)\b/], ['sec', /^ ?(?:seconds?|secs?|sekand|s)\b/], ['day', /^ ?(?:days?|din|dinon|dino)\b/], ['week', /^ ?(?:weeks?|hafte|hafta|haphte|haphta)\b/], ['month', /^ ?(?:months?|mahine|mahina|mah|maheene)\b/], ['year', /^ ?(?:years?|yrs?|saal|sal|varsh|varshon|salon)\b/],
  ['man', /^ ?(?:men|man|workers?|labou?rers?|people|persons?|majdur|mazdoor|majduron|aadmi|admi|log|vyakti|women)\b/], ['times', /^ ?(?:times|guna|gune|guni)\b/], ['rs', /^ ?(?:rupees?|rupaye|rupye|rupya|rupay|ru\b|rs\b|dollars?|bucks|ka\b|ki\b|ke\b|mein (?:kharid|bech|liya|becha)|me (?:kharid|bech|liya|becha)|men (?:kharid|bech|liya))/],
];
export function measure(t) {
  return [...t.matchAll(/(?<![\w.])(rupees |\$)?(\d+(?:\.\d+)?)(?![\d])/g)].map((m) => {
    const after = t.slice(m.index + m[0].length); const unit = m[1] ? 'rs' : UNITS.find(([, r]) => r.test(after))?.[0] ?? '';
    return { v: read(m[2]), n: Number(m[2]), unit, money: !!m[1], before: t.slice(Math.max(0, m.index - 40), m.index), after: after.slice(0, 40), i: m.index };
  });
}
const N = (x) => num(x); const val = (e) => value(e); const D = (e, k = 2) => decimal(typeof e === 'number' ? e : val(e), k);
const say = (head, steps, v) => ({ text: [head, ...[steps].flat().filter(Boolean)].join('\n'), value: v === undefined ? undefined : simplify(v) });
const pc = (a, b) => simplify(div(mul(a, b), N(100)));

// ---------- money ----------

function interest(t, q, cash) {
  if (!/\binterest\b|\bbyaa?j\b|\bsood\b|\bsud\b|\bsi\b|\bci\b/.test(t) || /\bemi\b|kist/.test(t)) return null;
  const compound = /compound|chakravrid?dh?i|chakravriddhi|\bci\b/.test(t); const rate = q.find((x) => x.unit === 'pc'); const times = q.filter((x) => ['year', 'month', 'day'].includes(x.unit)); if (times.length > 1) return null;
  const time = times[0] && simplify(div(times[0].v, N({ year: 1, month: 12, day: 365 }[times[0].unit]))); const rest = q.filter((x) => x !== rate && x !== times[0]);
  const wantsRate = /(?:what|find|calculate|kya|kitn\w*|determine) (?:is |the |hai |thi |tha |was |annual |yearly )*(?:rate|dar)|rate of interest\s*\?|(?:rate|dar) (?:kya|kitni|batao|gyat|nikalo|find)|at what rate|kis dar/.test(t); const wantsTime = /how (?:long|many years)|in what time|kitne (?:sal|saal|samay|varsh|time)|find the time|samay (?:gyat|batao|nikalo)/.test(t); const wantsP = /find the (?:principal|sum)|what (?:principal|sum)|muldhan (?:gyat|batao|kya|nikalo|kitna)|mooldhan (?:gyat|batao|kya|nikalo|kitna)/.test(t);
  const per = /half[- ]?yearly|semi-?annually|ardhvarshik/.test(t) ? 2 : /quarterly|timahi/.test(t) ? 4 : /compounded monthly|monthly compound/.test(t) ? 12 : 1;
  if (rate && time && rest.length === 1 && !wantsP) {
    const P = rest[0].v; const whole = /amount|total|repay|pay back|kul|mishradhan|milega|owe|wapas|lautan/.test(t) && !/find the interest|how much interest|kitna byaa?j|byaa?j kitna|interest (?:is )?(?:earned|paid|kitna|earn)/.test(t);
    if (compound) { const n = Math.round(val(time) * per * 1e6) / 1e6; if (!Number.isInteger(n) || n > 400) return null; const A = simplify(mul(P, pow(add(N(1), div(rate.v, N(100 * per))), N(n)))); const I = simplify(sub(A, P)); return say(whole && !/interest (?:on|for)|byaj/.test(t) ? `The total is ${cash}${D(A)}.` : `The compound interest is ${cash}${D(I)}.`, [`Total = ${D(P)} × (1 + ${D(rate.v, 6)}/${100 * per})^${n} = ${cash}${D(A)}`, `Interest = ${D(A)} − ${D(P)} = ${cash}${D(I)}`], whole && !/interest (?:on|for)|byaj/.test(t) ? A : I); }
    const I = simplify(div(mul(mul(P, rate.v), time), N(100))); const A = add(P, I); return say(whole ? `The total is ${cash}${D(A)}.` : `The simple interest is ${cash}${D(I)}.`, [`Interest = ${D(P)} × ${D(rate.v, 6)} × ${D(time, 4)} ÷ 100 = ${cash}${D(I)}`, `Total to pay back = ${D(P)} + ${D(I)} = ${cash}${D(A)}`], whole ? A : I);
  }
  if (compound || rest.length < 1) return null;
  if (rest.length === 2 && ((wantsRate && time && !rate) || (wantsTime && rate && !time))) {
    const [P, X] = rest; const amount = /amounts? to|becomes?|ho jat|ho gay|mishradhan|total of/.test(t); const I = amount ? sub(X.v, P.v) : P.n > X.n ? X.v : null; if (!I || val(I) <= 0) return null; const p = P.v; const other = rate?.v ?? time; const r = simplify(div(mul(I, N(100)), mul(p, other)));
    return say(wantsRate ? `The rate is ${D(r)}% a year.` : `It takes ${D(r)} years.`, [`Interest = ${cash}${D(I)}`, `${wantsRate ? 'Rate' : 'Time'} = interest × 100 ÷ (${D(p)} × ${D(other, 4)})`], r);
  }
  if (wantsP && rest.length === 1 && rate && time) { const P = simplify(div(mul(rest[0].v, N(100)), mul(rate.v, time))); return /amounts? to|becomes?|mishradhan/.test(t) ? null : say(`The sum was ${cash}${D(P)}.`, [`Interest × 100 ÷ (rate × time) = ${D(rest[0].v)} × 100 ÷ (${D(rate.v)} × ${D(time, 4)})`], P); }
  return null;
}

const BUY = /\b(?:cost price|c\.?p\.?|bought|buys?|buy|purchased?|costs?|kharid\w*|khareed\w*|liya|laya|kray mulya|kray|lagat)\b/; const SELL = /\b(?:selling price|s\.?p\.?|sold|sells?|sell|selling|bech\w*|bik\w*|vikray mulya|vikray)\b/;
const GAIN = /\b(?:profit|gain|labh|laabh|munapha|munafa|fayda|faayda|phayda|fayeda)\b/; const LOSS = /\b(?:loss|hani|haani|nuksan|nuksaan|ghata|ghaata)\b/;
function trade(t, q, cash) {
  if (!(GAIN.test(t) || LOSS.test(t)) || /\bshar(?:e|ed|es)\b|partner|sajhedar|\bvalue\b.*\bvalue\b/.test(t)) return null;
  const rate = q.find((x) => x.unit === 'pc'); const rest = q.filter((x) => x !== rate); const loss = LOSS.test(t) && !GAIN.test(t);
  // Which price is which: the nearest buying or selling word before the number, or after it in Hindi
  const kind = (x) => { const near = (r, s, last) => { const all = [...s.matchAll(new RegExp(r.source, 'g'))]; return all.length ? (last ? s.length - all.at(-1).index : all[0].index) : 99; }; const bAfter = near(BUY, x.after, false); const sAfter = near(SELL, x.after, false); const bBefore = near(BUY, x.before, true); const sBefore = near(SELL, x.before, true); const hindi = /\b(?:ka|ki|ko|men|mein|me|ne|hai)\b/.test(t); const b = hindi ? Math.min(bAfter, bBefore + 18) : Math.min(bBefore, bAfter + 25); const s = hindi ? Math.min(sAfter, sBefore + 18) : Math.min(sBefore, sAfter + 25); return b === s ? '' : b < s ? 'buy' : 'sell'; };
  if (!rate && rest.length === 2) {
    let [a, b] = rest; if (kind(a) === 'sell' && kind(b) !== 'sell') [a, b] = [b, a]; const d = simplify(sub(b.v, a.v)); const up = val(d) >= 0; const abs = up ? d : simplify(sub(a.v, b.v)); const p = simplify(div(mul(abs, N(100)), a.v)); const wantPc = /percent|%|pratishat|parsent/.test(t);
    if (!val(d)) return say('There is no profit and no loss. Both prices are the same.', [], N(0));
    return say(wantPc ? `That is a ${up ? 'profit' : 'loss'} of ${D(p)}%.` : `That is a ${up ? 'profit' : 'loss'} of ${cash}${D(abs)}.`, [`${up ? 'Selling price − cost' : 'Cost − selling price'} = ${cash}${D(abs)}`, `As a share of the cost: ${D(abs)} ÷ ${D(a.v)} × 100 = ${D(p)}%`], wantPc ? p : abs);
  }
  if (rate && rest.length === 1) {
    const [x] = rest; const k = simplify(add(N(1), div(loss ? sub(N(0), rate.v) : rate.v, N(100)))); const k2 = kind(x); const wantsCost = /(?:what (?:is|was)|find|kya|kitn\w*|determine|calculate)\b[^.?]*\b(?:cost price|c\.?p\.?|kray mulya|kharid\w*|khareed\w*|lagat)|cost price\s*\?|(?:kharid\w*|cost price|c\.?p\.?|kray mulya) (?:kya|kitn\w*|batao|gyat|nikalo)|how much did .* (?:buy|cost|pay)/.test(t);
    if (wantsCost || (k2 === 'sell' && !/(?:what|find|kitn|kya)[^.?]*(?:sell|sold|bech|s\.?p)/.test(t))) { const c = simplify(div(x.v, k)); return say(`It cost ${cash}${D(c)}.`, [`Selling price ÷ (1 ${loss ? '−' : '+'} ${D(rate.v)}/100) = ${D(x.v)} ÷ ${D(k, 4)}`], c); }
    const s = simplify(mul(x.v, k)); if (/how much (?:profit|loss|gain)|kitna (?:profit|labh|loss|fayda|munafa|nuksan)|(?:find|what is) the (?:profit|loss|gain)/.test(t)) return say(`The ${loss ? 'loss' : 'profit'} is ${cash}${D(pc(x.v, rate.v))}.`, [`${D(rate.v)}% of ${D(x.v)}`], pc(x.v, rate.v));
    return say(`The selling price is ${cash}${D(s)}.`, [`${D(rate.v)}% of ${D(x.v)} = ${D(pc(x.v, rate.v))}`, `${D(x.v)} ${loss ? '−' : '+'} ${D(pc(x.v, rate.v))} = ${D(s)}`], s);
  }
  return null;
}

function percentStory(t, q, cash) {
  if (/\bhalf\b|\btwice\b|\bdouble\b|\bthen\b|\b(?:month|day|week)\b.*\byear\b/.test(t)) return null;
  const rates = q.filter((x) => x.unit === 'pc'); const rest = q.filter((x) => x.unit !== 'pc'); const off = /\b(?:discount|off|chhut|chhoot|chhoot|sale)\b/.test(t); const tax = /\b(?:gst|tax|vat|tip|service charge|kar)\b/.test(t) && /\b(?:gst|tax|vat|tip|service charge)\b/.test(t);
  if (off && !rates.length && rest.length === 2 && /percent|%|pratishat|parsent/.test(t)) { const [a, b] = rest[0].n > rest[1].n ? rest : [rest[1], rest[0]]; const p = simplify(div(mul(sub(a.v, b.v), N(100)), a.v)); return say(`The discount is ${D(p)}%.`, [`${D(a.v)} − ${D(b.v)} = ${D(sub(a.v, b.v))}, and that ÷ ${D(a.v)} × 100`], p); }
  if (rest.length !== 1 || !rates.length || rates.length > 3) return null; const X = rest[0].v;
  if (off || tax) {
    if (/original|before|pehle|pahle|asli|marked price (?:kya|what)|inclusive|including|included|sahit|milakar/.test(t) && rates.length === 1) { const k = simplify(add(N(1), div(tax && !off ? rates[0].v : sub(N(0), rates[0].v), N(100)))); const o = simplify(div(X, k)); if (/(?:how much|kitna|what)(?: is| was)?(?: the)? (?:gst|tax|vat)\b|(?:gst|tax|vat) (?:kitna|kitni)/.test(t) && tax) return say(`The tax inside it is ${cash}${D(sub(X, o))}.`, [`Price without tax = ${D(X)} ÷ ${D(k, 4)} = ${D(o)}`], simplify(sub(X, o))); return say(`Before ${off ? 'the discount' : 'tax'} it was ${cash}${D(o)}.`, [`${D(X)} ÷ ${D(k, 4)}`], o); }
    let v = X; const steps = []; for (const r of rates) { const near = `${r.before.slice(-22)} ${r.after.slice(0, 26)}`; const isTax = tax && (!off || /gst|tax|vat|tip/.test(near)); const part = pc(v, r.v); const next = simplify(isTax ? add(v, part) : sub(v, part)); steps.push(`${D(r.v)}% of ${D(v)} = ${D(part)}, so ${D(v)} ${isTax ? '+' : '−'} ${D(part)} = ${D(next)}`); v = next; }
    if (rates.length === 1 && /how much (?:is |was )?(?:the )?(?:discount|gst|tax|vat|tip|money (?:is|was) saved|do (?:i|you) save)|kitn[aie] (?:discount|gst|tax|chhut|tip|bach)|(?:discount|gst|tax|tip) kitn|save\w*\s*\?/.test(t)) return say(`${cash}${D(pc(X, rates[0].v))}`, [`${D(rates[0].v)}% of ${D(X)}`], pc(X, rates[0].v));
    return say(`${off && !tax ? 'You pay' : 'The price is'} ${cash}${D(v)}.`, steps, v);
  }
  if (rates.length !== 1) return null; const r = rates[0].v;
  if (/\b(?:increase[ds]?|raise[ds]?|hike|rises?|rose|grew|grows|badh\w*|barh\w*)\b/.test(t) && !/per year|every year|har sal|annually|each year|prati varsh/.test(t)) { if (/before|originally|pehle|pahle|original/.test(t)) return null; const v = simplify(add(X, pc(X, r))); return say(`It becomes ${cash && /rupee|rupay|price|salary|cost|vetan|kimat|keemat|\$/.test(t) ? cash : ''}${D(v)}.`, [`${D(r)}% of ${D(X)} = ${D(pc(X, r))}. Add it.`], v); }
  if (/\b(?:decrease[ds]?|reduced?|falls?|fell|drops?|dropped|ghat\w*|cut)\b/.test(t) && !/per year|every year|har sal|annually|each year|prati varsh/.test(t)) { if (/before|originally|pehle|pahle|original/.test(t)) return null; const v = simplify(sub(X, pc(X, r))); return say(`It becomes ${cash && /rupee|rupay|price|salary|cost|vetan|kimat|keemat|\$/.test(t) ? cash : ''}${D(v)}.`, [`${D(r)}% of ${D(X)} = ${D(pc(X, r))}. Take it away.`], v); }
  return null;
}

function growth(t, q) {
  const rate = q.find((x) => x.unit === 'pc'); const time = q.find((x) => x.unit === 'year'); const rest = q.filter((x) => x !== rate && x !== time); if (!rate || !time || rest.length !== 1 || time.n > 200 || !Number.isInteger(time.n)) return null;
  const down = /depreciat|decreas|falls?|loses|ghat|kam ho/.test(t); if (!down && !/population|jansankhya|abadi|aabadi|grows?|increases?|badh|barh|value/.test(t) || !/per year|every year|har sal|har saal|annually|each year|prati varsh|yearly|a year|per annum/.test(t)) return null;
  const v = simplify(mul(rest[0].v, pow(add(N(1), div(down ? sub(N(0), rate.v) : rate.v, N(100))), time.v))); return say(`After ${time.n} years it is ${D(v)}.`, [`${D(rest[0].v)} × (1 ${down ? '−' : '+'} ${D(rate.v)}/100)^${time.n}`], v);
}

// ---------- moving ----------

const HOURS = { hour: 1, min: 60, sec: 3600 };
function moving(t, q) {
  if (/\bhalf(?:way)?\b|\btwice\b|\bdouble\b|\bquarter\b/.test(t) && !/average|ausat/.test(t)) return null;
  const speeds = q.filter((x) => ['kmh', 'mph', 'ms'].includes(x.unit)); const far = q.filter((x) => ['km', 'mile', 'm'].includes(x.unit)); const times = q.filter((x) => HOURS[x.unit]); if (speeds.length + far.length + times.length !== q.length || !q.length) return null;
  const hours = times.length && simplify(times.reduce((a, x) => add(a, div(x.v, N(HOURS[x.unit]))), N(0))); const joined = times.length < 2 || times.length === 2 && /^ ?(?:hours?|hrs?|ghante|ghanta) (?:and |aur )?\d/.test(times[0].after);
  const asksTime = /how (?:long|many (?:hours|minutes|seconds))|how much time|kitn[ae] (?:samay|time|ghante|der|minat|sekand|minute|second)|in what time|time (?:taken|kitna|lagega)|when will/.test(t); const asksSpeed = /(?:what|find|calculate|kya|kitni|kitna|determine)\b[^.?]*\b(?:speed|gati|chal|raphtar|raftaar|raftar)|(?:speed|gati|chaal|chal|raphtar|raftaar) (?:kya|kitn|batao|gyat|nikalo|find)|how fast/.test(t); const asksFar = /how far|(?:what|find|calculate) (?:is )?(?:the )?(?:total )?distance|kitni (?:dur|door|duri|doori)|(?:duri|doori|distance) (?:kya|kitni|batao|gyat|nikalo|tay)|kitne (?:km|kilomitar|kilometer)|how many (?:km|kilomet|miles|met)|length of (?:the )?(?:train|platform|bridge)|lanbai/.test(t);
  const train = /\btrain|gadi|gaadi|rail/.test(t);
  // A train passing a pole, a platform or a bridge
  if (train && /\b(?:pole|post|man|tree|signal|platform|bridge|tunnel|khamb\w*|khambh\w*|pul|telegraph|ped)\b/.test(t) && far.every((x) => x.unit === 'm') && far.length && speeds.length + times.length === 1) {
    const L = simplify(far.reduce((a, x) => add(a, x.v), N(0))); if (far.length > 2) return null; const long = /platform|bridge|tunnel|\bpul\b/.test(t); if (long !== (far.length === 2)) return null;
    if (speeds.length) { const s = speeds[0]; if (s.unit === 'mph') return null; const v = simplify(s.unit === 'ms' ? s.v : mul(s.v, div(N(5), N(18)))); const T = simplify(div(L, v)); return say(`It takes ${D(T)} seconds.`, [far.length === 2 ? `It has to cover ${D(far[0].v)} + ${D(far[1].v)} = ${D(L)} m.` : `It has to cover its own length, ${D(L)} m.`, s.unit === 'kmh' ? `${D(s.v)} km/h × 5/18 = ${D(v)} m/s` : '', `${D(L)} ÷ ${D(v)} = ${D(T)}`], T); }
    if (times[0].unit === 'sec' && !asksFar) { const v = simplify(div(L, times[0].v)); const k = simplify(mul(v, div(N(18), N(5)))); const km = /km/.test(t); return say(`Its speed is ${km ? `${D(k)} km/h` : `${D(v)} m/s, or ${D(k)} km/h`}.`, [`${D(L)} m ÷ ${D(times[0].v)} s = ${D(v)} m/s`, `${D(v)} × 18/5 = ${D(k)} km/h`], km ? k : v); } return null;
  }
  if (speeds.length === 2 && speeds[0].unit === speeds[1].unit) {
    const [a, b] = speeds; const back = /return|comes? back|goes back|wapas|vapas|lautt?\w*|half (?:the )?(?:distance|way)|aadhi (?:doori|duri)/.test(t);
    if (back && /average|ausat/.test(t) && !far.length && !times.length) { const v = simplify(div(mul(N(2), mul(a.v, b.v)), add(a.v, b.v))); return say(`The average speed is ${D(v)} ${a.unit === 'kmh' ? 'km/h' : a.unit === 'mph' ? 'miles an hour' : 'm/s'}.`, [`For the same distance both ways: 2ab ÷ (a + b) = 2 × ${D(a.v)} × ${D(b.v)} ÷ ${D(add(a.v, b.v))}`, 'It is not the middle of the two speeds, because the slower part takes longer.'], v); }
    if (/toward|towards|opposite|vipreet|vipri?t|each other|ek dusre|meet|milenge/.test(t) && !/same direction|ek hi disha/.test(t) && a.unit !== 'ms') { const S = simplify(add(a.v, b.v)); if (far.length === 1 && !times.length) { const T = simplify(div(far[0].v, S)); return say(`They meet after ${clock(T)}.`, [`Together they close ${D(a.v)} + ${D(b.v)} = ${D(S)} every hour.`, `${D(far[0].v)} ÷ ${D(S)}`], T); } if (times.length === 1 && !far.length) { const d = simplify(mul(S, hours)); return say(`They are ${D(d)} ${a.unit === 'mph' ? 'miles' : 'km'} apart.`, [`Together they cover ${D(S)} every hour. ${D(S)} × ${D(hours, 4)}`], d); } }
    return null;
  }
  if (speeds.length > 1 || far.length > 1 || !joined || /average|ausat/.test(t) && !(far.length && times.length) || /\b(?:stream|current|boat|downstream|upstream|dhara|nav|naav|return|late|early|der se)\b/.test(t) && !/kitni der/.test(t)) return null;
  const s = speeds[0]; const d = far[0];
  if (s && times.length && !far.length) { if (asksTime || asksSpeed && !asksFar) return null; const h = s.unit === 'ms' ? simplify(mul(hours, N(3600))) : hours; const v = simplify(mul(s.v, h)); const u = { kmh: 'km', mph: 'miles', ms: 'm' }[s.unit]; return say(`${D(v)} ${u}`, [`Distance = speed × time = ${D(s.v)} × ${D(h, 4)}`], v); }
  if (s && d && !times.length) { if (asksFar && !asksTime) return null; let dist = d.v; if (s.unit === 'ms' && d.unit === 'km') dist = simplify(mul(d.v, N(1000))); else if (s.unit === 'kmh' && d.unit === 'm') dist = simplify(div(d.v, N(1000))); else if ((s.unit === 'mph') !== (d.unit === 'mile')) return null; const T = simplify(div(dist, s.v)); if (s.unit === 'ms') return say(`It takes ${D(T)} seconds.`, [`Time = distance ÷ speed = ${D(dist)} ÷ ${D(s.v)}`], T); const m = /how many minutes|kitne minat|kitne minute/.test(t); const v = m ? simplify(mul(T, N(60))) : T; return say(`It takes ${clock(T)}.`, [`Time = distance ÷ speed = ${D(dist, 4)} ÷ ${D(s.v)}`], v); }
  if (d && times.length && !s && (asksSpeed || /speed|gati|raftaar|raphtar/.test(t))) { const inS = d.unit === 'm' && times[0].unit === 'sec' || /m\/s|meters? per second/.test(t); if (inS) { const m = d.unit === 'm' ? d.v : simplify(mul(d.v, N(1000))); const v = simplify(div(m, mul(hours, N(3600)))); return say(`The speed is ${D(v)} m/s, or ${D(mul(v, div(N(18), N(5))))} km/h.`, [`Speed = distance ÷ time = ${D(m)} ÷ ${D(mul(hours, N(3600)))}`], /km\/h|kmph/.test(t) ? mul(v, div(N(18), N(5))) : v); } const k = d.unit === 'm' ? simplify(div(d.v, N(1000))) : d.v; const v = simplify(div(k, hours)); return say(`The speed is ${D(v)} ${d.unit === 'mile' ? 'miles an hour' : 'km/h'}.`, [`Speed = distance ÷ time = ${D(k, 4)} ÷ ${D(hours, 4)}`], v); }
  return null;
}
const clock = (h) => { const m = val(h) * 60; if (Math.abs(m - Math.round(m)) > 1e-6) return m < 60 ? `${D(m)} minutes` : `about ${D(h)} hours`; const H = Math.floor(Math.round(m) / 60); const M = Math.round(m) % 60; return [H && `${H} hour${H > 1 ? 's' : ''}`, M && `${M} minute${M > 1 ? 's' : ''}`].filter(Boolean).join(' ') || '0 minutes'; };

function boat(t, q) {
  if (!/\b(?:boat|stream|current|nav|naav|dhara|swimmer|river|nadi)\b/.test(t)) return null; const s = q.filter((x) => x.unit === 'kmh'); if (s.length !== 2 || q.length !== 2) return null; const [a, b] = s;
  const down = /downstream|dhara ki disha|anupravah|with the (?:stream|current)/.test(t); const up = /upstream|dhara ke vipri?t|urdhvpravah|against the (?:stream|current)/.test(t);
  if (down && up && /still water|shant jal|sthir|speed of (?:the )?(?:boat|stream|current)/.test(t)) { const [hi, lo] = a.n > b.n ? [a.v, b.v] : [b.v, a.v]; const B = simplify(div(add(hi, lo), N(2))); const S = simplify(div(sub(hi, lo), N(2))); return say(`The boat does ${D(B)} km/h in still water, and the stream flows at ${D(S)} km/h.`, [`Boat = (${D(hi)} + ${D(lo)}) ÷ 2`, `Stream = (${D(hi)} − ${D(lo)}) ÷ 2`], /speed of (?:the )?(?:stream|current)/.test(t) && !/still/.test(t) ? S : B); }
  if (down !== up && /still water|shant jal|sthir/.test(t)) { const [B, S] = /still water|shant|sthir/.test(b.before + b.after) && !/still water|shant|sthir/.test(a.before + a.after) ? [b.v, a.v] : [a.v, b.v]; const v = simplify(down ? add(B, S) : sub(B, S)); return say(`${D(v)} km/h`, [`${down ? 'With the stream, add' : 'Against the stream, take away'} its speed: ${D(B)} ${down ? '+' : '−'} ${D(S)}`], v); }
  return null;
}

// ---------- working ----------

function working(t, q) {
  const unit = ['day', 'hour', 'min'].find((u) => q.filter((x) => x.unit === u).length >= 1); if (!unit) return null; const times = q.filter((x) => x.unit === unit); const men = q.filter((x) => x.unit === 'man'); const name = { day: 'days', hour: 'hours', min: 'minutes' }[unit];
  if (!/\b(?:work|job|task|kam|kaam|build|wall|diwar|deewar|fills?|empt\w*|tank|tanki|pipe|nal|cistern|bhar\w*|khali|complete|finish|paint|dig|repair|food|khana|ration|rashan)\b/.test(t)) return null;
  if (men.length >= 1 && men.length + times.length === 3 && q.length === 3) { // same work, other number of workers
    const order = q.map((x) => (x.unit === 'man' ? 'm' : 't')).join(''); if (!/^(?:mtm|mtt|tmm)$/.test(order)) return null; const m1 = q.find((x) => x.unit === 'man'); const t1 = q.find((x) => x.unit === unit); const third = q[2]; const v = simplify(div(mul(m1.v, t1.v), third.v));
    if (third.unit === 'man') { const less = /how many days|how long|kitne din|kitne dino|in what time|kitne ghante|kitne samay|how many (?:hours|minutes)/.test(t); if (!less || /more|aur \d|join|chale|left|leave/.test(third.before.slice(-12) + third.after.slice(0, 16))) return null; return say(`It takes them ${D(v)} ${name}.`, [`The work is ${D(m1.v)} × ${D(t1.v)} = ${D(mul(m1.v, t1.v))} worker-${name}.`, `${D(mul(m1.v, t1.v))} ÷ ${D(third.v)}`], v); }
    if (!/how many (?:men|workers|people|more)|kitne (?:aadmi|admi|majdur|mazdoor|log)/.test(t) || /how many more|kitne aur/.test(t)) return null; return say(`${D(v)} workers are needed.`, [`The work is ${D(mul(m1.v, t1.v))} worker-${name}, divided by ${D(third.v)}.`], v);
  }
  if (times.length !== q.length || times.length < 2 || times.length > 3) return null;
  const drains = times.map((x) => /\b(?:empt\w*|khali|leak\w*|drain\w*)\b/.test(x.before.slice(-36).split(/\b(?:and|aur)\b/).at(-1)) || /^[^.\d]{0,30}\b(?:khali|empt)/.test(x.after.split(/\b(?:and|aur|while|jabki)\b|,/)[0]));
  const both = /\b(?:together|saath|sath|both|milkar|mil kar|dono|donon|working together|simultaneously|ek saath|opened)\b/.test(t); if (!both) return null;
  const known = times.findIndex((x) => /\b(?:together|both|dono|donon|milkar|saath|sath)\b/.test(x.before.slice(-38).split(/[.,]|\b(?:aur|and)\b(?! [a-z]+ (?:together|saath))/).at(-1)) || /^[^.\d,]{0,14}\b(?:together|milkar)\b/.test(x.after.slice(0, 22)));
  if (known >= 0 && times.length === 2 && /\balone\b|akela|akele|akeli|by (?:him|her|it)self/.test(t)) { const T = times[known].v; const A = times[1 - known].v; const r = simplify(sub(div(N(1), T), div(N(1), A))); if (val(r) <= 0) return null; const v = simplify(div(N(1), r)); return say(`The other one alone takes ${D(v)} ${name}.`, [`In one ${name.slice(0, -1)}: 1/${D(T)} − 1/${D(A)} of the work = 1/${D(v)}`], v); }
  if (known >= 0) return null; let r = N(0); times.forEach((x, i) => { r = (drains[i] ? sub : add)(r, div(N(1), x.v)); }); r = simplify(r); if (val(r) <= 0) return null; const v = simplify(div(N(1), r)); const R = asRat(v); const whole = R && R.d === 1n;
  return say(`Together it takes ${whole ? D(v) : `${D(v)} ${''}`.trim()} ${name}.`, [`In one ${name.slice(0, -1)} they do ${times.map((x, i) => `${i ? (drains[i] ? ' − ' : ' + ') : drains[i] ? '−' : ''}1/${D(x.v)}`).join('')} of it.`, `Turn that upside down: ${D(v, 3)}`], v);
}

// ---------- ratios and "5 pens cost 60" ----------

function ratios(t, q, cash) {
  const r = /(\d+(?:\.\d+)?)\s*(?::|ratio|is to|anupat)\s*(\d+(?:\.\d+)?)(?:\s*:\s*(\d+(?:\.\d+)?))?(?:\s*:\s*(\d+(?:\.\d+)?))?/.exec(t); if (!r || !/ratio|anupat|divide|split|share|baant|bant|proportion/.test(t)) return null; if (/\btotal\b|altogether|\bkul\b/.test((t.match(/(?:what|how|find|kitn|kul)\b.*$/) ?? [''])[0]) && /(?:portion|share|part|hiss[ae]) (?:is|was|hai)|(?:gets?|got|received?)\b/.test(t)) return null;
  const parts = r.slice(1).filter((x) => x !== undefined).map((x) => read(x)); const rest = q.filter((x) => x.i < r.index || x.i >= r.index + r[0].length); if (rest.length !== 1) return null; const X = rest[0].v; const S = simplify(parts.reduce((a, b) => add(a, b))); const m = cash && (rest[0].unit === 'rs' || /money|rupee|rupay|share|\$|amount|rashi|paise/.test(t)) ? cash : '';
  if (/difference|antar|more than|less than|zyada|jyada|adhik|exceeds/.test(t)) { if (parts.length !== 2) return null; const d = simplify(sub(parts[0], parts[1])); const k = simplify(div(X, val(d) < 0 ? sub(parts[1], parts[0]) : d)); const out = parts.map((p) => simplify(mul(p, k))); return say(`They are ${out.map((v) => m + D(v)).join(' and ')}.`, [`One part = ${D(X)} ÷ ${D(Math.abs(val(d)))} = ${D(k)}`], out[0]) && { ...say(`They are ${out.map((v) => m + D(v)).join(' and ')}.`, [`One part = ${D(X)} ÷ ${D(Math.abs(val(d)))} = ${D(k)}`]), value: out }; }
  const told = t.replace(/(?:how|what|find|kitn\w*)[^.?]*\?? *$/, ''); const whole = /\b(?:divide\w*|split|share[ds]?|baant\w*|bant\w*|distribut\w*)\b/.test(t) || /\b(?:sum|total|kul|yog|altogether|in all|together)\b/.test(told); if (!whole) return null;
  const k = simplify(div(X, S)); const out = parts.map((p) => simplify(mul(p, k))); return { text: [`${out.map((v) => m + D(v)).join(' and ')}`, `There are ${parts.map((p) => D(p)).join(' + ')} = ${D(S)} parts. One part = ${D(X)} ÷ ${D(S)} = ${D(k)}.`, 'Multiply each number of the ratio by it.'].join('\n'), value: out };
}

function sameRate(t, q, cash) { // "5 pens cost 60, what do 8 cost?"
  if (q.length !== 3 || q.some((x) => ['pc', 'times', 'year'].includes(x.unit)) || /\b(?:each|per|every|har|more|zyada|jyada|adhik|left|bache|than|total of|remaining|gave|diye|ek|average|ausat|perimeter|area)\b/.test(t)) return null;
  const price = /\b(?:costs?|price|cost|kimat|keemat|mulya|mooly|dam|daam|rupees?|rupaye|rupye|rs)\b|\$/.test(t);
  const m = /^(?:if |agar |yadi )?(\d+(?:\.\d+)?) ([a-z]+(?: [a-z]+)?) (?:costs?|(?:ki|ka|ke) (?:kimat|keemat|mulya|dam|daam)|can be bought for|are sold for|are bought for|for|ke liye)\b[^\d]{0,14}(\d+(?:\.\d+)?)/.exec(t); if (!price || !m) return null;
  const [a, b, c] = q; const word = m[2].split(' ').at(-1).replace(/s$/, ''); const again = t.slice(c.i).includes(word) || /\b(?:of them|such|aise|aisi)\b/.test(t.slice(c.i - 12)); const how = /how many [a-z ]*(?:for|can|with|in)|kitn[ei] [a-z ]*(?:aayenge|aayengi|aaenge|milenge|milengi|kharid)/.test(t);
  if (how && !again) { const v = simplify(div(mul(c.v, a.v), b.v)); return say(`${D(v)}`, [`One costs ${D(b.v)} ÷ ${D(a.v)} = ${cash}${D(div(b.v, a.v))}`, `${D(c.v)} ÷ ${D(div(b.v, a.v), 4)}`], v); }
  if (!again || c.unit === 'rs' || /\baur kitn|how many more|how much more/.test(t)) return null; const v = simplify(div(mul(b.v, c.v), a.v)); return say(`${cash}${D(v)}`, [`One costs ${D(b.v)} ÷ ${D(a.v)} = ${cash}${D(div(b.v, a.v), 4)}`, `${D(c.v)} of them: ${D(div(b.v, a.v), 4)} × ${D(c.v)}`], v);
}

// ---------- everyday sums whose words leave no doubt ----------

const more = (list) => list.reduce((a, x) => add(a, x.v), N(0));
function budget(t, q, cash) { // "salary 40000, rent 12000 aur EMI 8000. Kitna bachega?"
  const m = /\b(?:salary|income|pocket ?money|kamai|kamaee|tankhwah|tankhaah|pagar|earn|budget|kamat[ai])\b/.exec(t); if (!m || q.length < 2 || q.some((x) => !['', 'rs', 'month'].includes(x.unit)) || !/\b(?:left|save|saves|savings|remains?|bachega|bachegi|bachenge|bacha|bachi|bachta|bache|bachat|bach)\b/.test(t)) return null;
  if (/\b(?:each|per day|daily|har din|roz|weeks?|hafte|years?|saal|sal|half|third|fourth|times|bonus|increase\w*|raise|extra|also (?:earn|get)\w*|gift|loan|sab ka|already|pehle|got|gets?|received?|more|mil[aeit]\w*|dono|both|wife|husband)\b/.test(t)) return null;
  const at = m.index < q[0].i || q[0].i - m.index > -30 ? q[0] : null; if (!at || (q[1].i < m.index)) return null; const rest = q.filter((x) => x !== at); if (rest.some((x) => !/\b(?:rent|emi|food|khana|khane|bills?|groceries|grocery|ration|rashan|bijli|electricity|petrol|fuel|travel|fees?|school|spend|spent|pay|paid|kharch\w*|kharach|kiraya|kiraye|shopping|savings?|loan|recharge|wifi|internet|milk|doodh|gas|auto|medicine|dawai|party|on)\b/.test(`${x.before.slice(-22)} ${x.after.slice(0, 22)}`))) return null;
  const v = simplify(sub(at.v, more(rest))); return say(`${cash}${D(v)}${val(v) < 0 ? ': the spending is more than the money' : ''}`, [`${D(at.v)} − ${rest.map((x) => D(x.v)).join(' − ')} = ${D(v)}`], v);
}
function olderThan(t, q) { // "Seema is 12. Her brother is 5 years older. How old is her brother?"
  if (q.length !== 2 || !q.every((x) => ['year', ''].includes(x.unit)) || !/how old|kitne (?:sal|saal) k|(?:umra?|umar|age|aayu) (?:kya|kitni|batao|is|of)|kya (?:umra?|umar|age)/.test(t) || /ago|pehle|baad|after|later|when|jab|now|sum|total|both|dono|than|se \d|hence|was|were|ratio|will/.test(t)) return null;
  const m = /^ ?(?:years?|yrs?|saal|sal|varsh)? ?(older|elder|bad[ai]|younger|chhot[ai]|chot[ai])\b/.exec(q[1].after); if (!m) return null; const who = /\b(brother|sister|mother|father|cousin|friend|son|daughter|bhai|bhaee|bahan|behen|bahen|didi|dost)\b/g; const said = [...t.matchAll(who)]; if (said.length !== 2 || said[0][1] !== said[1][1] || said[0].index < q[0].i || said[0].index > q[1].i) return null;
  const up = /^(?:old|eld|bad)/.test(m[1]); const v = simplify((up ? add : sub)(q[0].v, q[1].v)); return say(`${D(v)} years old`, [`${D(q[0].v)} ${up ? '+' : '−'} ${D(q[1].v)} = ${D(v)}`], v);
}
function oneHolds(t, q, cash) { // "A pack has 6 pens. How many pens are in 7 packs?"
  if (q.length !== 2 || q.some((x) => ['pc', 'times'].includes(x.unit))) return null;
  const m = /^(?:if )?(?:a|an|one|each|every|1) ([a-z]+) (has|holds|contains|costs|weighs|makes|needs) (?:rupees |\$)?\d+(?:\.\d+)? ?([a-z]*)[ .,?]+(?:then )?how (?:many|much) (?:([a-z]+) )?(?:are (?:there )?|do |does |will |would |is )?(?:in |for |there in |cost |weigh |have )?(?:rupees )?\d+ ([a-z]+)(?: (?:have|has|hold|holds|contain|cost|weigh|make|need|be))? *\??[ .?]*$/.exec(t); if (!m) return null;
  const one = (w) => (w ?? '').replace(/ies$/, 'y').replace(/(?:es|s)$/, '').replace(/e$/, ''); if (one(m[1]) !== one(m[5]) || (m[4] && one(m[4]) !== one(m[3]))) return null;
  const v = simplify(mul(q[0].v, q[1].v)); return say(`${m[2] === 'costs' ? cash : ''}${D(v)}`, [`${D(q[1].v)} × ${D(q[0].v)} = ${D(v)}`], v);
}

/** { text, value } when a known formula explains every number of the question, or null. */
export function formula(input) {
  const t = plainWords(input).replace(/[?!]+/g, ' ? '); if (t.length > 600) return null; const q = measure(t); if (!q.length || q.length > 5) return null; const cash = /\$|dollar/.test(t) ? '$' : '₹';
  for (const f of [interest, trade, percentStory, growth, boat, moving, working, ratios, sameRate, budget, olderThan, oneHolds]) { let got = null; try { got = f(t, q, cash); } catch { got = null; } if (got) return got; }
  return null;
}
