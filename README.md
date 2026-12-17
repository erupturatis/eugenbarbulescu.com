# Eugen — personal site

The night-sky site, built as plain HTML pages with [Astro](https://astro.build) and
served from Cloudflare. Every page has its own address (`/about/`, `/work/hyper/`,
`/work/msft/` …), with static HTML for the articles and project pages. The interactive playground at [Work → Linear algebra playground](https://eugenbarbulescu.com/work/linear-algebra/) uses React and runs in the browser.

## Run it on your computer

Use Node 24. Astro needs at least 22.23.4. The development dependencies include a project-local Node 24 binary for npm scripts.

```sh
npm ci --prefix ../linear-algebra-playground
npm ci
npm run dev        # live preview at http://127.0.0.1:4397, updates as you edit
npm run build      # makes the finished site in ./dist
npm run preview    # serves ./dist to check the finished build
```

## Linear algebra playground

Keep this repository and `linear-algebra-playground` together under the same parent folder. The Work page links to [the playground](https://eugenbarbulescu.com/work/linear-algebra/). The site imports the package by name. npm links the sibling folder using the file dependency in package.json. Saving a change updates the preview. The Astro page supplies the Work link and the site theme.

Open Matrix to type entries or change dimensions. Examples replaces the current matrix. Undo a change with Cmd/Ctrl+Z and redo with Cmd/Ctrl+Shift+Z. View switches the plots and math views. Press C to hide or show controls.

Use `npm test` and `npm run check:lab` for the shared tests and type checks. Run `npm run build` here to check the full website. For the offline HTML file, run `npm run build` in the playground repository.

**Local workspace.** The site build needs its sibling repository. Before deploying, arrange for both repositories to be present in the build environment. The local media folder does not belong in the site.

## Where things are

| You want to change… | Edit |
|---|---|
| Production origin | `.env.production` and the matching custom domain in `wrangler.jsonc` |
| Name, role, email, profile links, default description | `src/data/site.js` |
| Playground layout and behavior | `src/pages/work/linear-algebra.astro` and `../linear-algebra-playground/src/` |
| Home: star titles, dates and hover descriptions | `src/data/sky.json` (shared by all widths and the About timeline) |
| Home: star positions and lines | `src/components/Constellation.astro`, `public/js/home.js` and `src/styles/constellation.css` |
| About page text | `src/components/AboutContent.astro` |
| Work projects and case studies | `src/data/work.json` |
| Unpublished drafts | `src/content/blog/*.md` — one file per post |
| Footer | `src/components/Footer.astro` |
| Legacy redirects (`/story/…`) | `src/pages/story/[key].astro` |
| Colours, type, layout | `src/styles/site.css` and `src/styles/additions.css` |
| Icons and link-preview image | `public/favicon.svg`, `public/*.png`, `src/pages/og.png.js` |

### Writing drafts

Edit the local file `src/content/blog/linear-algebra-playground.md` below the second `---`. The optional `article` slug in `src/data/work.json` adds a link to a project on Work. Until publication, that URL shows only the project title, status and a link to the project. The draft body stays out of the build. Draft Markdown files are ignored by Git.

To publish, set a real date such as `date: "20 Dec 2026"` and `published: true`. Add the finished file explicitly with `git add -f src/content/blog/linear-algebra-playground.md`. The next build replaces the placeholder at `/blog/linear-algebra-playground/` and adds it to the sitemap. The other drafts remain excluded until explicitly published. Use paragraphs separated by blank lines, `##` subheadings, standard links and images. The article template links to the interactive tool automatically.

### Star links

Use the keys in `src/data/sky.json` in a post's `connected` list. A link such as
`/#star-hyper` opens that story directly. Legacy `/story/<key>/` URLs redirect
to the corresponding article when available or to the selected star.

## Search checks

Run `npm run build && npm run check:site` before publishing. The same check runs before every deployment. It compares the sitemap with the build, verifies the structured data, titles, descriptions, internal links and canonical URLs, and rejects placeholder copy on indexable pages. The intentional unpublished article page stays out of search.

- Astro renders redirect pages for static previews. `scripts/search-build.mjs` also emits Cloudflare `_redirects` for both URL spellings. Permanent moves use 301. The temporary blog index uses 302. Point each redirect directly at its final destination.
- The playground explanation and article link live below the plots, outside the React island. Keep them there so that hydration preserves the links.
- A build compares each public page’s text, links, metadata and playground bundle with the previous build. Unchanged pages retain their sitemap timestamps. Local builds use the previous `dist/sitemap-state.json`. GitHub Actions and `npm run deploy` read the deployed copy, which contains only public paths, hashes and UTC timestamps. The first release establishes the baseline.

## Deploy on Cloudflare

The website and the playground are separate repositories. Cloudflare serves `dist/` as static assets. Only the counter endpoint needs a Worker script. The site does not need an Astro server adapter or a separate Cloudflare Git build. Keep the public production origin in `.env.production` and credentials in the dashboard or local Wrangler login. The development server keeps its noindex default. Run `SITE_URL='' npm run build` for a non-indexable preview. The production checker rejects such previews.

### First deployment from your Mac

After the Cloudflare zone for eugenbarbulescu.com is active, use Node 24 and run these from the website directory with both projects installed.

```sh
npx wrangler login
npm test && npm run check:lab
npm run deploy
```

The deploy script builds the site, verifies metadata and internal links and publishes the files. Wrangler configures the apex custom domain and disables workers.dev and preview URLs. Cloudflare redirects www to the apex using a proxied CNAME and a separate redirect rule preserving the path and query. Verify HTTPS, /robots.txt and /sitemap-index.xml after launch.

### Automatic deployments

1. Put the playground on GitHub first, then the website. The [workflow](.github/workflows/website.yml) defaults to `linear-algebra-playground` under the website owner's account. Override with a GitHub Actions variable `PLAYGROUND_REPOSITORY` in `owner/repo` format. A private playground also needs the Actions secret `PLAYGROUND_READ_TOKEN` with read access to that repository's contents.
2. Set `PLAYGROUND_REF` to a reviewed commit SHA or tag for reproducible releases. By default it uses the playground's main branch. Once per hour the website checks for a newer playground revision and deploys only if the commit changed. To publish immediately, use Actions → Website → Run workflow on main. A pinned revision stays fixed until you update the pin.
3. Add the Actions secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the website repository. Scope the token to the account and zone with Worker deploy and custom domain access. A missing credential fails the deployment.
4. Pull requests run checks. Pushes to website main and manual runs on main also deploy. Do not enable a second deployment integration for the same Worker.

## Traffic and social clicks

Cloudflare D1 → eugen-site-counts → Console. Use this query for the last 30 UTC days.

```sql
SELECT source, event, SUM(total) AS total FROM daily
WHERE day >= date('now','-29 days') GROUP BY source, event ORDER BY total DESC;
```

A view counts a page load. Other events count outbound clicks. Use links such as
`/work/linear-algebra/?utm_source=hn` with `hn`, `reddit`, `x`, `youtube`, `github` or `linkedin`.
Attribution applies to the current document only. Later page loads can show up as internal.
The counters do not measure unique people or follows. They respect Do Not Track and Global Privacy Control.
No cookies, identifiers, full URLs or raw referrers go into the counters. The only stored data is the daily sum for each allowed combination.

To use your own database, change the D1 binding in wrangler.jsonc and initialize it once.

```sql
CREATE TABLE IF NOT EXISTS daily (day TEXT NOT NULL, source TEXT NOT NULL, page TEXT NOT NULL, event TEXT NOT NULL, total INTEGER NOT NULL, PRIMARY KEY (day,source,page,event)) WITHOUT ROWID;
```

## After launch: getting found

1. [Google Search Console](https://search.google.com/search-console): add the domain,
   verify it with the DNS record it gives you (paste it into Cloudflare DNS), submit
   `https://eugenbarbulescu.com/sitemap-index.xml`, and request indexing of the home page.
   Do the same in [Bing Webmaster Tools](https://www.bing.com/webmasters).
2. Link the site from every profile you have (LinkedIn, GitHub, X, …), and add those
   profiles to `profiles` in `src/data/site.js`.
3. Check the structured data with Google's
   [Rich Results Test](https://search.google.com/test/rich-results) and the link preview by
   pasting the URL into LinkedIn or iMessage.

## What's what (for whoever works on the code)

- `src/layouts/Base.astro` contains shared metadata, navigation, background sky and footer.
- `public/js/site.js` controls the menu, sky and page transitions.
- `public/js/home.js` draws connections and handles star selection, the Home/About switch and browser history.
- `src/lib/work.js` and `src/lib/blog.js` prepare project data and render Markdown posts.
- `public/_headers` — caching rules for Cloudflare.
- Self-hosted Geist and Geist Mono in `public/fonts/` (Latin and Latin Extended).

## Private click dashboard

Open https://eugenbarbulescu.com/analytics/ and sign in with the generated login.
The Worker reads daily click totals directly from D1. Date ranges use UTC and
include today. The page filter selects where the click occurred. The playground
link metric counts links pointing there, while the Playground filter counts
clicks within it. Buttons are grouped. Existing social totals carry over.

Only the verifier is stored in wrangler.jsonc. To rotate the login, generate a
new cryptographically random 32-byte password encoded as base64url, store it
privately, and set ANALYTICS_DIGEST to the lowercase SHA-256 hex digest of
the UTF-8 string `eugen:<password>` without a newline. Deploy the changed
verifier. Never use a human-chosen password or commit the actual credentials.
