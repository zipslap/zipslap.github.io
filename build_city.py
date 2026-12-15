#!/usr/bin/env python3
"""Cut the city the site runs on out of the H&F 3D model.

Everything stays in WGS84 lon/lat from source to screen: MapLibre does the
projection, so there is no hand-rolled coordinate transform to drift.

In:  ~/hf-3d-map/web/data/{buildings,roads,green,water,railway}.geojson
     map/data/projects.geojson  (project metadata)
Out: data/{city,roads,green,water,rail,meta}.json

Projects are not markers. Each one is given a building that is already in the
model: the building carries a "pj" property and clicking it opens the project.
Run: python3 -I build_city.py
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.expanduser('~/hf-3d-map/web/data')
OUT = os.path.join(HERE, 'data')

# The window: Wormwood Scrubs and White City down to Shepherd's Bush and
# Brook Green, Westfield and Television Centre in the middle. Wide enough that
# the city runs past every edge of the screen - no empty ground in the frame -
# and still small enough to send over a wire.
WEST, EAST, SOUTH, NORTH = -0.2500, -0.2000, 51.4960, 51.5250
SIMPLIFY_M = 1.4          # polygon simplification tolerance, metres
MIN_AREA = 50             # drop sheds and bin stores
PRECISION = 5             # decimal places kept (~1.1 m)

# Host buildings: each project is given a building that already exists in the
# model. They are picked for the skyline, not for any link to the project, and
# they are spread out so no two sit on top of each other.
HOST_MIN_AREA = 500       # square metres: big enough to aim at
HOST_MIN_GAP = 260        # metres between two hosts
ZONE_RADIUS = 520         # metres searched around each zone centre to start with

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
    feats, catalog, used = [], [], 0
    for f in load('buildings'):
        p = f['properties']
        c = centre(f['geometry'])
        if not c or not in_window(*c):
            continue
        area = float(p.get('area_m2') or 0)
        if area < MIN_AREA:
            continue
        rings = clean_polygon(f['geometry'], c[1])
        if not rings:
            continue
        h = float(p.get('h') or 8.0)
        props = {'h': round(h, 1), 'u': p.get('use') or 'other'}
        if p.get('name') and area > 2000:
            props['n'] = p['name']
        feat = {'type': 'Feature', 'id': used,
                'properties': props,
                'geometry': {'type': 'Polygon', 'coordinates': rings}}
        catalog.append({'id': used, 'feat': feat, 'centre': c, 'h': h, 'area': area})
        feats.append(feat)
        used += 1
    return feats, catalog


def pick_hosts(catalog, n, avoid=()):
    """n buildings from the model: one near each corner and one in the middle.

    Nothing here looks at the projects. The zones come first, the tallest
    sizeable building in each zone is taken, and the projects are dealt onto
    them in order, so no building is claimed to mean anything.
    """
    # fractions of the window: a ring around the middle. Spread enough that no
    # two projects share a street, close enough that the opening shot holds all
    # five even on a phone
    zones = [(0.34, 0.36), (0.36, 0.70), (0.64, 0.34), (0.66, 0.68), (0.50, 0.50)][:n]
    pool = [b for b in catalog if b['area'] >= HOST_MIN_AREA]
    hosts = list(avoid)          # kept out of the way, not handed to a project
    keep = len(hosts)
    for fx, fy in zones:
        zlon = WEST + (EAST - WEST) * fx
        zlat = SOUTH + (NORTH - SOUTH) * fy
        kx = mlon(zlat)
        def far_enough(b):
            lon, lat = b['centre']
            return all(math.hypot((lon - h['centre'][0]) * kx,
                                  (lat - h['centre'][1]) * MLAT) >= HOST_MIN_GAP
                       for h in hosts)
        def within(b, radius):
            lon, lat = b['centre']
            return math.hypot((lon - zlon) * kx, (lat - zlat) * MLAT) <= radius
        chosen = None
        radius = ZONE_RADIUS
        while chosen is None and radius < 2000:
            near = [b for b in pool if within(b, radius) and far_enough(b)]
            near.sort(key=lambda b: (-b['h'], -b['area'], b['id']))
            chosen = near[0] if near else None
            radius *= 1.5
        if chosen is None:
            sys.exit('no host building found for zone %.2f,%.2f' % (fx, fy))
        pool.remove(chosen)
        hosts.append(chosen)
    return hosts[keep:]


def build_projects(catalog):
    src_feats = json.load(open(os.path.join(HERE, 'map/data/projects.geojson')))['features']
    src_feats.sort(key=lambda f: f['properties']['n'])
    # the one project that is the model itself gets the reference point of the
    # skyline: the tallest building in the window. The rest take the zone picks.
    landmark = max((b for b in catalog if b['area'] >= HOST_MIN_AREA),
                   key=lambda b: (b['h'], b['area']))
    taken = {f['properties']['id']: landmark
             for f in src_feats if f['properties']['anchor']['type'] == 'landmark'}
    rest = [f for f in src_feats if f['properties']['id'] not in taken]
    pool = [b for b in catalog if b['id'] != landmark['id']]
    zone_hosts = iter(pick_hosts(pool, len(rest), avoid=[landmark]))
    hosts = [taken[f['properties']['id']] if f['properties']['id'] in taken else next(zone_hosts)
             for f in src_feats]
    index = []
    for f, host in zip(src_feats, hosts):
        p = dict(f['properties'])
        anchor = p.pop('anchor')
        entry = {k: p[k] for k in ('id', 'n', 'title', 'short', 'blurb', 'detail',
                                   'points', 'stack', 'status', 'year', 'url', 'loc')}
        if p.get('image'):
            entry['image'] = p['image']
        entry['why'] = anchor['why']
        entry['lights'] = bool(p.get('lights'))
        entry['building'] = host['id']
        entry['building_name'] = host['feat']['properties'].get('n')
        entry['height'] = round(host['h'], 1)
        entry['centre'] = [round(host['centre'][0], PRECISION),
                           round(host['centre'][1], PRECISION)]
        host['feat']['properties']['pj'] = p['id']
        index.append(entry)
    index.sort(key=lambda e: e['n'])
    return index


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

    buildings, catalog = build_buildings()
    index = build_projects(catalog)       # tags the host buildings before they are written
    write('city', buildings)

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
                           'The buildings that carry a project are stand-ins, not its address.'}
    with open(os.path.join(OUT, 'meta.json'), 'w') as fh:
        json.dump(meta, fh, indent=1)
    print(f"  data/meta.json    {len(index)} projects, {len(buildings)} buildings")


if __name__ == '__main__':
    main()
