# XO

A free personal assistant that runs in the browser on each device. It does what it is told, straight away.

## Who decides

The person's own command is the go-ahead, so XO never adds a second button to it (their rule of 27 December 2026).
- Every action still passes one gate (`app/core/gate.js`). `asks` on an action in `app/core/actions.js` says when XO must ask first:
  deleting for good, a missing or passed detail, and a guess made by the small brain. An architecture test holds that list.
- An email waits a few seconds with an Undo button. Everything done is listed under "What XO did".
- XO never spends or moves money. Ads are switched off with `ADS_ON` in `app/core/ads.js`.
- XO never asks for a key. A Gemini key is an optional extra in Settings.
- Some taps belong to the browser or another app and cannot be removed: Send in WhatsApp, Save in Google Calendar when it is not
  connected, choosing a file, and the microphone. When a browser blocks a new window, the page opens in place of XO.

- `app/` is the whole app. It needs no build step and no server beyond a plain file host with HTTPS.
- `laptop/` starts it on Windows.
- `addon/` is the Chrome and Edge add-on that lets XO work in the laptop's browser. See `docs/browser.md`.
- `android/` wraps the same `app/` in a small Android app. `android/build.sh` builds it.
- `npm install`, then `npm test` (rules and architecture), `npm run test:e2e` (real browser, needs Chrome),
  `npm run test:model -- path/to/model.gguf` (the on-device model).
- `node tests/webkit.check.js` runs it in WebKit, the engine behind Safari (Linux only, see the file).

## The Android app

It adds what a browser cannot do: open any installed app, notify at a set time with XO closed, set a Clock alarm, open the
dialler, use the phone's speech input, and open from the phone's assistant button or another app's Share menu.
`app/adapters/phone.js` is the only link to `Bridge.java`, and only the runner may use its `act`, so everything still
passes the gate. It never reads messages or contacts, presses buttons in other apps, sends or calls by itself.
A timed WhatsApp message becomes a notification: tapping it opens WhatsApp with the text ready, and the person presses Send.

`tests/android.test.js` checks the code. The app has not yet run on an Android phone or emulator.

## Connected apps

Google Calendar and Gmail, straight from the browser with the person's own Google project in Personal mode. No server, no cost.
- Built-in commands only. Google requires AI-driven tools to use its MCP servers, which refuse web pages, so brains never see or use
  these connectors. Do not add their actions to `toolList()` or put what they read into the chat history.
- Reading is allowed by connecting. Adding and moving run when asked for, sending waits for Undo, and deleting asks once.
- To add an app: `core/connectors.js`, `core/connector-actions.js`, `core/connector-commands.js`, and one file in `adapters/`.
- `tests/connectors.e2e.test.js` uses a stand-in for Google. It has not yet run against a real Google account.

## Instagram and Meta ads

The Posts screen writes and checks captions, keeps a plan, shares to Instagram and works with the person's own ads. The design and
Meta's limits are in `docs/instagram-and-ads.md`. Everything about ads is switched off, because ads cost money. The code and its tests stay.
`plannedPosts(rows, from, to)` in `core/posts.js` lists planned posts from the rows of the `memory` table.
An optional script in the person's own Google account can post a reel at a set time (`app/poster.txt`, `docs/posting-script.md`). It is a prototype.
`tests/posts.e2e.test.js` uses a stand-in for Meta. It has not yet run against a real account.

## How well it understands

`tests/everyday.js` and `tests/everyday-fresh.js` hold everyday requests in English and Hinglish with the expected result, and
`tests/score.js` scores them. On the 58 fresh requests, before XO was changed for them, version 1's commands got 25 right.
Now: 36 with built-in commands, 54 with either on-device model. XO has since been adjusted using these requests, so new ones are
needed for the next fair comparison.

Known: in WebKitGTK the on-device model loads but does not answer. It is untested on a real iPad.

## What XO notices

XO counts habits and works out vague requests ("same for Vivek", "call her", "the usual") from the history on the device. Rules and limits are in `docs/insight.md`.
XO teaches: small steps, easier words, questions and fair marking, with no key. Sources, rules and limits are in `docs/teaching.md`.
XO reads whole books, also of 1,000 pages and more, on the device: answers with the page, chapter summaries and quizzes. See `docs/books.md`.

XO does maths exactly and checks its answers: algebra, calculus, interest, shapes, chance and short stories. Design, scores and limits are in `docs/maths.md`.

## Graphic design

The Edit screen also makes graphics from words and a photo, and checks finished ones. See `docs/graphic-design.md`.

## Video check

The Check tab also takes a finished video, says what to fix first, and can open XO's editor with the fixes filled in. See `docs/video-check.md`.
`tests/video-check.e2e.test.js` makes its own reels; its Gemini is a stand-in.

## Instagram profile check

XO reads a screenshot of any Instagram profile on the device and says what to fix first. See `docs/profile-check.md`. The profiles in
`tests/fixtures/profile-*.jpg` are made up.

## Pages and small apps

XO builds small web pages and apps on its Build screen, reached from the chat or from Edit. Fourteen ready-made ones work with no key and
no internet, and change by words. Anything else needs a brain that can write code, such as the free Gemini key. The code runs in a closed
frame with no internet and no access to XO, and endless code is stopped. See `docs/prototypes.md` for the design and its known gaps.

Pictures, videos with music, handwritten notes, logos and invented games are made on the device from a few words. See `docs/create.md`.
Voiceovers in English, Hindi and Hinglish are read on the device and saved as sound files. See `docs/voiceovers.md`. The voice files live on `gh-pages` in `voice/1/`, not here.
`tests/preview.e2e.test.js` tries to break out. `tests/prototypes.e2e.test.js` uses every ready-made one at three sizes; its Gemini is a stand-in.

## Photo and video editing

The Edit screen changes the colours of photos, makes videos and teaches editing apps. Everything runs on the device; media
leaves XO only through the `share_file` action, and originals are never changed.

- **Colour** (`core/look.js`): words ("warm and cinematic, a bit brighter"), ready looks, sliders or another picture's colours
  become one recipe, and the recipe becomes one 33-step colour table. The preview, photos and videos all use that table, so they
  match. Videos apply it on the graphics chip (`adapters/grade.js`), with the processor as a fallback. Saved looks are rows of
  type `look` in the memory table.
- **Photos** (`adapters/photo.js`): copies are limited to 4096 × 4096 pixels in total, because Safari on iPad has refused larger
  canvases. That is above the iPad's own 12-megapixel photos. Bigger photos come out smaller, and XO says so.
- **Video** (`adapters/video.js`, `core/timeline.js`, `core/mix.js`): clips are read, drawn and encoded one picture at a time, and
  sound is mixed in half-second blocks. The result goes to a private work file (`adapters/scratch.js`). Where the browser has no
  such file, it stays in memory and XO refuses videos over about 250 MB before starting. Output is at most full HD.
- **Lessons** (`core/lessons.js`): steps in our own words, each with its source. Add one only after reading its source.

Not tested yet: a real iPad or Android phone, HDR video, and HEIC photos. Colours are worked out in sRGB, so very strong colours in an
iPad's wide-colour photos may lose a little.

When any file in `app/` changes, raise `VERSION` in both `app/sw.js` and `app/core/version.js`, or devices keep the old copy. Open pages then reload by themselves once nothing is typed or waiting.

XO goes online only for the brain you choose and to look up facts (Wikipedia) and weather (Open-Meteo, free for non-commercial use).
It also gets news (GDELT, Wikipedia), official warnings (India's SACHET, through a free mirror) and earthquakes (US Geological Survey). Both are on from the start and can be switched off in Settings. See `docs/news-and-warnings.md`.

The website check sends the address it is given to Jina Reader. Speed is tested on Google's own free page, through a link. See `docs/website-check.md`.

Skills people teach are plain sentences (`app/core/skills.js`); each step goes through the same gate.

`app/core/hindi.js` turns long spoken sentences, in Hindi letters or Hinglish, into words the commands know. It keeps the person's own words for messages, titles and tasks. Add new phrases there, with a test in `tests/hindi.test.js`.

`app/core/tiny.js` is XO's own small brain, trained from scratch, for loose sentences the commands miss. It works offline and is loaded only when needed. When it is unsure about a message or a call, XO asks "Did you mean this?" first. An unsure search becomes a "Google it" button.
