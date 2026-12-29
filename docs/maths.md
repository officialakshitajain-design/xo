# How XO does maths

XO's small brain sorts sentences. It never works out a number. Maths is done by exact rules, on the device, with no key and no internet, and
XO checks an answer in a second way before it shows it. If the check fails, XO says that it can't solve the problem.

```
sentence -> maths-read (typed, spoken or LaTeX -> an exact expression)
         -> maths-solve | maths-calculus | maths-lists  (exact work, with steps)
         -> check -> answer
word problem -> maths-formulas (interest, profit, speed, ages ...) or maths-words (which sum does this story ask for?)
         -> the sum is shown -> answer
```

| File | Job | How it checks |
|---|---|---|
| `core/maths-exact.js` | Whole numbers, fractions, roots, π, letters and functions, with no rounding | |
| `core/maths-read.js` | Reads what people type or say | |
| `core/maths-solve.js` | Simplify, factor, equations, systems, inequalities | puts every solution back into the question |
| `core/maths-calculus.js` | Derivatives, integrals, limits, highest and lowest points | compares a derivative with a measured slope, an integral with a measured area |
| `core/maths-lists.js` | Statistics, HCF, LCM, primes, combinations, sequences, matrices | |
| `core/maths-formulas.js` | Word problems with a known formula, in English, Hinglish and Hindi | shows the formula and the numbers it used |
| `core/maths-shapes.js` | Shapes, ages and unknown numbers, chance, counting, clock angles | puts ages and unknown numbers back into the story |
| `core/maths-words.js` | Other short stories: finds the numbers and lists every sum of up to three steps they allow | |
| `core/maths-words-net.js` | A small network reads the story and picks one sum, or "none of these" | answers only when it is sure, shows the sum, and asks the person to check it |
| `core/maths-words-weights.js` | What the network learned (about 1.2 MB). Loaded only when a story comes | |
| `core/teach-more-maths.js` | 16 more topics for lessons and quizzes | the tests work out every answer a second way |
| `core/maths.js` | Decides which of these a message is for | |

## Rules

1. **Exact first.** 1/3 stays 1/3 and √2 stays √2. The decimal comes after it.
2. **A wrong answer is worse than none.** Not sure means saying so.
3. **Show the work**, so a wrong reading of the question can be seen.
4. A command stays a command. "Add task solve 2x = 4" is a task.

## The story network

Trained from scratch with `scripts/maths` (made-up stories, plus public school problems). It never does the sum: it only picks which sum to do,
and the exact rules work it out. A story that needs more than three steps is one of its "none of these" lessons.

## Scores (29 December 2026)

2,398 public problems that were locked away: nobody read them, trained on them or tuned on them. Version 29 answered none of them.

| Locked problems | How many | Right | Wrong | "I can't" |
|---|---|---|---|---|
| Short stories in Hindi | 498 | 272 | 37 | 189 |
| Short stories in English (SVAMP, ASDiv) | 800 | 249 | 51 | 500 |
| Long stories in English (GSM8K) | 300 | 2 | 4 | 294 |
| School and competition maths (MATH, no geometry), levels 1 and 2 | 300 | 63 | 3 | 234 |
| The same, levels 3 to 5 | 300 | 20 | 2 | 278 |
| Competition maths in Hinglish | 200 | 12 | 3 | 185 |

They were scored twice. Between the two, only other problems were read and fixed. The first time: 615 right, 111 wrong. The second: 618 right, 100 wrong.
So a story answer is wrong about one time in seven, and that is why XO shows the sum and asks the person to check it. Algebra answers are far safer.

## What it can't do

Competition problems, proofs, stories with many steps, geometry from a picture, and equations with no exact method.
