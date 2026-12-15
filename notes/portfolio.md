# ragni.it — the site itself

Running log. Newest entry first; format in `README.md`.

Not one of the five projects on the map, so it has no building and no card.
It gets a log anyway, because the routine in `../UPDATING.md` covers every
project and this is the one the routine runs on.

## 2026-12-15 — a project is a block of buildings, not one building
One building per project turned out to be useless, which is what he said: at
the overview a 30 m tower in a city of nine thousand is a few pixels wide, so
it could not be found and could not be reliably pointed at. The host is now
only the anchor — still one per zone, still chosen on `HOST_TARGET_H`, so the
skyline is unchanged — and `gather_cluster()` in `build_city.py` adds its
nearest neighbours to make a block of nine distinct buildings, 120–240 m
across. Every member carries the same `pj` tag, so the existing halo, ring,
paint and click rules all picked up the block with no new layer: the per-
footprint halos merge into one lit patch of ground. `app.js` gained `blockOf`
/ `groupOf` so hover and selection light the whole block and crossing a wall
inside one is not a new hover.

Guarded: a building can only be in one block (anchors claimed before gathering,
members claimed as each block is built), the CV is picked from what is left,
and all five anchors and all five blocks are unchanged by adding a sixth
project. Checked statically only — all 50 tagged polygons resolve to a block,
each block shares one array, no polygon carries two projects. **Not seen in a
browser:** a local server was blocked in this session, so the lit block has not
actually been looked at.

Map: no copy change (the mechanism moved, not what any project says).
Picture: `assets/projects/portfolio.jpg`, and `assets/og.jpg` for the card.

## 2026-12-15 — live at zipslap.github.io
Seen in a browser at last and it works: the block lights as one patch of
ground, clicking a non-anchor building in the DeskPet block opens DeskPet, no
console errors. Pushed to the new public repo `zipslap/zipslap.github.io`,
GitHub Pages built it, HTTPS enforced. Every asset checked live — meta.json,
the 10.8 MB city, the fonts, the OG card.

Two things deliberately held back. The CV PDF carries his phone number, so it
is in `.gitignore` and the Download PDF button now only renders when
`cv.file` is set — the card itself reads in full without it. And there is no
custom domain yet: `canonical`, `og:url` and `og:image` point at
zipslap.github.io, which is one edit in `index.tmpl.html` plus a rebuild if
ragni.it is pointed here later.

Map: canonical/og URLs, og:image enabled, og:description now says blocks.
Picture: `assets/og.jpg` (1200x630, letterboxed so the masthead is not clipped).
