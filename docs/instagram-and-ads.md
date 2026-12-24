# Instagram and Meta ads

Goal: write captions, plan posts, post to Instagram, and run small ads, for free, with no server. Checked against Meta's documentation on 24 December 2026.

## What Meta allows

| Wish | Possible for free? | What XO does |
| --- | --- | --- |
| Write a caption | Yes | The chosen brain writes it. Code checks length, hashtags and keyword. |
| Post a reel straight away | Yes, by Meta's documents | Uploads the file from the device, after the permission card. |
| Post a photo straight away | No. Meta fetches photos from a public web address | Opens the share sheet with the photo, and copies the caption. |
| Schedule a post with XO closed | Not through Meta's interface, which has no schedule setting | Opens Instagram's own free scheduler through the share sheet (up to 75 days ahead), or reminds at the time. |
| See ad results, make, start and stop ads | Yes, for the person's own ad account | Direct, with the person's own key. New ads are always paused. |

The person needs a Creator or Business account. Direct posting and ads also need it linked to a Facebook Page, their own Meta app, and a system user key. Own accounts need no app review.

## Parts

- `core/posts.js`: caption rules, `plannedPosts(rows, from, to)`, and the sentences for posts and ads.
- `core/ads.js`: money, reading campaigns, and the exact settings of a new ad.
- `core/meta-actions.js`: the six actions. All are `internal`, none has `always`.
- `adapters/meta.js`: the only code that talks to Meta. `read` is open to screens, `change` only to the runner.
- `ui/posts.js`: the Posts screen, which holds captions, the plan and ads. `ui/meta.js`: the setup.

A planned post is a row in the `memory` table with type `post`: `{ text, keyword, caption, when, state }`, where `state` is `planned`, `scheduled` or `posted`. So it is part of a backup. The file is chosen when posting and is never stored.

## Rules

1. Posting, and starting, stopping or changing an ad, show the permission card every time, with the exact caption or amount.
2. New ads are made paused. A new ad has one total budget and an end date, so the card can state the most it can spend. If making one fails half way, XO removes the paused pieces.
3. Before starting an ad or changing its budget, XO reads it again and stops if it differs from the card.
4. Start turns the campaign on last. If a step fails, XO pauses the campaign again.
5. If the internet drops while posting, XO checks with Instagram and never tries again by itself. If it cannot tell, it says so.
6. The key stays in this device's settings. It is never in a backup, an error message, a log or the code.
7. What XO reads from Meta is shown as plain text and never given to a brain. A brain sees only the topic, keyword and details typed for a caption.
8. Ads about jobs, housing, credit or politics need special settings, so XO sends the person to Ads Manager.

## Not proven yet

- Whether Meta's upload address accepts a browser. If not, nothing is posted, and XO points to the share button.
- Whether Meta asks for the person's app to be published before it can make ads.
- Any real account. The tests use a stand-in for Meta.
