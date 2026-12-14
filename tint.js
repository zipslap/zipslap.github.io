/* Colour control. The full stop at the end of the headline is the whole UI:
   click (or Enter/Space) steps to the next hue, press and hold runs through
   them until you let go. Arrow keys nudge. The choice is remembered. */
(function () {
  const root = document.documentElement;
  const dot = document.getElementById('tint');
  const hint = document.getElementById('tint-hint');
  if (!dot) return;

  const KEY = 'hue';
  const SEEN = 'hue-seen';
  const STEP = 47;                 // degrees per click: lands somewhere new each time
  const DEG_PER_SEC = 90;          // while held
  const HOLD_MS = 220;             // press longer than this and it starts running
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

  let used = false;
  try { used = localStorage.getItem(SEEN) === '1'; } catch (e) {}
  if (hint && !used && !matchMedia('(hover: none)').matches) {
    setTimeout(() => hint.classList.add('show'), 1400);
  }
  function markUsed() {
    used = true;
    if (hint) { hint.classList.remove('show'); }
    try { localStorage.setItem(SEEN, '1'); } catch (e) {}
  }

  function nudge(by) { hue = (hue + by + 360) % 360; apply(hue); save(); markUsed(); }

  /* press and hold */
  let raf = null, last = 0, holdTimer = null, ran = false;
  function tick(t) {
    if (last) { hue = (hue + ((t - last) / 1000) * DEG_PER_SEC) % 360; apply(hue); }
    last = t;
    raf = requestAnimationFrame(tick);
  }
  function startRun() {
    if (raf) return;
    ran = true; last = 0;
    dot.classList.add('running');
    raf = requestAnimationFrame(tick);
  }
  function stopRun() {
    clearTimeout(holdTimer); holdTimer = null;
    if (raf) { cancelAnimationFrame(raf); raf = null; save(); }
    dot.classList.remove('running');
  }

  dot.addEventListener('pointerdown', e => {
    if (e.button && e.button !== 0) return;
    markUsed();
    ran = false;
    if (!reduced) holdTimer = setTimeout(startRun, HOLD_MS);
  });
  addEventListener('pointerup', stopRun);
  addEventListener('pointercancel', stopRun);
  addEventListener('visibilitychange', () => { if (document.hidden) stopRun(); });

  dot.addEventListener('click', () => { if (!ran) nudge(STEP); ran = false; });

  dot.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); nudge(6); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); nudge(-6); }
  });
})();
