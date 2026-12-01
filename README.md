# ragni.it — personal site

Static. No framework, no dependencies, no JavaScript at runtime. Four kinds of
file matter:

```
index.html     the homepage (projects, public health, contact) — edit by hand
style.css      all the styling, light + dark
content/*.md   writing, one file per entry
build.mjs      turns content/*.md into writing/*.html + writing.html + the
               "latest writing" block on index.html
```

## Look at it locally

```bash
python3 -m http.server 8111 -d .
# then open http://localhost:8111
```

## Add a piece of writing

```bash
./new essay "Why coordination data is missing"   # creates the file, opens it
# write it, set `summary:`, delete the `draft: true` line
node build.mjs
```

Front matter:

| key | notes |
| --- | --- |
| `title` | quote it if it contains a colon |
| `date` | `YYYY-MM-DD`; sorting and display both use it |
| `kind` | `blog`, `diary`, `essay`, `presentation`, `note` — sets the section it appears under |
| `summary` | one line, shown in the lists |
| `draft` | `true` keeps it off the site entirely |

Rename or delete a `.md` file and re-run `node build.mjs`; stale pages in
`writing/` are not swept, so delete those by hand if you remove an entry.

## Add or change a project

`index.html`, in the `#work` or `#health` section. Copy a `.card` block. Add
`class="card wide"` to make it span both columns.

## Deploy (GitHub Pages)

The repo is `zipslap/zipslap.github.io`, so `main` is the live site:

```bash
node build.mjs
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
URL. LinkedIn reads the page's `og:title`, `og:description` and `og:image` for
the card, so if you want a picture on it, add an image to `assets/` and an
`og:image` meta tag to `index.html`.
