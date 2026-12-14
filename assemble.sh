#!/bin/bash
# index.tmpl.html + mesh.svg -> index.html. The SVG has to be inline so it can
# inherit the page's colour variables and so the towers can be links.
# The caption's numbers come from mesh.stats.json, written by build_mesh.py.
set -euo pipefail
cd "$(dirname "$0")"
python3 -I - <<'PY'
import json
tmpl = open('index.tmpl.html').read()
mesh = open('mesh.svg').read()
stats = json.load(open('mesh.stats.json'))
out = (tmpl.replace('<!--MESH-->', mesh)
           .replace('{{BUILDINGS}}', f"{stats['buildings']:,}")
           .replace('{{PCT_LEVELS}}', str(stats['pct_levels'])))
assert '{{' not in out.split('<svg')[0] + out.split('</svg>')[-1], 'unfilled placeholder'
open('index.html', 'w').write(out)
print(f"index.html written: {stats['buildings']} buildings, {stats['towers']} towers")
PY
