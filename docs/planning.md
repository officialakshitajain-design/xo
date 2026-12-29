# How XO plans a day or a week

A person says what needs doing. XO finds the free time, gives each thing a time, and saves it at once, with Undo after.
It works by fixed rules on the device, with no brain, no key and no cost. It also works before Google Calendar is connected.

```
"plan my day: gym 1 hour, edit reel 2 hours, dentist at 5 pm"
  -> core/plan-words.js   what to plan, for which days, how long, by when
  -> core/plan-agent.js   what is already fixed: calendar events, timed tasks, reminders
  -> core/planner.js      fits everything into the free time, or says what did not fit
  -> ui/planner.js        saves it, shows it, changes one thing, Undo
```

## Where things live

| | Google Calendar connected | Not connected |
|---|---|---|
| Busy times come from | calendar events, plus timed tasks XO did not put there | timed tasks and reminders XO knows about, and XO says it cannot see the calendar |
| The plan is saved in | Tasks with a time, and as events in Google Calendar | Tasks with a time |

Tasks with a time also show in the newspaper, so no new screen or menu item is needed.
"What is my plan for today" (or tomorrow, or this week) reads them back in the chat, from `core/agent.js`. It never makes a new plan.

## Rules

1. **The command is the go-ahead.** The plan is saved without another question. Undo takes out exactly what this plan added.
2. **Never move or delete what the person made.** XO only plans around it. The one action that changes the calendar, `calendar_plan`,
   can remove an event only if that event carries XO's own mark.
3. **Say what did not fit** and why. Never squeeze, hide or drop something quietly. A clash is named.
4. **If the calendar cannot be read, nothing is planned.** A plan over a hidden meeting is worse than none.
5. **What is read from Google stays on the screen.** It never goes to a brain, the saved chat or a backup. No brain can start `calendar_plan`.
6. **Safe to repeat.** XO chooses the event ids, so trying again after a dropped connection cannot add anything twice.

## How things are fitted

- The day runs from 9 am to 9 pm unless the person says other hours ("from 10 to 6"). Lunch, 1 to 2 pm, is used only if there is no other room.
- Order: things with a set time, urgent ones, ones with a deadline, ones limited to a part of the day, then the order they were said in.
- There are at least 10 minutes between things, and starts fall on a quarter hour. Nothing is planned in the past.
- Over several days, each thing goes to the lightest day. "Gym 3 times" is spread over different days.
- Something of 90 minutes or more that has no single gap is split into parts of at least 30 minutes.
- A length that was not said is guessed, and marked as a guess.
- All-day events, such as birthdays, do not block the day, but XO shows them.

## Limits

XO plans only when asked. It does not watch the calendar, so a meeting added later does not move the plan. Say "plan my day again" for that:
XO then moves only the things it had planned itself. Without Google Calendar there is no alert at the planned time.
Ticking off or deleting a planned task in Tasks does not remove its event from Google Calendar. "Undo the plan" does.
