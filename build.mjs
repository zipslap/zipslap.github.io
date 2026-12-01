#!/usr/bin/env node
// Builds writing/*.html and the writing index from content/*.md.
// No dependencies, no network. Run: node build.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CONTENT = join(ROOT, 'content');
const OUT = join(ROOT, 'writing');
mkdirSync(OUT, { recursive: true });

const KINDS = { blog: 'Blog', diary: 'Diary', essay: 'Essay', presentation: 'Presentation', note: 'Note' };

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- front matter ---------- */
function parse(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const meta = {};
  let body = raw;
  if (m) {
    body = raw.slice(m[0].length);
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
      if (!kv) continue;
      let v = kv[2].trim().replace(/^["'](.*)["']$/, '$1');
      meta[kv[1]] = v;
    }
  }
  return { meta, body };
}

/* ---------- minimal markdown ---------- */
function inline(t) {
  let s = esc(t);
  s = s.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img src="${u}" alt="${a}">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => `<a href="${u}">${a}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/(^|[\s(])_([^_\n]+)_/g, '$1<em>$2</em>');
  s = s.replace(/ {2,}$/gm, '<br>');
  return s;
}
function md(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    // fenced code
    if (/^```/.test(line)) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    // heading
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { const n = h[1].length; out.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }
    // hr
    if (/^(---|\*\*\*|___)\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    // blockquote
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${md(buf.join('\n'))}</blockquote>`);
      continue;
    }
    // lists
    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        let txt = lines[i++].replace(/^\s*([-*+]|\d+\.)\s+/, '');
        while (i < lines.length && lines[i].trim() && !/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) && !/^(#{1,4})\s/.test(lines[i])) {
          txt += ' ' + lines[i++].trim();
        }
        items.push(`<li>${inline(txt)}</li>`);
      }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    // paragraph
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4})\s|^```|^>\s?|^\s*([-*+]|\d+\.)\s+|^(---|\*\*\*|___)\s*$/.test(lines[i])) {
      buf.push(lines[i++]);
    }
    out.push(`<p>${inline(buf.join('\n'))}</p>`);
  }
  return out.join('\n');
}

/* ---------- shared chrome ---------- */
const head = (title, desc, rel, extra = '') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<link rel="stylesheet" href="${rel}style.css">
${extra}</head>
<body>
<header class="site-head"><div class="wrap">
  <a class="brand" href="${rel}index.html">Riccardo Ragni</a>
  <nav class="main">
    <a href="${rel}index.html#work">Work</a>
    <a href="${rel}index.html#health">Public health</a>
    <a href="${rel}writing.html">Writing</a>
    <a href="${rel}index.html#contact">Contact</a>
  </nav>
</div></header>
`;

const foot = rel => `<footer class="site-foot"><div class="wrap">
  <div class="social">
    <a href="mailto:riccardoragni05@gmail.com">Email</a>
    <a href="https://github.com/zipslap">GitHub</a>
    <a href="LINKEDIN_URL">LinkedIn</a>
  </div>
  <div class="copy">© ${new Date().getFullYear()} Riccardo Ragni</div>
</div></footer>
</body>
</html>
`;

/* ---------- collect posts ---------- */
const files = readdirSync(CONTENT).filter(f => f.endsWith('.md'));
const posts = files.map(f => {
  const { meta, body } = parse(readFileSync(join(CONTENT, f), 'utf8'));
  const slug = meta.slug || f.replace(/\.md$/, '');
  return {
    slug,
    title: meta.title || slug,
    date: meta.date || '',
    kind: (meta.kind || 'blog').toLowerCase(),
    summary: meta.summary || '',
    draft: String(meta.draft || '').toLowerCase() === 'true',
    body
  };
}).filter(p => !p.draft)
  .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

const pretty = d => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

/* ---------- post pages ---------- */
for (const p of posts) {
  const html = head(`${p.title} — Riccardo Ragni`, p.summary, '../')
    + `<main class="wrap post">
  <article>
    <div class="post-head">
      <div class="entry-top"><span class="kind">${esc(KINDS[p.kind] || p.kind)}</span>${p.date ? `<time datetime="${esc(p.date)}">${esc(pretty(p.date))}</time>` : ''}</div>
      <h1>${esc(p.title)}</h1>
      ${p.summary ? `<p class="lede" style="color:var(--ink-soft);margin:0">${esc(p.summary)}</p>` : ''}
    </div>
    <div class="post-body">
${md(p.body)}
    </div>
  </article>
  <p class="more"><a href="../writing.html">← All writing</a></p>
</main>
` + foot('../');
  writeFileSync(join(OUT, `${p.slug}.html`), html);
}

/* ---------- entry list markup ---------- */
const entryList = (list, showKind = true) => `<ul class="entries">
${list.map(p => `  <li>
    <div class="entry-top">
      <h3><a href="writing/${p.slug}.html">${esc(p.title)}</a></h3>
      ${showKind ? `<span class="kind">${esc(KINDS[p.kind] || p.kind)}</span>` : ''}
      ${p.date ? `<time datetime="${esc(p.date)}">${esc(pretty(p.date))}</time>` : ''}
    </div>
    ${p.summary ? `<p>${esc(p.summary)}</p>` : ''}
  </li>`).join('\n')}
</ul>`;

/* ---------- writing.html ---------- */
const byKind = ['essay', 'blog', 'diary', 'presentation', 'note']
  .map(k => [k, posts.filter(p => p.kind === k)])
  .filter(([, l]) => l.length);

writeFileSync(join(ROOT, 'writing.html'), head('Writing — Riccardo Ragni',
  'Essays, blog posts, diary entries and presentations by Riccardo Ragni.', '')
  + `<main class="wrap">
  <section style="padding-top:64px">
    <h1 style="font-size:clamp(30px,5vw,40px);margin:0 0 12px;letter-spacing:-.02em;font-weight:600">Writing</h1>
    <p class="sec-note" style="margin:0 0 8px">Essays and public-health work, posts about what I'm building, and a working diary.</p>
  </section>
${byKind.map(([k, l]) => `  <section>
    <h2 class="sec">${esc(KINDS[k] || k)}</h2>
    ${entryList(l, false)}
  </section>`).join('\n')}
</main>
` + foot(''));

/* ---------- inject latest into index.html ---------- */
const idxPath = join(ROOT, 'index.html');
let idx = readFileSync(idxPath, 'utf8');
const block = entryList(posts.slice(0, 3));
idx = idx.replace(/<!--WRITING:START-->[\s\S]*?<!--WRITING:END-->/,
  `<!--WRITING:START-->\n${block}\n<!--WRITING:END-->`);
writeFileSync(idxPath, idx);

console.log(`built ${posts.length} entr${posts.length === 1 ? 'y' : 'ies'} → writing/, writing.html, index.html`);
