# Voiceovers: the design

Asked for by the owner (29 December 2026): "can it create voiceovers". The result has to be a sound file for reels, because the
browser's own speech can only be heard, not saved. It must be free, need no key, and work on the Redmi and the iPad with the laptop off.

## What it does
- Reads a script in English, Hindi, or Hinglish in either alphabet, in ten ready-made voices, at four speeds, with or without XO's own music.
- Gives an M4A (a WAV where the browser cannot make M4A), a full-quality WAV, or a plain video for apps that only take sound from a video.
- "Make a voiceover: ..." starts at once. "Make a voiceover" alone reads the script XO wrote last. "About coffee" writes a script first.
- XO's own videos can speak their words: "make a video about Diwali with a voiceover". Every shot lasts as long as its words.

## Parts
```
words → core/voice-words.js → ui/create.js (Voice tab)
script → core/spoken.js (what is said; numbers and short forms in words) → core/hinglish.js (Hindi words in Hindi letters)
       → adapters/voice.js (files, once) → adapters/voice-worker.js (Supertonic 3) → core/narration.js (gaps, loudness, music)
       → adapters/sound-file.js, or core/story.js fitToVoice() → adapters/film.js
```

## Choices
- **Supertonic 3** (Supertone, 2026). It was the only model found that has Hindi and English in one voice, reads plain text without a
  separate pronunciation program, runs without a graphics chip, and may be used in public posts. Kokoro has a Hindi grade of C from its
  own makers and needs such a program. Meta's MMS and Coqui's XTTS are not for commercial use. The larger Indian models need a graphics card.
- **Licence**: the code is MIT, the voices are Open RAIL-M. Posts and paid work are allowed. The maker claims no rights in the sound. The use
  rules include saying that the voice is machine-made, not pretending to be a real person, and no medical advice. XO shows the first one
  beside every voiceover. LICENSE.txt and NOTICE.txt must stay beside the voice files.
- **No copying of anyone's voice.** Only the ten ready-made voices are included, and there is no way to add one.
- **129 MB instead of 400.** `tools/voice_files.py` stores the text and estimator parts in whole numbers. The vocoder was ruined by that (its
  sound no longer matched at all), so it is only kept at half precision.
- **Hinglish needs Hindi letters.** The voice read "Aaj ki video mein" typed in English letters badly, and the same line in Hindi letters
  with English words left in English well. `core/hinglish.js` decides word by word, using the whole sentence.
- **Numbers become words** before reading. Left as digits, "₹1,499" in Hindi came out as noise.

## Results, 29 December 2026
Measured by a speech recogniser (Whisper large-v3-turbo) and a sound-quality model (DNSMOS). No person has judged the voices yet.

| | English | Hindi | Hindi with English words |
|---|---|---|---|
| Letters heard wrong, 10 voices, one short script each | 0% | 2 to 9% | 4 to 7% |

Part of the Hindi figure is the recogniser's own spelling. A sound such as थ is sometimes heard as ठ. Woman 1 (F3) and Man 1 (M4) were best over all three.
Hinglish to Hindi letters, on 1,500 unseen Wikipedia sentences: 86% of words exactly as written, 92% the same sound.

## Releasing
The voice files are not in this repository. They go into `voice/1/` on the `gh-pages` branch, next to the app, and must stay there when
the app is copied over. `core/voices.js` holds the fingerprint of each file. New files need a new folder number and a new `STORE` name.
`node tests/voice.check.js FOLDER` reads two lines with the real voice.

## Limits
- Only English and Hindi. XO says so for other alphabets.
- Not tried on a real Redmi, iPad or in the Android app. A phone will be slower than the test computer. The first use needs 129 MB of internet.
- Names it does not know are spelled out by rule, so an unusual one can sound off. Writing it the way it sounds helps.
- The voice cannot act, laugh or sing on request. "Say it another way" gives a different reading.
