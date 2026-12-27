# Posting a reel at a set time, with every device off

Status: prototype, tested only with stand-ins for Google and Meta. Optional. XO works without it.

## Why a script

XO is a web page, and Meta's upload address refuses web pages. Meta's interface also has no schedule setting. A small Google Apps Script in the person's own Google account can do both jobs for free: it keeps the reel, waits, and posts it.

| Limit | Value | Effect |
| --- | --- | --- |
| Google: data in one request | 50 MB | XO accepts reels up to 45 MB |
| Google: one run | 6 minutes | One post is prepared at a time |
| Google: timed runs a day | 90 minutes | The timer exists only while a post is waiting, and runs every 5 minutes |
| Google: saved settings | 500 KB | At most 20 posts waiting |
| Meta: a prepared upload | Expires after 24 hours | Upload starts 20 minutes before the time |

**Photos are not possible.** Meta fetches photos from a public web address. Google Drive links are reported to fail, and Facebook's own photo links are not a documented way. Photos keep using Instagram's own scheduler.

## How it goes

1. The person chooses a reel in Posts. XO makes a fingerprint (SHA-256) of the file.
2. The chat shows the account, caption, time, file name and a preview above it. It asks only when the time is too soon or too far away.
3. XO sends the reel to the script in pieces. The script stores it in the person's Google Drive and compares size and fingerprint. Only then does the post count as scheduled.
4. Twenty minutes before the time, the script checks the fingerprint again and uploads the reel to Meta.
5. At the time, usually within 5 minutes, it publishes, emails the person and deletes the file from Drive.

The person can cancel from Posts until publishing starts. The script looks for a cancel immediately before it publishes.

## What can go wrong

- **More than 3 hours late:** it does not post. It emails the person.
- **The answer is lost while publishing:** it asks Meta once what happened. If that is unclear, it says so and never tries again. So it cannot post twice by itself.
- **The stored file changed:** it does not post.
- **An unfinished upload** is deleted after a day.

## The key, plainly

The script holds a Meta key in its Script properties, inside the person's Google account. XO never sees this key.

- **It can:** post to that Instagram account in the person's name, and read its posts and linked Page.
- **It cannot:** spend on ads, read private messages or change the password, as long as only the four listed permissions are ticked. XO asks for a separate key from the ads key for this reason.
- **Who can use it:** anyone who can open the script or the person's Google account.
- **To stop it:** delete the system user in Meta Business settings, and delete the script.

The web address of the script is open to anyone who has it, because XO cannot sign in to it. So each request must carry a 256-bit pairing code, made on the device. Someone with both the address and the code could schedule a post. The code is kept in XO's settings, outside backups, and in the script. Neither is in the public repository.

Google access asked for: files the script itself made in Drive, outside requests, its own timer, and email to the person. It cannot see other Drive files or read email.

## Parts

- `app/poster.txt` and `app/poster-manifest.txt`: the script and its settings, copied by the person.
- `adapters/poster.js`: talks to the script. `post_schedule` and `post_cancel` are only for the runner.
- `ui/poster.js`: setup, and the list of waiting posts.

## Not proven yet

- Whether Google's web app answers XO from a real browser as developers report.
- Whether Meta accepts the upload from Google's servers with a real account.
- Real timing on a free Google account.
