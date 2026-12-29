// The feel of a heavy thing turned by hand. Nothing here knows what is being turned.
// slow to start -> lags the hand -> coasts -> settles into a detent with a click
export const TAU = Math.PI * 2, D = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Weighted {
  constructor(o) {
    Object.assign(this, { yaw: 0, tilt: 30 * D, step: 90 * D, offset: 45 * D, min: 18 * D, max: 60 * D,
      heft: 7.5, settle: 3.6, friction: 2.1, gain: .0062, onSettle() {} }, o);
    this.v = 0; this.tv = 0; this.hand = this.yaw; this.handTilt = this.tilt; this.rest = this.yaw;
    this.held = false; this.moving = false; this.lag = 0; this.lagV = 0; this.lagYaw = this.yaw;
  }
  detent(a) { return Math.round((a - this.offset) / this.step) * this.step + this.offset; }
  grab() { this.held = true; this.moving = true; this.hand = this.yaw; this.handTilt = this.tilt; }
  drag(dx, dy) {
    this.hand += dx * this.gain;
    let t = this.handTilt + dy * this.gain * .6;                     // past the stops it goes stiff
    if (t > this.max) t = this.max + (t - this.max) * .35;
    if (t < this.min) t = this.min + (t - this.min) * .35;
    this.handTilt = t;
  }
  drop() {
    if (!this.held) return; this.held = false;
    this.rest = this.detent(this.yaw + clamp(this.v, -5, 5) / this.friction);  // where the coast would end
    this.handTilt = clamp(this.handTilt, this.min, this.max);
  }
  to(a) { this.held = false; this.moving = true; this.rest = this.yaw + Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)); }
  nudge(n) { this.held = false; this.moving = true; this.rest = this.detent(this.rest) + n * this.step; }
  tick(dt) {
    for (let n = Math.ceil(dt / .008), h = dt / n; n--;) {
      const w = this.held ? this.heft : this.settle, goal = this.held ? this.hand : this.rest;
      this.v += (w * w * (goal - this.yaw) - 2 * w * (this.held ? 1 : .86) * this.v) * h; this.yaw += this.v * h;
      this.tv += (49 * (this.handTilt - this.tilt) - 14 * this.tv) * h; this.tilt += this.tv * h;
      // loose things on top arrive late and wobble
      this.lagV += (150 * (this.yaw - this.lagYaw) - 9 * this.lagV) * h; this.lagYaw += this.lagV * h;
    }
    this.lag = calm ? 0 : clamp(this.lagYaw - this.yaw, -.35, .35);
    if (this.moving && !this.held && Math.abs(this.v) < .012 && Math.abs(this.rest - this.yaw) < .003) { this.moving = false; this.onSettle(); }
  }
}

// one pointer turns, two pinch, wheel zooms; a press that did not travel is a tap
export function hands(el, { rig, tap, hover, zoom, page = false }) {
  const pts = new Map(); let travel = 0, pinch = 0, active = null;
  el.style.touchAction = page ? 'pan-y' : 'none';                    // on a page that scrolls, only sideways is ours
  el.addEventListener('pointerdown', e => {
    if (e.button) return; el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) { travel = 0; active = rig(); active.grab(); el.classList.add('held'); }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); travel = 99; }
  });
  el.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') hover(e.clientX, e.clientY); return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(pinch / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; return; }
    travel += Math.abs(dx) + Math.abs(dy); if (travel > 5) active.drag(dx, dy);
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return; if (pts.size) return;
    active.drop(); el.classList.remove('held'); if (e.type === 'pointerup' && travel <= 5) tap(e.clientX, e.clientY);
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { if (page && !e.ctrlKey) return; e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -60, 60) * .0035), e.clientX, e.clientY); }, { passive: false });
}

let ac = null; export const sound = { on: false };
export function thunk(f = 90, g = .25) {          // the click of the detent; silent until switched on
  if (!sound.on) return; ac ||= new AudioContext(); const t = ac.currentTime;
  for (const [fr, d, v, ty] of [[f, .16, g, 'sine'], [f * 17, .025, g * .18, 'square']]) {
    const o = ac.createOscillator(), a = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr * .6, t + d);
    a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d);
  }
}
