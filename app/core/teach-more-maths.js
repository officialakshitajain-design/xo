// School maths beyond the basics: algebra, geometry, trigonometry, statistics, chance and calculus.
// Same shape as the skills in teach-maths.js. tests/maths.test.js solves the questions a second way.

const between = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const one = (r, list) => list[Math.floor(r() * list.length)];
const q = (ask, answer, hint, why) => ({ kind: 'number', ask, answer, hint, why });
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const part = (n, d) => { const g = gcd(n, d); return { n: n / g, d: d / g }; };
const said = (f) => (f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`);
const plus = (n, tail = '') => (n === 0 ? '' : `${n < 0 ? ' − ' : ' + '}${Math.abs(n) === 1 && tail ? '' : Math.abs(n)}${tail}`);
const lead = (n, tail) => `${n === 1 ? '' : n === -1 ? '−' : n < 0 ? `−${-n}` : n}${tail}`;
const signed = (n) => (n < 0 ? `(−${-n})` : `${n}`);
const TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [7, 24, 25], [20, 21, 29]];
const choose = (n, k) => { let v = 1; for (let i = 0; i < k; i += 1) v = (v * (n - i)) / (i + 1); return Math.round(v); };

export const MORE = [
  {
    id: 'simultaneous', title: 'Two equations together', words: 'simultaneous(?: linear)? equations?|(?:a )?(?:pair|system)s? of (?:linear )?equations?|linear equations in two variables|two equations|do samikaran|युगपत समीकरण',
    points: ['Two unknown numbers need two facts. Each fact is one equation.', 'Add or subtract the two equations so that one letter disappears.', 'Solve for the letter that is left. Then put it back into one equation to find the other.'],
    simple: '1 tea and 1 samosa cost ₹30. 1 tea and 2 samosas cost ₹45. The only change is one more samosa, so a samosa costs ₹15. Then a tea also costs ₹15.', example: 'x + y = 10 and x − y = 4. Add them: 2x = 14, so x = 7. Then y = 10 − 7 = 3.',
    make: (r, l) => { const x = between(r, 2, 6 + 3 * l); const y = between(r, 1, 5 + 2 * l); if (l === 1) return q(`x + y = ${x + y} and x − y = ${x - y}. What is x?`.replace('= -', '= −'), x, 'Add the two equations. The y disappears.', `Adding gives 2x = ${2 * x}, so x = ${x}. Then y = ${y}.`); const a = between(r, 2, 4); let b = between(r, 1, 3); if (b === a) b = 1; return q(`${lead(a, 'x')}${plus(b, 'y')} = ${a * x + b * y} and x + y = ${x + y}. What is x?`, x, b === 1 ? 'Subtract the second equation from the first. The y disappears.' : `Multiply the second equation by ${b}. Then subtract it from the first.`, b === 1 ? `Subtract: ${lead(a - 1, 'x')} = ${(a - 1) * x}, so x = ${x}.` : `${b} times the second is ${lead(b, 'x')}${plus(b, 'y')} = ${b * (x + y)}. Subtract: ${lead(a - b, 'x')} = ${(a - b) * x}, so x = ${x}.`); },
  },
  {
    id: 'quadratics', title: 'Quadratic equations', words: 'quadratics?(?: equations?)?|quadratic formula|dwighat samikaran|dvighat samikaran|द्विघात समीकरण',
    points: ['A quadratic equation has x² in it, such as x² − 5x + 6 = 0. It can have two answers.', 'Look for two numbers that multiply to the last number and add up to the middle one. For −5 and 6 these are −2 and −3, so (x − 2)(x − 3) = 0.', 'If a product is 0, one of its parts must be 0. So x = 2 or x = 3.', 'When no nice numbers exist, use x = (−b ± √(b² − 4ac)) ÷ 2a.'],
    simple: 'Which number times itself makes 9? 3 does, and so does −3. That is why a square can give two answers.', example: 'x² + x − 12 = 0. The numbers 4 and −3 multiply to −12 and add up to 1. So (x + 4)(x − 3) = 0, and x = −4 or x = 3.',
    make: (r, l) => { const a = between(r, 1, 4 + 2 * l); let b = between(r, l === 1 ? 1 : -4 * l, 4 + l); if (!b || b === a) b = a + 1; const [lo, hi] = [Math.min(a, b), Math.max(a, b)]; return q(`x²${plus(-(a + b), 'x')}${plus(a * b)} = 0. What is the bigger answer for x?`, hi, `Find two numbers that multiply to ${a * b < 0 ? `−${-a * b}` : a * b} and add up to ${a + b < 0 ? `−${-a - b}` : a + b}. Those are the answers.`, `(x${plus(-lo)})(x${plus(-hi)}) = 0, so x = ${lo < 0 ? `−${-lo}` : lo} or x = ${hi < 0 ? `−${-hi}` : hi}.`); },
  },
  {
    id: 'indices', title: 'Rules of powers', words: 'laws of (?:indices|exponents)|rules of (?:powers|exponents|indices)|exponent rules|indices|index laws|ghatank ke niyam|घातांक के नियम',
    points: ['Multiplying: add the powers. 2³ × 2⁴ = 2⁷.', 'Dividing: subtract the powers. 2⁷ ÷ 2⁴ = 2³.', 'A power of a power: multiply them. (2³)² = 2⁶.', 'Any number except 0 to the power 0 is 1. A minus power means "1 over": 2⁻³ = 1/8.'],
    simple: '2³ is 2 × 2 × 2 and 2² is 2 × 2. Put them side by side and you have five 2s, which is 2⁵.', example: '5⁶ × 5² ÷ 5⁵: 6 + 2 − 5 = 3, so it is 5³ = 125.',
    make: (r, l) => { const b = between(r, 2, 9); const m = between(r, 3, 4 + 3 * l); const n = between(r, 2, m - 1); const k = between(r, 1, 3); return k === 1 ? q(`${b}^${m} × ${b}^${n} = ${b}^n. What is n?`, m + n, 'When you multiply, add the powers.', `${m} + ${n} = ${m + n}`) : k === 2 ? q(`${b}^${m} ÷ ${b}^${n} = ${b}^n. What is n?`, m - n, 'When you divide, subtract the powers.', `${m} − ${n} = ${m - n}`) : q(`(${b}^${m})^${n} = ${b}^n. What is n?`, m * n, 'For a power of a power, multiply.', `${m} × ${n} = ${m * n}`); },
  },
  {
    id: 'logs', title: 'Logarithms', words: 'log(?:s|arithms?)?|laghuganak|लघुगणक',
    points: ['A logarithm asks "which power?". log₂ 8 = 3, because 2³ = 8.', 'log(a × b) = log a + log b.', 'log(a ÷ b) = log a − log b, and log(aⁿ) = n × log a.', 'ln is a logarithm too. Its base is the number e, about 2.718.'],
    simple: 'How many times must you double 1 to get 16? 2, 4, 8, 16: four times. So log₂ 16 = 4.', example: 'log₁₀ 1000 = 3, because 10 × 10 × 10 = 1000.',
    make: (r, l) => { const b = one(r, l === 1 ? [2, 10] : [2, 3, 5, 10]); const p = between(r, 2, b === 10 ? 6 : b === 2 ? 6 + l : 5); return q(`What is log base ${b} of ${b ** p}?`, p, `${b} to which power makes ${b ** p}?`, `${b}^${p} = ${b ** p}, so the answer is ${p}`); },
  },
  {
    id: 'pythagoras', title: 'Pythagoras', words: 'pythagoras(?:\'?s?)?(?: theorem)?|pythagorean(?: theorem)?|right(?:-| )angled triangles?|right triangles?|पाइथागोरस(?: प्रमेय)?|baudhayan(?: theorem)?',
    points: ['It works for triangles with a right angle, like the corner of a page.', 'The longest side, opposite the right angle, is the hypotenuse. Call it c.', 'a² + b² = c². To find c, add the squares and take the root. To find a short side, subtract instead.', 'Baudhayana wrote this rule down in India long before Pythagoras.'],
    simple: 'Walk 3 steps east and 4 steps north. The straight way back is 5 steps, because 9 + 16 = 25 and √25 = 5.', example: 'Short sides 6 and 8: 36 + 64 = 100, and √100 = 10.',
    make: (r, l) => { const [a, b, c] = one(r, TRIPLES.slice(0, 3 + 2 * (l - 1))); return r() < 0.6 || l === 1 ? q(`A right triangle has short sides ${a} cm and ${b} cm. How long is the longest side, in cm?`, c, `Square both, add them, then take the root.`, `${a * a} + ${b * b} = ${c * c}, and √${c * c} = ${c}`) : q(`The longest side of a right triangle is ${c} cm and one short side is ${a} cm. How long is the other side, in cm?`, b, 'This time subtract the squares.', `${c * c} − ${a * a} = ${b * b}, and √${b * b} = ${b}`); },
  },
  {
    id: 'trigonometry', title: 'Trigonometry', words: 'trigonometry|trigonometric ratios?|trig|sin(?:e)?,? cos(?:ine)?,?(?: and)? tan(?:gent)?|sine|cosine|tangent|trikonmiti|त्रिकोणमिति',
    points: ['In a right triangle, pick one of the other angles and call it θ.', 'sin θ = opposite ÷ hypotenuse. cos θ = adjacent ÷ hypotenuse. tan θ = opposite ÷ adjacent.', 'Learn these: sin 30° = 1/2, cos 60° = 1/2, tan 45° = 1, sin 90° = 1, sin 60° = √3/2.', 'Always: sin² θ + cos² θ = 1.'],
    simple: 'A ladder leans on a wall. sin of its angle tells how high it reaches, as a share of its length. At 30° a 10 m ladder reaches half its length: 5 m.', example: 'A kite string is 50 m long at 30° to the ground. Height = 50 × sin 30° = 50 × 1/2 = 25 m.',
    make: (r, l) => { const k = between(r, 1, l === 1 ? 2 : 4); if (k === 1) { const h = between(r, 2, 10 * l) * 2; return q(`A ladder ${h} m long makes 30° with the ground. How high does it reach, in metres?`, h / 2, 'Height = length × sin 30°, and sin 30° is 1/2.', `${h} × 1/2 = ${h / 2} m`); } if (k === 2) { const d = between(r, 5, 30 * l); return q(`From ${d} m away, the top of a tower is at 45° above the ground. How tall is the tower, in metres?`, d, 'tan 45° = height ÷ distance, and tan 45° is 1.', `Height = ${d} × 1 = ${d} m`); } const [a, b, c] = one(r, TRIPLES); return k === 3 ? q(`In a right triangle sin θ = ${a}/${c}. What is cos θ? Answer as a fraction.`, part(b, c), `The third side is √(${c}² − ${a}²).`, `√(${c * c} − ${a * a}) = ${b}, so cos θ = ${said(part(b, c))}`) : q(`In a right triangle sin θ = ${a}/${c}. What is tan θ? Answer as a fraction.`, part(a, b), `The third side is √(${c}² − ${a}²).`, `√(${c * c} − ${a * a}) = ${b}, so tan θ = ${said(part(a, b))}`); },
  },
  {
    id: 'circles', title: 'Circles', words: 'circles?|circumference|area of (?:a )?circles?|vritt?|वृत्त',
    points: ['The radius goes from the middle to the edge. The diameter goes all the way across, so it is twice the radius.', 'Around the edge: circumference = 2 × π × radius.', 'Inside: area = π × radius².', 'π is about 3.14, and 22/7 is close to it.'],
    simple: 'Put a string around any plate, then lay it across the plate. It fits a little more than 3 times. That number is π.', example: 'Radius 7 cm with π = 22/7: around it is 2 × 22/7 × 7 = 44 cm, and the area is 22/7 × 49 = 154 cm².',
    make: (r, l) => { const k = between(r, 1, 1 + l); const R = 7 * k; return r() < 0.5 ? q(`A circle has radius ${R} cm. How far is it around the edge, in cm? Use π = 22/7.`, 44 * k, 'Circumference = 2 × π × radius.', `2 × 22/7 × ${R} = ${44 * k} cm`) : q(`A circle has radius ${R} cm. What is its area in cm²? Use π = 22/7.`, 154 * k * k, 'Area = π × radius × radius.', `22/7 × ${R} × ${R} = ${154 * k * k} cm²`); },
  },
  {
    id: 'volume', title: 'Volume', words: 'volumes?(?: of (?:shapes|solids|cubes?|cylinders?|boxes))?|ay[a]?tan|aayatan|आयतन',
    points: ['Volume is how much space something fills. We count it in small cubes, such as cm³. 1000 cm³ is one litre.', 'Box: length × width × height.', 'Cylinder: π × radius² × height.', 'Cone: a third of the cylinder around it. Ball: 4/3 × π × radius³.'],
    simple: 'Fill a lunch box with sugar cubes. 5 along, 4 across and 3 high makes 5 × 4 × 3 = 60 cubes.', example: 'A tank is 2 m long, 1 m wide and 1.5 m high: 2 × 1 × 1.5 = 3 m³, which is 3000 litres.',
    make: (r, l) => { const [a, b, c] = [between(r, 2, 4 + 3 * l), between(r, 2, 4 + 2 * l), between(r, 2, 5 + 2 * l)]; if (l > 1 && r() < 0.5) { const k = between(r, 1, 2); return q(`A cylinder has radius ${7 * k} cm and height ${c} cm. What is its volume in cm³? Use π = 22/7.`, 154 * k * k * c, 'π × radius² × height.', `22/7 × ${7 * k} × ${7 * k} × ${c} = ${154 * k * k * c} cm³`); } return q(`A box is ${a} cm long, ${b} cm wide and ${c} cm high. What is its volume in cm³?`, a * b * c, 'Multiply all three.', `${a} × ${b} × ${c} = ${a * b * c} cm³`); },
  },
  {
    id: 'coordinates', title: 'Lines and slope', words: '(?:coordinate geometry|slopes?|gradient|straight lines?|lines and slopes?|equation of a line)|nirdeshank jyamiti|निर्देशांक ज्यामिति',
    points: ['A point has two numbers: how far right (x) and how far up (y).', 'Slope = how much y grows ÷ how much x grows.', 'A straight line is y = mx + c. Here m is the slope, and c is where it crosses the y line.', 'The distance between two points comes from Pythagoras.'],
    simple: 'A ramp that goes up 1 metre for every 2 metres forward has slope 1/2.', example: 'From (1, 2) to (4, 8): y grows by 6 and x grows by 3. The slope is 6 ÷ 3 = 2.',
    make: (r, l) => { const m = between(r, l === 1 ? 1 : -4, 3 + l) || 2; const a = between(r, 0, 4); const d = between(r, 1, 3 + l); const b = between(r, 0, 8); if (l > 1 && r() < 0.4) { const [p, s, h] = one(r, TRIPLES.slice(0, 5)); return q(`How far is it from the point (${a}, ${b}) to (${a + p}, ${b + s})?`, h, 'Use Pythagoras: how far right, and how far up?', `${p}² + ${s}² = ${h * h}, and √${h * h} = ${h}`); } return q(`A line goes through (${a}, ${b}) and (${a + d}, ${b + m * d}). What is its slope?`.replace(/, -/g, ', −'), m, 'Change in y ÷ change in x.', `${m * d < 0 ? `−${-m * d}` : m * d} ÷ ${d} = ${m < 0 ? `−${-m}` : m}`); },
  },
  {
    id: 'statistics', title: 'Median, mode and range', words: 'statistics|median(?:,? (?:and )?mode)?(?:,? (?:and )?range)?|mode|mean,? median,?(?: and)? mode|sankhyiki|सांख्यिकी|माध्यिका|बहुलक',
    points: ['Median: put the numbers in order and take the middle one. With two in the middle, take the number halfway between them.', 'Mode: the number that comes most often.', 'Range: the biggest minus the smallest.', 'One very big number pulls the average up, but it hardly moves the median. That is why incomes are often given as a median.'],
    simple: 'Five friends stand in order of height. The one in the middle has the median height.', example: '3, 9, 4, 4, 7 in order is 3, 4, 4, 7, 9. The median is 4, the mode is 4, and the range is 9 − 3 = 6.',
    make: (r, l) => { const n = l === 1 ? 5 : between(r, 5, 5 + l); const list = Array.from({ length: n }, () => between(r, 1, 15 * l)); const s = [...list].sort((a, b) => a - b); const mid = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; return r() < 0.7 ? q(`What is the median of ${list.join(', ')}?`, mid, `Put them in order first${n % 2 ? '' : '. There are two in the middle'}.`, `In order: ${s.join(', ')}. The middle is ${mid}.`) : q(`What is the range of ${list.join(', ')}?`, s.at(-1) - s[0], 'The biggest minus the smallest.', `${s.at(-1)} − ${s[0]} = ${s.at(-1) - s[0]}`); },
  },
  {
    id: 'probability', title: 'Probability', words: 'probability|chance|prayikta|प्रायिकता',
    points: ['Probability says how likely something is, from 0 (never) to 1 (always).', 'When all results are equally likely: results you want ÷ all results.', '"Not A" has probability 1 − A.', 'For two separate things that must both happen, multiply.'],
    simple: 'A bag has 3 red balls and 1 blue one. You pull one out without looking. 3 of the 4 balls are red, so the chance of red is 3/4.', example: 'Two dice, sum 7: there are 36 results, and 6 of them make 7. So 6/36 = 1/6.',
    make: (r, l) => { const a = between(r, 2, 4 + 2 * l); const b = between(r, 2, 4 + 2 * l); if (l > 1 && r() < 0.5) { const s = between(r, 3, 11); const g = 6 - Math.abs(7 - s); return q(`You roll two dice. What is the probability that the sum is ${s}? Answer as a fraction.`, part(g, 36), 'There are 36 results. Count the pairs that fit.', `${g} ${g === 1 ? 'pair makes' : 'pairs make'} ${s}: ${g}/36${gcd(g, 36) === 1 ? '' : ` = ${said(part(g, 36))}`}`); } return q(`A bag has ${a} red balls and ${b} blue balls. You take one without looking. What is the probability that it is red? Answer as a fraction.`, part(a, a + b), `There are ${a + b} balls in all.`, `${a}/${a + b}${a + b === part(a, a + b).d ? '' : ` = ${said(part(a, a + b))}`}`); },
  },
  {
    id: 'counting', title: 'Counting ways', words: 'permutations?(?: and combinations?)?|combinations?|counting ways|factorials?|kramchay|sanchay|क्रमचय|संचय',
    points: ['If one choice has 3 ways and the next has 4, together there are 3 × 4 = 12 ways.', 'n! means n × (n − 1) × … × 1. It counts the orders of n different things.', 'When the order matters, use permutations: n! ÷ (n − r)!.', 'When it does not, use combinations: divide that by r! as well.'],
    simple: '3 friends sit in a row. The first seat has 3 choices, the next 2, the last 1. 3 × 2 × 1 = 6 ways.', example: 'Choose 2 of 5 friends for a team. 5 × 4 = 20 ordered pairs, but each pair is counted twice, so 10.',
    make: (r, l) => { const n = between(r, 3, 4 + l); const m = between(r, 4, 5 + 2 * l); const k = between(r, 2, l === 1 ? 2 : 3); return r() < 0.4 ? q(`In how many ways can ${n} people stand in a line?`, choose(n, 0) * Array.from({ length: n }, (_, i) => i + 1).reduce((x, y) => x * y), `The first place has ${n} choices, the next has ${n - 1}, and so on.`, `${Array.from({ length: n }, (_, i) => n - i).join(' × ')} = ${Array.from({ length: n }, (_, i) => i + 1).reduce((x, y) => x * y)}`) : q(`In how many ways can you choose ${k} people from ${m}?`, choose(m, k), 'The order does not matter, so divide by the ways to order the chosen ones.', `${Array.from({ length: k }, (_, i) => m - i).join(' × ')} ÷ ${k === 2 ? 2 : 6} = ${choose(m, k)}`); },
  },
  {
    id: 'sequences', title: 'Number patterns', words: '(?:arithmetic |geometric )?(?:sequences?|progressions?|series)|number patterns?|a\\.?p\\.?(?: and g\\.?p\\.?)?|samantar shreni|समांतर श्रेढ़ी|समांतर श्रेणी',
    points: ['In an arithmetic progression (AP) you add the same number each time: 3, 7, 11, 15. Here the step is 4.', 'Term n = first + (n − 1) × step.', 'Sum of n terms = n ÷ 2 × (first + last).', 'In a geometric progression (GP) you multiply by the same number each time: 2, 6, 18.'],
    simple: 'You save ₹10 the first day and ₹5 more every day after. Day 1: 10, day 2: 15, day 3: 20. To reach day 7 you add ₹5 six times.', example: 'The 20th term of 3, 7, 11: 3 + 19 × 4 = 79.',
    make: (r, l) => { const a = between(r, 1, 5 * l); const d = between(r, 2, 3 + 2 * l); const n = between(r, 6, 10 * l); return l > 1 && r() < 0.4 ? q(`Add the first ${n} terms of ${a}, ${a + d}, ${a + 2 * d}, … What is the sum?`, (n * (2 * a + (n - 1) * d)) / 2, `Find term ${n} first. Then ${n} ÷ 2 × (first + last).`, `Term ${n} is ${a + (n - 1) * d}. ${n} ÷ 2 × (${a} + ${a + (n - 1) * d}) = ${(n * (2 * a + (n - 1) * d)) / 2}`) : q(`What is term number ${n} of ${a}, ${a + d}, ${a + 2 * d}, …?`, a + (n - 1) * d, `The step is ${d}. You add it ${n - 1} times.`, `${a} + ${n - 1} × ${d} = ${a + (n - 1) * d}`); },
  },
  {
    id: 'limits', title: 'Limits', words: 'limits?|seema|सीमा',
    points: ['A limit asks which number something gets close to, even if it never arrives.', 'First try to put the number in. If you get 0/0, simplify and try again.', 'For very large x, only the highest powers matter.'],
    simple: 'Walk half the way to a wall, then half of what is left, and so on. You never quite arrive, but the distance to the wall gets as close to 0 as you like.', example: '(x² − 9)/(x − 3) near x = 3 gives 0/0. But x² − 9 = (x − 3)(x + 3), so it is x + 3, which goes to 6.',
    make: (r, l) => { const a = between(r, 2, 4 + 3 * l); if (l > 1 && r() < 0.5) { const [m, n] = [between(r, 2, 9), between(r, 2, 5)]; return q(`What does (${m * n}x + ${a}) ÷ (${n}x − 1) get close to when x is very large?`, m, 'Only the parts with x matter in the end.', `${m * n}x ÷ ${n}x = ${m}`); } return q(`What is the limit of (x² − ${a * a}) ÷ (x − ${a}) as x goes to ${a}?`, 2 * a, `Split x² − ${a * a} into (x − ${a})(x + ${a}).`, `It is the same as x + ${a}, which goes to ${2 * a}.`); },
  },
  {
    id: 'derivatives', title: 'Derivatives', words: 'derivatives?|differentiation|differential calculus|calculus|differentiating|avkalan|अवकलन|कैलकुलस|डेरिवेटिव',
    points: ['A derivative says how fast something changes at one moment. It is the slope of the curve there.', 'The main rule: the derivative of xⁿ is n × xⁿ⁻¹. So x³ becomes 3x².', 'A number in front stays: 5x² becomes 10x. A number on its own becomes 0.', 'At the top or bottom of a curve the derivative is 0. That is how you find the highest and lowest points.'],
    simple: 'Your scooter\'s speedometer shows a derivative. It says how fast your distance is growing right now, not over the whole trip.', example: 'f(x) = x² + 3x. The derivative is 2x + 3. At x = 4 the slope is 11.',
    make: (r, l) => { const a = between(r, 1, 2 + l); const b = between(r, 1, 5 * l); const x = between(r, 1, 2 + l); const n = l === 1 ? 2 : between(r, 2, 3); const d = a * n * x ** (n - 1) + b; return q(`f(x) = ${lead(a, n === 2 ? 'x²' : 'x³')} + ${lead(b, 'x')}. What is the slope, f′(x), at x = ${x}?`, d, `${lead(a, n === 2 ? 'x²' : 'x³')} becomes ${a * n}${n === 2 ? 'x' : 'x²'}, and ${lead(b, 'x')} becomes ${b}.`, `f′(x) = ${a * n}${n === 2 ? 'x' : 'x²'} + ${b}. At x = ${x} that is ${a * n * x ** (n - 1)} + ${b} = ${d}`); },
  },
  {
    id: 'integrals', title: 'Integrals', words: 'integrals?|integration|integral calculus|integrating|samakalan|समाकलन|इंटीग्रेशन',
    points: ['An integral adds up endlessly many tiny pieces. It gives the area under a curve.', 'It undoes a derivative: the integral of xⁿ is xⁿ⁺¹ ÷ (n + 1), plus a constant C.', 'With limits, put in the top number, put in the bottom number, and subtract. The C disappears.'],
    simple: 'If you know your speed at every moment, adding up speed × a tiny bit of time gives how far you went. That adding up is an integral.', example: 'The area under y = 2x from 0 to 3: the integral is x², so 9 − 0 = 9. It is a triangle with base 3 and height 6, and half of 18 is 9.',
    make: (r, l) => { const a = between(r, 1, 2 + l); const top = between(r, 2, 2 + l); const low = l === 1 ? 0 : between(r, 0, top - 1); const b = l === 1 ? 0 : between(r, 0, 5); const v = a * (top ** 2 - low ** 2) + b * (top - low); return q(`What is the integral of ${2 * a}x${b ? ` + ${b}` : ''} from ${low} to ${top}?`, v, `The integral of ${2 * a}x is ${lead(a, 'x²')}${b ? `, and ${b} becomes ${lead(b, 'x')}` : ''}.`, `${lead(a, 'x²')}${b ? ` + ${lead(b, 'x')}` : ''} at ${top} is ${a * top * top + b * top}, and at ${low} it is ${a * low * low + b * low}. The difference is ${v}`); },
  },
];
