# The portfolio itself

Running log. Newest entry first; format in `README.md`.

Not one of the five projects on the map, so it has no building and no card.
It gets a log anyway, because the routine in `../UPDATING.md` covers every
project and this is the one the routine runs on.

## 2026-12-29 — the site is rebuilt as a model on a table
The full-screen map is replaced by a model of west London you can turn, with a flag for each project. Lift a block and its lid opens on a small scene of what the project does. About, CV and contact have their own page, and there is a plain list for anyone whose browser cannot run 3D. The older map and its three trials are in the git history before this date.

Map: everything rewritten in `app/projects.js` / new pictures, new share image.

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

## 2026-12-15 — the card says the name and nothing else
He cut "Five projects and a CV" from the card: it promised a contents list the
card does not need to make. The two dots — the site's green and the CV gold —
stay as the only colour above the name, and the name, the one line of sub and
the footer are what is left.

Worth knowing for next time: the screenshot width is **not** the window width,
and it changed between two runs here (1456 then 1495), which silently threw
the centre crop off by 32 px with no visible sign until I measured. So the
regeneration note in the README is now explicitly two passes — capture once to
learn the width, reload with `?shot=W`, capture again — and the black surround
is the check that the crop landed.

Map: og:image:alt trimmed to match.
Picture: `assets/og.jpg` (71 KB).

## 2026-12-15 — a plain share card, and the CV PDF closed off
The share preview is no longer the map. At 1200x630, scaled again into a feed,
nine thousand buildings turn to mush and the name disappears — so the card is
now typography on the site's own palette and the same two faces (Oswald,
Barlow Semi Condensed): name, one line about the work, Imperial and the URL,
over a green wash and a hairline street grid. The map is what you get for
clicking.

`tools/og-card.html` is the source, not the JPEG. It scales itself so the card
measures exactly 1200x630 in a screenshot of a given width — the capture here
is 1456 px for a 1710 px viewport, a 0.85 factor that would otherwise have
made the crop miss — so regenerating is open, screenshot, centre-crop.
Scaling up and capturing down also supersamples the type.

He also settled the CV: it does not need publishing, it is on LinkedIn
already. So `assets/cv/` stays gitignored, `cv.json` keeps `file: null`, the
Download PDF button stays unrendered, and this is written into the README as
a decision rather than an open item.

Map: og:image is the card; og:image:alt rewritten.
Picture: `assets/og.jpg` (64 KB, down from 239 KB).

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
