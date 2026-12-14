#!/bin/bash
# index.tmpl.html -> index.html. The only thing injected is the no-JavaScript
# fallback, built from data/meta.json so the text cannot drift from the map.
set -euo pipefail
cd "$(dirname "$0")"
python3 -I - <<'PY'
import html, json
meta = json.load(open('data/meta.json'))
tmpl = open('index.tmpl.html').read()

parts = []
for p in meta['projects']:
    link = f' <a href="{html.escape(p["url"])}">{html.escape(p["url"])}</a>' if p.get('url') else ''
    parts.append(
        f'<article id="{p["id"]}">\n'
        f'  <h2>{p["n"]} {html.escape(p["title"])}</h2>\n'
        f'  <p>{html.escape(p["blurb"])}</p>\n'
        f'  <p class="f-meta">{html.escape(p["stack"])} / {html.escape(p["status"])} / '
        f'{p["loc"]:,} lines / {p["year"]}{link}</p>\n'
        f'  <p class="f-where">{html.escape(p["why"])}</p>\n'
        f'</article>')

out = (tmpl.replace('{{NOSCRIPT_PROJECTS}}', '\n'.join(parts))
           .replace('{{BUILDINGS}}', f'{meta["buildings"]:,} buildings'))
assert '{{' not in out, 'unfilled placeholder'
open('index.html', 'w').write(out)
print(f'index.html written: {meta["buildings"]} buildings, {len(meta["projects"])} projects')
PY
