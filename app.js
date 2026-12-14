/* The city is the site.
 *
 * Everything is MapLibre GL in WGS84: the building footprints are the ones
 * OpenStreetMap has, drawn where they are, extruded on the vertical axis only.
 * No projection of my own sits between the data and the screen, so nothing can
 * drift out of place when the camera moves.
 *
 * The five projects are anchored geographically, not placed by eye:
 *   - three have no address, so they are markers on the open ground of the Scrubs
 *   - one grows out of the roof of the hospital it is about
 *   - one is the model itself, so selecting it lights the whole city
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
    cityLit: hsl(hue, 85, 62),
    cityPick: hsl(hue, 90, 26),
    cityDim: hsl(hue, 30, 72),
    marker: INK,
    markerLit: hsl(hue, 85, 55),
    ring: hsl(hue, 85, 45)
  });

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
        city: src('city.json'),
        projects: src('projects.json')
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
            'fill-extrusion-color': [
              'case',
              ['boolean', ['feature-state', 'sel'], false], p.cityPick,
              ['boolean', ['feature-state', 'hover'], false], p.cityLit,
              ['interpolate', ['linear'], ['get', 'h'],
                3, p.cityLow, 12, p.city, 30, p.cityHigh]
            ],
            'fill-extrusion-height': ['get', 'h'],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.97,
            'fill-extrusion-vertical-gradient': true
          }
        },
        {
          id: 'project-ring', type: 'line', source: 'projects',
          paint: {
            'line-color': p.ring,
            'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1.5, 17, 4]
          }
        },
        {
          id: 'projects', type: 'fill-extrusion', source: 'projects',
          paint: {
            'fill-extrusion-color': [
              'case', ['boolean', ['feature-state', 'sel'], false], p.markerLit,
              ['boolean', ['feature-state', 'hover'], false], p.markerLit,
              p.marker
            ],
            'fill-extrusion-height': ['get', 'top'],
            'fill-extrusion-base': ['get', 'base'],
            'fill-extrusion-opacity': 0.88,
            'fill-extrusion-vertical-gradient': true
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
    set('city', 'fill-extrusion-color', [
      'case',
      ['boolean', ['feature-state', 'sel'], false], p.cityPick,
      ['boolean', ['feature-state', 'hover'], false], p.cityLit,
      cityLit ? p.cityLit : ['interpolate', ['linear'], ['get', 'h'],
                3, p.cityLow, 12, p.city, 30, p.cityHigh]
    ]);
    set('project-ring', 'line-color', p.ring);
    set('projects', 'fill-extrusion-color', [
      'case', ['boolean', ['feature-state', 'sel'], false], p.markerLit,
      ['boolean', ['feature-state', 'hover'], false], p.markerLit,
      p.marker
    ]);
    document.documentElement.style.setProperty('--h', hue.toFixed(1));
  }

  /* ---------- state ---------- */

  let map, meta, projects = [], byId = {}, labels = [];
  let selected = null, hovered = null, cityLit = false, home = null;

  /* ---------- labels: DOM, anchored to the geography ---------- */

  function metresPerPixel(lat, zoom) {
    return 40075016.686 * Math.cos(lat * Math.PI / 180) / (512 * Math.pow(2, zoom));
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
        const metres = l.project.anchor === 'city' ? 0 : l.project.base + l.project.height;
        // MapLibre keeps extrusions nearly screen-vertical, so the apparent rise
        // is the flat metres-to-pixels with only a little perspective taken out
        const rise = metres / mpp * (1 - 0.1 * Math.sin(pitch));
        return { l, x: base.x, y: base.y - rise };
      })
      .sort((a, b) => a.y - b.y)
      .forEach(({ l, x, y }) => {
        const w = l.node.offsetWidth || 110, h = l.node.offsetHeight || 34;
        const base = COARSE ? 10 : 16;
        const onScreen = x > -80 && y > -40 && x < innerWidth + 80 && y < innerHeight + 60;
        const hits = box => placed.some(b =>
          !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1));
        // the engine culls nothing for DOM nodes, so collisions are resolved here:
        // lift the label over its neighbour before giving up on it
        const ceiling = (innerWidth > 860 ? 86 : 108) + h;   // clear of the top bar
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
        l.node.style.transform = `translate(-50%,-100%) translate(${x}px,${y - off}px)`;
      });
  }

  function buildLabels() {
    const layer = el('div', 'labels');
    labels = projects.filter(p => p.anchor !== 'city').map(p => {
      const node = el('button', 'label');
      node.type = 'button';
      node.innerHTML = `<span class="l-n">${p.n}</span><span class="l-t">${p.short}</span>`;
      node.addEventListener('click', e => { e.stopPropagation(); select(p.id, true); });
      layer.appendChild(node);
      return { project: p, node, centre: p.centre };
    });
    document.body.appendChild(layer);
  }

  /* ---------- the dock: every project reachable without the map ---------- */

  function buildDock() {
    const dock = $('#dock');
    projects.forEach(p => {
      const b = el('button', 'dock-item');
      b.type = 'button';
      b.dataset.project = p.id;
      b.innerHTML = `<span class="d-n">${p.n}</span><span class="d-t">${p.short}</span>`;
      b.addEventListener('click', () => select(p.id, true));
      dock.appendChild(b);
    });
  }

  /* ---------- panel ---------- */

  function openPanel(p) {
    const panel = $('#panel');
    const where = p.anchor === 'building'
      ? `Anchored to ${p.building_name || 'a real building'}`
      : p.anchor === 'city' ? 'This is the whole model' : 'Marker on open ground';
    panel.innerHTML = '';
    const close = el('button', 'p-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => deselect());
    panel.appendChild(close);
    const STATUS = { 'Building': 'In progress', 'Shipped': 'Shipped', 'Thesis groundwork': 'Thesis groundwork' };
    panel.appendChild(el('p', 'p-n', p.n + ' / ' + (STATUS[p.status] || p.status)));
    panel.appendChild(el('h2', 'p-t', p.title));
    panel.appendChild(el('p', 'p-b', p.blurb));
    panel.appendChild(el('p', 'p-m', `${p.stack} / ${p.loc.toLocaleString()} lines / ${p.year}`));
    const w = el('p', 'p-w');
    w.appendChild(el('span', 'p-tag', where));
    w.appendChild(document.createTextNode(' ' + p.why));
    panel.appendChild(w);
    if (p.url) {
      const a = el('a', 'p-link', 'Open on GitHub ↗');
      a.href = p.url;
      panel.appendChild(a);
    }
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('on'));
  }

  function closePanel() {
    const panel = $('#panel');
    panel.classList.remove('on');
    setTimeout(() => { if (!panel.classList.contains('on')) panel.hidden = true; }, 240);
  }

  /* ---------- selection ---------- */

  function setCityLit(on) {
    cityLit = on;
    repaint();
  }

  function markerState(id, state, on) {
    const p = byId[id];
    if (!p || p.anchor === 'city') return;
    const idx = projects.filter(q => q.anchor !== 'city').findIndex(q => q.id === id);
    if (idx < 0) return;
    map.setFeatureState({ source: 'projects', id: idx }, { [state]: on });
    if (p.building != null) map.setFeatureState({ source: 'city', id: p.building }, { [state]: on });
  }

  function select(id, moveCamera) {
    const p = byId[id];
    if (!p) return;
    if (selected && selected !== id) markerState(selected, 'sel', false);
    selected = id;
    markerState(id, 'sel', true);
    setCityLit(p.anchor === 'city');
    document.querySelectorAll('.dock-item').forEach(b =>
      b.classList.toggle('on', b.dataset.project === id));
    $('#context').textContent = p.short;
    collapseIntro();
    openPanel(p);
    if (moveCamera) {
      if (p.anchor === 'city') {
        overview();
      } else {
        const move = {
          center: p.centre,
          zoom: Math.min(Math.max(map.getZoom(), 15.0), 15.9),
          pitch: 52,
          bearing: bearingToCity(p.centre),
          offset: panelOffset(),
          essential: true
        };
        REDUCED ? map.jumpTo(move) : map.flyTo(Object.assign({ duration: 1500, curve: 1.3 }, move));
      }
    }
    placeLabels();
  }

  function deselect() {
    if (selected) markerState(selected, 'sel', false);
    selected = null;
    setCityLit(false);
    document.querySelectorAll('.dock-item').forEach(b => b.classList.remove('on'));
    $('#context').textContent = meta.buildings.toLocaleString() + ' buildings';
    closePanel();
    placeLabels();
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

  function overview() {
    const b = meta.bounds;
    const wide = innerWidth > 860;
    // frame the middle of the window: the city should run off the edges rather
    // than sit as an island in the viewport
    const k = wide ? 0.46 : 0.52;
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    const hx = (b[2] - b[0]) / 2 * k, hy = (b[3] - b[1]) / 2 * k;
    // fitBounds measures the bounds flat, so a pitched camera leaves the city
    // sitting low in the frame; the offset puts it back in the middle
    map.fitBounds([[cx - hx, cy - hy], [cx + hx, cy + hy]], {
      pitch: wide ? 46 : 40,
      bearing: -18,
      padding: wide ? { top: 110, right: 80, bottom: 150, left: 80 }
                    : { top: 90, right: 20, bottom: 230, left: 20 },
      offset: [0, wide ? innerHeight * 0.06 : innerHeight * 0.03],
      duration: REDUCED ? 0 : 1200,
      essential: true
    });
  }

  function collapseIntro() {
    const intro = $('#intro');
    if (intro && !intro.classList.contains('gone')) intro.classList.add('gone');
    const hint = $('#hint');
    if (hint) hint.classList.add('gone');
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
      if (last) { hue = (hue + ((t - last) / 1000) * 24) % 360; repaint(); slider.value = String(Math.round(hue)); }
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

    map.on('mousemove', e => {
      const hits = map.queryRenderedFeatures(e.point, { layers: ['projects', 'project-ring'] });
      const id = hits.length ? hits[0].properties.id : null;
      if (id !== hovered) {
        if (hovered) markerState(hovered, 'hover', false);
        hovered = id;
        if (id) markerState(id, 'hover', true);
      }
      if (id) {
        canvas.style.cursor = 'pointer';
        if (hoverCity !== null) { map.setFeatureState({ source: 'city', id: hoverCity }, { hover: false }); hoverCity = null; }
        return;
      }
      canvas.style.cursor = '';
      const b = map.queryRenderedFeatures(e.point, { layers: ['city'] });
      const bid = b.length ? b[0].id : null;
      if (bid !== hoverCity) {
        if (hoverCity !== null) map.setFeatureState({ source: 'city', id: hoverCity }, { hover: false });
        hoverCity = bid;
        if (bid !== null) map.setFeatureState({ source: 'city', id: bid }, { hover: true });
      }
    });

    map.on('mouseout', () => {
      if (hovered) { markerState(hovered, 'hover', false); hovered = null; }
      if (hoverCity !== null) { map.setFeatureState({ source: 'city', id: hoverCity }, { hover: false }); hoverCity = null; }
    });

    map.on('click', e => {
      const hits = map.queryRenderedFeatures(e.point, { layers: ['projects', 'project-ring'] });
      if (hits.length) select(hits[0].properties.id, true);
    });
  }

  /* ---------- go ---------- */

  async function main() {
    meta = await fetch('data/meta.json').then(r => r.json());
    projects = meta.projects;
    projects.forEach(p => { byId[p.id] = p; });

    colourControl();
    buildDock();

    map = new maplibregl.Map({
      container: 'map',
      style: style(palette()),
      center: meta.centre,
      zoom: 13.6,
      pitch: 54,
      bearing: -18,
      maxPitch: 72,
      minZoom: 12.5,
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
      buildLabels();
      hoverWiring();
      overview();
      placeLabels();
      document.body.classList.add('ready');
      map.resize();
      const hint = $('#hint');
      if (hint && COARSE) hint.innerHTML = 'Drag to look around <span class="sep">/</span> pinch to zoom <span class="sep">/</span> two fingers to tilt';
      setTimeout(() => { const h = $('#hint'); if (h) h.classList.add('gone'); }, 9000);
    });

    map.on('move', placeLabels);
    map.on('resize', placeLabels);
    addEventListener('resize', () => { map.resize(); placeLabels(); });
    addEventListener('orientationchange', () => setTimeout(() => { map.resize(); overview(); }, 250));
    const userMove = e => { if (e && e.originalEvent) collapseIntro(); };
    map.on('dragstart', userMove);
    map.on('zoomstart', userMove);
    map.on('rotatestart', userMove);

    const goHome = () => { deselect(); overview(); };
    $('#overview').addEventListener('click', goHome);
    $('#reset').addEventListener('click', goHome);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && selected) deselect();
    });
  }

  main().catch(err => {
    console.error(err);
    document.body.classList.add('failed');
  });
})();
