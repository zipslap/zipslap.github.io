// Explore freely, or be shown around: both are the same five pages, each with its own address.
import { PROJECTS } from './projects.js';
import { makeTable, upright } from './table.js';
const $ = q => document.querySelector(q), panel = $('#panel'), steps = $('.steps'), whole = $('#whole'), hint = $('#hint'), ids = PROJECTS.map(p => p.id), body = document.body.classList;
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), at = () => location.hash.slice(1);
const link = g => `<a class="btn" href="${e(g.href)}"${/^mailto|download|^\./.test(g.href) ? '' : ' target="_blank" rel="noopener"'}>${e(g.text)}${g.note ? `<small>${e(g.note)}</small>` : ''}</a>`;
const page = p => `<a class="shut" href="#map">Back to the map</a><h2 tabindex="-1">${e(p.title)}</h2><p class="kind">${e(p.kind)}. ${e(p.stack)}. ${e(p.status)}.</p><p class="lead">${e(p.is)}</p><div class="get">${p.get.map(link).join('')}</div><h3>What it does</h3><ul>${p.does.map(t => `<li>${e(t)}</li>`).join('')}</ul>${p.img ? `<img src="${p.img}" alt="${e(p.alt)}">` : ''}<h3>How it is made</h3><p>${e(p.how)}</p><h3>Good to know</h3><p>${e(p.know)}</p><p class="meta small">Map: ${e(CREDIT)}</p>`;
const CREDIT = document.querySelector('.credit').textContent;
await Promise.all(['400 20px Oswald', '600 20px Oswald', '400 20px Barlow', '600 20px Barlow'].map(f => document.fonts.load(f)));
const touch = matchMedia('(pointer:coarse)').matches;
// no 3D here, or the graphics card gave up: the same projects as a plain list
const plain = () => location.replace('projects.html?still' + (ids.includes(at()) ? '#' + at() : ''));
let table; try { table = await makeTable({ el: $('#view'), pick: id => location.hash = id, away: () => location.hash = 'map', changed: () => tidy(),
  region: () => { const open = !panel.hidden; return upright() ? open ? { cx: .5, cy: .28, w: 1, h: .42 } : { cx: .5, cy: .65, w: 1, h: .56 } : open ? { cx: .29, cy: .49, w: .58, h: .84 } : innerWidth < 1200 ? { cx: .57, cy: .6, w: .94, h: .8 } : { cx: .565, cy: .535, w: 1, h: .89 }; } }); } catch (err) { console.error(err); plain(); await new Promise(() => {}); }
table.renderer.domElement.addEventListener('webglcontextlost', () => document.hidden ? addEventListener('visibilitychange', () => location.reload(), { once: true }) : plain());
function tidy() { const z = table?.zoomed && !table.held; body.toggle('leaning', !!z); whole.hidden = !table?.moved; hint.textContent = z ? (touch ? 'Tap a spot to go there. Drag to turn.' : 'Click a spot to go there. Drag to turn.') : touch ? 'Drag to turn. Tap the map to lean in.' : 'Drag to turn the map. Scroll or click to lean in.'; }
let first = true, keys = false; addEventListener('keydown', () => keys = true, true); addEventListener('pointerdown', () => keys = false, true);
function route() {
  const old = { projects: 'projects.html', cv: 'about.html#cv', about: 'about.html', contact: 'about.html#contact' }[at()]; if (old) return location.replace(old);
  const id = at(), i = ids.indexOf(id), html = i >= 0 ? page(PROJECTS[i]) : '';
  panel.hidden = true; panel.innerHTML = html; void panel.offsetWidth; panel.hidden = !html; panel.scrollTop = 0; body.toggle('open', !!html); body.toggle('reading', i >= 0);
  if (i >= 0) { const b = PROJECTS[i - 1], n = PROJECTS[i + 1]; steps.innerHTML = `${b ? `<a href="#${b.id}">Previous</a>` : ''}<span>${i + 1} of ${ids.length}</span>${n ? `<a href="#${n.id}">Next: ${e(n.title)}</a>` : '<a href="about.html">Next: about me</a>'}`; table.lift(id); } else { const was = table.held; table.back(); table.raise(null); if (was && keys) { const tag = table.P.find(p => p.id === was).tag; let n = 0; const back = () => { if (table.held || document.activeElement === tag || ++n > 30) return; tag.focus(); setTimeout(back, 200); }; back(); } }
  document.title = i >= 0 ? `${PROJECTS[i].title}, Riccardo Ragni` : 'Riccardo Ragni'; if (html && !first) panel.querySelector('h2').focus({ preventScroll: true }); first = false; tidy();
}
whole.onclick = () => table.whole(); addEventListener('hashchange', route);
addEventListener('keydown', k => { if (k.metaKey || k.ctrlKey || k.altKey) return; if (k.key === 'r' && !table.held) table.whole(); const i = ids.indexOf(at()); if (k.key === 'Escape') at() && at() !== 'map' ? location.hash = 'map' : table.whole(); if (i >= 0 && k.key === 'ArrowRight' && ids[i + 1]) location.hash = ids[i + 1]; if (i > 0 && k.key === 'ArrowLeft') location.hash = ids[i - 1]; });
route();
