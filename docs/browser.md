# XO in your browser

XO's web page cannot touch other tabs. A small add-on for Chrome or Edge on the laptop (`addon/`) does that part.

```
You type in XO  ->  core/browse.js turns it into steps  ->  permission card  ->  runner
   ->  adapters/browser.js  ->  add-on: background.js (guard) + rules.js (rules)  ->  hands.js in the page
```

The add-on is the last guard. It checks every step itself, so a mistake in XO's page, a fooled brain or a tricky website cannot skip a rule.

## Rules

- **No access at the start.** Each site is allowed one by one, in the add-on's window and again in the browser's own question. Tabs on other sites stay hidden: XO does not even see their address.
- **One Allow starts a task**, and shows the exact steps. Reading, scrolling, typing, ordinary links, menus and searches then run by themselves.
- **Everything else asks again**, with the button's words and what would be sent. XO asks about any button it cannot prove harmless, rather than keeping a list of dangerous ones. If the page changes while you decide, nothing is pressed.
- **Never:** passwords, codes, card numbers, pressing "Pay" or "Transfer", sign-in pages, or bank, payment and trading sites. XO stops at any page that asks for card details.
- **Stop** is on the page, in XO's chat and behind the toolbar button. Closing XO also stops it. The page has an orange frame and the toolbar button says ON while XO works.
- **Page text is never an instruction.** Built-in commands do not interpret it. With a brain it is marked as untrusted, the brain gets no memory or chat, going to a second site asks you, and a "no" ends the task.
- **Nothing is kept.** What a page says is shown in the chat but not saved or passed on later. The add-on stores nothing and has no server.

## What works with which brain

| Task | Brain needed |
| --- | --- |
| Open a site, press, type, choose, search, go back, read a page, list and switch tabs | None |
| Test a website: broken pages and pictures, code errors, slow pages, missing titles and labels | None |
| "In my browser, find …", summarise a page | Gemini or Ollama. Page text goes to Google with Gemini, so Gmail, Docs, Drive and Calendar are closed to it |

XO's own small brain cannot do open tasks.

## Limits

- Laptop only. Chrome on Android and iPad has no add-ons (checked December 2026). Safari on iPad needs a paid Apple developer account. Firefox on Android could take a separate version later.
- Load unpacked is free. Updates are by hand: download again, replace the folder, press the reload arrow on the add-on.
- It works on the main page only, not inside embedded frames. A few sites ignore presses that do not come from a real mouse.
- A website test follows links on up to 12 pages, at laptop size. It does not press buttons or send forms.
- Deciding what a button does from its words is a careful guess. That is why the default is to ask.

## Tests

`npm test` covers the rules. `npm run test:e2e` runs the real add-on in Chromium on made-up sites. Not covered: the browser's own "allow this site" question, which a test cannot press, real websites, and a real Gemini key.
