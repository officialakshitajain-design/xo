# News, history and warnings: the design

## What it must do
Tell the person the news, what happened on this day, and which official warnings name their district.
Never predict a danger, and never let a failed check look like "all clear".

## Sources (all free, no key, no server of ours)
| What | Source | What leaves the device |
|---|---|---|
| Indian headlines | GDELT (free for any use with credit; one request per 5 seconds) | the topic, only if one was asked for |
| World headlines, most read, on this day | Wikipedia | nothing about the person |
| Official warnings: rain, flood, cyclone, heat, fog, lightning | SACHET, run by India's National Disaster Management Authority. Its feed says "public domain" | nothing: XO takes the whole list and picks on the device |
| Earthquakes that already happened | US Geological Survey, world list | nothing: XO measures the distance on the device |

SACHET does not let a web page read it directly. Inside XO the list comes through a free mirror,
`india-disaster-alerts-api.vercel.app`, run by one volunteer. XO refuses a copy older than 30 minutes and says so.
The alerts for when XO is closed (below) read SACHET itself.

## Rules
1. A failed or old check says "I don't know", in words, on every screen that shows warnings.
2. An empty list says "none listed", never "safe".
3. A warning that does not say exactly where it applies is shown if it could be in the person's state.
   In December 2026, over a third of SACHET warnings gave no district codes, so matching on codes alone would miss them.
4. Every item shows its source and time.
5. News text is only ever shown as text. It is not saved in the chat history, so no brain ever reads it, and it cannot start an action.
6. The district is a setting on the device. It is not in backups or in this repository.

## When XO is closed
| Way | Result |
|---|---|
| iPad web app checking in the background | Not possible: Safari has no periodic background sync, and push needs something that sends it |
| GitHub's free timer | Rejected: a public project that asks for a run every 15 minutes got gaps of 4 to 14 hours in December 2026, and many warnings last 3 hours |
| A small script in the person's own Google account | Chosen: free, private, runs about every 15 minutes, notifies through Google Calendar and email on every device |

`core/warnings.js` holds the matching rules. The script is that same file plus `watcher.txt`, so both follow one set of rules.
The script reports when it cannot reach SACHET for 2 hours, and sends a weekly "still watching" email.
It is an extra. The phone's own government emergency alerts stay on.

## The daily newspaper
- One page, "The XO Daily": official warnings, the person's plans, weather, headlines, world news, most read, this day in history.
- XO cannot make it while closed. The public part is made on the first open of the day and kept for that day. Warnings and plans are read fresh each time the page opens.
- Plans come from this device only: tasks (with a date, or a date in their words), and the reminders and timed messages the person allowed.
  A pasted schedule becomes dated tasks after the person has checked the dates. The page says that changes in other apps do not show.
- The Google script can email the public part every morning. Plans are never put in it.
