# When a project moves, the map moves

Standing instruction from Ricky, 15 December 2026: *every time a project is
updated or finished, including new ones* — take notes, take a picture, and
update the map. This file is the procedure. It is not optional and it is not
something to be asked about each time; it runs at the end of any session in
which one of his projects actually changed.

## What counts as "moved"

Code was written, a feature landed, something shipped, something broke and was
fixed, a project was abandoned, or a project came into existence. Reading a
repo is not a move. Running it to look at it is not a move. A commit is.

## The three steps

### 1. Notes

Add a dated entry at the top of `notes/<id>.md` — see `notes/README.md` for the
format. If the project has no file there, create one under the id it will take
on the map.

This comes first because the map's copy is written from the note, not from
memory of the session.

### 2. Picture

If the project is running — a dev server, a built app, the map itself — capture
it before shutting it down, and save it as:

```
assets/projects/<id>.jpg
```

Then set `"image": "assets/projects/<id>.jpg"` in that project's properties in
`map/data/projects.geojson`.

Do **not** start a project up purely to photograph it; that was his explicit
instruction. A missing picture waits for the next time the thing is up anyway.
As of 15 Dec 2026 only `deskpet` has one.

### 3. The map

`map/data/projects.geojson` is the source of truth for everything a project
says on the site. `data/meta.json` and `index.html` are **generated** — never
hand-edit them, the next build discards it.

Edit the `properties` of the project's feature:

| field | what it is |
|---|---|
| `blurb` | the line on the card. Rewrite it when what the project *is* changed. |
| `detail` | the longer paragraph in the open panel. |
| `points` | the bullets under it. |
| `status` | `Shipped`, `Building`, `Thesis groundwork`, … — move this when it ships. |
| `loc` | source lines. Recount, don't estimate. |
| `year`, `url`, `image` | as they are. `url` stays `null` while a repo is private. |
| `n`, `id`, `title`, `short` | identity. Only for a project being added. |

Then rebuild, in this order:

```sh
cd ~/portfolio
python3 -I build_city.py   # regenerates data/*.json from map/data + ~/hf-3d-map
./assemble.sh              # regenerates index.html's no-JavaScript fallback
```

`build_city.py` needs `~/hf-3d-map/web/data` present. It prints a project count
on the last line — check it matches.

## Adding a new project

Append a feature to `map/data/projects.geojson` with the next `n` and a fresh
`id`, and give it an `anchor` object. The map takes **as many projects as there
are zones** in `pick_hosts()` in `build_city.py`; the list holds 13 and errors
out clearly if it is exceeded, so add fractions there rather than dropping a
project. The first five entries in that list are the ring the published map
already stands on and **must not be reordered** — verified on 15 Dec 2026 that
a sixth project leaves all five existing host buildings exactly where they are.

Two rules of the map that a new project must not break, both his:

* **No floating markers.** A project is carried by a building that is already
  in the model, dealt onto it by `pick_hosts()`. It is a stand-in, never an
  address.
* **A project opens only by clicking its building.**

## Publishing

**Push every time.** The site is live at `zipslap.github.io` and a project update is
not finished until it is on the web: edit the note and the map, rebuild, commit, push.
Don't wait to be asked — his rule, 18 Dec 2026, after the map sat updated but unpushed.

Check any screenshot before it goes up: the repo is public, and a capture of his
screen can carry other people's personal data.

## What not to do

Don't touch `ragni.it`'s MX records. Don't hand-edit `data/meta.json` or
`index.html`. Don't edit the `v2a/`, `v2b/`, `v2c/` folders — reference only.
