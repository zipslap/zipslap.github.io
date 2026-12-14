# ragni.it — personal site

Static. No framework, no dependencies, one small script at runtime. The site is
the v2c direction (headline, then the Hammersmith & Fulham building mesh as a
full-bleed band) promoted to the repo root.

```
index.tmpl.html   the page you edit — the mesh is a <!--MESH--> placeholder
mesh.svg          1,463 buildings from the OpenStreetMap build
assemble.sh       inlines mesh.svg into the template -> index.html
index.html        GENERATED. Do not edit by hand; run ./assemble.sh
style.css         all the styling, light only
tint.js           the colour control
```

After any edit to `index.tmpl.html`, `mesh.svg` or both:

```bash
./assemble.sh
```

`v2a/`, `v2b/` and `v2c/` are the three design directions, kept for reference.
They are not part of the site and nothing links to them.

## Look at it locally

```bash
python3 -m http.server 8111 -d .
# then open http://localhost:8111
```

## The colour control

The full stop at the end of the headline *is* the control: click it to step the
hue by 47°, hold it to run through the wheel until you let go, arrow keys nudge
it 6° at a time while it has focus. The choice is kept in `localStorage`. A
small "click" hint appears once, on pointer devices only, and never again after
the first use.

The default is green, `--h:131` in `style.css` — that single value is the source
of truth; `tint.js` only overrides it when the visitor has chosen a hue before.

## Add or change a project

`index.tmpl.html`, in the `.list` section: copy an `.item` block, renumber the
`.num` spans, then run `./assemble.sh`. An item with a link is an `<a class="item">`,
one without is a `<div class="item">`.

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

The footer's LinkedIn link is still the placeholder `LINKEDIN_URL` — replace it
with the profile URL.
