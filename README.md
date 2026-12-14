# ragni.it — personal site

Static. No framework, no dependencies, one small script at runtime. The page is
a model of Hammersmith & Fulham with the five projects standing in it as towers
you can click; clicking one jumps to its entry in the list below.

```
index.tmpl.html   the page you edit — the city is a <!--MESH--> placeholder
build_mesh.py     builds mesh.svg from the OSM model + map/data/projects.geojson
mesh.svg          GENERATED. The city and the five towers, as inline SVG
mesh.stats.json   GENERATED. Counts the caption quotes, so they cannot drift
assemble.sh       inlines mesh.svg and the stats into index.html
index.html        GENERATED. Do not edit by hand
style.css         all the styling, light only
site.js           the colour control, and the tower <-> list highlighting
```

Rebuild after editing the template:

```bash
./assemble.sh
```

Rebuild after changing the scene or the project towers:

```bash
python3 -I build_mesh.py && ./assemble.sh
```

`v2a/`, `v2b/` and `v2c/` are the three original design directions, kept for
reference. They are not part of the site and nothing links to them.

## The city

`build_mesh.py` reads `~/hf-3d-map/web/data/buildings.geojson` — the H&F 3D
project, a separate repo — so the mesh can only be rebuilt on a machine that has
it. `mesh.svg` is committed, so the site builds without it.

What the script does: cuts a window out of the borough, projects it
isometrically, draws each building as a roof plus its two visible walls in
different tones, and paints back to front. The knobs are all at the top of the
file: `LON0/LAT0` and `HALF_W/HALF_H` (the window), `PPM` (ground scale), `ZS`
(how much height is exaggerated), `AZ` (rotation), `PAN_LEFT` (blank room on the
left for the headline) and `TOWER_Z` (tower height, halved so the tall ones do
not dominate).

The towers come from `map/data/projects.geojson`: one feature per project, with
`h` linear in lines of code, a footprint on open ground in Wormwood Scrubs, and
the `id` that must match the `id` of its entry in `index.tmpl.html` — that is
what makes clicking a tower work. Add a project by adding a feature there *and*
an `<article class="item" id="...">` in the template, then rebuild both.

The page is ~420 KB, about 105 KB over the wire, nearly all of it building
geometry. Fewer buildings means a smaller window in `build_mesh.py`.

## The colour control

The full stop at the end of the headline opens a hue slider; `Cycle` runs
through the wheel. The choice is kept in `localStorage`. The default is green,
`--h:131` in `style.css` — that single value is the source of truth; `site.js`
only overrides it when the visitor has chosen a hue before.

## Look at it locally

```bash
python3 -m http.server 8111 -d .
# then open http://localhost:8111
```

## Add or change a project

`index.tmpl.html`, in the `.list` section: copy an `.item` block, renumber the
`.num` spans, give it an `id`, and run `./assemble.sh`. For it to also appear as
a tower, add a matching feature to `map/data/projects.geojson` with the same
`id` and rerun `build_mesh.py`.

## Deploy (GitHub Pages)

The repo is `zipslap/zipslap.github.io`, so `main` is the live site:

```bash
./assemble.sh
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
picture on the card, drop a 1200×630 image at `assets/og.png` and uncomment the
`og:image` line in `index.tmpl.html`, then run `./assemble.sh`.


