# How XO teaches

A person says "teach me fractions" and learns by small steps, questions and corrections. It works with no key and no brain.
XO's own small brain only sorts sentences, so it never explains or marks anything. Everything taught comes from one of three places:

| Source | Where | Internet | How sure |
|---|---|---|---|
| Maths skills | `core/teach-maths.js`, `core/teach-more-maths.js` | no | Questions are made and marked by exact arithmetic, so practice never ends and marking is exact |
| Checked lessons, first words in German, French and Spanish, and 24 English words | `core/teach-lessons.js` | no | Written and read through by hand: steps, a simpler telling, an example, questions with set answers |
| Any other topic | Wikipedia, through `lookup.article` | yes | Its own sentences with the source shown; questions blank out one word or number of them |

## Flow

```
"teach me X" -> readTeach -> find the lesson -> step 1 -> (next | simpler | example) -> questions -> marks -> what to go over again
```

- `core/teach.js` holds the lesson: where the person is, what was asked, what they got wrong. It only reads and answers. It opens and sends nothing.
- `core/agent.js` asks it twice. First, before other commands, for an answer or a word such as "next" while a lesson is open.
  Later, after everything else had its turn, for a new lesson. So "teach me captions in CapCut" still gives XO's editing lesson.
- Until `lookup.article` exists, `ui/main.js` uses the short `lookup.fact`, one sentence for each step.
- The state is one plain object, saved on the device, so a lesson goes on after XO is closed.

## Rules

1. **Never make up a fact.** No source, no lesson: XO says so and offers a search.
2. **Mark fairly.** Maths takes any equal form (1/2, 0.5, 2/4, 50%). Word answers ignore capitals, small typing slips and extra words.
   When XO can only compare with the lesson's own words, it says that.
3. **Two tries.** The first wrong answer gets a hint, the second the full working. Missed questions come back at the end.
4. **A command stays a command.** During a question, "open YouTube" opens YouTube, and the lesson waits. Someone in danger is always answered first.
5. **Easier is really easier.** "I don't understand" gives other words, not the same ones again. If there are none, XO says so.
6. Lessons are in English. "Hindi mein samjhao" gives the main idea in Hinglish for the checked lessons.

## Limits

- It cannot discuss freely, judge an essay, correct grammar, or answer every "why". It then says so and offers a search.
- Practical skills such as cooking or guitar need to be seen, so XO offers a video search.
- The checked lessons were written by the same author as their tests, and no teacher has gone through them.
