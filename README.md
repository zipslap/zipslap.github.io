# ragni.it — personal site

The site is a map. Not a page with a map in it: the browser window is an
interactive 3D model of part of Hammersmith & Fulham, and the interface —
name, introduction, projects, panel — is laid over it.

Five projects stand in the model, and there are no markers: each project is
carried by a building that is already there. The buildings are picked for the
skyline — one per zone of the window, the tallest sizeable one near each — and
the projects are dealt onto them, so a building is a stand-in and never claims
to be an address. A project is opened by clicking its building.

The name, the About card and the three contact links stay on screen the whole
time, and the camera cannot pull back further than the overview: `SPAN_M` in
`app.js` sets how much city the opening shot holds, and the zoom floor is taken
from the shot it lands on.

Hammersmith & Fulham in 3D is the exception to the zone picks: because the
project *is* the model, `build_projects()` gives it the tallest building in the
window, the reference point of the skyline.

```
index.tmpl.html   the page you edit
assemble.sh       index.tmpl.html -> index.html (injects the no-JS fallback)
index.html        GENERATED. Do not edit by hand
app.js            the scene: style, camera, selection, labels, colour control
style.css         the interface laid over the map
vendor/           MapLibre GL JS 5.24.0 (BSD-3) and five narrow faces (OFL),
                  vendored: no CDN, no tile server, no font service
build_city.py     cuts the city out of the H&F 3D model into data/
data/*.json       GENERATED. The city, the context layers, the projects, the meta
map/data/projects.geojson   SOURCE. Project text and the line the panel shows
v2a/ v2b/ v2c/ fonts/       earlier design studies, not part of the site
```

## Rebuild

```bash
./assemble.sh                      # after editing the template
python3 -I build_city.py && ./assemble.sh   # after changing the city or a project
python3 -m http.server 8111 -d .   # look at it: http://localhost:8111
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

Knobs are at the top of `build_city.py`: the window (`WEST/EAST/SOUTH/NORTH`),
`SIMPLIFY_M`, `MIN_AREA`, and the host-building rules (`HOST_MIN_AREA`,
`HOST_MIN_GAP`, `ZONE_RADIUS`). `pick_hosts()` never looks at the projects: it
chooses five buildings, then `build_projects()` deals the projects onto them in
order and tags each chosen building with a `pj` property. That tag is the whole
mechanism — the paint rule and the click handler both key off it.

## Adding or changing a project

`map/data/projects.geojson` is the source of truth for the text: title, `short`,
blurb, `detail` (a paragraph on what it actually is), `points` (3-4 bullets),
an optional `image` (a path under `assets/projects/`), stack, status, year, url,
`loc`, and an `anchor.why` string that the panel prints, so the page always says
the building is a stand-in.

**Screenshots:** only DeskPet has one so far. Take one the next time a project
is running, drop it in `assets/projects/<id>.jpg`, add `"image"` to that
project in the geojson and rebuild. `"lights": true` on a project makes selecting it light the whole model
(Hammersmith & Fulham in 3D uses it, because the model is the project).

Which building a project lands on is not set here and is not meant to be: it
falls out of `pick_hosts()` and changes if the window or the rules change.
Then `python3 -I build_city.py && ./assemble.sh`.

## Weight

About 730 KB gzipped on first load: MapLibre 270 KB, the city 341 KB, roads,
parks and rail ~85 KB, and one webfont ~35 KB. It is cached after that. The
window (`WEST/EAST/SOUTH/NORTH`), `MIN_AREA`, `SIMPLIFY_M` and `PRECISION` at
the top of `build_city.py` are the dials if that is too much: the window is
deliberately wider than the opening shot so the city runs past every edge of
the screen instead of ending in empty ground.

## Type

Five narrow faces are vendored in `vendor/fonts/` and chosen from the dot next
to **About**; see `vendor/fonts/README.md`. Only the family in use is
downloaded. `--grotesk`, `--display` and `--bold` are set per face by the
`html[data-face="…"]` rules at the top of `style.css`, so nothing else needs to
know which face is on.

## Accessibility and no JavaScript

The projects are meant to be reached by clicking their building, so there is no
visible list. For keyboard use, five buttons sit at the bottom left and appear
as soon as one of them takes focus (Tab from the top bar); they select the same
projects and fly the same camera. With JavaScript off, the page is the project list as text —
`assemble.sh` builds that from `data/meta.json`, so it cannot drift from the map.

## Deploy (GitHub Pages)

The repo is `zipslap/zipslap.github.io`, so `main` is the live site:

```bash
python3 -I build_city.py && ./assemble.sh    # only if the data changed
git add -A && git commit -m "update" && git push
```

Live about a minute later at https://zipslap.github.io.

## Custom domain: ragni.it

`ragni.it` is registered with Aruba and its mail (`mx.ragni.it`) must not be
touched. Only the A/CNAME records below change.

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

Profile → **Add profile section → Recommended → Add featured → Link**, paste the
URL. `og:title` and `og:description` are already in `index.tmpl.html`. For a
picture on the card, drop a 1200×630 image at `assets/og.png` (a screenshot of
the map is the obvious one) and uncomment the `og:image` line in
`index.tmpl.html`, then run `./assemble.sh`.


