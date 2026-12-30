// Check the actual production files before Wrangler uploads them.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { SITE } from '../src/data/site.js';
import { documents, fingerprint, redirect } from './search-build.mjs';

const read = file => readFileSync(file, 'utf8');
const origin = parseEnv(read('.env.production')).SITE_URL;
assert(origin && new URL(origin).origin === origin && origin.startsWith('https://'));
assert(read('wrangler.jsonc').includes(`"pattern": "${new URL(origin).host}"`), 'Check the Worker domain');
const robots = read('dist/robots.txt');
assert(!robots.includes('Disallow: /') && robots.includes(`Sitemap: ${origin}/sitemap-index.xml`));
const docs = new Map(documents('dist'));
const state = JSON.parse(read('dist/sitemap-state.json'));
const pages = new Set();
const titles = new Set();
const descriptions = new Set();

function localPath(url) {
  const { pathname, origin: host } = new URL(url);
  assert.equal(host, origin, 'Unexpected origin: ' + url);
  assert(!/confidential/i.test(decodeURIComponent(pathname)), 'Invalid path');
  return pathname;
}

for (const [, sitemap] of read('dist/sitemap-index.xml').matchAll(/<loc>(.*?)<\/loc>/g)) {
  const xml = read('dist' + localPath(sitemap));
  for (const [, block] of xml.matchAll(/<url>(.*?)<\/url>/gs)) {
    const url = block.match(/<loc>(.*?)<\/loc>/)?.[1];
    const path = localPath(url);
    assert.equal(url, origin + path);
    assert(!pages.has(path) && docs.has(path), 'Duplicate or missing page ' + path);
    pages.add(path);
    const date = block.match(/<lastmod>(.*?)<\/lastmod>/)?.[1];
    assert(Date.parse(date) <= Date.now() && date === state[path]?.date, 'Invalid lastmod ' + path);
  }
}
assert.deepEqual(pages, new Set(Object.keys(state)), 'Sitemap and public page list disagree');
for (const path of ['/', '/work/', '/about/', '/bookshelf/', '/work/linear-algebra/']) {
  assert(pages.has(path), 'Missing sitemap entry ' + path);
}

const rules = new Map();
for (const line of read('dist/_redirects').trim().split('\n')) {
  const [from, target, status] = line.split(' ');
  assert(!rules.has(from), 'Duplicate redirect ' + from);
  rules.set(from, { target, status: Number(status) });
}
function destination(href, base) {
  const url = new URL(href, origin + base);
  if (url.origin !== origin) return;
  const path = localPath(url);
  const target = docs.get(path);
  assert(!rules.has(path), 'Redirect chain or indirect link: ' + base + ' → ' + href);
  assert(target || existsSync('dist' + path), 'Broken link: ' + base + ' → ' + href);
  if (url.hash && target) {
    const id = decodeURIComponent(url.hash.slice(1));
    const star = path === '/' && id.startsWith('star-') && target.getElementById('point-' + id.slice(5));
    assert(star || target.getElementById(id), 'Missing fragment ' + href);
  }
}
for (const [from, rule] of rules) {
  const source = docs.get(from.endsWith('/') ? from : from + '/');
  assert(source && !pages.has(from), 'Invalid redirect source ' + from);
  assert.deepEqual(rule, redirect(source), 'Incorrect Cloudflare redirect ' + from);
  destination(rule.target, from);
  assert(pages.has(new URL(rule.target, origin).pathname), 'Redirect must end at an indexable page ' + from);
}
assert.deepEqual(rules.get('/lab/'), { target: '/work/linear-algebra/', status: 301 });
assert.deepEqual(rules.get('/blog/'), { target: '/work/', status: 302 });

assert.deepEqual(rules.get('/work/hyper/'), { target: '/work/#hyper', status: 301 });
const hyperPaper = 'https://arxiv.org/pdf/2504.05349';
assert.deepEqual([...docs.get('/work/').querySelectorAll('#hyper a')].map(a => a.getAttribute('href')), [hyperPaper]);
assert.equal(docs.get('/').querySelector('[data-key="hyper"] .star-link')?.getAttribute('href'), hyperPaper);

const drafts = new Set();
for (const { key, article, story, href, paper, link, when, role } of JSON.parse(read('src/data/work.json'))) {
  const row = docs.get('/work/').getElementById(key);
  assert(row, 'Missing Work entry ' + key);
  const resource = href ?? link?.url ?? (paper && existsSync('dist' + paper) ? paper : undefined);
  const path = article ? `/blog/${article}/` : story ? `/work/${key}/` : undefined;
  if (when) {
    assert.equal(row.querySelector('.meta-column .role')?.textContent, role);
    assert.equal(row.querySelector('.meta-column .date')?.textContent, when);
  }
  assert.equal(row.querySelectorAll('a').length, Number(!!resource) + Number(!!path), 'Unexpected link count for ' + key);
  assert.equal(row.querySelector('.actions a.primary')?.getAttribute('href'), resource ?? path, 'Wrong primary link for ' + key);
  assert.equal(row.querySelector('a.resource')?.getAttribute('href'), resource, 'Wrong resource link for ' + key);
  assert.equal(row.querySelector('a.article')?.getAttribute('href'), path, 'Wrong story link for ' + key);
  if (story) assert(pages.has(path), 'Missing project ' + key);
  if (!article) continue;
  const articlePage = docs.get(path);
  const draft = articlePage?.querySelector('.bl-meta')?.textContent === 'Article in progress';
  if (draft) drafts.add(path);
  const back = articlePage?.querySelectorAll(`a.back-link[href="/work/#${key}"]`);
  assert.equal(back?.length, draft ? 1 : 2, 'Missing return link to Work on ' + path);
  assert.equal(!!articlePage?.querySelector('.bl-art'), !draft, 'Unexpected article visibility on ' + path);
}
for (const [path, doc] of docs) {
  if (redirect(doc)) {
    assert(rules.has(path) && rules.has(path.slice(0, -1)), 'Missing redirect ' + path);
    continue;
  }
  const excluded = !!doc.querySelector('meta[name=robots][content*="noindex" i]');
  assert.equal(excluded, drafts.has(path), 'Wrong indexing policy ' + path);
  assert.equal(pages.has(path), !excluded, 'Wrong sitemap inclusion ' + path);
  if (excluded) continue;
  const url = origin + path;
  function one(selector, attr) {
    const matches = doc.querySelectorAll(selector);
    assert.equal(matches.length, 1, 'Expected one ' + selector + ' on ' + path);
    const value = (attr ? matches[0].getAttribute(attr) : matches[0].textContent)?.trim();
    assert(value, 'Empty ' + selector + ' on ' + path);
    return value;
  }
  for (const [key, seen] of [['title', titles], ['description', descriptions]]) {
    const value = key === 'title' ? one('title') : one('meta[name=description]', 'content');
    assert(!seen.has(value), 'Duplicate ' + key + ' on ' + path);
    seen.add(value);
    assert.equal(one(`meta[property="og:${key}"]`, 'content'), value);
  }
  assert.equal(one('link[rel=canonical]', 'href'), url);
  assert.equal(one('meta[property="og:url"]', 'content'), url);
  assert.equal(one('meta[property="og:site_name"]', 'content'), SITE.fullName);
  assert(existsSync('dist' + localPath(one('meta[property="og:image"]', 'content'))), 'Missing social image ' + path);
  assert(!/lorem\s+ipsum|TODO:\s|\[insert (?:text|copy) here\]/i.test(doc.body.textContent), 'Placeholder text ' + path);
  for (const el of doc.querySelectorAll('[href],[src]')) {
    destination(el.getAttribute('href') ?? el.getAttribute('src'), path);
  }

  const raw = one('script[type="application/ld+json"]');
  let data;
  try { data = JSON.parse(raw); }
  catch (error) { throw new Error('Invalid JSON-LD on ' + path, {cause: error}); }
  assert.equal(data['@context'], 'https://schema.org');
  const graph = data['@graph'] ?? [data];
  const entity = graph.find(node => node.url === url);
  const type = { '/': 'WebSite', '/about/': 'ProfilePage', '/work/': 'CollectionPage', '/bookshelf/': 'CollectionPage',
    '/work/linear-algebra/': 'WebApplication' }[path] ?? (path.startsWith('/blog/') ? 'BlogPosting' : 'WebPage');
  assert.equal(entity?.['@type'], type, 'Missing ' + type + ' on ' + path);
  const author = path === '/' ? graph.find(node => node['@type'] === 'Person') :
    path === '/about/' ? entity.mainEntity : entity.author;
  assert.equal(author?.['@id'], origin + '/#person', 'Invalid author on ' + path);
  assert.equal(author.name, SITE.fullName);
  if (path === '/') assert.equal(entity.name, SITE.fullName);
  if (path === '/work/' || path === '/bookshelf/') {
    assert.equal(entity.mainEntity['@type'], 'ItemList');
    entity.mainEntity.itemListElement.forEach((entry, i) => {
      assert.equal(entry.position, i + 1);
      if (entry.url) destination(entry.url, path);
    });
  }
  if (path === '/bookshelf/') {
    const links = [...doc.querySelectorAll('.library li a')];
    const spines = [...doc.querySelectorAll('.stack a')];
    assert.equal(new Set(links.map(link => link.id)).size, links.length, 'Duplicate book ID');
    assert.deepEqual(spines.map(a => a.getAttribute('href')), links.map(a => '#' + a.id));
    assert.deepEqual(links.map(a => a.getAttribute('href')), entity.mainEntity.itemListElement.map(entry => entry.item.url));
    assert(links.every(link => link.getAttribute('target') === '_blank'), 'Book links should open separately');
  }
  if (path.startsWith('/work/') && path !== '/work/') {
    const trail = graph.find(item => item['@type'] === 'BreadcrumbList')?.itemListElement;
    assert.deepEqual(trail?.map(item => [item.position, item.item]), [[1, origin + '/work/'], [2, url]]);
  }
  if (path === '/work/linear-algebra/') {
    const guide = doc.getElementById('matrix-guide')?.parentElement;
    assert(guide && !guide.closest('astro-island,template,noscript,[hidden]'), 'Playground guide must survive hydration');
    const article = '/blog/linear-algebra-playground/';
    assert.equal(!!guide.querySelector(`a[href="${article}"]`), !drafts.has(article), 'Only link the published playground article');
    for (const href of [SITE.profiles.X, SITE.profiles.YouTube, '/work/', graph.find(item => item['@type'] === 'WebApplication').codeRepository]) {
      assert(guide.querySelector(`a[href="${href}"]`), 'Missing playground link to ' + href);
    }
  }
  assert.equal(state[path].hash, fingerprint(doc), 'Outdated sitemap ' + path);
}
console.log(`Verified ${pages.size} production URLs, ${rules.size} HTTP redirects and ${drafts.size} unpublished article(s) on ${origin}`);
