// @ts-check
import { defineConfig } from 'astro/config';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { searchBuild } from './scripts/search-build.mjs';

// The website consumes the package entry. Only development needs the source path for watching.
const playground = fileURLToPath(new URL('../linear-algebra-playground/src/', import.meta.url));
if (!existsSync(playground)) {
  throw new Error('Clone linear-algebra-playground beside this repository, then follow “Run it on your computer” in README.md.');
}
// Setting SITE_URL='' explicitly produces a non-indexable preview build.
const SITE = (process.env.SITE_URL ?? (process.env.NODE_ENV === 'production'
  ? loadEnv('production', process.cwd(), 'SITE_URL').SITE_URL
  : undefined)) || undefined;
const redirects = {
  '/lab/': '/work/linear-algebra/',
  '/work/hyper/': '/work/#hyper',
  '/work/msft/': '/work/#msft',
  '/work/analog/': '/work/#analog',
  '/work/navi/': '/work/#navi',
};
function includePage(url) {
  const { pathname } = new URL(url);
  if (pathname === '/blog/' || pathname in redirects || pathname.startsWith('/story/')) return false;
  // Astro writes the HTML before the sitemap. Follow each article's indexing flag.
  if (pathname.startsWith('/blog/')) {
    const file = new URL(`./dist${pathname}index.html`, import.meta.url);
    return !readFileSync(file, 'utf8').includes('name="robots" content="noindex"');
  }
  return true;
}
const search = SITE && searchBuild(SITE);
export default defineConfig({
  site: SITE,
  vite: {
    resolve: { dedupe: ['react', 'react-dom', 'lucide-react', 'katex'] },
    server: {
      fs: { allow: ['.', playground] },
      // Native watch events can miss edits in a sibling repository on macOS.
      watch: { usePolling: true, interval: 400 },
    },
    plugins: [{
      name: 'watch-local-playground',
      configureServer(server) { server.watcher.add(playground); },
    }],
  },
  trailingSlash: 'always',
  redirects,
  build: { format: 'directory' },
  integrations: search ? [react(), search.integration, sitemap({ filter: includePage, serialize: search.serialize })] : [react()],
});
