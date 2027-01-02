# iHaveTools

**185 free online tools. No sign-up required.** Most processing runs locally in
your browser. Optional share links contain inputs; external resources and approved, isolated advertising have privacy exceptions.

**Canonical site:** https://tools.oopssecurity.in/ (Vercel; migrate only after the custom domain is verified).

## Categories (16)

PDF & Documents · Image · Video · Audio · Text · Calculators · Converters ·
Developer · Security · Web & SEO · Color · Data · Math · Date & Time ·
Student · Miscellaneous

Every category contains real, working tools. There are no "coming soon" cards,
placeholder buttons or empty sections anywhere on the site — a test in the
suite enforces this.

## Highlights

- **PDF tools** — merge, split, rotate and organize PDF pages in the browser via
  [pdf-lib](https://github.com/Hopding/pdf-lib) (bundled locally, no CDN).
  Bulk image ZIP files use locally bundled [fflate](https://github.com/101arrowz/fflate) 0.8.3 (MIT; see `assets/vendor/FFLATE-LICENSE.txt`).
- **Image tools** — compression, resizing, format conversion, cropping and
  EXIF inspection using the browser's own canvas and decoders.
- **Audio / Video tools** — tone generation, audio trimming, speed/volume
  changes, video→audio extraction (Web Audio API) and an MP4 box inspector
  written from scratch. All pure client-side, output as 16-bit WAV.
- **Developer tools** — JSON format/validate/minify, regex tester, JWT
  decoder, formatters and encoders — all implemented in this repo, no
  external services.
- **Security tools** — password generator & strength checker, hashes and
  randomness built on the browser's cryptographic APIs (`crypto.getRandomValues`,
  `crypto.subtle`).
- **Personal without accounts** — star any tool to pin it under "Your
  favourites", and the homepage remembers your recently used tools. Both live
  in `localStorage` on your device only; nothing is tracked server-side.
- **Deep guides on top tools** — the most-used tools carry hand-written
  guides (formulas, worked examples, tables) rendered as static HTML, e.g.
  the SIP/EMI worked examples, FY 2025-26 tax slab tables and the JSON
  error-fix table.

## Architecture

Static-first and dependency-free at **runtime**:

```
assets/js/
  registry.js      ← single source of truth: every tool, category, blurb, SEO text
                     (build-time only — browsers never download it)
  search-index.js  ← GENERATED slim index for search, loaded lazily (16 KB vs 71 KB)
  ui.js            ← shared UI primitives (inputs, dropzone, results, tables)
  calendar.js      ← strict Gregorian date-only arithmetic and ISO week helpers
  icons.js         ← hand-drawn SVG icon set; static pages reference a cached
                     sprite (/assets/icons/sprite.svg) generated from it
  site.js          ← behaviour only: theme, nav toggles, search, service-worker
                     (header/footer HTML itself is rendered at build time)
  tools/*.js       ← engines grouped by domain (developer.js, image.js, audio.js, …)
sw.js              ← service worker at the domain root (whole-site scope)
scripts/
  build.mjs        ← generates every HTML page (home, categories, tools,
                     about/privacy/terms, 404), sitemap, llms.txt, sprite,
                     search index — all from registry.js
  test-tools.mjs   ← 321 engine tests (pure logic, run in Node)
  test-dom.mjs     ← DOM tests: loads built pages into jsdom and drives real UIs
  test-chrome.mjs  ← jsdom site-chrome tests: homepage, search, theme, nav, install
  test-sw.mjs      ← service worker lifecycle, offline, privacy and cache-limit regression tests
  test-browser.mjs ← real Chromium mobile layouts, downloads, sample axe and offline checks
  link-check.mjs   ← 29 integrity checks: dead links, sitemap↔files, SEO meta,
                     performance & trust invariants (no registry in browser…)
```

See **PLAN.md** for the SEO/speed roadmap. The major upgrade audit covers every registered tool; see `docs/upgrade-site.md`, `docs/upgrade-media.md`, `docs/upgrade-numbers.md`, and `docs/upgrade-dev.md` for verified cases and limitations. Run `npm run test:upgrades` with Chromium available for the per-tool functionality regressions. `npm run package` creates an allowlisted public `dist/` output.

- Pages are **pre-rendered at build time** (`node scripts/build.mjs`) with full
  per-page SEO: unique title/description, canonical URL, Open Graph/Twitter
  cards and JSON-LD (`WebApplication`, `FAQPage`, `BreadcrumbList`).
- The registry powers the homepage grid, category pages, search index,
  sitemap and related-tools sections — nothing is hand-copied.
- Most tools process inputs locally. File tools use browser memory via FileReader,
  Canvas, Web Audio and pdf-lib. The YouTube thumbnail tool requests images from
  i.ytimg.com using the video ID. Hosting providers may log requests.
- Calculator input links are opt-in and place values in a fragment, visible to
  recipients and potentially in browser history and clipboard. Legacy query
  links can expose values in hosting/intermediary logs; see the Privacy Policy.

## Development

```bash
npm ci               # install locked development dependencies
npm run build        # regenerate all HTML from the registry
npm test             # engine tests
npm run test:dom     # DOM tests against built pages
npm run test:chrome  # jsdom site-chrome tests
npm run check        # build + engine/DOM/site-chrome, service worker and link checks
CHROMIUM_PATH=/path/to/chromium npm run test:browser  # real browser (see below)
```

The browser suite requires a working local Chromium/Chrome and its system libraries.
It starts an ephemeral localhost server itself. Set `CHROMIUM_PATH` to the
executable (or install Playwright Chromium separately); CI uses its preinstalled
Chrome. `FULL_A11Y=1` expands the axe scan from seven representative pages to
the homepage and all registered tools in both themes. These automated scans do not
replace screen-reader, real-device, cross-browser or exhaustive functional testing.

Add a new tool by adding one `T({ ... })` entry to `assets/js/registry.js` and
a matching def in the right `assets/js/tools/*.js` engine module, then run
`npm run check` — page, sitemap entry, search index, related links and SEO are
generated automatically.

## Deployment

Vercel serves the repo root as-is (`vercel.json`). CI (GitHub Actions) builds
and runs the test suites on each push/PR to `main`.

## License

MIT — see [LICENSE](LICENSE).

Tool implementation inventory, audit findings and outstanding verification are in [TOOL-AUDIT.md](TOOL-AUDIT.md).
