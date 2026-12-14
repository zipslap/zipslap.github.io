/* Two small things, no dependencies.
   1. The full stop at the end of the headline pops open the colour control.
   2. The towers in the city and the list below point at each other. */
(function () {
  const root = document.documentElement;

  /* ---------- colour ---------- */
  const dot = document.getElementById('tint');
  const pop = document.getElementById('tintpop');
  const slider = document.getElementById('hue');
  const cycle = document.getElementById('cycle');

  if (dot && pop && slider && cycle) {
    const KEY = 'hue';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The stylesheet's own --h is the default; storage only overrides it.
    const cssDefault = Number(getComputedStyle(root).getPropertyValue('--h').trim());
    const fallback = Number.isFinite(cssDefault) ? cssDefault : 131;
    let stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) {}
    const saved = stored === null ? NaN : Number(stored);
    let hue = Number.isFinite(saved) && saved >= 0 && saved <= 359 ? saved : fallback;

    const apply = h => root.style.setProperty('--h', h.toFixed(1));
    const save = () => { try { localStorage.setItem(KEY, String(Math.round(hue))); } catch (e) {} };
    apply(hue);
    slider.value = String(Math.round(hue));

    const open = () => {
      pop.hidden = false;
      // next frame, so the transition has a state to move from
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
    const isOpen = () => !pop.hidden;

    dot.addEventListener('click', () => (isOpen() ? close() : open()));
    slider.addEventListener('input', () => { stopCycle(); hue = Number(slider.value); apply(hue); save(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { close(); dot.focus(); } });
    addEventListener('pointerdown', e => {
      if (isOpen() && !pop.contains(e.target) && e.target !== dot) close();
    });

    let raf = null, last = 0;
    const DEG_PER_SEC = 24;
    function tick(t) {
      if (last) {
        hue = (hue + ((t - last) / 1000) * DEG_PER_SEC) % 360;
        apply(hue);
        slider.value = String(Math.round(hue));
      }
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
    if (reduced) cycle.title = 'Animation is off in your system settings';
    addEventListener('visibilitychange', () => { if (document.hidden) stopCycle(); });
  }

  /* ---------- towers <-> list ---------- */
  const towers = [...document.querySelectorAll('.tower')];
  if (!towers.length) return;

  const itemFor = t => document.getElementById(t.dataset.id);
  const towerFor = id => towers.find(t => t.dataset.id === id);
  const mark = (el, on) => el && el.classList.toggle('lit', on);

  towers.forEach(t => {
    const item = itemFor(t);
    t.addEventListener('pointerenter', () => mark(item, true));
    t.addEventListener('pointerleave', () => mark(item, false));
    t.addEventListener('focus', () => mark(item, true));
    t.addEventListener('blur', () => mark(item, false));
    if (item) {
      item.addEventListener('pointerenter', () => mark(t, true));
      item.addEventListener('pointerleave', () => mark(t, false));
    }
  });

  /* the city is drawn with blank room on the left for the headline; on a narrow
     screen the headline sits below it instead, so that room is wasted */
  const svg = document.querySelector('.scene svg');
  if (svg && svg.dataset.vbWide && svg.dataset.vbTight) {
    const narrow = matchMedia('(max-width: 820px)');
    const fit = () => svg.setAttribute('viewBox', narrow.matches ? svg.dataset.vbTight : svg.dataset.vbWide);
    narrow.addEventListener('change', fit);
    fit();
  }

  // keep the selected project lit after the jump, and when arriving on a link
  function syncHash() {
    towers.forEach(t => { t.classList.remove('sel'); mark(itemFor(t), false); });
    const id = location.hash.slice(1);
    if (!id) return;
    const t = towerFor(id);
    if (t) t.classList.add('sel');
  }
  addEventListener('hashchange', syncHash);
  syncHash();
})();
