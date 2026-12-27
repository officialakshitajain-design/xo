# Instagram profile check

"Audit @name on instagram", "mera insta profile check karo" or "audit any insta profile" opens a card in the chat. The person takes a screenshot of
the profile and chooses it. XO reads it on the device and shows what to fix first, what is fine and what it could not check.

## Why a screenshot

- Instagram's terms do not allow collecting pages automatically, and its pages refuse other websites. So XO never opens or reads them by itself.
- Meta's official way (Business Discovery) works only for a person with their own Creator or Business account and a Meta key, and only for other
  Creator or Business profiles. If that key is already in Settings, XO uses it and needs no picture. It is optional, and XO does not ask for it.

## Parts

- `core/profile.js`: the sentences, turning words and their places into a profile, and the rules. No imports.
- `adapters/read-words.js`: Tesseract 7 (Apache licence) with its English data, in `vendor/`, 6.9 MB. It loads on first use and is then kept for offline use.
- `ui/profile.js`: the card and the report. Every value read can be corrected, and the report changes at once.
- `read.profile` in `adapters/meta.js`: the optional way. It only reads.

The picture is never sent or kept. The chat saves only the username and how many things were found, so no brain sees the bio.

## Rules and where they come from

| Rule | Source |
| --- | --- |
| Username and name matter most in search, keywords and place in the bio, keywords in captions | Instagram, "Breaking Down How Instagram Search Works" (25 August 2021) |
| Only public accounts are recommended | Instagram for Creators, recommendations and eligibility |
| Bio 150 characters, at most 7,500 followed | Metricool's list of limits, December 2026. Instagram's own help pages could not be read from here |
| 5 hashtags | `docs/instagram-and-ads.md` |
| 9 posts, 30 days of silence, 21-day breaks, 40 characters, "tell visitors what to do" | XO's own judgement, not a rule of Instagram |

No score, no grade and no promise about growth. With Meta's data, posts are compared only with the same profile's own posts.
What was not seen is listed as not checked. An empty box on the typed form counts as unknown, not as missing.

## Known limits

- It reads English letters and numbers. Hindi and other scripts, fancy letters and emoji are skipped or misread, so correct the bio by hand.
- It does not judge the photo, covers, highlights or grid, and a screenshot does not show reach or likes.
- Tested on four made-up profiles in the layouts of the Android app, the website and the person's own profile, light and dark, in Chrome and in
  WebKit. Not yet on a real screenshot, iPad or Redmi, nor with a real Meta key.
