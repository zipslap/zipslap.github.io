# notes/

One file per project: `<id>.md`, where `<id>` is the project's `id` in
`../map/data/projects.geojson` — `deskpet`, `atlas`, `cinematch`, `uec`,
`hf3d`. A project that is not on the map yet gets a file here anyway, under the
id it will take.

Each file is a running log, **newest entry at the top**, one entry per session
in which the project moved:

```
## 2026-12-15 — what changed in six words
Two or three sentences in plain prose: what was built or fixed, what it does
now that it did not, and anything a reader of the map would want to know.
No bullet lists of commits. If something broke or was abandoned, say so.

Map: blurb + status rewritten / picture taken / nothing (notes only)
```

The point of the log is that the map's copy — `blurb`, `detail`, `points`,
`status`, `loc` in `projects.geojson` — is written *from* these entries rather
than from memory. The notes are the draft; the map is the edit. When an entry
says a project shipped, stalled, or changed what it is for, the map line has to
move with it.

The procedure around all of this is in `../UPDATING.md`.
