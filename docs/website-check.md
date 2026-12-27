# Website check: the design

## What it must do
The person gives a web address. XO says in plain words what holds that page back on Google, on phones and for people with
disabilities, most important first, with fixes ready to paste. XO never changes a site, and never promises a place on Google.

## Parts
| File | Job | May it go online? |
|---|---|---|
| `core/site.js` | Understands the request, checks the address, reads robots.txt rules | no |
| `core/audit.js` | Turns facts about a page into findings and fixes | no |
| `adapters/site.js` | Gets the page and the speed test, turns HTML into plain facts | yes, two places only |
| `adapters/speed.js` | Puts Google's test result into plain words | no |
| `ui/site.js` | The question for a missing address, the report and the optional key in Settings | no |

## Sources
A web app cannot read other websites itself: browsers block it. So XO uses:

| What | Source | Limits (checked 24 December 2026) | What leaves the device |
|---|---|---|---|
| The page, robots.txt, sitemap | Jina Reader | Free, no key, 20 requests a minute; a check uses 2 or 3 | the address |
| Speed, colours, tap targets | Google PageSpeed Insights (Lighthouse) | XO links to Google's own free test. Measuring inside XO needs a key, which it never asks for | the address and the key |
| The page's code, pasted by hand | nobody | Works offline and for private pages | nothing |

Jina's README calls the free service fit for production, but its legal page only describes use with a key and says older terms may be out of
date since Elastic bought it. It may stop or change. Pasting the code keeps working without it.

Seen live: without a key, Jina does not run a page's scripts, and it sometimes refuses shared or data-centre networks. XO says so in both
cases, and does not judge parts it could not see.

Tried live on 24 December 2026 through XO in Chrome: XO's own page (drawn by scripts), nodejs.org, and a refused connection.
Google's test with a real key has not been tried. Its result format was checked with a real Lighthouse 13.9 result.

## Rules
1. Only the address the person named is sent. XO asks only when it is missing.
2. Only public addresses. Local names, bare IP addresses and links with a password in them are refused.
3. A page's words are untrusted. They are read with `DOMParser`, which runs nothing, and shown only as text. They are never saved in the chat,
   never given to a brain, and cannot start an action. Text put into a fix is escaped.
4. Nothing is invented. There is no XO score, no search volume and no ranking. The only score shown is Google's own.
   Whatever could not be checked is listed as not checked, never as fine.
5. A robot check, an error page or an empty page is reported as "could not read", never audited as if it were the site.
6. Drafts use only the page's own words and the phrase the person typed. Blanks are marked `[LIKE THIS]`.
7. No tricks: no bought links, hidden text or repeated keywords.

## What the levels mean
- **Stops Google**: the page cannot appear in Google while this is so.
- **Important**: likely to cost visitors, or shuts some people out.
- **Small**: worth doing after the rest.

The advice follows Google's own guide: no word-count target, no meta keywords, and heading order is not a ranking matter.
XO does not suggest FAQ markup for looks, because Google stopped showing it in May 2026.
