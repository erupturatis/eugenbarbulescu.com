# Eugen — personal site

The night-sky site, built as plain HTML pages with [Astro](https://astro.build) and
served from Cloudflare. Every page has its own address (`/about/`, `/work/`,
`/blog/analogmind/` …), with static HTML for the articles and project pages. The interactive playground at [Work → Linear algebra playground](https://eugenbarbulescu.com/work/linear-algebra/) uses React and runs in the browser.

## Run it on your computer

Use Node 24. Clone the [playground](https://github.com/erupturatis/linear-algebra-playground) as `../linear-algebra-playground` beside this checkout. The site needs both folders even for a static build. If the package cannot be resolved, check the folder name and rerun both installs from here.

```sh
npm ci --prefix ../linear-algebra-playground
npm ci
npm run dev        # http://127.0.0.1:4397/
```

Open [the local playground](http://127.0.0.1:4397/work/linear-algebra/) to test the complete experience. Use `npm run build` then `npm run preview` to inspect the static output in `dist/`.

## Where things are

| Task | Start here |
| --- | --- |
| Routes, navigation and shared metadata | [Pages](src/pages), [base layout](src/layouts/Base.astro), [SEO helpers](src/lib/seo.js), [navigation](public/js/site.js) and [footer](src/components/Footer.astro) |
| Name, role, email and social profiles | [Site data](src/data/site.js) and [profile links](src/components/Profiles.astro) |
| Playground embed, social buttons and article link | [Integration](#linear-algebra-playground) · [snapping rules and tests](https://github.com/erupturatis/linear-algebra-playground#snapping) |
| Home stars and About timeline | [Shared data](src/data/sky.json), [constellation](src/components/Constellation.astro), [interaction and history](public/js/home.js), [layout](src/styles/constellation.css) and [About text](src/components/AboutContent.astro) |
| Work, project pages and articles | [Projects](src/data/work.json), [project routes](src/lib/work.js), [Markdown rendering](src/lib/blog.js) and [draft policy](#writing-drafts) |
| Typography, colours and previews | [Styles and fonts](src/styles), [icons](public), [site preview](src/pages/og.png.js) and [playground preview](src/pages/linear-algebra.png.js) |
| Redirects, sitemap and canonical URLs | [Astro config](astro.config.mjs), [legacy stories](src/pages/story/%5Bkey%5D.astro), [search build](scripts/search-build.mjs) and [search checks](#search-checks) |
| Traffic and dashboard | [Browser counters](public/js/count.js), [Worker](worker.js), [dashboard](analytics.js) and [privacy rules](#traffic-and-social-clicks) |
| Production origin, caching and playground revision | `.env.production`, [Worker config](wrangler.jsonc), [headers](public/_headers) and [automatic deployments](#automatic-deployments) |
| Development | [Agent setup](#local-agent-setup) and [verification](#verification) |

## Linear algebra playground

The [Astro page](src/pages/work/linear-algebra.astro) mounts the [React component](https://github.com/erupturatis/linear-algebra-playground#website-integration) in the browser. The [file dependency](package.json) links the adjacent source. [Astro](astro.config.mjs) watches it for edits. One website dev server is enough.

The site supplies the theme, **Back to Work**, X and YouTube profiles and a GitHub link to the playground repository. Keep the short introduction and project links outside the React island so they remain available without JavaScript. Link the article here once published. The playground owns [controls and gestures](https://github.com/erupturatis/linear-algebra-playground#controls) as well as [lessons and recording](https://github.com/erupturatis/linear-algebra-playground#record-the-website-playground). Keep local media out of the site.

## Local agent setup

Optional after cloning. From this repository, link both local starting folders to the [one skill](https://github.com/erupturatis/linear-algebra-playground/blob/main/.agents/skills/project-intent/SKILL.md) kept in the playground. These commands assume the sibling layout above. The website ignores its local link.

```sh
mkdir -p .agents/skills ../.agents/skills
ln -s ../../../linear-algebra-playground/.agents/skills/project-intent .agents/skills/
ln -s ../../linear-algebra-playground/.agents/skills/project-intent ../.agents/skills/
```

In fresh sessions from the parent and each repository, check that `project-intent` resolves to the same playground file. When starting from the parent, read the relevant repository’s `AGENTS.md` before editing. The website runs without the skill links.

## Verification

Run `npm test && npm run check:lab` for playground unit tests and types. Run `npm run build && npm run check:site` for the site and `node scripts/check-counts.mjs` for counter and dashboard changes.

For integration changes, run the [embedded browser checks](https://github.com/erupturatis/linear-algebra-playground#browser-checks) against Astro dev. Stop it before serving `dist/` on 4397 for [the constellation check](scripts/check-constellation.mjs) and [bookshelf navigation check](scripts/check-bookshelf.mjs). The [workflow](.github/workflows/website.yml) requires both the standalone demo and embedded browser tests to pass before release.

## Content

### Work links

On [Work](src/pages/work/index.astro), each role sits alongside its dates. The primary action (`resourceLabel`) covers the row and opens the tool, site or paper. A separate `storyLabel` leads to the article or project write-up. Set both labels in [work.json](src/data/work.json). When there is only a write-up, the title opens it. A local `paper` link appears only when the PDF is present under `public/`. Keep drafts and their assets outside that folder.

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
- A build compares each public page’s text, links, metadata and playground bundle with the previous build. Unchanged pages retain their sitemap timestamps. Local builds use the previous `dist/sitemap-state.json`. GitHub Actions and `npm run deploy` read the deployed copy, which contains only public paths, hashes and UTC timestamps. The first release establishes the baseline.

## Deploy on Cloudflare

The website and the playground are separate repositories. Cloudflare serves `dist/` as static assets. The Worker handles counters and the private dashboard. The site does not need an Astro server adapter or a separate Cloudflare Git build. Keep the public production origin in `.env.production` and credentials in the dashboard or local Wrangler login. The development server keeps its noindex default. Run `SITE_URL='' npm run build` for a non-indexable preview. The production checker rejects such previews.

### First deployment from your Mac

After the Cloudflare zone for eugenbarbulescu.com is active, use Node 24 and run these from the website directory with both projects installed.

```sh
npx wrangler login
npm test && npm run check:lab
npm run deploy
```

The deploy script builds the site, verifies metadata and internal links and publishes the files. Wrangler configures the apex custom domain and disables workers.dev and preview URLs. Cloudflare redirects www to the apex using a proxied CNAME and a separate redirect rule preserving the path and query. Verify HTTPS, /robots.txt and /sitemap-index.xml after launch.

### Automatic deployments

The [website workflow](.github/workflows/website.yml) owns publication. A website push to main starts a build. An hourly job checks both deployed revisions for changes, including playground pushes. Use Actions → Website → Run workflow on main to check immediately. Keep any second Cloudflare Git build disabled.

The workflow checks out the website commit and resolves the playground main branch to a commit before building. It checks the standalone demo, Astro embed and built site. If either branch moves during the checks, the run skips publication. Only a passing pair on main can deploy. Compare the live [website commit](https://eugenbarbulescu.com/website-version.txt) and [playground commit](https://eugenbarbulescu.com/playground-version.txt) with the workflow log. For a regression, restore the previous Worker version with its assets and revert the offending change on main before the next hourly run.

For a coordinated change, push matching `integration/<name>` branches in the playground first and then the site. The website tests that pair without publishing. Pull requests also run without publishing.

The playground defaults to the same owner's `linear-algebra-playground` repository. Override it with `PLAYGROUND_REPOSITORY` in `owner/repo` format. A private playground requires a read token in `PLAYGROUND_READ_TOKEN`. Production uses Actions secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` scoped to the Worker and zone.

## Traffic and social clicks

Cloudflare D1 → eugen-site-counts → Console. Use this query for the last 30 UTC days.

```sql
SELECT source, event, SUM(total) AS total FROM daily
WHERE day >= date('now','-29 days') GROUP BY source, event ORDER BY total DESC;
```

A view counts a page load. On the playground, `interact` counts the first edit, plot manipulation, example or view selection per load. `copy` counts successful Share button copies. Platform events count outbound clicks. Use links such as
`/work/linear-algebra/?utm_source=hn` with `hn`, `reddit`, `x`, `youtube`, `github` or `linkedin`.
Attribution applies to the current document only. Later page loads can show up as internal.
The counters do not measure unique people or follows. They respect Do Not Track and Global Privacy Control. They skip WebDriver, Headless Chrome and browsers where the local exclusion preference cannot be read.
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

## Private click dashboard

Open https://eugenbarbulescu.com/analytics/ and sign in with the generated login.
Choose **Exclude this device** in each browser profile you use for testing. **Include this device** reverses the choice. The setting is stored locally in that profile until you clear site data. Private windows have separate storage. Reload pages opened before this feature shipped.
The switch affects future events in the site's D1 counters only. Cloudflare's own traffic reports and historical totals are unchanged.

The Worker reads daily click totals directly from D1. Date ranges use UTC and
include today. The page filter selects where the click occurred. The playground
link metric counts links pointing there, while the Playground filter counts
clicks within it. Buttons are grouped. Playground interactions and successful link copies appear separately from click totals. A Share click counts as a button press even if the clipboard is unavailable. Existing social totals carry over.

Only the verifier is stored in wrangler.jsonc. To rotate the login, generate a
new cryptographically random 32-byte password encoded as base64url, store it
privately, and set ANALYTICS_DIGEST to the lowercase SHA-256 hex digest of
the UTF-8 string `eugen:<password>` without a newline. Deploy the changed
verifier. Never use a human-chosen password or commit the actual credentials.
