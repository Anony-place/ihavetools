#!/usr/bin/env node
// =============================================================================
// iHaveTools — static site generator.
// Reads the registry (assets/js/registry.js) and emits:
//   index.html, categories/<slug>/index.html, tools/<slug>/index.html,
//   sitemap.xml, robots.txt, manifest.webmanifest, 404.html
// Run `node scripts/build.mjs` after any registry change, and commit the output.
// =============================================================================
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'; // existsSync is imported with readdirSync near the sprite step below
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { articles, articlesForTool, articlesForCategory, editorialTool, categoryJourneys } from './editorial.mjs';
import { site, categories, tools, toolsByCategory, categoryById, relatedTools, toolById } from '../assets/js/registry.js';
import { iconRef as icon, icons as iconBodies, brandMark } from '../assets/js/icons.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL_BASE = site.url.replace(/\/$/, '');
// Production is served from the domain root on Vercel. Absolute
// paths everywhere — the committed HTML, site.js, PDF loader and the
// service worker all already assume this. (Previously this flipped between
// '' and '../../', making every rebuild silently rewrite every URL.)
const ROOT_PREFIX = '/';
export const STATIC_PAGES = ['about', 'privacy-policy', 'terms'];

/* ---------- helpers ---------- */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pageUrl = (path) => `${URL_BASE}${path}`;

function write(relPath, content) {
  const abs = join(ROOT, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
  console.log(`✓ ${relPath}`);
}

function privacyFor(tool) {
  if (tool.privacyOverride) return tool.privacyOverride;
  const cats = tool.categories;
  if (tool.id === 'markdown-preview') return 'Markdown rendering and exports happen in your browser. Referenced external images may load from their hosts, which receive your IP address and requested URL; inspect links before rendering private content.';
  if (tool.id === 'javascript-playground') return 'JavaScript executes in your browser Web Worker, but code you run can request network or browser resources. Run only trusted code and avoid secrets.';
  if (tool.id === 'qr-code-scanner') return 'Decoding happens locally in your browser; selected images and camera frames are not uploaded. Camera access requires your permission.';
  if (tool.id === 'voice-recorder') return 'Microphone audio is captured and encoded locally with your permission. This tool does not upload recordings.';
  if (['audio-trimmer','audio-speed-changer','extract-audio','mp4-inspector'].includes(tool.id)) return 'Selected media files are processed locally in your browser and are not uploaded.';
  if (tool.id === 'youtube-thumbnail-downloader') return 'Thumbnail images load from YouTube’s image CDN, which receives your IP address and the requested video ID.';
  if (tool.engine === 'image' || tool.engine === 'pdf') {
    return tool.id.startsWith('image-metadata')
      ? 'Your image is analysed locally in your browser and is not uploaded.'
      : 'Your file is processed locally in your browser and is not uploaded.';
  }
  if (cats.includes('security') || ['uuid-generator', 'hash-generator', 'random-number-generator'].includes(tool.id)) {
    return 'This tool processes or generates its content locally in your browser.';
  }
  return 'Calculations and text processing happen in your browser. Optional share links can contain inputs; see the Privacy Policy.';
}

function faqsFor(tool) {
  const faqs = tool.faqs?.length ? [...tool.faqs] : [
    { q: `Is ${tool.name} free to use?`, a: 'Yes — it is free to use without signing up. Individual tools have processing and device limits.' },
    { q: 'How is my data handled?', a: privacyFor(tool) },
  ];
  // Preserve authored answers and a concise description when not already present.
  const question = `What is ${tool.name} used for?`;
  if (!faqs.some(f => f.q === question)) faqs.push({q:question,a:tool.description});
  return faqs.slice(0, 6);
}

/* Optional hand-written deep content per tool (registry `guide` field):
   [{ h, p: string|string[], list: string[], table: {head, rows} }].
   Rendered as static HTML so crawlers and no-JS readers get the full text —
   this is what turns a thin tool page into a rankable, genuinely useful one. */
function guideHtml(tool) {
  if (!Array.isArray(tool.guide) || !tool.guide.length) return '';
  const blocks = tool.guide.map((b) => {
    const parts = [`<h3>${esc(b.h)}</h3>`];
    const paras = b.p ? (Array.isArray(b.p) ? b.p : [b.p]) : [];
    for (const p of paras) parts.push(`<p>${esc(p)}</p>`);
    if (Array.isArray(b.list) && b.list.length) {
      parts.push(`<ul>${b.list.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>`);
    }
    if (b.links) {
      if (!Array.isArray(b.links) || !b.links.length) throw new Error(`Invalid guide links for ${tool.id}`);
      const links = b.links.map(link => {
        const label = typeof link?.text === 'string' && link.text.trim() ? link.text.trim() : (typeof link?.label === 'string' && link.label.trim() ? link.label.trim() : '');
        if (!link || !label || !tools.some(t => t.id === link.id) || link.id === tool.id) throw new Error(`Invalid guide link for ${tool.id}`);
        const note = typeof link.note === 'string' && link.note.trim() ? ` — ${esc(link.note.trim())}` : '';
        return `<li><a href="/tools/${esc(link.id)}/">${esc(label)}</a>${note}</li>`;
      });
      parts.push(`<ul>${links.join('')}</ul>`);
    }
    if (b.table && Array.isArray(b.table.head) && Array.isArray(b.table.rows)) {
      const head = b.table.head.map((c) => `<th scope="col">${esc(c)}</th>`).join('');
      const rows = b.table.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
      parts.push(`<div class="table-wrap" tabindex="0" role="region" aria-label="Scrollable table"><table class="data-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`);
    }
    return parts.join('');
  }).join('');
  return `<section><h2>${esc(tool.name)} guide</h2>${blocks}</section>`;
}

/** Normalize authored metadata without cutting off important context. */
function metaDesc(text) {
  const s = String(text).replace(/\s+/g, ' ').trim();
  return s;
}

/* ---------- shared layout ---------- */
const THEME_INIT = `<script>(function(){try{var t=localStorage.getItem('iht-theme');if(!t){t=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){}})();</script>`;

/* Static header chrome — rendered at build time so navigation links are in
   the HTML for crawlers and paint without JS (no layout shift). site.js only
   adds behaviour (theme values, toggles) to these elements. */
function headerHtml(home, withSearch = false) {
  const cmdkBtn = `<button type="button" class="cmdk-trigger" data-open-cmdk aria-label="Open quick launcher (Ctrl+K)"><span style="display:inline-flex">${icon('search')}</span><span class="hide-sm">Quick jump</span><kbd class="cmdk-kbd hide-sm" aria-hidden="true">Ctrl K</kbd></button>`;
  const searchHtml = withSearch ? `<a class="icon-btn mobile-search-launch" href="${ROOT_PREFIX}#all-tools" aria-label="Search tools" aria-expanded="false" aria-controls="header-search-box">${icon('search')}</a><div id="header-search-box" class="search-box header-search" role="search"><span class="search-glyph">${icon('search')}</span><label class="sr-only" for="global-search">Search tools</label><input id="global-search" type="search" placeholder="Search ${tools.length} tools… (Ctrl K)" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="search-results"><ul class="search-results" id="search-results" role="listbox" aria-label="Matching tools" hidden></ul><span class="sr-only search-status" role="status" aria-live="polite"></span></div>` : cmdkBtn;
  const drop = `<details class="nav-drop"><summary>Categories <span style="display:inline-flex;width:14px">${icon('arrow-down')}</span></summary><div class="dropdown-panel">${categories.map((c) => `<a href="${ROOT_PREFIX}categories/${c.id}/"><span style="display:inline-flex">${icon(c.icon)}</span>${esc(c.name)} <span class="dd-count" aria-label="${toolsByCategory(c.id).length} tools">${toolsByCategory(c.id).length}</span></a>`).join('')}</div></details>`;
  const popular6 = tools.slice().sort((a, b) => b.popularity - a.popularity).slice(0, 6);
  // Mobile menu links are text-only: 22 fewer icon references per page.
  const mobileList = (items, hrefFn) => `<ul>${items.map((x) => `<li><a href="${hrefFn(x)}">${esc(x.name)}</a></li>`).join('')}</ul>`;
  return `<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="${ROOT_PREFIX}">${brandMark('brand-mark')}iHaveTools</a>
    <nav class="main-nav" aria-label="Primary">${drop} <a href="${ROOT_PREFIX}#all-tools">All tools</a> <a href="${ROOT_PREFIX}guides/">Guides</a> <a href="${ROOT_PREFIX}about/">About</a></nav>
    <div class="header-actions">${searchHtml}<button class="icon-btn theme-toggle" type="button" aria-label="Switch to dark theme">${icon('moon')}</button><button class="nav-toggle" type="button" aria-expanded="false" aria-label="Open menu">${icon('menu')}</button></div>
  </div>
  <nav class="mobile-nav" aria-label="Mobile menu"><h3>Quick links</h3>${mobileList([...popular6, {name:'Practical guides',id:'guides'}], (t) => t.id === 'guides' ? '/guides/' : `${ROOT_PREFIX}tools/${t.id}/`)}<h3>Categories</h3>${mobileList(categories, (c) => `${ROOT_PREFIX}categories/${c.id}/`)}</nav>
</header>`;
}

function layout({ bodyClass, title, description, canonical, jsonLd = [], content, moduleEntry = null, modulePreloads = [], ogType = 'website', ogImage = '/assets/icons/og-image.png', noindex = false }) {
  const ld = jsonLd.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
  const preloads = [...new Set([`${ROOT_PREFIX}assets/js/site.js`, `${ROOT_PREFIX}assets/js/icons.js`, ...modulePreloads])]
    .map((href) => `<link rel="modulepreload" href="${href}">`).join('\n');
  // Keep advertising away from tool input and third-party code away from the top-level origin.
  // Banner frames preserve the existing ad placements on discovery pages without access to the parent DOM/storage.
  const adFrame = (key, width, height) => {
    const doc = `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><style>body{margin:0;text-align:center}</style></head><body><script>var atOptions=${JSON.stringify({ key, format: 'iframe', height, width, params: {} })};<\/script><script src="https://bauval.org/22/${key}"><\/script></body></html>`;
    return `<iframe title="Advertisement" width="${width}" height="${height}" loading="lazy" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" srcdoc="${esc(doc)}"></iframe>`;
  };
  const nativeAdDoc = '<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><style>body{margin:0}</style></head><body><script async src="https://bauval.org/21/e9342f519295ddf0b0b822795064750c"></script><div id="container-e9342f519295ddf0b0b822795064750c"></div></body></html>';
  const nativeAd = `<iframe class="native-ad-frame" title="Sponsored content" width="960" height="260" loading="lazy" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" srcdoc="${esc(nativeAdDoc)}"></iframe>`;
  const adBand = bodyClass === 'page-home' || bodyClass === 'page-category' ? `<aside class="ad-band" aria-label="Advertisement"><p class="ad-label">Advertisement</p><div class="ad-desktop">${adFrame('8a49e8a293494f686a7dcc89c204d681', 728, 90)}</div><div class="ad-mobile">${adFrame('df402d27428cac33b09998c271faff60', 320, 50)}</div><div class="ad-native">${nativeAd}</div></aside>` : '';
  const page = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="google-site-verification" content="MsDOM6JlqwnItZo1uJAFNYWAEkaDQPOJvzyfIIE9Vbg">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="theme-color" content="${site.themeColor}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${site.themeColorDark}" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${ROOT_PREFIX}assets/icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${ROOT_PREFIX}assets/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${ROOT_PREFIX}assets/icons/icon-192.png">
<link rel="manifest" href="${ROOT_PREFIX}manifest.webmanifest">
<meta property="og:site_name" content="${site.name}">
<meta property="og:type" content="${ogType}">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${pageUrl(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${site.name} — free online tools">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${pageUrl(ogImage)}">
${THEME_INIT}
<link rel="stylesheet" href="${ROOT_PREFIX}assets/css/styles.css">
${preloads}
${ld}
</head>
<body class="${bodyClass}">
<a class="skip-link" href="#main">Skip to content</a>
${headerHtml(bodyClass === 'page-home', bodyClass !== 'page-home' && bodyClass !== 'page-404')}
<main id="main">
${content}
</main>
${adBand}
<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-brand">
        <a class="brand" href="${ROOT_PREFIX}">${brandMark('brand-mark')}iHaveTools</a>
        <p>${esc(site.tagline)} ${tools.length} tools. No sign-up. Most processing happens in your browser; see our Privacy Policy for exceptions.</p>
      </div>
      <div><h3>Recommended tools</h3><ul>${tools.slice().sort((a, b) => b.popularity - a.popularity).slice(0, 6).map((t) => `<li><a href="${ROOT_PREFIX}tools/${t.id}/">${esc(t.name)}</a></li>`).join('')}</ul></div>
      <div><h3>Categories</h3><ul>${categories.slice(0, 6).map((c) => `<li><a href="${ROOT_PREFIX}categories/${c.id}/">${esc(c.name)}</a></li>`).join('')}</ul></div>
      <div><h3>More categories</h3><ul>${categories.slice(6).map((c) => `<li><a href="${ROOT_PREFIX}categories/${c.id}/">${esc(c.name)}</a></li>`).join('')}</ul></div>
    </div>
    <div class="footer-bottom">
      <span>© <span id="footer-year">2026</span> iHaveTools. Free tools. Most processing runs in your browser.</span>
      <span><a href="${ROOT_PREFIX}guides/">Guides</a> · <a href="${ROOT_PREFIX}about/">About</a> · <a href="${ROOT_PREFIX}privacy-policy/">Privacy Policy</a> · <a href="${ROOT_PREFIX}terms/">Terms</a> · <a href="https://github.com/Anony-place/ihavetools">GitHub</a></span>
      <span>Built for speed, privacy and everyday usefulness. <button class="install-app" type="button" hidden>Install app</button></span>
    </div>
  </div>
</footer>
<script type="module" src="${ROOT_PREFIX}assets/js/site.js"></script>
${moduleEntry ? `<script type="module">import('${moduleEntry.module}').then(({mount}) => mount('${moduleEntry.id}')).catch(() => { const app = document.getElementById('tool-app'); const message = document.createElement('p'); message.className = 'error-banner'; message.setAttribute('role', 'alert'); message.textContent = 'The tool could not load. Check your connection and refresh this page.'; app.replaceChildren(message); });</script>` : ''}
<script type="speculationrules">{"prefetch":[{"source":"document","where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>
</body>
</html>
`;
  return page;
}

/* ---------- components ---------- */
function toolCard(t) {
  const cat = categoryById.get(t.categories[0]);
  return `<div class="tool-card-shell"><a class="tool-card" href="${ROOT_PREFIX}tools/${t.id}/">
  <span class="tool-icon">${icon(t.icon)}</span>
  <h3>${esc(t.name)}</h3>
  <p>${esc(t.blurb)}</p>
  <span class="card-meta"><span>${esc(cat?.name || '')}</span> <span class="go">Open →</span></span>
</a><button type="button" class="fav-toggle" data-fav-toggle="${t.id}" aria-pressed="false" aria-label="Save ${esc(t.name)} to favourites" title="Save to favourites">${icon('star')}</button></div>`;
}
function categoryCard(c, compact = false) {
  compact = compact === true;
  const count = toolsByCategory(c.id).length;
  return `<a class="category-card${compact ? ' category-card-compact' : ''}" href="${ROOT_PREFIX}categories/${c.id}/">
  <span class="tool-icon">${icon(c.icon)}</span>
  <h3>${esc(c.name)}</h3>
${compact ? '' : `  <p>${esc(c.description)}</p>\n`}  <span class="cat-count">${count} tool${count === 1 ? '' : 's'}</span>
</a>`;
}
const breadcrumb = (items) => `<nav class="breadcrumb container" aria-label="Breadcrumb"><ol>
<li><a href="${ROOT_PREFIX}">Home</a></li>${items.map(([label, href]) => `<li>${href ? `<a href="${href}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`}</li>`).join('')}
</ol></nav>`;

/* ---------- homepage ---------- */
/* ---------- editorial guides ---------- */
const articlePath = a => `/guides/${a.slug}/`;
const articleCards = items => `<div class="editorial-grid">${items.map(a=>`<article class="editorial-card"><h3><a href="${articlePath(a)}">${esc(a.title)}</a></h3><p>${esc(a.description)}</p><a class="section-link" href="${articlePath(a)}" aria-label="Read guide: ${esc(a.title)}">Read guide →</a></article>`).join('')}</div>`;
const articleLinks = (items, heading = 'Practical guides') => items.length ? `<section class="editorial-links"><h2>${esc(heading)}</h2><ul>${items.map(a=>`<li><a href="${articlePath(a)}">${esc(a.title)}</a></li>`).join('')}</ul><p><a href="/guides/">Browse all guides →</a></p></section>` : '';
const crumbsSchema = items => ({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[['Home','/'],...items].map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:pageUrl(path)}))});
function buildGuides() {
  const content = `${breadcrumb([['Guides']])}<div class="container"><header class="page-head"><h1>Practical guides for everyday digital tasks</h1><p class="lede">Learn how to choose tools, follow practical workflows, verify results, and avoid common mistakes. These guides combine step-by-step explanations with links to free tools.</p></header></div><section class="section"><div class="container"><h2>Explore the guides</h2>${articleCards(articles)}</div></section>`;
  write('guides/index.html',layout({bodyClass:'page-guides',title:'Practical Digital Guides | iHaveTools',description:'Learn practical workflows for PDFs, images, data, development and everyday digital tasks, with examples, limitations and links to free online tools.',canonical:pageUrl('/guides/'),content,jsonLd:[{'@context':'https://schema.org','@type':'CollectionPage',name:'Practical guides',url:pageUrl('/guides/'),description:'Practical guides with examples and related online tools.',isPartOf:{'@id':pageUrl('/')+'#site'}},{'@context':'https://schema.org','@type':'ItemList',itemListElement:articles.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.title,url:pageUrl(articlePath(a))}))},crumbsSchema([['Guides','/guides/']])]}));
  for (const a of articles) {
    const related = a.relatedTools.map(id=>toolById.get(id));
    const sections = a.sections.map((s,i)=>`<section id="section-${i+1}"><h2>${esc(s.heading)}</h2>${s.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}${s.bullets?.length?`<ul>${s.bullets.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`:''}</section>`).join('');
    const references = a.sources?.length ? `<section><h2>Sources and further reading</h2><ul>${a.sources.map(s=>`<li><a href="${esc(s.url)}">${esc(s.label)}</a></li>`).join('')}</ul></section>` : '';
    const similar = articles.filter(other=>other.slug!==a.slug&&(a.relatedArticles?.includes(other.slug)||other.relatedTools.some(id=>a.relatedTools.includes(id)))).slice(0,4);
    const content = `${breadcrumb([['Guides','/guides/'],[a.title]])}<article class="editorial-article container"><header class="page-head"><span class="kicker">iHaveTools guide</span><h1>${esc(a.title)}</h1><p class="lede">${esc(a.intro)}</p></header><nav class="editorial-toc" aria-label="In this guide"><h2>In this guide</h2><ol>${a.sections.map((s,i)=>`<li><a href="#section-${i+1}">${esc(s.heading)}</a></li>`).join('')}</ol></nav><div class="editorial-body">${sections}<section class="editorial-tools"><h2>Try these tools</h2><ul>${related.map(t=>`<li><a href="/tools/${t.id}/">${esc(t.name)}</a> — ${esc(t.blurb)}</li>`).join('')}</ul></section>${references}${articleLinks(similar,'Related guides')}<section class="editorial-feedback"><h2>Help improve this guide</h2><p><a href="/about/#editorial-method">How examples are checked</a> · <a href="https://github.com/Anony-place/ihavetools/issues">Report a problem</a>. Include the guide or tool URL and a synthetic example if helpful; do not post private data, files or credentials.</p></section></div><p><a href="/guides/">All practical guides →</a></p></article>`;
    const canonical = pageUrl(articlePath(a));
    const schema={'@context':'https://schema.org','@type':'Article',headline:a.title,description:a.description,url:canonical,mainEntityOfPage:canonical,inLanguage:'en',publisher:{'@type':'Organization',name:site.name,url:pageUrl('/')},isPartOf:{'@id':pageUrl('/')+'#site'}};
    write(`guides/${a.slug}/index.html`,layout({bodyClass:'page-guide',title:a.title+' | '+site.name,description:metaDesc(a.description),canonical,content,ogType:'article',jsonLd:[schema,crumbsSchema([['Guides','/guides/'],[a.title,articlePath(a)]])]}));
  }
}

function buildHome() {
  const popular = tools.slice().sort((a, b) => b.popularity - a.popularity).slice(0, 12);
  const atoz = tools.slice().sort((a, b) => a.name.localeCompare(b.name));

  const content = `
<section class="hero">
  <div class="container">
    <h1>Free Online Tools for Everyday Work</h1>
    <p class="lede">Find the right tool for documents, images, calculations and everyday work. No installation or sign-up.</p>
    <div class="search-box" role="search">
      <span class="search-glyph">${icon('search')}</span>
      <label class="sr-only" for="global-search">Search tools</label>
      <input id="global-search" type="search" placeholder="Search tools, e.g. merge PDF…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="search-results">
      <kbd aria-hidden="true">/</kbd>
      <ul class="search-results" id="search-results" role="listbox" aria-label="Matching tools" hidden></ul>
      <span class="sr-only search-status" role="status" aria-live="polite"></span>
    </div>
    <nav class="quick-links" aria-label="Quick access to tools">
      <span>Start with</span><a href="/tools/python-playground/">Python 3 Playground</a><a href="/tools/pdf-compress/">Compress PDF</a><a href="/tools/pdf-merge/">Merge PDF</a><a href="/tools/invoice-generator/">Invoice Generator</a><a href="/tools/json-formatter/">Format JSON</a><a href="/tools/mortgage-calculator/">Mortgage Calculator</a>
    </nav>
    <p class="hero-meta"><span>${tools.length} free tools</span><span class="meta-sep" aria-hidden="true">·</span><span>Most processing stays in your browser</span><span class="meta-sep" aria-hidden="true">·</span><span>No sign-up</span></p>
  </div>
</section>

<section class="section home-categories" id="categories">
  <div class="container">
    <div class="section-head">
      <div><h2>Browse by category</h2><p class="section-sub">Choose a kind of task. Some tools appear in more than one category.</p></div>
    </div>
    <div class="card-grid home-category-grid">${categories.map(c => categoryCard(c, true)).join('')}</div>
  </div>
</section>

<section class="section personal-section" id="recent-section" hidden>
  <div class="container">
    <div class="section-head">
      <div><h2>Recently used</h2><p class="section-sub">Pick up where you left off — remembered only in this browser.</p></div>
    </div>
    <div class="card-grid" id="recent-grid"></div>
  </div>
</section>

<section class="section personal-section" id="favourites-section" hidden>
  <div class="container">
    <div class="section-head">
      <div><h2>Your favourites</h2><p class="section-sub">Star any tool to pin it here. Saved on this device only — no account needed.</p></div>
    </div>
    <div class="card-grid" id="favourites-grid"></div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head">
      <div><h2>Explore tools</h2><p class="section-sub">A selection of useful tools to get you started.</p></div>
      <a class="section-link" href="#all-tools">All ${tools.length} tools ↓</a>
    </div>
    <div class="card-grid">${popular.slice(0, 8).map(toolCard).join('')}</div>
  </div>
</section>

<section class="section" id="guides">
  <div class="container"><div class="section-head"><div><h2>Learn practical workflows</h2><p class="section-sub">Examples, checks and guides to help you get more from the tools.</p></div><a class="section-link" href="/guides/">All guides →</a></div>${articleCards(articles.slice(0,6))}</div>
</section>

<section class="section" id="all-tools">
  <div class="container">
    <div class="section-head">
      <div><h2>All tools A–Z</h2><p class="section-sub">Search all ${tools.length} tools by name, task or category. Most processing happens in your browser.</p></div>
      <span class="section-sub" id="atoz-count" role="status" aria-live="polite">${tools.length} tools</span>
    </div>
    <div class="atoz-controls">
      <div class="atoz-cat-filters" role="group" aria-label="Filter tools by category">
        <button type="button" class="atoz-filter-btn is-active" data-cat-filter="all" aria-pressed="true">All (${tools.length})</button>
        ${categories.map((c) => `<button type="button" class="atoz-filter-btn" data-cat-filter="${c.id}" aria-pressed="false">${esc(c.name)}</button>`).join('')}
      </div>
      <div class="atoz-search-wrap">
        <label class="sr-only" for="atoz-filter-input">Filter directory by task</label>
        <input id="atoz-filter-input" type="search" placeholder="Filter directory by task…" autocomplete="off">
      </div>
    </div>
    <ul class="atoz" id="atoz-list">
      ${atoz.map((t) => `<li data-cats="${t.categories.join(' ')}" data-name="${esc([t.name, t.id.replace(/-/g, ' '), t.blurb, ...(t.keywords || []), ...(t.aliases || [])].join(' ').toLowerCase())}"><a href="${ROOT_PREFIX}tools/${t.id}/">${icon(t.icon)}<span>${esc(t.name)}</span><span class="cat-tag">${esc(categoryById.get(t.categories[0])?.name || '')}</span></a></li>`).join('')}
    </ul>
    <div class="atoz-empty" id="atoz-empty" hidden>
      <p>No tools match this filter.</p>
      <button type="button" class="btn btn-secondary btn-sm" id="atoz-reset">Reset filter</button>
    </div>
  </div>
</section>

<section class="section tint" id="about">
  <div class="container">
    <div class="privacy-strip">
      <div class="strip-item">${icon('shield-check')}<div><h3>Private by design</h3><p>Most tools process inputs on your device. Share links can expose values; YouTube thumbnails, referenced Markdown images and code you run in the playgrounds can contact external services. See our Privacy Policy.</p></div></div>
      <div class="strip-item">${icon('zap')}<div><h3>Designed for efficient use</h3><p>Static pages are designed to load efficiently. Tool processing time depends on your device, file size and connection.</p></div></div>
      <div class="strip-item">${icon('check-circle')}<div><h3>Honest tools only</h3><p>Tools perform real calculations or file processing, with limitations and error messages shown where applicable.</p></div></div>
    </div>
  </div>
</section>`;

  write('index.html', layout({
    bodyClass: 'page-home',
    title: `${site.name} — Free Online Tools for Everyday Work`,
    description: `${tools.length} free online tools: calculators, converters, text and image utilities, developer helpers and more. No sign-up; most tools process data in your browser.`,
    canonical: pageUrl('/'),
    jsonLd: [{
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization', '@id': `${pageUrl('/')}#org`,
          name: site.name, url: pageUrl('/'), description: site.description,
          logo: pageUrl('/assets/icons/icon-512.png'),
        },
        {
          '@type': 'WebSite', '@id': `${pageUrl('/')}#site`,
          name: site.name, url: pageUrl('/'), description: site.description, inLanguage: 'en',
          publisher: { '@id': `${pageUrl('/')}#org` },
          potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${pageUrl('/')}?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
        },
      ],
    }],
    content,
  }));
}

/* ---------- category pages ---------- */
function buildCategory(c) {
  const list = toolsByCategory(c.id);
  const others = categories.filter((x) => x.id !== c.id).slice(0, 8);
  const catFaqs = Array.isArray(c.faqs) && c.faqs.length ? c.faqs : [];
  const journey=categoryJourneys[c.id];
  const journeyHtml=journey ? `<section class="container" aria-labelledby="task-journey-title"><div class="task-journey"><h2 id="task-journey-title">${esc(journey.heading)}</h2><p>${esc(journey.intro)}</p><ol>${journey.steps.map(([id,note])=>`<li><a href="/tools/${id}/">${esc(toolById.get(id).name)}</a><p>${esc(note)}</p></li>`).join('')}</ol><p class="hint">${esc(journey.caution)}</p></div></section>` : '';
  const guideSection = (c.hubIntro || catFaqs.length) ? `
<section class="section category-guide">
  <div class="container" style="max-width:860px">
    ${c.hubIntro ? `<h2>About ${esc(c.name)} tools</h2><p class="category-intro">${esc(c.hubIntro)}</p>` : ''}
    ${catFaqs.length ? `<h2>Frequently asked questions</h2><div class="faq-list">${catFaqs.map((f) => `<details><summary>${esc(f.q)}</summary><p class="faq-a">${esc(f.a)}</p></details>`).join('')}</div>` : ''}
  </div>
</section>` : '';
  const content = `
${breadcrumb([[c.name]])}
<div class="container">
  <header class="page-head">
    <span class="kicker">${icon(c.icon)} ${list.length} tool${list.length === 1 ? '' : 's'}</span>
    <h1>${esc(c.name)}</h1>
    <p class="lede">${esc(c.description)}</p>
  </header>
</div>
<section class="section category-tools">
  <div class="container">
    <div class="card-grid cols-3">${list.map(toolCard).join('')}</div>
  </div>
</section>${journeyHtml}${guideSection}
${articlesForCategory(c.id).length ? `<section class="section"><div class="container"><h2>Guides for ${esc(c.name)} tasks</h2>${articleCards(articlesForCategory(c.id))}</div></section>` : ''}
<section class="section tint">
  <div class="container">
    <div class="section-head"><div><h2>Other categories</h2></div><a class="section-link" href="${ROOT_PREFIX}#all-tools">All tools A–Z →</a></div>
    <div class="card-grid cols-3">${others.map(categoryCard).join('')}</div>
  </div>
</section>`;
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${c.name} Tools`, description: c.description, url: pageUrl(`/categories/${c.id}/`), inLanguage: 'en', isPartOf: { '@id': `${pageUrl('/')}#site` } },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: `${c.name} tools`, itemListElement: list.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: pageUrl(`/tools/${t.id}/`) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: pageUrl('/') },
      { '@type': 'ListItem', position: 2, name: c.name, item: pageUrl(`/categories/${c.id}/`) },
    ] },
  ];
  if (catFaqs.length) {
    jsonLd.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: catFaqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  }
  write(`categories/${c.id}/index.html`, layout({
    bodyClass: 'page-category',
    title: `${c.name} Tools — Free Online, No Sign-Up | ${site.name}`,
    description: metaDesc(`Free ${c.name.toLowerCase()} tools online (${list.length}) — ${c.description} No sign-up; tools run in your browser.`),
    canonical: pageUrl(`/categories/${c.id}/`),
    ogImage: `/assets/og/category-${c.id}.png`,
    jsonLd,
    content,
  }));
}

/* ---------- tool pages ---------- */
function buildTool(originalTool) {
  const t = editorialTool(originalTool);
  const cat = categoryById.get(t.categories[0]);
  const related = relatedTools(t, 6);
  const faqs = faqsFor(t);
  const privacy = privacyFor(t);
  const groupName = { developer: 'developer', text: 'text', calculators: 'calculators', converters: 'converters', security: 'security', image: 'image', color: 'color', webseo: 'webseo', student: 'student', math: 'math', planning: 'planning', datetime: 'datetime', data: 'data', misc: 'misc', pdf: 'pdf', audio: 'audio' }[t.engine] || t.categories[0];
  const content = `
${breadcrumb([[cat.name, `/categories/${cat.id}/`], [t.name]])}
<div class="container tool-intro">
  <header class="page-head tool-page-head">
    <div class="tool-heading">
      <h1><span class="tool-heading-icon" aria-hidden="true">${icon(t.icon)}</span><span>${esc(t.name)}</span></h1>
      <p class="lede">${esc(t.description)}</p>
      <p class="privacy-note">${icon('shield-check')} <span>${esc(privacy)}</span></p>
    </div>
    <div class="page-head-actions" aria-label="Tool shortcuts">
      <button type="button" class="btn btn-secondary btn-sm" data-fav-toggle="${t.id}" aria-pressed="false" title="Save to favourites"><span style="display:inline-flex">${icon('star')}</span> <span data-fav-label>Add to favourites</span></button>
      <button type="button" class="btn btn-secondary btn-sm" data-copy-link title="Copy a clean link to this page without inputs"><span style="display:inline-flex">${icon('link')}</span> <span data-copy-label>Copy page link</span></button>
    </div>
  </header>
</div>
<div class="container tool-wrap">
  <div class="tool-panel">
    <noscript><style>.tool-loading{display:none!important}</style><p>JavaScript is required to use this tool. Instructions and any available guide remain accessible below.</p></noscript>
    <div class="tool-loading" role="status">Loading tool…</div>
    <div id="tool-app" data-tool-id="${t.id}"></div>
  </div>
  ${related.length ? `<nav class="workflow-strip" aria-label="Continue your workflow"><span class="workflow-head">Continue your workflow</span><div class="workflow-links">${related.slice(0, 3).map((r) => `<a class="workflow-link" href="${ROOT_PREFIX}tools/${r.id}/"><span class="workflow-icon" aria-hidden="true">${icon(r.icon)}</span><span>${esc(r.name)}</span><span class="workflow-arrow" aria-hidden="true">→</span></a>`).join('')}</div></nav>` : ''}
</div>
<section class="section tool-docs" style="padding-top:8px">
  <div class="container" style="max-width:860px">
    <section><h2>How to use ${esc(t.name)}</h2><ol class="howto">${t.steps.split('|').map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>
    ${guideHtml(t)}${articlesForTool(t.id).length ? `\n    ${articleLinks(articlesForTool(t.id), 'Guides for this task')}` : ''}
    <section><h2>Why use the iHaveTools ${esc(t.name)}?</h2>
      <ul>
        <li><strong>Private by design</strong> — ${esc(privacy)}</li>
        <li><strong>Free to use</strong> — no sign-up or automatic branding. Individual tools have file and device limits.</li>
        <li><strong>Browser-based</strong> — use a modern browser on a phone, tablet or computer. Some features depend on browser support and device limits.</li>
      </ul>
      <p>Explore more <a href="/categories/${cat.id}/">${esc(cat.name)} tools</a>.</p>
    </section>
    <section><h2>Frequently asked questions</h2><div class="faq-list">${faqs.map((f) => `<details><summary>${esc(f.q)}</summary><p class="faq-a">${esc(f.a)}</p></details>`).join('')}</div></section>
    ${related.length ? `<section><h2>Related tools</h2><div class="card-grid cols-3">${related.map(toolCard).join('')}</div><p style="margin-top:16px"><a class="section-link" href="/categories/${cat.id}/">Browse all ${toolsByCategory(cat.id).length} ${esc(cat.name)} tools →</a></p></section>` : ''}
  </div>
</section>`;
  write(`tools/${t.id}/index.html`, layout({
    bodyClass: 'page-tool',
    title: t.seoTitle ? `${t.seoTitle} | ${site.name}` : t.name.length > 32 ? `${t.name} | ${site.name}` : `${t.name} — Free & Online | ${site.name}`,
    description: metaDesc(t.searchDescription || t.description),
    canonical: pageUrl(`/tools/${t.id}/`),
    // Top tools carry their own OG image (scripts/og.mjs); the rest share their category's.
    ogImage: existsSync(join(ROOT, 'assets/og', `tool-${t.id}.png`)) ? `/assets/og/tool-${t.id}.png` : `/assets/og/category-${cat.id}.png`,
    ogType: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org', '@type': 'WebApplication',
        name: t.name, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any (web browser)',
        browserRequirements: 'Requires JavaScript', inLanguage: 'en', isAccessibleForFree: true,
        url: pageUrl(`/tools/${t.id}/`), description: t.description,
        datePublished: t.added, ...(t.modified ? { dateModified: t.modified } : {}),
        publisher: { '@type': 'Organization', name: site.name, url: pageUrl('/') },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@context': 'https://schema.org', '@type': 'HowTo',
        name: `How to use ${t.name}`, description: t.blurb,
        step: t.steps.split('|').map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })),
      },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: pageUrl('/') },
        { '@type': 'ListItem', position: 2, name: cat.name, item: pageUrl(`/categories/${cat.id}/`) },
        { '@type': 'ListItem', position: 3, name: t.name, item: pageUrl(`/tools/${t.id}/`) },
      ] },
    ],
    content,
    moduleEntry: { module: `${ROOT_PREFIX}assets/js/tools/${groupName}.js`, id: t.id },
    modulePreloads: [`${ROOT_PREFIX}assets/js/ui.js`, `${ROOT_PREFIX}assets/js/tools/${groupName}.js`],
  }));
}

/* ---------- static trust pages (about / privacy / terms) ---------- */
function buildStaticPages() {
  const wrap = (title, lede, body) => `
${breadcrumb([[title]])}
<div class="container">
  <header class="page-head">
    <h1>${esc(title)}</h1>
    <p class="lede">${esc(lede)}</p>
  </header>
</div>
<section class="section" style="padding-top:8px">
  <div class="container" style="max-width:860px">
${body}
  </div>
</section>`;
  const pages = [
    {
      id: 'about', title: 'About iHaveTools', desc: metaDesc(`About iHaveTools — ${tools.length} free online tools with local processing, no sign-up and clear limits. Learn how the tools work, how examples are checked and how to report corrections.`),
      lede: `${tools.length} free tools. No sign-up; most processing happens in your browser, with clear tool and device limits.`,
      body: `
    <section><h2>What is iHaveTools?</h2>
    <p>iHaveTools is a collection of ${tools.length} free online tools for everyday work: calculators, converters, text and image utilities, PDF tools and developer helpers. Tools run in your browser without an account or installation; processing time and available features depend on your device and browser.</p></section>
    <section><h2>How it works — and why your data stays private</h2>
    <p>When you compress an image, merge a PDF or format JSON here, those tools process selected files and text on your device using browser APIs and local libraries such as Canvas, Web Audio, Web Crypto and pdf-lib. The website itself is hosted online. Optional share links can contain entered values; YouTube thumbnails contact YouTube’s CDN, referenced Markdown images may load from external hosts, user-run code in the playgrounds can request external resources, and discovery pages include advertising frames. Previously visited tools can work offline when their required files have been cached; some features depend on browser and device support. See the <a href="/privacy-policy/">Privacy Policy</a> for details.</p></section>
    <section><h2>Our principles</h2>
    <ul>
      <li><strong>Private by design</strong> — processing is primarily local; sharing and external services have exceptions. See the <a href="/privacy-policy/">Privacy Policy</a>.</li>
      <li><strong>Free to use</strong> — no sign-up required. Tools have processing and device limits.</li>
      <li><strong>Fast</strong> — static pages with no heavy framework or third-party ad scripts on individual tool pages.</li>
      <li><strong>Honest</strong> — the tools are intended for real calculations and processing, with documented limits rather than blank placeholder pages. If you find incorrect results or confusing behavior, please report it.</li>
    </ul></section>
    <section id="editorial-method"><h2>How we prepare guides and check examples</h2>
    <p>Our guides explain actual tasks using the controls and supported inputs available in the tools. Examples use illustrative values or generated test files, not private customer data. Where a technical standard or external specification matters, the guides link to relevant primary documentation so readers can verify the details.</p>
    <p>Our public repository includes automated checks for calculation and conversion logic, browser interface behavior, accessibility, generated page links and metadata. Selected workflows use independently checked file outputs and real-browser tests. These checks are practical safeguards, not a certification of accuracy on every browser, device or input.</p>
    <p>We describe known limits alongside examples, such as file-size and browser-memory limits, format differences and changes that can occur during conversion. Retain original files and independently check important results. Calculations are informational, not a substitute for financial, legal or medical advice. Browse the <a href="/guides/">practical guides</a> or inspect the <a href="https://github.com/Anony-place/ihavetools">public source and tests</a>.</p></section>
    <section><h2>Browse the tools</h2>
    <ul>${categories.map((c) => `<li><a href="/categories/${c.id}/">${esc(c.name)} tools</a> (${toolsByCategory(c.id).length}) — ${esc(c.description)}</li>`).join('')}</ul></section>
    <section><h2>Contact &amp; feedback</h2>
    <p>Found an incorrect calculation, broken workflow, misleading guide or missing feature? Report it through the project’s public <a href="https://github.com/Anony-place/ihavetools/issues" rel="noopener">GitHub issues</a>. Include the tool or guide URL, relevant settings, expected result and what happened; an example with non-sensitive inputs helps reproduce the issue. Do not post confidential files, passwords, API keys or personal information. The repository also contains the source code and tests.</p></section>`,
    },
    {
      id: 'privacy-policy', title: 'Privacy Policy', desc: metaDesc('iHaveTools Privacy Policy — local processing, optional share links, YouTube thumbnails, referenced images, browser storage and hosting logs.'),
      lede: 'Most processing is local. Optional shared links, YouTube thumbnails, referenced Markdown images, browser storage and hosting requests have privacy implications explained below.',
      body: `
    <section><h2>What data the tools process</h2>
    <p>Tools run in your browser. Files you select for PDF, image, audio and video processing and text entered into text tools are processed locally rather than uploaded for processing. Browser extensions, operating-system software, screen captures, downloads and services you choose to use separately are outside our control.</p>
    <p>The YouTube thumbnail downloader requests images from YouTube’s CDN (i.ytimg.com). The optional Python 3 Playground loads the bundled Pyodide WebAssembly runtime from this site on demand and executes code in your browser Web Worker. The external image CDN receives normal request information such as your IP address under its own policy. Markdown preview or exported HTML containing referenced HTTP(S) images can request them from their external hosts, which receive normal request information including your IP address and requested URL. Code you choose to execute in a playground may access network resources; use trusted code and avoid secrets. Opening external links or QR-code actions also contacts their destinations. Code you run in the HTML, JavaScript or Python playground can load external resources or send data through available browser APIs. Only run trusted code and avoid secrets.</p></section>
    <section><h2>Optional calculator links</h2>
    <p>Calculator inputs are not automatically added to the address bar. If you choose “Copy link with inputs”, the resulting link contains your values in its URL fragment. Fragments are not sent in normal HTTP requests, but anyone with the link can read them; they may also remain in browser history, bookmarks, clipboard or sharing apps. Avoid sharing sensitive information. “Copy page link” excludes inputs.</p>
    <p>Older links may contain values in the query string. Opening one sends those values to the host and intermediaries as part of the request and may record them in logs or history. The tool removes known input parameters from the address bar after loading, but cannot erase earlier records or prevent the initial request.</p></section>
    <section><h2>Accounts and personal data</h2>
    <p>There are no user accounts, no sign-up forms and no newsletters. We do not collect names, email addresses or payment details.</p></section>
    <section><h2>Cookies, local storage and caching</h2>
    <p>The tools do not require login cookies. Third-party advertising frames on discovery pages may use browser-permitted cookies or storage. The browser may store the following <em>on your own device</em>:</p>
    <ul>
      <li><strong>Theme preference</strong> — if you switch between light and dark mode, your choice is saved in <code>localStorage</code> so the site remembers it. It never leaves your device.</li>
      <li><strong>Favourites and recently used</strong> — tool IDs are saved in <code>localStorage</code> to display your lists on this device.</li>
      <li><strong>Offline cache</strong> — a service worker caches the site's pages and static files for offline access. Only previously visited pages and resources are available offline; query-string URLs are not saved. It never stores files or text you process with a tool.</li>
    </ul>
    <p>You can clear site data at any time from your browser's site-data settings.</p></section>
    <section><h2>Analytics and advertising</h2>
    <p>Updated January 1, 2027. Advertising helps keep the site free. Discovery pages display third-party banner and native advertisements in sandboxed frames (bauval.org). Ad providers may receive IP addresses and device/browser information or use browser-permitted cookies. The frames cannot access the parent page’s DOM or local storage. Tool pages do not load these advertising scripts, and the offline service worker no longer imports third-party code. Ad links are external; their providers’ privacy practices apply. Hosting and external resources may still log normal requests.</p></section>
    <section><h2>Hosting logs</h2>
    <p>The static hosting provider, Vercel, and network intermediaries may log request information such as IP address, URL path, query string, browser and request time under their own policies. We do not control all provider logging or retention. Do not put sensitive information in a query string.</p></section>
    <section><h2>External links</h2>
    <p>Pages may link to external sites (for example, our public code repository). Their privacy practices are their own; this policy covers only iHaveTools.</p></section>
    <section><h2>Changes and questions</h2>
    <p>If this policy changes, the new version will be published on this page with an updated date. Questions are welcome via <a href="https://github.com/Anony-place/ihavetools/issues" rel="noopener">GitHub issues</a>. See also our <a href="/terms/">Terms of Use</a>.</p></section>`,
    },
    {
      id: 'terms', title: 'Terms of Use', desc: metaDesc('iHaveTools Terms of Use — the tools are free to use for personal and commercial work, provided as-is. Results from calculators are informational, not professional advice.'),
      lede: 'The tools are free to use, for personal and commercial work. They are provided as-is — please read the short print.',
      body: `
    <section><h2>Using the tools</h2>
    <p>You may use every tool on iHaveTools free of charge, for personal and commercial purposes, without creating an account. Because processing happens in your browser, you keep full rights to — and full responsibility for — everything you create or convert with the tools.</p></section>
    <section><h2>Results are informational</h2>
    <p>Calculators and converters produce results from the values you enter using standard formulas. Results (including health-related figures such as BMI, and money-related figures such as EMIs, interest or tax estimates) are <strong>informational only and are not medical, financial, legal or professional advice</strong>. Always verify important results independently before acting on them.</p></section>
    <section><h2>No warranty</h2>
    <p>The tools are provided “as is”, without warranties of any kind. While every tool is tested, we cannot guarantee that results are error-free or that the site will always be available. To the extent permitted by law, iHaveTools is not liable for losses arising from the use of, or inability to use, the site. Always keep your own backup copies of important files before converting or editing them.</p></section>
    <section><h2>Acceptable use</h2>
    <p>Please do not use the site to break the law or to infringe anyone's rights (for example, processing material you have no right to copy), and do not attempt to disrupt the site or its hosting.</p></section>
    <section><h2>Open source</h2>
    <p>The site's source code is published under the MIT License in our <a href="https://github.com/Anony-place/ihavetools">public GitHub repository</a>. Third-party components (such as pdf-lib) retain their own licences. The iHaveTools name and branding are not part of the code licence.</p></section>
    <section><h2>Changes</h2>
    <p>These terms may be updated; the current version will always be on this page with its date. Continuing to use the site after a change means you accept the updated terms. See also the <a href="/privacy-policy/">Privacy Policy</a>.</p></section>`,
    },
  ];
  for (const p of pages) {
    write(`${p.id}/index.html`, layout({
      bodyClass: 'page-static',
      title: `${p.title} | ${site.name}`,
      description: p.desc,
      canonical: pageUrl(`/${p.id}/`),
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'WebPage', name: p.title, description: p.desc, url: pageUrl(`/${p.id}/`), inLanguage: 'en', isPartOf: { '@id': `${pageUrl('/')}#site` } },
        { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: pageUrl('/') },
          { '@type': 'ListItem', position: 2, name: p.title, item: pageUrl(`/${p.id}/`) },
        ] },
      ],
      content: wrap(p.title, p.lede, p.body),
    }));
  }
}

/* ---------- 404 ---------- */
function build404() {
  write('404.html', layout({
    noindex: true,
    bodyClass: 'page-404',
    title: `Page not found — ${site.name}`,
    description: 'This page does not exist. Search all iHaveTools tools instead.',
    canonical: pageUrl('/404.html'),
    content: `<div class="container notfound">
  <p class="code">404</p>
  <h1>That page doesn't exist.</h1>
  <p class="lede" style="color:var(--text-2)">The link may be outdated. Find current tools and guides using the homepage or search.</p>
  <div class="search-box" style="max-width:480px">
    <span class="search-glyph">${icon('search')}</span>
    <label class="sr-only" for="global-search">Search tools</label>
    <input id="global-search" type="search" placeholder="Search tools…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="search-results">
    <ul class="search-results" id="search-results" role="listbox" aria-label="Matching tools" hidden></ul>
    <span class="sr-only search-status" role="status" aria-live="polite"></span>
  </div>
  <p style="margin-top:22px"><a class="btn btn-primary" href="${ROOT_PREFIX}">Browse all tools</a></p>
</div>`,
  }));
}

/* ---------- sitemap / robots / manifest / search index / llms.txt ---------- */
function buildMeta() {
  // Only emit a lastmod when an actual content modification date is maintained.
  // Creation dates and build time are not reliable modification dates.
  const entries = [
    { u: '/' },
    { u: '/guides/' },
    ...articles.map(a=>({u:articlePath(a)})),
    ...categories.map((c) => ({ u: `/categories/${c.id}/` })),
    ...tools.map((t) => ({ u: `/tools/${t.id}/`, d: editorialTool(t).modified })),
    ...STATIC_PAGES.map((id) => ({ u: `/${id}/` })),
  ];
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(({ u, d }) => `  <url>\n    <loc>${pageUrl(u)}</loc>${d ? `\n    <lastmod>${d}</lastmod>` : ''}\n  </url>`).join('\n')}\n</urlset>\n`);
  // Slim, lazily-loaded search index — the browser no longer needs the
  // full 71 KB registry (descriptions/steps/FAQs) just to power search.
  const searchIndex = tools.map((t) => ({
    id: t.id, name: t.name, icon: t.icon,
    c: categoryById.get(t.categories[0])?.name || '',
    k: [...(t.keywords || []), ...(t.aliases || [])].join(' '),
    a: t.aliases || [], cats: t.categories.map(id => categoryById.get(id)?.name || id).join(' '),
    p: t.popularity,
  }));
  write('assets/js/search-index.js', `// GENERATED by scripts/build.mjs from registry.js — do not edit by hand.\nexport const SEARCH_INDEX = ${JSON.stringify(searchIndex)};\n`);
  // External SVG sprite: every icon path once, cached across all pages
  // (long-cache header on /assets/icons/** in firebase.json).
  write('assets/icons/sprite.svg', `<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(iconBodies).map(([n, b]) => `<symbol id="i-${n}" viewBox="0 0 24 24">${b}</symbol>`).join('')}</svg>\n`);
  // llms.txt — a clean map of the site for AI search/answer engines.
  write('llms.txt', `# ${site.name}\n\n> ${site.description} ${tools.length} tools, free, no sign-up. Most processing is local; optional calculator links contain inputs, YouTube thumbnails load from its CDN, referenced Markdown images may contact their hosts, and user-run code in the HTML, JavaScript and Python playgrounds may contact external services. See the Privacy Policy.\n\n## Categories\n${categories.map((c) => `- [${c.name} tools](${pageUrl(`/categories/${c.id}/`)}): ${c.description}`).join('\n')}\n\n## Tools\n${tools.map((t) => `- [${t.name}](${pageUrl(`/tools/${t.id}/`)}): ${t.blurb}`).join('\n')}\n\n## Guides\n- [Practical guides](${pageUrl('/guides/')})\n${articles.map(a=>`- [${a.title}](${pageUrl(articlePath(a))}): ${a.description}`).join('\n')}\n\n## About this site\n- [About](${pageUrl('/about/')})\n- [Privacy Policy](${pageUrl('/privacy-policy/')})\n- [Terms of Use](${pageUrl('/terms/')})\n`);
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${pageUrl('/sitemap.xml')}\n`);
  write('manifest.webmanifest', JSON.stringify({
    name: site.name,
    short_name: site.name,
    description: site.description,
    start_url: `${ROOT_PREFIX}`,
    scope: `${ROOT_PREFIX}`,
    display: 'standalone',
    background_color: '#fafafa',
    theme_color: site.themeColor,
    icons: [
      { src: `${ROOT_PREFIX}assets/icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `${ROOT_PREFIX}assets/icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
      { src: `${ROOT_PREFIX}assets/icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: `${ROOT_PREFIX}assets/icons/favicon.svg`, sizes: 'any', type: 'image/svg+xml' },
    ],
    shortcuts: tools.filter((t) => t.featured).slice(0, 4).map((t) => ({ name: t.name, url: `${ROOT_PREFIX}tools/${t.id}/`, icons: [{ src: `${ROOT_PREFIX}assets/icons/icon-192.png`, sizes: '192x192' }] })),
  }, null, 2) + '\n');
}

/* ---------- run ---------- */
rmSync(join(ROOT, 'categories'), { recursive: true, force: true });
rmSync(join(ROOT, 'guides'), { recursive: true, force: true });
const toolDirs = new Set(tools.map((t) => t.id));
// remove stale tool directories not present in the registry
import { readdirSync, existsSync } from 'node:fs';
const toolsRoot = join(ROOT, 'tools');
if (existsSync(toolsRoot)) {
  for (const dir of readdirSync(toolsRoot)) {
    if (!toolDirs.has(dir)) {
      rmSync(join(toolsRoot, dir), { recursive: true, force: true });
      console.log(`✗ removed stale tools/${dir}`);
    }
  }
}
buildHome();
buildGuides();
categories.forEach(buildCategory);
tools.forEach(buildTool);
buildStaticPages();
build404();
buildMeta();
console.log(`\nBuild complete: ${tools.length} tools, ${categories.length} categories, ${articles.length} practical guides.`);
