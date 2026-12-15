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
Picture: none — could not serve the page.
