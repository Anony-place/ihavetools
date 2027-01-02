# iHaveTools editorial SEO release candidate — January 2, 2027

## Baseline and goal
Latest GitHub main was fetched as commit 2d4bd37d694909bb801c94c1c86c5fb49a62cee1, the already merged 185-tool quality release. All tools already had authored guides and FAQ sections; 16 category hubs already had introductions and FAQ sections. The next step is carefully targeted additional expertise, not bulk-generated keyword pages. No verified current Google Search Console page-level traffic export was available; this change makes no search-volume, ranking or traffic prediction.

## What this release adds
- Static, linkable /guides/ hub and four long-form task guides:
  - /guides/compress-images-for-web-and-upload-limits/
  - /guides/merge-pdf-files-in-correct-order/
  - /guides/fix-json-errors-without-changing-data/
  - /guides/convert-csv-to-json-preserve-leading-zeros/
- About 3,230 words of article prose before bullets and linked tools. Clearly described examples, practical validation, limitations, and links to relevant official specifications or documentation. No fabricated author, review rating or publication dates.
- 24 new editorial sections across 12 existing tool pages: pdf-compress, pdf-rotate, pdf-sign, pdf-to-image, pdf-text-extractor, image-to-pdf, image-resizer, image-exif-remover, favicon-generator, subtitle-converter, audio-trimmer and invoice-generator. Approximately 2,648 additional words and 19 deliberately chosen internal tool links. These are real explanations and examples, not repeated landing pages or keyword stuffing.
- Accurate PDF optimization language (removed unmeasured compression percentages and lossless guarantees); clarified supported EXIF cleanup and the limits of metadata removal; qualified audio source compatibility, sample-rate conversion and processing time.
- A build-only editorial inventory and renderer: articles include an accessible table of contents, publisher and Article/Breadcrumb schema, sources, toolkit links and related guides. Tool and relevant category pages link back to the corresponding guides through ordinary HTML anchors. Home, desktop/mobile navigation, footer, sitemap and llms.txt expose the guide index.
- Sitemap contains 210 canonical URLs: 1 home + 185 tools + 16 categories + 3 trust pages + 1 guide hub + 4 articles. Canonical host remains exactly https://i-have-tools.vercel.app. Only 12 substantively edited tool pages receive January 2 content modification dates; no fabricated timestamps for all tool pages or new articles.
- Production allowlist includes generated guide HTML but not editorial source JSON, test scripts, or private audit docs. No runtime API, tool engine, domain, DNS, analytics, price or ad behavior changed.

## Source guidance
- [Google Search Central SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) — descriptive navigation, unique organized helpful content and site structure.
- [People-first content guidance](https://developers.google.com/search/docs/fundamentals/creating-helpful-content) — focus on task usefulness rather than publishing for search ranking.
- [Crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable) — descriptive anchors with actual hrefs.
- [Google Search Essentials](https://developers.google.com/search/docs/essentials) and [spam policies](https://developers.google.com/search/docs/essentials/spam-policies) — avoid scaled low-value content and keyword stuffing. Meeting requirements does not guarantee indexing.
- [Google favicon guidance](https://developers.google.com/search/docs/appearance/favicon-in-search) — stable, crawlable, recognizable square icons; display is not guaranteed.

## Release checks
- Build+package passed from the exact isolated latest-main candidate.
- Existing full static sitemap, link, title, metadata, FAQ, privacy, guide, and package invariants plus new reciprocal link and article integrity assertions in scripts/link-check.mjs: 32 passed, 0 failed.
- Dedicated scripts/test-seo-browser.mjs loads the generated production package, checks all guide routes at 320/390/900/1440 px and new tool-page editorial sections at narrow and desktop widths. Verifies mobile accessibility, guide directory navigation, section anchors, tool mounts, reciprocal links, JS-disabled article content and private source exclusions. All browser checks passed: five guide routes × four viewports and 12 expanded tool routes × two widths, accessibility and navigation checks. The CI workflow now runs npm run test:seo.
- Original source contents remain in scripts/editorial; regenerate by npm run build. New guides are committed static outputs in guides/.

## Domain migration remains separate
Suraj is handling tools.oopssecurity.in himself. Do not change canonical, sitemap host, DNS, aliases or robots until the owner confirms the custom hostname, valid HTTPS, resolving pages and intended redirect policy. Once migration is authorized, change the centralized site.url only once, rebuild, confirm canonical and redirects on both old/new hostname, and submit the exact new sitemap through the verified Search Console property. Review URL inspection/indexing status and compare page-level Search Console trends over suitable complete windows when actual data is available. This release does not promise indexing, visibility or rankings.

Candidate is prepared for a separate non-production branch and consolidated pull request. No production deployments or domain changes are authorized in this workstream. Production deployment must follow consolidated review.
