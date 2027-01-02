# Individual search identity for every iHaveTools tool

## Starting point and scope

Baseline main: d9b4ae7 (task-first UI/UX release). The 185 existing tools already had distinct generated URLs, titles, H1 headings, descriptions, canonical links, sitemap entries, authored guides and FAQ content. An independent baseline inspection found 180 titles using the same “Free & Online” suffix instead of highlighting the actual task, and some metadata descriptions were longer than 300 characters. Four tools had no inbound links from another tool's workflow or guide, although they were discoverable from home and category pages.

The goal is to help search engines and users distinguish the real purpose of each tool. This is **not** a promise that Google will index a page or rank it for any particular query. No search-volume, keyword-position, traffic or conversion data was available; the per-tool intent labels are editorial decisions based on actual functionality, not measured keyword demand.

## Approach

- Exactly 185 authored search titles and 185 unique meta descriptions are maintained in scripts/editorial/tool-search-content.json. The normalized content is checked against the complete registry. The public title, description, Open Graph and Twitter metadata agree on that page's task. Existing detailed visible descriptions, clear H1 names, limits, privacy notices and interaction workspace remain.
- 158 tools receive new practical, independently researched task sections (worked examples, choosing settings, planning a task or interpretation limits), integrated into static guides below the real workspace. The 27 entries without new task paragraphs already have substantial relevant guides (one also receives a relevant guide link); no duplicate low-value paragraphs were added just to reach a word count. Existing four editorial guides and earlier 12 tool-page additions remain.
- Added two meaningful incoming guide links apiece for the four previously context-orphaned tools: Lorem Ipsum Generator (from HTML/Markdown draft tools); Quadratic Equation Solver (scientific calculator and geometry); Prime Factorization (GCD/LCM and fractions); Recurring Deposit Calculator (fixed deposit and savings goal). The links assist users with adjacent tasks, not a generic link farm. Home, category and related routes remain ordinary crawlable anchors.
- Corrected identified pre-existing inaccuracies about dice choices/history, color formats/precision, wheel elimination and history limits, Pomodoro timing/log, audio clipping/decoding, speaker tests, file export caveats, Markdown external image requests, JavaScript Worker privacy, QR capacity/linked destination changes and YouTube thumbnail availability/rights. Functionality and data processing are unchanged.
- Tool dates reflect actual authored page content changes, not build time. Canonicals, sitemap, robots, internal routes and redirects keep the current verified origin. No DNS, domain, ad, payment, runtime dependencies or computation/file-engine changes.
- The existing truthful WebApplication, BreadcrumbList, visible FAQ and HowTo schema remains consistent with the shown content. No fabricated star ratings, reviews or claims of rich-result eligibility.

## Public authoritative references

Google Search Central:
- [Search Essentials](https://developers.google.com/search/docs/essentials): helpful, reliable, people-first content and crawlable links.
- [Title links](https://developers.google.com/search/docs/appearance/title-link): concise, descriptive, differentiated page titles; Google can choose another title.
- [Snippets and descriptions](https://developers.google.com/search/docs/appearance/snippet): specific descriptions, with snippet selection depending on the query and content. No guaranteed character count or display.
- [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics): distinct title/description/canonical and actual visible content.
- [Crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable): descriptive real anchors.
- [Sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview): help discovery but are not a guarantee of indexing.
- [Helpful, reliable people-first content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content): avoid content written merely to attract search traffic; original useful details and reliable limitations instead of keyword stuffing.

The tool method, inputs, constraints and examples are reviewed against the actual UI and engine source. For regulated/health/financial calculators, current figures or diagnosis claims were not invented: illustrative values and cautions remain, and the existing guides' primary references are retained.

## Coverage evidence and release gates

docs/per-tool-search-intents.tsv lists all canonical routes, authored titles, descriptions, new sections and targeted context links. It is a **coverage report**, not keyword-volume or ranking evidence. Build-only data/docs are excluded from the production package.

The test:tool-seo script builds and packages the actual site and serves it over a local HTTP server. It verifies 185 tool routes return 200, unique metadata, matching OG/Twitter, H1 and full visible description, self-canonical, indexable robots, sitemap/lastmod parity, static guide sections, real tool mount point, no fabricated prefilled output, schema parity, home/category and valid contextual links including at least two incoming links for each repaired case; no zero contextual-inbound tool remains. It also checks private source data is not served. Existing engine, DOM, browser, editorial SEO, responsive UX and deployment checks remain.

After one reviewed release, the owner can use the verified production site's Google Search Console data to compare page-by-page impressions, clicks, indexing status and query intent over practical observation windows. Search Console and URL inspection are the right evidence sources; sitemap inclusion, a valid title or a live URL alone does not establish indexing or ranking. No unverified custom domain was substituted.

Accessibility follow-up: the dark HTML editor contextual Lorem Ipsum guide anchor initially had 1.25:1 color contrast against adjacent guide text with no underline. Prose and list guide links now retain an underline and visible keyboard focus without changing the primary workspace style. The packaged guide-link regression scans all eight contextual-source pages plus the original eight representative accessibility routes in light and dark and checks actual contextual link/background contrast and focus.

The expanded scans also found pre-existing Markdown preview markup issues (color-only inline links, unnamed disabled task-list boxes, unfocusable horizontally scrollable fenced code). The minimal accessibility-only fix preserves rendered text, input, disabled states and escape behavior, names checkboxes using escaped task text, adds keyboard focus to code/HTML-source regions, and underlines preview links.

A subsequent CI run exposed a transient dark-to-light color interpolation on three social-preview utility/result controls. Measured settled contrast was 15.54:1 in dark and 17.86:1 in light, versus a transient animation frame at 1.38:1. The full UX suite now selects the real saved theme before navigation (asserting it is applied), independently tests the actual theme-toggle action and stored preference, and measures all three real controls in each settled theme. No contrast assertion, accessibility rule, viewport or interaction has been removed.
