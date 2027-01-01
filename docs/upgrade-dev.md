# Developer, data, security, text, and SEO tool upgrade

## Scope and method
63 registered tool routes across five engines were audited. The existing site uses real local JavaScript, browser APIs and vendor libraries; no fake result generator or production mock backend was found in these engines. Explicit starter examples (including the Lorem Ipsum generator's intended placeholder-text function), reference constants and test fixtures are not fictitious live data and were retained where useful. Open Graph's initial prefilled sample was removed, and actual local image preview was added. No passwords, files, or real private user data were used in testing.

The independent suite `scripts/test-upgrade-dev.mjs` runs 58 real engine-level checks, then real Chromium UI workflows for the five UI-only tools and additional browser regressions. Run `DEV_ENGINE_ONLY=1 node scripts/test-upgrade-dev.mjs` for engine checks, or `CHROMIUM_PATH=/path/to/chromium node scripts/test-upgrade-dev.mjs` for the whole suite. All browser-generated data for tests is synthetic and deliberately local.

## Substantive fixes
- **Python 3 Playground:** replaced external Pyodide script with existing locally hosted versioned CPython 3 runtime bundle. Executes actual code, accepts supplied stdin lines and interactive prompts through a shared buffer in a cross-origin-isolated context, has EOF/Stop/reset, separate runtime loading and execution time limits, five-minute input wait limit, captures UTF-8 and mixed output streams in chronological order, bounds output. Explicitly states Web Workers are not security sandboxes and the standard library is available but additional packages are not bundled. Non-isolated context supplies stdin in advance and returns EOF on exhaustion.
- **JavaScript Playground:** bounded output to 1,000 console entries and 200,000 characters including returns; empty log lines now consume budget. Object/collection formatting depth, work and traversal bounded; the worker no longer expands entire Map or Set before slicing. Warns that user code can access browser APIs/network, instead of claiming security sandbox.
- **Open Graph Preview:** blank user-input fields rather than an auto-filled sample article; optional selected local PNG/JPEG/WebP produces actual image pixels in the share-card illustration and reports dimensions. No remote image fetched or local file uploaded; public image URL remains a separate generated-tag input. Clears/revokes object URL.
- **Base64 Encoder:** supports whitespace-only text inputs because spaces are meaningful bytes; still rejects empty/invalid decode.
- **JWT Decoder:** rejects noncanonical Base64URL pad bits in decoded header/payload through the strict decoder; still decode-only, never signature verification.
- **HTML/JS Formatters:** indentation changes clear stale results and invalidate in-flight formatter operations.
- **Cron Expression Parser:** preserves literal numeric Sunday 7 until final mapping to 0; 7-7 and 7/2 no longer select unrelated weekdays, and non-decimal step notation is rejected.
- **CSV to JSON:** type inference preserves leading-zero numeric-looking IDs as strings, while inferring genuine numbers/booleans.
- **Password Strength Checker:** masks test password by default with reveal toggle; scores Unicode by code point; recognizes exact short common passwords; all-identical Unicode strings are weak; avoids favoring predictable composition tricks. Heuristic only, not breach detection/entropy estimate.
- **Random String Generator:** copy buttons identify item positions rather than exposing generated strings as accessible action names.
- **Text helpers:** empty source no longer creates imaginary line/prefix results; Unicode combining marks preserved in title case, and generated slugs NFC-normalized for stable multilingual links.
- **URL Parser:** correctly parses bare host URLs with embedded full URLs in query/path, without mistaking the inner scheme for the outer scheme.
- **Sitemap and SEO URL validation:** requires explicit absolute HTTP(S) syntax; rejects ambiguous `https:example.test` while preserving existing validation and error messages.
- **QR SVG export:** validates color and module/margin inputs before producing standalone SVG; no arbitrary text injection into attributes.

## Per-route test evidence
| Tool | Actual assertion |
|---|---|
| html-live-preview | Chromium executes a button click handler in restricted iframe |
| json-formatter | Big integer token preserved; malformed JSON rejected |
| json-validator | Valid array, duplicate keys and malformed array |
| json-minifier | Whitespace removal without changing string/number tokens |
| base64-encoder | Unicode/whitespace roundtrip, invalid pad bits; real whitespace UI conversion |
| url-encoder | Unicode and percent encoding roundtrip, malformed escape rejection |
| uuid-generator | 32 real CSPRNG v4 values, variant/version, v7 timestamp |
| uuid-decoder | Nil UUID, v7 decode, malformed UUID rejected |
| timestamp-converter | Epoch, leap date, invalid calendar date |
| hash-generator | SHA-256 known vector with actual WebCrypto |
| regex-tester | Actual capture/match and syntax error |
| jwt-decoder | Synthetic local JWT claims and malformed Base64URL |
| html-formatter | Vendor parser, preformatted content preserved |
| css-formatter | Real format/minify, selector and calc preservation |
| js-formatter | Real parser formatting and invalid JavaScript rejection |
| text-hex-converter | UTF-8 emoji bytes roundtrip and invalid bytes |
| html-entity-converter | Escaping, numeric Unicode decoding and invalid reference |
| json-string-escape | Exact escaped string roundtrip and non-string rejection |
| number-base-converter | Exact 64-bit integer conversion; invalid digit |
| json-pointer-lookup | Exact unsafe-integer token, escaped path; missing path |
| json-compare | Object ordering irrelevant; array change exact path |
| markdown-preview | Heading/bold conversion and script neutralization |
| cron-expression-parser | Sunday alias/step/range and next UTC run |
| python-playground | Real local CPython arithmetic, UTF-8, sequential input(), pre-supplied input, EOF and Stop |
| javascript-playground | Real asynchronous worker output, return, runtime exception and bounded output |
| sql-formatter | SQL formatting and literal preservation |
| csv-column-extractor | Quoted field, leading zeros, column reorder and invalid index |
| csv-viewer | Actual filtered row and CSV export |
| json-to-typescript | Inferred structural type and duplicate key rejection |
| csv-to-json | Leading-zero IDs preserved while numbers/booleans inferred |
| json-to-csv | Actual escaped CSV and wrong root type rejection |
| json-lines-converter | Both directions and malformed line |
| yaml-to-json | Real nested YAML scalar/list parsing; duplicate key |
| password-generator | Real CSPRNG and required selected character types |
| password-strength-checker | Short common word, repeated emoji and strong synthetic string; masked UI |
| random-string-generator | Unicode alphabet and unbiased CSPRNG selection input bounds |
| text-cleaner | CRLF and whitespace normalization |
| line-filter | Case-insensitive filtering and empty source |
| line-prefix-suffix | Nonblank lines and empty source |
| list-comparison | Case-insensitive set intersection with original casing |
| word-counter | Word/paragraph counts and timing estimate |
| character-counter | Unicode code point/whitespace counts |
| line-counter | Mixed line endings and blank lines |
| case-converter | Camel to snake, Unicode combining marks preserved |
| remove-duplicate-lines | Case-insensitive deduplication |
| line-numbering | Start/increment/nonblank handling; invalid increment |
| url-extractor | Correct extraction/deduplication with punctuation |
| text-find-replace | Literal dollar special sequence preserved and count |
| text-sorter | Natural numeric sorting of file names |
| text-diff | Actual LCS additions/removals/same count |
| slug-generator | Accents and canonically normalized Bengali |
| lorem-ipsum-generator | Requested number of intentionally generated placeholder words |
| morse-code-translator | Actual encoded/decoded letters and malformed group rejection |
| youtube-timestamp-link | Time conversion and exact link string; invalid time |
| meta-tag-generator | Chromium escaped generated title and description and invalid URL rejection |
| robots-txt-generator | Actual policy text, local path matching |
| sitemap-generator | XML escape and explicit URL scheme rejection |
| open-graph-preview | Chromium actual tags, no remote image fetch, selected synthetic PNG local pixel preview |
| url-parser | Bare host with nested URL in query; explicit localhost port |
| keyword-density-checker | Actual occurrence count and denominator |
| youtube-thumbnail-downloader | Valid ID, deterministic CDN URL and incorrect host rejection only; no protected media fetched |
| qr-code-generator | Real vendored generator produces UTF-8 modules and SVG; rejects bad color |
| qr-code-scanner | Independent jsQR decode of generated actual pixel matrix, including Unicode emoji |

## Verification boundaries
- Browser checks use Chromium on the local test server, not the final deployed URL.
- The test server supplies cross-origin isolation headers matching the intended production configuration. Production interactive Python still requires verification after deployment.
- No external YouTube CDN asset was retrieved; URL construction and invalid input are tested. Third-party CDN availability, CORS and download permissions may vary. Physical camera QR scanning and every user device are not certified.
- SEO previews are illustrations, not a guarantee of external social platform rendering, cache behavior or search rank. Local robots simulation is explicitly approximate.
- Password strength is local heuristic, not a breach database or guarantee. Worker execution is not protection against malicious user-supplied programs.
- Existing broader tests and root's consolidated release gate are separate; there was no branch push or deployment by this workstream.
