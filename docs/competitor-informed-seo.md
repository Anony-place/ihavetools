# Competitor-informed iHaveTools SEO and discovery improvements (January 2, 2027)

## Scope
A qualitative review of public competitor pages, the existing 185-tool release, and the actual PR #167 source. Competitor features and presentation are inspiration for independent improvements, not content or interface to copy. No current verified Search Console performance export, search-volume estimate, or relative traffic/ranking claim.

| Public reference | Observed useful pattern | iHaveTools decision |
|---|---|---|
| [iLovePDF merge](https://www.ilovepdf.com/merge_pdf) and [merge guide](https://www.ilovepdf.com/blog/how-to-merge-pdf-files) | Focused completion task and supporting instructions | Link existing PDF tools in a practical manual sequence; preserve the original files and verify the output. |
| [PDF24 merge](https://tools.pdf24.org/en/merge-pdf) and [workflow](https://tools.pdf24.org/en/pdf-workflow) | Multi-step processing and more page/merge options; clear explanations of service behavior and feedback | Explain what current local page operations do and do not preserve. Three manual task journeys use existing tools only, no automatic transfer or feature promises. |
| [iLoveIMG](https://www.iloveimg.com/compress-image) and [Squoosh](https://squoosh.app/) | Task-focused image processing and before/after comparison | Existing local tools already provide settings/actual output; improve photo preparation guidance, including visible identifying details and metadata/codec limits. |
| [Omni Calculator percentage](https://www.omnicalculator.com/math/percentage), [Calculator.net](https://www.calculator.net/) | Explain practical formulas and expose related calculations | Prioritize percentage change, reverse percentage, discount and markup-related calculations. Keep break-even discoverable from business pricing tools. Improve future formula sourcing and examples where justified. |
| [CodeBeautify JSON Viewer](https://codebeautify.org/jsonviewer) | Specialized data viewing/format workflows | Connect reviewed CSV import and JSON-validation steps; syntax is not semantic validation. |
| [TinyWow](https://tinywow.com/) | Broad tool discovery | The 185-tool catalog already has categories, A–Z search, favourites and related links. Promote guides before the long A–Z list rather than create duplicate directories. |

[Google Search Central people-first guidance](https://developers.google.com/search/docs/fundamentals/creating-helpful-content), [crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable), and [spam policies](https://developers.google.com/search/docs/essentials/spam-policies) informed the approach. Helpful content and crawlable page structure do not guarantee indexing or a ranking outcome.

## Implemented competitor-inspired changes
- Three additional task-oriented, ordered category journeys on existing PDF, Image and Data pages. Ten distinct existing tool routes linked with task descriptions. Every journey explicitly requires manual file/text handoff; no data is carried between tools automatically.
- Move the existing four-guide discovery section above the 185-link All Tools A–Z directory, preserving existing anchor, search and favorites.
- Correct PDF and image category FAQ overclaims and broad trust wording in footer/About/home. Keep external-service caveats and report limits clearly. No claims of superior speed, universally lossless conversion or fake certification.
- About methodology explains actual automated logic, browser/interface, accessibility, output and link/metadata testing, examples, primary source links and limitations. Public GitHub issues feedback is reused, with non-sensitive synthetic reproduction instructions in About and all four guides. No invented author profile or credentials.
- Improve genuine calculation workflow relevance and add five authored search aliases that previously returned zero results. Tests assert top intended tool for “compress image to 50kb” (best-effort target, not guaranteed), “combine two PDFs”, “turn my JPG into PDF”, “make a 2mb pdf smaller” (compare output size; no target guarantee), and “fix invalid JSON” (diagnose and repair manually). Existing directional CSV/JSON intent and negative unsupported searches remain tested. Search engine behavior itself is unchanged.

## Next phases, not shipped in this PR
1. **Examples**: add selected genuinely synthetic, downloadable, easy-to-check fixtures (PDF/image/data) with expected outputs and documented limits. Prioritize actual user problems rather than increasing page count.
2. **Calculator trust**: improve cited formula/rate assumptions and test examples using authoritative primary sources, especially financial, legal or health-related topics. Distinguish actual review from automated tests; no invented reviewers or credentials.
3. **Search discovery**: measure actual search queries and failures, add a proper guide result type if helpful, test direction and unsupported negatives. Preserve current categories, direct links, favourites and site speed. Avoid broad fuzzy matches that drop unsupported terms.
4. **GSC-guided localization**: after Suraj verifies target domain and authorizes a separate canonical/sitemap migration, use actual Search Console page/query data across comparable completed reporting windows. Translate or localize only useful tasks with real language/unit/currency requirements, manual review and tested behavior; avoid doorway or duplicated keyword pages.
5. **Task workflows and retention**: review whether manual handoffs solve common user tasks; consider privacy-preserving optional task paths only if supported by observed use and explicitly scoped. Do not transmit user files or inputs unexpectedly.

No engine logic, domain, DNS, monetization, or production deployment changes in this follow-up. The same SEO pull request is the consolidated review candidate.

## Local verification (completed)
- Deterministic build and production package, 210 sitemap entries unchanged; `git diff --check` clean.
- Full `npm run check`: 321 engine tests, 272 DOM tests, 14 site-chrome tests, service worker lifecycle/privacy/offline/cache checks, and 33 link/integrity checks passed; zero failures. All five exact task searches return the intended real tool; both CSV directions and three unsupported negative queries are preserved.
- Real Chromium SEO browser suite passed: all five guide pages at four viewport widths, 12 extended tool pages at two viewport widths, all three category journeys and their ten linked tools, guide/TOC/navigation, mobile accessibility, About methodology, no-JS publishing and private input exclusions.
- Full GitHub Actions and preview verification remain the consolidated release gate; no SEO ranking claim.
