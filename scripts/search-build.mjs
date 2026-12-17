import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';

// A static Astro redirect is an HTML refresh. Keep that fallback for preview
// servers and derive Cloudflare's HTTP rules from the same destinations.
export function* documents(dir, path = '/') {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink() || /confidential/i.test(entry.name)) continue;
    const file = join(dir, entry.name);
    if (entry.isDirectory()) yield* documents(file, path + entry.name + '/');
    if (entry.isFile() && entry.name === 'index.html') {
      yield [path, parseHTML(readFileSync(file, 'utf8')).document];
    }
  }
}

export function redirect(doc) {
  const refresh = doc.querySelector('meta[http-equiv="refresh"]')?.getAttribute('content');
  if (!refresh) return;
  const match = refresh.match(/^(\d+);\s*url=(\/[^/\s]\S*)$/i);
  if (!match) throw Error('Unsupported HTML redirect: ' + refresh);
  return { target: match[2], status: Number(match[1]) === 0 ? 301 : 302 };
}

// Ignore CSS, build IDs, analytics and the hidden half of the Home/About pair.
// Include the playground bundle because its interactive examples are the page.
export function fingerprint(doc) {
  const all = selector => [...doc.querySelectorAll(selector)];
  const fields = [
    doc.title, doc.querySelector('meta[name=description]')?.getAttribute('content'),
    ...all('script[type="application/ld+json"]').map(s => s.textContent),
    ...all('astro-island').map(el => el.getAttribute('component-url')),
  ];
  const body = doc.body.cloneNode(true);
  for (const node of body.querySelectorAll('script,style,svg,[hidden],template')) node.remove();
  fields.push(body.textContent.replace(/\s+/g, ' ').trim());
  for (const node of body.querySelectorAll('a[href],img[src]')) {
    fields.push(node.getAttribute('href') ?? node.getAttribute('src'), node.getAttribute('alt'));
  }
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}

const stateFile = 'sitemap-state.json';
async function previousState(site, local) {
  if (!process.env.GITHUB_ACTIONS && !process.env.SEO_DEPLOY) return local;
  // Only public paths, hashes and modification dates. Never send page contents.
  const response = await fetch(new URL(stateFile, site), { signal: AbortSignal.timeout(10000) });
  if (response.status === 404) return {}; // First deployment.
  if (!response.ok) throw Error('Cannot read previous sitemap state: ' + response.status);
  return response.json();
}

export function searchBuild(site) {
  const prior = new URL('../dist/' + stateFile, import.meta.url);
  const local = existsSync(prior) ? JSON.parse(readFileSync(prior, 'utf8')) : {};
  const state = {};
  async function finish({ dir }) {
    const dist = fileURLToPath(dir);
    const previous = await previousState(site, local);
    const now = new Date().toISOString();
    const rules = [];
    for (const [path, doc] of documents(dist)) {
      const rule = redirect(doc);
      if (rule) {
        for (const from of [path, path.slice(0, -1)]) rules.push(`${from} ${rule.target} ${rule.status}`);
        continue;
      }
      if (doc.querySelector('meta[name=robots][content*="noindex"]')) continue;
      const hash = fingerprint(doc);
      state[path] = { hash, date: previous[path]?.hash === hash ? previous[path].date : now };
    }
    writeFileSync(join(dist, '_redirects'), rules.join('\n') + '\n');
    writeFileSync(join(dist, stateFile), JSON.stringify(state));
  }
  return {
    integration: { name: 'search-build', hooks: { 'astro:build:done': finish } },
    serialize(item) {
      const entry = state[new URL(item.url).pathname];
      if (!entry) throw Error('Missing indexable HTML for ' + item.url);
      return { ...item, lastmod: entry.date };
    },
  };
}
