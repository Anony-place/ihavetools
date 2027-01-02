// =============================================================================
// iHaveTools — Supplemental build-time SEO & editorial content.
// Imported only by assets/js/registry.js (build & test time, never bundled into
// browser runtime). Gives 100% of tools an authored guide + custom FAQs, gives
// every category hub workflow copy + structured FAQs, and tunes global rankings.
// =============================================================================

export const GLOBAL_POPULARITY = {
  'json-formatter': 99,
  'pdf-merge': 98,
  'image-compressor': 97,
  'word-counter': 96,
  'password-generator': 95,
  'mortgage-calculator': 94,
  'markdown-preview': 93,
  'qr-code-generator': 92,
  'percentage-calculator': 92,
  'image-to-pdf': 91,
  'cron-expression-parser': 91,
  'jpg-to-png': 91,
  'yaml-to-json': 90,
  'pdf-split': 90,
  'base64-encoder': 90,
  'age-calculator': 90,
  'bmi-calculator': 89,
  'png-to-jpg': 89,
  'uuid-generator': 89,
  'text-diff': 89,
  'compound-interest-calculator': 88,
  'json-validator': 88,
  'image-resizer': 88,
  'qr-code-scanner': 88,
  'regex-tester': 88,
  'jwt-decoder': 87,
  'csv-to-json': 87,
  'length-converter': 87,
  'color-contrast-checker': 87,
  'pdf-to-image': 87,
  'sip-calculator': 86,
  'emi-calculator': 86,
  'cgpa-calculator': 86,
  'income-tax-calculator': 85,
  'spin-wheel': 85,
  'typing-speed-test': 85,
  'webp-to-png': 85,
  'youtube-thumbnail-downloader': 85,
  'hash-generator': 85,
  'timestamp-converter': 85,
  'image-cropper': 84,
  'case-converter': 84,
  'url-encoder': 84,
  'character-counter': 84,
  'date-difference': 84,
  'scientific-calculator': 84,
  'tip-calculator': 83,
  'meta-tag-generator': 83,
  'open-graph-preview': 83,
  'weight-converter': 83,
};

export const TOOL_GUIDES = {
  'html-formatter': [
    { h: 'When to format vs minify HTML', p: 'Formatting adds consistent indentation and line breaks so nested elements, unclosed tags and attributes are easier to inspect during debugging or code review. Minifying strips redundant whitespace and comments to shrink payload size when deploying static templates.' },
    { h: 'What the formatter preserves', list: [
      'Inline whitespace inside <pre>, <code> and <textarea> blocks is respected so code snippets and preformatted text stay intact.',
      'Formatting runs locally with Prettier’s HTML parser rather than sending templates to an external server.',
      'Syntax errors such as mismatched closing tags are flagged instead of silently producing broken markup.',
    ] },
    { h: 'Next steps for front-end markup', links: [
      { id: 'html-live-preview', label: 'HTML Live Preview', note: 'render formatted HTML in a sandboxed iframe' },
      { id: 'html-entity-converter', label: 'HTML Entity Converter', note: 'escape special characters before embedding text' },
      { id: 'css-formatter', label: 'CSS Formatter', note: 'clean up linked stylesheets alongside your markup' },
    ] },
  ],
  'css-formatter': [
    { h: 'Beautifying stylesheets for readability', p: 'Consistent indentation, spacing around combinators and clean property ordering make large stylesheets far faster to audit. Minifying reverses the process for production bundles by removing comments and unnecessary spaces.' },
    { h: 'Practical stylesheet tips', list: [
      'Check selector specificity and media queries after formatting so cascade overrides are easy to trace.',
      'Minify only as a build or export step and keep the readable source file in version control.',
      'Verify color tokens meet readability requirements when editing theme variables.',
    ] },
    { h: 'Related styling tools', links: [
      { id: 'color-contrast-checker', label: 'Color Contrast Checker', note: 'check WCAG AA and AAA contrast on foreground/background pairs' },
      { id: 'hex-rgb-converter', label: 'HEX / RGB / HSL Converter', note: 'convert CSS color values between formats' },
      { id: 'html-formatter', label: 'HTML Formatter', note: 'format the HTML documents that use your stylesheet' },
    ] },
  ],
  'js-formatter': [
    { h: 'Why consistent JavaScript formatting matters', p: 'Clean indentation, uniform quotes and predictable line wrapping eliminate style noise in pull requests and expose subtle bugs such as missing braces or accidental automatic semicolon insertion.' },
    { h: 'Formatting vs production bundling', list: [
      'Prettier-based formatting parses modern ES syntax locally in your browser without executing the code.',
      'Basic minification reduces whitespace and comments for quick snippets, while full production apps benefit from tree-shaking bundlers.',
      'Never paste secret API keys into third-party websites; local browser formatting keeps internal scripts on your device.',
    ] },
    { h: 'Helpful developer companions', links: [
      { id: 'json-formatter', label: 'JSON Formatter', note: 'pretty-print and validate JSON payloads and configs' },
      { id: 'regex-tester', label: 'Regex Tester', note: 'test JavaScript regular expressions with live matches' },
      { id: 'json-to-typescript', label: 'JSON to TypeScript', note: 'generate TypeScript interfaces from sample JSON data' },
    ] },
  ],
  'extract-audio': [
    { h: 'How local audio extraction works', p: 'Your browser decodes the video file’s audio track using the Web Audio API and encodes the uncompressed samples into a standard 16-bit PCM WAV file. Nothing leaves your device, which is helpful for interviews, screen recordings and private footage.' },
    { h: 'Codec support and file size limits', list: [
      'Only video and audio codecs supported by your current browser can be decoded (for example H.264/AAC MP4 or VP9/Opus WebM).',
      'DRM-protected streams or very long high-bitrate recordings may fail or exceed available browser memory.',
      'Because WAV is uncompressed, the exported audio file can be larger than a compressed MP3 or AAC track.',
    ] },
    { h: 'Edit the extracted WAV', links: [
      { id: 'audio-trimmer', label: 'Audio Trimmer', note: 'cut the exact start and end range from the extracted audio' },
      { id: 'audio-speed-changer', label: 'Audio Speed Changer', note: 'adjust playback speed or volume level' },
      { id: 'mp4-inspector', label: 'MP4 Inspector', note: 'check codecs, duration and bitrate inside an MP4 file' },
    ] },
  ],
  'mp4-inspector': [
    { h: 'What ISO BMFF / MP4 atoms tell you', p: 'MP4, M4V and MOV containers store media in nested boxes (atoms) such as ftyp (brand), moov (metadata and track headers) and mdat (encoded media samples). Reading these headers reveals container compatibility, resolution, codec FourCC codes and average bitrate without re-encoding.' },
    { h: 'Common diagnostic checks', list: [
      'Fast-start web playback works best when the moov box appears before mdat so browsers can seek before downloading the entire file.',
      'Codec identifiers like avc1 (H.264), hvc1/hev1 (HEVC) or mp4a (AAC) help diagnose why a video plays in one browser but not another.',
      'Files are capped at 100 MiB and parsed directly in browser memory; unusual fragmented or proprietary boxes may only be partially decoded.',
    ] },
    { h: 'Related video & audio tools', links: [
      { id: 'extract-audio', label: 'Extract Audio from Video', note: 'pull the audio track out as a local WAV file' },
      { id: 'video-bitrate-calculator', label: 'Video Bitrate Calculator', note: 'estimate file size from duration and target bitrate' },
      { id: 'slow-motion-calculator', label: 'Slow-Motion Calculator', note: 'calculate playback duration across frame rates' },
    ] },
  ],
  'tone-generator': [
    { h: 'Choosing frequency and waveform', p: 'Pure sine waves contain only the fundamental frequency, making them standard for basic audio-routing checks and tuning references (such as A4 at 440 Hz). Square, sawtooth and triangle waves add harmonic overtones useful for testing audio filters or synthesizer patches.' },
    { h: 'Safe listening guidelines', list: [
      'Start with your system volume low before pressing Play, especially above 2 kHz where human hearing is most sensitive.',
      'Some speakers cannot reproduce very low test tones. Choose an audible, comfortable range and keep the volume low.',
      'Exported WAV downloads use standard 16-bit PCM so they open reliably in any DAW or audio editor.',
    ] },
    { h: 'More local audio tools', links: [
      { id: 'audio-trimmer', label: 'Audio Trimmer', note: 'trim recordings or exported tones to exact timestamps' },
      { id: 'audio-speed-changer', label: 'Audio Speed Changer', note: 'change tempo and gain on audio clips' },
    ] },
  ],
  'audio-trimmer': [
    { h: 'Precise local audio clipping', p: 'Load an MP3, WAV, OGG or M4A recording, set the start and end seconds you want to keep, and export a clean 16-bit WAV file. Decoding and slicing happen locally through Web Audio so podcasts, voice memos and rehearsals stay private.' },
    { h: 'Tips for clean edits', list: [
      'Preview the selected range before exporting so clipped words or abrupt breaths can be adjusted immediately.',
      'Keep a small 0.1–0.2 second margin before speech starts to avoid harsh cut-ins.',
      'Browser memory determines the practical maximum clip length, and decode/export times depend on the device and input file.',
    ] },
    { h: 'Related audio workflows', links: [
      { id: 'audio-speed-changer', label: 'Audio Speed Changer', note: 'speed up, slow down or boost volume on the trimmed clip' },
      { id: 'extract-audio', label: 'Extract Audio from Video', note: 'grab audio from a video file before trimming it' },
      { id: 'tone-generator', label: 'Tone Generator', note: 'generate calibration tones or reference notes' },
    ] },
  ],
  'audio-speed-changer': [
    { h: 'How speed and gain processing work', p: 'Adjusting playback rate between 0.25× and 4× resamples the decoded audio buffer locally, which changes both tempo and pitch (classic tape-speed behavior). Volume gain from 10% to 300% scales the waveform and clamps samples outside the supported range, which can cause audible hard clipping.' },
    { h: 'Common uses', list: [
      'Speeding up long voice notes or lecture recordings for faster review.',
      'Slowing down musical riffs or spoken phrases to transcribe difficult sections.',
      'Adjusting the gain of quiet microphone recordings; listen for clipping or distortion before sharing.',
    ] },
    { h: 'Related audio utilities', links: [
      { id: 'audio-trimmer', label: 'Audio Trimmer', note: 'cut silence or unwanted sections before changing speed' },
      { id: 'extract-audio', label: 'Extract Audio from Video', note: 'extract an audio track from MP4 or WebM videos' },
    ] },
  ],
  'lorem-ipsum-generator': [
    { h: 'Why designers use placeholder copy', p: 'Neutral Latin-derived placeholder copy lets reviewers judge typography, line length, vertical rhythm and responsive wrapping without getting distracted by unfinished draft wording.' },
    { h: 'Best practices for layout testing', list: [
      'Test both short and long text counts to verify cards, buttons and navigation do not overflow.',
      'Switch to real domain copy before final QA so line breaks, hyphenation and translations are validated honestly.',
      'Pair word or paragraph output with a character counter when designing strict UI slots like meta descriptions or card subtitles.',
    ] },
    { h: 'Related writing & text tools', links: [
      { id: 'word-counter', label: 'Word Counter', note: 'measure word count and reading time of real drafts' },
      { id: 'character-counter', label: 'Character Counter', note: 'check exact character limits for UI fields and social posts' },
      { id: 'case-converter', label: 'Case Converter', note: 'transform headings between title, sentence and upper case' },
    ] },
  ],
  'tip-calculator': [
    { h: 'Quick tip calculation and group splitting', p: 'Enter the subtotal or bill total, pick a common tip percentage (such as 10%, 15%, 18% or 20%), and divide evenly across any number of people. Optional rounding lets you round the final total or per-person share up to the nearest whole unit for clean cash or card splits.' },
    { h: 'Worked example', table: {
      head: ['Bill', 'Tip %', 'Tip amount', 'Total', 'Split (4 people)'],
      rows: [
        ['84.00', '15%', '12.60', '96.60', '24.15 each'],
        ['84.00', '18%', '15.12', '99.12', '24.78 each'],
        ['84.00', '20%', '16.80', '100.80', '25.20 each'],
      ],
    } },
    { h: 'Helpful everyday calculators', links: [
      { id: 'percentage-calculator', label: 'Percentage Calculator', note: 'compute any percentage increase, decrease or share' },
      { id: 'discount-calculator', label: 'Discount Calculator', note: 'calculate sale prices and stacked discounts' },
      { id: 'budget-calculator', label: 'Budget Calculator', note: 'plan monthly dining and living budgets' },
    ] },
  ],
  'length-converter': [
    { h: 'Exact international length definitions', p: 'Modern imperial and US customary length units are defined directly in terms of the metre: 1 inch is exactly 25.4 mm, 1 foot is 0.3048 m, 1 yard is 0.9144 m, and 1 statute mile is 1,609.344 m. Using exact SI factors avoids cumulative rounding drift.' },
    { h: 'Common conversion reference', table: {
      head: ['From', 'Exact equivalent'],
      rows: [
        ['1 inch (in)', '2.54 cm (25.4 mm)'],
        ['1 foot (ft)', '30.48 cm (0.3048 m)'],
        ['1 mile (mi)', '1.609344 km'],
        ['1 nautical mile (nmi)', '1.852 km'],
      ],
    } },
    { h: 'More unit converters', links: [
      { id: 'area-converter', label: 'Area Converter', note: 'convert square metres, square feet, acres and hectares' },
      { id: 'weight-converter', label: 'Weight Converter', note: 'convert kilograms, grams, pounds and ounces' },
      { id: 'pixels-to-inches-converter', label: 'Pixels to Inches Converter', note: 'convert print pixels to inches or centimetres at a given DPI' },
    ] },
  ],
  'weight-converter': [
    { h: 'International avoirdupois and metric mass units', p: 'In the international avoirdupois system used for everyday weight in the US and UK, 1 pound is defined as exactly 0.45359237 kilograms and contains 16 ounces. One UK stone equals 14 pounds, while one metric tonne equals 1,000 kilograms.' },
    { h: 'Quick weight reference', table: {
      head: ['Unit', 'Exact metric value'],
      rows: [
        ['1 ounce (oz)', '28.349523125 g'],
        ['1 pound (lb)', '0.45359237 kg'],
        ['1 stone (st)', '6.35029318 kg'],
        ['1 US short ton', '907.18474 kg'],
      ],
    } },
    { h: 'Related measurement converters', links: [
      { id: 'length-converter', label: 'Length Converter', note: 'convert metric and imperial distances' },
      { id: 'volume-converter', label: 'Volume Converter', note: 'convert litres, millilitres, cups and gallons' },
      { id: 'bmi-calculator', label: 'BMI Calculator', note: 'calculate Body Mass Index using metric or imperial units' },
    ] },
  ],
  'area-converter': [
    { h: 'Why squared units scale differently', p: 'Area scales with the square of length. Because 1 foot is 0.3048 metres, 1 square foot is 0.3048 × 0.3048 = 0.09290304 square metres — roughly 10.7639 sq ft per square metre. Real estate listings, land parcels and floor plans frequently mix these systems.' },
    { h: 'Common land & floor area equivalents', table: {
      head: ['Unit', 'Equivalent'],
      rows: [
        ['1 sq metre (m²)', '10.76391 sq ft'],
        ['1 acre', '43,560 sq ft (4,046.856 m²)'],
        ['1 hectare (ha)', '10,000 m² (2.47105 acres)'],
        ['1 sq mile', '640 acres (2.58999 km²)'],
      ],
    } },
    { h: 'Related converters', links: [
      { id: 'length-converter', label: 'Length Converter', note: 'convert linear room dimensions before calculating area' },
      { id: 'circle-calculator', label: 'Circle Calculator', note: 'compute circle area and circumference from radius or diameter' },
    ] },
  ],
  'password-strength-checker': [
    { h: 'What a local heuristic check can and cannot tell you', p: 'This tool inspects a sample password locally for basic traits such as length, character variety, repeated sequences and common patterns. It is useful for learning why longer passphrases resist guessing, but it cannot verify breach exposure or model every attacker dictionary.' },
    { h: 'How to create genuinely strong credentials', list: [
      'Prefer long, unique passwords (14+ random characters or 4–5 unrelated words) generated by a cryptographic source.',
      'Never reuse the same password across email, banking and everyday accounts.',
      'Store unique credentials in a trusted password manager and enable two-factor authentication wherever supported.',
    ] },
    { h: 'Related security tools', links: [
      { id: 'password-generator', label: 'Password Generator', note: 'generate strong random passwords with WebCrypto' },
      { id: 'random-string-generator', label: 'Random String Generator', note: 'create random tokens, keys and invite codes' },
      { id: 'hash-generator', label: 'Hash Generator', note: 'compute SHA-256 and SHA-512 digests locally' },
    ] },
  ],
  'random-string-generator': [
    { h: 'Cryptographically strong browser randomness', p: 'Each character is selected using window.crypto.getRandomValues() with rejection sampling so every symbol in your chosen alphabet has an equal probability. Everything runs locally in your browser tab without touching any server.' },
    { h: 'Choosing the right alphabet', list: [
      'Enable the no-look-alike option (omitting 0/O and 1/l/I) for human-typed invite codes, serial keys or recovery vouchers.',
      'Use full alphanumeric or hexadecimal alphabets for API tokens, webhook secrets and session identifiers.',
      'Longer strings multiply the search space exponentially: 32 hex characters provide 128 bits of entropy.',
    ] },
    { h: 'Related security & developer generators', links: [
      { id: 'password-generator', label: 'Password Generator', note: 'generate memorable or symbol-rich account passwords' },
      { id: 'uuid-generator', label: 'UUID Generator', note: 'create RFC-compliant v4 and v7 UUIDs in bulk' },
      { id: 'random-number-generator', label: 'Random Number Generator', note: 'draw cryptographically random integers in a custom range' },
    ] },
  ],
  'image-metadata-viewer': [
    { h: 'What image headers contain', p: 'Digital photos in JPEG format often embed EXIF tags recording camera make, model, capture timestamp, orientation and exposure settings, while PNG files store structured chunks such as IHDR (dimensions and color type), tEXt and iTXt metadata.' },
    { h: 'Important privacy scope note', list: [
      'This tool reads selected EXIF tags and PNG chunks locally to help you inspect common fields.',
      'It is a partial inspector — an empty tag list does not prove an image is completely free of XMP, ICC or proprietary vendor metadata.',
      'To strip embedded metadata before sharing, re-export the image via a canvas-based converter or compressor.',
    ] },
    { h: 'Related local image tools', links: [
      { id: 'image-compressor', label: 'Image Compressor', note: 're-encode images locally to shrink size and drop EXIF blocks' },
      { id: 'image-converter', label: 'Image Converter', note: 'convert between PNG, JPEG and WebP in your browser' },
      { id: 'image-resizer', label: 'Image Resizer', note: 'resize dimensions before publishing to the web' },
    ] },
  ],
  'color-picker': [
    { h: 'Picking and converting brand colors', p: 'Select any color with the native picker or supported screen eyedropper to inspect its HEX, RGB and HSL values side by side. Automatic tints and shades give you instant hover, border and subtle surface variants without opening a heavy design app.' },
    { h: 'Working across CSS color models', list: [
      'HEX (#4f46e5) is compact and ubiquitous in design tokens and style guides.',
      'HSL makes it easy to adjust lightness and saturation while keeping the exact same hue.',
      'Always test text-on-background combinations for accessibility before locking in a palette.',
    ] },
    { h: 'Related color tools', links: [
      { id: 'color-contrast-checker', label: 'Color Contrast Checker', note: 'verify WCAG AA and AAA contrast ratios' },
      { id: 'hex-rgb-converter', label: 'HEX / RGB / HSL Converter', note: 'convert existing color codes including alpha channels' },
      { id: 'palette-generator', label: 'Color Palette Generator', note: 'build complementary and analogous color palettes' },
    ] },
  ],
  'hex-rgb-converter': [
    { h: 'Converting between HEX, RGB and HSL', p: 'Paste a 3-, 4-, 6- or 8-digit HEX code, an rgb()/rgba() function or an hsl()/hsla() value to translate it instantly into every standard CSS notation with a live color swatch.' },
    { h: 'Alpha transparency reference', table: {
      head: ['Opacity', 'HEX alpha suffix', 'CSS rgba alpha'],
      rows: [
        ['100%', 'FF', '1'],
        ['75%', 'BF', '0.75'],
        ['50%', '80', '0.5'],
        ['25%', '40', '0.25'],
      ],
    } },
    { h: 'More color utilities', links: [
      { id: 'color-picker', label: 'Color Picker', note: 'visually pick colors and generate tints and shades' },
      { id: 'color-contrast-checker', label: 'Color Contrast Checker', note: 'check readability of text and background pairs' },
    ] },
  ],
  'color-contrast-checker': [
    { h: 'Understanding WCAG 2.1 contrast thresholds', p: 'WCAG calculates relative luminance from sRGB values and compares foreground and background as a ratio from 1:1 (identical) to 21:1 (black on white). Higher ratios keep body text, form labels and buttons legible across screens, bright sunlight and varying vision.' },
    { h: 'WCAG 2.1 pass thresholds', table: {
      head: ['Level', 'Normal text', 'Large text (18pt / 14pt bold)'],
      rows: [
        ['AA (standard target)', '4.5 : 1', '3.0 : 1'],
        ['AAA (enhanced)', '7.0 : 1', '4.5 : 1'],
      ],
    } },
    { h: 'Related color & CSS tools', links: [
      { id: 'color-picker', label: 'Color Picker', note: 'pick darker shades or lighter tints until contrast passes' },
      { id: 'palette-generator', label: 'Color Palette Generator', note: 'generate harmonious palettes for light and dark UIs' },
      { id: 'css-formatter', label: 'CSS Formatter', note: 'format your updated theme variables cleanly' },
    ] },
  ],
  'url-parser': [
    { h: 'Anatomy of a web URL', p: 'A standard URL splits cleanly into protocol/scheme, host (hostname + optional port), pathname, query string parameters and hash fragment. Inspecting decoded query parameters in a structured table makes debugging OAuth callbacks, UTM tracking links and API requests far easier.' },
    { h: 'What to watch for when debugging links', list: [
      'Query parameters with percent-encoding (%20, %2F, %3D) are automatically decoded so nested URLs and tokens are readable.',
      'Hash fragments (#section) are handled in the browser and are never sent to the web server in HTTP requests.',
      'Default ports (80 for HTTP, 443 for HTTPS) are omitted by the browser’s standard URL serializer.',
    ] },
    { h: 'Related web & developer tools', links: [
      { id: 'url-encoder', label: 'URL Encoder / Decoder', note: 'encode or decode query parameters safely' },
      { id: 'slug-generator', label: 'Slug Generator', note: 'turn article titles into clean URL paths' },
      { id: 'meta-tag-generator', label: 'Meta Tag Generator', note: 'build canonical and social tags for your URLs' },
    ] },
  ],
  'random-number-generator': [
    { h: 'Unbiased cryptographic integer generation', p: 'Unlike Math.random(), this generator draws bytes from window.crypto.getRandomValues() and uses rejection sampling to avoid modulo bias across your chosen inclusive minimum and maximum bounds.' },
    { h: 'Limits and fair-use notes', list: [
      'The inclusive span is bounded to 4,294,967,296 (2³²) values per draw so 32-bit uniform sampling stays exact.',
      'Enable unique draws when picking giveaway winners, sampling list indices or shuffling numbers without repeats.',
      'Browser WebCrypto is suitable for classroom picks, games and simulations, not audited regulated lotteries.',
    ] },
    { h: 'Related random & decision tools', links: [
      { id: 'dice-roller', label: 'Dice Roller', note: 'roll multiple tabletop RPG or board-game dice and read their total' },
      { id: 'spin-wheel', label: 'Spin the Wheel', note: 'pick randomly from a list of names or choices' },
      { id: 'random-string-generator', label: 'Random String Generator', note: 'generate random alphanumeric codes and tokens' },
    ] },
  ],
  'dice-roller': [
    { h: 'Tabletop and board-game dice in your browser', p: 'Roll between 1 and 12 dice at once. Choose a listed type: d4, d6, d8, d10, d12, d20 or d100. The browser cryptographic random source selects faces and the current result shows individual values and their combined total.' },
    { h: 'Common dice presets', list: [
      '1d20 for attack rolls, saving throws and skill checks in tabletop RPGs.',
      '2d6 or 3d6 for board games, damage rolls and ability score generation.',
      '1d100 (percentile die) for random encounter tables and probability drills.',
    ] },
    { h: 'More quick utilities', links: [
      { id: 'random-number-generator', label: 'Random Number Generator', note: 'draw exact random integers in any range' },
      { id: 'spin-wheel', label: 'Spin the Wheel', note: 'spin a custom wheel for group decisions' },
    ] },
  ],
};

export const TOOL_FAQS = {
  'json-minifier': [
    { q: 'Does minifying JSON change my data or key order?', a: 'No. Minifying only removes insignificant whitespace and line breaks outside strings; every key, value, array order and string content remains intact.' },
    { q: 'What happens if my JSON has syntax errors?', a: 'The minifier validates your input first and reports the error location instead of outputting corrupted JSON.' },
    { q: 'Is my JSON sent to a server when minifying?', a: 'No. Parsing and minification run entirely inside your browser tab.' },
  ],
  'url-encoder': [
    { q: 'What is the difference between encodeURIComponent and encodeURI?', a: 'encodeURIComponent encodes characters like /, ?, & and = so a string can safely sit inside a single query parameter value. encodeURI preserves full URL structure.' },
    { q: 'Why do spaces become %20 or +?', a: 'Percent-encoding represents spaces as %20 in standard URIs, while HTML form query strings sometimes use + for spaces.' },
    { q: 'Does decoding handle international UTF-8 characters?', a: 'Yes. Valid UTF-8 percent-encoded sequences decode cleanly back to accented letters, non-Latin scripts and emoji.' },
  ],
  'regex-tester': [
    { q: 'Which regular expression flavor does this tester use?', a: 'It runs JavaScript’s native RegExp engine inside an isolated Web Worker with a timeout guard to protect your browser tab from catastrophic backtracking.' },
    { q: 'Why do I only see one match without the g flag?', a: 'Without the global (g) flag, standard JavaScript regular expressions stop after the first match. Turn on g to highlight every match in the sample text.' },
    { q: 'Are capture groups and named groups displayed?', a: 'Yes. Indexed capture groups and named groups (?<name>...) appear in the match breakdown table.' },
  ],
  'jwt-decoder': [
    { q: 'Does decoding a JWT verify its cryptographic signature?', a: 'No. Decoding inspects the Base64URL-encoded header and payload claims locally; signature verification always requires the server’s secret or public key.' },
    { q: 'Is it safe to paste tokens into this tool?', a: 'Decoding happens strictly in your browser with no network upload, though you should still avoid sharing sensitive production tokens on untrusted devices.' },
    { q: 'Which timestamp claims are automatically formatted?', a: 'Standard numeric JWT claims such as exp (expiration), iat (issued at) and nbf (not before) are translated into readable UTC and local dates.' },
  ],
  'html-formatter': [
    { q: 'Does the HTML formatter execute scripts inside my markup?', a: 'No. Your HTML is parsed as plain source text by Prettier locally and is never rendered or executed on this page.' },
    { q: 'Can I choose between 2-space and 4-space indentation?', a: 'Yes. Select your preferred indent width before formatting, or switch to minify mode to compact whitespace.' },
    { q: 'Are inline style and script blocks preserved?', a: 'Yes. Inline blocks are retained cleanly while surrounding HTML tags are neatly indented.' },
  ],
  'css-formatter': [
    { q: 'Does the CSS formatter support modern CSS features like variables and grid?', a: 'Yes. It parses standard CSS custom properties, media queries, flexbox, grid and modern selectors locally.' },
    { q: 'Will minifying CSS break calc() expressions?', a: 'No. Required spaces around operators inside calc() are preserved so layouts continue working accurately.' },
    { q: 'Does my stylesheet get uploaded anywhere?', a: 'No. Formatting and minifying run completely client-side in your browser.' },
  ],
  'js-formatter': [
    { q: 'Does the JavaScript formatter run my code?', a: 'No. It parses your script as static syntax using Prettier’s standalone parser without evaluating or executing any statement.' },
    { q: 'Does it support ES modules and async/await syntax?', a: 'Yes. Modern JavaScript syntax including import/export, arrow functions, optional chaining and async/await is supported.' },
    { q: 'What happens if there is a syntax error in my snippet?', a: 'The tool highlights the parser error message with line and column context so you can fix it before formatting.' },
  ],
  'extract-audio': [
    { q: 'Which video formats can have audio extracted?', a: 'Any video format your current browser can natively decode (commonly MP4 with AAC audio or WebM with Opus/Vorbis).' },
    { q: 'What output audio format is generated?', a: 'The decoded audio is exported locally as 16-bit PCM WAV. Browser decoding may resample audio; export cannot recover information already lost in the source.' },
    { q: 'Is my video file uploaded to a remote server?', a: 'No. Decoding and WAV export happen directly inside your browser.' },
  ],
  'mp4-inspector': [
    { q: 'Why is there a 100 MiB file limit?', a: 'Reading container boxes happens in browser memory; capping files at 100 MiB reduces memory pressure; larger or complex inputs can still be slow or fail on some devices.' },
    { q: 'Does this tool modify or re-encode my video?', a: 'No. It is strictly read-only and inspects container box headers without changing the original file.' },
    { q: 'Why might a valid video show partial details?', a: 'Non-standard box layouts, fragmented streams or uncommon vendor atoms may expose fewer metadata fields than standard progressive MP4 files.' },
  ],
  'tone-generator': [
    { q: 'What frequency range can I generate?', a: 'You can generate tones from 1 Hz up to 20,000 Hz (20 kHz) using sine, square, sawtooth or triangle waveforms.' },
    { q: 'Can I download the tone as an audio file?', a: 'Yes. You can export the selected frequency, waveform and duration as a standard 16-bit WAV file.' },
    { q: 'Why can I not hear very low or very high frequencies?', a: 'Hearing sensitivity and speaker or headphone frequency response vary. Inaudibility does not establish a hearing issue; do not raise the volume to compensate. This is not calibrated diagnostic equipment.' },
  ],
  'audio-trimmer': [
    { q: 'Which input audio formats work in the trimmer?', a: 'Most formats supported by your browser’s Web Audio decoder, including MP3, WAV, OGG and M4A.' },
    { q: 'Why does the trimmed download save as WAV?', a: 'Exporting 16-bit PCM WAV avoids another lossy encoding step after decoding when your browser supports the source. The browser decoder can resample audio; export cannot restore information lost in the source.' },
    { q: 'Does trimming upload my audio recording?', a: 'No. Decoding, preview playback and trimming happen locally on your device.' },
  ],
  'audio-speed-changer': [
    { q: 'Does changing speed also change pitch?', a: 'Yes. This tool resamples the audio buffer directly (like changing playback rate), so faster speeds raise pitch and slower speeds lower it.' },
    { q: 'How high can I boost quiet audio volume?', a: 'You can scale volume from 10% up to 300%, from the decoded samples; values outside the supported range are hard-clipped, so reduce gain if peaks distort.' },
    { q: 'Is the original audio file altered?', a: 'No. Your source file stays untouched and a new 16-bit WAV file is generated for download.' },
  ],
  'line-counter': [
    { q: 'How are blank lines counted?', a: 'Lines containing only spaces or tabs are counted as blank lines, while lines with at least one visible character are counted as non-empty.' },
    { q: 'Does it handle Windows (CRLF) and Unix (LF) line endings?', a: 'Yes. Both \\r\\n and \\n line breaks are normalized accurately so counts match across operating systems.' },
    { q: 'Does it show the length of the longest line?', a: 'Yes. Alongside total, non-empty and blank line counts, the tool reports the longest line’s character length.' },
  ],
  'case-converter': [
    { q: 'Which text cases are supported?', a: 'Eleven styles including UPPER CASE, lower case, Title Case, Sentence case, camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE and more.' },
    { q: 'Can I upload a local text file instead of pasting?', a: 'Yes. You can import plain UTF-8 text files locally, convert them in one click and download the updated text.' },
    { q: 'Does it work with accented and non-Latin text?', a: 'Yes. Unicode characters and scripts are handled using standard locale-aware case rules.' },
  ],
  'remove-duplicate-lines': [
    { q: 'Can I keep either the first or last occurrence of a duplicate line?', a: 'Yes. Choose Keep first or Keep last, and optionally ignore letter case or surrounding whitespace when comparing lines.' },
    { q: 'Does it preserve my original line order?', a: 'Yes, by default original order is preserved unless you enable sorting.' },
    { q: 'How are empty lines handled?', a: 'You can choose whether to strip blank lines or keep them intact during deduplication.' },
  ],
  'text-sorter': [
    { q: 'What is natural sorting?', a: 'Natural sort orders embedded numbers by value so file2 comes before file10, instead of strict alphabetical order where file10 precedes file2.' },
    { q: 'Can I sort comma-separated or semicolon-separated lists?', a: 'Yes. Choose line, comma or semicolon input and output separators to clean up inline lists.' },
    { q: 'Can I remove duplicates while sorting?', a: 'Yes. Toggle duplicate removal and optional reverse order in the same pass.' },
  ],
  'text-diff': [
    { q: 'How are additions and removals shown?', a: 'Lines are compared line by line with line numbers and color-coded additions and removals, plus an option to show changed lines only.' },
    { q: 'Can I ignore capitalization or leading/trailing spaces?', a: 'Yes. Toggle case-insensitive and whitespace-trimmed matching to focus strictly on meaningful edits.' },
    { q: 'Can I export the comparison?', a: 'Yes. Copy or download a plain-text diff report directly from your browser.' },
  ],
  'slug-generator': [
    { q: 'Can I convert multiple titles into slugs at once?', a: 'Yes. Paste one title per line to generate a full batch of URL slugs, detect duplicates and optionally append unique numeric suffixes.' },
    { q: 'How are accented characters handled?', a: 'Common Latin accents such as é or ü are transliterated to ASCII equivalents, while non-Latin scripts are preserved cleanly.' },
    { q: 'Can I change the separator from hyphens to underscores?', a: 'Hyphens are recommended for SEO-friendly URLs, and you can customize options like lowercase handling and uniqueness.' },
  ],
  'lorem-ipsum-generator': [
    { q: 'Can I generate placeholder text by words, sentences or paragraphs?', a: 'Yes. Choose paragraphs, sentences or exact word counts and copy the result in one click.' },
    { q: 'Where does Lorem Ipsum text come from?', a: 'Classic Lorem Ipsum derives from sections of Cicero’s 45 BC Latin work De finibus bonorum et malorum, long used in typesetting.' },
    { q: 'Should Lorem Ipsum stay in published web pages?', a: 'No. Replace placeholder copy with real text before publishing so users and search engines read accurate content.' },
  ],
  'tip-calculator': [
    { q: 'Should I calculate tip before or after sales tax?', a: 'Etiquette varies by region, though many people calculate tip on the pre-tax subtotal. Enter whichever amount matches your preference.' },
    { q: 'How does the group split rounding work?', a: 'Rounding up the total or per-person amount removes awkward cents while showing the exact effective tip percentage.' },
    { q: 'Can I enter a custom tip percentage?', a: 'Yes. Use the quick presets or type any custom percentage directly.' },
  ],
  'length-converter': [
    { q: 'How many centimetres are in an inch?', a: 'One international inch is defined as exactly 2.54 centimetres (25.4 millimetres).' },
    { q: 'What is the difference between a statute mile and a nautical mile?', a: 'A land (statute) mile is 1,609.344 metres, while a nautical mile used in aviation and marine navigation is exactly 1,852 metres.' },
    { q: 'Does this converter handle very small and astronomical units?', a: 'Yes. It spans millimetres and micrometres all the way up to kilometres, miles and light-years.' },
  ],
  'weight-converter': [
    { q: 'How many pounds are in a kilogram?', a: 'One kilogram equals approximately 2.20462262 international avoirdupois pounds (since 1 lb is defined as exactly 0.45359237 kg).' },
    { q: 'What is the difference between a metric tonne and a US ton?', a: 'A metric tonne is 1,000 kg (2,204.62 lb), whereas a US short ton is 2,000 lb (907.185 kg).' },
    { q: 'How many pounds make one stone?', a: 'One UK stone equals exactly 14 pounds (6.35029 kg).' },
  ],
  'area-converter': [
    { q: 'How many square feet are in an acre?', a: 'One international acre is exactly 43,560 square feet, or approximately 4,046.86 square metres.' },
    { q: 'How many acres are in a hectare?', a: 'One hectare (10,000 square metres) equals approximately 2.47105 acres.' },
    { q: 'How do I convert square metres to square feet?', a: 'Multiply square metres by 10.7639104 to get square feet.' },
  ],
  'password-strength-checker': [
    { q: 'Is the password I type sent over the internet?', a: 'No. The heuristic check runs locally in your browser without storing or transmitting your input.' },
    { q: 'Can this tool tell if my password appeared in a data breach?', a: 'No. Because it operates completely offline without querying external breach databases, it only evaluates local pattern heuristics.' },
    { q: 'Why does length matter more than adding one symbol?', a: 'Each extra random character multiplies total combinations exponentially, making long passphrases far harder to guess than short complex ones.' },
  ],
  'random-string-generator': [
    { q: 'Are these random strings cryptographically secure?', a: 'Yes. Characters are drawn from the browser’s WebCrypto API (crypto.getRandomValues) with unbiased rejection sampling.' },
    { q: 'How many strings can I generate at once?', a: 'You can generate up to 100 strings in a single batch and copy them all at once.' },
    { q: 'What does the no-look-alike option remove?', a: 'It excludes easily confused characters such as 0, O, 1, l and I so codes are easier to read and type accurately.' },
  ],
  'image-resizer': [
    { q: 'Does resizing keep my image’s aspect ratio?', a: 'Yes. Aspect-ratio lock is on by default so changing width updates height proportionally, or you can unlock it for exact dimensions.' },
    { q: 'Can I convert the format while resizing?', a: 'Yes. Export your resized image as PNG, JPEG or WebP directly in your browser.' },
    { q: 'Are my photos uploaded to a server?', a: 'No. Resizing uses the local HTML Canvas API on your device.' },
  ],
  'image-converter': [
    { q: 'What happens to transparent areas when converting PNG to JPEG?', a: 'Because JPEG does not support transparency, transparent pixels are filled with a solid background color that you can choose.' },
    { q: 'Which format gives the smallest web file size?', a: 'WebP typically achieves the smallest file size for both photos and graphics with transparency, while JPEG and PNG remain universally compatible.' },
    { q: 'Does conversion happen offline in my browser?', a: 'Yes. Your browser decodes the image and exports the new format locally without uploading files.' },
  ],
  'image-cropper': [
    { q: 'Can I crop using exact pixel coordinates as well as dragging?', a: 'Yes. Drag directly on the canvas preview or enter exact X, Y, width and height numbers via keyboard for pixel-accurate crops.' },
    { q: 'Are aspect-ratio presets included?', a: 'Yes. Pick common ratios such as 1:1, 16:9, 4:3 or freeform selection.' },
    { q: 'Does cropping reduce quality on the kept region?', a: 'PNG encodes the resulting crop bitmap losslessly, although browser decoding, canvas rendering, orientation or color handling can change the source. JPEG and WebP let you choose a quality setting.' },
  ],
  'image-metadata-viewer': [
    { q: 'Which image formats can be inspected?', a: 'It reads common EXIF tags from JPEG files and structural metadata chunks from PNG files locally.' },
    { q: 'If no metadata appears, is the image guaranteed to be stripped?', a: 'No. This partial viewer inspects common JPEG EXIF and PNG chunks, so other blocks such as XMP or vendor tags might still exist.' },
    { q: 'Does this tool edit or remove metadata?', a: 'No. It is read-only; to re-encode an image without camera EXIF tags, run it through the Image Converter or Image Compressor.' },
  ],
  'color-picker': [
    { q: 'Why is the screen eyedropper button missing in some browsers?', a: 'The screen eyedropper appears only if your browser exposes the EyeDropper Web API. Otherwise, use the native color picker or enter an opaque HEX value.' },
    { q: 'Which color formats can I read?', a: 'Read HEX, RGB, HSL and CSS rgb() values. Click a generated light or dark swatch to copy its HEX code.' },
    { q: 'How are the tints and shades generated?', a: 'The swatches adjust the base color’s HSL lightness while retaining its rounded hue and saturation. Use them as starting points for hover, border and surface colors.' },
  ],
  'hex-rgb-converter': [
    { q: 'Does it accept 3-digit shorthand HEX codes like #09f?', a: 'Yes. Both 3-digit (#09f), 4-digit (#09f8), 6-digit and 8-digit HEX codes are parsed automatically.' },
    { q: 'Are alpha transparency values preserved when converting?', a: 'Yes, subject to format rounding. Decimal alpha values are mapped to the nearest 8-bit alpha when represented in HEX; displayed HSL values are rounded.' },
    { q: 'Can I paste full CSS functions like rgb(79, 70, 229)?', a: 'Yes. Paste numeric rgb(), rgba(), hsl() or hsla() functions supported by the converter. It does not accept every CSS color notation.' },
  ],
  'color-contrast-checker': [
    { q: 'What contrast ratio is required for WCAG AA compliance?', a: 'Normal body text requires at least 4.5:1, and large text (18pt / 24px regular or 14pt / 18.67px bold) requires at least 3:1.' },
    { q: 'What is the difference between WCAG AA and AAA?', a: 'AA is the widely adopted accessibility standard for websites and apps; AAA sets stricter thresholds (7:1 normal, 4.5:1 large) for enhanced readability.' },
    { q: 'Does the checker update as I tweak colors?', a: 'Yes. Both the numeric ratio, pass/fail badges and live text preview update immediately.' },
  ],
  'url-parser': [
    { q: 'Does the URL parser decode query parameters automatically?', a: 'Yes. Every query key and value is decoded and listed in a table so encoded tracking or callback parameters are easy to read.' },
    { q: 'What if a URL has duplicate query keys?', a: 'All occurrences of repeated query parameters are preserved and shown in order.' },
    { q: 'Are parsed URLs sent to any server?', a: 'No. Parsing uses the browser’s built-in URL API completely locally.' },
  ],
  'csv-to-json': [
    { q: 'Does it handle commas and line breaks inside quoted CSV cells?', a: 'Yes. RFC-4180 quoted fields, escaped quotes and embedded newlines are parsed accurately.' },
    { q: 'Are numbers and booleans converted automatically?', a: 'By default all cells stay strings to preserve leading zeros (such as ZIP codes or IDs); enable type inference when you want numeric and boolean parsing.' },
    { q: 'What happens if my CSV has duplicate column headers?', a: 'Duplicate headers are flagged so JSON object keys are never silently overwritten.' },
  ],
  'json-to-csv': [
    { q: 'Can I choose which JSON fields appear as CSV columns?', a: 'Yes. You can select or exclude columns before generating and downloading the CSV file.' },
    { q: 'How are null or missing properties handled?', a: 'Null, missing and empty string values export as empty cells in the resulting CSV row.' },
    { q: 'Are nested objects supported?', a: 'Nested objects and arrays are serialized cleanly so structured data is not silently dropped.' },
  ],
  'json-lines-converter': [
    { q: 'What is JSON Lines (NDJSON / JSONL)?', a: 'JSON Lines stores one complete JSON value per line, making it ideal for streaming logs, analytics pipelines and machine-learning datasets.' },
    { q: 'Can I convert in both directions?', a: 'Yes. Convert a standard JSON array into newline-delimited JSON Lines or combine JSONL back into a formatted JSON array.' },
    { q: 'Why are duplicate keys or unsafe integers flagged?', a: 'Strict validation prevents silent data loss when moving datasets between JavaScript and 64-bit backend databases.' },
  ],
  'random-number-generator': [
    { q: 'Does this generator use Math.random()?', a: 'No. It uses window.crypto.getRandomValues() with rejection sampling for unbiased uniform draws.' },
    { q: 'Can I generate unique numbers with no repeats?', a: 'Yes. Enable the no-duplicates option when drawing multiple integers within a range.' },
    { q: 'Are both minimum and maximum values included?', a: 'Yes. The range is inclusive on both ends.' },
  ],
  'dice-roller': [
    { q: 'How many dice can I roll at the same time?', a: 'Roll from 1 to 12 dice per throw. Select d4, d6, d8, d10, d12, d20 or d100.' },
    { q: 'Can I see previous rolls?', a: 'The interface displays the current roll, including individual faces, total and average. Record earlier rolls separately if you need them.' },
    { q: 'How does the roller select each face?', a: 'Each die face is selected using the browser’s cryptographic random generator with rejection sampling. It is intended for everyday games and practice, not a certified random draw.' },
  ],
  'pdf-rotate': [
    { q: 'Can I rotate only specific pages instead of the whole PDF?', a: 'Yes. Rotate all pages, odd pages, even pages or custom page numbers and ranges like 1, 3-5.' },
    { q: 'Does rotating pages reduce PDF image or text quality?', a: 'No. PDF rotation updates page rotation metadata cleanly without rasterizing text or recompressing images.' },
    { q: 'Are my PDF documents uploaded to a server?', a: 'No. Rotation runs locally in your browser using pdf-lib.' },
  ],
};

export const CATEGORY_SEO = {
  pdf: {
    hubIntro: 'Work with PDF documents directly in your browser using local PDF engines — merge contracts, split ranges, rotate sideways scans, reorder pages, extract text, add watermarks or convert images to PDF without uploading private files.',
    faqs: [
      { q: 'Are my PDF files uploaded when I use these tools?', a: 'No. Every PDF tool on iHaveTools processes documents locally inside your browser using pdf-lib and PDF.js.' },
      { q: 'Can I work with password-protected PDFs?', a: 'PDFs that require a password to open are not supported for modification by these tools. Use an unencrypted copy you have permission to edit.' },
      { q: 'Does merging or rotating a PDF lower text clarity?', a: 'Page-copying and rotation normally retain vector text and image content without deliberately rendering pages into new images. Document-level bookmarks, attachments, interactive forms and digital signatures may not survive; inspect the exported copy before replacing the original.' },
    ],
  },
  image: {
    hubIntro: 'Compress, resize, crop, rotate and convert PNG, JPEG and WebP images right on your device. The tools use browser decoders, Canvas and other local techniques for image preparation for websites, email and documents. Results depend on format, settings, file size and browser support.',
    faqs: [
      { q: 'Do I lose image quality when converting formats?', a: 'PNG uses lossless encoding of the resulting pixel bitmap, not necessarily a lossless conversion of the original file. Decoding, resizing, color handling, transparency, metadata and animation can change or be lost. JPEG and the available lossy WebP encoding options trade image detail for size; inspect the actual output.' },
      { q: 'Are photos uploaded to any cloud server?', a: 'No. Images are decoded, edited and exported strictly inside your browser tab.' },
      { q: 'Can I convert images directly into a PDF?', a: 'Yes. Use Image to PDF to combine one or more local photos into a clean downloadable PDF.' },
    ],
  },
  video: {
    hubIntro: 'Inspect MP4/MOV container metadata, extract uncompressed WAV audio tracks locally, estimate video bitrates and plan slow-motion frame rates without installing desktop video software.',
    faqs: [
      { q: 'Why do video tools run locally in the browser?', a: 'Local inspection and audio extraction keep large footage and private recordings on your device instead of waiting on slow cloud uploads.' },
      { q: 'Which video formats are supported?', a: 'Container inspection supports MP4, M4V and MOV files, while audio extraction works with formats your browser can natively decode.' },
    ],
  },
  audio: {
    hubIntro: 'Trim recordings, adjust playback speed and volume, extract audio from videos or generate calibrated test tones locally using Web Audio and clean 16-bit WAV export.',
    faqs: [
      { q: 'Why do audio tools export 16-bit WAV files?', a: 'These tools export uncompressed 16-bit PCM WAV without a server transcode. Browser decoding can resample input and 16-bit encoding can quantize samples; this cannot restore lost source detail. Compatibility depends on the destination software.' },
      { q: 'Is my audio recording uploaded anywhere?', a: 'No. Decoding, previewing and exporting happen entirely inside your browser.' },
    ],
  },
  text: {
    hubIntro: 'Count words and characters, compare drafts line by line, clean messy whitespace, sort or deduplicate lists, convert text case and preview Markdown in real time.',
    faqs: [
      { q: 'Can I load local text files into these tools?', a: 'Yes. Many text tools let you drop or import UTF-8 .txt, .md or .csv files and download the cleaned output.' },
      { q: 'Do text tools preserve Unicode and non-English scripts?', a: 'Yes. Word counts, case tools, diffing and slug generation support Unicode text and international scripts.' },
    ],
  },
  calculators: {
    hubIntro: 'Run accurate everyday, personal finance and business calculations — from global home mortgages, compound interest, tips and budgets to EMI, SIP, retirement and tax planning — with worked formulas and exportable schedules.',
    faqs: [
      { q: 'Can I share a calculation with pre-filled numbers?', a: 'Yes. Most calculators let you copy a shareable link that preserves your current inputs in the URL query parameters.' },
      { q: 'Do finance calculators work across different currencies?', a: 'Global tools like the Mortgage Calculator include a currency selector ($ / € / £ / C$ / A$ / ₹), and percentage/compound formulas work identically in any currency.' },
      { q: 'Are calculator estimates financial or tax advice?', a: 'No. Results are transparent mathematical estimates for planning and comparison; verify final figures with your lender or advisor.' },
    ],
  },
  converters: {
    hubIntro: 'Convert length, weight, area, temperature, volume, speed, energy, pressure, fuel economy, data storage, number bases and Roman numerals using exact international definitions.',
    faqs: [
      { q: 'Are metric and imperial conversions exact?', a: 'Yes. Conversions use exact SI and international standards (such as 1 inch = 25.4 mm and 1 pound = 0.45359237 kg).' },
      { q: 'Do unit converters work offline?', a: 'Yes. Once loaded, converters calculate instantly in your browser with no server round-trips.' },
    ],
  },
  developer: {
    hubIntro: 'Format and validate JSON, YAML, HTML, CSS and JavaScript, preview Markdown, parse cron schedules, test regular expressions, decode JWTs, convert Unix timestamps and generate UUIDs locally.',
    faqs: [
      { q: 'Is it safe to paste internal code or config snippets here?', a: 'All developer tools run client-side inside your browser without uploading your payloads to an external backend.' },
      { q: 'Which JSON, YAML and code standards are supported?', a: 'Tools follow RFC 8259 JSON, YAML 1.2 subsets, standard 5-field Unix cron syntax, RFC 4122/9562 UUIDs and Prettier formatting rules.' },
    ],
  },
  security: {
    hubIntro: 'Generate strong WebCrypto passwords and random strings, compute SHA-256/SHA-512 hashes, decode JWT payloads and test password patterns strictly inside your browser.',
    faqs: [
      { q: 'How are passwords and tokens generated?', a: 'Random generators use window.crypto.getRandomValues() with unbiased rejection sampling locally on your device.' },
      { q: 'Does iHaveTools log or store generated passwords?', a: 'No. Generated values exist only in your current browser tab and disappear when you close or clear the page.' },
    ],
  },
  'web-seo': {
    hubIntro: 'Generate SEO meta tags, preview Open Graph social cards, build robots.txt and XML sitemaps, create clean URL slugs, inspect URLs, check keyword density and generate or scan QR codes.',
    faqs: [
      { q: 'Are generated meta tags and robots.txt files ready for production?', a: 'Yes. Output follows standard HTML, Open Graph, Twitter Card, robots.txt and Sitemaps.org XML specifications.' },
      { q: 'Can I generate high-resolution QR codes without tracking redirects?', a: 'Yes. QR codes encode your exact text, URL or Wi-Fi payload directly with zero intermediary tracking links.' },
    ],
  },
  color: {
    hubIntro: 'Pick colors, convert HEX, RGB and HSL values with alpha support, generate balanced palettes and verify WCAG 2.1 AA and AAA accessibility contrast ratios.',
    faqs: [
      { q: 'Do color tools support transparency (alpha)?', a: 'Yes. The HEX / RGB / HSL converter supports 4- and 8-digit HEX alongside rgba() and hsla().' },
      { q: 'Which accessibility standard does the contrast checker use?', a: 'It calculates WCAG 2.1 relative luminance contrast ratios for both normal and large text at AA and AAA levels.' },
    ],
  },
  data: {
    hubIntro: 'Transform structured data formats cleanly in your browser: convert CSV, JSON, YAML and JSON Lines, inspect tables, extract columns, compare JSON payloads and generate TypeScript interfaces.',
    faqs: [
      { q: 'Are my CSV, JSON and YAML files uploaded to a server?', a: 'No. Local file parsing, formatting and export all happen strictly inside browser memory.' },
      { q: 'Why do data converters flag duplicate keys or malformed rows?', a: 'Strict validation prevents silent data loss or overwritten keys when transforming datasets for engineering workflows.' },
    ],
  },
  math: {
    hubIntro: 'Solve scientific expressions, fractions, ratios, quadratic equations, right triangles, circles, averages, standard deviation, permutations, combinations, binomial probabilities and prime factorizations with clear steps.',
    faqs: [
      { q: 'Do math tools show the formula or step breakdown?', a: 'Yes. Each calculator displays intermediate steps and formulas so you can verify the method as well as the answer.' },
      { q: 'Are high-precision edge cases handled safely?', a: 'Yes. Inputs are validated cleanly and impossible cases such as division by zero or invalid triangle dimensions are explained clearly.' },
    ],
  },
  datetime: {
    hubIntro: 'Calculate exact ages, date differences, business days, work hours, ISO week numbers, future/past dates, countdowns and Unix timestamps with clear calendar rules.',
    faqs: [
      { q: 'Do date tools account for leap years?', a: 'Yes. Calendar arithmetic uses exact Gregorian leap-year rules including century exceptions.' },
      { q: 'Can I customize weekends and holidays in the business day calculator?', a: 'Yes. You can pick weekend patterns and paste manual holiday dates to match your local work calendar.' },
    ],
  },
  student: {
    hubIntro: 'Calculate CGPA, semester GPA, attendance thresholds, final exam scores needed, study timers, typing speed and classroom math conversions in one distraction-free hub.',
    faqs: [
      { q: 'Do GPA and CGPA tools support different grading scales?', a: 'Yes. Calculators support standard 4.0 and 10.0 scales and clearly state the exact weighted formula used.' },
      { q: 'Can students use these tools without creating an account?', a: 'Yes. Every student calculator opens instantly with no sign-up or paywall.' },
    ],
  },
  misc: {
    hubIntro: 'Handy everyday utilities that do not fit a single box — spin a custom decision wheel, roll tabletop dice, draw cryptographic random numbers, translate Morse code or test your typing speed.',
    faqs: [
      { q: 'Are random picks on the spin wheel and dice roller fair?', a: 'Yes. Random draws use the browser’s cryptographic random source (WebCrypto) so outcomes are unbiased.' },
      { q: 'Do these utilities work on mobile phones?', a: 'Yes. Every tool is responsive and works smoothly on phones, tablets and desktop browsers.' },
    ],
  },
};
