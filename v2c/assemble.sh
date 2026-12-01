#!/bin/bash
# Inlines mesh.svg into index.tmpl.html -> index.html (the SVG must be inline to
# inherit the page's colour variables). Re-run after regenerating mesh.svg.
set -euo pipefail
cd "$(dirname "$0")"
python3 - <<'PY'
tmpl = open('index.tmpl.html').read()
mesh = open('mesh.svg').read()
open('index.html', 'w').write(tmpl.replace('<!--MESH-->', mesh))
print('index.html written')
PY
