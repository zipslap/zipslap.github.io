# DeskPet

Running log. Newest entry first; format in `README.md`.

## 2026-12-22 — spoken replies are optional, off by default
He used to read every reply aloud. Now he answers in text unless you ask for the
voice: a "Speak replies" checkbox in the right-click menu (the chat panel's Sound
button is the same switch) turns it on, and the choice is remembered between
launches. With it off, no speech is generated at all — chat answers and the help
button's balloon alike — and the offline voice model is not even loaded at
launch. The end-to-end runs now check that default directly: no speech for any
reply until it is switched on, with a control run confirming the check catches it.
Released the same day as v0.14.0 (installers for macOS, Windows and Linux on
GitHub), with the CI actions moved onto Node 24.

Map: detail + points + loc rewritten. Picture: not taken (app was not running).

## 2026-12-18 (later) — a button that looks like his, and tools that say what they are
v0.13.0. Two pieces of the interface were doing their job badly, and looking at
them rather than at the code was what showed it.

**The help button.** It was a blue square badge bolted to the corner of his
window — correct, and plainly not part of him. It is now a small speech balloon
in the same hard-pixel style and palette as the answer balloon it opens, with a
stepped tail pointing up at him: press the little balloon, get the big one. The
first version had the tail pointing down, away from the cat; screenshotting it
is what caught that, since a speech balloon's tail points at whoever is talking.

**The chat header.** Nine identical dark discs in a row, with the status line
crowded out behind them. Now two rows: the title and the window controls where
everyone expects them, then the tools, each disc with its name underneath — Set
up, Pet, Memory, Look, Watch, Sound, Away. They hide when the panel is collapsed.
`setIcon` had to stop wiping a button's children, since it cleared the captions.
The composer went the same way: "share my screen" was an unlabelled circle, and
the send button's own "Send" text had been replaced by a glyph years ago. All
three now carry their word.

One lesson from the testing. The suite appeared to fail reproducibly on the
composer change — four failures, twice, where the committed state passed four
times — and three separate bisections pointed at nothing in the diff. The
third run failed on the *pet* window's frame rate, which no chat stylesheet can
touch, and that was the tell: the machine was loaded, not the code. Run the two
heavy suites back to back on both states before believing a bisection.

Both changes came from capturing the windows out of the end-to-end harness and
actually looking at them, which is also where the picture above comes from — no
guessing at CSS, and nothing from his real screen.

## 2026-12-18 — he reads what you highlight, and gets out of the way
v0.12.0, then v0.12.1 the same night. Highlight anything in any app and press the "?" beside him: he reads the
selection through the macOS Accessibility API, takes a screenshot for context, works
out what you need and answers in a bubble next to himself — no question typed. If he
cannot tell what you want he asks one short thing rather than guessing. He also floats
over every app and Space by default now, so he can be dropped onto any window or tab,
and a new default roam mode puts him in the least intrusive spot near whatever you are
working in: bare desktop beside the window if there is any, otherwise its least
precious corner, never over your highlight or a desktop icon, and standing still rather
than shuffling about when there is nowhere good.

The privacy line held: only the selection is ever read, never the surrounding document
or window titles or keystrokes, never from an app on the password-manager exclusion
list, never written to disk, and the highlighted text goes into the request fenced and
labelled as material rather than instructions — it is the one message the app assembles
and sends without the user reading it first. 2,080 lines added, a new e2e suite that
drives the real app end to end, and it caught two real bugs before release.

Tagged and pushed. Both releases built and published all five downloads (dmg, mac zip,
Windows installer and zip, AppImage), each smoke-tested on its own OS; v0.12.1 is the
current one. v0.12.1 followed v0.12.0 within the hour: writing the e2e suite and then
actually looking at the rendered balloon turned up three ways it could get stuck — a
second press wiping a half-written answer, a message typed at the wrong moment leaving it
thinking for ever, and dismissing it mid-answer jamming the button on busy — plus perching
not noticing app switches when the help button was off. Its macOS smoke test failed once
on an unrelated assertion and passed on rerun; that runner has flaked before.

Map: blurb + detail + points + loc + commits rewritten. Picture: NOT taken — the
capture caught a PDF open in Mail with a third party's name, address and national ID
number, so it was discarded rather than published. The old picture stands.

Line count from here on is tracked files under src/ tests/ tools/ native/ excluding
.json: 27,162 (25,055 at v0.11.0). The earlier 24,615 used an unrecorded method.

## 2026-12-15 — log opened, no change recorded
Opening the log, not an update: nothing was built on DeskPet today. State carried over from the map as it already stood — **Shipped**, 24,615 lines, 2026, https://github.com/zipslap/deskpet.

Map: nothing (notes only). Picture: assets/projects/deskpet.jpg.
