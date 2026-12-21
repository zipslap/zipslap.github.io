# Text Atlas

Running log. Newest entry first; format in `README.md`.

## 2026-12-21 — the part that is not the picture

Ricky reviewed the reading surface and asked for a redesign: a contents page
that is not a list of canto numbers, a character graph with the weight of an
Obsidian vault, labels that appear when you want them, and far less thrown at
a reader at once. Rather than start drawing, the day went on finding out how
much of the existing pages was drawing at all. Not much of it was.

So the codebase now has three layers instead of two. `engine/` turns a file
into a verified edition; a new `view/` turns an edition into the answers a
view needs — the shape a book's map gives it, where something appears across
the whole work, who is tied to whom, what a selection lights up, how much to
show at a given zoom, where the window sits over the scene, and where every
node goes; `src/` turns those answers into pixels and is the only layer that
knows a colour. Nothing in `view/` imports React, touches the DOM or measures
text, so all of it is tested in milliseconds with no browser: 64 new tests,
512 in all, plus the 78 end-to-end.

Three real bugs fell out of the move. The zoom floor could be computed above
the ceiling, so a scene smaller than its window was held at a magnification
larger than the stated maximum. Three recorded relationships with one
character drew three spokes with the same name on them. And a delivery
snapshot shared the array it was made from, so an old snapshot quietly caught
up with the new one behind the caller's back.

Alongside it, the first prototypes: two pages, three sharply different
variants each — the contents page as the descent itself, as the 1867
edition's own index of arguments, and as a semantic zoom from six regions to
every line; the characters as a pannable vault of 88 people, as a spine laid
on the poem's own order so no layout can lie about sequence, and as a
repaired version of today's ego graph. They are vanilla JavaScript, canvas
and SVG, not a line of React, and they run on exactly the same core as the
application — which is the proof the boundary holds. Every word of their data
is copied out of the built edition, so nothing in them is a mock-up.

Then Ricky asked the right question — does the extraction actually contain
everything the redesign needs — and the audit found six things it did not.
The reading window was the worst: how much of a long section is drawn, how it
slides rather than swells, and that a stanza is never cut in half, all inside
a 724-line component. Also out: marking a quiz and scoring an attempt, a
reader's marks checked against the edition with *waiting* held apart from
*adrift*, which aids a book carries and which depths a passage was written
at, whether a label fits where it wants to go, which findings still stand,
and the library list with its fallback and its polling. 573 unit tests in 38
files now, every core module covered.

Then the proof, because the claim is worth nothing unspoken: a second reader
written against the core alone and drawn in a terminal — no React, no
stylesheet, no canvas, no DOM. It imports node:fs and the core and nothing
else, and prints the library, the contents as the book arranges them, a
window of lines, 152 nodes after a settled force layout, and where each idea
falls. `npm run test:all` runs it, so a browser dependency in the core stops
the suite instead of being found during the redesign.

Map: detail + points + loc updated / picture unchanged (the published reader
is still the truest picture of the shipped thing) / notes

## 2026-12-20 (later) — the second copy is now something a reader can see

The morning's comparison lived in the repository and nowhere else: the app went
on saying only that the text matches the file. That is fixed. Each book's record
moved to `content/defaults/second-copy/<id>.json`, one file a work, each naming
the source file it was made from; a build carries in the record whose SHA-256 is
the hash of the file it actually read, and nothing else — a title match would be
a guess, and the guess would be an assurance about a text nobody compared.

The library card now states three claims where it stated two: the text proved
against the file, the structure measured, and an independent edition agreeing or
not. The source-checks page carries the whole record — the second copy's address
and digest, what each edition marks, what was matched and at what level, what
was set aside on both sides, every heading that was not compared and why, and
every difference with the words of each side. Where nothing has been compared,
which is every imported book, the page says so in as many words: a file with a
chapter missing would pass every other check on it.

A carried claim can rot where nobody touches it, so a 19th build check holds the
record to four things: it must name this file, describe this reading, match its
own differences (no "whole and in order" over a recorded difference), and
account for every heading the second copy sets — matched, empty, outside the
text, or recorded as beginning nothing here. For the shipped Inferno that is
38 = 34 + 3 + 1, and the identity holds for all fourteen works. One end-to-end
test writes a record for a file it invents, so the view of a book an independent
edition *disagrees* with is exercised too; no shipped book differs from its
second copy, and that is the case most worth getting right.

Map: detail + points + loc rewritten / new picture (the source-checks page,
showing the independent-copy section) / `loc` 21,213 tracked `.ts`/`.tsx` lines

## 2026-12-20 — a second copy of every book, and what it found

The project's own check could never answer the question a reader actually asks.
It proves that the text on screen is the text of the file — every line of the
file on screen, every line on screen in the file, character for character — and
a file missing its fourteenth chapter passes that perfectly. Today each book is
compared with *another edition of itself*: the archive's HTML edition, made from
the same master by a different path, which marks its own chapters in markup
rather than in the shape of a line. `npm run second-copy` fetches it, matches
the pieces by the words they open with — headings can't do it, since one edition
sets a chapter heading as an engraving and another numbers twelve chapter Is —
and then compares the words of each piece with the words of the other.

Of fourteen works (the thirteen-book gate plus the Inferno edition that ships):
five came in whole and in order, three more hold every word in a different
arrangement, and six differ in a way the record names. **The edition that ships
is one of the five** — 34 cantos, every heading accounted for, every word the
same word as an independent rendering of Longfellow's translation. That
sentence could not be written yesterday.

It found a real fault on its first run: the archive's older closing line, `End
of Project Gutenberg's <title>, by <author>`, was being read as the last line of
the hundredth canto of the Commedia. Fixed, with tests, and the thirteen-book
gate still reads 13 of 13. It also found things in the files themselves —
Alice's two editions differ by one word (`attempts` against `attempt`), War and
Peace by one (`bulff` against `buff`), and Pride and Prejudice's plain text
carries a stray typesetting macro in two chapters. Which edition is right is not
this project's to settle, and it doesn't pretend to.

What is deliberately not done: the application doesn't show any of this yet. A
reader is told the text matches the file, and is not yet told that an
independent edition agrees. That is the next piece of work.

Earlier today, in the same repo: every derived entity and relation now carries a
warrant saying where the claim comes from and how well the evidence holds it
(an 18th check fails a build where one doesn't), and the Bible's atlas was
rebuilt on the file's own 66 divisions, with a published names authority
deciding person from place instead of word-frequency — which had been filing
`Amen` and `Woe` as people.

Map: detail + points + loc rewritten / picture unchanged (18 Dec shot still
shows the current state; today's work is deliberately invisible in the
interface) / `loc` recounted as tracked `.ts`/`.tsx` lines, 20,534

## 2026-12-18 — blocks I to L: every book in the corpus now reads correctly

Four blocks of structural work, and the corpus gate went from 8 of 13 books read
correctly to **13 of 13**. The question all four answer is the same one: what
shape does a book say it has, and can the engine read that shape off the file
without being told?

**I, a division inside a division.** War and Peace is 365 chapters inside
fifteen books and two epilogues; the Commedia is a hundred cantos across three
canticles; Hamlet is twenty scenes inside five acts. All three used to arrive
flat, or broken. A division now holds divisions, on stated evidence — the
numbering starts over and a heading of its own stands at every place where it
does — and the rule is written as the exact lines found, refused outright if it
matches one line more than the divisions it was built from.

**J, headings that stand beside each other, and ones that went missing.**
Frankenstein is four letters and then twenty-four chapters; the Odyssey two
prefaces and then twenty-four books. Separately, one edition of Pride and
Prejudice sets fifty-seven of its sixty-one chapter headings alike, two without
the full stop, one in mixed case, and the first inside an unclosed illustration
bracket as `Chapter I.]` — the gap tolerance had been carrying the run across
all four and quietly losing the first chapter of the novel. A dropped heading is
now recovered on four pieces of evidence together, and the widened rule is
thrown away whole if it matches anything else.

**K, what a division is.** A division carries the file's own word for itself —
preface, glossary, index, letter, chapter — and a role read from where it sits,
because a note at the front of a book and the notes at the back are the same
word. A heading may now be a word and no number, which is how the apparatus of a
book is headed: five divisions that are plainly in the files were invisible
before, including Beowulf's glossary of proper names and the index to On the
Origin of Species. Two guards came from the files themselves — an index entry
reading `Conclusion, general, 480.` passed every other test, and one book heads
its introduction identically over the text and on its contents page.

**L, a section marked inside its own text.** Every rule before this looks for a
heading standing over the text it names. The King James Bible has none: it marks
a chapter only by the reference at the head of each verse, `1:1 In the
beginning`, and heads the chapter nowhere. It used to arrive as a single section
of 24,610 paragraphs — the largest thing the project had got wrong. It now
arrives as 1,189 chapters inside 66 books, each book named as the file names it,
each chapter openable and citable like any other. Thirty-four chapters begin
partway along a line, where the verse before them ends; those are found at their
second verse and the number is reported rather than hidden.

The contents beside the text became the book's own tree rather than a flat list,
and past 120 sections it arrives closed, so a book of 1,189 chapters is an index
of its 66 divisions instead of 1,255 rows. Three corpus records turned out to be
wrong — written by a person recording what a book has without opening the file
at the place it would be, which is exactly the failure the corpus exists to
catch in the engine. They are corrected, dated and explained in the file.

Also today: a licence. The software and the idea of it stay with their author,
all rights reserved; the texts never belonged to anyone and that is said
separately. Nothing is pushed — his instruction is that this goes out when it is
ready, and it is not ready yet.

Map: blurb + detail + points + loc rewritten / picture taken / not published —
repo stays private

## 2026-12-18 — blocks E to H: any book now arrives as an atlas, PDFs included
The four remaining blocks of the generalisation landed, and the redirect from
17 December is finished: a book with nothing written about it is no longer a
text file with a progress bar.

**E, the generaliser.** `engine/derive.ts` reads a book and reports what is in
it — who it names and where, which of those are people and which are places,
the words and phrases it returns to, which figures are named beside one
another, and a map of its own order. Nothing is written: every item is counted
off the page, cites the units it rests on and quotes them, and goes through the
same sixteen checks as material an editor writes. Where the evidence will not
settle something it says so rather than guessing — unclassified names are
listed, and so is what was not derived and why.

**F, the questions.** Six kinds, all of them facts about the file: which
division a passage is from, which figure a division names, which of four the
book names first, where each figure is first named. The right answer and every
distractor are tested against the text itself, so "none of the others is named
in this chapter" is a checked claim and not a hope. Seeded shuffling means the
same book asks the same questions on every build.

**G, the colour.** Each book is read in a palette built from its own
vocabulary: colour words count treble, the terrain words once, and a book that
names colour only as white, black and grey gets a quiet near-grey. Every colour
is then fitted — walked a hundredth at a time until it meets its contrast ratio
against the surface it sits on — because rotating a passing palette's hue does
not keep it passing. 864 palettes are asserted in one test; axe sweeps a
derived book at two hues nobody designed. A reader can change a book's colour,
and what is stored is the hue and not the colours, so nothing they can set is
unreadable.

**H, PDFs.** A PDF says where to put each mark and nothing about what a line or
a paragraph is, so the text is put back together from the positions of its own
characters: lines from baselines, columns from a band down the page that no
mark crosses, paragraph breaks from the line spacing, running heads and page
numbers from what repeats, words rejoined across a line break. A PDF whose
pages are pictures of a page is refused with its reason — optical character
recognition is a guess at each word, and a guessed word in a book is worse than
no book. Both files are kept and downloadable, and the counts of what the
extraction did are on the book's own source-checks page. Proved on real files:
a six-page typeset book came back word for word, 2,944 of them; two journal
articles came through with their running heads off and four pages read in
column order.

All thirteen corpus books still import, derive and pass strict verification.
`npm run test:all`: 16 content checks, typecheck, 303 unit tests in 17 files,
69 end-to-end tests, all green. Four decision records written (21 to 24), each
with the counts and the faults that produced them.

Map: blurb + detail + points + status rewritten, picture replaced (Moby-Dick,
imported as a plain file, with its derived map)

## 2026-12-17 — scope reset, and the first four blocks of it built
Ricky redirected the project: Text Atlas is not a library with one good book in
it, it is a platform that must turn *any* book into what Inferno already is —
world, characters, events and ideas, tailored to that book, for a child or an
adult. The schema turned out to be generic already (every work carries
`entities`, `map`, `theme`, `terms`); nothing populates those fields for an
imported book, which is the whole gap. He also settled the rule on AI-written
material: existing commentary wins, and a model only fills a genuine absence —
so the importer will have to find apparatus already in an uploaded file before
anything is written.

Built today, blocks A to D of eight. **A, bugs:** the source-checks page
white-screened on any imported book, and "What was found" linked straight to
it. Cause was not a null check but a stale bundle — built before `structure`
became a required field, with nothing detecting that. Added `ENGINE_REVISION`,
a build stamp separate from the manifest's `SCHEMA_VERSION`, and the server now
rebuilds a bundle stamped older before serving it. Added an error boundary per
route, because one throw was taking the entire application down. Added
`tests/e2e/crawl.spec.ts`, which imports a book with no editorial and then
walks every route, every link and every control on both kinds of work;
verified it catches the original fault by injecting it. It immediately found a
second defect: the app probed a static bundle path for every imported book and
fell back to the API when it 404'd, so every imported load logged an expected
console error — noise that hid real ones. It now reads the index instead.
**B:** the shelf view is gone entirely (component, toggle, pref, spec), list
only. An imported file's provenance is off the title line and off the cover,
behind a small Info button beside the other buttons. **C:** reading aids are
derived from what a book actually carries rather than a fixed six, every
available aid defaults on (with a store migration, since v1 shipped three of
them off), and the collapsed "Reading aids (3 on)" button is now a visible
named row. A book with no editorial says so instead of offering dead switches.

**D, marks on words:** a highlight or a note can now sit on a word or a
phrase rather than only on whole lines. The interesting part is what a mark
stores. Character offsets alone would have been a lie waiting to happen —
block A's whole point is that editions get rebuilt, and a rebuild can respace
a line or renumber a unit, after which the old offsets cover words the reader
never marked. So an anchor carries the quote too, and is checked against the
edition before anything is drawn: the words are where they were, or they moved
and the offsets are repaired to the nearest occurrence, or they are gone — and
in that case nothing is drawn anywhere and `Your notes` says so plainly.
Losing a highlight is a small harm; silently moving one is a claim about the
book that nobody made. A note on a phrase underlines the words it was written
about and names them; the margin keeps a mark for any line carrying one. Your
notes shows each mark inside the line it sits in with the marked words picked
out, holds highlights on their own or beside the notes, and exports as
readable text as well as data. 19 unit tests on the anchor model and four
end-to-end, one of which rewrites a stored quote to words the edition does not
contain and asserts nothing is drawn.

Also wrote the documentation blocks A to C never got: two decision records
(19, the engine revision stamp; 20, a mark stored with its words), the
architecture and progress entries, and the standing-check counts, which had
been stale at 163 unit and 66 end-to-end since 1 December.

Still to come: the generaliser that derives entities and a sequence map for
any book (E), a question generator (F), per-book palettes (G), PDF import
(H).

Nothing is committed — he has not asked for it, and the tree also carries
uncommitted work from 16 Dec that is not mine. Full suite green: 16/16 checks,
220 unit, 63 end-to-end.

Map: blurb + detail + points + loc rewritten / picture retaken.
Line count method pinned: .ts/.tsx/.css under src, engine, server and tests
(11,273). The previous 10,020 was recorded by an unknown method and could not
be reproduced, so the basis has changed, not just the number.

## 2026-12-15 — log opened, no change recorded
Opening the log, not an update: nothing was built on Text Atlas today. State carried over from the map as it already stood — **Building**, 10,020 lines, 2026, no public repo.

Map: nothing (notes only). Picture: none yet — needs one next time it is running.

## 20 December 2026 — a book arrives in pieces

One file used to hold a whole book. The King James Bible came to 6.4 MB, and a
reader who wanted Genesis 1 waited for Revelation before the first verse could
be drawn. Six megabytes before the first word is not a website.

What is sent now is a manifest — the sections' names, numbers and places, the
atlas, the proofs, everything but the words — and then the words themselves in
parts of about 400 KB, beginning with the part holding wherever the reader
stopped last. The Bible's first verse now draws in about a tenth of a second.
The rest of the book follows quietly behind it, because search and marks and
quizzes read across the whole of it.

The hard part was not the splitting. It was that four pages could now see a
section before its words had arrived, and *empty* and *not here yet* look
exactly alike and mean opposite things. A reader's own marks were being
reported as "no longer in the text" while their chapter was still in flight,
which is a lie about their work rather than a fact about the book. Each of
those four pages now says what it is waiting for.

## 20 December 2026 — it can be deployed at all

Two servers, and nothing written anywhere about what joined them when the
thing was hosted. Vite served the page, node answered `/api`, and the proxy
that made them one origin existed only in the development config. So the
honest answer to "can this be deployed?" was no — not for want of a feature,
but because nobody had written the two files that would settle it.

Now the API process serves the built site as well, so a deployment is one
process answering one port. The part of that worth care is the path
resolution: a static server's whole job is handing back a file named by a
stranger, and it must never hand back a file from outside its own directory.
That is a function of its own with twenty tests — `..`, an encoded `..`, a
null byte, a symbolic link pointing out of the tree, anything beginning with a
dot — because it is the one piece here that can be dangerous.

There is a Dockerfile, and there is CI: the whole suite on every push, the
thirteen-book corpus in a job of its own with the books cached, and a build of
the image that is then started and asked for the page. Docker is not installed
on this machine, so the image has never been built here and the first CI run
is its first test. Written down in three places rather than left to be found.

The day's other lesson: yesterday's "flaky" test was not flaky. Playwright was
reusing a preview server left running from an earlier measurement, so the run
was testing a build nobody in that run had made. An hour went into hunting a
bug in the code under test. The fix is one line and the reason is in the
config beside it.

## 20 December 2026 — accounts, priced and not built

The plan said accounts had to be costed before they were built, so they were
costed. Three answers: a shared password (a day, breaks nothing), an account
and a library each (a week, and the thing most likely to go wrong is a cache
keyed by book rather than by reader, which would quietly hand one person's
book to another), or accounts with everyone's notes on the server (weeks, a
synchronisation problem that has nothing to do with reading books, and four
written promises to rewrite first).

The recommendation is the password, and nothing else until a second reader
actually exists. A readership of one does not need accounts; it needs a lock
on the door now that the door exists.

Nothing was built. That is a decision for Ricky, not for me — as is the older
one sitting in `NOTICE.md`: the notes in this edition came from Wikisource
under a share-alike licence, and whether that reaches the edition's own
commentary is unsettled. Making the thing easy to host does not make that
question answered, so today it is written where anyone about to host it will
read it.

## 20 December 2026 — it is live

[**zipslap.github.io/text-atlas**](https://zipslap.github.io/text-atlas/) —
the Inferno edition, readable, with everything it states about itself: what
was proved against the file, what the structure check made of its cantos, and
what an independent second edition found when the two were compared line by
line.

What went up is the reading copy: the application and the editions it ships
with. What did not go up is the engine. Ingestion, detection, the derivation
of an atlas from a book's own text, the nineteen checks and the second-copy
comparison all run before those files exist, and none of them is in the
bundle a browser downloads — which is checkable, and was checked: the client
carries the schema, the colour maths, the passage search and the code that
joins a manifest to its text parts. Nothing else.

The licensing question that had been sitting in `NOTICE.md` since November
turned out to answer itself when it was actually put to the source rather
than assumed: Wikisource marks the Longfellow translation and its notes
public domain, and its CC BY-SA covers contributors' own writing, not a
faithful transcription of a public-domain page. The evidence is in the file
now, with the attribution kept anyway, and a public-domain fallback named in
case the position is ever disputed.
