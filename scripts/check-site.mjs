// Verify the actual production files before Wrangler can upload them.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';

const read = file => readFileSync(file, 'utf8');
const origin = parseEnv(read('.env.production')).SITE_URL;
assert(origin && new URL(origin).origin === origin && origin.startsWith('https://'));
assert(read('wrangler.jsonc').includes(`"pattern": "${new URL(origin).host}"`), 'Check the Worker domain');
const robots = read('dist/robots.txt');
assert(!robots.includes('Disallow: /') && robots.includes(`Sitemap: ${origin}/sitemap-index.xml`));
const urls = file => Array.from(read(file).matchAll(/<loc>(.*?)<\/loc>/g), m => m[1]);
const pages = urls('dist/sitemap-index.xml').flatMap(url => {
  assert.equal(new URL(url).origin, origin);
  return urls('dist' + new URL(url).pathname);
});
for (const path of ['/', '/work/', '/about/', '/work/linear-algebra/']) {
  assert(pages.includes(origin + path), 'Missing sitemap entry ' + path);
}
assert(!pages.includes(origin + '/blog/'), 'The writing index redirects to Work');
const projects = JSON.parse(read('src/data/work.json'));
for (const { article } of projects) {
  if (!article) continue;
  const path = '/blog/' + article + '/';
  const page = read('dist' + path + 'index.html');
  assert(read('dist/work/index.html').includes('href="' + path + '"'), 'Missing article link ' + path);
  assert.equal(pages.includes(origin + path), !page.includes('name="robots" content="noindex"'));
}
for (const url of pages) {
  const { pathname } = new URL(url);
  assert.equal(new URL(url).origin, origin);
  const html = read('dist' + pathname + 'index.html');
  assert(html.includes(`rel="canonical" href="${url}"`), 'Wrong canonical on ' + url);
  assert(!html.includes('noindex') && /<title>.+<\/title>/.test(html), 'Check indexing on ' + url);
  assert(/name="description" content="[^"]+"/.test(html), 'Missing description on ' + url);
  const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert(image && new URL(image).origin === origin && existsSync('dist' + new URL(image).pathname), 'Missing social image on ' + url);
  for (const [,path] of html.matchAll(/(?:href|src)="(\/[^/"][^"]*)"/g)) {
    const file = 'dist' + new URL(path, origin).pathname;
    assert(existsSync(file.endsWith('/') ? file + 'index.html' : file), 'Broken link ' + path + ' on ' + url);
  }
}
console.log(`Verified ${pages.length} production URLs on ${origin}`);
