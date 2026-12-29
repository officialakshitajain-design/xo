// Maths that XO can teach, ask and mark by itself. Every question is made with random numbers and worked out exactly.

import { MORE } from './teach-more-maths.js';

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
export const fraction = (n, d) => { const g = gcd(n, d) * Math.sign(d); return { n: n / g, d: d / g }; };
export const show = (v) => (v?.d ? (v.d === 1 ? `${v.n}` : `${v.n}/${v.d}`) : Number(v.toFixed(2)).toLocaleString('en-IN', { maximumFractionDigits: 2 }));
const worth = (v) => (v?.d ? v.n / v.d : v);
const between = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const one = (r, list) => list[Math.floor(r() * list.length)];
const q = (ask, answer, hint, why) => ({ kind: 'number', ask, answer, hint, why });
const fr = (n, d) => show(fraction(n, d));

// `level` is 1 to 3. `why` is the full working.
export const SKILLS = [
  {
    id: 'adding', title: 'Adding', words: 'addition|adding|add|sums?|jod|jodna|जोड़|जोड़ना',
    points: ['Adding means putting amounts together. 3 + 4 means 3 things and 4 more, which makes 7.', 'For bigger numbers, add the ones first, then the tens, then the hundreds.', 'When a column makes 10 or more, write its last digit and carry the 1 to the next column.'],
    simple: 'Think of coins. You have 3 coins and I give you 4. Count them all: 7. That is adding.', example: '47 + 38: the ones are 7 + 8 = 15, so write 5 and carry 1. The tens are 4 + 3 + 1 = 8. The answer is 85.',
    make: (r, l) => { const top = [20, 100, 1000][l - 1]; const a = between(r, top / 10, top); const b = between(r, top / 10, top); return q(`${a} + ${b} = ?`, a + b, 'Add the ones first, and carry if they make 10 or more.', `${a} + ${b} = ${a + b}`); },
  },
  {
    id: 'subtracting', title: 'Subtracting', words: 'subtraction|subtracting|subtract|minus|ghatana|ghatav|घटाना|घटाव',
    points: ['Subtracting means taking away, or finding the difference. 9 − 4 leaves 5.', 'Start with the ones, then the tens.', 'If the top digit is too small, borrow 10 from the column on its left.'],
    simple: 'You have 9 sweets and eat 4. Count what is left: 5.', example: '52 − 27: 2 is smaller than 7, so borrow 10. 12 − 7 = 5. The tens are now 4 − 2 = 2. The answer is 25.',
    make: (r, l) => { const top = [20, 100, 1000][l - 1]; const b = between(r, 1, top / 2); const a = b + between(r, 1, top / 2); return q(`${a} − ${b} = ?`, a - b, `You can check yourself: your answer + ${b} must make ${a}.`, `${a} − ${b} = ${a - b}, because ${a - b} + ${b} = ${a}`); },
  },
  {
    id: 'multiplying', title: 'Multiplying', words: 'multiplication|multiplying|multiply|times tables?|tables|guna|pahad[ae]|गुणा|पहाड़ा|पहाड़े',
    points: ['Multiplying is adding the same number again and again. 4 × 3 means 3 + 3 + 3 + 3, which is 12.', 'The order does not matter: 4 × 3 is the same as 3 × 4.', 'For a big number, split it: 6 × 14 = 6 × 10 + 6 × 4.'],
    simple: '4 plates with 3 biscuits each. Count the biscuits: 3, 6, 9, 12. So 4 × 3 = 12.', example: '7 × 16 = 7 × 10 + 7 × 6 = 70 + 42 = 112.',
    make: (r, l) => { const a = between(r, 2, [9, 12, 20][l - 1]); const b = between(r, 2, [9, 20, 60][l - 1]); return q(`${a} × ${b} = ?`, a * b, b > 10 ? `Split it: ${a} × ${Math.floor(b / 10) * 10}, then ${a} × ${b % 10}, then add.` : `Count up in steps of ${b}, ${a} times.`, `${a} × ${b} = ${a * b}`); },
  },
  {
    id: 'dividing', title: 'Dividing', words: 'division|dividing|divide|bhag|bhaag|भाग',
    points: ['Dividing means sharing equally. 12 ÷ 3 shares 12 things between 3 people, 4 each.', 'It undoes multiplying: 12 ÷ 3 = 4 because 4 × 3 = 12.', 'What cannot be shared equally is called the remainder.'],
    simple: 'Share 12 sweets between 3 friends, one by one. Each friend ends up with 4.', example: '56 ÷ 7: ask "7 times what is 56?" 7 × 8 = 56, so the answer is 8.',
    make: (r, l) => { const b = between(r, 2, [9, 12, 15][l - 1]); const a = between(r, 2, [9, 15, 40][l - 1]); return q(`${a * b} ÷ ${b} = ?`, a, `Ask yourself: ${b} times what makes ${a * b}?`, `${a * b} ÷ ${b} = ${a}, because ${a} × ${b} = ${a * b}`); },
  },
  {
    id: 'fractions', title: 'Fractions', words: 'fractions?|bhinn|भिन्न|फ्रैक्शन|फ्रैक्शंस',
    points: ['A fraction is a part of a whole. In 3/4, the bottom number says the whole is cut into 4 equal parts, and the top number says we take 3 of them.', 'Multiplying or dividing the top and the bottom by the same number does not change the fraction: 1/2 = 2/4 = 3/6.', 'To add fractions, first give them the same bottom number. Then add only the top numbers.'],
    simple: 'Cut a roti into 4 equal pieces and eat 1. You ate 1/4 of it. Eat 2 pieces and you ate 2/4, which is half the roti, so 2/4 = 1/2.', example: '1/2 + 1/3: both can use 6 as the bottom number. 1/2 = 3/6 and 1/3 = 2/6. Add the tops: 3/6 + 2/6 = 5/6.',
    make: (r, l) => {
      const b = between(r, 2, l === 1 ? 6 : 9); const d = l === 1 ? b : between(r, 2, 9); const a = between(r, 1, b - 1); const c = between(r, 1, d - 1); const low = (b * d) / gcd(b, d);
      const same = b === d; return q(`${a}/${b} + ${c}/${d} = ? You can answer like 5/6.`, fraction(a * d + c * b, b * d), same ? 'The bottom numbers are the same, so add only the tops.' : `Turn both into fractions with ${low} at the bottom.`, `${same ? '' : `${a}/${b} = ${(a * low) / b}/${low} and ${c}/${d} = ${(c * low) / d}/${low}. `}${(a * low) / b}/${low} + ${(c * low) / d}/${low} = ${(a * low) / b + (c * low) / d}/${low}${show(fraction(a * d + c * b, b * d)) === `${(a * low) / b + (c * low) / d}/${low}` ? '' : ` = ${fr(a * d + c * b, b * d)}`}`);
    },
  },
  {
    id: 'percentages', title: 'Percentages', words: 'percent(?:age)?s?|pratishat|प्रतिशत|परसेंट(?:ेज)?',
    points: ['Percent means "out of 100". 25% is 25 out of every 100, or 25/100.', 'To find a percentage of a number, divide the number by 100 and multiply by the percent.', 'Handy ones: 50% is half, 25% is a quarter, and 10% is the number divided by 10.'],
    simple: 'If 100 people come and 25 wear red, then 25% wear red. For 10% of ₹500, just divide by 10: ₹50.', example: '15% of 200: 1% of 200 is 2, so 15% is 15 × 2 = 30.',
    make: (r, l) => { const p = one(r, [[10, 20, 25, 50], [5, 15, 30, 40, 75], [8, 12, 18, 35, 65]][l - 1]); const n = between(r, 1, l === 1 ? 10 : 30) * (l === 1 ? 20 : 50); return q(`What is ${p}% of ${n}?`, (p * n) / 100, `1% of ${n} is ${show(n / 100)}. You need ${p} of those.`, `${n} ÷ 100 = ${show(n / 100)}, and ${show(n / 100)} × ${p} = ${show((p * n) / 100)}`); },
  },
  {
    id: 'ratios', title: 'Ratios', words: 'ratios?|proportions?|anupat|अनुपात',
    points: ['A ratio compares amounts. 2 : 3 means 2 parts of one thing for every 3 parts of another.', 'You can multiply or divide both sides by the same number: 2 : 3 = 4 : 6.', 'To share an amount in a ratio, add the parts, find the size of one part, then multiply.'],
    simple: 'For lemonade, use 1 glass of syrup and 4 glasses of water. That is 1 : 4. For a big jug, 2 and 8 taste the same.', example: 'Share ₹50 in the ratio 2 : 3. There are 2 + 3 = 5 parts. One part is ₹50 ÷ 5 = ₹10. The shares are ₹20 and ₹30.',
    make: (r, l) => { const a = between(r, 1, 3 + l); const b = a + between(r, 1, 2 + l); const u = between(r, 2, 6 * l) * 5; const t = (a + b) * u; return q(`₹${t} is shared in the ratio ${a} : ${b}. How much is the bigger share?`, b * u, `There are ${a + b} parts in all. How big is one part?`, `${a} + ${b} = ${a + b} parts. ₹${t} ÷ ${a + b} = ₹${u}. The bigger share is ${b} × ₹${u} = ₹${b * u}`); },
  },
  {
    id: 'averages', title: 'Averages', words: 'averages?|mean|ausat|औसत',
    points: ['The average, or mean, is what everyone would get if the total were shared equally.', 'Add all the numbers, then divide by how many there are.'],
    simple: 'Three friends have 2, 4 and 6 sweets. Put them together, 12, and share equally: 4 each. The average is 4.', example: 'Marks of 60, 70 and 80: the total is 210, and 210 ÷ 3 = 70.',
    make: (r, l) => { const n = 2 + l; const m = between(r, 5, 30 * l); const list = Array.from({ length: n - 1 }, () => m + between(r, -4, 4)); list.push(m * n - list.reduce((x, y) => x + y, 0)); return q(`What is the average of ${list.slice(0, -1).join(', ')} and ${list.at(-1)}?`, m, `Add them first, then divide by ${n}.`, `The total is ${m * n}, and ${m * n} ÷ ${n} = ${m}`); },
  },
  {
    id: 'equations', title: 'Simple equations', words: '(?:simple |linear )?equations?|algebra|samikaran|समीकरण|बीजगणित|एल्जेब्रा',
    points: ['An equation says that two sides are equal. A letter such as x stands for a number we want to find.', 'You may do anything to one side if you do the same to the other. The sides stay equal.', 'To find x, undo what was done to it, last thing first: take away what was added, then divide by what it was multiplied by.'],
    simple: 'Think of a balance. 2 equal bags and 5 marbles weigh the same as 15 marbles. Take 5 marbles off each side: 2 bags = 10. So one bag holds 5.', example: '2x + 5 = 15. Take 5 from both sides: 2x = 10. Divide both sides by 2: x = 5.',
    make: (r, l) => { const a = between(r, 2, 3 + 2 * l); const x = between(r, l === 3 ? -9 : 1, 6 + 3 * l) || 4; const b = between(r, 1, 10 * l); return q(`${a}x + ${b} = ${a * x + b}. What is x?`, x, `First take ${b} from both sides.`, `${a}x = ${a * x + b} − ${b} = ${a * x}. Then x = ${a * x} ÷ ${a} = ${x}`); },
  },
  {
    id: 'area', title: 'Area', words: '(?:the )?areas?(?: of (?:shapes|rectangles?|triangles?))?|shetrafal|kshetrafal|क्षेत्रफल',
    points: ['Area is how much flat space a shape covers. We count it in squares, such as square centimetres (cm²).', 'Rectangle: length × width.', 'Triangle: base × height ÷ 2, because a triangle is half of a rectangle.', 'Circle: π × radius × radius, where π is about 3.14.'],
    simple: 'Cover a floor with tiles that are 1 metre on each side. The number of tiles is the area. 4 rows of 3 tiles are 12 tiles.', example: 'A triangle with base 6 cm and height 4 cm: 6 × 4 = 24, and 24 ÷ 2 = 12 cm².',
    make: (r, l) => { const a = between(r, 2, 6 * l) * 2; const b = between(r, 3, 8 * l); const t = r() < 0.5; return t ? q(`A triangle has base ${a} cm and height ${b} cm. What is its area in cm²?`, (a * b) / 2, 'Multiply them, then remember that a triangle is half a rectangle.', `${a} × ${b} ÷ 2 = ${(a * b) / 2} cm²`) : q(`A rectangle is ${a} cm long and ${b} cm wide. What is its area in cm²?`, a * b, 'Multiply the length by the width.', `${a} × ${b} = ${a * b} cm²`); },
  },
  {
    id: 'interest', title: 'Simple interest', words: 'simple interest|sadharan byaj|साधारण ब्याज',
    points: ['Interest is the extra money paid for using someone\'s money.', 'Simple interest is worked out only on the first amount, called the principal.', 'Interest = principal × rate × years ÷ 100.'],
    simple: 'You lend ₹100 at 5% a year. Each year you get ₹5 extra. After 3 years that is ₹15.', example: '₹2,000 at 6% for 2 years: 2000 × 6 × 2 ÷ 100 = ₹240.',
    make: (r, l) => { const p = between(r, 1, 10 * l) * 500; const t = between(r, 2, 3 + l); const i = between(r, 2, 10); return q(`What is the simple interest on ₹${p} at ${i}% a year for ${t} years?`, (p * i * t) / 100, 'Principal × rate × years ÷ 100.', `${p} × ${i} × ${t} ÷ 100 = ₹${show((p * i * t) / 100)}`); },
  },
  {
    id: 'compound', title: 'Compound interest', words: 'compound(?:ing)?(?: interest)?|chakravriddhi byaj|चक्रवृद्धि ब्याज|कंपाउंड इंटरेस्ट',
    points: ['With compound interest you also earn interest on the interest you already got.', 'Each year, multiply the money by (1 + rate ÷ 100).', 'Over many years this grows much faster than simple interest. It works for savings, and against you on a loan or a credit card.'],
    simple: 'Put in ₹100 at 10%. After one year you have ₹110. In the next year you get 10% of ₹110, which is ₹11, so you have ₹121. The extra ₹1 is interest on interest.', example: '₹1,000 at 10% for 3 years: 1100, then 1210, then ₹1,331.',
    make: (r, l) => { const p = between(r, 1, 5 * l) * 1000; const i = one(r, l === 1 ? [10] : [5, 10, 20]); return q(`₹${p} grows at ${i}% a year, compounded yearly. How much is it after 2 years?`, (p * (100 + i) ** 2) / 1e4, `After one year it is ₹${show((p * (100 + i)) / 100)}. Now find ${i}% of that.`, `Year 1: ₹${show((p * (100 + i)) / 100)}. Year 2: ₹${show((p * (100 + i) ** 2) / 1e4)}`); },
  },
  {
    id: 'profit', title: 'Profit and loss', words: 'profit(?: and loss)?|profit loss|labh(?: aur)? hani|लाभ(?: और)? हानि',
    points: ['Cost price is what you paid. Selling price is what you got.', 'Profit = selling price − cost price. If it is below zero, you made a loss.', 'Profit % = profit ÷ cost price × 100. It is always counted on the cost price.'],
    simple: 'You buy a toy for ₹50 and sell it for ₹60. You keep ₹10 extra. That is your profit.', example: 'Bought for ₹200, sold for ₹250: the profit is ₹50, and 50 ÷ 200 × 100 = 25%.',
    make: (r, l) => { const c = between(r, 1, 8 * l) * 100; const p = one(r, [10, 20, 25, 30, 50]); return q(`You buy something for ₹${c} and sell it for ₹${(c * (100 + p)) / 100}. What is your profit in percent?`, p, `Your profit is ₹${(c * p) / 100}. Compare it with the ₹${c} you paid.`, `Profit = ₹${(c * p) / 100}. ${(c * p) / 100} ÷ ${c} × 100 = ${p}%`); },
  },
  {
    id: 'speed', title: 'Speed, distance and time', words: 'speed(?:,? distance(?:,?(?: and)? time)?)?|speed and distance|gati|गति|चाल',
    points: ['Speed says how far something goes in a given time, such as 60 km in one hour.', 'Speed = distance ÷ time.', 'The same rule turned around: distance = speed × time, and time = distance ÷ speed.'],
    simple: 'A bus goes 40 km every hour. In 2 hours it goes 40 + 40 = 80 km.', example: 'A train covers 180 km in 3 hours: 180 ÷ 3 = 60 km per hour.',
    make: (r, l) => { const s = between(r, 4, 8 + 4 * l) * 5; const t = between(r, 2, 3 + l); const k = between(r, 1, l === 1 ? 2 : 3); return k === 1 ? q(`A car goes at ${s} km per hour for ${t} hours. How many km does it cover?`, s * t, 'Distance = speed × time.', `${s} × ${t} = ${s * t} km`) : k === 2 ? q(`A train covers ${s * t} km in ${t} hours. What is its speed in km per hour?`, s, 'Speed = distance ÷ time.', `${s * t} ÷ ${t} = ${s} km per hour`) : q(`How many hours does it take to cover ${s * t} km at ${s} km per hour?`, t, 'Time = distance ÷ speed.', `${s * t} ÷ ${s} = ${t} hours`); },
  },
  {
    id: 'order', title: 'Which sum to do first', words: 'order of operations|bodmas|pemdas|bidmas|बोडमास',
    points: ['When a sum has several signs, there is a fixed order, often called BODMAS.', 'First brackets, then powers, then × and ÷, and last + and −.', '× and ÷ are equal, so do them from left to right. The same goes for + and −.'],
    simple: '2 + 3 × 4: the × goes first, even though it comes later. 3 × 4 = 12, then 2 + 12 = 14, not 20.', example: '(2 + 3) × 4 − 6 ÷ 2: the bracket is 5. Then 5 × 4 = 20 and 6 ÷ 2 = 3. Last, 20 − 3 = 17.',
    make: (r, l) => { const a = between(r, 2, 9 * l); const b = between(r, 2, 9); const c = between(r, 2, 9); return l > 1 && r() < 0.5 ? q(`(${a} + ${b}) × ${c} = ?`, (a + b) * c, 'The bracket comes first.', `${a} + ${b} = ${a + b}, and ${a + b} × ${c} = ${(a + b) * c}`) : q(`${a} + ${b} × ${c} = ?`, a + b * c, 'Multiplying comes before adding.', `${b} × ${c} = ${b * c}, and ${a} + ${b * c} = ${a + b * c}`); },
  },
  {
    id: 'negative', title: 'Negative numbers', words: 'negative numbers?|integers|rinatmak sankhya|ऋणात्मक संख्या',
    points: ['Negative numbers are below zero, such as −5 degrees on a cold day.', 'Adding a negative number is the same as taking away: 7 + (−3) = 4.', 'Taking away a negative number is the same as adding: 7 − (−3) = 10.', 'When multiplying, two equal signs give plus, and two different signs give minus.'],
    simple: 'Think of a lift. Floor 0 is the ground. From floor 2, go down 5 floors and you are at −3, the third basement.', example: '−4 + 9: start at −4 and go up 9 steps. You land on 5.',
    make: (r, l) => { const a = between(r, 2, 6 * l); const b = between(r, 2, 6 * l); const k = between(r, 1, l === 1 ? 2 : 4); return k === 1 ? q(`−${a} + ${b} = ?`, b - a, `Start at −${a} and go up ${b} steps.`, `−${a} + ${b} = ${b - a}`) : k === 2 ? q(`${a} − ${a + b} = ?`, -b, 'You take away more than you have, so you end below zero.', `${a} − ${a + b} = ${-b}`) : k === 3 ? q(`${a} − (−${b}) = ?`, a + b, 'Taking away a negative number is the same as adding.', `${a} + ${b} = ${a + b}`) : q(`−${a} × ${b} = ?`, -a * b, 'Different signs give minus.', `−${a} × ${b} = ${-a * b}`); },
  },
  {
    id: 'powers', title: 'Powers and square roots', words: 'powers?|exponents?|squares?(?: and square roots?)?|square roots?|ghatank|varg(?:mool)?|घातांक|वर्गमूल|वर्ग',
    points: ['A power says how many times to multiply a number by itself. 2³ = 2 × 2 × 2 = 8.', 'A square is a number times itself: 5² = 25.', 'A square root goes back: √25 = 5, because 5 × 5 = 25.'],
    simple: 'Draw a square with 4 dots on each side. It has 4 × 4 = 16 dots. So 4 squared is 16, and the square root of 16 is 4.', example: '3⁴ = 3 × 3 × 3 × 3 = 9 × 9 = 81.',
    make: (r, l) => { const a = between(r, 2, 6 + 3 * l); return r() < 0.5 ? q(`What is ${a} squared?`, a * a, `Multiply ${a} by itself.`, `${a} × ${a} = ${a * a}`) : q(`What is the square root of ${a * a}?`, a, `Which number times itself makes ${a * a}?`, `${a} × ${a} = ${a * a}, so the root is ${a}`); },
  },
  {
    id: 'lcm', title: 'LCM and HCF', words: 'lcm(?: and hcf)?|hcf(?: and lcm)?|gcd|gcf|एलसीएम|एचसीएफ',
    points: ['HCF is the highest number that divides both numbers. For 12 and 18 it is 6.', 'LCM is the lowest number that both numbers divide. For 4 and 6 it is 12.', 'A quick check for two numbers: HCF × LCM = the two numbers multiplied.'],
    simple: 'One bus comes every 4 minutes, another every 6. They come together every 12 minutes. That is the LCM.', example: '8 and 12. Both can be divided by 4, so the HCF is 4. The LCM is 8 × 12 ÷ 4 = 24.',
    make: (r, l) => { const g = between(r, 2, 3 + l); const a = g * between(r, 2, 4 + l); let b = g * between(r, 2, 4 + l); if (a === b) b += g; const h = gcd(a, b); return r() < 0.5 ? q(`What is the HCF of ${a} and ${b}?`, h, 'Find the biggest number that divides both.', `${a} ÷ ${h} = ${a / h} and ${b} ÷ ${h} = ${b / h}, and nothing bigger divides both. The HCF is ${h}`) : q(`What is the LCM of ${a} and ${b}?`, (a * b) / h, `Count up in steps of ${Math.max(a, b)} until ${Math.min(a, b)} divides it.`, `The HCF is ${h}, and ${a} × ${b} ÷ ${h} = ${(a * b) / h}`); },
  },
  ...MORE,
];

// Reads "2/4", "0.5", "50%", "₹1,200", "x = 5", "it is 5 cm", "1 1/2" and Hindi digits. Gives null when there is not exactly one number.
export function readNumber(input) {
  const s = String(input).replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d)).replace(/[−–]/g, '-').replace(/(\d),(?=\d{2,3}(?:\D|$|,))/g, '$1').replace(/(?:cm|km|m)\s*(?:²|2|\^2)(?!\d)/gi, ' ');
  const found = s.match(/-?\s?\d+\s+\d+\s*\/\s*\d+|-?\s?\d+(?:\.\d+)?(?:\s*\/\s*\d+)?\s*%?/g) ?? [];
  if (found.length !== 1) return null;
  const t = found[0].trim();
  const minus = t.startsWith('-') ? -1 : 1;
  const mixed = /^-?\s?(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (mixed) return minus * (Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]));
  const [n, d = 1] = t.replace(/[-\s%]/g, '').split('/').map(Number);
  return d ? { value: (minus * n) / d, percent: t.endsWith('%') } : null;
}

export function numberRight(said, answer, ask = '') {
  const got = readNumber(said);
  if (got === null) return null;
  const right = worth(answer);
  const value = got.value ?? got;
  const near = (v) => Math.abs(v - right) <= (Number.isInteger(right) ? 1e-9 : Math.max(0.0051, Math.abs(right) * 1e-6));
  return near(value) || Boolean(got.percent && !/percent|%/.test(ask) && near(value / 100));
}

export const findMaths = (topic) => SKILLS.find((s) => new RegExp(`^(?:${s.words})$`, 'iu').test(topic)) ?? null;

// ---------- the person's own sums, step by step ----------

const num = (s) => (s === '' || s === '+' ? 1 : s === '-' ? -1 : Number(s));
// One side of an equation, such as "2x + 5 - x". Gives [how many x, the rest], or null.
function side(text) {
  const s = text.replace(/\s|\*/g, '').replace(/[−–]/g, '-');
  if (!s || s.replace(/[+-]?(?:\d+(?:\.\d+)?)?x|[+-]?\d+(?:\.\d+)?/g, '')) return null;
  let [x, c] = [0, 0];
  for (const m of s.match(/[+-]?(?:\d+(?:\.\d+)?)?x|[+-]?\d+(?:\.\d+)?/g)) if (m.endsWith('x')) x += num(m.slice(0, -1)); else c += Number(m);
  return [x, c];
}

export function solve(input) {
  const m = /^(?:(?:please |can you )?(?:solve|find x|find|work out|what is x(?: if| in| when)?|hal karo|हल करो)[:,]?\s*(?:for x[:,]?\s*)?(?:if |in |when )?)?([-+−\d.\s*]*[a-z]?[-+−\d.\s*a-z]*)=([-+−\d.\s*a-z]+?)(?:\s*(?:solve(?: karo)?|hal karo|find x))?[.?!]*$/i.exec(String(input).trim());
  const letter = m && [...new Set(`${m[1]}${m[2]}`.toLowerCase().match(/[a-z]/g) ?? [])];
  if (!m || letter.length !== 1) return null;
  const sides = [m[1], m[2]].map((s) => side(s.toLowerCase().replaceAll(letter[0], 'x')));
  if (!sides[0] || !sides[1]) return null;
  const [[a, b], [c, d]] = sides;
  const [x, k, r] = [letter[0], a - c, d - b];
  const plain = `${m[1].trim()} = ${m[2].trim()}`;
  if (!k) return r ? `${plain}\nThe ${x} parts cancel out and leave something untrue, so no number works.` : `${plain}\nBoth sides are always equal, so every number works.`;
  const answer = [r, k].every(Number.isInteger) ? show(fraction(r, k)) : show(r / k);
  return [plain, `Put every ${x} on one side and the plain numbers on the other: ${k === 1 ? '' : k === -1 ? '−' : show(k)}${x} = ${show(r)}`, k === 1 ? '' : `Divide both sides by ${show(k)}: ${x} = ${answer}`, k === 1 ? `So ${x} = ${answer}.` : ''].filter(Boolean).join('\n');
}

export function shape(input) {
  const t = String(input).toLowerCase().replace(/,/g, '');
  const m = /\b(area|perimeter|circumference)\b.*\b(circle|square|rectangle|triangle)\b/.exec(t);
  const n = (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (!m) return null;
  const [, want, what] = m;
  if (what === 'circle' && n.length === 1) {
    const r = /diameter/.test(t) ? n[0] / 2 : n[0];
    return want === 'area' ? `Area of a circle = π × radius × radius\nπ × ${show(r)} × ${show(r)} = about ${show(Math.PI * r * r)}` : `Around a circle = 2 × π × radius\n2 × π × ${show(r)} = about ${show(2 * Math.PI * r)}`;
  }
  if (what === 'square' && n.length === 1) return want === 'area' ? `Area of a square = side × side\n${n[0]} × ${n[0]} = ${show(n[0] ** 2)}` : `Around a square = 4 × side\n4 × ${n[0]} = ${show(4 * n[0])}`;
  if (what === 'rectangle' && n.length === 2) return want === 'area' ? `Area of a rectangle = length × width\n${n[0]} × ${n[1]} = ${show(n[0] * n[1])}` : `Around a rectangle = 2 × (length + width)\n2 × (${n[0]} + ${n[1]}) = ${show(2 * (n[0] + n[1]))}`;
  if (what === 'triangle' && n.length === 2 && want === 'area') return `Area of a triangle = base × height ÷ 2\n${n[0]} × ${n[1]} ÷ 2 = ${show((n[0] * n[1]) / 2)}`;
  return null;
}
