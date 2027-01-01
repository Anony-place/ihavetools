# Media and document functionality audit

Scope: the 37 tools registered against the PDF, image and audio engines. All 37 were exercised through their actual generated tool pages in real Chromium 158, with direct downloads and independently inspected real files wherever applicable. No production result was synthesized by the test harness. The inputs were generated synthetic PDFs, PNG/JPEG/WebP images, PCM WAV and the repository's independently inspected 2-second MP4 fixture. The microphone test uses Chromium's synthetic microphone device, not a physical microphone.

Run the reproducible integration suite after the normal site build:

```sh
CHROMIUM_PATH=/path/to/chromium node scripts/test-upgrade-media.mjs
# optional focused rerun:
MEDIA_FILTER=pdf-sign CHROMIUM_PATH=/path/to/chromium node scripts/test-upgrade-media.mjs
# If Chromium is unavailable: actual DOM and binary subset only, not browser/hardware coverage
MEDIA_DOM=1 node scripts/test-upgrade-media.mjs
```

The test uses Playwright, sharp, pdf-lib, fflate and the installed `pdftotext` utility to validate exports. The normal full-browser run initially passed 35/37: the Markdown test erroneously required the first (hidden file input) element to be visible, and extraction erroneously rejected exactly 2 seconds even though the source audio duration is 2.000000 seconds (verified by ffprobe). Both test harness defects were corrected and both actual Chromium focused retests passed. The improved signature geometry and EXIF count/removal received additional focused actual Chromium retests. A subsequent **final, unfiltered Chromium run on the updated source passed all 37/37 tools with exit code 0**. The offline fallback also passed 17/17 actual DOM workflows plus pure binary regressions.

## Tool-by-tool evidence

| Tool | Actual functionality verified |
|---|---|
| PDF page size inspector | Reads two distinct page sizes from a generated PDF. |
| PDF text extractor | Extracts both source-page text strings from the real PDF text layer; rejects out-of-range pages. |
| PDF text watermark | Writes watermark to selected pages; output reparses as two-page PDF and exported text includes mark. |
| PDF metadata viewer | Reads actual title and author set in synthetic source. |
| PDF merge | Downloads real merged four-page PDF from two two-page inputs. |
| PDF rotate | Rotates only even page; output PDF rotations inspected. |
| PDF split | Downloads selected second page and preserves original page width. |
| PDF organizer | Reorders and rotates selected original pages; downloaded geometry verified. |
| PDF to image | Renders a red source rectangle at 1×; PNG dimensions and actual red pixel verified. |
| Image to PDF | Downloads one real PDF with source image dimensions. |
| PDF compress | Structure optimization writes valid two-page PDF preserving selectable text; reduction is not assumed. |
| Invoice generator | Blank sender/client; incomplete/negative data rejected, 25 genuine entered line items paginate without dropping last item or payment notes, discount/tax arithmetic and actual PDF text inspected. |
| PDF sign | Empty typed name rejected; actual visible signature image embedded, input edits disable stale download; a rotated cropped page is rendered by PDF.js and visible bottom-right position verified from pixels. |
| Markdown to PDF | Blank editor; actual heading, both separate code lines, all 120 characters of a long code line, its ending and closing text preserved in actual selectable PDF. |
| Image compressor | Actual JPEG from 80×40 source, ≤5 KiB; download decoded independently. |
| Bulk image resizer | Actual ZIP with two valid unique output PNGs and bad file rejected; independent dimensions 40×20 and 10×30. |
| Image resizer | Real resized 40×20 PNG. |
| Image cropper | Real cropped 20×10 PNG from chosen source coordinates. |
| Image rotator | Real 90° rotation changes 80×40 to 40×80. |
| Image converter | Real PNG conversion at source dimensions. |
| JPG to PNG | Real JPEG decoded/conversion produces valid PNG. |
| PNG to JPG | Real PNG decoded/conversion produces valid JPEG. |
| WebP to PNG | Real WebP decoded/conversion produces valid PNG. |
| JPG to WebP | Real JPEG decoded/conversion produces valid WebP. |
| Image metadata viewer | Reads actual dimensions and EXIF orientation from generated JPEG. |
| SVG optimizer | Real editable SVG; comments removed, coordinates rounded and meaningful double-space text preserved; malformed XML rejected. |
| Favicon generator | Actual uploaded image; valid nine-file ZIP, ICO directory with three entries, 512px PNG and actual manifest name; invalid upload clears old preview. |
| Image EXIF remover | Actual orientation-bearing JPEG with nonzero detected count; output JPEG decodes and has no EXIF block; progressive JPEG and trailing-data removal also verified. |
| Subtitle converter | Actual downloaded VTT cue with exact 1.5-second timestamp shift. |
| Video bitrate calculator | 80 seconds ×2 Mbps, no audio, gives theoretical 20 MB. |
| Slow motion calculator | 2 seconds at 120fps conformed to 30fps gives 8 seconds. |
| Tone generator | Real RIFF/WAVE PCM16 audio with nonzero samples, 44.1kHz, 0.2-second duration. |
| Audio trimmer | Real PCM WAV decoded and exports 0.2-second selected range. |
| Audio speed changer | Real 1-second PCM WAV decoded; 2× exports half-second WAV. |
| MP4 inspector | Actual H.264/AAC fixture yields correct 128×96 dimensions and avc1 codec. |
| Extract audio | Actual AAC audio in 2-second MP4 fixture decoded; real PCM WAV duration verified within codec/resampling tolerance. |
| Voice recorder | Actual browser recorder pipeline with synthetic microphone input; start, pause, resume, stop, decode, true PCM WAV download and clear verified. |

## Substantive fixes in this batch

- Invoice: no invented businesses, addresses, services, tax or prices prepopulated. Required actual invoice fields before export; positive quantities, 2-decimal unit prices, ordered dates, currency-rounded line totals/tax/discount and bounded amounts. Date defaults reflect local calendar. A multipage A4 layout wraps text, retains all 25 line items and payment terms, repeats headers and shows page count, rather than silently truncating at 22 items or fixed line length. Export errors are explicit for unsupported fonts/characters and oversized monetary columns. It does not certify a jurisdiction's tax or invoice requirements.
- Signature: blank typed name, revision invalidation for changes/date/clear and navigation, strict page number, transparent-padding trim, visible-page CropBox/rotation mapping and bounded image/date placement. A visual signature is not a certificate-based signature.
- Markdown PDF: blank by default with explicitly labeled optional example; multi-line fenced code is preserved and wraps by actual font width instead of slicing text; proportional text uses measured width; invalid font characters produce an error instead of a misleading altered PDF; file loads/exports cancel stale operations; real download initiation validated.
- SVG optimizer: blank input/explicit example, well-formed SVG validation, stale file load and output invalidation, correct source filename on download, text-node whitespace preservation, exponent-form coordinates not rounded incorrectly, explicit warning that optimization is not sanitization.
- Favicon generator: invalid/new upload no longer reuses old image; proper file lifecycle, no badge preview masquerading as selected uploaded file, generated archive uses consistent settings and checks download initiation.
- EXIF remover: real metadata field/chunk count instead of always zero caused by the wrong parser argument and wrong return property; report count unavailable when parser cannot establish it. JPEG scan parser removes selected metadata even between progressive scans and strips trailing data after EOI, retains Adobe APP14 for color decoding, rejects malformed marker streams. Decodes input and limits dimensions; PNG/WebP encoder verifies actual MIME type. Batch size/rejection and stale ZIP handling improved. Reports best-effort rather than proof of anonymization, and warns of changed EXIF rotation/color/animation.
- Voice recorder: serialized start/stop, bounded recording time (5 minutes of active recording), clears and navigation invalidate delayed permission/encoding callbacks and stop tracks, accurately identifies native container fallback instead of labeling compressed data as WAV, validates download initiation and resets stale player.

## Remaining evidence limits

- Actual downloads are generated locally from test files, not from users' private files.
- Tests do not certify all malformed PDFs, existing cryptographic signatures, form/bookmark fidelity, full-scale PDFs or all Unicode scripts; built-in PDF fonts are deliberately limited. Voice requires actual device permissions, secure context, browser recording/decoding support; physical hardware, long-session behavior, Safari/Firefox and all audio/video codecs not certified.
- JPEG metadata stripping is best effort, not a guarantee of deleting hidden data, location hints visible in the pixels, or anonymity. SVG optimization may change geometry and does not sanitize exported SVG. The test is not general cybersecurity certification.
- UI layout tests verify no page-level horizontal overflow at 390px for exercised workflows; not a comprehensive manual accessibility or cross-browser audit.
- Source changes are local to the three engine modules, an integration test script and this report. No commit, push or deployment was performed by the media worker.
