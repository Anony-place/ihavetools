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
const routes=config.redirects, conditional=routes.filter(r=>r.has?.some(h=>h.type==='host'));
const aliases=routes.filter(r=>!r.has);
assert.equal(conditional.length,aliases.length+1);
for(const r of conditional){
  assert.equal(r.statusCode,301,'Google migration status');assert.equal(r.permanent,undefined);
  const host=r.has[0];assert.equal(host.type,'host');const re=new RegExp(host.value);
  for(const value of oldHosts)assert.ok(re.test(value),value);
  for(const value of ['tools.oopssecurity.in','i-have-tools-git-preview.vercel.app','ihavetools-test.vercel.app','x.i-have-tools.vercel.app','i-have-tools.vercel.app.evil.test'])assert.ok(!re.test(value),'redirect matched wrong host '+value);
  assert.ok(r.destination.startsWith(canonical+'/')&&!r.destination.includes('?'),'preserve path and original query by documented Vercel default');
}
const fallback=conditional.at(-1);
assert.equal(fallback.source,'/:path*');assert.equal(fallback.destination,canonical+'/:path*');
assert.deepEqual(conditional.slice(0,-1).map(r=>[r.source,r.destination]),aliases.map(r=>[r.source,canonical+r.destination]),'direct canonical redirect for every pre-existing short alias');
const map=(host,path,query='?ref=example%20value')=>{
  const rule=routes.find(r=>(!r.has||r.has.every(h=>h.type==='host'&&new RegExp(h.value).test(host)))&&(r.source===path||r.source==='/:path*'));
  if(!rule)return null;
  return {code:rule.statusCode??(rule.permanent===false?307:308),url:rule.destination.replace(':path*',path.slice(1))+query};
};
const sitemap=readFileSync(join(root,'dist/sitemap.xml'),'utf8');
const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(locs.length,210);assert.equal(new Set(locs).size,210);
const expectedBanner=renderToolBanner(new URL(canonical).hostname);
const oldKeys=[legacyDiscoveryPlacement.desktop.key,legacyDiscoveryPlacement.mobile.key,legacyDiscoveryPlacement.native.key];
for(const loc of locs){
  assert.ok(loc.startsWith(canonical+'/'));const route=new URL(loc).pathname;
  for(const host of oldHosts)assert.deepEqual(map(host,route),{code:301,url:loc+'?ref=example%20value'});
  assert.equal(map('tools.oopssecurity.in',route),null,route+' no self-redirect');
  assert.equal(map('i-have-tools-git-preview.vercel.app',route),null,route+' no preview redirect');
  const html=readFileSync(join(root,'dist',route,'index.html'),'utf8');
  assert.ok(html.includes('<link rel="canonical" href="'+loc+'">'),route+' canonical');
  assert.ok(html.includes('<meta property="og:url" content="'+loc+'">'),route+' social URL');
  assert.ok(!oldHosts.some(h=>html.includes('https://'+h)),route+' public old hostname');
  for(const key of oldKeys)assert.ok(!html.includes(key),route+' old domain ad key');
  const isTool=route.startsWith('/tools/');
  assert.equal((html.match(/data-tool-banner-host=/g)||[]).length,isTool&&expectedBanner?1:0,route+' banner only on approved tools');
  if(isTool&&expectedBanner)assert.ok(html.includes(expectedBanner),route+' exact safe inert placement');
}
for(const r of aliases)for(const host of oldHosts)assert.deepEqual(map(host,r.source),{code:301,url:canonical+r.destination+'?ref=example%20value'});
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
console.log('Domain migration: 210 self-canonical routes and 420 exact old-host path/query 301 mappings, '+aliases.length*2+' direct short aliases, '+tools.length+' tool placements '+(expectedBanner?'approved/inert':'fail-closed')+', no preview/loop/old ad code; '+cards.length+' real 1200×630 social cards. Edge responses must still be verified after production deployment.');
