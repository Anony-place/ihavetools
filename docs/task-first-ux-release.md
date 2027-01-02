# iHaveTools task-first UI/UX release

## Baseline and research

This release starts from main commit `50098064da5096d927973932f8ba518658b8a0e0`, after the editorial/SEO release. The design responds to the utility site's actual use, rather than copying a competing product. All 185 tools, the existing 16 category routes, the four authored guides, no-sign-up/local-processing model, tool limits, clean-link behavior, sitemap and canonical origin remain.

| Reference (public product or guidance) | Observed strength | Applied here |
|---|---|---|
| [iLovePDF merge](https://www.ilovepdf.com/merge_pdf) | Select-files action comes first; manage ordered input before merging | Dominant picker, clear queue readiness and actual reorder/remove controls |
| [iLoveIMG compression](https://www.iloveimg.com/compress-image) and [Squoosh](https://squoosh.app/) | Immediate file selection; actual image/result workflow | Strong local drop/picker, aligned format/quality/size settings and real download before preview |
| [CodeBeautify JSON viewer](https://codebeautify.org/jsonviewer) | Expressive editor action toolbar and structured output | Side-by-side editor/result on desktop, stacked mobile, visible error and exact-token output, no remote-input features |
| [Omni Percentage Calculator](https://www.omnicalculator.com/math/percentage) | Human-readable calculation modes and visible answer/formula | Two-pane percentage form/result; empty state is explicit, actual calculation unchanged |
| [W3C WCAG Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow), [Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum), [Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum), [Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast) | Responsive readability, operable control targets, meaningful boundaries and contrast | Larger mobile targets, genuine visible focus, local table/editor scrolling, 3:1 measured input outlines, status text plus semantic surface colors |

## What changed

- **Discovery:** compact search-led home, ordinary HTML links to all categories, concise quick picks, compact recent and favourites cards (device-only), one curated tool selection. Removed repeat Featured/Recently added shelves, not the tools; every tool remains in the A–Z directory and applicable category. Guides remain linked above the directory.
- **Category pages:** actual tools appear before manual task-journey explanations. On narrow screens, compact one-column task cards retain title, description, favorite and open link.
- **Shared tool shell:** aligned maximum 1,280px workspace on large desktops; readable compact title, description and truthful privacy note; secondary page-link/favorite utilities. Loading text while fetching the real engine and explicit failure message if the module import fails. No forced empty 46vh panel after mount. Related workflow, instructions, guide links and FAQs remain visible below the task.
- **Shared controls:** calm neutral surface with restrained indigo accent; distinct meaningful input outline, 44px target goal for primary actions/reorder/remove and mobile controls. Improve focus indicator/scroll clearance, file picker cue, descriptive field hints, result and error/success treatment. Keep opt-in value-containing share link visually secondary, with existing disclosure intact.
- **PDF merge:** Merge enabled only with at least two queued files; Clear only if queue exists. Actual queue state remains editable; existing page-range, parse, size and revision defenses intact. Selected outputs are genuine PDFs.
- **Image compression:** quality percent is within its own field rather than a grid cell, settings align, explain optional target/PNG limitations; an actual successful download is visible above the preview. Existing format/size constraints and stale-result protections remain.
- **JSON Formatter:** side-by-side input and result on desktop, ordinary vertical document order on mobile; label the supplied example, preserve exact input/output, keep read-only tree and validation; disable Copy/Download until an actual valid formatted/minified output exists and clear them on input edit/error.
- **Percentage Calculator:** responsive form and result areas, explicit no-result state and secondary opt-in value-sharing. Formulas, numeric parsing and calculations are unchanged.

## Observed same-viewport positions

Local snapshots of exact baseline and candidate at 1440×900 and 390×844 with external ad/network requests blocked, no stored personalization; measurements in CSS pixels from viewport top. This compares layout, not production page-speed or conversion analytics.

| Element | Before desktop | After desktop | Before 390px | After 390px |
|---|---:|---:|---:|---:|
| PDF Merge workspace | 398 | 263 | 443 | 332 |
| PDF category first tool grid | 564 | 246 | 964 | 255 |
| JSON Formatter workspace | 419 | 263 | 465 | 376 |
| Image Compressor workspace | 398 | 263 | 443 | 356 |
| Percentage Calculator workspace | 419 | 263 | 465 | 376 |

Before/after captures are generated by `scripts/test-ux-visual.mjs` with a real Chromium executable and `UX_SCREENSHOTS` specifying an output directory. The screenshots are review evidence, not public website assets. The checked-in original sources and tests are the deliverable.

## Release validation

- Full engine/DOM/chrome/service worker/link suites, deterministic static build, production packaging and editorial SEO regressions.
- `scripts/test-upgrade-layout.mjs` mounts all 185 tools and checks 320/390/1600px overall reflow; expected wide desktop workspace is 1,220+ usable pixels within the intentional 1,280px rail instead of requiring edge-to-edge. General browser smoke uses the same width requirement.
- `scripts/test-ux-browser.mjs` checks the home, PDF category, PDF Merge, Image Compressor, JSON Formatter, and Percentage Calculator across 320/390/768/1440px and light/dark themes; representative axe scans with WCAG tags, actual outline contrast, actual PDF/png/JSON file data, errors, keyboard search and favorites, and explicit blocked-module failure.
- Automated accessibility scans and viewport assertions are useful evidence, not a claim of universal accessibility or usability. Device/browser testing on real phones, screen-reader use and field conversion/engagement measurement remain valuable future validation.

There is no domain/DNS, advertising, monetization, pricing, privacy policy, external data, API or calculation engine redesign; no new runtime dependencies or invented tool results. Deployment should occur as one reviewed release after branch checks and preview validation.

CI follow-up: the real mobile Open Graph preview warning exposed 4.41:1 contrast between the initial light amber and warning tint. The deeper amber raises this to 5.53:1; shared dark notification text uses theme-appropriate contrast, rather than white on a light green/red background. The dedicated UX test reproduces the exact social-preview state and checks warning/error and success/error notification contrasts in both themes.
