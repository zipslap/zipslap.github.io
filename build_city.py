#!/usr/bin/env python3
"""Cut the city the site runs on out of the H&F 3D model.

Everything stays in WGS84 lon/lat from source to screen: MapLibre does the
projection, so there is no hand-rolled coordinate transform to drift.

In:  ~/hf-3d-map/web/data/{buildings,roads,green,water,railway}.geojson
     map/data/projects.geojson  (project metadata)
     map/data/cv.json           (the CV, carried by its own building)
Out: data/{city,roads,green,water,rail,meta}.json

Projects are not markers. Each one is given a BLOCK of buildings already in
the model -- an anchor chosen for the skyline plus its nearest neighbours --
and every building in it carries the same "pj" property, so the whole block
lights at once and clicking any of it opens the project. One building was the
earlier design and it was useless: too small to find or to point at.
Run: python3 -I build_city.py
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.expanduser('~/hf-3d-map/web/data')
# The ring past the H&F build's own window, cut out of the Greater London
# extract by fetch_far.py and committed. See the note on FAR_* below.
RING = os.path.join(HERE, 'map', 'data', 'far')
OUT = os.path.join(HERE, 'data')

# Two windows, because the camera must never see the edge of the data.
#
# The CORE is the part you fly around in: Wormwood Scrubs and White City down
# to Shepherd's Bush and Brook Green, Westfield and Television Centre in the
# middle. Everything clickable is in it and every building it has is kept.
#
# The WINDOW around it is the far field. It exists so that the widest shot the
# page allows still has city running off every edge of the screen: out here
# only the big massing is kept, which is all you can read at that distance,
# and it is simplified harder. The two together are what stops the page ever
# showing empty ground.
CORE_WEST, CORE_EAST, CORE_SOUTH, CORE_NORTH = -0.2500, -0.2000, 51.4960, 51.5250
NEAR_WEST, NEAR_EAST, NEAR_SOUTH, NEAR_NORTH = -0.2640, -0.1840, 51.4860, 51.5340
WEST, EAST, SOUTH, NORTH = -0.2640, -0.1740, 51.4720, 51.5370
# And a fourth band past all of it, which exists for one reason: the camera can
# still see a little further than WEST..NORTH when it is turned off square at
# the zoom floor, and what it saw there was nothing. This band carries only
# buildings big enough to read as a block from two kilometres away, so it costs
# almost nothing and there is no corner of the screen without a city in it.
FAR_WEST, FAR_EAST, FAR_SOUTH, FAR_NORTH = -0.2940, -0.1440, 51.4540, 51.5550

# The H&F build stops at its own window, and that was the hole: pulled back to
# the zoom floor the camera reaches about 700 m past it on the west side, which
# was flat apron with nothing standing on it. The ring between this box and
# FAR_* comes from the Greater London extract instead — fetch_far.py writes it
# to map/data/far/, and it is committed, so a normal rebuild never touches the
# .pbf. Every feature is tested against this box by its centroid in both
# places, so nothing can be written twice.
SRC_WEST, SRC_EAST, SRC_SOUTH, SRC_NORTH = -0.26229, -0.17043, 51.45938, 51.53726

# Three levels of detail, because the far field has to look like a city and not
# like a scattering of warehouses: the gaps between the big buildings are what
# read as holes. The NEAR ring keeps terraces and all its streets, so it joins
# up with the core; only the outermost band is thinned, and by then it is a
# texture on the horizon. None of it is Hammersmith & Fulham only — the H&F 3D
# build carries its neighbours too, so this is Kensington, Brent, Ealing and
# Wandsworth filling in the edges.
SIMPLIFY_M = 1.4          # polygon simplification tolerance in the core, metres
MIN_AREA = 24             # drop bin stores, keep everything else: in the
                          # core a gap between two buildings is a gap you can see
PRECISION = 5             # decimal places kept (~1.1 m)

NEAR_SIMPLIFY_M = 3.5
NEAR_MIN_AREA = 40        # a terraced house is 70-90 m2 and the median building
                          # here is 75: anything above that empties the streets
NEAR_GREEN_AREA = 900

# How far the camera may roam. The far field is scenery: it should be on the
# horizon and never under the cursor, so the centre of the camera is held
# inside the core inset by this much. Bigger inset, less of the edge on screen.
ROAM_INSET_LON = 0.009
ROAM_INSET_LAT = 0.006

OUTER_SIMPLIFY_M = 7.0    # the horizon, where nobody can see a doorway
OUTER_MIN_AREA = 50       # still most of the terraces: the gaps between big
                          # buildings are exactly what reads as a hole
OUTER_GREEN_AREA = 3500

FAR_SIMPLIFY_M = 16.0     # past the horizon: a block, not a building
FAR_MIN_AREA = 420        # estates, sheds, schools and nothing else
FAR_GREEN_AREA = 14000
FAR_GROUND_AREA = 9000

# The floor the whole thing stands on reaches further again. It is one
# rectangle, so it costs four points: past the last building the ground simply
# carries on, and the haze (map.setSky in app.js) takes it from there. Without
# it the far side of the data is a straight line with the page behind it, which
# is the one thing that cannot be mistaken for distance.
APRON_LON = 0.090
APRON_LAT = 0.060

# One tolerance and one set of thresholds per band, in band order.
SIMPLIFY = (SIMPLIFY_M, NEAR_SIMPLIFY_M, OUTER_SIMPLIFY_M, FAR_SIMPLIFY_M)
BUILDING_MIN = (MIN_AREA, NEAR_MIN_AREA, OUTER_MIN_AREA, FAR_MIN_AREA)

# Host buildings: each project is given a building that already exists in the
# model. They are picked for the skyline, not for any link to the project.
# HOST_MIN_H is what makes the five read as one set rather than two towers and
# three slabs: every host is a tower, so they all look alike from the air.
# A real building is often several polygons in OSM: a tower and its podium, a
# shopping centre and the roofs over its service yards, a hall and its lean-to.
# Lighting one of them and leaving the rest dark is the most obvious thing
# wrong with a model, and it was most obvious on Westfield, which is the CV.
#
# The hard part is not finding the touching polygons. It is not merging a
# terrace, which is also a row of polygons sharing walls and is emphatically
# not one building. The thing that tells them apart is in the tags: a terraced
# house is addressed and a part of a building is not. So a polygon joins a
# neighbour only when it carries no address and no name of its own *and* the
# neighbour is at least PART_RATIO times its size — a subordinate joining
# something it is plainly a piece of. Two addressed houses never join, two
# named buildings never join, and two equals never join, so nothing can chain
# down a street.
PART_RATIO = 2.0
# One exception, for the hall and its matching second hall: two polygons of
# roughly the same size do join if both are unnamed, unaddressed and bigger
# than any house in London. No terrace reaches this, so nothing chains.
PART_MIN_EQUAL = 600

HOST_MIN_AREA = 500       # square metres: big enough to aim at
HOST_MIN_H = 17           # metres: a host has to stand up out of the city
HOST_TARGET_H = 38        # and the nearest one to this is taken, not the tallest,
                          # so the set comes out as towers of a kind
HOST_MAX_H = 70           # the one building taller than this in the set is the
                          # landmark, and it is the landmark because it is
HOST_MIN_GAP = 300        # metres between two hosts: far enough that two labels
                          # are never fighting for the same patch of screen
ZONE_RADIUS = 480         # metres searched around each zone centre to start with
ZONE_RADIUS_MAX = 820     # and never further: a host that wanders out of its
                          # zone pulls the opening shot wider than it should be

# A project is carried by a CLUSTER of buildings, not by one of them. One
# building in a city of nine thousand is a target a few pixels wide at the
# overview: you cannot find it and you cannot reliably point at it, which is
# the whole complaint. A block of them lights as one, is hit from anywhere
# inside it, and reads from the air as a precinct rather than a pin.
#
# The host is still chosen first and on its own merits -- it is the anchor the
# label and the camera use, and nothing about that changed. The cluster is its
# neighbours, gathered afterwards by distance alone. Nothing here looks at the
# project either, so a cluster is still a stand-in and still not an address.
CLUSTER_RADIUS = 150      # metres from the host's centroid. Roughly a city
                          # block: far enough to gather the buildings that
                          # share the host's ground, near enough that it never
                          # reaches across a main road into the next one
CLUSTER_MIN_AREA = 120    # square metres: a cluster is buildings, not the
                          # sheds and bin stores between them
CLUSTER_MAX = 9           # buildings in a cluster, host included. Past this a
                          # lit block stops reading as one thing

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
    return FAR_WEST <= lon <= FAR_EAST and FAR_SOUTH <= lat <= FAR_NORTH


def in_core(lon, lat):
    return CORE_WEST <= lon <= CORE_EAST and CORE_SOUTH <= lat <= CORE_NORTH


def band(lon, lat):
    """Which level of detail a feature falls in: 0 core, 1 near ring, 2 horizon,
    3 past the horizon (massing only, and only so the corners are never bare)."""
    if in_core(lon, lat):
        return 0
    if NEAR_WEST <= lon <= NEAR_EAST and NEAR_SOUTH <= lat <= NEAR_NORTH:
        return 1
    if WEST <= lon <= EAST and SOUTH <= lat <= NORTH:
        return 2
    return 3


def ring_area(ring):
    """Area of a lon/lat ring in square metres, flat-earth over this window."""
    lat = sum(p[1] for p in ring) / len(ring)
    kx, ky = mlon(lat), MLAT
    s = 0.0
    for i in range(len(ring) - 1):
        ax, ay = ring[i][0] * kx, ring[i][1] * ky
        bx, by = ring[i + 1][0] * kx, ring[i + 1][1] * ky
        s += ax * by - bx * ay
    return abs(s) / 2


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


def clean_polygon(geom, lat, tol=None):
    """Outer ring only, simplified, closed. Holes are not worth their bytes here."""
    t = geom['type']
    rings = ([geom['coordinates'][0]] if t == 'Polygon' else
             [max(poly, key=lambda r: len(r[0]))[0] for poly in [geom['coordinates']]]
             if t == 'MultiPolygon' else [])
    out = []
    for ring in rings:
        r = ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else ring
        r = simplify(r, SIMPLIFY_M if tol is None else tol, lat)
        if len(r) < 3:
            continue
        r = round_pts(r)
        out.append(r + [r[0]])
    return out


def in_src(lon, lat):
    """Inside the window the H&F build itself covers."""
    return SRC_WEST <= lon <= SRC_EAST and SRC_SOUTH <= lat <= SRC_NORTH


def load(name, ring=None):
    """The H&F build's layer, and past its window the ring from the London extract.

    `ring` is the name of the file in map/data/far/ that continues this layer;
    None means the layer stops where the borough build stops (trees, which are
    not drawn out there anyway). A ring feature whose centroid falls back
    inside the H&F window is dropped rather than drawn twice.
    """
    with open(os.path.join(SRC, name + '.geojson')) as fh:
        feats = json.load(fh)['features']
    if ring:
        path = os.path.join(RING, ring + '.geojson')
        if os.path.exists(path):
            with open(path) as fh:
                extra = json.load(fh)['features']
            for f in extra:
                c = centre(f['geometry'])
                if c and not in_src(*c):
                    feats.append(f)
        else:
            print(f'  (no map/data/far/{ring}.geojson — run fetch_far.py for the far ring)')
    return feats


def write(name, features, **extra):
    """A layer, or — with features None — a plain index such as parts.json."""
    fc = dict(extra) if features is None else {'type': 'FeatureCollection', 'features': features}
    if features is not None:
        fc.update(extra)
    path = os.path.join(OUT, name + '.json')
    with open(path, 'w') as fh:
        json.dump(fc, fh, separators=(',', ':'))
    n = len(features) if features is not None else sum(len(v) for v in extra.get('parts', {}).values())
    print(f'  data/{name}.json  {n:5d} features  {os.path.getsize(path)/1024:7.0f} KB')


def group_parts(feats, tags):
    """Which written buildings are parts of the same building. Returns {id: root}.

    Touching is tested on snapped vertices, which is how OSM splits a building
    in the first place: the parts share the nodes of the wall between them.
    """
    root = list(range(len(feats)))

    def find(a):
        while root[a] != a:
            root[a] = root[root[a]]
            a = root[a]
        return a

    def join(a, b):
        ra, rb = find(a), find(b)
        if ra == rb:
            return
        # the root of a group is always its biggest member, so a part added
        # later is measured against the whole thing and not against a sibling
        if tags[ra]['area'] >= tags[rb]['area']:
            root[rb] = ra
        else:
            root[ra] = rb

    at = {}
    for i, f in enumerate(feats):
        for ring in f['geometry']['coordinates']:
            for pt in ring:
                at.setdefault((pt[0], pt[1]), set()).add(i)

    for i, t in enumerate(tags):
        # only a polygon with nothing of its own to be called by can be a part
        if t['name'] or t['addr']:
            continue
        touching = set()
        for ring in feats[i]['geometry']['coordinates']:
            for pt in ring:
                touching |= at.get((pt[0], pt[1]), ())
        touching.discard(i)
        best, best_area = None, t['area'] * PART_RATIO
        for j in touching:
            if tags[j]['area'] >= best_area:
                best, best_area = j, tags[j]['area']
        if best is not None:
            join(i, best)
        elif t['area'] >= PART_MIN_EQUAL:
            for j in touching:
                if (not tags[j]['name'] and not tags[j]['addr']
                        and tags[j]['area'] >= PART_MIN_EQUAL):
                    join(i, j)

    return {i: find(i) for i in range(len(feats))}


def build_buildings():
    feats, catalog, used, core_n = [], [], 0, 0
    tags = []
    for f in load('buildings', 'buildings'):
        p = f['properties']
        c = centre(f['geometry'])
        if not c or not in_window(*c):
            continue
        lod = band(*c)
        core = lod == 0
        area = float(p.get('area_m2') or 0)
        if area < BUILDING_MIN[lod]:
            continue
        rings = clean_polygon(f['geometry'], c[1], SIMPLIFY[lod])
        if not rings:
            continue
        h = float(p.get('h') or 8.0)
        # out of the core a building is massing and nothing else: no use, no
        # name, whole metres. That is most of what the far field costs.
        props = {'h': round(h, 1) if core else round(h)}
        if core:
            props['u'] = p.get('use') or 'other'
            if p.get('name') and area > 2000:
                props['n'] = p['name']
        feat = {'type': 'Feature', 'id': used,
                'properties': props,
                'geometry': {'type': 'Polygon', 'coordinates': rings}}
        if core:
            core_n += 1
            catalog.append({'id': used, 'feat': feat, 'centre': c, 'h': h, 'area': area})
        feats.append(feat)
        # kept out of the written properties: this is only for group_parts
        tags.append({'name': p.get('name') or '', 'addr': p.get('addr') or '', 'area': area})
        used += 1

    # which of them are parts of the same building, and the index the page uses
    # to light all of a building at once
    root = group_parts(feats, tags)
    members = {}
    for i, r in root.items():
        members.setdefault(r, []).append(i)
    parts = {str(r): ids for r, ids in members.items() if len(ids) > 1}
    for r, ids in members.items():
        if len(ids) > 1:
            for i in ids:
                feats[i]['properties']['g'] = r
    return feats, catalog, core_n, parts, root


def pick_hosts(catalog, n, avoid=()):
    """n buildings from the model: one near each corner and one in the middle.

    Nothing here looks at the projects. The zones come first, the tallest
    sizeable building in each zone is taken, and the projects are dealt onto
    them in order, so no building is claimed to mean anything.
    """
    # fractions of the window: a ring around the middle. Spread enough that no
    # two projects share a street, close enough that the opening shot holds all
    # of them even on a phone. The first five are the original ring and must not
    # be reordered -- they are what the published map already stands on, so
    # adding a sixth project moves no existing building. Everything after them
    # is the next ring out, added in the order a new project would claim it.
    ZONES = [(0.34, 0.36), (0.36, 0.70), (0.64, 0.34), (0.66, 0.68), (0.50, 0.50),
             (0.20, 0.52), (0.80, 0.50), (0.50, 0.20), (0.50, 0.80),
             (0.22, 0.24), (0.78, 0.76), (0.24, 0.78), (0.76, 0.22)]
    if n > len(ZONES):
        sys.exit('pick_hosts: %d projects but only %d zones -- add fractions to '
                 'ZONES in pick_hosts()' % (n, len(ZONES)))
    zones = ZONES[:n]
    pool = [b for b in catalog
            if b['area'] >= HOST_MIN_AREA and HOST_MIN_H <= b['h'] <= HOST_MAX_H]
    hosts = list(avoid)          # kept out of the way, not handed to a project
    keep = len(hosts)
    for fx, fy in zones:
        zlon = CORE_WEST + (CORE_EAST - CORE_WEST) * fx
        zlat = CORE_SOUTH + (CORE_NORTH - CORE_SOUTH) * fy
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
        while chosen is None and radius <= ZONE_RADIUS_MAX:
            near = [b for b in pool if within(b, radius) and far_enough(b)]
            near.sort(key=lambda b: (abs(b['h'] - HOST_TARGET_H), -b['area'], b['id']))
            chosen = near[0] if near else None
            radius *= 1.5
        if chosen is None:
            sys.exit('no host building found for zone %.2f,%.2f' % (fx, fy))
        pool.remove(chosen)
        hosts.append(chosen)
    return hosts[keep:]


def gather_cluster(host, catalog, root, claimed):
    """The host and its neighbours, as one block.

    Distinct *buildings*, not polygons: a tower and its podium are one
    neighbour, so a cluster of nine is nine things you can see and not nine
    shapes that happen to touch. `claimed` holds the groups already spoken for
    by another project or by the CV, so no building is ever in two clusters
    and the blocks cannot bleed into each other.
    """
    kx, hlon, hlat = mlon(host['centre'][1]), host['centre'][0], host['centre'][1]
    seen = {root[host['id']]}
    near = []
    for b in catalog:
        g = root[b['id']]
        if g in seen or g in claimed or b['area'] < CLUSTER_MIN_AREA:
            continue
        d = math.hypot((b['centre'][0] - hlon) * kx, (b['centre'][1] - hlat) * MLAT)
        if d <= CLUSTER_RADIUS:
            near.append((d, b['id'], b, g))
    near.sort(key=lambda t: (t[0], t[1]))
    cluster = [host]
    for _, _, b, g in near:
        if len(cluster) >= CLUSTER_MAX:
            break
        if g in seen:
            continue
        seen.add(g)
        cluster.append(b)
    return cluster, seen


def build_projects(catalog, root):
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
    claimed = {root[h['id']] for h in hosts}          # every host, before any gathering
    for f, host in zip(src_feats, hosts):
        p = dict(f['properties'])
        anchor = p.pop('anchor')
        entry = {k: p[k] for k in ('id', 'n', 'title', 'short', 'blurb', 'detail',
                                   'points', 'stack', 'status', 'year', 'url', 'loc')}
        if p.get('image'):
            entry['image'] = p['image']
        entry['lights'] = bool(p.get('lights'))
        cluster, groups = gather_cluster(host, catalog, root, claimed - {root[host['id']]})
        claimed |= groups
        # the anchor: the label hangs off it, the camera is aimed at it, and it
        # is the one the height is quoted from. The rest of the block is its
        # neighbours and is not described anywhere.
        entry['building'] = host['id']
        entry['building_name'] = host['feat']['properties'].get('n')
        entry['height'] = round(host['h'], 1)
        entry['centre'] = [round(host['centre'][0], PRECISION),
                           round(host['centre'][1], PRECISION)]
        # and the block itself, which is what lights and what can be clicked.
        # Written in full so the page does not have to work it out from
        # distances a second time, and so a build is reproducible on paper.
        entry['cluster'] = sorted(b['id'] for b in cluster)
        entry['cluster_n'] = len(cluster)
        entry['cluster_centre'] = [
            round(sum(b['centre'][0] for b in cluster) / len(cluster), PRECISION),
            round(sum(b['centre'][1] for b in cluster) / len(cluster), PRECISION)]
        for b in cluster:
            b['feat']['properties']['pj'] = p['id']
        index.append(entry)
    index.sort(key=lambda e: e['n'])
    return index


def build_cv(catalog, taken_ids):
    """The CV gets a building of its own, and not one of the project zones.

    It is picked on footprint, not height: the biggest slab left in the window,
    so it reads as a terminus rather than one more tower. The building is
    tagged "cv" and the paint rule and the click handler key off that tag, the
    same way "pj" works for a project.
    """
    cv = json.load(open(os.path.join(HERE, 'map/data/cv.json')))
    cv.pop('why', None)
    pool = [b for b in catalog if b['id'] not in taken_ids]
    if not pool:
        sys.exit('no building left for the CV')
    host = max(pool, key=lambda b: (b['area'], b['h'], -b['id']))
    host['feat']['properties']['cv'] = 1
    cv['building'] = host['id']
    cv['building_name'] = host['feat']['properties'].get('n')
    cv['height'] = round(host['h'], 1)
    cv['area'] = round(host['area'])
    cv['centre'] = [round(host['centre'][0], PRECISION),
                    round(host['centre'][1], PRECISION)]
    return cv


def build_lines(name, keep_key, keep_values, classify, outer_kinds=None, far_kinds=None, ring=None):
    feats = []
    for f in load(name, ring):
        p = f['properties']
        c = centre(f['geometry'])
        if not c or not in_window(*c):
            continue
        if keep_values is not None and p.get(keep_key) not in keep_values:
            continue
        lod = band(*c)
        core = lod == 0
        kind = classify(p)
        if lod >= 2 and outer_kinds is not None and kind not in outer_kinds:
            continue
        # past the horizon only the big lines are drawn: at that distance a
        # side street is a pixel of noise, and it is the trunk roads and the
        # railways that say the city carries on
        if lod == 3 and far_kinds is not None and kind not in far_kinds:
            continue
        g = f['geometry']
        parts = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        for part in parts:
            pts = round_pts(simplify(part, SIMPLIFY[lod], c[1]))
            if len(pts) < 2:
                continue
            feats.append({'type': 'Feature',
                          'properties': {'k': kind},
                          'geometry': {'type': 'LineString', 'coordinates': pts}})
    return feats


def build_areas(name, test, mins=(0, 0, 0, 0), ring=None):
    feats = []
    for f in load(name, ring):
        p = f['properties']
        c = centre(f['geometry'])
        if not c or not in_window(*c) or not test(p):
            continue
        lod = band(*c)
        rings = clean_polygon(f['geometry'], c[1], SIMPLIFY[lod])
        if not rings:
            continue
        if mins[lod] and ring_area(rings[0]) < mins[lod]:
            continue
        feats.append({'type': 'Feature', 'properties': {},
                      'geometry': {'type': 'Polygon', 'coordinates': rings}})
    return feats


# Ground cover. Roads over bare ground is the clearest tell that a model has
# run out: the eye reads the gap between streets as a hole, not as a block of
# houses too small to draw. These are OSM's land-use blocks, laid flat under
# everything, so even where the buildings thin out the ground still says what
# kind of place it is — terraces, a retail park, a goods yard.
GROUND_KINDS = {'residential': 'res', 'retail': 'biz', 'commercial': 'biz',
                'railway': 'rail', 'industrial': 'ind', 'construction': 'ind',
                'brownfield': 'ind', 'garages': 'ind'}
GROUND_MIN_AREA = 600


def build_ground():
    feats = []
    for f in load('landuse', 'landuse'):
        kind = GROUND_KINDS.get(f['properties'].get('landuse'))
        if not kind:
            continue
        c = centre(f['geometry'])
        if not c or not in_window(*c):
            continue
        lod = band(*c)
        rings = clean_polygon(f['geometry'], c[1], SIMPLIFY[lod])
        floor = FAR_GROUND_AREA if lod == 3 else GROUND_MIN_AREA
        if not rings or ring_area(rings[0]) < floor:
            continue
        feats.append({'type': 'Feature', 'properties': {'k': kind},
                      'geometry': {'type': 'Polygon', 'coordinates': rings}})
    return feats


def build_trees():
    """Street and park trees, as points.

    A park drawn as one flat polygon is the other way a model reads as empty:
    the ground is there, but nothing stands on it. These are the trees OSM
    records, kept inside the near window only — past that they are smaller
    than a pixel and would cost more than they show.
    """
    feats = []
    for f in load('trees'):
        g = f['geometry']
        c = tuple(g['coordinates'][:2]) if g['type'] == 'Point' else centre(g)
        if not c or not in_window(*c) or band(*c) >= 2:
            continue
        feats.append({'type': 'Feature', 'properties': {},
                      'geometry': {'type': 'Point',
                                   'coordinates': [round(c[0], PRECISION), round(c[1], PRECISION)]}})
    return feats


def build_land():
    """One polygon, and it reaches well past every building.

    Without it, anywhere the model has no feature — Wormwood Scrubs, the Old
    Oak railway lands, a goods yard — is the page background showing through,
    and open ground reads as a hole in the data rather than as open ground.

    It used to be exactly the size of the cut, which meant its edge and the
    edge of the city were the same straight line: zoomed out, or turned off
    square, that line crossed the screen and everything past it was the page.
    An apron is four points, so it is drawn far enough out that the line is
    never in the frame, and the haze does the rest.
    """
    w, e = FAR_WEST - APRON_LON, FAR_EAST + APRON_LON
    s_, n = FAR_SOUTH - APRON_LAT, FAR_NORTH + APRON_LAT
    ring = [[w, s_], [e, s_], [e, n], [w, n], [w, s_]]
    return [{'type': 'Feature', 'properties': {},
             'geometry': {'type': 'Polygon', 'coordinates': [ring]}}]


def main():
    if not os.path.isdir(SRC):
        sys.exit(f'missing {SRC} — the H&F 3D build is where the city comes from')
    os.makedirs(OUT, exist_ok=True)
    print('building the city:')

    buildings, catalog, core_n, parts, root = build_buildings()
    index = build_projects(catalog, root)  # tags the host buildings before they are written
    # the CV may not stand on any building a project has taken, anchor or not
    cv = build_cv(catalog, {b for e in index for b in e['cluster']})

    # A door is the whole building, not the one polygon of it that was picked,
    # and now the whole block, not the one building: build_projects() has
    # already spread "pj" across the block, and this spreads both tags down
    # into the part-polygons of every member.
    # The tag is what every paint rule, the halo, the ring and the click
    # handler key off, so spreading it over the group is the whole mechanism:
    # nothing else has to know that a building can be several shapes.
    for tag in ('pj', 'cv'):
        for feat in [b for b in buildings if tag in b['properties']]:
            for i in parts.get(str(root[feat['id']]), ()):
                buildings[i]['properties'][tag] = feat['properties'][tag]
    write('parts', None, parts=parts)
    write('land', build_land())
    write('ground', build_ground())
    write('trees', build_trees())
    write('city', buildings)

    road_class = {'motorway': 'major', 'trunk': 'major', 'primary': 'major',
                  'secondary': 'mid', 'tertiary': 'mid', 'unclassified': 'minor',
                  'residential': 'minor', 'living_street': 'minor', 'service': 'service'}
    write('roads', build_lines('roads', 'highway', set(road_class), lambda p: road_class[p['highway']],
                               outer_kinds={'major', 'mid'}, far_kinds={'major'}, ring='roads'))
    write('rail', build_lines('railway', 'railway', {'rail', 'subway'}, lambda p: p['railway'], ring='rail'))
    # the closing bracket here used to fall one argument early, so mins and ring
    # went to write() as FeatureCollection members and build_areas never saw
    # them: no park outside the core was ever thinned, and the JSON carried two
    # stray keys. Worth knowing about when adding a layer.
    write('green', build_areas('green',
                               lambda p: (p.get('leisure') in {'park', 'garden', 'pitch', 'playground', 'nature_reserve'}
                                          or p.get('landuse') in {'grass', 'recreation_ground', 'forest', 'allotments', 'cemetery'}
                                          or p.get('natural') in {'wood', 'scrub', 'grassland'}),
                               mins=(0, NEAR_GREEN_AREA, OUTER_GREEN_AREA, FAR_GREEN_AREA), ring='green'))
    write('water', build_areas('water', lambda p: p.get('natural') == 'water' or p.get('water') or p.get('waterway') in {'river', 'canal', 'dock'},
                               mins=(0, 0, 0, FAR_GREEN_AREA), ring='water'))

    # the opening shot is framed on the things you can click, not on the window:
    # every project and the CV sit inside it, so nothing is off screen at the start
    pts = [e['centre'] for e in index] + [cv['centre']]
    frame = [round(min(p[0] for p in pts), PRECISION), round(min(p[1] for p in pts), PRECISION),
             round(max(p[0] for p in pts), PRECISION), round(max(p[1] for p in pts), PRECISION)]

    # 'bounds' is what the camera leash works against, and it stays the dense
    # window: the far band is there to be seen past the edge of it, not to be
    # flown over. 'data' is where the geometry actually stops.
    # The far band is cut to FAR_*, but the H&F 3D build itself stops before
    # that on three sides, so what gets written is the smaller of the two.
    # Report what was written, not what was asked for.
    far = [min(b['geometry']['coordinates'][0][0][0] for b in buildings),
           min(b['geometry']['coordinates'][0][0][1] for b in buildings),
           max(b['geometry']['coordinates'][0][0][0] for b in buildings),
           max(b['geometry']['coordinates'][0][0][1] for b in buildings)]
    meta = {'bounds': [WEST, SOUTH, EAST, NORTH],
            'data': [round(v, PRECISION) for v in far],
            'core': [CORE_WEST, CORE_SOUTH, CORE_EAST, CORE_NORTH],
            'roam': [round(CORE_WEST + ROAM_INSET_LON, PRECISION),
                     round(CORE_SOUTH + ROAM_INSET_LAT, PRECISION),
                     round(CORE_EAST - ROAM_INSET_LON, PRECISION),
                     round(CORE_NORTH - ROAM_INSET_LAT, PRECISION)],
            'frame': frame,
            'centre': [round((frame[0] + frame[2]) / 2, PRECISION),
                       round((frame[1] + frame[3]) / 2, PRECISION)],
            'window_centre': [round((WEST + EAST) / 2, PRECISION), round((SOUTH + NORTH) / 2, PRECISION)],
            # what the page counts is the city you can fly around in; the far
            # field is scenery and is not Hammersmith & Fulham's to claim
            'buildings': core_n,
            'buildings_total': len(buildings),
            'projects': index,
            'cv': cv,
            'source': 'OpenStreetMap contributors (ODbL), via the H&F 3D build',
            'height_note': 'Building heights are modelled, mostly from mapped floor counts. '
                           'The buildings that carry a project are stand-ins, not its address.'}
    with open(os.path.join(OUT, 'meta.json'), 'w') as fh:
        json.dump(meta, fh, indent=1)
    print(f"  data/meta.json    {len(index)} projects + the CV, "
          f"{core_n} buildings in the core, {len(buildings)} drawn")


if __name__ == '__main__':
    main()
