# Books: XO reads a book of 1,000 pages and more

The person gives XO a file. XO reads all of it on the device, and then answers with the page, sums up chapters, teaches and asks questions.

## What it does, and what it does not

- "Read this book" opens the Books screen. It takes PDF, EPUB and text files.
- A question gets the passage that fits best, word for word, with its page and a button that opens the page with the passage marked.
- "Summarise chapter 3" gives key sentences from that chapter with their pages. "Quiz me on chapter 3" leaves out a name, year or key word from the book's own sentences. "Teach me chapter 3" goes in small steps. English, Hinglish and Hindi commands work.
- Everything shown is a quote. XO does not explain a book in its own words, compare ideas or write an essay about it. A free model small enough for a phone makes too many mistakes for that, and XO never makes up a fact.
- While a book is open, a plain question is answered from it only when XO is sure the book covers it. If XO has no answer at all, it offers "Look in the book".

## How a big book fits on a phone

1. `adapters/book-read.js` opens the file. PDFs are read by Mozilla's pdf.js, one page at a time, and only the needed parts of the file are taken from storage. So a file of several hundred MB does not fill the memory.
2. `core/book-text.js` turns the pages into clean text: running titles and page numbers go, cut words are joined, chapters are found from the file's own list or from the headings. The printed page number is used where there is one.
3. `adapters/book-store.js` keeps only the words, packed, in a database of its own: about 1 MB for 1,000 pages. It is saved every 50 pages, so reading can stop and go on. The file is not copied.
4. `core/book-search.js` makes an index when the book is opened. One book is in memory at a time.

An answer is found in three steps, and each works without the next:

1. The words of the question, with their endings, slips and rarity (a BM25 score over a few sentences and the page).
2. `core/meaning.js`: a table of word meanings that comes with XO (9 MB, made from potion-retrieval-32M, MIT licence, by `tools/make-meaning.py`).
3. `adapters/second-look.js`: a small open model (all-MiniLM-L6-v2, Apache licence, 25 MB, fetched once from Hugging Face) compares the question with the best 16 places. It only puts them in order. It is left out with data saver on, in private windows, and on a device that is too slow for it.

Scanned pages have no words in the file. When a fifth of the book or more is like that, each picture is read with Tesseract, which already comes with XO. English letters only.

## Privacy

The book, its words and the questions stay on the device. The books are not in the backup, but answers from them are part of the chat, which is. If the person added an extra brain, it gets one line instead of passages from a book. `tests/architecture.test.js` checks this.

## Measured

On the build machine, in Chrome, December 2026. Not on the person's own phone or iPad.

| Book | Pages | Reading | Kept on the device |
|---|---|---|---|
| Biology textbook, PDF | 1,084 | 4 s (12 s with the page slowed 6 times) | 0.9 MB |
| War and Peace, PDF | 1,530 | 11 s | 1.3 MB |
| War and Peace, EPUB | 1,983 (300 words each) | 5 s | 1.2 MB |
| PostgreSQL manual, PDF | 3,085 | 14 s | 2.3 MB |
| Scanned pages | 60 | 3.5 s a page, so about an hour for 1,000 | |

- The browser used up to 0.5 GB while reading, and up to 0.75 GB with scanned pages. It stays level: it is Chrome's own picture store, which is smaller on small devices.
- WebKit, the engine of Safari, reads the same files.
- Scans: 97% of the words right on clean pages, slightly turned and blurred on purpose.
- Finding the page, with 850 study questions that use the book's own words: right page first 87%, among four pages 96%.
- Harder: 36 plain questions written from general knowledge and kept aside, such as "how do seeds travel to new places": the right passage was shown for 25 (17 of 24 in the textbook, 8 of 12 in the novel). With the words alone it was 19. An answer takes 1 to 2 seconds.

## Known gaps

- About 3 in 10 plain questions still show a passage that does not answer. That is why the page is always there to check, and why "Google it" is beside it.
- Novels: "who is X" shows scenes with the person, not an introduction. A summary gives telling sentences, not the story.
- The meaning steps know English only. For a Hindi book, or a question in Hindi letters, the words themselves are used. Scans in Hindi are not read. Old Hindi fonts can come out as nonsense, and XO then says so.
- Books locked with a password or by a shop are not opened, and XO says why.
- pdf.js, the word table and Tesseract are kept after first use, and fetched again after XO gets a new version. The 25 MB model is kept across versions.
- Tables, formulas and drawings are not understood.
