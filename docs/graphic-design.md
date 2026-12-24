# Graphic design

Two parts of the Edit screen. **Design** turns the person's words, and a photo if they have one, into finished graphics.
**Check** measures a finished graphic and says what to change and why. Everything runs on the device; pictures leave XO only
through the `share_file` permission card.

## Why layouts and not a model

A small model that places words freely makes pages that look nearly right, which is what cheap looks like. So people's words go
into eight compositions with fixed rules, and a layout that does not suit the words returns nothing instead of squeezing them in.

```
words ─ core/design-words.js ─┐
                              ├─ core/design.js ─ core/design-layouts.js ─ a scene (plain data) ─ adapters/graphic.js ─ picture
photo ─ core/picture.js ──────┘        │              uses design-type, design-styles, design-shapes
                                 checkScene: drops any design that breaks a rule
```

- **Words** (`design-words.js`): a sentence or lines become headline, supporting line, details, action and name. Nothing is invented
  and nothing is cut silently (`tooLong`).
- **Type** (`design-type.js`): sizes and line breaks come from the measured ink of each line, so Hindi vowel signs never touch the
  line above and left edges line up by eye. Hindi is never letter-spaced or put in capitals.
- **Colours** (`design-styles.js`): ten palettes chosen by hand, plus two made from the photo's own main colour. A test checks contrast.
- **Photos** (`picture.js`): finds the subject (the person can move it), lifts dark photos, never stretches one more than 1.9 times,
  and offers two-ink printing, which is the default for very small photos and for blurred ones with another fault. Words on a photo get as much shade as the pixels under them need.
- **Rules every design passes** (`checkScene`): contrast 4.5 to 1 (3 for large words), nothing under 30 pixels on a 1080-wide page,
  60-pixel edges, no touching words, and one thing clearly largest.
- **Story**: words stay out of the top 260 and bottom 340 pixels, where Instagram draws its own buttons.

To add a layout: a function in `design-layouts.js`, its name in `LAYOUTS`, and its colours in `SUITS` in `design.js`. Then look at it
with one word, a long text, Hindi, a list, and a poor photo. Passing the rules is not the same as looking good.

## Check

`core/design-review.js` works from pixels only. It splits the picture into patches of one colour, joins patches that sit like letters
into lines, and measures size, contrast, edges, alignment, hierarchy, empty space and number of colours. It does not read words and
does not judge taste, and the screen says so.

On 59 graphics made by XO itself, where the place of every line is known, it found all 346 lines and marked 1 or 2 places that were
not words. On 15 pages made with ordinary web fonts, most with a planted fault, it named the fault each time. It was adjusted on these
same pictures, so expect it to do worse on new ones, above all with words on busy photos, script fonts and outlined letters.

## Fonts

Anek, Newsreader, Rozha One and Tiro Devanagari Hindi, all under the SIL Open Font Licence, which allows bundling and commercial
use. The licences are in `app/fonts/`. `fonts/build.py` makes the small files (about 550 KB together). Other scripts use the device's font.

## Not tested or not built

A real iPad or Android phone. Not built: several slides at once, cut-out subjects, the person's own fonts or logo, moving words by hand.
