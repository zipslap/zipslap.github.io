#!/usr/bin/env python3
"""Cut the city the site runs on out of the H&F 3D model.

Everything stays in WGS84 lon/lat from source to screen: MapLibre does the
projection, so there is no hand-rolled coordinate transform to drift.

In:  ~/hf-3d-map/web/data/{buildings,roads,green,water,railway}.geojson
     map/data/projects.geojson  (metadata + the geographical anchor of each project)
Out: data/{city,roads,green,water,rail,projects,meta}.json
Run: python3 -I build_city.py
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.expanduser('~/hf-3d-map/web/data')
OUT = os.path.join(HERE, 'data')

# The window: White City, Wormwood Scrubs, the Hammersmith Hospital campus,
# Television Centre and Westfield. Big enough to read as a city, small enough
# to send over a wire.
WEST, EAST, SOUTH, NORTH = -0.2435, -0.2115, 51.5035, 51.5235
SIMPLIFY_M = 0.7          # polygon simplification tolerance, metres
MIN_AREA = 25             # drop sheds and bin stores
PRECISION = 6             # decimal places kept (~0.11 m)

# Marker height: linear in lines of code reads as a bar chart dropped on a city,
# so it is compressed. Still monotonic, still honest about relative scale.
MARK_MIN, MARK_SPAN, MARK_POW = 28.0, 95.0, 0.55

MLAT = 110540.0


def mlon(lat):
    return 111320.0 * math.cos(math.radians(lat))


def centre(geom):
    t = geom['type']
    c = geom['coordinates']
    ring = (c[0] if t == 'Polygon' else
            c[0][0] if t == 'MultiPolygon' else
            c if t == 'LineString' else
            c[0] if t == 'MultiLineString' else None)
    if not ring:
        return None
    return sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)


def in_window(lon, lat):
    return WEST <= lon <= EAST and SOUTH <= lat <= NORTH


def simplify(pts, tol_m, lat):
    """Douglas-Peucker in metres, on lon/lat input."""
    if len(pts) < 3:
        return pts
    kx, ky = mlon(lat), MLAT
    tol = tol_m
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a][0] * kx, pts[a][1] * ky
        bx, by = pts[b][0] * kx, pts[b][1] * ky
        dx, dy = bx - ax, by - ay
        den = math.hypot(dx, dy) or 1e-9
        worst, wi = 0.0, None
        for i in range(a + 1, b):
            px, py = pts[i][0] * kx, pts[i][1] * ky
            dist = abs(dy * px - dx * py + bx * ay - by * ax) / den
            if dist > worst:
                worst, wi = dist, i
        if wi is not None and worst > tol:
            keep[wi] = True
            stack += [(a, wi), (wi, b)]
    return [p for p, k in zip(pts, keep) if k]


def round_pts(pts):
    return [[round(x, PRECISION), round(y, PRECISION)] for x, y in pts]


def clean_polygon(geom, lat):
    """Outer ring only, simplified, closed. Holes are not worth their bytes here."""
    t = geom['type']
    rings = ([geom['coordinates'][0]] if t == 'Polygon' else
             [max(poly, key=lambda r: len(r[0]))[0] for poly in [geom['coordinates']]]
             if t == 'MultiPolygon' else [])
    out = []
    for ring in rings:
        r = ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else ring
        r = simplify(r, SIMPLIFY_M, lat)
        if len(r) < 3:
            continue
        r = round_pts(r)
        out.append(r + [r[0]])
    return out


def load(name):
    with open(os.path.join(SRC, name + '.geojson')) as fh:
        return json.load(fh)['features']


def write(name, features, **extra):
    fc = {'type': 'FeatureCollection', 'features': features}
    fc.update(extra)
    path = os.path.join(OUT, name + '.json')
    with open(path, 'w') as fh:
        json.dump(fc, fh, separators=(',', ':'))
    print(f'  data/{name}.json  {len(features):5d} features  {os.path.getsize(path)/1024:7.0f} KB')


def build_buildings():
    feats, by_fid, used = [], {}, 0
    for f in load('buildings'):
        p = f['properties']
        c = centre(f['geometry'])
        if not c or not in_window(*c):
            continue
        if (p.get('area_m2') or 0) < MIN_AREA:
            continue
        rings = clean_polygon(f['geometry'], c[1])
        if not rings:
            continue
        h = float(p.get('h') or 8.0)
        props = {'h': round(h, 1), 'u': p.get('use') or 'other'}
        if p.get('name') and (p.get('area_m2') or 0) > 2000:
            props['n'] = p['name']
        feat = {'type': 'Feature', 'id': used,
                'properties': props,
                'geometry': {'type': 'Polygon', 'coordinates': rings}}
        by_fid[p.get('fid')] = (used, feat, c, h)
        feats.append(feat)
        used += 1
    return feats, by_fid


def ground_ring(lon, lat, radius_m, sides=6):
    kx, ky = mlon(lat), MLAT
    ring = []
    for i in range(sides):
        a = 2 * math.pi * i / sides + math.pi / 6
        ring.append([round(lon + radius_m * math.cos(a) / kx, PRECISION),
                     round(lat + radius_m * math.sin(a) / ky, PRECISION)])
    return ring + [ring[0]]


def build_projects(by_fid):
    src = json.load(open(os.path.join(HERE, 'map/data/projects.geojson')))['features']
    loc_max = max(f['properties']['loc'] for f in src)
    out, index = [], []
    for f in src:
        p = dict(f['properties'])
        anchor = p.pop('anchor')
        height = MARK_MIN + MARK_SPAN * (p['loc'] / loc_max) ** MARK_POW
        entry = {k: p[k] for k in ('id', 'n', 'title', 'short', 'blurb', 'stack',
                                   'status', 'year', 'url', 'loc')}
        entry['anchor'] = anchor['type']
        entry['why'] = anchor['why']
        entry['height'] = round(height, 1)

        if anchor['type'] == 'city':
            entry['centre'] = [round((WEST + EAST) / 2, PRECISION),
                               round((SOUTH + NORTH) / 2, PRECISION)]
            entry['base'] = 0
            index.append(entry)
            continue

        if anchor['type'] == 'building':
            hit = by_fid.get(anchor['fid'])
            if not hit:
                sys.exit(f"project {p['id']}: fid {anchor['fid']} is not in the window")
            bid, bfeat, bcentre, bh = hit
            rings = bfeat['geometry']['coordinates']
            base = bh            # the marker grows out of the real building's roof
            lon, lat = bcentre
            entry['building'] = bid
            entry['building_name'] = bfeat['properties'].get('n')
        else:
            lon, lat = anchor['centre']
            rings = [ground_ring(lon, lat, anchor['radius_m'])]
            base = 0.0

        entry['centre'] = [round(lon, PRECISION), round(lat, PRECISION)]
        entry['base'] = round(base, 1)
        index.append(entry)
        out.append({'type': 'Feature', 'id': len(out),
                    'properties': {'id': p['id'], 'n': p['n'], 'short': p['short'],
                                   'base': round(base, 1),
                                   'top': round(base + height, 1)},
                    'geometry': {'type': 'Polygon', 'coordinates': rings}})
    return out, index


def build_lines(name, keep_key, keep_values, classify):
    feats = []
    for f in load(name):
        p = f['properties']
        c = centre(f['geometry'])
        if not c or not in_window(*c):
            continue
        if keep_values is not None and p.get(keep_key) not in keep_values:
            continue
        g = f['geometry']
        parts = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        for part in parts:
            pts = round_pts(simplify(part, SIMPLIFY_M, c[1]))
            if len(pts) < 2:
                continue
            feats.append({'type': 'Feature',
                          'properties': {'k': classify(p)},
                          'geometry': {'type': 'LineString', 'coordinates': pts}})
    return feats


def build_areas(name, test):
    feats = []
    for f in load(name):
        p = f['properties']
        c = centre(f['geometry'])
        if not c or not in_window(*c) or not test(p):
            continue
        rings = clean_polygon(f['geometry'], c[1])
        if not rings:
            continue
        feats.append({'type': 'Feature', 'properties': {},
                      'geometry': {'type': 'Polygon', 'coordinates': rings}})
    return feats


def main():
    if not os.path.isdir(SRC):
        sys.exit(f'missing {SRC} — the H&F 3D build is where the city comes from')
    os.makedirs(OUT, exist_ok=True)
    print('building the city:')

    buildings, by_fid = build_buildings()
    write('city', buildings)

    projects, index = build_projects(by_fid)
    write('projects', projects)

    road_class = {'motorway': 'major', 'trunk': 'major', 'primary': 'major',
                  'secondary': 'mid', 'tertiary': 'mid', 'unclassified': 'minor',
                  'residential': 'minor', 'living_street': 'minor', 'service': 'service'}
    write('roads', build_lines('roads', 'highway', set(road_class), lambda p: road_class[p['highway']]))
    write('rail', build_lines('railway', 'railway', {'rail', 'subway'}, lambda p: p['railway']))
    write('green', build_areas('green', lambda p: (p.get('leisure') in {'park', 'garden', 'pitch', 'playground', 'nature_reserve'}
                                                   or p.get('landuse') in {'grass', 'recreation_ground', 'forest', 'allotments', 'cemetery'}
                                                   or p.get('natural') in {'wood', 'scrub', 'grassland'})))
    write('water', build_areas('water', lambda p: p.get('natural') == 'water' or p.get('water') or p.get('waterway') in {'river', 'canal', 'dock'}))

    meta = {'bounds': [WEST, SOUTH, EAST, NORTH],
            'centre': [round((WEST + EAST) / 2, PRECISION), round((SOUTH + NORTH) / 2, PRECISION)],
            'buildings': len(buildings),
            'projects': index,
            'source': 'OpenStreetMap contributors (ODbL), via the H&F 3D build',
            'height_note': 'Building heights are modelled, mostly from mapped floor counts. '
                           'Project markers are not buildings.'}
    with open(os.path.join(OUT, 'meta.json'), 'w') as fh:
        json.dump(meta, fh, indent=1)
    print(f"  data/meta.json    {len(index)} projects, {len(buildings)} buildings")


if __name__ == '__main__':
    main()
