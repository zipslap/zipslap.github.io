/* Hue control: a slider, and an optional slow continuous cycle. */
(function () {
  const root = document.documentElement;
  const slider = document.getElementById('hue');
  const button = document.getElementById('cycle');
  if (!slider || !button) return;

  const KEY = 'hue';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stored = localStorage.getItem(KEY);
  let hue = stored === null ? NaN : Number(stored);
  if (!Number.isFinite(hue) || hue < 0 || hue > 359) hue = 222;

  const apply = h => { root.style.setProperty('--h', h.toFixed(1)); };
  apply(hue);
  slider.value = String(Math.round(hue));

  slider.addEventListener('input', () => {
    stop();
    hue = Number(slider.value);
    apply(hue);
    localStorage.setItem(KEY, String(Math.round(hue)));
  });

  let raf = null, last = 0;
  const DEG_PER_SEC = 7;

  function tick(t) {
    if (last) {
      hue = (hue + ((t - last) / 1000) * DEG_PER_SEC) % 360;
      apply(hue);
      slider.value = String(Math.round(hue));
    }
    last = t;
    raf = requestAnimationFrame(tick);
  }
  function start() {
    if (raf) return;
    last = 0;
    raf = requestAnimationFrame(tick);
    button.setAttribute('aria-pressed', 'true');
    button.textContent = 'Stop';
  }
  function stop() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = null;
    button.setAttribute('aria-pressed', 'false');
    button.textContent = 'Cycle';
    localStorage.setItem(KEY, String(Math.round(hue)));
  }
  button.addEventListener('click', () => (raf ? stop() : start()));
  if (reduced) button.title = 'Animation is off in your system settings';
  addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
})();
