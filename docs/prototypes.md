# Building small pages and apps

The person describes a small web page or app. XO builds it, shows it working, changes it when asked, and can save it as one file.
It has its own screen, **Build**, reached from the chat and from a button on the Edit screen.

## Where the code comes from

| Way | Needs | Good for |
|---|---|---|
| Ready-made | nothing, works offline | 14 kinds (`core/prototype-kinds.js`), filled in and changed by words or a form |
| A brain that writes code | the free Gemini key, or Ollama on the laptop | anything else that fits in one file |
| Pasted code | code from anywhere | trying out code from another AI |

XO's own small brain and the on-device model only sort requests. They cannot write code, and XO says so.
A ready-made prototype is a short list of facts (`{ kind, title, items, colour, ... }`), never code, so changes to it are exact and can be undone.
Once a brain or a person edits its code, it becomes plain code and the form goes away.

With a brain, XO asks for one complete HTML file, checks it, runs it, and sends any error back once by itself. After that the person decides,
because each try uses up the free limit. Only the request and the prototype's code are sent. What was typed *into* a prototype is never sent.

## Made code is not trusted

It may be wrong, or the words that led to it may have come from somewhere bad. So:

```
XO page  ->  preview.html (XO's, no script of its own)  ->  frame with sandbox="allow-scripts allow-forms"
```

- **Its own closed box.** Without `allow-same-origin` the frame has an origin of its own. It cannot read XO's page, chats, keys, sign-ins or storage.
- **No internet.** `preview.html` has the policy, and the frame inherits it: no requests, pictures, fonts, frames, workers or form posts to anywhere.
  XO's own policy (`frame-src 'self'`) stops the frame from going to another site. There is no switch to allow the internet.
- **Only checked scripts run.** Each script's fingerprint is in the frame's policy. Code cannot add more script, use `eval`, or use `onclick="..."` made later.
  `onclick` written in the page itself is turned into a normal listener first.
- **Endless code is stopped.** `adapters/prototype-code.js` reads the code with a real parser (acorn) and puts a check in every loop and function.
  More than about a second without a pause stops the prototype for good. XO also closes a frame that stops answering.
- **It can only send XO five plain messages**: ready, alive, an error text, its saved data, and stopped. XO shows errors as text, limits their number and size, and never acts on them.
- **It never starts by itself.** A prototype runs only after a tap, so one that freezes the page cannot do it again when XO reopens.
- **Android.** The phone link is visible to every frame in an Android web view. So the app now puts a one-time secret in XO's own page, and the phone ignores calls without it.

`localStorage` is not available in such a frame, so the frame gets a stand-in. XO keeps up to 200,000 characters for each prototype, separately.

Known gaps, found by the break-out tests:

- Code can tell the frame to go to another site. The move is always blocked and no request is sent, but Chrome has by then looked up the site's name
  and opened an empty connection. So hostile code could leak a few letters, only of what was typed into that same prototype.
- A few single built-in steps cannot be interrupted, such as a badly made text pattern. In browsers that keep the frame in XO's own process,
  those can freeze XO until it is closed. Nothing is lost, and the prototype does not start by itself afterwards.

## Saving

"Save or share" goes through the permission card (`share_file`) and gives one `.html` file. It carries the same no-internet policy, but links in it work.
Apple's Files app shows such a file without running it, so on the iPad the place to use a prototype is XO itself.

## Limits

One file, no server, no accounts, no payments, no data shared between people. Google does not publish exact free limits; they are shown in AI Studio.
