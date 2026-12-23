# XO

A free personal assistant that runs in the browser on each device. It asks before it acts.

- `app/` is the whole app. It needs no build step and no server beyond a plain file host with HTTPS.
- `laptop/` starts it on Windows.
- `npm install`, then `npm test` (rules and architecture), `npm run test:e2e` (real browser, needs Chrome),
  `npm run test:model -- path/to/model.gguf` (the on-device model).
- `node tests/webkit.check.js` runs it in WebKit, the engine behind Safari (Linux only, see the file).

## How well it understands

`tests/everyday.js` and `tests/everyday-fresh.js` hold everyday requests in English and Hinglish with the expected result, and
`tests/score.js` scores them. On the 58 fresh requests, before XO was changed for them, version 1's commands got 25 right.
Now: 36 with built-in commands, 54 with either on-device model. XO has since been adjusted using these requests, so new ones are
needed for the next fair comparison.

Known: in WebKitGTK the on-device model loads but does not answer. It is untested on a real iPad.

When any file in `app/` changes, raise `VERSION` in `app/sw.js`, or devices keep the old copy.
