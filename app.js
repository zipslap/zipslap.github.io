/* The city is the site.
 *
 * Everything is MapLibre GL in WGS84: the building footprints are the ones
 * OpenStreetMap has, drawn where they are, extruded on the vertical axis only.
 * No projection of my own sits between the data and the screen, so nothing can
 * drift out of place when the camera moves.
 *
 * The five projects are not markers. Each one is carried by a building that is
 * already in the model, tagged "pj" by build_city.py. The buildings are chosen
 * for the skyline, not for any connection to the project, and a project is
 * reached only by clicking its building.
 */
(function () {
  'use strict';

  const BG = '#e9e9e6';
  const INK = '#0d0d0c';
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COARSE = matchMedia('(hover: none)').matches;

  const $ = sel => document.querySelector(sel);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* ---------- colour ---------- */

  let hue = 131;
  const hsl = (h, s, l) => `hsl(${h.toFixed(1)}, ${s}%, ${l}%)`;
  const palette = () => ({
    bg: BG,
    green: hsl(hue, 26, 87),
    water: hsl(hue + 60, 30, 82),
    road: hsl(hue, 10, 79),
    roadMid: hsl(hue, 10, 74),
    roadMajor: hsl(hue, 12, 69),
    rail: hsl(hue, 8, 72),
    city: hsl(hue, 72, 47),
    cityLow: hsl(hue, 58, 54),
    cityHigh: hsl(hue, 80, 38),
    // a city is not one material: these are the uses OSM actually records,
    // tinted around the chosen hue so the block pattern reads from the air
    useHealth: hsl((hue + 168) % 360, 38, 58),
    useCivic: hsl((hue + 128) % 360, 26, 60),
    useSchool: hsl((hue + 38) % 360, 40, 56),
    useShops: hsl((hue + 16) % 360, 52, 50),
    useWorks: hsl(hue, 12, 58),
    cityLit: hsl(hue, 85, 62),
    cityPick: hsl(hue, 90, 26),
    cityDim: hsl(hue, 30, 72),
    // a building carrying a project is pale: it reads as lit from inside,
    // which is legible at any hue and is not a black blob on the skyline
    host: hsl(hue, 42, 95),
    hostHover: hsl(hue, 60, 86),
    hostLit: hsl(hue, 88, 52),
    ring: hsl(hue, 85, 45)
  });

  /* ---------- how a building is painted ---------- */

  // One expression for the whole city. A building carrying a project is ink,
  // so it reads as deliberate against the green; the rest take the height ramp.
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
      ['all', ['has', 'pj'], sel], p.hostLit,
      ['all', ['has', 'pj'], hov], p.hostHover,
      ['has', 'pj'], p.host,
      sel, p.cityPick,
      hov, p.cityLit,
      cityLit ? p.cityLit : byUse
    ];
  }

  /* ---------- style ---------- */

  function style(p) {
    const src = (file, extra) => Object.assign({ type: 'geojson', data: 'data/' + file }, extra || {});
    return {
      version: 8,
      // no symbol layers at all: every label is a DOM element, so no glyph
      // server is needed and the page makes no network request off this host
      sources: {
        green: src('green.json'),
        water: src('water.json'),
        roads: src('roads.json'),
        rail: src('rail.json'),
        city: src('city.json')
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': p.bg } },
        { id: 'green', type: 'fill', source: 'green', paint: { 'fill-color': p.green } },
        { id: 'water', type: 'fill', source: 'water', paint: { 'fill-color': p.water } },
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
          // an accent line around the footprint of a building that carries a
          // project: enough to say "this one is a door", drawn on the ground
          id: 'host-ring', type: 'line', source: 'city',
          filter: ['has', 'pj'],
          paint: {
            'line-color': p.ring,
            'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1.8, 17, 5]
          }
        }
      ]
    };
  }

  function repaint() {
    const p = palette();
    const set = (layer, prop, value) => { if (map.getLayer(layer)) map.setPaintProperty(layer, prop, value); };
    set('bg', 'background-color', p.bg);
    set('green', 'fill-color', p.green);
    set('water', 'fill-color', p.water);
    set('rail', 'line-color', p.rail);
    set('roads-minor', 'line-color', p.road);
    set('roads-mid', 'line-color', p.roadMid);
    set('roads-major', 'line-color', p.roadMajor);
    set('city', 'fill-extrusion-color', cityColour(p));
    set('host-ring', 'line-color', p.ring);
    document.documentElement.style.setProperty('--h', hue.toFixed(1));
  }

  /* ---------- state ---------- */

  let map, meta, projects = [], byId = {}, labels = [];
  let selected = null, hovered = null, cityLit = false, home = null, closeBio = null, drift = null;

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
        const base = map.project(l.centre);
        const mpp = metresPerPixel(l.centre[1], zoom);
        // a point h metres up appears this far up the screen; the cosine is the
        // foreshortening as the camera tilts towards the horizon
        const metres = l.project.height;   // the host building's own roof
        // MapLibre keeps extrusions nearly screen-vertical, so the apparent rise
        // is the flat metres-to-pixels with only a little perspective taken out
        const rise = metres / mpp * (1 - 0.1 * Math.sin(pitch));
        return { l, x: base.x, y: base.y - rise };
      })
      .sort((a, b) => a.y - b.y)
      .forEach(({ l, x, y }) => {
        const w = l.node.offsetWidth || 130, h = l.node.offsetHeight || 40;
        const base = COARSE ? 10 : 16;
        const onScreen = x > -80 && y > -40 && x < innerWidth + 80 && y < innerHeight + 60;
        // a label that would hang off the side is pulled back in rather than clipped
        const edge = w / 2 + 10;
        if (onScreen) x = Math.min(Math.max(x, edge), innerWidth - edge);
        const hits = box => placed.some(b =>
          !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1));
        // the engine culls nothing for DOM nodes, so collisions are resolved here:
        // lift the label over its neighbour before giving up on it
        const ceiling = headerBottom() + h;   // clear of the masthead
        let off = base, box = null, free = false;
        for (let step = 0; step < 3 && !free; step++) {
          off = base + step * (h + 6);
          if (y - off < ceiling) { off = Math.max(base, y - ceiling); }
          box = { x0: x - w / 2, x1: x + w / 2, y0: y - h - off, y1: y - off };
          free = !hits(box);
          if (y - off <= ceiling) break;      // cannot go higher, take what we have
        }
        const show = onScreen && (free || l.project.id === selected);
        l.node.classList.toggle('off', !show);
        if (show) placed.push(box);
        l.node.style.setProperty('--lead', Math.max(0, off - base) + 'px');
        l.node.classList.toggle('lifted', off > base + 2);
        l.node.style.left = x + 'px';
        l.node.style.top = (y - off) + 'px';
      });
  }

  function buildLabels() {
    const layer = el('div', 'labels');
    labels = projects.map(p => {
      const node = el('button', 'label');
      node.type = 'button';
      node.dataset.project = p.id;
      node.innerHTML = `<span class="l-n">${p.n}</span><span class="l-t">${p.short}</span>`;
      node.addEventListener('click', e => { e.stopPropagation(); select(p.id, true); });
      node.addEventListener('pointerenter', () => markerState(p.id, 'hover', true));
      node.addEventListener('pointerleave', () => markerState(p.id, 'hover', false));
      layer.appendChild(node);
      return { project: p, node, centre: p.centre };
    });
    document.body.appendChild(layer);
  }

  /* ---------- keyboard route to the same five buildings ----------
   * The projects are meant to be reached by clicking their building. These
   * buttons are the way in without a mouse: they stay out of sight until one
   * of them takes focus. */

  function buildDock() {
    const dock = $('#dock');
    projects.forEach(p => {
      const b = el('button', 'jump-item');
      b.type = 'button';
      b.dataset.project = p.id;
      b.innerHTML = `<span class="d-n">${p.n}</span><span class="d-t">${p.short}</span>`;
      b.setAttribute('aria-label', 'Go to ' + p.title);
      b.addEventListener('click', () => select(p.id, true));
      dock.appendChild(b);
    });
  }

  /* ---------- panel ---------- */

  function openPanel(p) {
    const panel = $('#panel');
    panel.innerHTML = '';
    panel.scrollTop = 0;

    const close = el('button', 'p-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => deselect());
    panel.appendChild(close);

    const STATUS = { 'Building': 'In progress', 'Shipped': 'Shipped', 'Thesis groundwork': 'Thesis groundwork' };
    panel.appendChild(el('p', 'p-n', p.n + ' / ' + (STATUS[p.status] || p.status)));
    panel.appendChild(el('h2', 'p-t', p.title));

    if (p.image) {
      const fig = el('figure', 'p-shot');
      const img = el('img');
      img.src = p.image;
      img.alt = p.title + ' — screenshot';
      img.loading = 'lazy';
      fig.appendChild(img);
      panel.appendChild(fig);
    }

    panel.appendChild(el('p', 'p-b', p.blurb));
    if (p.detail) panel.appendChild(el('p', 'p-d', p.detail));
    if (p.points && p.points.length) {
      const ul = el('ul', 'p-pts');
      p.points.forEach(t => ul.appendChild(el('li', null, t)));
      panel.appendChild(ul);
    }
    panel.appendChild(el('p', 'p-m', `${p.stack} / ${p.loc.toLocaleString()} lines / ${p.year}`));

    // the building a project stands in has no meaning, so it is not named here
    const w = el('p', 'p-w');
    w.appendChild(el('span', 'p-tag', p.lights ? 'The model itself' : 'Stand-in building'));
    w.appendChild(document.createTextNode(' ' + p.why));
    panel.appendChild(w);


    if (p.url) {
      const a = el('a', 'p-link', 'Open on GitHub ↗');
      a.href = p.url;
      panel.appendChild(a);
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
    panel.appendChild(nav);

    panel.hidden = false;
    document.body.classList.add('reading');
    requestAnimationFrame(() => panel.classList.add('on'));
  }

  function closePanel() {
    const panel = $('#panel');
    panel.classList.remove('on');
    document.body.classList.remove('reading');
    setTimeout(() => { if (!panel.classList.contains('on')) panel.hidden = true; }, 240);
  }

  /* ---------- selection ---------- */

  function setCityLit(on) {
    cityLit = on;
    repaint();
  }

  function markerState(id, state, on) {
    const p = byId[id];
    if (!p || p.building == null) return;
    map.setFeatureState({ source: 'city', id: p.building }, { [state]: on });
  }

  function select(id, moveCamera) {
    const p = byId[id];
    if (!p) return;
    if (selected && selected !== id) markerState(selected, 'sel', false);
    selected = id;
    markerState(id, 'sel', true);
    setCityLit(!!p.lights);
    document.querySelectorAll('.jump-item, .label').forEach(b =>
      b.classList.toggle('on', b.dataset.project === id));
    $('#context').textContent = p.short;
    collapseIntro();
    if (closeBio) closeBio();
    openPanel(p);
    if (moveCamera) {
      const move = {
        center: p.centre,
        zoom: Math.min(Math.max(map.getZoom(), 15.4), 16.4),
        pitch: 52,
        bearing: bearingToCity(p.centre),
        offset: panelOffset(),
        essential: true
      };
      if (drift) drift.nudge();
      REDUCED ? map.jumpTo(move) : map.flyTo(Object.assign({ duration: 1500, curve: 1.3 }, move));
    }
    placeLabels();
  }

  function deselect() {
    if (selected) markerState(selected, 'sel', false);
    selected = null;
    setCityLit(false);
    document.querySelectorAll('.jump-item, .label').forEach(b => b.classList.remove('on'));
    $('#context').textContent = meta.buildings.toLocaleString() + ' buildings';
    closePanel();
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
    // look from the project towards the middle of the model, so the city fills
    // the frame behind it instead of empty ground
    const [lon, lat] = centre, [clon, clat] = meta.centre;
    const dx = (clon - lon) * Math.cos(lat * Math.PI / 180), dy = clat - lat;
    if (!dx && !dy) return map.getBearing();
    return (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;   // compass heading of the city
  }

  function panelOffset() {
    // keep the selected thing clear of the panel
    // keep the project clear of the panel, and low in the frame so the city
    // it stands in fills the space above it
    return innerWidth > 860
      ? [Math.min(200, innerWidth * 0.15), Math.min(170, innerHeight * 0.2)]
      : [0, Math.min(90, innerHeight * 0.1)];
  }

  // You should never be able to pull back past the whole model. fitBounds has
  // to be free to pick its own zoom, so the floor is set from the zoom it lands
  // on, once the camera has settled, and it is re-measured on every resize.
  function clampZoomOut() {
    map.once('moveend', () => {
      const z = map.getZoom();
      if (Number.isFinite(z)) map.setMinZoom(Math.max(11, z - 0.25));
    });
  }

  // How much city the opening shot holds, in metres across. This is also the
  // furthest the camera can pull back: the floor is taken from the zoom this
  // lands on, so the page always looks like this and never like a dot on a map.
  const SPAN_M = { wide: 1250, narrow: 1000 };

  function overview() {
    map.setMinZoom(11);        // let fitBounds pick freely, then clamp to it
    const wide = innerWidth > 860;
    const [clon, clat] = meta.centre;
    const half = SPAN_M[wide ? 'wide' : 'narrow'] / 2;
    const kx = 111320 * Math.cos(clat * Math.PI / 180), ky = 110540;
    const dx = half / kx, dy = half / ky;
    // fitBounds measures the bounds flat, so a pitched camera leaves the city
    // sitting low in the frame; the offset puts it back in the middle
    if (drift) drift.nudge();
    map.fitBounds([[clon - dx, clat - dy], [clon + dx, clat + dy]], {
      pitch: wide ? 52 : 44,
      bearing: -18,
      padding: wide ? { top: Math.round(headerBottom()) + 10, right: 60, bottom: 80, left: 60 }
                    : { top: Math.round(headerBottom()), right: 10, bottom: 120, left: 10 },
      offset: [0, wide ? innerHeight * 0.04 : 0],
      duration: REDUCED ? 0 : 1200,
      essential: true
    });
    clampZoomOut();
  }

  function collapseIntro() {
    const hint = $('#hint');
    if (hint) hint.classList.add('gone');
  }

  /* ---------- about ---------- */

  function bioControl() {
    const btn = $('#me'), bio = $('#bio'), close = $('#bio-close');
    if (!btn || !bio) return;
    const isOpen = () => !bio.hidden;
    const open = () => {
      bio.hidden = false;
      requestAnimationFrame(() => bio.classList.add('on'));
      document.body.classList.add('reading');
      btn.setAttribute('aria-expanded', 'true');
      collapseIntro();
      close.focus({ preventScroll: true });
    };
    const shut = () => {
      bio.classList.remove('on');
      if ($('#panel').hidden) document.body.classList.remove('reading');
      btn.setAttribute('aria-expanded', 'false');
      setTimeout(() => { if (!bio.classList.contains('on')) bio.hidden = true; }, 240);
    };
    btn.addEventListener('click', () => (isOpen() ? shut() : open()));
    close.addEventListener('click', () => { shut(); btn.focus(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { shut(); btn.focus(); } });
    return { shut, isOpen };
  }

  /* ---------- where the map comes from ---------- */

  function infoControl() {
    const btn = $('#info'), pop = $('#infopop');
    if (!btn || !pop) return;
    const isOpen = () => !pop.hidden;
    const open = () => {
      pop.hidden = false;
      requestAnimationFrame(() => pop.classList.add('on'));
      btn.setAttribute('aria-expanded', 'true');
    };
    const shut = () => {
      pop.classList.remove('on');
      btn.setAttribute('aria-expanded', 'false');
      setTimeout(() => { if (!pop.classList.contains('on')) pop.hidden = true; }, 200);
    };
    btn.addEventListener('click', e => { e.stopPropagation(); isOpen() ? shut() : open(); });
    addEventListener('pointerdown', e => { if (isOpen() && !pop.contains(e.target) && e.target !== btn) shut(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { shut(); btn.focus(); } });
  }

  /* ---------- type ---------- */

  const FACES = ['archivo', 'oswald', 'barlow', 'plex', 'fira'];

  function faceControl() {
    const sel = $('#face');
    if (!sel) return;
    const KEY = 'face';
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    const face = FACES.indexOf(saved) >= 0 ? saved : 'archivo';
    const apply = f => {
      document.documentElement.dataset.face = f;
      sel.value = f;
      // the masthead changes height with the face, so everything hung off it moves
      requestAnimationFrame(() => { measureHud(); if (map) placeLabels(); });
    };
    apply(face);
    sel.addEventListener('change', () => {
      apply(FACES.indexOf(sel.value) >= 0 ? sel.value : 'archivo');
      try { localStorage.setItem(KEY, sel.value); } catch (e) {}
    });
  }

  /* ---------- idle: the city keeps turning, slowly ---------- */

  function idleDrift() {
    if (REDUCED) return;
    const WAIT = 14000, SPEED = 0.45;    // degrees a second
    let last = 0, raf = null, timer = null;

    const tick = t => {
      if (last) map.setBearing(map.getBearing() + ((t - last) / 1000) * SPEED);
      last = t;
      raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };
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
    const dot = $('#tint'), pop = $('#tintpop'), slider = $('#hue'), cycle = $('#cycle');
    if (!dot) return;
    const KEY = 'hue';
    let stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) {}
    const saved = stored === null ? NaN : Number(stored);
    if (Number.isFinite(saved) && saved >= 0 && saved <= 359) hue = saved;
    slider.value = String(Math.round(hue));
    document.documentElement.style.setProperty('--h', hue.toFixed(1));

    const save = () => { try { localStorage.setItem(KEY, String(Math.round(hue))); } catch (e) {} };
    const isOpen = () => !pop.hidden;
    const open = () => {
      pop.hidden = false;
      requestAnimationFrame(() => pop.classList.add('on'));
      dot.setAttribute('aria-expanded', 'true');
      slider.focus({ preventScroll: true });
    };
    const close = () => {
      stopCycle();
      pop.classList.remove('on');
      dot.setAttribute('aria-expanded', 'false');
      setTimeout(() => { if (!pop.classList.contains('on')) pop.hidden = true; }, 220);
    };
    dot.addEventListener('click', e => { e.stopPropagation(); isOpen() ? close() : open(); });
    slider.addEventListener('input', () => { stopCycle(); hue = Number(slider.value); repaint(); save(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { close(); dot.focus(); } });
    addEventListener('pointerdown', e => {
      if (isOpen() && !pop.contains(e.target) && e.target !== dot) close();
    });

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
  }

  /* ---------- hover ---------- */

  function hoverWiring() {
    const canvas = map.getCanvas();
    let hoverCity = null;

    const clearCity = () => {
      if (hoverCity !== null) {
        map.setFeatureState({ source: 'city', id: hoverCity }, { hover: false });
        hoverCity = null;
      }
    };

    map.on('mousemove', e => {
      const b = map.queryRenderedFeatures(e.point, { layers: ['city'] });
      const feat = b.length ? b[0] : null;
      const bid = feat ? feat.id : null;
      if (bid !== hoverCity) { clearCity(); hoverCity = bid; }
      if (bid !== null) map.setFeatureState({ source: 'city', id: bid }, { hover: true });
      // only a building that carries a project is a door
      const pj = feat && feat.properties.pj;
      canvas.style.cursor = pj ? 'pointer' : '';
      if (pj !== hovered) { hovered = pj || null; }
    });

    map.on('mouseout', () => { clearCity(); hovered = null; });

    map.on('click', e => {
      const b = map.queryRenderedFeatures(e.point, { layers: ['city'] });
      const pj = b.length ? b[0].properties.pj : null;
      if (pj && byId[pj]) select(pj, true);
    });
  }

  /* ---------- go ---------- */

  async function main() {
    meta = await fetch('data/meta.json').then(r => r.json());
    projects = meta.projects;
    projects.forEach(p => { byId[p.id] = p; });

    const bio = bioControl();
    closeBio = bio ? () => { if (bio.isOpen()) bio.shut(); } : null;
    colourControl();
    faceControl();
    infoControl();
    buildDock();

    map = new maplibregl.Map({
      container: 'map',
      style: style(palette()),
      center: meta.centre,
      zoom: 13.6,
      pitch: 54,
      bearing: -18,
      maxPitch: 72,
      minZoom: 12,      // replaced by clampZoomOut() once the opening shot lands
      maxZoom: 18.5,
      maxBounds: [[meta.bounds[0] - 0.02, meta.bounds[1] - 0.015],
                  [meta.bounds[2] + 0.02, meta.bounds[3] + 0.015]],
      attributionControl: false,
      dragRotate: true,
      pitchWithRotate: true,
      antialias: true,
      fadeDuration: 0
    });
    window.map = map;

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.touchZoomRotate.enableRotation();
    map.keyboard.enable();

    map.on('load', () => {
      map.setLight({ anchor: 'map', position: [1.6, 205, 38], color: '#ffffff', intensity: 0.38 });
      home = { bounds: meta.bounds };
      measureHud();
      buildLabels();
      hoverWiring();
      overview();
      placeLabels();
      drift = idleDrift();
      document.body.classList.add('ready');
      map.resize();
      const hint = $('#hint');
      if (hint && COARSE) hint.innerHTML = 'Drag to look around <span class="sep">/</span> pinch to zoom <span class="sep">/</span> tap a dark building';
      setTimeout(() => { const h = $('#hint'); if (h) h.classList.add('gone'); }, 9000);
    });

    map.on('move', placeLabels);
    map.on('resize', placeLabels);
    addEventListener('resize', () => {
      map.resize();
      measureHud();
      placeLabels();
    });
    addEventListener('orientationchange', () => setTimeout(() => { map.resize(); overview(); }, 250));
    const userMove = e => { if (e && e.originalEvent) collapseIntro(); };
    map.on('dragstart', userMove);
    map.on('zoomstart', userMove);
    map.on('rotatestart', userMove);

    const goHome = () => { deselect(); overview(); };
    $('#reset').addEventListener('click', goHome);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && selected) { deselect(); return; }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '');
      // only once a project is open: otherwise the arrows pan the map, as they should
      if (!selected || typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });
  }

  main().catch(err => {
    console.error(err);
    document.body.classList.add('failed');
  });
})();
