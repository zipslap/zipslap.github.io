# DeskPet

Running log. Newest entry first; format in `README.md`.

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
