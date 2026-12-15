/* The city is the site.
 *
 * Everything is MapLibre GL in WGS84: the building footprints are the ones
 * OpenStreetMap has, drawn where they are, extruded on the vertical axis only.
 * No projection of my own sits between the data and the screen, so nothing can
 * drift out of place when the camera moves.
 *
 * Nothing on the model is a marker. Each project is carried by a block of
 * buildings already in the model -- a host and its neighbours, all tagged "pj"
 * by build_city.py, and one — the biggest footprint in the window — carries the
 * CV, tagged "cv". The buildings are chosen for the skyline, not for any
 * connection to what they hold, and a door is opened by clicking its building.
 */
(function () {
  'use strict';

  const BG = '#1a1613';                 // warm, dark: the model is lit, the page is not
  const BG_LIGHT = '#e8eaed';           // and the white city, which is the same city in daylight
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COARSE = matchMedia('(hover: none)').matches;
  // The one fixed step the Overview button takes, and the only step there is:
  // the zoom floor is set to exactly the zoom it lands on, so no control and no
  // gesture can pull back past it. The city data is cut wider than that shot
  // (build_city.py keeps a far-field ring), so the screen is always full.
  const ZOOM_STEP = 0.9;
  // Which way the opening shot faces, and it is not a taste decision. Facing
  // north-west, the middle distance from Westfield is Wormwood Scrubs, the Old
  // Oak railway lands and then the edge of the model: sampling the upper band
  // of the screen for buildings scored it at flat zero, which is the dark
  // quarter that kept showing up in the corner. Swept round in 15° steps, east
  // scores highest — the far field becomes Kensington and Earl's Court, and it
  // frames tighter too, because the doors lie east to west.
  const HOME_BEARING = 90;

  const $ = sel => document.querySelector(sel);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* ---------- colour ----------
   * One hue drives the whole model. The ground is dark and warm, the buildings
   * sit above it, and the two kinds of door are the only light things on screen:
   * a project is pale, the CV is gold. */

  let hue = 131;
  // Two of everything below. The model is the same model: what changes is
  // whether it is lit from a night sky or a white one, and that decides every
  // colour on it — a dark city reads by its lights, a white one by its edges,
  // so a door that is white at night has to be ink in daylight and the ground
  // has to go from darker-than-the-page to lighter-than-the-buildings.
  let theme = 'dark';
  const light = () => theme === 'light';
  const hsl = (h, s, l) => `hsl(${h.toFixed(1)}, ${s}%, ${l}%)`;
  const palette = () => (light() ? paleCity() : darkCity());
  const darkCity = () => ({
    bg: BG,
    // the ground the city stands on, and the open land on it: both have to be
    // lighter than the page behind them, or a park reads as a hole
    // Open ground has to be clearly lighter than the page behind it. These
    // were a few points off the background, which made every park, depot and
    // railway cutting — all of them real, all of them drawn — read as a hole
    // in the model rather than as open ground.
    land: hsl(26, 13, 18),
    // Land use under the buildings, so a street with nothing drawn on it still
    // reads as a block of houses rather than as a gap in the model — and these
    // have to be far enough apart to tell at a glance *at every hue*. They were
    // within three points of lightness of each other and of the parks, and at a
    // red hue the whole of Wormwood Scrubs, the Old Oak rail lands and the
    // estates beside them came out as one flat slab: everything drawn, nothing
    // readable, which looks exactly like a hole in the model.
    groundRes: hsl(26, 12, 22),
    groundBiz: hsl(hue, 12, 25),
    groundInd: hsl(28, 8, 20),
    groundRail: hsl(28, 6, 16),
    // a park is the one piece of open ground that has to read as open ground
    // and not as ground the city has not been drawn on: saturation carries it,
    // because the hue is not ours to choose
    green: hsl(hue, 30, 26),
    tree: hsl(hue, 38, 38),
    water: hsl(hue + 60, 30, 20),
    road: hsl(28, 8, 23),
    roadMid: hsl(28, 9, 27),
    roadMajor: hsl(28, 11, 32),
    rail: hsl(28, 7, 25),
    city: hsl(hue, 24, 32),
    cityLow: hsl(hue, 16, 24),
    cityHigh: hsl(hue, 38, 43),
    // a city is not one material: these are the uses OSM actually records,
    // tinted around the chosen hue so the block pattern reads from the air
    useHealth: hsl((hue + 168) % 360, 32, 34),
    useCivic: hsl((hue + 128) % 360, 24, 33),
    useSchool: hsl((hue + 38) % 360, 32, 33),
    useShops: hsl((hue + 16) % 360, 40, 35),
    useWorks: hsl(28, 10, 29),
    cityLit: hsl(hue, 60, 52),
    cityPick: hsl(hue, 70, 58),
    // A building that carries a project is an ordinary building in the city
    // until you point at it: the label is what says it is a door. Only then
    // does it go white — the same white at every hue, because all five have to
    // read as one set and not as five unrelated things that happen to be lit.
    host: '#eef2f5',
    hostHover: '#ffffff',
    hostLit: '#ffffff',
    ring: '#eef2f5',
    ringSel: hsl(hue, 85, 64),
    // the CV keeps its own colour whatever the slider is doing: it is the one
    // thing on the model that is not a project, and it should never blend in
    cv: 'hsl(38, 76%, 54%)',
    cvHover: 'hsl(40, 92%, 66%)',
    cvLit: 'hsl(44, 98%, 72%)',
    cvRing: 'hsl(38, 92%, 62%)',
    // the haze: the model ends somewhere, and this is what it ends in
    skyTop: hsl(24, 24, 7),
    horizon: hsl(26, 20, 13),
    fog: hsl(26, 17, 15)
  });

  /* The white city. Same geometry, daylight.
   *
   * It is not the dark palette with its lightness flipped. Three things have to
   * turn over with it, and each one was wrong the first time: the ground has to
   * end up *darker* than the buildings standing on it, or every block reads as
   * a hole again; the roads have to be the lightest thing on the map rather
   * than the darkest, which is how a paper map does it; and a door cannot be
   * white, because everything is. So a project's building goes to ink and the
   * CV's to a deep gold, and the halo under them darkens the ground instead of
   * lighting it. */
  const paleCity = () => ({
    bg: BG_LIGHT,
    land: hsl(36, 14, 92),
    groundRes: hsl(34, 14, 88),
    groundBiz: hsl(hue, 20, 85),
    groundInd: hsl(28, 8, 83),
    groundRail: hsl(26, 6, 79),
    green: hsl(hue, 48, 80),
    tree: hsl(hue, 46, 44),
    water: hsl(hue + 60, 42, 80),
    // the lightest thing on the map, not the darkest: on paper a street is
    // white and the blocks around it carry the tone
    road: '#fdfcfa',
    roadMid: '#ffffff',
    roadMajor: '#ffffff',
    rail: hsl(28, 8, 62),
    // and the buildings sit a clear step darker than the ground they stand on,
    // so the city reads as solid rather than as a pattern of gaps
    city: hsl(hue, 13, 79),
    cityLow: hsl(32, 9, 85),
    cityHigh: hsl(hue, 20, 64),
    useHealth: hsl((hue + 168) % 360, 34, 78),
    useCivic: hsl((hue + 128) % 360, 27, 78),
    useSchool: hsl((hue + 38) % 360, 34, 77),
    useShops: hsl((hue + 16) % 360, 42, 76),
    useWorks: hsl(30, 13, 80),
    cityLit: hsl(hue, 52, 54),
    cityPick: hsl(hue, 58, 46),
    // a door in daylight is the dark thing, and the same dark at every hue
    host: '#2e2822',
    hostHover: '#16120e',
    hostLit: '#0d0a08',
    ring: '#2e2822',
    ringSel: hsl(hue, 68, 38),
    cv: 'hsl(34, 82%, 46%)',
    cvHover: 'hsl(32, 86%, 39%)',
    cvLit: 'hsl(30, 88%, 33%)',
    cvRing: 'hsl(32, 84%, 41%)',
    skyTop: hsl(206, 34, 82),
    horizon: hsl(40, 34, 96),
    fog: hsl(38, 26, 95)
  });

  /* ---------- the haze ----------
   * The far field is drawn as far as the data goes and then the ground carries
   * on past it as one flat apron, so there is nothing hard to see at the end of
   * the model — but flat ground running to a straight horizon is its own tell.
   * MapLibre's sky is drawn in depth, so distance fades into the horizon colour
   * before it ever reaches the edge: the city does not stop, it dissolves. That
   * is what closes the corners the camera can still see past when it is turned
   * off square at the zoom floor. */
  function sky(p) {
    return {
      'sky-color': p.skyTop,
      'horizon-color': p.horizon,
      'fog-color': p.fog,
      // where the haze starts on the ground, as a fraction of the way to the
      // horizon. Low enough that the far band is well inside it; high enough
      // that nothing you can click is touched by it.
      'fog-ground-blend': 0.58,
      'horizon-fog-blend': 0.6,
      'sky-horizon-blend': 0.86,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 12, 1, 15.5, 0.85, 17.5, 0.5]
    };
  }

  // the model is lit differently in the two palettes: a dark city needs a low,
  // warm sun to pick the faces out, a white one needs a high flat light or
  // every roof goes grey
  function sunlight() {
    return light()
      ? { anchor: 'map', position: [1.5, 210, 56], color: '#ffffff', intensity: 0.26 }
      : { anchor: 'map', position: [1.5, 215, 32], color: '#fff3e2', intensity: 0.5 };
  }

  /* ---------- how a building is painted ---------- */

  // nothing marks a project building until it is pointed at or opened
  function lit(on) {
    return ['case',
      ['any', ['boolean', ['feature-state', 'sel'], false],
              ['boolean', ['feature-state', 'hover'], false]], on, 0];
  }

  function ringColour(p) {
    return ['case', ['boolean', ['feature-state', 'sel'], false], p.ringSel, p.ring];
  }

  function cityColour(p) {
    const sel = ['boolean', ['feature-state', 'sel'], false];
    const hov = ['boolean', ['feature-state', 'hover'], false];
    // height carries the shape of the city; use carries what it is for
    const ramp = ['interpolate', ['linear'], ['get', 'h'], 3, p.cityLow, 12, p.city, 30, p.cityHigh];
    const byUse = ['match', ['get', 'u'],
      'health', p.useHealth,
      'civic', p.useCivic,
      'religious', p.useCivic,
      'education', p.useSchool,
      'commercial', p.useShops,
      'industrial', p.useWorks,
      ramp];                       // housing, sheds and anything unlabelled
    return [
      'case',
      ['all', ['has', 'cv'], sel], p.cvLit,
      ['all', ['has', 'cv'], hov], p.cvHover,
      ['has', 'cv'], p.cv,
      ['all', ['has', 'pj'], sel], p.hostLit,
      ['all', ['has', 'pj'], hov], p.hostHover,
      // no rule for an unpointed-at project building: it takes the city's own
      // colour, like everything else
      sel, p.cityPick,
      hov, p.cityLit,
      cityLit ? p.cityLit : byUse
    ];
  }

  /* ---------- style ---------- */

  function style(p) {
    // maxzoom is the lever that makes a model this size load at all: left at
    // its default of 18, MapLibre cuts a tile pyramid eight levels deeper than
    // anything the page can show, and nearly all of that work is thrown away.
    // The page's own ceiling is 18.5, so tiles cut at 15 are overzoomed a
    // little and nothing is lost — the simplification at that level is finer
    // than the metre-scale simplification already done in the build.
    const src = (file, opts) => Object.assign(
      { type: 'geojson', data: 'data/' + file, maxzoom: 15, buffer: 48, tolerance: 0.5 },
      opts);
    return {
      version: 8,
      sky: sky(p),
      // no symbol layers at all: every label is a DOM element, so no glyph
      // server is needed and the page makes no network request off this host
      sources: {
        land: src('land.json', { maxzoom: 8 }),
        ground: src('ground.json'),
        green: src('green.json'),
        trees: src('trees.json', { maxzoom: 14 }),
        water: src('water.json', { maxzoom: 12 }),
        roads: src('roads.json'),
        rail: src('rail.json'),
        city: src('city.json')
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': p.bg } },
        { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': p.land } },
        { id: 'ground', type: 'fill', source: 'ground', paint: { 'fill-color': groundColour(p) } },
        { id: 'green', type: 'fill', source: 'green', paint: { 'fill-color': p.green } },
        { id: 'water', type: 'fill', source: 'water', paint: { 'fill-color': p.water } },
        {
          // a park drawn as one flat polygon is the other way a model reads as
          // empty: the ground is there but nothing stands on it
          id: 'trees', type: 'circle', source: 'trees',
          paint: {
            'circle-color': p.tree,
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 0.7, 15, 1.8, 17, 5, 18.5, 9],
            'circle-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.5, 15, 0.75, 17, 0.85]
          }
        },
        {
          id: 'rail', type: 'line', source: 'rail',
          paint: {
            'line-color': p.rail,
            'line-dasharray': [2, 2],
            'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.4, 17, 2.4]
          }
        },
        {
          id: 'roads-minor', type: 'line', source: 'roads',
          filter: ['in', ['get', 'k'], ['literal', ['minor', 'service']]],
          paint: {
            'line-color': p.road,
            'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, 0.6, 15, 3, 18, 14]
          }
        },
        {
          id: 'roads-mid', type: 'line', source: 'roads',
          filter: ['==', ['get', 'k'], 'mid'],
          paint: {
            'line-color': p.roadMid,
            'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, 1.2, 15, 5, 18, 20]
          }
        },
        {
          id: 'roads-major', type: 'line', source: 'roads',
          filter: ['==', ['get', 'k'], 'major'],
          paint: {
            'line-color': p.roadMajor,
            'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, 2, 15, 8, 18, 28]
          }
        },
        {
          id: 'city', type: 'fill-extrusion', source: 'city',
          paint: {
            'fill-extrusion-color': cityColour(p),
            'fill-extrusion-height': ['get', 'h'],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.97,
            'fill-extrusion-vertical-gradient': true
          }
        },
        {
          // A door is a building of ordinary size in a city of nine thousand, so
          // the ground under it is lit: a blurred line around the footprint,
          // which is a halo at any distance and does not touch the geometry.
          id: 'host-halo', type: 'line', source: 'city',
          filter: ['has', 'pj'],
          paint: {
            'line-color': p.ring,
            'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 9, 15, 22, 18, 60],
            'line-blur': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 8, 15, 18, 18, 48],
            'line-opacity': lit(0.5)
          }
        },
        {
          // and a hard edge inside it, which takes the accent colour only when
          // that project is the open one
          id: 'host-ring', type: 'line', source: 'city',
          filter: ['has', 'pj'],
          paint: {
            'line-color': ringColour(p),
            'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2.2, 17, 6],
            'line-opacity': lit(0.95)
          }
        },
        {
          id: 'cv-halo', type: 'line', source: 'city',
          filter: ['has', 'cv'],
          paint: {
            'line-color': p.cvRing,
            'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 10, 15, 24, 18, 64],
            'line-blur': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 9, 15, 20, 18, 52],
            'line-opacity': 0.5
          }
        },
        {
          // the CV's building is flat and enormous, so its edge does the work
          // its height cannot: a gold outline around the whole footprint
          id: 'cv-ring', type: 'line', source: 'city',
          filter: ['has', 'cv'],
          paint: {
            'line-color': p.cvRing,
            'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2.2, 17, 6],
            'line-opacity': 0.9
          }
        }
      ]
    };
  }

  function groundColour(p) {
    return ['match', ['get', 'k'],
      'res', p.groundRes, 'biz', p.groundBiz,
      'ind', p.groundInd, 'rail', p.groundRail, p.groundRes];
  }

  function repaint() {
    const p = palette();
    const set = (layer, prop, value) => { if (map.getLayer(layer)) map.setPaintProperty(layer, prop, value); };
    set('bg', 'background-color', p.bg);
    set('land', 'fill-color', p.land);
    set('ground', 'fill-color', groundColour(p));
    set('green', 'fill-color', p.green);
    set('trees', 'circle-color', p.tree);
    set('water', 'fill-color', p.water);
    set('rail', 'line-color', p.rail);
    set('roads-minor', 'line-color', p.road);
    set('roads-mid', 'line-color', p.roadMid);
    set('roads-major', 'line-color', p.roadMajor);
    set('city', 'fill-extrusion-color', cityColour(p));
    set('host-halo', 'line-color', p.ring);
    set('host-halo', 'line-opacity', lit(0.5));
    set('host-ring', 'line-opacity', lit(0.95));
    set('host-ring', 'line-color', ringColour(p));
    set('cv-halo', 'line-color', p.cvRing);
    set('cv-ring', 'line-color', p.cvRing);
    document.documentElement.style.setProperty('--h', hue.toFixed(1));
  }

  // The haze and the sun are the one pair that does not follow the hue: they
  // follow which of the two cities you are in. Kept out of repaint() because
  // the hue slider repaints on every frame while it is cycling, and neither of
  // these would change.
  function applyAtmosphere() {
    if (!map || !map.isStyleLoaded()) return;
    const p = palette();
    map.setSky(sky(p));
    map.setLight(sunlight());
  }

  /* ---------- state ---------- */

  let map, meta, projects = [], doors = [], byId = {}, labels = [];
  // id -> every id of the building it belongs to. A building in OSM is often
  // several polygons — a tower and its podium, a shopping centre and the roofs
  // over its service yards — and lighting one of them while the rest stay dark
  // is the most obvious thing that can be wrong with a model. build_city.py
  // works out which polygons are parts of the same building and writes the
  // index; this is it, flattened so a lookup is one hop.
  let partOf = {};
  const partsOf = id => partOf[id] || [id];
  // id -> every id of the *block* it belongs to. A project is not carried by
  // one building: build_city.py gathers the host's neighbours into a cluster
  // and tags the lot "pj", so the whole block lights, the whole block is a
  // door, and pointing anywhere inside it points at the project. One building
  // in a city of nine thousand is a few pixels at the overview and cannot be
  // found or hit; a block can. Built from meta's "cluster" with every
  // polygon of every member folded in, so this is the one lookup the page
  // needs and partsOf is only the fallback for anything outside a block.
  let blockOf = {};
  const groupOf = id => blockOf[id] || partOf[id] || [id];
  let selected = null, cityLit = false, drift = null;
  let homeZoom = null, floorZoom = null, view = 'home';

  /* ---------- overlays: exactly one is open at a time ----------
   * Every card and popover on the page registers here. Opening one closes
   * whatever else was open, so a click on About never has to be undone before
   * a click on the colour dot lands. */

  const OVERLAYS = [];

  function syncReading() {
    document.body.classList.toggle('reading', OVERLAYS.some(o => o.card && o.isOpen()));
    document.body.classList.toggle('panel-open', !!panel && panel.isOpen());
  }

  function overlay(opts) {
    const node = opts.node, btn = opts.btn || null;
    let open = false;
    const o = {
      card: !!opts.card,
      isOpen: () => open
    };
    o.open = () => {
      if (open) return;
      OVERLAYS.forEach(x => { if (x !== o && x.isOpen()) x.shut(); });
      open = true;
      node.hidden = false;
      requestAnimationFrame(() => node.classList.add('on'));
      if (btn) btn.setAttribute('aria-expanded', 'true');
      syncReading();
      if (opts.onOpen) opts.onOpen();
    };
    o.shut = () => {
      if (!open) return;
      open = false;
      node.classList.remove('on');
      if (btn) btn.setAttribute('aria-expanded', 'false');
      setTimeout(() => { if (!open) node.hidden = true; }, 240);
      syncReading();
      if (opts.onShut) opts.onShut();
    };
    o.toggle = () => (open ? o.shut() : o.open());
    if (btn) btn.addEventListener('click', e => { e.stopPropagation(); o.toggle(); });
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && open) { o.shut(); if (btn) btn.focus(); }
    });
    if (opts.light) {
      // a popover, not a card: a click anywhere else puts it away
      addEventListener('pointerdown', e => {
        if (open && !node.contains(e.target) && e.target !== btn && !(btn && btn.contains(e.target))) o.shut();
      });
    }
    OVERLAYS.push(o);
    return o;
  }

  let bio = null, cvCard = null, panel = null;

  /* ---------- labels: DOM, anchored to the geography ---------- */

  function metresPerPixel(lat, zoom) {
    return 40075016.686 * Math.cos(lat * Math.PI / 180) / (512 * Math.pow(2, zoom));
  }

  function headerBottom() {
    const top = document.querySelector('.top');
    return (top ? top.getBoundingClientRect().bottom : 90) + 14;
  }

  // everything that hangs from the top of the window clears the masthead,
  // whose height moves with the viewport and with the chosen face
  function measureHud() {
    document.documentElement.style.setProperty('--hudtop', Math.round(headerBottom()) + 'px');
  }

  function placeLabels() {
    if (!labels.length) return;
    const zoom = map.getZoom();
    const pitch = map.getPitch() * Math.PI / 180;
    const placed = [];
    labels
      .map(l => {
        const foot = map.project(l.centre);
        const mpp = metresPerPixel(l.centre[1], zoom);
        // a point h metres up appears this far up the screen; MapLibre keeps
        // extrusions nearly screen-vertical, so this is the flat metres-to-
        // pixels with only a little perspective taken out
        const rise = l.door.height / mpp * (1 - 0.1 * Math.sin(pitch));
        // Two points, not one. The text floats over the roof, which is an
        // estimate; the leader has to end on the building, which is not. The
        // foot is where the building actually is on screen, and nothing below
        // clamps, lifts or steps it aside — those move the text only.
        return { l, fx: foot.x, fy: foot.y, x: foot.x, y: foot.y - rise };
      })
      // the CV is placed first and never yields: it is the biggest thing here
      .sort((a, b) => (b.l.door.isCv ? 1 : 0) - (a.l.door.isCv ? 1 : 0) || a.y - b.y)
      .forEach(({ l, x, y, fx, fy }) => {
        // the node is padded out to be easy to hit; collisions are resolved
        // on the type itself, or six generous hit areas would shove each
        // other to the corners of the window
        const PADX = 32, PADY = 28;
        const w = Math.max(40, (l.node.offsetWidth || 130) - PADX);
        const h = Math.max(14, (l.node.offsetHeight || 40) - PADY);
        const base = (COARSE ? 10 : 16) + (l.door.isCv ? 6 : 0);
        // a building whose roof has gone up behind the masthead has no room for
        // a label: it is put away rather than floated over the name
        const onScreen = x > -80 && x < innerWidth + 80 &&
          y > headerBottom() + 4 && y < innerHeight + 60;
        // a label that would hang off the side is pulled back in rather than clipped
        const edge = w / 2 + 10;
        if (onScreen) x = Math.min(Math.max(x, edge), innerWidth - edge);
        const hits = box => placed.some(b =>
          !(box.x1 < b.x0 - 6 || box.x0 > b.x1 + 6 || box.y1 < b.y0 - 6 || box.y0 > b.y1 + 6));
        // The engine culls nothing for DOM nodes, so collisions are resolved
        // here. A label is lifted over its neighbour first, then stepped aside,
        // and only then given up on — and the map can be turned, which moves
        // the geography underneath and breaks any collision for good.
        const ceiling = headerBottom() + h;
        const lanes = [[0, 0], [0, 1], [1, 0], [-1, 0], [0, 2], [1, 1], [-1, 1], [0, 3]];
        const place = (sx, lift) => {
          let off = base + lift * (h + 8);
          if (y - off < ceiling) off = Math.max(base, y - ceiling);
          let cx = x + sx * (w / 2 + 16);
          const edge2 = w / 2 + 10;
          cx = Math.min(Math.max(cx, edge2), innerWidth - edge2);
          return { cx, off, lean: sx, box: { x0: cx - w / 2, x1: cx + w / 2, y0: y - h - off, y1: y - off } };
        };
        let spot = null, first = null;
        for (const [sx, lift] of lanes) {
          const c = place(sx, lift);
          if (!first) first = c;
          if (!hits(c.box)) { spot = c; break; }
        }
        const free = !!spot;
        if (!spot) spot = first;
        const show = onScreen && (free || l.door.id === selected);
        l.node.classList.toggle('off', !show);
        if (show) placed.push(spot.box);
        // The leader runs from under the label to the building's own screen
        // position, at whatever angle that takes: a label lifted over its
        // neighbour or stepped aside still points at the thing it names, which
        // a plain vertical stem stopped doing as soon as either happened.
        // It ends at the foot, the one point here that is measured rather than
        // estimated — the roof is a height guess and the text position has
        // been clamped to the window, and a leader drawn to either of those
        // lands in mid-air next to the building instead of on it.
        const dx = fx - spot.cx, dy = fy - (y - spot.off);
        l.node.style.setProperty('--tie', Math.round(dx) + 'px');
        l.node.style.setProperty('--drop', Math.round(dy) + 'px');
        l.node.style.setProperty('--len', Math.round(Math.hypot(dx, dy)) + 'px');
        l.node.style.setProperty('--ang', (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1) + 'deg');
        l.node.style.left = spot.cx + 'px';
        l.node.style.top = (y - spot.off) + 'px';
      });
  }

  function buildLabels() {
    const layer = el('div', 'labels');
    labels = doors.map(d => {
      const node = el('button', 'label' + (d.isCv ? ' is-cv' : ''));
      node.type = 'button';
      node.dataset.door = d.id;
      node.innerHTML = `<span class="l-n">${d.n}</span><span class="l-t">${d.short}</span>`;
      node.addEventListener('click', e => { e.stopPropagation(); select(d.id, true); });
      node.addEventListener('pointerenter', () => markerState(d.id, 'hover', true));
      node.addEventListener('pointerleave', () => markerState(d.id, 'hover', false));
      layer.appendChild(node);
      return { door: d, node, centre: d.centre };
    });
    document.body.appendChild(layer);
  }

  /* ---------- keyboard route to the same buildings ----------
   * Clicking a building is the way in; these buttons are the way in without a
   * mouse, and they stay out of sight until one of them takes focus. */

  function buildDock() {
    const dock = $('#dock');
    doors.forEach(d => {
      const b = el('button', 'jump-item' + (d.isCv ? ' is-cv' : ''));
      b.type = 'button';
      b.dataset.door = d.id;
      b.innerHTML = `<span class="d-n">${d.n}</span><span class="d-t">${d.short}</span>`;
      b.setAttribute('aria-label', 'Go to ' + (d.title || d.short));
      b.addEventListener('click', () => select(d.id, true));
      dock.appendChild(b);
    });
  }

  /* ---------- the project card ---------- */

  function fillPanel(p) {
    const node = $('#panel');
    node.innerHTML = '';
    node.scrollTop = 0;

    const close = el('button', 'p-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => deselect());
    node.appendChild(close);

    const STATUS = { 'Building': 'In progress', 'Shipped': 'Shipped', 'Thesis groundwork': 'Thesis groundwork' };
    node.appendChild(el('p', 'p-n', p.n + ' / ' + (STATUS[p.status] || p.status)));
    node.appendChild(el('h2', 'p-t', p.title));

    if (p.image) {
      const fig = el('figure', 'p-shot');
      const img = el('img');
      img.src = p.image;
      img.alt = p.title + ' — screenshot';
      img.loading = 'lazy';
      fig.appendChild(img);
      node.appendChild(fig);
    }

    node.appendChild(el('p', 'p-b', p.blurb));
    if (p.detail) node.appendChild(el('p', 'p-d', p.detail));
    if (p.points && p.points.length) {
      const ul = el('ul', 'p-pts');
      p.points.forEach(t => ul.appendChild(el('li', null, t)));
      node.appendChild(ul);
    }
    node.appendChild(el('p', 'p-m', `${p.stack} / ${p.loc.toLocaleString()} lines / ${p.year}`));

    if (p.url) {
      const a = el('a', 'p-link', 'Open on GitHub ↗');
      a.href = p.url;
      node.appendChild(a);
    }

    // step through the projects without going back to the map
    const nav = el('nav', 'p-nav');
    nav.setAttribute('aria-label', 'Projects');
    const prev = el('button', 'p-arrow', '‹');
    const next = el('button', 'p-arrow', '›');
    prev.type = next.type = 'button';
    const at = projects.findIndex(q => q.id === p.id);
    prev.setAttribute('aria-label', 'Previous project: ' + projects[(at + projects.length - 1) % projects.length].title);
    next.setAttribute('aria-label', 'Next project: ' + projects[(at + 1) % projects.length].title);
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    nav.appendChild(prev);
    nav.appendChild(el('span', 'p-count', `${p.n} of ${String(projects.length).padStart(2, '0')}`));
    nav.appendChild(next);
    node.appendChild(nav);
  }

  /* ---------- the CV card ----------
   * Wider than a project card, and the only one laid out as a document: the CV
   * is not a note about a building, it is the thing itself. */

  function fillCv() {
    const cv = meta.cv;
    const node = $('#cv');
    node.innerHTML = '';
    node.scrollTop = 0;

    const close = el('button', 'p-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => deselect());
    node.appendChild(close);

    const head = el('div', 'cv-head');
    const left = el('div');
    left.appendChild(el('p', 'p-n', cv.n + ' / ' + cv.tagline));
    left.appendChild(el('h2', 'p-t', cv.label));
    left.appendChild(el('p', 'cv-lead', cv.profile));
    head.appendChild(left);

    // no cv.file, no button: the PDF carries a phone number and is kept out
    // of the repo, so the link would 404. The card itself reads in full.
    if (cv.file) {
      const get = el('a', 'cv-get', 'Download PDF ↓');
      get.href = cv.file;
      get.setAttribute('download', '');
      head.appendChild(get);
    }
    node.appendChild(head);

    const cols = el('div', 'cv-cols');
    (cv.sections || []).forEach(sec => {
      const s = el('section', 'cv-sec');
      s.appendChild(el('h3', 'cv-k', sec.k));
      (sec.items || []).forEach(it => {
        const box = el('div', 'cv-item');
        const row = el('div', 'cv-r');
        row.appendChild(el('h4', 'cv-t', it.t));
        if (it.d) row.appendChild(el('span', 'cv-d', it.d));
        box.appendChild(row);
        if (it.s) box.appendChild(el('p', 'cv-s', it.s));
        if (it.p && it.p.length) {
          const ul = el('ul', 'cv-p');
          it.p.forEach(t => ul.appendChild(el('li', null, t)));
          box.appendChild(ul);
        }
        s.appendChild(box);
      });
      cols.appendChild(s);
    });

    if (cv.skills && cv.skills.length) {
      const s = el('section', 'cv-sec');
      s.appendChild(el('h3', 'cv-k', 'Skills'));
      const tags = el('div', 'cv-tags');
      cv.skills.forEach(t => tags.appendChild(el('span', 'cv-tag', t)));
      s.appendChild(tags);
      cols.appendChild(s);
    }
    if (cv.interests) {
      const s = el('section', 'cv-sec');
      s.appendChild(el('h3', 'cv-k', 'Interests'));
      s.appendChild(el('p', 'cv-s', cv.interests));
      cols.appendChild(s);
    }
    node.appendChild(cols);
  }

  /* ---------- selection ---------- */

  function setCityLit(on) {
    cityLit = on;
    repaint();
  }

  function markerState(id, state, on) {
    const d = byId[id];
    if (!d || d.building == null) return;
    groupOf(d.building).forEach(b =>
      map.setFeatureState({ source: 'city', id: b }, { [state]: on }));
  }

  function select(id, moveCamera) {
    const d = byId[id];
    if (!d) return;
    if (selected && selected !== id) markerState(selected, 'sel', false);
    selected = id;
    markerState(id, 'sel', true);
    setCityLit(!!d.lights);
    document.querySelectorAll('.jump-item, .label').forEach(b =>
      b.classList.toggle('on', b.dataset.door === id));
    $('#context').textContent = d.short;
    collapseIntro();

    if (d.isCv) { fillCv(); cvCard.open(); }
    else { fillPanel(d); panel.open(); }

    if (moveCamera) {
      setWantPitch(52);
      const move = {
        center: d.centre,
        zoom: Math.min(Math.max(map.getZoom(), 15.3), 16.3),
        pitch: 52,
        bearing: bearingToCity(d.centre),
        offset: cardOffset(d),
        essential: true
      };
      if (drift) drift.nudge();
      REDUCED ? map.jumpTo(move) : map.flyTo(Object.assign({ duration: 1500, curve: 1.3 }, move));
      view = 'near';
      syncView();
    }
    placeLabels();
  }

  function deselect() {
    if (selected) markerState(selected, 'sel', false);
    selected = null;
    setCityLit(false);
    document.querySelectorAll('.jump-item, .label').forEach(b => b.classList.remove('on'));
    $('#context').textContent = meta.buildings.toLocaleString() + ' buildings';
    if (panel.isOpen()) panel.shut();
    if (cvCard.isOpen()) cvCard.shut();
    placeLabels();
  }

  function step(delta) {
    const order = projects.map(p => p.id);
    const at = selected ? order.indexOf(selected) : -1;
    const next = at < 0 ? (delta > 0 ? 0 : order.length - 1)
                        : (at + delta + order.length) % order.length;
    select(order[next], true);
  }

  function bearingToCity(centre) {
    // look from the building towards the middle of the model, so the city fills
    // the frame behind it instead of empty ground
    const [lon, lat] = centre, [clon, clat] = meta.centre;
    const dx = (clon - lon) * Math.cos(lat * Math.PI / 180), dy = clat - lat;
    if (!dx && !dy) return map.getBearing();
    return (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;   // compass heading of the city
  }

  function cardOffset(d) {
    // keep the building clear of the card that is about to cover part of the
    // screen, and low in the frame so the city it stands in fills the space
    if (innerWidth <= 860) return [0, Math.min(90, innerHeight * 0.1)];
    if (d.isCv) return [0, Math.min(230, innerHeight * 0.26)];   // a centred card
    return [Math.min(200, innerWidth * 0.15), Math.min(170, innerHeight * 0.2)];
  }

  /* ---------- the leash ----------
   * The far field exists so the screen is never empty, not so it can be
   * visited: it belongs on the horizon. MapLibre's own maxBounds is a backstop
   * and it leaks under pitch — a camera leaning back sees kilometres further
   * than the viewport rectangle — so the centre of the camera is held inside
   * meta.roam as well, and how far the camera may lean back falls with the
   * zoom, because the lower the zoom the further ahead that lean reaches. */

  // Is the screen looking at ground the model does not have?
  //
  // Not the whole screen: the top of it is the horizon band, which the sky
  // gradient covers almost solid, and on a pitched camera those pixels are
  // kilometres away. Asking them to be inside the cut is asking for a model
  // the size of London. Everything below that band is what a person actually
  // reads as ground, and that is what has to be full.
  const HORIZON = 0.26;

  function seesPastTheCut() {
    // Against the edge of the geometry, not the edge of the dense window: the
    // far band and the apron run past that window now, so holding the dense
    // window on screen was costing tilt — and a camera laid flat to hide an
    // edge that is no longer there — for nothing.
    const D = meta.data || meta.bounds, w = innerWidth, h = innerHeight;
    const top = h * HORIZON;
    const over = { n: 0, s: 0, e: 0, wst: 0 };
    for (const p of [[0, top], [w, top], [w / 2, top], [0, h], [w, h]]) {
      const u = map.unproject(p);
      if (!Number.isFinite(u.lat) || !Number.isFinite(u.lng)) continue;
      over.n = Math.max(over.n, u.lat - D[3]);
      over.s = Math.max(over.s, D[1] - u.lat);
      over.e = Math.max(over.e, u.lng - D[2]);
      over.wst = Math.max(over.wst, D[0] - u.lng);
    }
    return over;
  }

  // The pitch the view is meant to have. The leash below may have to lay the
  // camera down to keep the edge of the model off screen, but that is a
  // concession, not a new setting: as soon as there is room again the camera
  // comes back up to this. Without it, one zoom out at the wrong moment left
  // the city flat for the rest of the session.
  let wantPitch = 52;
  const PITCH_MIN = 38;          // never flat: this is a model, not a street map

  function setWantPitch(v) { wantPitch = Math.min(map.getMaxPitch(), Math.max(PITCH_MIN, v)); }

  function holdCamera() {
    const r = meta.roam;
    if (!r) return;
    const EPS = 1e-5;
    const SLACK = 0.0011;        // about 120 m: do not fight rounding
    const D = meta.bounds;
    const midLng = (D[0] + D[2]) / 2, midLat = (D[1] + D[3]) / 2;
    let busy = false;

    // Map.setCenter and Map.setPitch both route through jumpTo, and jumpTo
    // stops whatever flight is in progress. A leash that uses them cancels
    // every animation on its first frame: the Overview button would set the
    // pitch and never move the zoom, and the + and - buttons would barely
    // travel. So while the camera is flying, the correction is written to the
    // transform instead, which clamps the frame without touching the flight —
    // the animation simply recomputes from its own path on the next frame and
    // is clamped again. Outside a flight the public setters are used.
    const flying = () => map.isEasing();
    const putCentre = (lng, lat) => flying()
      ? map.transform.setCenter(maplibregl.LngLat.convert([lng, lat]))
      : map.setCenter([lng, lat]);
    // what the leash last wrote, so its own corrections are not mistaken for
    // the person tilting the view: without this the camera lowers itself at
    // the overview, hears its own pitchend, adopts 30 as the wanted pitch and
    // never stands back up — the tilt was gone for the rest of the session
    let lastWrote = null;
    // Writing to the transform moves the camera without firing 'move', which
    // is the whole point mid-flight — but the labels hang off 'move', so left
    // alone they are placed from the camera as it was before the correction
    // and sit beside their buildings rather than on them.
    let moved = false;
    const putPitch = v => {
      lastWrote = v;
      moved = true;
      flying() ? map.transform.setPitch(v) : map.setPitch(v);
    };

    // push the camera off whichever edge it has reached; return what is left
    const pushOff = () => {
      let o = seesPastTheCut();
      for (let i = 0; i < 5; i++) {
        const at = map.getCenter();
        // Over on one side: push off that edge. Over on both — the view is
        // simply wider than the cut — centre that axis instead, so what shows
        // is an even sliver in two corners rather than a field on one side.
        const dLat = (o.n > EPS && o.s > EPS) ? (midLat - at.lat) : (o.s - o.n);
        const dLng = (o.e > EPS && o.wst > EPS) ? (midLng - at.lng) : (o.wst - o.e);
        if (Math.abs(dLat) < EPS && Math.abs(dLng) < EPS) break;
        putCentre(at.lng + dLng * 0.85, at.lat + dLat * 0.85);
        moved = true;
        o = seesPastTheCut();
      }
      return Math.max(o.n, o.s, o.e, o.wst);
    };

    const hold = () => {
      if (busy) return;
      busy = true;

      // 1. the centre stays in the core, so the far field is never the subject
      const c = map.getCenter();
      const lng = Math.min(Math.max(c.lng, r[0]), r[2]);
      const lat = Math.min(Math.max(c.lat, r[1]), r[3]);
      if (lng !== c.lng || lat !== c.lat) { putCentre(lng, lat); moved = true; }

      // 2. aim for the pitch the view wants — but not mid-flight, where the
      //    flight owns the pitch and forcing it would flatten the move
      if (!flying() && Math.abs(map.getPitch() - wantPitch) > 0.05) putPitch(wantPitch);

      // 3. then find the most of that pitch the cut can actually pay for. A
      //    pitched camera sees much further than its viewport rectangle, so
      //    this is settled by looking rather than by arithmetic: try it,
      //    measure the corners, halve the difference. Searching every frame
      //    rather than stepping down is what lets the tilt come back when you
      //    zoom in again — the camera laying itself flat and staying flat was
      //    the whole of the "it goes 2D" bug.
      if (pushOff() > SLACK) {
        let lo = PITCH_MIN, hi = Math.max(PITCH_MIN, map.getPitch());
        for (let i = 0; i < 6 && hi - lo > 0.6; i++) {
          const mid = (lo + hi) / 2;
          putPitch(mid);
          if (pushOff() > SLACK) hi = mid; else lo = mid;
        }
        putPitch(lo);
        pushOff();
      }
      busy = false;
      if (moved) { moved = false; placeLabels(); }
    };

    // a pitch the person set by dragging becomes the pitch the view wants —
    // but only if it is not simply the pitch the leash just wrote
    map.on('pitchend', () => {
      if (busy || flying()) return;
      if (lastWrote != null && Math.abs(map.getPitch() - lastWrote) < 0.5) return;
      setWantPitch(map.getPitch());
    });
    map.on('move', hold);
    map.on('zoom', hold);
    map.on('pitch', hold);
    map.on('moveend', hold);
    hold();
  }

  /* ---------- the camera ----------
   * The page opens close in, framed on the six buildings you can click, and the
   * Overview button pulls back by one fixed step and puts it back again. The
   * zoom floor is that step, so the model can never become a dot on a map. */

  function framePadding() {
    const wide = innerWidth > 860;
    const top = Math.round(headerBottom()) + 10;
    return wide ? { top: top, right: 110, bottom: 110, left: 90 }
                : { top: top, right: 24, bottom: 150, left: 24 };
  }

  // Where the opening shot lands, worked out rather than waited for. The zoom
  // floor is one fixed step below it, so the model can never become a dot on a
  // map — and because that step is derived here, synchronously, two clicks in
  // quick succession cannot leave the floor set from the wrong movement. It
  // used to be read off a moveend, which an interrupted flight would answer
  // with the zoom of whatever had moved last; after that the floor was junk,
  // the camera laid itself flat to cover for it, and the map stayed broken.
  function homeShot() {
    const wide = innerWidth > 860;
    const f = meta.frame;
    const was = map.getMinZoom();
    map.setMinZoom(10);
    const cam = map.cameraForBounds([[f[0], f[1]], [f[2], f[3]]], {
      padding: framePadding(), bearing: HOME_BEARING
    });
    map.setMinZoom(was);
    const z = cam && Number.isFinite(cam.zoom) ? cam.zoom : map.getZoom();
    return { center: cam ? cam.center : meta.centre, zoom: z,
             bearing: HOME_BEARING, pitch: wide ? 52 : 46 };
  }

  function setFloor(z) {
    homeZoom = z;
    floorZoom = Math.max(10, homeZoom - ZOOM_STEP);
    map.setMinZoom(floorZoom);          // the overview is the floor, exactly
  }

  function goHome(animate) {
    const shot = homeShot();
    map.stop();                          // never animate out of a half-finished one
    setFloor(shot.zoom);
    setWantPitch(shot.pitch);
    if (drift) drift.nudge();
    map.easeTo(Object.assign({}, shot, {
      duration: (animate === false || REDUCED) ? 0 : 1200,
      essential: true
    }));
    view = 'home';
    syncView();
  }

  function goWide() {
    if (homeZoom == null) setFloor(homeShot().zoom);
    const wide = innerWidth > 860;
    map.stop();
    setWantPitch(wide ? 40 : 36);
    if (drift) drift.nudge();
    map.easeTo({
      center: meta.centre,
      zoom: floorZoom,
      // Facing the same way as the opening shot, not squared to north. The cut
      // is taller than it is wide, so turned sideways the screen's long axis
      // runs along the model's long axis: measured, that is 83% of the frame
      // covered against 79% facing north, no overshoot at all against 458 m,
      // and it holds the full 40° of pitch instead of being laid down to 38.
      // It also means the Overview button pulls back rather than spinning.
      bearing: HOME_BEARING,
      pitch: wide ? 40 : 36,
      duration: REDUCED ? 0 : 900,
      essential: true
    });
    view = 'wide';
    syncView();
  }

  function syncView() {
    const b = $('#reset');
    if (!b) return;
    b.textContent = view === 'wide' ? 'Close in' : 'Overview';
    b.setAttribute('aria-label', view === 'wide'
      ? 'Come back in to the opening view'
      : 'Pull back one step for the wider view');
  }

  function viewButton() {
    $('#reset').addEventListener('click', () => {
      if (selected) { deselect(); goHome(); return; }
      view === 'wide' ? goHome() : goWide();
    });
  }

  /* ---------- the rest of the rail: zoom and north ---------- */

  function mapControls() {
    const bump = d => () => {
      if (drift) drift.nudge();
      map.easeTo({ zoom: map.getZoom() + d, duration: REDUCED ? 0 : 320, essential: true });
      view = 'free';
      syncView();
    };
    $('#zin').addEventListener('click', bump(0.9));
    $('#zout').addEventListener('click', bump(-0.9));
    // A tap is one step of 45 degrees; holding the button turns the city for as
    // long as it is held, which is the whole of the gesture on a phone and the
    // one that needs no trackpad at all.
    const holdTurn = (sel, dir) => {
      const btn = $(sel);
      const STEP = 45, SPEED = 72;       // degrees a second while held
      let timer = null, raf = null, last = 0, quiet = 0;
      const spin = t => {
        if (last) map.setBearing(map.getBearing() + dir * ((t - last) / 1000) * SPEED);
        last = t;
        raf = requestAnimationFrame(spin);
      };
      const stop = () => {
        clearTimeout(timer);
        if (raf) {
          cancelAnimationFrame(raf);
          raf = null;
          // the hold has already turned the city: swallow the click that
          // follows it, and do it on a clock, because a pointer released off
          // the button never sends one
          quiet = Date.now() + 400;
        }
        btn.classList.remove('held');
      };
      btn.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        if (drift) drift.nudge();
        timer = setTimeout(() => {
          last = 0;
          btn.classList.add('held');
          raf = requestAnimationFrame(spin);
        }, 240);
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev =>
        btn.addEventListener(ev, stop));
      btn.addEventListener('click', () => {
        if (Date.now() < quiet) return;
        if (drift) drift.nudge();
        map.easeTo({ bearing: map.getBearing() + dir * STEP, duration: REDUCED ? 0 : 420, essential: true });
      });
    };
    holdTurn('#rotl', -1);
    holdTurn('#rotr', 1);
    compassDial();
    const needle = () =>
      document.documentElement.style.setProperty('--bearing', (-map.getBearing()).toFixed(1) + 'deg');
    map.on('rotate', needle);
    needle();
  }

  /* ---------- the compass is a dial you can drag ----------
   * Turning a 3D map wants two fingers, and on a Mac trackpad a two-finger
   * sideways swipe is the browser's back gesture: even caught, it is the wrong
   * thing to ask of anyone. So the compass is draggable with one finger — grab
   * it and swing it round, and the city turns with it, the needle staying under
   * the thumb. The pointer is captured, so the drag keeps working once it has
   * left the 36 px knob, and almost all of it happens well outside it: the
   * further out the hand goes the finer the control, which is what a dial
   * should do. A press that never moves is still the button it was: face north.
   */

  function compassDial() {
    const knob = $('#north');
    if (!knob) return;
    const level = () => (innerWidth > 860 ? 52 : 46);
    let id = null, prev = 0, swung = 0, bank = 0, frame = null;

    // the angle of the pointer around the middle of the knob
    const at = e => {
      const r = knob.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2),
                        e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    };

    // one setBearing a frame: a dragged pointer fires faster than the map draws
    const flush = () => {
      frame = null;
      if (!bank) return;
      map.setBearing(map.getBearing() - bank);
      bank = 0;
    };

    knob.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      id = e.pointerId;
      prev = at(e);
      swung = 0;
      knob.classList.add('turning');
      document.body.classList.add('turning');
      try { knob.setPointerCapture(id); } catch (err) {}
      if (drift) drift.nudge();
      e.preventDefault();
    });

    knob.addEventListener('pointermove', e => {
      if (id === null || e.pointerId !== id) return;
      const a = at(e);
      let d = a - prev;
      while (d > 180) d -= 360;          // unwrap: the dial can be swung round
      while (d < -180) d += 360;         // and round without ever jumping
      prev = a;
      swung += Math.abs(d);
      // dragging the needle clockwise turns the city clockwise, which means the
      // camera's bearing goes the other way
      bank += d;
      if (!frame) frame = requestAnimationFrame(flush);
      e.preventDefault();
    });

    const release = e => {
      if (id === null || (e.pointerId !== undefined && e.pointerId !== id)) return;
      id = null;
      knob.classList.remove('turning');
      document.body.classList.remove('turning');
      if (frame) { cancelAnimationFrame(frame); flush(); }
      // a press that never swung is the button: face north and stand the
      // camera back up
      if (swung < 7) {
        if (drift) drift.nudge();
        setWantPitch(level());
        map.easeTo({ bearing: 0, pitch: level(), duration: REDUCED ? 0 : 500, essential: true });
      }
      swung = 0;
    };
    ['pointerup', 'pointercancel'].forEach(ev => knob.addEventListener(ev, release));

    // and from the keyboard, once the compass has focus
    knob.addEventListener('keydown', e => {
      const d = e.key === 'ArrowLeft' ? -15 : e.key === 'ArrowRight' ? 15 : 0;
      if (!d) return;
      e.preventDefault();
      if (drift) drift.nudge();
      map.easeTo({ bearing: map.getBearing() + d, duration: REDUCED ? 0 : 200, essential: true });
    });
  }

  /* ---------- turning the city with a trackpad ----------
   * A mouse wheel has one axis; a trackpad has two. The sideways one is free,
   * so it turns the city: no modifier, no right-drag, nothing to find out.
   * The listener is on the canvas container in the capture phase, so it takes
   * the event before MapLibre's own scroll-zoom sees it. */

  function trackpadTurn() {
    const el = map.getCanvasContainer();
    let bank = 0, frame = null;

    // Rotating a 3D map from a trackpad has no obvious gesture, so there are
    // two. A sideways two-finger swipe turns the city, which is the one that
    // feels like the map; and shift with any scroll turns it as well, which is
    // the one that always works — a swipe that drifts even slightly off the
    // horizontal is a zoom as far as the wheel is concerned, and on a trackpad
    // almost every swipe drifts.
    el.addEventListener('wheel', e => {
      const dx = e.deltaX, dy = e.deltaY;
      // Anything with a sideways component is taken here whether or not it is
      // enough to turn the city: on a Mac a sideways swipe over the page is the
      // browser's back gesture, and leaving the small ones alone was enough to
      // trigger it. overscroll-behavior in the stylesheet is the other half.
      if (Math.abs(dx) > 0.4) e.preventDefault();
      let turn;
      if (e.shiftKey) {
        // with shift held the whole gesture is a turn, whichever way it ran:
        // some browsers swap the axes under shift, so take the larger
        turn = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      } else if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 0.3) {
        turn = dx;                       // a sideways swipe: mostly horizontal
      } else {
        return;                          // anything else is MapLibre's zoom
      }
      e.preventDefault();
      e.stopPropagation();
      if (drift) drift.nudge();
      // trackpads send pixels, some mice send lines or pages
      const scale = e.deltaMode === 1 ? 12 : e.deltaMode === 2 ? 180 : 1;
      bank += turn * scale * 0.11;
      // one turn per frame rather than one per event: a trackpad fires these
      // faster than the map can draw, and each setBearing is a full update
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        if (!bank) return;
        map.setBearing(map.getBearing() + bank);
        bank = 0;
      });
    }, { passive: false, capture: true });
  }


  /* ---------- idle: the city keeps turning, slowly ---------- */

  function idleDrift() {
    if (REDUCED) return null;
    const WAIT = 14000, SPEED = 0.45;    // degrees a second
    let last = 0, raf = null, timer = null;

    const tick = t => {
      if (last) map.setBearing(map.getBearing() + ((t - last) / 1000) * SPEED);
      last = t;
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf || document.hidden || view === 'wide') return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = null; } };
    const nudge = () => {
      stop();
      clearTimeout(timer);
      timer = setTimeout(start, WAIT);
    };

    ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(ev =>
      addEventListener(ev, nudge, { passive: true }));
    map.on('dragstart', nudge);
    map.on('zoomstart', nudge);
    map.on('movestart', e => { if (e && e.originalEvent) nudge(); });
    addEventListener('visibilitychange', () => (document.hidden ? stop() : nudge()));
    nudge();
    return { nudge, stop };
  }

  /* ---------- colour control ---------- */

  function colourControl() {
    const slider = $('#hue'), cycle = $('#cycle');
    const KEY = 'hue';
    let stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) {}
    const saved = stored === null ? NaN : Number(stored);
    if (Number.isFinite(saved) && saved >= 0 && saved <= 359) hue = saved;
    slider.value = String(Math.round(hue));
    document.documentElement.style.setProperty('--h', hue.toFixed(1));

    const save = () => { try { localStorage.setItem(KEY, String(Math.round(hue))); } catch (e) {} };
    slider.addEventListener('input', () => { stopCycle(); hue = Number(slider.value); repaint(); save(); });

    let raf = null, last = 0;
    function tick(t) {
      if (last) { hue = (hue + ((t - last) / 1000) * 6) % 360; repaint(); slider.value = String(Math.round(hue)); }
      last = t;
      raf = requestAnimationFrame(tick);
    }
    function startCycle() {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
      cycle.setAttribute('aria-pressed', 'true');
      cycle.textContent = 'Stop';
    }
    function stopCycle() {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = null;
      cycle.setAttribute('aria-pressed', 'false');
      cycle.textContent = 'Cycle';
      save();
    }
    cycle.addEventListener('click', () => (raf ? stopCycle() : startCycle()));
    addEventListener('visibilitychange', () => { if (document.hidden) stopCycle(); });
    return { stopCycle };
  }

  /* ---------- white city / dark city ----------
   * One switch, next to the hue slider, because it is the same control: what
   * colour the model is. It is read before the map is built, so the first paint
   * is already the right one — switching after load repaints, and repainting is
   * every paint property at once, which MapLibre does without re-tiling. */

  function themeControl() {
    const btn = $('#theme');
    const KEY = 'theme';
    let stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) {}
    if (stored === 'light' || stored === 'dark') theme = stored;
    const sync = () => {
      document.body.classList.toggle('light', light());
      if (!btn) return;
      btn.textContent = light() ? 'Dark' : 'White';
      btn.setAttribute('aria-pressed', light() ? 'true' : 'false');
      btn.setAttribute('aria-label', light() ? 'Switch to the dark city' : 'Switch to the white city');
    };
    sync();
    if (btn) btn.addEventListener('click', () => {
      theme = light() ? 'dark' : 'light';
      try { localStorage.setItem(KEY, theme); } catch (e) {}
      sync();
      repaint();
      applyAtmosphere();
    });
  }

  /* ---------- hover ---------- */

  function hoverWiring() {
    const canvas = map.getCanvas();
    let hoverCity = null;

    const clearCity = () => {
      if (hoverCity !== null) {
        groupOf(hoverCity).forEach(b =>
          map.setFeatureState({ source: 'city', id: b }, { hover: false }));
        hoverCity = null;
      }
    };

    const doorOf = feat => {
      if (!feat) return null;
      const p = feat.properties;
      return p.cv ? 'cv' : (p.pj || null);
    };

    map.on('mousemove', e => {
      const b = map.queryRenderedFeatures(e.point, { layers: ['city'] });
      const feat = b.length ? b[0] : null;
      const bid = feat ? feat.id : null;
      // another polygon of the same building, or another building of the same
      // block, is not a new hover: the block is one thing and must not flicker
      // as the pointer crosses a wall inside it
      if (bid !== hoverCity && !(bid !== null && hoverCity !== null
                                 && groupOf(bid) === groupOf(hoverCity))) {
        clearCity();
        hoverCity = bid;
        if (bid !== null) groupOf(bid).forEach(b =>
          map.setFeatureState({ source: 'city', id: b }, { hover: true }));
      }
      // only a building that carries something is a door
      canvas.style.cursor = doorOf(feat) ? 'pointer' : '';
    });

    map.on('mouseout', clearCity);

    map.on('click', e => {
      const b = map.queryRenderedFeatures(e.point, { layers: ['city'] });
      const id = doorOf(b.length ? b[0] : null);
      if (id && byId[id]) select(id, true);
    });
  }

  function collapseIntro() {
    const hint = $('#hint');
    if (hint) hint.classList.add('gone');
  }

  /* ---------- go ---------- */

  async function main() {
    // 16 KB next to a 1.2 MB city: fetched with the meta, not after it, so the
    // first hover cannot land before the index does
    const [metaJson, partsJson] = await Promise.all([
      fetch('data/meta.json').then(r => r.json()),
      fetch('data/parts.json').then(r => r.json()).catch(() => ({ parts: {} }))
    ]);
    meta = metaJson;
    // every member of a group gets the *same* array, so two polygons of one
    // building can be told apart from two buildings by identity alone
    Object.values(partsJson.parts || {}).forEach(ids => {
      ids.forEach(id => { partOf[id] = ids; });
    });
    projects = meta.projects;
    // the blocks, folded flat: every polygon of every building of the cluster,
    // all sharing one array so identity alone says "still the same block"
    projects.forEach(p => {
      const ids = [...new Set((p.cluster || [p.building])
        .filter(b => b != null)
        .flatMap(b => partsOf(b)))];
      ids.forEach(b => { blockOf[b] = ids; });
    });
    const cv = meta.cv;
    const cvDoor = {
      id: 'cv', n: cv.n || 'CV', short: cv.label, title: cv.label,
      centre: cv.centre, height: Math.max(cv.height || 8, 10),
      building: cv.building, isCv: true
    };
    doors = projects.concat([cvDoor]);
    doors.forEach(d => { byId[d.id] = d; });

    // every card and popover, in one register: one is open at a time
    bio = overlay({ node: $('#bio'), btn: $('#me'), card: true, onOpen: collapseIntro });
    cvCard = overlay({
      node: $('#cv'), btn: $('#cvbtn'), card: true,
      onOpen: () => { if (selected !== 'cv') select('cv', true); },
      onShut: () => { if (selected === 'cv') deselect(); }
    });
    panel = overlay({ node: $('#panel'), card: true, onShut: () => { if (selected && selected !== 'cv') deselect(); } });
    overlay({ node: $('#tintpop'), btn: $('#tint'), light: true, onOpen: () => $('#hue').focus({ preventScroll: true }) });
    overlay({ node: $('#infopop'), btn: $('#info'), light: true });
    $('#bio-close').addEventListener('click', () => { bio.shut(); $('#me').focus(); });

    colourControl();
    themeControl();
    buildDock();

    map = new maplibregl.Map({
      container: 'map',
      style: style(palette()),
      center: meta.centre,
      zoom: 14.4,
      pitch: 54,
      bearing: -18,
      maxPitch: 60,
      minZoom: 12,      // replaced once the opening shot lands
      maxZoom: 18.5,
      // the leash is inside the cut, not outside it: you cannot drag the
      // camera off the end of the data and find empty ground there either
      maxBounds: [[meta.bounds[0] + 0.002, meta.bounds[1] + 0.0015],
                  [meta.bounds[2] - 0.002, meta.bounds[3] - 0.0015]],
      attributionControl: false,
      dragRotate: true,
      pitchWithRotate: true,
      antialias: true,
      fadeDuration: 0
    });
    window.map = map;

    map.touchZoomRotate.enableRotation();
    map.keyboard.enable();

    map.on('load', () => {
      map.setLight(sunlight());
      measureHud();
      buildLabels();
      hoverWiring();
      mapControls();
      holdCamera();
      trackpadTurn();
      viewButton();
      goHome();
      placeLabels();
      drift = idleDrift();
      document.body.classList.add('ready');
      map.resize();
      // The geometry is still being parsed and drawn at this point. 'idle' is
      // the honest signal, but it can be starved by a camera that never stops
      // moving, so the source's own state and a hard timeout back it up: the
      // plate can be early, it can never stick.
      let shown = false;
      const drawn = () => {
        if (shown) return;
        shown = true;
        document.body.classList.add('drawn');
        setTimeout(() => { const b = $('#boot'); if (b) b.remove(); }, 700);
      };
      map.once('idle', drawn);
      map.on('sourcedata', () => { if (map.isSourceLoaded('city')) drawn(); });
      setTimeout(drawn, 15000);
      const hint = $('#hint');
      if (hint && COARSE) hint.innerHTML = 'Drag to look around <span class="sep">/</span> pinch to zoom <span class="sep">/</span> drag the compass to turn <span class="sep">/</span> tap a label';
      setTimeout(collapseIntro, 9000);
    });

    map.on('move', placeLabels);
    map.on('resize', placeLabels);
    addEventListener('resize', () => {
      map.resize();
      measureHud();
      placeLabels();
    });
    addEventListener('orientationchange', () => setTimeout(() => { map.resize(); goHome(); }, 250));
    const userMove = e => {
      if (!e || !e.originalEvent) return;
      collapseIntro();
      if (view !== 'free') { view = 'free'; syncView(); }
    };
    map.on('dragstart', userMove);
    map.on('zoomstart', userMove);
    map.on('rotatestart', userMove);

    addEventListener('keydown', e => {
      if (e.key === 'Escape' && selected) { deselect(); return; }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '');
      // only once a project is open: otherwise the arrows pan the map, as they should
      if (!selected || selected === 'cv' || typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });
  }

  main().catch(err => {
    console.error(err);
    document.body.classList.add('failed');
  });
})();
