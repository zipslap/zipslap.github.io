// The five projects with no 3D: quick to skim, and what people see if the map cannot run.
import { PROJECTS } from './projects.js';
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), still = new URLSearchParams(location.search).has('still');
const link = (g, i) => `<a class="btn${i ? ' quiet' : ''}" href="${e(g.href)}"${/^mailto|download\/|^\./.test(g.href) ? '' : ' target="_blank" rel="noopener"'}>${e(g.text)}</a>`;
const row = p => `<article class="proj" id="${p.id}"><div><h2>${e(p.title)}</h2><p class="kind">${e(p.kind)}</p></div><div><p class="lead">${e(p.is)}</p><p class="meta">Made with ${e(p.stack)}. ${e(p.status)}.</p>
<details><summary>What it does and how it is made</summary><ul>${p.does.map(t => `<li>${e(t)}</li>`).join('')}</ul><p>${e(p.how)}</p><p>${e(p.know)}</p></details></div>
<div class="acts">${[p.get[0], ...p.get.filter(g => g.text === 'Source code')].map(link).join('')}${still ? '' : `<a href="./#${p.id}">See it on the map</a>`}</div></article>`;
document.querySelector('main').innerHTML = `${still ? `<figure class="still"><img src="img/map.jpg" alt="The model of west London with a flag for each project"><figcaption>The 3D map could not run in this browser, so here is a picture of it. Everything is listed below. <a href="./">Try the map again</a></figcaption></figure>` : ''}<h1 class="title">Projects</h1>${PROJECTS.map(row).join('')}<p class="meta small">${still ? 'Map: © OpenStreetMap contributors (ODbL). Environment Agency LIDAR, OGL v3.' : ''}</p>`;
const go = () => { const p = location.hash && document.getElementById(location.hash.slice(1)); if (p) { p.querySelector('details').open = true; p.scrollIntoView(); } }; go(); addEventListener('hashchange', go);
