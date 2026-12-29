// What both prototypes stand on: the table, the brass, the one strong side light.
import * as THREE from 'three';
export function rand(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function wood(base, dark, seed = 3, w = 1024, h = 1024, planks = 5) {
  const r = rand(seed);
  return canvas(w, h, g => {
    for (let p = 0; p < planks; p++) {
      const y0 = p * h / planks, ph = h / planks; g.save(); g.beginPath(); g.rect(0, y0, w, ph); g.clip();
      g.fillStyle = base; g.fillRect(0, y0, w, ph); g.fillStyle = `rgba(0,0,0,${r() * .22})`; g.fillRect(0, y0, w, ph);
      const cy = y0 + ph * r(), f1 = 1 + Math.floor(r() * 2), ph1 = r() * 6;
      for (let i = 0; i < 95; i++) {
        const o = (i - 47) * ph / 60; g.strokeStyle = dark; g.globalAlpha = .06 + r() * .26; g.lineWidth = .5 + r() * 2; g.beginPath();
        for (let x = 0; x <= w; x += 16) { const a = x / w * Math.PI * 2; g.lineTo(x, cy + o * (1 + .22 * Math.sin(a * f1 + ph1)) + 3 * Math.sin(a * 3 + ph1)); } g.stroke();
      }
      g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, y0, w, 1.6); g.restore();
    }
  });
}
export let ENV = null;
// what this browser gives an empty page: 60, 120, or 30 when a laptop is saving battery
const beat = await new Promise(done => { const a = []; let l = 0; const f = t => { if (l) a.push(t - l); l = t; a.length < 12 ? requestAnimationFrame(f) : done(a.sort((x, y) => x - y)[6] / 1000); }; requestAnimationFrame(f); setTimeout(() => done(1 / 60), 900); });
export function stage({ el, bg = 0x0b0908, table = 60, lightFrom = [-26, 24, 10], shadow = 24, fov = 20, planks = ['#3d2c20', '#120b07'], sharp = 1.75, least = 1 }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, sharp)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; el.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  const camera = new THREE.PerspectiveCamera(fov, 1, 1, 400);
  // reflections for the brass: a dark room with one window and one lamp
  const room = new THREE.Scene(); const pan = (c, i, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new THREE.Color(0x15110e); pan(0xffd9a8, 9, -8, 5, 3, 5, 5); pan(0x7f95b5, 1.6, 8, 4, -5, 7, 5); pan(0xffe9cf, 1.6, 0, 9, 0, 10, 10); pan(0xffc58a, 2.2, 3, 2, 9, 7, 4); pan(0xffc58a, 1.2, 9, 1, 3, 5, 4); pan(0xe0b080, .9, 0, 2, -9, 9, 4);
  pan(0xffc27a, 1.5, 1, -7, 3, 16, 16); const pm = new THREE.PMREMGenerator(renderer); scene.environment = ENV = pm.fromScene(room, .03).texture; scene.environmentIntensity = .55;
  const key = new THREE.DirectionalLight(0xffe0b8, 3.7); key.position.set(...lightFrom); key.castShadow = true;
  const small = matchMedia('(max-width:760px)').matches; key.shadow.mapSize.setScalar(small ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 110 });
  key.shadow.bias = -.0004; key.shadow.normalBias = .03; key.shadow.radius = 2.2; scene.add(key, key.target);
  const fill = new THREE.HemisphereLight(0xa9b8d0, 0x5a4431, .95); scene.add(fill);
  const wt = tex(planks ? wood(...planks, 8, 2048, 2048, 6) : canvas(4, 4, () => {})); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(2.4, 2.4);
  const top = new THREE.Mesh(new THREE.CircleGeometry(table, 96), new THREE.MeshStandardMaterial({ map: wt, roughness: .5, metalness: 0, transparent: true,
    alphaMap: tex(canvas(512, 512, g => { const q = g.createRadialGradient(256, 256, 60, 256, 256, 256); q.addColorStop(0, '#fff'); q.addColorStop(.45, '#aaa'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); }), false) }));
  top.rotation.x = -Math.PI / 2; top.receiveShadow = true; top.renderOrder = -5; scene.add(top);
  const fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', fit); fit();
  // if this machine cannot keep up, give up sharpness before smoothness
  let pr = renderer.getPixelRatio(), avg = beat, n = 0; const pace = dt => { avg += (dt - avg) * .04; if (++n > 90 && avg > Math.max(beat * 1.45, .021) && pr > least) { pr = Math.max(least, pr - .375); renderer.setPixelRatio(pr); n = 0; avg = beat; } };
  return { pace, THREE, renderer, scene, camera, key, fill, top };
}
export const brass = (o = {}) => new THREE.MeshStandardMaterial({ color: 0xc2934a, metalness: 1, roughness: .34, envMap: ENV, envMapIntensity: 1.5, ...o });
export function plate(text, { w = 1024, h = 160, size = 86, ink = '#2a1a08', bg = null, font = 'Oswald', spacing = 10, weight = 400, shine = 'rgba(255,240,200,.45)' } = {}) {
  return tex(canvas(w, h, g => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.font = `${weight} ${size}px ${font}`; g.letterSpacing = spacing + 'px'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const m = g.measureText(text).width, k = Math.min(1, w * .94 / m); g.translate(w / 2, h / 2); g.scale(k, k); g.fillStyle = shine; g.fillText(text, 0, 3); g.fillStyle = ink; g.fillText(text, 0, 0); }));
}
