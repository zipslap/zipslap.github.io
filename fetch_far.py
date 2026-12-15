#!/usr/bin/env python3
"""Cut a ring of far-field massing out of the Greater London extract.

The H&F 3D build is the city this site is made of, but it stops where the
borough's own window stops: 51.45938,-0.26229 to 51.53726,-0.17043. Pulled back
to the zoom floor the camera reaches about 700 m past that on the west side,
and what was there was flat ground with nothing standing on it — the apron
doing its job, and still reading as the end of the world.

So this fills the ring between that window and FAR_* with the coarsest possible
city: big buildings, trunk roads, big parks, water and land use, straight out of
~/hf-3d-map/data/src/greater-london.osm.pbf. Nothing here is ever clickable and
nothing here is in the count on the page — it is scenery for the horizon.

Run it with the H&F build's own interpreter, which is where osmium lives:

    ~/hf-3d-map/.venv/bin/python fetch_far.py

Output: map/data/far/*.geojson  (committed; rerun only to change the ring)
Data (c) OpenStreetMap contributors, ODbL.
"""
import json
import math
import os
import time

import osmium as osm

HERE = os.path.dirname(os.path.abspath(__file__))
PBF = os.path.expanduser('~/hf-3d-map/data/src/greater-london.osm.pbf')
OUT = os.path.join(HERE, 'map', 'data', 'far')

# The ring: inside this, and outside the window the H&F build already covers.
# Keep these in step with FAR_* and SRC_* in build_city.py.
FAR_WEST, FAR_EAST, FAR_SOUTH, FAR_NORTH = -0.2940, -0.1440, 51.4540, 51.5550
SRC_WEST, SRC_EAST, SRC_SOUTH, SRC_NORTH = -0.26229, -0.17043, 51.45938, 51.53726

# Thresholds, matching the far band in build_city.py: at two kilometres a side
# street is a pixel of noise, and it is the big shapes that say the city carries
# on. Everything here is cheap or it is not worth having.
MIN_AREA = 400
GREEN_AREA = 12000
GROUND_AREA = 8000
PRECISION = 5

MLAT = 110540.0
TYPE_HEIGHT = {
    'house': 9, 'detached': 9, 'semidetached_house': 9, 'terrace': 10, 'residential': 10, 'bungalow': 5,
    'apartments': 16, 'flats': 16, 'dormitory': 14, 'hotel': 20,
    'commercial': 14, 'office': 18, 'retail': 8, 'supermarket': 8,
    'industrial': 10, 'warehouse': 9, 'factory': 12, 'service': 5,
    'garage': 3, 'garages': 3, 'shed': 3, 'carport': 3, 'roof': 4,
    'church': 15, 'chapel': 9, 'cathedral': 30, 'mosque': 14, 'synagogue': 12, 'temple': 12,
    'school': 11, 'kindergarten': 6, 'university': 16, 'college': 14, 'hospital': 18,
    'civic': 12, 'public': 12, 'government': 14, 'train_station': 10, 'transportation': 8,
    'stadium': 25, 'sports_hall': 10, 'hangar': 12, 'parking': 9, 'construction': 8,
}
DEFAULT_H = 9

GREEN_LEISURE = {'park', 'garden', 'pitch', 'playground', 'recreation_ground', 'nature_reserve', 'golf_course'}
GREEN_LANDUSE = {'grass', 'forest', 'recreation_ground', 'cemetery', 'allotments'}
GREEN_NATURAL = {'wood', 'scrub', 'grassland'}
GROUND_LANDUSE = {'residential', 'retail', 'commercial', 'railway', 'industrial',
                  'construction', 'brownfield', 'garages'}
ROAD_KINDS = {'motorway', 'trunk', 'primary', 'secondary'}
RAIL_KINDS = {'rail', 'subway'}


def mlon(lat):
    return 111320.0 * math.cos(math.radians(lat))


def num(v):
    try:
        return float(str(v).split()[0].replace(',', '.'))
    except (TypeError, ValueError):
        return None


def height(t):
    h = num(t.get('height')) or num(t.get('building:height'))
    if h and 0.5 <= h <= 400:
        return round(h, 1)
    lv = num(t.get('building:levels'))
    if lv and 0 < lv <= 120:
        return round(lv * 3.0 + (num(t.get('roof:levels')) or 0) * 1.5 + 0.5, 1)
    return float(TYPE_HEIGHT.get(t.get('building'), DEFAULT_H))


def ring_area(ring):
    lat = sum(p[1] for p in ring) / len(ring)
    kx, ky = mlon(lat), MLAT
    s = 0.0
    for i in range(len(ring) - 1):
        x1, y1 = ring[i][0] * kx, ring[i][1] * ky
        x2, y2 = ring[i + 1][0] * kx, ring[i + 1][1] * ky
        s += x1 * y2 - x2 * y1
    return abs(s) / 2.0


def centre(coords):
    pts = coords
    while isinstance(pts[0][0], list):
        pts = pts[0]
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def in_ring(lon, lat):
    """Inside the far window, and outside what the H&F build already has."""
    if not (FAR_WEST <= lon <= FAR_EAST and FAR_SOUTH <= lat <= FAR_NORTH):
        return False
    return not (SRC_WEST <= lon <= SRC_EAST and SRC_SOUTH <= lat <= SRC_NORTH)


def round_geom(g):
    def r(x):
        if isinstance(x[0], list):
            return [r(y) for y in x]
        return [round(x[0], PRECISION), round(x[1], PRECISION)]
    return {'type': g['type'], 'coordinates': r(g['coordinates'])}


def main():
    if not os.path.exists(PBF):
        raise SystemExit(f'missing {PBF} — the Greater London extract is where the ring comes from')
    os.makedirs(OUT, exist_ok=True)
    layers = {k: [] for k in ('buildings', 'green', 'water', 'roads', 'rail', 'landuse')}
    gj = osm.geom.GeoJSONFactory()
    t0 = time.time()
    bits = osm.osm.osm_entity_bits
    fp = (osm.FileProcessor(str(PBF), bits.NODE | bits.WAY | bits.AREA)
          .with_locations().with_areas()
          .with_filter(osm.filter.EntityFilter(bits.WAY | bits.AREA)))
    for o in fp:
        if not o.tags:
            continue
        t = {x.k: x.v for x in o.tags}
        if o.is_area():
            kind = None
            if t.get('building', 'no') != 'no':
                kind = 'buildings'
            elif (t.get('leisure') in GREEN_LEISURE or t.get('landuse') in GREEN_LANDUSE
                  or t.get('natural') in GREEN_NATURAL):
                kind = 'green'
            elif t.get('natural') == 'water' or t.get('waterway') in ('riverbank', 'dock'):
                kind = 'water'
            elif t.get('landuse') in GROUND_LANDUSE:
                kind = 'landuse'
            if kind is None:
                continue
            try:
                geom = json.loads(gj.create_multipolygon(o))
            except (RuntimeError, osm.InvalidLocationError):
                continue
            if not geom['coordinates']:
                continue
            if len(geom['coordinates']) == 1:
                geom = {'type': 'Polygon', 'coordinates': geom['coordinates'][0]}
            c = centre(geom['coordinates'])
            if not in_ring(*c):
                continue
            outer = geom['coordinates'][0] if geom['type'] == 'Polygon' else geom['coordinates'][0][0]
            area = ring_area(outer)
            floor = {'buildings': MIN_AREA, 'green': GREEN_AREA,
                     'landuse': GROUND_AREA, 'water': 0}[kind]
            if area < floor:
                continue
            # Only the tags the build actually keys off: build_areas and
            # build_ground test them by name, so a feature that arrives with no
            # properties is silently dropped — which is exactly what happened
            # to the first run's parks and water.
            if kind == 'buildings':
                props = {'h': height(t), 'area_m2': round(area, 1)}
            elif kind == 'landuse':
                props = {'landuse': t.get('landuse')}
            else:
                props = {k: v for k, v in t.items()
                         if k in ('leisure', 'landuse', 'natural', 'water', 'waterway')}
            layers[kind].append({'type': 'Feature', 'properties': props,
                                 'geometry': round_geom(geom)})
        elif o.is_way():
            kind = None
            if t.get('highway') in ROAD_KINDS and t.get('area') != 'yes':
                kind = 'roads'
            elif t.get('railway') in RAIL_KINDS:
                kind = 'rail'
            if kind is None:
                continue
            try:
                geom = json.loads(gj.create_linestring(o))
            except (RuntimeError, osm.InvalidLocationError):
                continue
            pts = geom['coordinates']
            if len(pts) < 2:
                continue
            c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
            if not in_ring(*c):
                continue
            props = {'highway': t.get('highway')} if kind == 'roads' else {'railway': t.get('railway')}
            layers[kind].append({'type': 'Feature', 'properties': props,
                                 'geometry': round_geom(geom)})

    for name, feats in layers.items():
        p = os.path.join(OUT, name + '.geojson')
        with open(p, 'w') as fh:
            json.dump({'type': 'FeatureCollection', 'features': feats}, fh, separators=(',', ':'))
        print(f'  {name:10s} {len(feats):>7,} features  {os.path.getsize(p)/1e6:5.1f} MB')
    print(f'done in {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
