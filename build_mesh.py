#!/usr/bin/env python3
"""Build mesh.svg: an isometric slice of Hammersmith & Fulham from the OSM
build, with the five projects standing in it as towers you can click.

Source: ~/hf-3d-map/web/data/buildings.geojson (OSM, heights mostly modelled)
        map/data/projects.geojson (the towers; height is linear in lines of code)
Run:    python3 -I build_mesh.py   then  ./assemble.sh
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
BUILDINGS = os.path.expanduser('~/hf-3d-map/web/data/buildings.geojson')
PROJECTS = os.path.join(HERE, 'map/data/projects.geojson')
OUT = os.path.join(HERE, 'mesh.svg')

# window: the open ground where the towers sit, plus the streets around it
LON0, LAT0 = -0.2318, 51.5205          # scene centre
HALF_W, HALF_H = 980, 700              # metres, half-width / half-height of the window
PPM = 1.30                             # pixels per metre on the ground
ZS = 1.70                              # vertical exaggeration: makes walls read as walls
ISO_X, ISO_Y = math.cos(math.radians(30)), math.sin(math.radians(30))
AZ = math.radians(-22)                 # rotation: puts the line of towers across the view, not into it
PAN_LEFT = 0.46                        # blank fraction added to the left of the frame
TOWER_Z = 0.50                         # towers drawn at half height (still linear in lines of code)

MLON = 111320 * math.cos(math.radians(LAT0))
MLAT = 110540


def metres(lon, lat):
    x, y = (lon - LON0) * MLON, (lat - LAT0) * MLAT
    return x * math.cos(AZ) - y * math.sin(AZ), x * math.sin(AZ) + y * math.cos(AZ)


def project(x, y, z):
    return ((x - y) * ISO_X * PPM, (x + y) * ISO_Y * PPM - z * ZS * PPM)


def shoelace(pts):
    return sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1]
               for i in range(len(pts))) / 2


def d(pts):
    return 'M' + 'L'.join(f'{round(x)} {round(y)}' for x, y in pts) + 'Z'


def solid(ring, h, base=0.0):
    """-> (sunlit walls, shaded walls, roof), each an SVG path string.

    Two visible wall faces per corner, and they are given different tones:
    without that the whole solid reads as one flat silhouette."""
    if shoelace(ring) < 0:              # make it counter-clockwise, so the
        ring = ring[::-1]               # edge normals below point outwards
    top = [project(x, y, h) for x, y in ring]
    bot = [project(x, y, base) for x, y in ring]
    lit, shade = [], []
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        ex, ey = ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]
        # outward normal of this edge is (ey, -ex); the viewer looks along
        # (+1, +1), so the face is visible when (ey, -ex) . (1, 1) > 0
        if ey - ex <= 0:
            continue
        quad = [top[i], top[j], bot[j], bot[i]]
        (lit if ex + ey > 0 else shade).append(d(quad))   # east-ish faces catch the light
    return ''.join(lit), ''.join(shade), d(top)


def silhouette(ring, h):
    """Convex hull of the whole solid, for a generous click target."""
    pts = [project(x, y, h) for x, y in ring] + [project(x, y, 0) for x, y in ring]
    pts = sorted(set((round(p[0]), round(p[1])) for p in pts))
    def half(ps):
        out = []
        for p in ps:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - \
                                   (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 0:
                out.pop()
            out.append(p)
        return out
    return d(half(pts)[:-1] + half(pts[::-1])[:-1])


def ring_of(geom):
    if geom['type'] == 'Polygon':
        ring = geom['coordinates'][0]
    elif geom['type'] == 'MultiPolygon':
        ring = max(geom['coordinates'], key=lambda p: len(p[0]))[0]
    else:
        return None
    if len(ring) > 1 and ring[0] == ring[-1]:
        ring = ring[:-1]
    return ring if len(ring) >= 3 else None


def main():
    if not os.path.exists(BUILDINGS):
        sys.exit(f'missing {BUILDINGS} — the H&F 3D build is where the buildings come from')

    projects = json.load(open(PROJECTS))['features']
    data = json.load(open(BUILDINGS))

    kept, hsrc = [], {}
    for f in data['features']:
        p = f['properties']
        ring = ring_of(f['geometry'])
        if not ring:
            continue
        lon = sum(c[0] for c in ring) / len(ring)
        lat = sum(c[1] for c in ring) / len(ring)
        cx, cy = metres(lon, lat)
        if abs(cx) > HALF_W or abs(cy) > HALF_H:
            continue
        h = p.get('h') or 6.0
        mring = [metres(*c) for c in ring]
        if abs(shoelace(mring)) < 12:            # drop slivers
            continue
        kept.append((cx + cy, mring, h, p.get('min_h') or 0.0))
        hsrc[p.get('h_src', 'unknown')] = hsrc.get(p.get('h_src', 'unknown'), 0) + 1

    kept.sort(key=lambda b: b[0])                # painter's algorithm: far first

    body = ['<g class="city" aria-hidden="true">']
    for _, ring, h, base in kept:
        lit, shade, roof = solid(ring, h, base)
        if lit:
            body.append(f'<path class="w" d="{lit}"/>')
        if shade:
            body.append(f'<path class="v" d="{shade}"/>')
        body.append(f'<path class="r" d="{roof}"/>')
    body.append('</g>')

    # the towers, drawn last so they sit in front of everything
    body.append('<g class="towers">')
    towers = []
    for f in projects:
        ring = ring_of(f['geometry'])
        mring = [metres(*c) for c in ring]
        towers.append((sum(x + y for x, y in mring) / len(mring), f['properties'], mring))
    towers.sort(key=lambda t: t[0])
    tops = []
    for depth, p, mring in towers:
        th = p['h'] * TOWER_Z
        cx = sum(x for x, y in mring) / len(mring)
        cy = sum(y for x, y in mring) / len(mring)
        tops.append(project(cx, cy, th))
    # Labels hang from two lines above the tallest roof rather than from each
    # roof: otherwise a tall tower's label collides with a short neighbour's.
    ceiling = min(y for _x, y in tops) - 150
    by_x = sorted(range(len(towers)), key=lambda i: tops[i][0])
    level = {i: r % 2 for r, i in enumerate(by_x)}

    for k, (depth, p, mring) in enumerate(towers):
        th = p['h'] * TOWER_Z
        lit, shade, roof = solid(mring, th)
        lx, ly = tops[k]
        label_y = ceiling - 210 * level[k]          # two heights, alternating across the frame
        lead = round(ly - label_y)                  # length of the leader line up to it
        body.append(
            f'<a class="tower" href="#{p["id"]}" data-id="{p["id"]}" data-depth="{depth:.0f}" '
            f'aria-label="{p["n"]} {p["title"]}">'
            f'<path class="tw" d="{lit}"/><path class="tv" d="{shade}"/><path class="tr" d="{roof}"/>'
            f'<path class="thit" d="{silhouette(mring, th)}"/>'
            f'<g class="tlab" transform="translate({round(lx)} {round(ly)})">'
            f'<line class="tlead" x1="0" y1="-4" x2="0" y2="{-lead}"/>'
            f'<text class="tn" x="0" y="{-lead - 26}">{p["n"]}</text>'
            f'<text class="tt" x="0" y="{-lead - 86}">{p.get("short", p["title"])}</text>'
            f'</g></a>')
    body.append('</g>')

    corners = [project(sx * HALF_W, sy * HALF_H, 0)
               for sx, sy in ((-1, -1), (-1, 1), (1, -1), (1, 1))]
    xs = [c[0] for c in corners]
    ys = [c[1] for c in corners] + [min(y for _x, y in tops) - 560]   # room for the labels
    pad = 40
    x0, y0 = min(xs) - pad, min(ys) - pad
    w, h = max(xs) - min(xs) + 2 * pad, max(ys) - min(ys) + 2 * pad
    pan = PAN_LEFT * w          # empty room on the left, for the headline to sit in
    vb = (round(x0 - pan), round(y0), round(w + pan), round(h))
    # a close crop on the towers, for narrow screens where the whole borough
    # would shrink to nothing: their footprints, their labels, and some context
    txs = [t[0] for t in tops]
    tys = [t[1] for t in tops]
    tw = (max(txs) - min(txs)) or 600
    cx0, cx1 = min(txs) - tw * 0.42, max(txs) + tw * 0.42
    cy0, cy1 = min(tys) - 1180, max(tys) + 520
    tight = (round(cx0), round(cy0), round(cx1 - cx0), round(cy1 - cy0))

    svg = (f'<svg class="mesh" viewBox="{vb[0]} {vb[1]} {vb[2]} {vb[3]}" '
           f'data-vb-wide="{vb[0]} {vb[1]} {vb[2]} {vb[3]}" '
           f'data-vb-tight="{tight[0]} {tight[1]} {tight[2]} {tight[3]}" '
           f'xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" '
           f'role="group" aria-label="Hammersmith &amp; Fulham, with the five projects as towers">\n'
           + '\n'.join(body) + '\n</svg>\n')
    open(OUT, 'w').write(svg)
    levels = hsrc.get('levels', 0)
    stats = {'buildings': len(kept), 'towers': len(projects),
             'pct_levels': round(100 * levels / max(len(kept), 1)),
             'height_sources': hsrc}
    json.dump(stats, open(os.path.join(HERE, 'mesh.stats.json'), 'w'), indent=1)
    print(f'{OUT}: {len(kept)} buildings, {len(projects)} towers, '
          f'{os.path.getsize(OUT)/1024:.0f} KB, viewBox {vb}')
    print('height sources:', dict(sorted(hsrc.items(), key=lambda kv: -kv[1])))


if __name__ == '__main__':
    main()
