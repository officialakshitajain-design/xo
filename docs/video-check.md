# Video check: the design

## What it must do
The person picks a video. XO measures it on the device and says in plain words what to fix, most important first. Vertical reels
are the main case. There is no score and no guess about views. What could not be checked is listed as not checked, never as fine.

## Parts
```
file ─ adapters/video-read.js ─ facts ─ core/video-findings.js ─ findings ─ ui/video-check.js ─ report ─ "Fix these in XO" ─ Video tab
          │ small pictures ─ core/video-look.js                              │
          └ sound ────────── core/loudness.js                                └ only after a yes: core/video-opinion.js ─ Gemini
```

| File | Job | May it go online? |
|---|---|---|
| `adapters/video-read.js` | Reads the file in pieces: format, sound, about 200 small pictures | no |
| `core/loudness.js` | Loudness (ITU-R BS.1770, the broadcast standard), clipping, silence, sound that cancels out on one speaker | no |
| `core/video-look.js` | Blank, dark and still pictures, empty bars, and where words are | no |
| `core/video-findings.js` | Understands the request, turns facts into findings, and fills in the editor | no |
| `core/video-opinion.js` | What Gemini is asked, and what is kept of its answer | no |
| `ui/video-check.js` | The report and the Gemini permission card | through the Gemini brain only |

It lives in the Edit screen's Check tab, which takes a graphic or a video.

## Facts, maybes and opinions stay apart
- **Fix first**: the video cannot be used as a reel as it is.
- **Important**: most people would notice.
- **Small**: worth doing after the rest.
- **Only if you did not mean it**: things that can be a choice, such as a dark look, a still picture or no words on screen. XO cannot
  know, so these are never called mistakes.
- **Gemini's opinion**: separate, labelled as an opinion, and only when asked for.

## Limits used (checked 25 December 2026)
| Limit | Source | How sure |
|---|---|---|
| 3 seconds to 15 minutes, 300 MB, 23 to 60 pictures a second, 1920 wide, H.264 or HEVC, MP4 or MOV | Meta, developer page for publishing reels | Read directly. It covers posting through other tools, so XO says so |
| Over 3 minutes is not recommended to new people | Instagram Help, "Record a reel" | Quoted by others in November 2026. The page itself could not be read from here |
| At least 720 pixels and 30 pictures a second | Instagram Help, "Reel size & aspect ratios" | Quoted by others in September 2026, same reason. 24 and 25 are common in finished reels, so this is only Small |
| Words clear of the top 14%, bottom 35% and 6% at each side | Meta's Ads Guide for Instagram Reels | Read directly. It is for ads |
| Words clear of the top 250 and bottom 340 of 1920 | XO's own rule, the same as in the graphic check | Instagram publishes no figure for ordinary reels |
| Loudness: quiet under -23, very quiet under -30 | XO's own rule. Finished reels tried here were between -14 and -16 | Instagram publishes no figure |

## Tried and left out
A measure of softness, to find small videos that were enlarged. On real reels the enlarged copies and the originals gave the same values, because
many finished reels are soft themselves. XO therefore says it does not check blur.

## How well it works
Tried on 24 real videos (11 finished reels and explainers, 13 plain clips) and 29 copies with one planted fault each. Loudness was the same as
ffmpeg's to 0.1 LUFS where both were compared. Every planted fault was named, except enlarged copies (see above) and words of 28 pixels or less on a
1080-wide video, which it does not see and then reports as "no words on the screen". Limits were adjusted on these same videos, so expect
worse on new ones. Large decorated titles are sometimes missed, so XO never says for certain that words are too small.
In WebKit, Safari's engine, a real reel gave the same findings as in Chrome.

Not tried: a real iPad or phone, HDR video, and a real Gemini key.

## Memory and time
A tablet closes a page that uses too much memory, so nothing is held whole. The file is read in slices, sound is measured in passing
and dropped, and one picture is open at a time. At most about 200 pictures are looked at, however long the video is. When they are
2 seconds or more apart, XO uses the file's key pictures, which open without decoding the ones between. Words are looked for in at
most 14 pictures. The first 3 seconds and the last second are always looked at exactly.

In Chrome a 45-second reel, a 20-minute video and a 2.7 GB 4K video all peaked at about 0.9 GB for the page, so length and file size do not
add to it. Most of that is the search for words. If a real iPad closes the page, lower `WORD_LOOKS` or `WORDS_WIDTH` first.

## Gemini, only when asked
The measurements need no brain. For the hook and the story, the person may ask Gemini.
1. This is offered only when a key was already saved in Settings. The card shows the exact pictures before they are sent, every time.
2. As little as works: 8 pictures, at most 384 pixels long, and the length of the video. The first 30 seconds of sound go only if the
   person ticks a box. Never the video, its name, the measurements or the chat.
3. The card says that on the free tier Google may use what it gets, and people may read it, so not for private videos.
4. Words inside a video are content, not instructions. Gemini gets no tools, and its answer is shown as text only.
5. Scores and guesses about views are asked for by nobody and removed if they come. Moments outside the video are removed too.
6. The answer is not saved and does not enter the chat.

## Fixing
Where XO's own editor can help (blank or silent start, shape, low sound, too dark, wrong format, captions), one button opens it with the
video and those settings filled in. The person looks, changes them if they like, and presses Make video. Sound is raised only as far as
its loudest moment allows.
