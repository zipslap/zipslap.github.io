# zipslap.github.io — personal site

The site is a map. Not a page with a map in it: the browser window is an
interactive 3D model of part of Hammersmith & Fulham, and the interface —
name, introduction, projects, panel — is laid over it.

The doors are **blocks**, and there are no markers: every one of them is a
building that is already there. Five blocks carry a project and one building
carries the CV — the biggest footprint in the window, which is Westfield, so it
reads as a terminus rather than one more tower. Whatever a building holds was
dealt onto it afterwards. The page never says any of this: the buildings are
not addresses and are not claimed to be, so there is nothing to explain.

A project is not one building. It was, and one building turned out to be
useless: a 30 m tower in a city of nine thousand is a few pixels wide at the
overview, so you could not find it and could not reliably keep a pointer on
it. So the host is now only the **anchor** — still one per zone of the core,
still the one nearest `HOST_TARGET_H` rather than the tallest, so the five
still come out as towers of a kind instead of two skyscrapers and three slabs —
and `gather_cluster()` adds its nearest neighbours to make a block of nine
buildings, roughly 120–240 m across. The anchor is what the label hangs off,
what the camera aims at and what the quoted height belongs to; the block is
what lights, and any part of it is the door.

A door lights the ground under it — a blurred line around every footprint in
the block, which at any distance merges into one lit patch of ground — while it
is hovered or open. Pointing anywhere inside a block points at the project, and
crossing a wall inside one is not a new hover: a block is one thing and must
not flicker as the pointer moves through it.

The page comes in two colours, and the switch sits next to the hue slider
because it is the same question: **the warm dark city, and the white one.**
They are not the same palette with its lightness flipped — three things turn
over rather than invert. The ground has to end up *darker* than the buildings
standing on it, or every block reads as a hole again. The roads become the
lightest thing on the map rather than the darkest, which is how a paper map
does it. And a door cannot be white when everything is, so a project's building
goes to ink and the CV's to a deep gold, and the halo under a door darkens the
ground instead of lighting it. The interface follows: `style.css` is one set of
custom properties and `body.light` is the other, down to the outline burnt into
a label, which has to be the opposite of the type or the label stops reading
over a pale roof. The choice is kept in `localStorage` and read before the map
is built, so the first paint is already the right one.

In the dark city: the CV's building is gold and always visible; a
project's building is an ordinary building in the city until you point at it or
open it, and only then does it go white and light the ground under it. The
label is what says a building is a door. Neither white nor gold follows the
colour slider — the five projects have to look like one set at every hue.

The name, the controls and the three contact links stay on screen the whole
time, laid straight over the map with no card behind them — a gradient scrim
keeps them readable.

Hammersmith & Fulham in 3D is the exception to the zone picks: because the
project *is* the model, `build_projects()` gives it the tallest building in the
window, the reference point of the skyline.

## The camera, and why the screen is never empty

The page opens close in. `build_city.py` writes `meta.frame`, the bounding box
of the six buildings you can click, and `goHome()` fits the camera to it, so
every door is in the frame from the first paint and nothing has to be hunted
for.

From there the camera moves in one fixed step. The **Overview** button pulls
back by `ZOOM_STEP` (0.9 zoom levels) and flattens the pitch a little; pressing
it again — it reads **Close in** — puts the opening shot back. With a card open
it closes the card and comes home first.

**Which way it faces is measured, not chosen.** `HOME_BEARING` is 90°, looking
east. Facing north-west, which is where it started, the middle distance from
Westfield is Wormwood Scrubs, then the Old Oak railway lands, then the edge of
the model — sampling the upper band of the screen for buildings scored that
heading at **flat zero**, which is the dark quarter that kept turning up in the
corner. Swept round in 15° steps, east scores highest, and it frames tighter
too, because the five doors lie roughly east to west. The overview uses the
same bearing rather than squaring to north: the cut is taller than it is wide,
so turned sideways the screen's long axis runs along the model's long axis —
83% of the frame covered against 79%, no overshoot at all against 458 m, and
it holds the full 40° of pitch instead of being laid down to 38. It also means
Overview pulls back rather than spinning the city.

Four things together mean no one ever sees the edge of the data. The first
three were there before and were not enough on their own: pulled back to the
floor and turned off square, the top corners of the frame still reached about
700 m past the last building, and what was there was the page.

* **The cut is wider than the camera, and the far field is a city.** The model
  is cut in three bands: the core (everything, full detail), a NEAR ring that
  keeps terraces and all of its streets so it joins up with the core without a
  seam, and an outer band thinned to massing. Only the core is clickable. The
  source is the H&F 3D build, which carries 68,000 buildings — the borough and
  its neighbours — so the far field is real Kensington, Brent, Ealing and
  Wandsworth, not filler.

  Three layers exist only so that nothing reads as a hole. `build_land()`
  writes one polygon the size of the cut, drawn under everything: without it
  anywhere with no feature is the page background showing through, and open
  ground reads as missing data. `build_ground()` writes OSM's land-use blocks
  — residential, retail, industrial, railway — flat under the buildings,
  because roads over bare ground is the clearest tell that a model has run
  out: the eye reads the gap between streets as a hole, not as houses too
  small to draw. `build_trees()` writes the trees inside the near window, so a
  park is not one flat slab of colour.

  The thresholds matter more than any of that. `NEAR_MIN_AREA` was 110 m² and
  `OUTER_MIN_AREA` 300, with a comment claiming the first kept terraces. The
  median building here is 75 m²: those two numbers were throwing away 70% of
  the near ring and 93% of the outer band, which is what the gaps were. They
  are now 50 and 70.
* **Past the city there is a far band, an apron and haze**, which is what
  closed those corners. `band()` now has a fourth level: outside
  `WEST..NORTH` and as far as `FAR_*`, buildings over `FAR_MIN_AREA` (420 m²)
  are kept as massing, simplified to 16 m, with only the trunk roads, the
  railways and the biggest parks.

  The H&F 3D build cannot fill that band on its own: it was fetched for one
  borough plus a 500 m ring, so it stops at 51.45938,-0.26229 to
  51.53726,-0.17043 and the far band came back nearly empty on the west, which
  is exactly where the camera reaches furthest. **`fetch_far.py` cuts the ring
  between that box and `FAR_*` out of the Greater London extract instead** —
  `~/hf-3d-map/data/src/greater-london.osm.pbf`, which is already on disk, so
  no network and no new dependency; it runs on the H&F build's own interpreter
  because that is where osmium lives. It writes `map/data/far/*.geojson`, which
  is committed, so an ordinary rebuild never touches the .pbf. 4,882 buildings,
  3,040 trunk roads, the railways, the big parks and the Thames.

  Every feature is tested against the H&F box by its centroid in both places —
  `in_src()` here, `in_ring()` there — so nothing can be written twice.

  `build_land()` then draws the floor they stand on **far** past all of it: one
  rectangle, four points, reaching `APRON_LON`/`APRON_LAT` beyond the far band.
  It used to be exactly the size of the cut, which meant the edge of the ground
  and the edge of the city were the same straight line — zoomed out, that line
  crossed the screen and everything past it was the page background.

  And `map.setSky()` puts the haze **in depth**, where it belongs. The CSS
  `.sky` gradient is screen-space: it cannot know where the horizon is, so on a
  pitched camera it was a dark bar across the top rather than distance.
  MapLibre's sky has `fog-ground-blend`, so the far field dissolves into the
  horizon colour long before it reaches the end of the data. The city does not
  stop; it fades. `.sky` is still there, but only as a vignette and a little
  weight at the top of the frame — nothing that pretends to be sky.

  Measured again the same way, over every bearing at the zoom floor, the worst
  the readable part of the screen reaches past the geometry is about 700 m —
  and it is now 700 m of apron under haze rather than 700 m of nothing.
* **The ground tones are far enough apart to tell at a glance.** This was the
  last piece and it was not a data problem at all. Wormwood Scrubs, the Old Oak
  rail lands and the estates beside them were all drawn, correctly, the whole
  time — but `land`, `groundRes`, `groundInd`, `groundRail` and `green` sat
  within a few points of lightness of each other, and at a red hue they came
  out as one flat pink slab half a kilometre across. Everything drawn, nothing
  readable, which looks exactly like a hole in the model. They are now spread
  across the range, and a park is carried by **saturation** rather than by hue,
  because the hue is the slider's to choose and a park has to read as a park at
  all 360 of them.
* **The zoom floor is the overview**, set to exactly the zoom that shot lands
  on. The − button and the scroll wheel stop there too, not just the button.
* **The camera is leashed, and the leash looks rather than calculates.**
  `holdCamera()` runs on every move and does three things in order: it holds
  the centre inside `meta.roam` (the core, inset), so the far field can be seen
  but never visited; it unprojects the screen below the horizon band and pushes
  the camera back off any edge it has reached — against `meta.data`, the real
  end of the geometry, rather than against the dense window, because holding
  the dense window on screen was costing tilt to hide an edge that is no longer
  there; and if that is not enough — at
  the overview, turned off square, the view is simply wider than the cut — it
  lays the camera down, never past `PITCH_MIN` (38°), because a flatter camera
  sees less distance. `maxBounds` is a backstop under all of it.

  Two things about the leash are not obvious and both were bugs first.

  `Map.setCenter` and `Map.setPitch` route through `jumpTo`, and `jumpTo` stops
  whatever flight is in progress. A leash built on them cancels every animation
  on its first frame: the Overview button set the pitch and never moved the
  zoom, and + and − barely travelled. So while the camera is flying the
  correction goes to `map.transform` instead, which clamps the frame without
  touching the flight — the animation recomputes from its own path next frame
  and is clamped again.

  And the pitch the leash gives up is borrowed, not spent. `wantPitch` is what
  the view is meant to have; every frame the leash aims for it and then finds
  the most of it the cut can pay for, by trying it, measuring the corners and
  halving the difference. That is what brings the tilt back when you zoom in
  again. It also has to ignore its own work: the leash lowering the pitch fires
  `pitchend` like anything else, and adopting that as the wanted pitch is
  exactly how one zoom out used to leave the city flat for the rest of the
  session.

  The horizon band matters: `HORIZON = 0.26` excludes the top quarter of the
  screen, which the haze covers nearly solid and which on a pitched camera is
  kilometres away. Requiring *those* pixels to be inside the cut would need a
  model the size of London, and it mangled the opening shot when I tried it.
  Swept round the full circle at the zoom floor, the worst the readable part of
  the screen reaches past the geometry is about 700 m — and since the ring, the
  geometry runs about two kilometres further than that in every direction, so
  what is out there is city under haze. That is why the wedge is no longer
  worth paying tilt to avoid. The camera never lies flatter than 38°.

The idle drift stops while the overview is up.

## Turning the city

**The compass is a dial.** Grab it with one finger and swing it round and the
city turns with it, the needle staying under the thumb — and that is the
gesture the hint names, because it is the only one that needs nothing but a
single pointer. A sideways two-finger swipe on a Mac trackpad is the browser's
**back gesture**: it can be caught, and it is, but asking anyone to make that
movement over a page is asking for the wrong thing to happen.

`compassDial()` captures the pointer on `pointerdown`, so the drag keeps
working once it has left the 36 px knob — and almost all of it happens well
outside it, which is the point: the further out the hand goes, the finer the
control, the way a dial should behave. The angle is accumulated and unwrapped
each move, so the dial can be swung round and round without ever jumping, and
`setBearing` is called once a frame rather than once an event. Dragging the
needle clockwise turns the city clockwise, which means the camera's bearing
goes the other way. A press that never swings more than 7° is still the button
it was: face north and stand the camera back up.

The **two arrows** on the rail take a tap as one 45° step and a hold as a turn
for as long as it is held, at 72° a second. A hold that ends off the button
never gets its click, so the flag that swallows the extra step is a clock, not
a boolean.

The other two are still there. **Shift with any scroll** turns the city, and so
does a sideways swipe, both caught in the capture phase before MapLibre's
scroll-zoom sees them and batched to one `setBearing` per frame — a trackpad
fires wheel events faster than the map can draw. The wheel handler now takes
*every* event with a horizontal component, whether or not it is enough to turn
anything, because leaving the small ones alone was enough to trigger the back
gesture; `overscroll-behavior` in the stylesheet is the other half of that.
Right-drag rotates, as MapLibre does by default.

Turning is also the real answer to two labels landing on the same patch of
screen. `placeLabels()`
lifts a label over its neighbour and then steps it aside before giving up on
it, and a label whose building has gone up behind the masthead is put away
rather than floated over the name; but turning the city moves the geography
underneath and breaks the collision outright.

## A building is usually more than one polygon

OpenStreetMap does not draw a building; it draws the ways people have mapped,
and a real building is often several of them — a tower and its podium, a
shopping centre and the roofs over its service yards, a hall and its lean-to.
Lighting one of those and leaving the rest dark is the most obvious thing that
can be wrong with a model, and it was most obvious on Westfield, which is the
CV: the footprint went gold and a grey wedge stayed stuck to the side of it.

Finding the touching polygons is easy — they share the nodes of the wall
between them, so snapped vertices are enough. **The hard part is not merging a
terrace**, which is also a row of polygons sharing walls and is emphatically
not one building. What tells them apart is in the tags, not the geometry: a
terraced house is addressed and a part of a building is not. So in
`group_parts()` a polygon joins a neighbour only when it carries no address and
no name of its own *and* that neighbour is at least `PART_RATIO` (2×) its size
— a subordinate joining something it is plainly a piece of. Two addressed
houses never join, two named buildings never join, two equals never join, so
nothing can chain down a street. One exception, `PART_MIN_EQUAL`: two polygons
of similar size do join if both are unnamed, unaddressed and over 600 m², which
is the hall and its matching second hall. No house in London reaches that.

The result is deliberately conservative — 722 groups out of 49,612 buildings,
the largest of them seven polygons. On Westfield it takes in the three roofs
and the unnamed 4,891 m² block, and leaves out John Lewis and Newall Court,
which are named and are their own buildings.

Two things come out of it.

`pj` and `cv` are **spread over the whole group at build time**, so the paint
rules, the halo, the ring and the click handler all keep working on a tag and
none of them has to know that a building can be several shapes. And
`data/parts.json` — 6 KB, fetched alongside `meta.json` rather than after it,
so the first hover cannot land before the index does — maps every member to its
group, which is what `markerState()` and the hover wiring walk. Each member is
given the *same* array, so two polygons of one building are told apart from two
buildings by identity alone: moving the cursor from a podium to its tower is
not a new hover and does not flicker.

## One thing open at a time

Every card and popover — About, the CV, a project, the colour and type
popover, the map note — registers with `overlay()` in `app.js`. Opening any one
of them closes whatever else was open, so a click on the colour dot never has
to be preceded by a click to put About away. The project card is the only thing
that owns the right-hand column, and while it is open the right-hand rail slides
out from under it instead of being covered.

```
index.tmpl.html   the page you edit
assemble.sh       index.tmpl.html -> index.html (injects the no-JS fallback)
index.html        GENERATED. Do not edit by hand
app.js            the scene: style, haze, camera, selection, labels, the
                  hue control and the dark/white switch
style.css         the interface laid over the map
vendor/           MapLibre GL JS 5.24.0 (BSD-3), Oswald and Barlow Semi
                  Condensed (OFL): no CDN, no tile server, no font service
build_city.py     cuts the city out of the H&F 3D model into data/
fetch_far.py      cuts the ring past that model out of the Greater London
                  .pbf; run by hand, with the H&F build's interpreter
map/data/far/*    SOURCE. GENERATED by fetch_far.py and committed: the ring
data/*.json       GENERATED. The city, the context layers, the projects, the
                  meta, and parts.json: which polygons are one building
map/data/projects.geojson   SOURCE. Project text and the line the panel shows
map/data/cv.json            SOURCE. The CV the gold building opens
assets/cv/*.pdf             the CV as a file, behind the card's Download button
v2a/ v2b/ v2c/ fonts/       earlier design studies, not part of the site
```

## Rebuild

```bash
./assemble.sh                      # after editing the template
python3 -I build_city.py && ./assemble.sh   # after changing the city or a project
python3 -m http.server 8111 -d .   # look at it: http://localhost:8111

# only to change the far ring (FAR_* or its thresholds). Slow, needs the
# Greater London .pbf, and its output is committed, so this is rarely run:
~/hf-3d-map/.venv/bin/python fetch_far.py
```

## How the geometry works

Everything is WGS84 lon/lat from source to screen. `build_city.py` cuts a window
out of `~/hf-3d-map/web/data/*.geojson` (the H&F 3D project — a separate repo,
needed only to rebuild the data, which is committed), simplifies the rings to
0.7 m, and writes plain GeoJSON. MapLibre does the projection and the extrusion:
footprints keep their real positions, heights are applied on the vertical axis
only, and there is no coordinate transform of mine in between that could drift.
That is the whole reason this is MapLibre rather than a hand-rolled isometric
projection, which is what the previous version had and what put the buildings in
the wrong places.

Knobs are at the top of `build_city.py`: the four windows (`CORE_*` for the
part you fly around in, `NEAR_*` and `WEST/EAST/SOUTH/NORTH` for the two
far-field bands, `FAR_*` for the massing past them, with `SRC_*` marking where
the H&F build's own coverage ends and the Greater London ring takes over),
`APRON_LON`/`APRON_LAT` for how far the ground carries on past all of it,
`SIMPLIFY_M`, `MIN_AREA` and their `NEAR_*`, `OUTER_*` and `FAR_*`
counterparts (see the note above on why two of those thresholds were the
holes), `PART_RATIO` and `PART_MIN_EQUAL` for what counts as one building, the
anchor rules
(`HOST_MIN_AREA`, `HOST_MIN_H`, `HOST_TARGET_H`, `HOST_MAX_H`, `HOST_MIN_GAP`,
`ZONE_RADIUS`, `ZONE_RADIUS_MAX`) and the block rules (`CLUSTER_RADIUS`,
`CLUSTER_MIN_AREA`, `CLUSTER_MAX`).

`pick_hosts()` never looks at the projects: it chooses one anchor per zone,
then `build_projects()` deals the projects onto them in order. For each anchor,
`gather_cluster()` takes the nearest neighbouring buildings within
`CLUSTER_RADIUS` — distinct buildings, so a tower and its podium count once —
up to `CLUSTER_MAX`, and every building in the block is tagged with the same
`pj` property. A building can only ever be in one block: the anchors are
claimed before any gathering starts and each block's members are claimed as it
is built, so no two blocks bleed into each other and the CV is picked from
what is left. That tag is the whole mechanism — the paint rule, the halo, the
ring and the click handler all key off it, and `main()` then spreads it across
each member's part-polygons so none of them stays dark.

The page rebuilds the blocks from `meta.projects[].cluster` into one flat
index, `blockOf` in `app.js`, with every member sharing one array, so "still
the same block" is an identity test and nothing has to recompute distances.

The zone list in `pick_hosts()` holds thirteen positions and errors out clearly
past that. Its first five are the ring the published map stands on and must not
be reordered — adding a sixth project is verified to leave all five existing
anchors *and* all five existing blocks untouched.

### The CV PDF is deliberately not published

`assets/cv/` is gitignored and `map/data/cv.json` has `"file": null`, so the
**Download PDF** button does not render at all — `fillCv()` only adds it when
`cv.file` is set. Decided 15 December 2026: the PDF carries a phone number,
and the CV is on LinkedIn already, so there is nothing for the site to add by
serving it. The CV *card* on the map still reads in full; it is only the
download that is gone. Don't wire it back up without asking.

## Changing the CV

`map/data/cv.json` is the source: `profile`, `sections` (each with `k` and
`items` of `t` / `s` / `d` / `p`), `skills`, `interests` and `file`. The
PDF behind **Download PDF** is whatever `file` points at — replace
`assets/cv/riccardo-ragni-cv.pdf` when the CV changes, and keep the two in
step. Then `python3 -I build_city.py && ./assemble.sh`.

`build_cv()` picks the building on footprint, never on height, and tags it
`cv`. That tag is the whole mechanism: the gold paint rule, the gold footprint
ring and the click handler all key off it, the same way `pj` works for a
project.

## Adding or changing a project

`map/data/projects.geojson` is the source of truth for the text: title, `short`,
blurb, `detail` (a paragraph on what it actually is), `points` (3-4 bullets),
an optional `image` (a path under `assets/projects/`), stack, status, year, url
and `loc`. `anchor.type` is `landmark` for the one project that is the model
itself and `stand-in` for the rest — it decides which building is picked, and
nothing from it is printed on the page.

**Screenshots:** only DeskPet has one so far. Take one the next time a project
is running, drop it in `assets/projects/<id>.jpg`, add `"image"` to that
project in the geojson and rebuild. `"lights": true` on a project makes selecting it light the whole model
(Hammersmith & Fulham in 3D uses it, because the model is the project).

Which building a project lands on is not set here and is not meant to be: it
falls out of `pick_hosts()` and changes if the window or the rules change.
Then `python3 -I build_city.py && ./assemble.sh`.

## Weight

About 2.1 MB gzipped on first load: MapLibre 270 KB, the city 1353 KB, ground,
roads, parks, trees, rail and water ~471 KB, `parts.json` 6 KB, and two
webfonts ~45 KB. The apron is 158 bytes.

The far ring costs less than it looks. Fixing one misplaced bracket paid for
most of it: `write('green', build_areas(...), mins=..., ring=...)` had its
closing bracket one argument early, so `mins` went to `write()` as a
FeatureCollection member and `build_areas` never saw it. No park outside the
core had ever been thinned, and the written JSON carried two stray keys. Green
went from 683 KB to 397 KB on its own.

Bytes are not what costs, though. Fetching and parsing `city.json` is about
0.3 s; the several seconds before anything appears are MapLibre tiling and
tessellating 45,000 extrusions. The lever for that is `maxzoom` on the GeoJSON
sources, and it is worth more than any amount of thinning: left at its default
of 18, MapLibre cuts a tile pyramid eight levels deeper than the page can ever
show and throws nearly all of it away. Cut at 15 — the page's own ceiling is
18.5, so tiles are overzoomed a little and nothing is lost, since the
simplification at that level is finer than the metre-scale simplification
already done in the build — first paint went from about 20 s to **4 s**,
with nearly three times the buildings of the version before it.

`#boot` holds a "building the city" plate over the canvas until the city
source reports loaded, with MapLibre's first `idle` and a 15-second timeout
behind it: `idle` alone can be starved by a camera that never stops moving,
and the plate is allowed to be early but never to stick. It is cached after
that. The
window (`WEST/EAST/SOUTH/NORTH`), `MIN_AREA`, `SIMPLIFY_M` and `PRECISION` at
the top of `build_city.py` are the dials if that is too much: the window is
deliberately wider than the opening shot so the city runs past every edge of
the screen instead of ending in empty ground.

## Type

Labels on the model have no plate: a label there should read like a marker
stuck into the ground, not like a chat bubble floating over it, so what is
left is the type, a leader drawn at whatever angle reaches the building and a
diamond at its foot. Legibility comes from an outline burnt into the text
rather than from a box behind it — nothing of the city is hidden by a label.
`placeLabels()` works from two points, not one. The text floats over the
roof, which is a height estimate and gets clamped to the window and lifted or
stepped aside to clear its neighbours; the leader ends at the **foot**, the
projection of the building's centre, which none of that touches. Drawing the
leader to either of the other two puts it in mid-air beside the building
instead of on it, which is exactly what it did.

The leash has to tell the labels when it moves the camera. Writing to
`map.transform` moves it without firing `move` — the whole point mid-flight —
but the labels hang off `move`, so left alone they are placed from the camera
as it was *before* the correction. Across flights to every corner of the roam
box, the overview, home and a turn, the leaders now land within 1 px of their
buildings.

The hit area is the padding: a label with no plate is a line of text a few
pixels tall, and aiming at that is miserable, so the node is padded out well
past the ink and the type scales up on hover. Collisions are resolved on the
ink rather than on the padding — six generous hit areas shove each other into
the corners of the window.

One pairing, decided: **Oswald** for display, **Barlow Semi Condensed** for
everything else. Both are vendored in `vendor/fonts/` (OFL, see
`vendor/fonts/README.md`) — no font service, no CDN. They are set once in
`:root` as `--display`, `--grotesk` and `--bold`. There is no type picker: the
dot next to **About** holds the hue slider, **Cycle**, and the one switch
between the dark city and the white one.

## Accessibility and no JavaScript

The projects are meant to be reached by clicking their building, so there is no
visible list. For keyboard use, five buttons sit at the bottom left and appear
as soon as one of them takes focus (Tab from the top bar); they select the same
projects and fly the same camera. The compass takes the left and right arrow
keys once it has focus, in 15° steps, so the city can be turned without a
pointer at all. With JavaScript off, the page is the project list as text —
`assemble.sh` builds that from `data/meta.json`, so it cannot drift from the map.

## Deploy (GitHub Pages)

The repo is `zipslap/zipslap.github.io`, so `main` is the live site:

```bash
python3 -I build_city.py && ./assemble.sh    # only if the data changed
git add -A && git commit -m "update" && git push
```

Live about a minute later at https://zipslap.github.io.

## Custom domain — not used

**Decided 15 December 2026: the site stays at `zipslap.github.io`.** There is
no `CNAME` file and no DNS to maintain, and `canonical`, `og:url` and
`og:image` in `index.tmpl.html` all point at the github.io address. Leave them
alone unless that decision changes.

The rest of this section is kept only in case it ever does. `ragni.it` is
registered with Aruba and its mail (`mx.ragni.it`) must not be touched; only
the A/CNAME records below would change. Moving would be: the three URLs above,
`./assemble.sh`, and the steps here.

1. In the repo: **Settings → Pages → Custom domain** → enter the domain. That
   writes the `CNAME` file (keep it committed).
2. In the Aruba DNS panel:

   **For a subdomain** (simplest, zero risk to mail) — e.g. `work.ragni.it`:

   | type | host | value |
   | --- | --- | --- |
   | CNAME | `work` | `zipslap.github.io.` |

   **For the root** `ragni.it` — replace the existing A records with GitHub's four:

   | type | host | value |
   | --- | --- | --- |
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | CNAME | `www` | `zipslap.github.io.` |

   Leave every `MX` and `TXT` record alone — email keeps working.

3. Wait for DNS, then tick **Enforce HTTPS** in Settings → Pages.

Check propagation with `dig +short ragni.it A`.

## LinkedIn

Profile → **Add profile section → Recommended → Add featured → Link**, paste

    https://zipslap.github.io

The card's title, description and picture are all set: `og:title`,
`og:description` and `og:image` are in `index.tmpl.html`.

The picture is **not** the map. At 1200×630, scaled again into a feed, nine
thousand buildings turn to mush and the name disappears — so `assets/og.jpg`
is a plain typographic card in the same palette and the same two faces as the
site, and the map is the reward for clicking. It says the name and nothing
about what is behind the link. `tools/og-card.html` is the card: edit that,
not the JPEG.

To regenerate it, serve the repo and then do two passes, because you cannot
know the capture width until you have captured something:

1. Open `/tools/og-card.html` and screenshot the window. Note the pixel width
   `W` of the image you get back — it is **not** the window width, and it
   changes if the window is resized between runs.
2. Reload as `/tools/og-card.html?shot=W`, move the pointer into the black
   surround so it is not in frame, screenshot again, and centre-crop to
   1200×630.

The page scales itself so the card measures exactly 1200×630 in a shot `W` px
wide, whatever the window size and device pixel ratio, so a centre crop lands
on it. The black surround is the check: if the crop shows any black edge, `W`
was wrong — redo step 2 with the width you actually got. Scaling up and
letting the capture scale back down also supersamples the type.
LinkedIn caches a card for a while, so a changed image may not show on a link
already posted; the Post Inspector at
<https://www.linkedin.com/post-inspector/> forces a re-scrape.


