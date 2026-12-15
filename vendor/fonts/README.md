# Vendored type

Five narrow faces, all under the SIL Open Font License 1.1, downloaded from
Google Fonts as latin-only `.woff2` subsets and served from this directory, so
the page makes no request off its own host.

| file | family | designer / foundry |
| --- | --- | --- |
| `archivo-narrow-*.woff2` | Archivo Narrow | Omnibus-Type |
| `oswald-*.woff2` | Oswald | Vernon Adams, Kalapi Gajjar, Cyreal |
| `barlow-semi-condensed-*.woff2` | Barlow Semi Condensed | Jeremy Tribby |
| `ibm-plex-sans-condensed-*.woff2` | IBM Plex Sans Condensed | Mike Abbink, Bold Monday |
| `fira-sans-condensed-*.woff2` | Fira Sans Condensed | Erik Spiekermann, Ralph du Carrois |

172 KB on disk in total, but a visitor downloads only the family in use
(about 30–40 KB). The picker is the dot next to **About**; the choice is kept
in `localStorage` under `face`. `archivo` is the default — see the
`html[data-face="…"]` rules at the top of `style.css`.
