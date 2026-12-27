# How XO notices things

The person asked for an assistant as sharp as a good detective. XO does this with counting and rules on the device, not with a
language model. It never bluffs: every remark carries the evidence it rests on, and XO can say it when asked "how did you know?".

## Parts

- `core/observe.js` turns the saved history (permission log, messages, tasks, facts) into observations. It only reads.
  Each observation is `{ id, kind, text, because, ask }`: the remark, its evidence, and optionally one sentence the person could say next.
- `core/deduce.js` works out short or vague requests from what came before ("same for Vivek", "call her", "the usual", "what about Pune?").
  It returns the full request and one line saying what XO took it to mean, or an answer.
- `ui/notes.js` shows at most one remark above the message box, and the list in Memory.
- `core/agent.js` asks `deduce` after small talk (so help for someone in danger always comes first) and before the everyday rules.

## Rules

1. **Evidence or silence.** A habit needs 3 different days within a two-hour window, on at least 40% of days (60% for a single weekday), and half of
   all uses must fall in that window. Luck must explain it less than 1 time in 20 after counting everything that was tried, because someone who
   uses many apps often will hit the same hour by chance. In practice that takes about a week. A pair needs 3 days and 60% of the first one's days.
2. **A guess is called a guess.** Counts are stated as facts. A reason for them is marked "My guess".
3. **XO's own ideas are suggestions.** A remark holds a sentence, never an action. It runs only if the person taps it, and then exactly as if typed.
4. **The person's vague request is a command.** XO works it out and does it, and says how it read it. It asks only when nobody fits, or when
   two people were contacted within the same hour ("Who do you mean, Riya or Vivek?"). A name is then enough of an answer.
5. **Quiet.** One remark at a time, at most one unprompted every 3 hours, each at most once a day, and slow ones once a week.
   Closing a remark hides it for 30 days. "Stop noticing" or the switch in Memory turns all of it off.
6. **Discreet.** Requests about health, money, faith, love and the like are never used. Searches are mentioned only when the person asks what XO noticed.
7. **Private.** Nothing leaves the device. The report is not saved in the chat, so a brain such as Gemini never receives it.
8. **No tricks on the person.** XO does not flatter, pressure, or pretend to read minds.

## Limits

- It knows only what was done through XO on this device. The iPad, phone and laptop each learn separately until sync exists.
- It needs a few days of use before it has anything to say.
- It cannot read tone, faces or anything outside XO, and it does not make XO better at open conversation.
- The numbers in rule 1 were chosen by judgement and checked on made-up histories, not on a real person's.

Tests: `tests/insight.test.js` (rules), `tests/insight.e2e.test.js` (screens), and the INSIGHT rules in `tests/architecture.test.js`.
