import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {site,tools} from '../assets/js/registry.js';
import {renderToolBanner,renderDiscoveryAds,legacyDiscoveryPlacement} from './ad-placement.mjs';
import sharp from 'sharp';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const canonical='https://tools.oopssecurity.in';
const oldHosts=['i-have-tools.vercel.app','ihavetools.vercel.app'];
assert.equal(site.url,canonical);
const config=JSON.parse(readFileSync(join(root,'vercel.json'),'utf8'));
// The owner chose to retain existing Vercel aliases without cross-host
// redirects. Only the original path aliases remain; canonicals identify the
// new production URL, but browsers are not forced to leave an old host.
const routes=config.redirects;
assert.equal(routes.length,60,'existing short route aliases only');
for(const r of routes){
  assert.ok(!r.has&&!r.missing,'no host-conditioned redirect');
  assert.ok(r.source.startsWith('/tools/')&&r.destination.startsWith('/tools/'),'existing local tool path alias');
  assert.ok(!r.destination.startsWith('//')&&!r.destination.includes('://'),'no cross-host redirect');
  assert.equal(r.permanent,true,'existing permanent short route behavior');
}
assert.equal(new Set(routes.map(r=>r.source)).size,60);
const map=path=>routes.find(r=>r.source===path)?.destination??null;
const sitemap=readFileSync(join(root,'dist/sitemap.xml'),'utf8');
const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(locs.length,210);assert.equal(new Set(locs).size,210);
const expectedBanner=renderToolBanner(new URL(canonical).hostname);
const oldKeys=[legacyDiscoveryPlacement.desktop.key,legacyDiscoveryPlacement.mobile.key,legacyDiscoveryPlacement.native.key];
for(const loc of locs){
  assert.ok(loc.startsWith(canonical+'/'));const route=new URL(loc).pathname;
  assert.equal(map(route),null,route+' canonical path has no redirect on any host');
  const html=readFileSync(join(root,'dist',route,'index.html'),'utf8');
  assert.ok(html.includes('<link rel="canonical" href="'+loc+'">'),route+' canonical');
  assert.ok(html.includes('<meta property="og:url" content="'+loc+'">'),route+' social URL');
  assert.ok(!oldHosts.some(h=>html.includes('https://'+h)),route+' public old hostname');
  for(const key of oldKeys)assert.ok(!html.includes(key),route+' old domain ad key');
  const isTool=route.startsWith('/tools/');
  assert.equal((html.match(/data-tool-banner-host=/g)||[]).length,isTool&&expectedBanner?1:0,route+' banner only on approved tools');
  if(isTool&&expectedBanner)assert.ok(html.includes(expectedBanner),route+' exact safe inert placement');
}
for(const r of routes)assert.equal(map(r.source),r.destination,'existing same-host path alias');
const robots=readFileSync(join(root,'dist/robots.txt'),'utf8');assert.ok(robots.includes('Sitemap: '+canonical+'/sitemap.xml'));
assert.equal(renderDiscoveryAds(new URL(canonical).hostname,'page-home'),'','no old discovery ads new domain');
assert.equal(renderDiscoveryAds(new URL(canonical).hostname,'page-category'),'','no old discovery ads new domain');
assert.equal(renderToolBanner('i-have-tools-git-preview.vercel.app'),'','preview must not have approved tool config');
assert.equal(renderToolBanner('ihavetools.vercel.app'),'','old host does not inherit tool ads');
const helper=readFileSync(join(root,'dist/assets/js/tool-banner.js'),'utf8');assert.doesNotMatch(helper,/fetch\(|XMLHttpRequest|localStorage|document\.cookie|location\.search|location\.hash/,'helper does not read private data or network directly');
const sw=readFileSync(join(root,'dist/sw.js'),'utf8');assert.ok(sw.includes('/assets/js/tool-banner.js'));assert.doesNotMatch(sw,/importScripts\(|bauval\.org|abscloud\.org/,'no remote advertising service worker code');
const cards=['assets/icons/og-image.png',...readdirSync(join(root,'dist/assets/og')).filter(f=>f.endsWith('.png')).map(f=>'assets/og/'+f)];
for(const card of cards){const metadata=await sharp(join(root,'dist',card)).metadata();assert.equal(metadata.width,1200,card);assert.equal(metadata.height,630,card);}
for(const source of ['/scripts/ad-placement.mjs','/docs/per-tool-search-intents.tsv','/assets/js/registry.js'])assert.ok(!existsSync(join(root,'dist',source)),source+' build-only source not published');
console.log('Canonical host: 210 self-canonical routes, '+routes.length+' original same-host path aliases, no cross-host redirects, '+tools.length+' tool placements '+(expectedBanner?'approved/inert':'fail-closed')+', no preview/old ad code; '+cards.length+' real 1200×630 social cards. Verify actual production edge behavior after deployment.');
