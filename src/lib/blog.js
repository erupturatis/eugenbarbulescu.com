import sky from '../data/sky.json';
import { esc } from './work.js';
import { parse } from 'yaml';

/* each file: a --- frontmatter --- block, then the post in Markdown */
const files = import.meta.glob('../content/blog/*.md', { query: '?raw', import: 'default', eager: true });
const split = src => { const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/); return m ? { frontmatter: parse(m[1]), body: m[2] } : { frontmatter: {}, body: src }; };
const MON = {Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
const when = d => { const [day, mon, yr] = String(d).split(' '); return new Date(Date.UTC(+yr, MON[mon], +day)); };

export const POSTS = Object.entries(files).map(([path, src]) => {
  const f = split(src), fm = f.frontmatter, slug = path.split('/').pop().replace(/\.md$/, '');
  // Opt in per post. Old drafts have no publication flag and stay private.
  if (fm.published !== true) return null;
  if (!f.body.trim()) throw new Error("Cannot publish an empty post: " + slug);
  const d = when(fm.date);
  if (!Number.isFinite(d.getTime()) || d.getUTCDate() !== Number(fm.date.split(' ')[0])) {
    throw new Error('Provide a publication date like "15 Dec 2026" in ' + slug);
  }
  return { slug, title: fm.title, date: fm.date, iso: d.toISOString().slice(0, 10), year: d.getUTCFullYear(),
    tags: fm.tags || [], kind: fm.star === 'big' ? 'big' : fm.star === 'lesson' ? 'lesson' : '',
    ex: fm.excerpt, conn: fm.connected || [], raw: f.body };
}).filter(Boolean).sort((a, b) => b.iso.localeCompare(a.iso) || a.slug.localeCompare(b.slug));

export const TAGS = ['All', ...new Set(POSTS.flatMap(p => p.tags))];

/* the list on /blog */
export function postList(){
  let last = null;
  return POSTS.map(p => {
    const yr = p.year !== last ? `<li class="bl-yr" data-y="${p.year}" aria-hidden="true">${p.year}</li>` : ''; last = p.year;
    const cls = p.kind === 'big' ? ' bl-big' : p.kind === 'lesson' ? ' bl-blue' : '';
    return yr + `<li class="bl-li" data-y="${p.year}" data-tags="${esc(p.tags.join('|'))}"><a class="bl-e hl${cls}" href="/blog/${esc(p.slug)}/">
<span class="bl-s" aria-hidden="true"></span><span class="mono">${esc(p.date)}</span>
<h2>${esc(p.title)}</h2><p>${esc(p.ex)}</p><span class="bl-tags">${p.tags.map(esc).join('<span aria-hidden="true">·</span>')}</span></a></li>`;
  }).join('');
}

/* inline Markdown: links, **bold**, *italic*, `code`. Plain text comes out exactly as written. */
function inline(t){
  let s = esc(t);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, txt, url) => `<a href="${url}">${txt}</a>`);
  return s;
}

/* Markdown body → the demo's blocks:
   paragraph (a trailing ^[note] becomes a numbered side note), ## heading, > quote,
   ![text](src "caption") figure (src "#" = placeholder box), ``` code ``` with a Copy button */
export function renderBody(raw){
  const out = []; let notes = 0;
  /* split into blocks on blank lines, keeping fenced code blocks whole */
  const parts = []; let cur = [], fence = false;
  for (const line of raw.replace(/\r/g, '').split('\n')){
    if (line.trim().startsWith('```')){ fence = !fence; cur.push(line); if (!fence){ parts.push(cur.join('\n')); cur = []; } continue; }
    if (!fence && !line.trim()){ if (cur.length){ parts.push(cur.join('\n')); cur = []; } continue; }
    cur.push(line);
  }
  if (cur.length) parts.push(cur.join('\n'));
  for (let b of parts){
    b = b.trim(); if (!b) continue;
    let m;
    if ((m = b.match(/^```[^\n]*\n([\s\S]*?)\n```$/))){
      out.push(`<div class="bl-code"><pre><code>${esc(m[1])}</code></pre><button type="button" data-copy>Copy</button></div>`);
    } else if ((m = b.match(/^##\s+(.+)$/))){
      out.push(`<h2>${inline(m[1])}</h2>`);
    } else if ((m = b.match(/^>\s?([\s\S]+)$/))){
      out.push(`<blockquote class="bl-q"><span class="star" aria-hidden="true"></span><span>${inline(m[1].replace(/\n>\s?/g, ' '))}</span></blockquote>`);
    } else if ((m = b.match(/^!\[([^\]]*)\]\((\S+)(?:\s+"([^"]*)")?\)$/))){
      const [, alt, src, cap] = m;
      const media = src === '#' ? `<div>${esc(alt)}</div>` : `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy">`;
      out.push(`<figure class="bl-fig">${media}<figcaption>${esc(cap || '')}</figcaption></figure>`);
    } else {
      const t = b.replace(/\n/g, ' ');
      const nm = t.match(/^([\s\S]*?)\s*\^\[([\s\S]+)\]$/);
      if (nm){ notes++;
        out.push(`<p>${inline(nm[1])}<sup>${notes}</sup></p><p class="bl-note"><b>${notes}</b><span>${inline(nm[2])}</span></p>`);
      } else out.push(`<p>${inline(t)}</p>`);
    }
  }
  return out.join('');
}

export function postParts(slug){
  const i = Math.max(0, POSTS.findIndex(p => p.slug === slug)), p = POSTS[i];
  const prev = POSTS[i + 1], next = POSTS[i - 1];
  return {
    p,
    body: renderBody(p.raw),
    conn: p.conn.map(key => {
      const star = sky.stars[key];
      if (!star) throw new Error(`Unknown star "${key}" in ${slug}`);
      return `<li><a href="/#star-${esc(key)}"><span class="bl-sm ${star.col === 'b' ? 'b' : ''}" aria-hidden="true"></span>${esc(star.lab)}<span class="mono">${esc(star.date)}</span></a></li>`;
    }).join(''),
    pn: (prev ? `<a href="/blog/${esc(prev.slug)}/"><span class="mono">← Older</span>${esc(prev.title)}</a>` : '<span></span>') +
        (next ? `<a href="/blog/${esc(next.slug)}/"><span class="mono">Newer →</span>${esc(next.title)}</a>` : '')
  };
}
