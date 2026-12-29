// The model of the borough itself: ground, buildings, water, the six blocks that lift out, the traffic.
// Built once from data/. It knows nothing of the desk it stands on or of the camera.
import * as THREE from 'three';
import { clamp, calm } from './feel.js';
import { ENV, brass, plate, tex, canvas, rand } from './stage.js';
import { acts } from './acts.js';
import { PROJECTS } from './projects.js';
const byId = Object.fromEntries(PROJECTS.map(p => [p.id, p]));
const get = (f, t) => fetch('data/' + f + '.gz').then(async r => { if (!r.ok) throw Error(f); const b = await r.blob(), h = new Uint8Array(await b.slice(0, 2).arrayBuffer()); return new Response(h[0] === 31 && h[1] === 139 ? b.stream().pipeThrough(new DecompressionStream('gzip')) : b)[t](); });
const [sc, city, gbuf, aobuf] = await Promise.all([get('scene.json', 'json'), get('city.bin', 'arrayBuffer'), get('ground.bin', 'arrayBuffer'), get('ao.bin', 'arrayBuffer')]);

export function makeCity({ renderer, scene, on }) {
/* ---------- the survey, in metres ---------- */
const [W, H] = sc.size, S = .01, VE = 1.5, FLOOR = -105, DEEP = -42, G = sc.grid, GW = W / G + 1;
const gh = new Uint16Array(gbuf), hz = i => gh[i] / sc.zs - sc.zoff;
const at = (x, y) => { const i = clamp(x / G, 0, GW - 1.001), j = clamp(y / G, 0, H / G - .001), a = i | 0, b = j | 0, u = i - a, v = j - b, k = b * GW + a; return (hz(k) * (1 - u) + hz(k + 1) * u) * (1 - v) + (hz(k + GW) * (1 - u) + hz(k + GW + 1) * u) * v; };
const X = x => x - W / 2, Z = y => H / 2 - y, Y = z => z * VE;
const uni = () => ({ uLag: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 } });
const U = uni();

/* ---------- materials ---------- */
function buildingMat(u) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .82, envMapIntensity: .55 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vUp=normalMatrix*vec3(0.,1.,0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vL,vUp;uniform float uNight;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float up=dot(normal,normalize(vUp)); float glow=0.;
      if(up<.3){ vec3 q=normalize(cross(dFdx(vL),dFdy(vL))); vec2 w=vec2(dot(vL.xz,normalize(vec2(-q.z,q.x)+1e-5))/3.6,vL.y/${(3.4 * VE).toFixed(2)});
        vec2 f=fract(w),fw=fwidth(w); float near=1.-smoothstep(.35,.95,max(fw.x,fw.y));
        float pane=smoothstep(.2,.28,f.x)*(1.-smoothstep(.72,.8,f.x))*smoothstep(.25,.32,f.y)*(1.-smoothstep(.78,.84,f.y));
        float lit=step(.62,h2(floor(w)+floor(q.xz*9.)));
        diffuseColor.rgb*=mix(1.,.5,pane*near); diffuseColor.rgb*=.8; glow=mix(.16,pane*lit,near)*uNight; }
      else diffuseColor.rgb*=1.05;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.62,.24)*glow*1.5;');
  }; return m;
}
function sway(m, u, k) {
  m.onBeforeCompile = s => { s.uniforms.uLag = u.uLag; s.uniforms.uTime = u.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLag,uTime;').replace('#include <project_vertex>', `
      vec4 mvPosition=instanceMatrix*vec4(transformed,1.); vec3 o=instanceMatrix[3].xyz; float hh=max(0.,position.y+1.)*length(instanceMatrix[1].xyz);
      mvPosition.xz+=vec2(o.z,-o.x)/(length(o.xz)+250.)*uLag*hh*${k.toFixed(1)}+${calm ? '0.' : '.035'}*hh*sin(uTime*1.3+o.x*.02+o.z*.017);
      mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;`); }; return m;
}
// a model-maker's palette: limewood houses, the rest only just told apart
const PAL = { office: '#cfd3cf', commercial: '#cfd3cf', retail: '#dcc39a', shop: '#dcc39a', hospital: '#e0a08a', health: '#e0a08a', school: '#d9b777', education: '#d9b777', university: '#d9b777', civic: '#c9a98b', religious: '#b98f6b', industrial: '#b3aa9a' };
const rnd = rand(11), lime = new THREE.Color('#e2cfae'), tint = sc.uses.map(k => { const c = new THREE.Color(PAL[sc.kinds[k]] || lime).convertSRGBToLinear().convertLinearToSRGB(); const v = .84 + rnd() * .26; return [c.r * v, c.g * v * (.985 + rnd() * .03), c.b * v * (.95 + rnd() * .08)]; });
const DECK = [[.36, .34, .32], [.42, .25, .17]];
function mesh(r, mat, colour) {
  const n = r.v[1], q = new Uint16Array(city, r.v[0], n * 4), p = new Float32Array(n * 3), c = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const a = i * 4, b = i * 3, t = colour[q[a + 3]]; p[b] = X(q[a] / sc.xs); p[b + 1] = Y(q[a + 2] / sc.zs - sc.zoff); p[b + 2] = Z(q[a + 1] / sc.xs); for (let k = 0; k < 3; k++) c[a + k] = Math.min(255, t[k] * 255); c[a + 3] = 255; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(city, r.i[0], r.i[1]), 1));
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

/* ---------- the ground is painted, once, from the vectors ---------- */
const aoc = canvas(W / 2, H / 2, (g, w, h) => { const d = g.createImageData(w, h), a = new Uint8Array(aobuf); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = ((h - 1 - y) * w + x) * 4; const s = a[y * w + x]; d.data[k] = 28; d.data[k + 1] = 18; d.data[k + 2] = 12; d.data[k + 3] = s * .72; } g.putImageData(d, 0, 0); });
function paint(x0, y0, w, h, pw, ph) {
  return canvas(pw, ph, g => {
    g.setTransform(pw / w, 0, 0, -ph / h, -x0 * pw / w, (y0 + h) * ph / h);
    g.fillStyle = '#b9a688'; g.fillRect(0, 0, W, H);
    const fillAll = (ls, c) => { g.fillStyle = c; for (const p of ls) { g.beginPath(); for (const r of p) r.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill('evenodd'); } };
    const L = sc.landuse; fillAll(L.residential || [], '#b3a37f'); for (const k of ['retail', 'commercial']) fillAll(L[k] || [], '#bfae93'); for (const k of ['industrial', 'construction', 'brownfield']) fillAll(L[k] || [], '#a39783'); fillAll(L.railway || [], '#86776a');
    fillAll(sc.green, '#6f8350'); fillAll(sc.water, '#36555a');
    g.lineCap = g.lineJoin = 'round'; const stroke = (l, c, b) => { g.strokeStyle = c; g.lineWidth = b; g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
    const foot = new Set(['footway', 'cycleway', 'path']); for (const r of sc.roads) if (foot.has(r[0])) stroke(r[2], '#cdbf9f', 1.6);
    for (const r of sc.roads) if (!foot.has(r[0])) stroke(r[2], '#cbbd9f', r[1] + 3.4);
    for (const r of sc.roads) if (!foot.has(r[0])) stroke(r[2], /trunk|primary/.test(r[0]) ? '#4b4540' : '#5d554d', r[1]);
    if (pw / w > 2) { g.setLineDash([4, 5]); for (const r of sc.roads) if (/trunk|primary|secondary|tertiary/.test(r[0])) stroke(r[2], '#d9cfb8', .4); g.setLineDash([]); }
    for (const r of sc.rails) stroke(r, '#51453d', 3.6); for (const r of sc.rails) { stroke(r, '#b0a08c', 1.7); stroke(r, '#51453d', .9); }
    g.imageSmoothingQuality = 'high'; g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(aoc, 0, 0, W, H); g.restore();
  });
}
const pieces = sc.pieces, inP = (x, y) => pieces.findIndex(p => Math.abs(x - p.x) < p.s / 2 && Math.abs(y - p.y) < p.s / 2);
function ground(x0, y0, w, h, keep, map) {
  const nx = w / G, ny = h / G, p = new Float32Array((nx + 1) * (ny + 1) * 3), uv = new Float32Array((nx + 1) * (ny + 1) * 2), ix = [];
  const whole = (i, j) => { let a = 1e9, b = -1e9; for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) { const z = hz((j + v) * GW + i + u); a = Math.min(a, z); b = Math.max(b, z); if (u < 2 && v < 2 && !keep((i + u) * G + 2.5, (j + v) * G + 2.5)) return false; } return b - a < 1.6; };
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const x = x0 + i * G, y = y0 + j * G; p[k * 3] = X(x); p[k * 3 + 1] = Y(hz(y / G * GW + x / G)); p[k * 3 + 2] = Z(y); uv[k * 2] = i / nx; uv[k * 2 + 1] = j / ny; if (i < nx && j < ny) { const i0 = i & ~1, j0 = j & ~1;       // flat land takes 10 m squares; banks and cuts keep 5
      if (w > 500 && whole(i0, j0)) { if (i === i0 && j === j0) { const n = 2 * (nx + 1); ix.push(k, k + 2, k + n + 2, k, k + n + 2, k + n); } } else if (keep(x + 2.5, y + 2.5)) ix.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const gm = new THREE.MeshStandardMaterial({ map: tex(map), roughness: .95, envMapIntensity: .4 });
  const m = new THREE.Mesh(g, gm); m.receiveShadow = true; return m;
}
// what is under west London, roughly: made ground, brickearth, river gravel, then the blue clay
const strata = tex(canvas(2048, 512, (g, w, h) => {
  const r = rand(5), rows = [[0, '#2b2622'], [.05, '#443b33'], [.12, '#6b5d4f'], [.27, '#94866f'], [.4, '#7f7363'], [.47, '#5b5a57'], [.66, '#494c4e'], [.85, '#3b3f42'], [1, '#313538']];
  const wob = (x, k) => Math.sin(x / w * 6.283 * 2 + k) * 5 + Math.sin(x / w * 6.283 * 5 + k * 2.3) * 3;
  rows.slice(0, -1).forEach(([v, c], k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, k ? v * h + wob(x, k * 1.7) : 0); g.lineTo(w, h); g.fill(); });
  for (let i = 0; i < 9000; i++) { const y = r() * h, v = y / h, gr = v > .27 && v < .46; g.fillStyle = r() < .5 ? `rgba(0,0,0,${r() * .22})` : `rgba(255,235,200,${r() * (gr ? .3 : .1)})`; const z = gr ? 1.5 + r() * 5 : 1 + r() * 2; g.fillRect(r() * w, y, z * (gr ? 1.4 : 5), z * .8); }
})); strata.wrapS = THREE.RepeatWrapping;
const earth = new THREE.MeshStandardMaterial({ map: strata, roughness: .9, side: 2, envMapIntensity: .5 });
function skirt(x0, y0, x1, y1, low, water, cap = 1e9) {
  const P = [], UV = [], I = [], run = []; for (let x = x0; x < x1; x += G) run.push([x, y0]); for (let y = y0; y < y1; y += G) run.push([x1, y]); for (let x = x1; x > x0; x -= G) run.push([x, y1]); for (let y = y1; y >= y0; y -= G) run.push([x0, y]);
  let s = 0; run.forEach(([x, y], i) => { const z = at(x, y), top = Math.min(z, cap); P.push(X(x), Y(top), Z(y), X(x), Y(low), Z(y)); UV.push(s / 620, clamp(1 - (z - top) / 112, 0, 1), s / 620, clamp(1 - (z - low) / 112, 0, 1)); s += G; if (i) { const k = i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, earth); m.castShadow = m.receiveShadow = true;
  if (water) { const Q = [], o = 1.2; for (let i = 1; i < run.length; i++) { const [a, b] = [run[i - 1], run[i]], za = at(...a), zb = at(...b); if (za > sc.level - .4 && zb > sc.level - .4) continue; const f = ([x, y]) => [X(x) + (x <= x0 ? -o : x >= x1 ? o : 0), Z(y) + (y <= y0 ? o : y >= y1 ? -o : 0)], [ax, az] = f(a), [bx, bz] = f(b), t = Y(sc.level); Q.push(ax, t, az, ax, Y(Math.min(za, sc.level)), az, bx, Y(Math.min(zb, sc.level)), bz, ax, t, az, bx, Y(Math.min(zb, sc.level)), bz, bx, t, bz); }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); wg.computeVertexNormals(); m.add(new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x2f6066, roughness: .15, side: 2 }))); }
  return m;
}

/* ---------- the block ---------- */
const slab = new THREE.Group(); slab.scale.setScalar(S); const turner = new THREE.Group(); scene.add(turner); turner.add(slab);
const big = renderer.capabilities.maxTextureSize >= 8192 && innerWidth > 760 ? 3072 : 2048;
slab.add(ground(0, 0, W, H, (x, y) => inP(x, y) < 0, paint(0, 0, W, H, big, big * 2)), skirt(0, 0, W, H, FLOOR, true), mesh(sc.main, buildingMat(U), tint));
const deckMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9, side: 2 }); slab.add(mesh(sc.deck, deckMat, DECK));
{ const p = [], wt = sc.waterTris; for (let i = 0; i < wt.length; i += 3) { let [a, b, c] = wt.slice(i, i + 3); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) [b, c] = [c, b]; for (const [x, y] of [a, b, c]) p.push(X(x), Y(sc.level), Z(y)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const m = new THREE.MeshStandardMaterial({ color: 0x2b555c, roughness: .22, metalness: 0, envMap: ENV, envMapIntensity: .9 }); m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;uniform float uTime;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    vec2 q=vL.xz*.09; normal=normalize(normal+vec3(sin(q.x*1.7+q.y+uTime*.9+sin(q.y*.61+q.x*.23)*2.)+sin(q.y*1.13-q.x*.37-uTime*.7),0.,cos(q.x*.83-q.y*1.3+uTime*.8+sin(q.x*.41)*2.))*.028);`); };
  const w = new THREE.Mesh(g, m); w.receiveShadow = true; slab.add(w); }
const bm = brass({ color: 0xa88a5c, roughness: .42, envMapIntensity: 1.05 }), base = new THREE.MeshStandardMaterial({ color: 0x262c35, roughness: .5 });

/* ---------- the six pieces that come out ---------- */
const ico = new THREE.IcosahedronGeometry(1, 0); 
function woods(list, u) { const m = new THREE.InstancedMesh(ico, sway(new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .4 }), u, 5.5), list.length), o = new THREE.Object3D(), c = new THREE.Color(); list.forEach(([x, y, h], i) => { h /= 10; const r = Math.min(h * .42, 5.5) * (.85 + rnd() * .3); o.position.set(X(x), Y(at(x, y) + h * .52), Z(y)); o.scale.set(r, h * .5 * VE, r); o.rotation.y = rnd() * 6; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(.2 + rnd() * .07, .26 + rnd() * .12, .27 + rnd() * .11)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
const groves = pieces.map(() => []), rest = []; for (const t of sc.trees) (groves[inP(t[0], t[1])] || rest).push(t); slab.add(woods(rest, U));
const poleG = new THREE.CylinderGeometry(1.1, 1.1, 1, 8).translate(0, .5, 0), clothG = new THREE.PlaneGeometry(58, 30, 14, 5).translate(29, -15, 0);
const P = pieces.map((p, i) => {
  const u = uni(), half = p.s / 2, gz = Y(at(p.x, p.y)), pivot = new THREE.Vector3(X(p.x), gz, Z(p.y)), g = new THREE.Group(), inner = new THREE.Group(); inner.position.copy(pivot).negate(); g.add(inner); g.matrixAutoUpdate = true; scene.add(g);
  const r = [p.x - half, p.y - half, p.x + half, p.y + half], cv = p.id === 'cv', pal = cv ? tint.map(t => [t[0] * 1.02, t[1] * .84, t[2] * .5]) : tint;
  const body = mesh(p, buildingMat(u), pal), px = cv ? 2048 : 1024; const hinge = new THREE.Group(), lid = new THREE.Group(); hinge.position.set(pivot.x, gz, pivot.z - half); lid.position.copy(hinge.position).negate(); hinge.add(lid); inner.add(hinge); lid.add(ground(r[0], r[1], p.s, p.s, () => true, paint(r[0], r[1], p.s, p.s, px, px)), body, woods(groves[i], u)); if (p.deck) lid.add(mesh(p.deck, deckMat, DECK)); 
  let low = 0; for (let a = 0; a <= p.s; a += G) for (let b = 0; b <= p.s; b += G) low = Math.min(low, Y(at(r[0] + a, r[1] + b)) - gz); const rim = (gz + low - 9) / VE;   // the box is cut level; the strip of earth above the cut belongs to the lid
  lid.add(skirt(...r, rim)); inner.add(skirt(...r, DEEP, false, rim));
  { const crust = new THREE.Mesh(new THREE.BoxGeometry(p.s - 2, 7, p.s - 2), new THREE.MeshStandardMaterial({ color: 0x3a332c, roughness: 1 })); crust.position.set(pivot.x, gz + low - 5.5, pivot.z); lid.add(crust); }
  const tray = new THREE.Mesh(new THREE.BoxGeometry(p.s - .5, 9, p.s - .5), base); tray.position.set(pivot.x, Y(DEEP) - 4.5, pivot.z); tray.castShadow = true; inner.add(tray);
  for (let k = 0; k < 4; k++) { const a = new THREE.Group(); a.position.copy(tray.position); a.rotation.y = k * Math.PI / 2; const l = new THREE.Mesh(new THREE.PlaneGeometry(p.s * .8, 8), new THREE.MeshStandardMaterial({ map: plate(byId[p.id].title, { w: 2048, h: 2048 * 8 / (p.s * .8) | 0, size: 70, weight: 600, ink: '#ece4d2', shine: '#0000' }), transparent: true, roughness: .6 })); l.position.z = half + .1; a.add(l); inner.add(a); }
  // brass let into the ground round the cut: this is the part that comes out
  const q = [], ix = [], ring = []; for (let t = 0; t < p.s; t += G) ring.push([r[0] + t, r[1], 0, 1]); for (let t = 0; t < p.s; t += G) ring.push([r[2], r[1] + t, -1, 0]); for (let t = 0; t < p.s; t += G) ring.push([r[2] - t, r[3], 0, -1]); for (let t = 0; t < p.s; t += G) ring.push([r[0], r[3] - t, 1, 0]);
  ring.forEach(([x, y, dx, dy], k) => { const cx = k % (p.s / G) === 0, wd = cv ? 4 : 3; let ex = dx, ey = dy; if (cx) { ex = Math.sign(p.x - x); ey = Math.sign(p.y - y); } const z = Y(at(x, y)) + 1.2; q.push(X(x), z, Z(y), X(x + ex * wd), z, Z(y + ey * wd)); const n = (k + 1) % ring.length; ix.push(k * 2, n * 2, n * 2 + 1, k * 2, n * 2 + 1, k * 2 + 1); });
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); eg.setIndex(ix); eg.computeVertexNormals(); const em = brass({ side: 2, emissive: 0xffb545, emissiveIntensity: .12 }); lid.add(new THREE.Mesh(eg, em));
  // the hole it leaves
  slab.add(skirt(...r, DEEP - 6)); const fl = new THREE.Mesh(new THREE.PlaneGeometry(p.s, p.s).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a0f10, roughness: 1 })); fl.position.set(pivot.x, Y(DEEP - 6) + .5, pivot.z); fl.receiveShadow = true; slab.add(fl);
  // the flag
  const top = (() => { const a = body.geometry.attributes.position; let m = 0; for (let k = 0; k < a.count; k++) if (Math.abs(a.getX(k) - pivot.x) < 25 && Math.abs(a.getZ(k) - pivot.z) < 25) m = Math.max(m, a.getY(k)); return Math.max(m, gz); })();
  const flag = new THREE.Group(); flag.position.set(pivot.x, gz, pivot.z); const ph = top - gz + 95, pole = new THREE.Mesh(poleG, bm); pole.scale.y = ph; const cm = new THREE.MeshStandardMaterial({ color: cv ? 0xe0aa45 : 0xc23a2e, emissive: cv ? 0x7a4e10 : 0x7a1a12, side: 2, roughness: .8 }); cm.onBeforeCompile = s => { s.uniforms.uTime = u.uTime; s.uniforms.uLag = u.uLag; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uLag;').replace('#include <begin_vertex>', `vec3 transformed=position;float a=position.x/58.; transformed.z+=a*(${calm ? '0.' : '4.5*sin(a*7.-uTime*3.2)'}+uLag*160.*a); transformed.y-=a*a*5.;transformed.y*=1.-a*.45;`); };
  const cloth = new THREE.Mesh(clothG, cm); cloth.position.y = ph - 1; const finial = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), bm); finial.position.y = ph + 1; flag.add(pole, cloth, finial); lid.add(flag);
  // what the act may use: every real building on the block, its middle, size and height, and the road
  const raw = new Uint16Array(city, p.v[0], p.v[1] * 4), vb = Array.from({ length: p.v[1] }, (_, k) => raw[k * 4 + 3]), bb = new Map(), pos = body.geometry.attributes.position; vb.forEach((b, k) => { const q = bb.get(b) || [1e9, -1e9, 1e9, -1e9, -1e9]; bb.set(b, q); const X0 = pos.getX(k) - pivot.x, Z0 = pos.getZ(k) - pivot.z; q[0] = Math.min(q[0], X0); q[1] = Math.max(q[1], X0); q[2] = Math.min(q[2], Z0); q[3] = Math.max(q[3], Z0); q[4] = Math.max(q[4], pos.getY(k) - gz); });
  const blds = [...bb.values()].map(q => ({ x: (q[0] + q[1]) / 2, z: (q[2] + q[3]) / 2, w: q[1] - q[0], d: q[3] - q[2], h: q[4] })), roof = (x, z, rad = 0) => blds.reduce((m, b) => Math.abs(b.x - x) < b.w / 2 + rad && Math.abs(b.z - z) < b.d / 2 + rad ? Math.max(m, b.h) : m, 0);
  const road = (() => { let best = [], bl = 0; for (const l of sc.roads) { if (/foot|cycle|path|service/.test(l[0])) continue; let run = [], len = 0; for (let k = 0; k < l[2].length - 1; k++) { const [a, b] = [l[2][k], l[2][k + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let j = 0; j < n; j++) { const x = a[0] + (b[0] - a[0]) * j / n - p.x, z = p.y - (a[1] + (b[1] - a[1]) * j / n); if (Math.max(Math.abs(x), Math.abs(z)) < half - 6) { if (run.length) len += Math.hypot(x - run.at(-1)[0], z - run.at(-1)[1]); run.push([x, z]); if (len > bl) { bl = len; best = run.slice(); } } else { run = []; len = 0; } } } } return best.length > 2 ? best : [[-half + 10, 0], [0, 0], [half - 10, 0]]; })();
  const act = (acts[p.id] || (() => ({ g: new THREE.Group(), tick() {} })))({ id: p.id, low, under: low - 9.2, pivot, roads: sc.roads.map(l => [l[0], l[2].map(([x, y]) => [x - p.x, p.y - y])]), half, deep: gz + low - Y(DEEP), hinge, body, blds, roof, road, vb, srcs: sc.srcs, ground: (x, z) => Y(at(x + p.x, p.y - z)) - gz }); const stagey = new THREE.Group(); stagey.position.copy(pivot); stagey.position.y += low; stagey.add(act.g); stagey.visible = false; inner.add(stagey);
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(p.s, 70, p.s)); proxy.position.set(pivot.x, gz + 25, pivot.z); proxy.visible = false; inner.add(proxy);
  const tag = document.createElement('button'); tag.type = 'button'; tag.className = 'tag' + (cv ? ' cv' : ''); { const b = document.createElement('b'), s = document.createElement('span'); b.textContent = byId[p.id].title; s.textContent = byId[p.id].line; tag.append(b, s); } tag.onclick = () => on.pick(p.id); tag.onmouseenter = () => on.over(p.id); tag.onmouseleave = () => on.over(null); tag.onfocus = () => tag.matches(':focus-visible') && on.over(p.id); tag.onblur = () => on.over(null); tag.setAttribute('aria-label', `${byId[p.id].title}: ${byId[p.id].line}`); document.body.append(tag);
  return { act, stagey, hinge, k: 0, id: p.id, p, u, g, inner, pivot, proxy, tag, flag, ph, em, body, t: 0, up: 0, half };
});
const get1 = id => P.find(p => p.id === id);

/* ---------- things that move by themselves ---------- */
function track(pts) { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { L: s.at(-1), at(d, o) { let a = 0, b = s.length - 1; while (b - a > 1) { const m = a + b >> 1; s[m] > d ? b = m : a = m; } const k = (d - s[a]) / (s[b] - s[a] || 1), p = pts[a], q = pts[b]; o.x = p[0] + (q[0] - p[0]) * k; o.y = p[1] + (q[1] - p[1]) * k; o.z = p[2] == null ? sc.level : p[2] + (q[2] - p[2]) * k; o.r = Math.atan2(q[1] - p[1], q[0] - p[0]); return o; } }; }
function fleet(geo, mat, list) { const m = new THREE.InstancedMesh(geo, mat, list.length), c = new THREE.Color(); list.forEach((v, i) => m.setColorAt(i, c.set(v.c))); m.frustumCulled = false; slab.add(m); const o = new THREE.Object3D(), q = {};
  return (t, out) => { list.forEach((v, i) => { const L = v.t.L + v.pad * 2; let d = ((v.o + t * v.v) % L + L) % L - v.pad - v.back; const on = d > 0 && d < v.t.L; d = clamp(d, 0, v.t.L); v.t.at(d, q); const e = on ? clamp(Math.min(d, v.t.L - d) / 14, .001, 1) : .001, hid = out && Math.abs(q.x - out.p.x) < out.half + 6 && Math.abs(q.y - out.p.y) < out.half + 6; const n = v.side || 0; o.position.set(X(q.x - Math.sin(q.r) * n), Y(q.z) + v.lift, Z(q.y + Math.cos(q.r) * n)); o.rotation.y = q.r; o.scale.setScalar(hid ? .001 : e); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }; }
const TT = sc.trains.map(track), livery = ['#d8443a', '#e8d9c0', '#3f7fae', '#e08a35', '#d8443a'], cars = [], coaches = [], boats = [];
TT.forEach((t, k) => { const n = t.L > 1500 ? 2 : 1; for (let j = 0; j < n; j++) for (let c = 0; c < (t.L > 700 ? 6 : 3); c++) coaches.push({ t, o: j * (t.L + 240) / n + k * 137, v: (k % 2 ? 1 : -1) * 34, back: (k % 2 ? 1 : -1) * c * 21, pad: 120, lift: 5, c: livery[k % 5] }); });
sc.cars.map(track).forEach((t, k) => { const n = Math.max(1, t.L / 75 | 0); for (let j = 0; j < n; j++) { const f = rnd() < .5 ? 1 : -1; cars.push({ t, o: j * t.L / n + rnd() * 40, v: f * (13 + rnd() * 5), back: 0, pad: 0, side: -f * 2.6, lift: 2.6, c: ['#efe6d6', '#c23b2e', '#2f3437', '#d9a441', '#6f8a94', '#efe6d6'][rnd() * 6 | 0] }); } });
sc.boats.map(track).forEach(t => { for (let j = 0; j < 3; j++) boats.push({ t, o: j * t.L / 3, v: j % 2 ? 7 : -5, back: 0, pad: 20, side: j * 12 - 12, lift: 2, c: ['#efe6d6', '#8d2f28', '#efe6d6'][j] }); });
const glowC = new THREE.MeshStandardMaterial({ roughness: .5, emissive: 0xffd9a0, emissiveIntensity: 0 }), glowT = new THREE.MeshStandardMaterial({ roughness: .4, emissive: 0xffc070, emissiveIntensity: 0 });
const runners = [fleet(new THREE.BoxGeometry(8, 4, 4), glowC, cars), fleet(new THREE.BoxGeometry(19, 7, 6), glowT, coaches), fleet(new THREE.BoxGeometry(24, 5, 7), new THREE.MeshStandardMaterial({ roughness: .5 }), boats)];
return { stations: sc.stations.map(([name, , x, y]) => ({ name, at: new THREE.Vector3(X(x), Y(at(x, y)) + 60, Z(y)) })), turner, slab, P, U, S, W: W * S, H: H * S, base0: Y(FLOOR) * S, glowC, glowT, run: (t, out) => { for (const r of runners) r(t, out); } };
}
