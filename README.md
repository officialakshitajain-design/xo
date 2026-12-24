# XO

A free personal assistant that runs in the browser on each device. It asks before it acts.

- `app/` is the whole app. It needs no build step and no server beyond a plain file host with HTTPS.
- `laptop/` starts it on Windows.
- `android/` wraps the same `app/` in a small Android app. `android/build.sh` builds it.
- `npm install`, then `npm test` (rules and architecture), `npm run test:e2e` (real browser, needs Chrome),
  `npm run test:model -- path/to/model.gguf` (the on-device model).
- `node tests/webkit.check.js` runs it in WebKit, the engine behind Safari (Linux only, see the file).

## The Android app

It adds what a browser cannot do: open any installed app, notify at a set time with XO closed, set a Clock alarm, open the
dialler, use the phone's speech input, and open from the phone's assistant button or another app's Share menu.
`app/adapters/phone.js` is the only link to `Bridge.java`, and only the runner may use its `act`, so the permission card still
comes first. It never reads messages or contacts, presses buttons in other apps, sends or calls by itself.
A timed WhatsApp message becomes a notification: tapping it opens WhatsApp with the text ready, and the person presses Send.

`tests/android.test.js` checks the code. The app has not yet run on an Android phone or emulator.

## How well it understands

`tests/everyday.js` and `tests/everyday-fresh.js` hold everyday requests in English and Hinglish with the expected result, and
`tests/score.js` scores them. On the 58 fresh requests, before XO was changed for them, version 1's commands got 25 right.
Now: 36 with built-in commands, 54 with either on-device model. XO has since been adjusted using these requests, so new ones are
needed for the next fair comparison.

Known: in WebKitGTK the on-device model loads but does not answer. It is untested on a real iPad.

When any file in `app/` changes, raise `VERSION` in both `app/sw.js` and `app/core/version.js`, or devices keep the old copy. Open pages then reload by themselves once nothing is typed or waiting.

XO goes online only for the brain you choose and, after you allow it, for facts (Wikipedia) and weather (Open-Meteo, free for non-commercial use).
A second permission covers news (GDELT, Wikipedia), official warnings (India's SACHET, through a free mirror) and earthquakes (US Geological Survey). See `docs/news-and-warnings.md`.

"Always allow" exists only for actions that define `always` in `app/core/actions.js`: opening one named app, and setting reminders. Everything else asks every time, and an architecture test keeps it that way. Skills people teach are plain sentences (`app/core/skills.js`); each step goes through the same permission gate.

`app/core/tiny.js` is XO's own small brain, trained from scratch, for loose sentences the commands miss. It works offline and is loaded only when needed. When it is unsure, XO says so and always shows the card, even for something that is always allowed.
