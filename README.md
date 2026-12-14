# ragni.it — personal site

The site is a map. Not a page with a map in it: the browser window is an
interactive 3D model of part of Hammersmith & Fulham, and the interface —
name, introduction, projects, panel — is laid over it.

Five projects stand in the model. Three have no real address and are markers on
the open ground of Wormwood Scrubs; one grows out of the roof of the hospital it
is about; one *is* the model, so selecting it lights every building in the scene.

```
index.tmpl.html   the page you edit
assemble.sh       index.tmpl.html -> index.html (injects the no-JS fallback)
index.html        GENERATED. Do not edit by hand
app.js            the scene: style, camera, selection, labels, colour control
style.css         the interface laid over the map
vendor/           MapLibre GL JS 5.24.0 (BSD-3), vendored: no CDN, no tile server
build_city.py     cuts the city out of the H&F 3D model into data/
data/*.json       GENERATED. The city, the context layers, the projects, the meta
map/data/projects.geojson   SOURCE. Project text, size, and geographical anchor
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
`SIMPLIFY_M`, `MIN_AREA`, and the marker height curve (`MARK_MIN`, `MARK_SPAN`,
`MARK_POW` — compressed, so a 46,000-line project does not dwarf the city).

## Adding or changing a project

`map/data/projects.geojson` is the source of truth: text, `loc` (which sets the
marker's height), and `anchor`, which is one of

| anchor | meaning |
| --- | --- |
| `{"type":"ground","centre":[lon,lat],"radius_m":26}` | no real address: a marker on open ground |
| `{"type":"building","fid":45576}` | grows out of that OSM building; `fid` must be inside the window |
| `{"type":"city"}` | no marker; selecting it lights the whole model |

Every anchor carries a `why` string, which the panel shows, so the page always
says what a marker is and is not. Then `python3 -I build_city.py && ./assemble.sh`.

## Weight

About 520 KB gzipped on first load: MapLibre 270 KB, the city 195 KB, the
context layers ~55 KB. It is cached after that. A smaller window in
`build_city.py` is the dial if that is too much.

## Accessibility and no JavaScript

Every project is reachable from the dock along the bottom, by keyboard, without
touching the map. With JavaScript off, the page is the project list as text —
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


