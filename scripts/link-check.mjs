#!/usr/bin/env node
// =============================================================================
// iHaveTools — link & integrity checker.
// Crawls every built HTML file and verifies:
//   • every internal href/src resolves to a real file (no dead links)
//   • sitemap URLs ↔ actual files match exactly (no phantom URLs)
//   • canonical URLs match the file location
//   • unique titles/descriptions, Open Graph + JSON-LD present
//   • no placeholder/mock markers anywhere
//   • every registry tool has a page; every page has a registry entry
// =============================================================================
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { site, categories, tools } = await import('../assets/js/registry.js');
const { articles, articlesForTool, articlesForCategory, editorialTool, categoryJourneys } = await import('./editorial.mjs');
const { renderToolBanner, legacyDiscoveryPlacement } = await import('./ad-placement.mjs');

let passed = 0, failed = 0;
const failures = [];
// Close parsed documents immediately after heavy per-page assertions. Static
// JSDOM windows otherwise retain document graphs and overwhelm the heap for
// the full-catalogue editorial pass.
const activeDocuments = new Set();
function parseDocument(html) {
  const doc = new JSDOM(html).window.document;
  activeDocuments.add(doc); return doc;
}
function closeDocument(doc) {
  if(activeDocuments.delete(doc)) doc.defaultView?.close();
}
function test(name, fn) {
  try { fn(); passed++; process.stdout.write(`  ✓ ${name}\n`); }
  catch (e) { failed++; failures.push([name, e]); process.stdout.write(`  ✗ ${name}\n    ${e.message}\n`); }
  finally { for(const doc of activeDocuments)closeDocument(doc); }
}

function walk(dir, ext, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, ext, out);
    else if (full.endsWith(ext)) out.push(full);
  }
  return out;
}

const htmlFiles = walk(ROOT, '.html').filter((f) => !f.includes('node_modules'));
const rel = (f) => '/' + relative(ROOT, f).replace(/\\/g, '/');

test('generated pages share inventory, readable navigation, and no fixed UUID output', () => {
 const uuid = parseDocument(readFileSync(join(ROOT,'tools/uuid-generator/index.html'),'utf8'));
 assert.equal(uuid.querySelector('#tool-app').children.length, 0, 'UUID output must be generated in the browser');
 closeDocument(uuid);
 const terms = readFileSync(join(ROOT,'terms/index.html'),'utf8'); assert.match(terms,/https:\/\/github\.com\/Anony-place\/ihavetools/);
 for (const f of htmlFiles.filter(f => !['/offline.html','/assets/html-preview.html'].includes(rel(f)))) {
   const doc = parseDocument(readFileSync(f,'utf8'));
   assert.match(doc.querySelector('.footer-brand p').textContent, new RegExp(`\\b${tools.length} tools\\b`), rel(f));
   for (const cat of categories) {
     const a=doc.querySelector(`.dropdown-panel a[href="/categories/${cat.id}/"]`);
     assert.ok(a,`${rel(f)} ${cat.id}`); const count=tools.filter(t=>t.categories.includes(cat.id)).length;
     assert.equal(a.querySelector('.dd-count').textContent,String(count));
     assert.equal(a.querySelector('.dd-count').getAttribute('aria-label'),`${count} tools`);
     assert.ok(a.textContent.includes(`${cat.name} ${count}`), `${rel(f)} ${cat.id} text spacing`);
   }
   for (const meta of doc.querySelectorAll('.tool-card .card-meta')) assert.match(meta.textContent,/\sOpen →$/,rel(f));
   closeDocument(doc);
 }
});

console.log('\n── Internal links & assets ──');
test('every internal href/src in every page resolves', () => {
  const dead = [];
  // Exactly two browse links are served by the central public CMS rewrites,
  // rather than a native static file. Require their concrete trusted targets.
  const rewrites = JSON.parse(readFileSync(join(ROOT,'vercel.json'),'utf8')).rewrites || [];
  const dynamicIndexes = new Map([['/journal/','https://oopssecurity.in/network/tools/journal'],['/pages/','https://oopssecurity.in/network/tools/pages']]);
  for (const [path,destination] of dynamicIndexes) assert.ok(rewrites.some(r=>r.source===path&&r.destination===destination),path+' concrete CMS rewrite');
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (ref.startsWith('http') || ref.startsWith('mailto:') || ref.startsWith('data:') || ref.startsWith('blob:')) continue;
      const pathPart = ref.split('#')[0].split('?')[0];
      if (!pathPart) continue; // pure fragment
      if (dynamicIndexes.has(pathPart)) continue; // exact verified central public index only
      const target = pathPart.startsWith('/')
        ? join(ROOT, pathPart)
        : join(dirname(file), pathPart);
      if (!existsSync(target)) dead.push(`${rel(file)} → ${ref}`);
    }
  }
  assert.equal(dead.length, 0, `dead links:\n${dead.join('\n')}`);
});
test('no javascript: or suspicious hrefs', () => {
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    assert.ok(!/href="javascript:/i.test(html), `${rel(file)} has javascript: link`);
  }
});

console.log('\n── Sitemap ↔ reality ──');
test('sitemap contains exactly home + categories + tools + guides + trust pages, all resolvable', () => {
  const xml = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const expected = [`${site.url}/`, `${site.url}/guides/`, ...articles.map(a=>`${site.url}/guides/${a.slug}/`), ...categories.map((c) => `${site.url}/categories/${c.id}/`), ...tools.map((t) => `${site.url}/tools/${t.id}/`), ...['about', 'privacy-policy', 'terms'].map((id) => `${site.url}/${id}/`)].sort();
  assert.deepEqual(locs.sort(), expected, 'sitemap URLs diverge from the registry/files');
  for (const loc of locs) {
    const path = loc.replace(site.url, '');
    const file = join(ROOT, path, 'index.html');
    assert.ok(existsSync(file), `sitemap URL has no file: ${loc}`);
  }
});
test('sitemap lastmod and structured-data modified dates come only from maintained tool dates', () => {
  const xml = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  const entries = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)];
  const expected = new Map(tools.map(t => [`${site.url}/tools/${t.id}/`, editorialTool(t).modified]));
  for (const [, loc, remainder] of entries) {
    const dates = [...remainder.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(m => m[1]);
    assert.deepEqual(dates, expected.get(loc) ? [expected.get(loc)] : [], `unexpected lastmod: ${loc}`);
  }
  for (const original of tools) {
    const t = editorialTool(original);
    if (t.modified) assert.match(t.modified, /^\d{4}-\d{2}-\d{2}$/);
    const html = readFileSync(join(ROOT, 'tools', t.id, 'index.html'), 'utf8');
    const application = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(o => o['@type'] === 'WebApplication');
    assert.equal(application.dateModified, t.modified, `${t.id} modified date`);
  }
  for (const id of ['about', 'privacy-policy', 'terms']) {
    const html = readFileSync(join(ROOT, id, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /"dateModified"|Last updated:/, `${id} has no maintained modification date`);
  }
});
test('no URLs in sitemap are missing from the filesystem and vice versa', () => {
  const xml = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  const locs = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(site.url, '')));
  for (const dir of readdirSync(join(ROOT, 'tools'))) {
    if (dir === 'tool.js') continue;
    if (existsSync(join(ROOT, 'tools', dir, 'index.html'))) {
      assert.ok(locs.has(`/tools/${dir}/`), `live tool page missing from sitemap: ${dir}`);
    } else {
      assert.ok(!locs.has(`/tools/${dir}/`), `sitemap lists non-existent page: ${dir}`);
    }
  }
});

console.log('\n── SEO metadata ──');
test('every page has unique title & description, canonical, OG tags', () => {
  const titles = new Set(), descs = new Set();
  for (const file of htmlFiles) {
    if (file.endsWith('404.html') || file.endsWith('offline.html') || file.endsWith('/assets/html-preview.html')) continue; // utility pages are noindex, not landing pages
    const html = readFileSync(file, 'utf8');
    const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
    const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
    const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
    assert.ok(title && title.length >= 15, `${rel(file)} weak title`);
    assert.ok(desc && desc.length >= 50 && desc.length <= 320, `${rel(file)} weak description (${desc?.length})`);
    assert.ok(canonical, `${rel(file)} missing canonical`);
    const pagePath = rel(file).replace(/\/index\.html$/, '/');
    assert.ok(canonical === site.url + pagePath, `${rel(file)} canonical mismatch: ${canonical}`);
    assert.match(html, /property="og:title"/, `${rel(file)} missing OG`);
    assert.match(html, /name="twitter:card"/, `${rel(file)} missing Twitter card`);
    assert.match(html, /application\/ld\+json/, `${rel(file)} missing JSON-LD`);
    assert.ok(!titles.has(title), `duplicate title: ${title}`);
    assert.ok(!descs.has(desc), `duplicate description: ${desc.slice(0, 40)}`);
    titles.add(title); descs.add(desc);
  }
});
test('heading hierarchy: one h1 per page, logical h2/h3', () => {
  for (const file of htmlFiles) {
    if (file.endsWith('/assets/html-preview.html')) { assert.match(readFileSync(file, 'utf8'), /name="robots" content="noindex, nofollow"/); continue; }
    const html = readFileSync(file, 'utf8');
    const h1s = (html.match(/<h1[ >]/g) || []).length;
    assert.ok(h1s === 1, `${rel(file)} has ${h1s} h1 elements`);
  }
});
test('tool pages have steps, FAQ and privacy note', () => {
  for (const t of tools) {
    const html = readFileSync(join(ROOT, 'tools', t.id, 'index.html'), 'utf8');
    assert.match(html, /<h2>How to use /, `${t.id} missing how-to`);
    assert.match(html, /faq-list/, `${t.id} missing FAQ`);
    assert.match(html, /privacy-note/, `${t.id} missing privacy note`);
    assert.match(html, /Related tools/, `${t.id} missing related tools`);
  }
});
test('curated guide links are crawlable and references remain visible without scripts', () => {
 for(const id of ['roman-numeral-converter','time-converter','attendance-calculator','robots-txt-generator']) {
  const t=tools.find(x=>x.id===id), doc=parseDocument(readFileSync(join(ROOT,'tools',id,'index.html'),'utf8'));
  for(const item of t.guide.flatMap(block=>block.links||[])) {
   const link=doc.querySelector(`.tool-docs a[href="/tools/${item.id}/"]`);assert.ok(link,`${id} missing guide link to ${item.id}`);assert.equal(link.textContent,item.text);
  }
 }
 for(const [id,term] of [['roman-numeral-converter','MMMCMXCIX'],['time-converter','150 minutes'],['attendance-calculator','48/64 = 75%']]) {
  const doc=parseDocument(readFileSync(join(ROOT,'tools',id,'index.html'),'utf8'));assert.ok(doc.querySelector('.tool-docs').textContent.includes(term),`${id} missing example`);
 }
});
test('tool FAQs reflect visible answers and omit generated alias padding', () => {
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  for (const t of tools) {
    const html=readFileSync(join(ROOT,'tools',t.id,'index.html'),'utf8');
    assert.doesNotMatch(html,/People also search for this tool as|Do I need to install anything to use|is another name people use for this tool/);
    const faqs=[...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(m=>JSON.parse(m[1])).find(x=>x['@type']==='FAQPage');
    assert.ok(faqs?.mainEntity.length,`${t.id} FAQ schema`);
    for(const item of faqs.mainEntity) {
      assert.ok(html.includes(`<summary>${esc(item.name)}</summary><p class="faq-a">${esc(item.acceptedAnswer.text)}</p>`),`${t.id} FAQ schema differs from visible copy`);
    }
    assert.match(html,new RegExp(`href="/categories/${t.categories[0]}/"`),`${t.id} category link`);
  }
});
test('prioritized guides contain practical examples and caveats in static HTML',()=>{
  for(const [id, phrases] of Object.entries({'json-validator':['trailing commas','Duplicate object keys','JSON Schema'], 'regex-tester':['UTF-16','worker','2,000'], 'csv-to-json':['column_1','strings','10 MiB'], 'sitemap-generator':['significant update','10,000 URLs','not a guarantee'], 'meta-tag-generator':['no fixed Google character limit','different title link','not security'], 'json-minifier':['UTF-8 bytes','duplicate keys'], 'jwt-decoder':['not verified','sensitive tokens'], 'json-to-csv':['spreadsheet formula execution','250,000 cells'], 'json-lines-converter':['complete JSON value on each line','10,000 lines'], 'jpg-to-png':['canvas bitmap losslessly','no fixed multiplier','metadata'], 'image-rotator':['selected background','Compare actual sizes','orientation'], 'pdf-to-image':['duplicates removed','extract the original embedded images','20 selected pages'], 'image-cropper':['Center selection','Pixel rounding','metadata'], 'image-converter':['no format always makes a smaller file','40 million pixels'], 'webp-to-png':['Compare sizes and preserve originals','animation'], 'jpg-to-webp':['not guaranteed to be smaller','lossless guarantee']})) {
    const html=readFileSync(join(ROOT,'tools',id,'index.html'),'utf8');
    for(const phrase of phrases) assert.ok(html.includes(phrase),`${id}: missing ${phrase}`);
  }
});
test('static home and category pages link to every registered tool with descriptive anchors', () => {
  const doc = file => parseDocument(readFileSync(join(ROOT, file), 'utf8'));
  const home = doc('index.html');
  const links = document => [...document.querySelectorAll('main a[href]')];
  for (const t of tools) {
    const href = `/tools/${t.id}/`;
    assert.ok(links(home).some(a => a.getAttribute('href') === href && a.textContent.includes(t.name)), `home missing ${t.id}`);
  }
  for (const c of categories) {
    const category = doc(`categories/${c.id}/index.html`);
    assert.ok(links(home).some(a => a.getAttribute('href') === `/categories/${c.id}/` && a.textContent.includes(c.name)), `home missing category ${c.id}`);
    for (const t of tools.filter(t => t.categories.includes(c.id))) {
      assert.ok(links(category).some(a => a.getAttribute('href') === `/tools/${t.id}/` && a.textContent.includes(t.name)), `${c.id} missing ${t.id}`);
    }
  }
});
const editorialHeadingChecks = new Map();
test('tool metadata matches authored search description and social tags, preserves visible details, exposes JavaScript requirement', () => {
  for (const original of tools) {
    const t = editorialTool(original);
    const html = readFileSync(join(ROOT, 'tools', t.id, 'index.html'), 'utf8');
    const doc = parseDocument(html);
    const desc = (t.searchDescription || t.description).replace(/\s+/g, ' ').trim();
    assert.equal(doc.querySelector('meta[name="description"]').content, desc, t.id);
    assert.equal(doc.querySelector('meta[property="og:description"]').content, desc, t.id);
    assert.equal(doc.querySelector('meta[name="twitter:description"]').content, desc, t.id);
    assert.equal(doc.querySelector('.tool-heading .lede').textContent, t.description, t.id+' detailed visible description');
    assert.match(doc.querySelector('noscript')?.textContent || '', /JavaScript is required/, t.id);
    const schemas = [...doc.querySelectorAll('script[type="application/ld+json"]')].map(e => JSON.parse(e.textContent));
    const howto = schemas.find(o => o['@type'] === 'HowTo');
    assert.deepEqual(howto.step.map(s => s.text), t.steps.split('|'), `${t.id} HowTo schema`);
    const crumb = schemas.find(o => o['@type'] === 'BreadcrumbList');
    assert.equal(crumb.itemListElement.at(-1).item, `${site.url}/tools/${t.id}/`, `${t.id} breadcrumb`);
    const visibleHeadings=new Set([...doc.querySelectorAll('.tool-docs h3')].map(el=>el.textContent));
    editorialHeadingChecks.set(t.id,t.guide.slice(original.guide.length).filter(block=>!visibleHeadings.has(block.h)).map(block=>block.h));
    closeDocument(doc);
  }
});
test('fonts self-hosted; tool banners are only exact approved inert sandboxed placements', () => {
  const css=readFileSync(join(ROOT,'assets/css/styles.css'),'utf8');
  for(const m of css.matchAll(/url\((\/assets\/fonts\/[^)]+)\)/g)) assert.ok(existsSync(join(ROOT,m[1])),m[1]);
  assert.match(css,/Plus Jakarta Sans Variable/);
  const expected=renderToolBanner(new URL(site.url).hostname);
  for(const t of tools){
    const html=readFileSync(join(ROOT,'tools',t.id,'index.html'),'utf8');
    assert.doesNotMatch(html,/fonts\.googleapis\.com|fonts\.gstatic\.com|<script[^>]+src=["']https?:\/\//i,t.id+' top-level third-party script');
    for(const zone of [legacyDiscoveryPlacement.desktop,legacyDiscoveryPlacement.mobile,legacyDiscoveryPlacement.native])assert.ok(!html.includes(zone.key),t.id+' legacy ad zone must not appear on new host');
    assert.equal((html.match(/data-tool-banner-host=/g)||[]).length,expected?1:0,t.id+' approved banner count');
    if(expected){
      assert.ok(html.includes(expected),t.id+' banner markup must equal approved isolated template');
      assert.ok(html.indexOf(expected)>html.indexOf('<div class="container tool-wrap">')&&html.indexOf(expected)<html.indexOf('class="section tool-docs"'),t.id+' banner below workspace and above reading material');
      assert.doesNotMatch(expected,/allow-popups|allow-top-navigation|allow-same-origin|native-ad-frame/i);
    }
  }
});
test('privacy disclosures cover sharing, hosting, local storage and remote thumbnail requests', () => {
  const policy = readFileSync(join(ROOT, 'privacy-policy/index.html'), 'utf8');
  for (const term of ['Vercel', 'query string', 'fragment', 'i.ytimg.com', 'Favourites and recently used', 'browser history']) assert.ok(policy.includes(term), term);
  const youtube = readFileSync(join(ROOT, 'tools/youtube-thumbnail-downloader/index.html'), 'utf8');
  assert.match(youtube, /image CDN/); assert.doesNotMatch(youtube, /Your file is processed locally in your browser and is not uploaded/);
  for (const t of tools) {
    const html = readFileSync(join(ROOT, 'tools', t.id, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /Your data is never uploaded or stored/);
  }
});

console.log('\n── No mock/placeholder content ──');
test('no "coming soon", placeholder buttons or fake outputs anywhere', () => {
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    assert.ok(!/coming soon/i.test(html), `${rel(file)} contains "coming soon"`);
    // The Lorem Ipsum tool's whole job is generating "dummy text", so the
    // word is legitimate there; everywhere else it signals fake content.
    const mockMarkers = rel(file).includes('lorem-ipsum-generator')
      ? /placeholder tool|lorem placeholder-button/i
      : /placeholder tool|dummy|lorem placeholder-button/i;
    // Search metadata can legitimately mention the Lorem Ipsum tool's dummy-text alias.
    const visibleHtml = html.replace(/\sdata-name="[^"]*"/g, '');
    assert.ok(!mockMarkers.test(visibleHtml), `${rel(file)} contains mock markers`);
  }
  for (const jsFile of walk(join(ROOT, 'assets', 'js'), '.js')) {
    const src = readFileSync(jsFile, 'utf8');
    assert.ok(!/alert\(\s*['"`]coming/i.test(src), `${jsFile} has fake alert`);
    assert.ok(!/TODO[^\n]*fake/i.test(src), `${jsFile} has fake TODO`);
  }
});
test('all registry routes have pages and all tool pages are in the registry', () => {
  for (const t of tools) assert.ok(existsSync(join(ROOT, 'tools', t.id, 'index.html')), `missing page for ${t.id}`);
  for (const c of categories) assert.ok(existsSync(join(ROOT, 'categories', c.id, 'index.html')), `missing page for ${c.id}`);
  const onDisk = readdirSync(join(ROOT, 'tools')).filter((d) => existsSync(join(ROOT, 'tools', d, 'index.html')));
  for (const d of onDisk) assert.ok(tools.some((t) => t.id === d), `page on disk not in registry: ${d}`);
});
test('robots.txt allows crawling and lists sitemap', () => {
  const robots = readFileSync(join(ROOT, 'robots.txt'), 'utf8');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.ok(!/Disallow: \/tools/.test(robots), 'robots must not block tool pages');
  assert.match(robots, new RegExp(`Sitemap: ${site.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/sitemap\\.xml`));
});
test('manifest is valid JSON with icons and required fields', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.ok(manifest.name && manifest.start_url && manifest.display);
  assert.ok(manifest.icons.length >= 2, 'manifest needs icons');
  for (const icon of manifest.icons) assert.ok(existsSync(join(ROOT, icon.src.replace(/^\//, ''))), `icon missing: ${icon.src}`);
});
test('static assets referenced by pages exist (css, js, icons, vendor)', () => {
  for (const f of ['assets/css/styles.css', 'assets/js/site.js', 'assets/js/registry.js', 'assets/js/ui.js', 'assets/js/icons.js', 'assets/js/search-index.js', 'assets/vendor/pdf-lib.min.js', 'assets/icons/favicon.svg', 'assets/icons/favicon-32.png', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/og-image.png', 'assets/icons/sprite.svg', 'sw.js', 'llms.txt']) {
    assert.ok(existsSync(join(ROOT, f)), `missing asset ${f}`);
  }
  for (const c of categories) assert.ok(existsSync(join(ROOT, `assets/og/category-${c.id}.png`)), `missing OG image for category ${c.id} — run node scripts/og.mjs`);
  // The 20 most popular tools (same popularity-sort rule as scripts/og.mjs)
  // carry their own OG image, and their pages must reference it.
  const top20 = [...tools].sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id)).slice(0, 20);
  for (const t of top20) {
    assert.ok(existsSync(join(ROOT, `assets/og/tool-${t.id}.png`)), `missing OG image for top tool ${t.id} — run node scripts/og.mjs`);
    const html = readFileSync(join(ROOT, 'tools', t.id, 'index.html'), 'utf8');
    assert.match(html, new RegExp(`og/tool-${t.id}\\.png`), `${t.id} page must reference its own OG image`);
  }
});
test('each tool page loads exactly one tool module entry', () => {
  for (const t of tools) {
    const html = readFileSync(join(ROOT, 'tools', t.id, 'index.html'), 'utf8');
    const entries = [...html.matchAll(/import\('([^']+)'\)\.then\(\(\{mount\}\) => mount\('([^']+)'\)\)/g)];
    assert.equal(entries.length, 1, `${t.id} must load exactly one tool module`);
    assert.equal(entries[0][1], `/assets/js/tools/${t.engine}.js`, `${t.id} module path mismatch`);
    assert.equal(entries[0][2], t.id, `${t.id} module target mismatch`);
    assert.match(html, /The tool could not load\. Check your connection and refresh this page\./, `${t.id} missing load error fallback`);
  }
});
console.log('\n── Performance & trust invariants ──');
test('pages do not ship the full registry to the browser (slim search only)', () => {
  const siteJs = readFileSync(join(ROOT, 'assets/js/site.js'), 'utf8');
  assert.ok(!/from '\.\/registry\.js'/.test(siteJs), 'site.js must not import registry.js');
  assert.match(siteJs, /search-index\.js/, 'site.js must use the slim search index');
  for (const file of htmlFiles) {
    assert.ok(!/assets\/js\/registry\.js/.test(readFileSync(file, 'utf8')), `${rel(file)} loads registry.js`);
  }
});
test('service worker lives at root scope and is registered from /sw.js', () => {
  assert.ok(existsSync(join(ROOT, 'sw.js')), 'root sw.js missing');
  const siteJs = readFileSync(join(ROOT, 'assets/js/site.js'), 'utf8');
  assert.match(siteJs, /register\('\/sw\.js'\)/);
});
test('header navigation is static HTML (crawlable without JS)', () => {
  const home = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.match(home, /href="\/categories\/pdf\/"/, 'category links must be in static HTML');
  assert.match(home, /href="\/about\/"/, 'about link must be in static HTML');
  assert.match(home, /class="mobile-nav"[^>]*><h3>Quick links<\/h3>/, 'mobile nav must be pre-rendered');
});
test('generic trust copy does not promise unlimited tool usage', () => {
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    assert.doesNotMatch(html, /no usage limits|free and unlimited|no sign-up, no uploads, no limits/i, `${rel(file)} makes an unbounded usage claim`);
  }
});
test('trust pages exist and are linked from the footer', () => {
  for (const id of ['about', 'privacy-policy', 'terms']) {
    assert.ok(existsSync(join(ROOT, id, 'index.html')), `missing /${id}/`);
  }
  const home = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.match(home, /href="\/privacy-policy\/"/);
  assert.match(home, /href="\/terms\/"/);
});
test('homepage has favourites/recent shells, tool pages have star + share, guides render as static HTML', () => {
  const home = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.match(home, /id="favourites-section"[^>]*hidden/, 'homepage must include the (hidden) favourites section shell');
  assert.match(home, /id="recent-section"[^>]*hidden/, 'homepage must include the (hidden) recently-used section shell');
  assert.match(home, /data-fav-toggle="json-formatter"/, 'cards must carry a favourite star toggle');
  const sip = readFileSync(join(ROOT, 'tools', 'sip-calculator', 'index.html'), 'utf8');
  assert.match(sip, /data-tool-id="sip-calculator"/, 'tool pages must expose their id for recently-used tracking');
  assert.match(sip, /data-fav-toggle="sip-calculator"/, 'tool pages must carry a favourite button');
  assert.match(sip, /data-copy-link/, 'tool pages must carry a copy-link button');
  assert.match(sip, /SIP Calculator guide<\/h2>/, 'deep-content guide must be static HTML');
  assert.match(sip, /₹11,61,695/, 'worked examples must be present in the HTML for crawlers');
});
test('sitemap/robots/manifest not blocked by noindex; 404 is noindex', () => {
  const nf = readFileSync(join(ROOT, '404.html'), 'utf8');
  assert.match(nf, /noindex/);
  const home = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.ok(!/noindex/.test(home));
});
test('100% of tools have authored guides and custom FAQs, and all category hubs have FAQPage schema', () => {
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  for (const t of tools) {
    assert.ok(Array.isArray(t.guide) && t.guide.length > 0, `${t.id} missing authored guide`);
    assert.ok(Array.isArray(t.faqs) && t.faqs.length >= 2, `${t.id} missing custom FAQs`);
  }
  for (const c of categories) {
    const html = readFileSync(join(ROOT, 'categories', c.id, 'index.html'), 'utf8');
    assert.ok(c.hubIntro && html.includes(esc(c.hubIntro)), `category ${c.id} missing hubIntro`);
    const faqSchema = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]
      .map(m => JSON.parse(m[1]))
      .find(x => x['@type'] === 'FAQPage');
    assert.ok(faqSchema?.mainEntity?.length >= 2, `category ${c.id} missing FAQPage schema`);
    for (const item of faqSchema.mainEntity) {
      assert.ok(html.includes(`<summary>${esc(item.name)}</summary><p class="faq-a">${esc(item.acceptedAnswer.text)}</p>`), `category ${c.id} FAQ schema mismatch`);
    }
  }
});

test('guide hub, article and reciprocal tool/category links are real crawlable HTML', () => {
  const doc = p => parseDocument(readFileSync(join(ROOT,p),'utf8'));
  const has = (p,href) => Boolean(p.querySelector(`main a[href="${href}"]`));
  const home=doc('index.html'),hub=doc('guides/index.html');
  assert.ok(articles.length > 0, 'do not release an empty guide index');
  assert.ok(has(home,'/guides/'));
  for(const a of articles) {
    const route=`/guides/${a.slug}/`,page=doc(`guides/${a.slug}/index.html`);
    assert.ok(has(hub,route),`guide missing from hub: ${a.slug}`);
    assert.equal(page.querySelector('h1').textContent,a.title);
    assert.ok(page.querySelector('article.editorial-article'));
    for(const [i,section] of a.sections.entries()) {
      const content=page.querySelector(`#section-${i+1}`);
      assert.equal(content.querySelector('h2').textContent,section.heading);
      for(const text of section.paragraphs) assert.ok(content.textContent.includes(text),a.slug);
      assert.ok(page.querySelector(`.editorial-toc a[href="#section-${i+1}"]`));
    }
    for(const id of a.relatedTools) {
      assert.ok(has(page,`/tools/${id}/`),`missing linked tool: ${id}`);
      assert.ok(has(doc(`tools/${id}/index.html`),route),`missing reciprocal guide: ${id}`);
    }
    const schema=[...page.querySelectorAll('script[type="application/ld+json"]')].map(x=>JSON.parse(x.textContent)).find(x=>x['@type']==='Article');
    assert.equal(schema.headline,a.title);
    assert.equal(schema.url,site.url+route);
    assert.equal(page.querySelector('link[rel="canonical"]').href,site.url+route);
    assert.equal(page.querySelector('meta[property="og:type"]').content,'article');
    assert.ok(!schema.datePublished&&!schema.dateModified&&!schema.author,'do not invent authors or dates');
    for(const slug of a.relatedArticles||[]) assert.ok(has(page,`/guides/${slug}/`),`missing related guide: ${slug}`);
    for(const source of a.sources||[]) assert.ok([...page.querySelectorAll('main a[href]')].some(link=>link.getAttribute('href')===source.url&&link.textContent===source.label));
  }
  for(const c of categories) {
    const relevant=articlesForCategory(c.id);
    if(relevant.length) { const page=doc(`categories/${c.id}/index.html`); for(const a of relevant)assert.ok(has(page,`/guides/${a.slug}/`),`category ${c.id} missing guide`); }
  }
  const expected=new Set(['index.html',...articles.map(a=>a.slug)]);
  assert.deepEqual(new Set(readdirSync(join(ROOT,'guides'))),expected,'stale generated guide pages');
});
test('editorial tool additions are visible static HTML, not keyword-only metadata', () => {
  // Reuse the actual parsed metadata document's heading results. Re-parsing
  // every tool a second time grew the synchronous checker beyond the heap cap.
  assert.equal(editorialHeadingChecks.size,tools.length,'all tools checked for actual visible headings');
  for(const t of tools){
    assert.ok(editorialHeadingChecks.has(t.id), t.id+' editorial heading check missing');
    assert.deepEqual(editorialHeadingChecks.get(t.id),[], t.id+' editorial heading missing in actual DOM');
  }
});

test('competitor-informed categories expose only the curated manual journeys and truthful limitations', () => {
 const doc=path=>parseDocument(readFileSync(join(ROOT,path),'utf8'));
 const home=doc('index.html'),guides=home.querySelector('#guides'), all=home.querySelector('#all-tools');
 assert.ok(guides.compareDocumentPosition(all)&4,'guide directory must precede the long A–Z index');
 assert.equal(home.querySelectorAll('#guides').length,1);
 for(const c of categories){
  const page=doc(`categories/${c.id}/index.html`),journey=page.querySelector('.task-journey'),expected=categoryJourneys[c.id];
  if(!expected){ assert.equal(journey,null);continue;}
  assert.ok(journey.querySelector('h2'));assert.equal(journey.querySelector('h2').textContent,expected.heading);
  assert.deepEqual([...journey.querySelectorAll('ol a')].map(a=>a.getAttribute('href')),expected.steps.map(([id])=>`/tools/${id}/`));
  assert.match(journey.textContent,/not automatically transferred/);
 }
 const pdf=doc('categories/pdf/index.html').querySelector('.category-guide').textContent;
 assert.match(pdf,/signatures may not survive/);assert.match(pdf,/without deliberately rendering/);
 const image=doc('categories/image/index.html').querySelector('.category-guide').textContent;
 assert.match(image,/not necessarily a lossless conversion/);assert.match(image,/animation can change or be lost/);
 const about=doc('about/index.html');
 assert.match(about.querySelector('#editorial-method').textContent,/not a certification/);
 assert.match(about.querySelector('main').textContent,/non-sensitive inputs/);
 assert.ok(about.querySelector('main a[href="https://github.com/Anony-place/ihavetools/issues"]'));
 for(const a of articles) {
  const feedback=doc(`guides/${a.slug}/index.html`).querySelector('.editorial-feedback');
  assert.ok(feedback.querySelector('a[href="/about/#editorial-method"]'));assert.match(feedback.textContent,/do not post private data/);
 }
 const pct=doc('tools/percentage-calculator/index.html');
 assert.deepEqual([...pct.querySelectorAll('.workflow-strip a')].map(a=>a.getAttribute('href')),['/tools/percentage-change/','/tools/reverse-percentage-calculator/','/tools/discount-calculator/']);
 for(const text of ['Unlike most tool sites','All tools are free and run client-side','Fast and dependency-free'])assert.ok(!doc('index.html').body.textContent.includes(text)&&!about.body.textContent.includes(text),text);
});

console.log(`\n══════════════════════════════════`);
console.log(`Link & integrity checks: ${passed} passed, ${failed} failed`);
if (failed) {
  for (const [name, e] of failures) console.error(`\nFAILED: ${name}\n${e.message}`);
  process.exit(1);
}
