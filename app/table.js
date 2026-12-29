// The map: turn it, lean in, wander, lift a block. The page tells it where it may sit and what to show.
import * as THREE from 'three';
import { Weighted, hands, clamp, damp, ease, calm, D } from './feel.js';
import { stage, brass, tex, canvas } from './stage.js';
import { makeCity } from './city.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FACE = 24 * D;
export const upright = () => innerWidth < innerHeight;

export async function makeTable({ el, region, pick, away, changed = () => {} }) {
  const st = stage({ el, table: 90, lightFrom: [-26, 30, 14], shadow: 28, planks: null, sharp: 2, least: 1.5 }), { renderer, scene, camera, key, fill, top } = st; scene.add(camera);
  scene.background = tex(canvas(1024, 640, (g, w, h) => { const q = g.createRadialGradient(w * .5, h * .56, 20, w * .5, h * .56, w * .72); q.addColorStop(0, '#3a72a6'); q.addColorStop(.5, '#22527f'); q.addColorStop(1, '#102d50'); g.fillStyle = q; g.fillRect(0, 0, w, h); }));
  top.material = new THREE.ShadowMaterial({ color: 0x04142a, opacity: .42 }); key.intensity = 3.5; key.color.set(0xfff0d8); fill.intensity = 1.05; fill.color.set(0xb9d4f2); fill.groundColor.set(0x33587f); scene.environmentIntensity = .6; key.shadow.radius = 1.4;
  const sun = key.position.clone(), box = renderer.domElement;
  let over = null, held = null, zoomK = 1, aimed = 0, drawnAt = 0, touched = false, saved = null, idle = 0, show = null;
  const city = makeCity({ renderer, scene, on: { pick, over: id => { over = id; idle = 0; } } }), { P, S, U, turner, W, H, base0 } = city;
  { const navy = new THREE.MeshStandardMaterial({ color: 0x17375c, roughness: .5 }), box3 = (w, h, d, y, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.y = y; q.castShadow = q.receiveShadow = true; turner.add(q); }; box3(W + .4, .12, H + .4, base0 - .05, brass()); box3(W + .7, .45, H + .7, base0 - .33, navy); }
  top.position.y = base0 - .6;
  const places = city.stations.map(s => { const e = document.createElement('span'); e.className = 'place'; e.setAttribute('aria-hidden', 'true'); e.textContent = s.name; document.body.append(e); return { ...s, e }; });

  const tn = Math.tan(camera.fov * D / 2), homeYaw = () => (upright() ? -8 : -54) * D, homeTilt = () => (upright() ? 44 : 41) * D;
  const rig = new Weighted({ yaw: homeYaw() - (calm ? 0 : 60 * D), tilt: homeTilt(), step: 15 * D, min: 28 * D, max: 72 * D }); rig.offset = homeYaw(); if (!calm) rig.to(homeYaw());
  const focus = V(), goal = V(), cur = { ...region(false) }; let dist = 0;
  // close enough that the map fills its part of the screen, whichever way it is turned
  const fit = (R, yaw) => { const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)); return Math.max((W * c + H * s + 1.5) / 2 / (tn * camera.aspect * R.w), ((W * s + H * c) * Math.sin(rig.tilt) / 2 + 1.8) / (tn * R.h)) * 1.05; };
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), look = new THREE.Vector2();
  const aim = (x, y) => { v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(v2, camera); };
  const block = () => { let b = null, d = 1e9; for (const p of P) { const h = ray.intersectObject(p.proxy)[0]; if (h && h.distance < d) { d = h.distance; b = p.id; } } return b; };
  const hitMap = () => { const q = V(); if (!ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), 0), q)) return null; q.applyAxisAngle(V(0, 1, 0), -rig.yaw); return Math.abs(q.x) < W / 2 && Math.abs(q.z) < H / 2 ? q : null; };
  // stay over the houses, not over the edge
  const inside = () => { const m = 7 * Math.min(1, zoomK * 1.6), x = W / 2 - m, z = H / 2 - m; goal.x = clamp(goal.x, -Math.max(0, x), Math.max(0, x)); goal.z = clamp(goal.z, -Math.max(0, z), Math.max(0, z)); };
  function zoom(k, x, y) { touched = true; if (held) return; aim(x, y); const n = clamp(zoomK * k ** 1.7, .14, 1), q = hitMap(); if (n < zoomK) { if (q) goal.lerp(q, 1 - n / zoomK); } else goal.multiplyScalar(clamp((1 - n) / Math.max(1 - zoomK, .01), 0, 1)); zoomK = n; inside(); changed(); }
  hands(box, { zoom, rig: () => { touched = true; return rig; },
    hover(x, y) { idle = 0; look.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); if (held) return box.classList.remove('point'); aim(x, y); over = block(); box.classList.toggle('point', !!over); },
    tap(x, y) { aim(x, y); if (held) return away(); const b = block(); if (b) return pick(b); const q = hitMap(); if (q) { zoomK = Math.min(zoomK, .42); goal.copy(q); inside(); changed(); } } });      // click anywhere on the map to go there
  const drop = rig.drop.bind(rig); rig.drop = () => { if (!rig.held) return; const to = rig.hand; drop(); rig.rest = rig.detent(to); };
  const turn = (a, tilt) => { aimed = a; rig.offset = a; rig.handTilt = tilt ?? rig.handTilt; rig.to(a); };
  const front = p => Math.atan2(-p.pivot.x, p.pivot.z), of = id => P.find(q => q.id === id);
  const api = { P, rig, renderer, camera, get zoomed() { return zoomK < .97; }, get moved() { return wasMoved; }, get held() { return held?.id; },
    whole() { touched = false; idle = 0; zoomK = 1; goal.set(0, 0, 0); turn(homeYaw(), homeTilt()); changed(); },
    // putting a block back returns you to where you were wandering
    back() { if (!held) return; held = null; if (saved) { zoomK = saved.k; goal.copy(saved.g); turn(saved.yaw, saved.tilt); saved = null; } else api.whole(); changed(); },
    lift(id) { const p = of(id); if (held === p) return; if (!held && touched) saved = { k: zoomK, g: goal.clone(), yaw: rig.rest, tilt: rig.handTilt }; held = p; over = null; goal.copy(p.pivot).multiplyScalar(S).setY(0); turn(front(p), 42 * D); changed(); },
    raise(id) { over = id; idle = 0; if (id && !held) turn(front(of(id))); } };
  addEventListener('keydown', e => { if (held || e.target.closest?.('#panel')) return; const n = e.key === 'ArrowLeft' ? -3 : e.key === 'ArrowRight' ? 3 : 0; if (n) { touched = true; rig.nudge(n); } });

  // when a block is up, the rest goes to dusk: multiplied, not fogged, so every edge stays
  const dusk = new THREE.Color(.36, .47, .66), white = new THREE.Color(1, 1, 1), dim = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor })); dim.position.z = -29; dim.renderOrder = 10; camera.add(dim);
  const a = V(), b = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), q1 = new THREE.Quaternion(), ex = V(1, 0, 0), ey = V(0, 1, 0);
  for (const p of P) p.clock = 0; let wasMoved = false, last = performance.now(), still = 0, spanWas = 0, first = true; renderer.shadowMap.autoUpdate = false;
  // every block is made ready once the map is up, one picture at a time, so the first opening does not stutter
  async function warm() {
    try { await renderer.compileAsync(scene, camera); } catch {}
    const maps = new Set(); for (const p of P) for (const r of [p.stagey, p.hinge]) r?.traverse(o => { for (const m of [o.material].flat()) if (m?.map) maps.add(m.map); });
    for (const m of maps) { await new Promise(requestAnimationFrame); renderer.initTexture(m); }
  }
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, .05), t = now / 1000, R = region(!!held); last = now; rig.tick(dt);
    // left alone, the map points its projects out one after another
    idle += dt; const n = Math.floor((idle - 3) / 2.8); show = !calm && !held && !over && !touched && idle > 3 ? P[n % P.length].id : null;
    turner.rotation.y = rig.yaw; turner.updateMatrixWorld(); const want = held ? fit(R, 45 * D) * .62 : fit(R, rig.yaw) * zoomK, k = calm ? 1e3 : 3.6, go = Math.abs(want - dist) + focus.distanceTo(goal); dist = dist ? damp(dist, want, k, dt) : want * (calm ? 1 : 1.15); focus.lerp(goal, 1 - Math.exp(-k * dt)); for (const q in cur) cur[q] = damp(cur[q], R[q], k, dt);
    a.copy(focus).applyAxisAngle(ey, rig.yaw); a.y = -.6; camera.setViewOffset(innerWidth, innerHeight, (.5 - cur.cx) * innerWidth, (.5 - cur.cy) * innerHeight, innerWidth, innerHeight); camera.position.set(a.x, a.y + Math.sin(rig.tilt) * dist, a.z + Math.cos(rig.tilt) * dist); camera.lookAt(a); camera.updateMatrixWorld();
    const span = clamp(28 * dist / fit(R, 45 * D) * 1.15, 6, 28), sc = key.shadow.camera; if (Math.abs(span - spanWas) > .05) { spanWas = span; sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.updateProjectionMatrix(); key.shadow.normalBias = .012 + .018 * span / 28; } key.target.position.set(a.x, 0, a.z).multiplyScalar(1 - (span - 6) / 22); key.position.copy(sun).add(key.target.position); key.target.updateMatrixWorld();
    { const off = Math.abs(Math.atan2(Math.sin(rig.yaw - homeYaw()), Math.cos(rig.yaw - homeYaw()))), m = !held && touched && (zoomK < .97 || off > 6 * D || Math.abs(rig.tilt - homeTilt()) > 4 * D); if (m !== wasMoved) { wasMoved = m; changed(); } document.body.classList.toggle('choosing', !!over && !held); }
    U.uTime.value = t; U.uLag.value = rig.lag; let lifting = false, most = 0, out = null; const vh = 2 * tn * 21, vw = vh * camera.aspect, tags = [], edge = upright() ? 6 : 20;
    for (const p of P) {
      const w = held === p && !P.some(q => q !== p && q.t > .5) ? 1 : 0; if (p.t !== w && (w || p.k < .12)) { p.t = clamp(p.t + (w ? 1 : -1) * dt / (calm ? .01 : 1.15), 0, 1); lifting = true; } if (p.t > 0) { out = p; lifting = true; }
      const lit = over === p.id || show === p.id; p.up = damp(p.up, lit && !held ? 1 : 0, 7, dt); if (p.up > .004) lifting = true; const rise = ease(clamp(p.t / .42, 0, 1)), g = ease(clamp((p.t - .25) / .75, 0, 1)); most = Math.max(most, g);
      a.copy(p.pivot).multiplyScalar(S); a.y += p.up * .55 + rise * 1.7; a.applyMatrix4(turner.matrixWorld); qa.copy(turner.quaternion); let s = S;
      if (g > 0) { const sh = Math.min(vh * cur.h, vw * cur.w) * .68 / (p.p.s * 1.414); b.set(0, -vh * cur.h * .115, -21).applyMatrix4(camera.matrixWorld); q1.copy(camera.quaternion).multiply(qb.setFromAxisAngle(ex, 34 * D + (rig.tilt - 42 * D) * .8)).multiply(qb.setFromAxisAngle(ey, FACE + rig.yaw - (w ? p.aimed = aimed : p.aimed ?? aimed))); a.lerp(b, g); qa.slerp(q1, g); s = S + (sh - S) * g; }
      p.g.position.copy(a); p.g.quaternion.copy(qa); p.g.scale.setScalar(s); p.g.updateMatrixWorld(); p.u.uTime.value = t; p.u.uLag.value = rig.lag * (1 + g * .6); p.u.uNight.value = 0; p.em.emissiveIntensity = .25 + p.up * 1.6;
      p.flag.children[1].rotation.y = -rig.yaw + .25; p.flag.rotation.z = p.u.uLag.value * .5; p.flag.scale.setScalar(Math.max(.001, (1 - g) * (1.7 - .7 * clamp((1 - zoomK) * 2, 0, 1))));
      p.k = w && p.t > .9 ? Math.min(1, p.k + dt / 2) : Math.max(0, p.k - dt / .9); p.clock = p.k > .7 ? p.clock + dt : p.k > 0 ? p.clock || 0 : 0; if (calm && w && p.t === 1) p.k = 1; p.stagey.visible = p.k > 0; if (p.k > 0) p.act.tick(p.clock, p.k, look); else if (p.wasK) { p.act.tick(0, 0, look); p.act.off?.(); } p.wasK = p.k > 0;
      let vis = !held && p.t === 0; if (vis) { a.set(0, p.ph + 8, 0).applyMatrix4(p.flag.matrixWorld).project(camera); vis = Math.abs(a.x) < 1.02 && a.y < 1 && a.y > -1; if (vis) { const tw = p.tag.offsetWidth, th = p.tag.offsetHeight; const fx = (a.x + 1) / 2 * innerWidth, fy = (1 - a.y) / 2 * innerHeight; tags.push({ e: p.tag, w: tw, h: th, fx, fy, x: clamp(fx - tw / 2, edge, innerWidth - tw - edge), y: fy - th - (upright() ? 12 : 20) }); } } p.tag.style.visibility = vis ? '' : 'hidden'; p.tag.classList.toggle('on', lit);
    }
    // labels never sit on one another: the further one gives way upwards
    tags.sort((p, q) => q.y - p.y); for (let i = 1; i < tags.length; i++) for (let j = 0; j < i; j++) { const p = tags[i], q = tags[j]; if (p.x < q.x + q.w + 6 && q.x < p.x + p.w + 6 && p.y + p.h + 5 > q.y && p.y < q.y + q.h) p.y = q.y - p.h - 5; } const roof = upright() ? 100 : 84; for (const q of tags) if (q.y < roof - 46) { q.e.style.visibility = 'hidden'; q.gone = true; } for (const q of tags) { const y = Math.max(roof, q.y); q.e.style.transform = `translate(${q.x.toFixed(1)}px,${y.toFixed(1)}px)`; q.e.style.setProperty('--fx', clamp(q.fx - q.x, 4, q.w - 4).toFixed(1) + 'px'); q.e.style.setProperty('--fl', Math.max(0, q.fy - y - q.h).toFixed(1) + 'px'); }   // the string from label to flag
    const near = !held && zoomK < .62, named = new Set(), put = tags.filter(q => !q.gone).map(q => [q.x, Math.max(roof, q.y), q.x + q.w, Math.max(roof, q.y) + q.h]); for (const q of places) { let on = near; if (on) { a.copy(q.at).applyMatrix4(city.slab.matrixWorld).project(camera); on = Math.abs(a.x) < .98 && Math.abs(a.y) < .95; const x = (a.x + 1) / 2 * innerWidth, y = (1 - a.y) / 2 * innerHeight, w = q.w ||= q.e.offsetWidth / 2 + 4, h = q.h ||= q.e.offsetHeight / 2 + 3; if (on) on = !named.has(q.name) && y > roof + 10 && y < innerHeight - 80 && !put.some(b => x + w > b[0] && x - w < b[2] && y + h > b[1] && y - h < b[3]); if (on) { named.add(q.name); put.push([x - w, y - h, x + w, y + h]); q.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } } q.e.style.opacity = on ? 1 : 0; }
    dim.material.color.lerpColors(white, dusk, most); dim.visible = most > .001; city.run(calm ? 40 : t, out); if (rig.moving || rig.held || lifting || go > .02 || ++still < 6) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera); if (first) { first = false; document.body.classList.add('ready'); warm(); } st.pace(dt); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame); window.__t = api; return api;
}
