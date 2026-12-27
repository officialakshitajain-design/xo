# Create: pictures, videos, handwritten notes, logos and new games

Asked for by the owner: try creating an image, an illustration, a video, a prototype, a unique game and handwritten notes, "in every angle". On version 24, 2 of 45 such requests gave a real result.

## What it does
- **Picture.** Words in English, Hinglish or Hindi become a flat illustration: a place, a time of day, the weather and up to seven kinds of things. It changes by words ("make it night", "add two birds").
- **Video.** A few shots of those drawings, or the person's photos, with words and music. MP4, 1080 × 1920, 30 pictures a second where the device can; otherwise WebM.
- **Notes.** Facts on a subject, written on lined paper in a hand, one PDF or pictures. Facts are whole sentences from Wikipedia with the source on every page, or the person's own words.
- **Logo.** Six simple ideas from a name and a drawing or letters.
- **New game.** One of 7 ways to move and 2 of 14 twists, with the things the person named. 164 pairs are allowed; `tests/games.test.js` plays each of them. XO says that it combines rules it knows. It does not write free code.
- **Small tools.** 12 more on the Build screen, such as a calculator and tic tac toe.

## Choices
- **Everything is made on the device**, free, with no AI model. Models that paint are 2 to 13 GB, too heavy for a phone, and the free services need a key or a sign-in.
- **It says what it cannot do**: no realistic pictures, no filmed scenes, no copy of ludo or chess. What it could not draw is named under the picture.
- **Only the subject of the notes goes out**, to Wikipedia, and only when look-ups are on.
- **Nothing starts with a second button.** Asking in the chat is the go-ahead.

## Parts
```
words → core/create-words.js → ui/create.js
picture: core/things.js, core/scene.js → adapters/scene.js (drawings: vendor/art.js)
video:   core/story.js, core/tune.js → adapters/film.js
notes:   adapters/lookup.js article(), core/article.js, core/hand.js → adapters/hand.js
logo:    core/logo.js → adapters/logo.js
game:    core/game-ideas.js → core/game-engine.js inside core/prototype-games.js → Build screen
tools:   core/prototype-tools.js → Build screen
```
`createGame` is written into the finished game with `toString()`, so it may use nothing outside itself.
`lookup.article({ topic, hi, simple })` also serves lessons. `createCreate({ lesson })` takes a function that gives `{ title, points, example, source }` or null, which is tried before Wikipedia.

## Drawings and hands
Fluent Emoji flat (MIT, `vendor/art-LICENCE.txt`), rebuilt with `tools/art.mjs`. Caveat and Kalam (both OFL, licences in `fonts/`).

## Limits
- About 190 drawings. People have no chosen face, clothes or pose beyond a few.
- Things stand next to each other. Nobody rides, holds or eats anything, except a book, and XO says so.
- Hindi letters are joined, so each Hindi word is drawn whole and looks a little more even than the English hand.
- Not tried on a real Redmi or iPad. Hindi Wikipedia was tested with a stand-in only.
