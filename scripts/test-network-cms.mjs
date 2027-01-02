// Verify the exact checked-in external rewrite contract and packaged discovery.
// This is a local configuration/static-artifact check; a Vercel preview and
// the hub's own published-only integration tests verify live routing behavior.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {site,tools} from '../assets/js/registry.js';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const dist=join(root,'dist'),origin=site.url,hub='https://oopssecurity.in/network/tools';
assert.equal(origin,'https://tools.oopssecurity.in');
const config=JSON.parse(readFileSync(join(root,'vercel.json'),'utf8'));
assert.equal(config.trailingSlash,true);
const expected=[
  ['/journal/',hub+'/journal'],
  ['/journal/:slug([a-z0-9-]+)/',hub+'/journal/:slug'],
  ['/pages/',hub+'/pages'],
  ['/pages/:slug([a-z0-9-]+)/',hub+'/pages/:slug'],
  ['/library-sitemap.xml',hub+'/library-sitemap.xml']
];
assert.deepEqual(config.rewrites,expected.map(([source,destination])=>({source,destination})));
for(const [source,destination] of expected){
  assert.ok(destination.startsWith(hub+'/'));
  const headers=config.headers.find(h=>h.source===source)?.headers;
  assert.ok(headers?.some(h=>h.key==='Cache-Control'&&h.value==='no-store'),source+' cache-control');
  assert.ok(headers?.some(h=>h.key==='Vercel-CDN-Cache-Control'&&h.value==='no-store'),source+' edge cache-control');
}
// Vercel path matching is separately checked on the real deployment. This
// models the exact five source patterns at path-segment boundaries, allowing
// Vercel's existing HTML trailing-slash normalization.
const match=path=>{
  if(path==='/library-sitemap.xml')return hub+'/library-sitemap.xml';
  const m=/^\/(journal|pages)(?:\/([a-z0-9-]+))?\/?$/.exec(path);
  return m?hub+'/'+m[1]+(m[2]?'/'+m[2]:''):null;
};
for(const type of ['journal','pages']){
  assert.equal(match('/'+type+'/'),hub+'/'+type);
  assert.equal(match('/'+type+'/published-example/'),hub+'/'+type+'/published-example');
  assert.equal(match('/'+type+'/nested/private/'),null);
  assert.equal(match('/'+type+'-admin/'),null);
  assert.equal(match('/'+type+'/%2fadmin'),null);
}
for(const route of ['/','/api/admin','/admin','/network/tools/journal','/guides/','/privacy-policy/','/sitemap.xml','/sw.js','/assets/js/site.js'])assert.equal(match(route),null,route+' not proxied');
for(const tool of tools)assert.equal(match('/tools/'+tool.id+'/'),null,tool.id+' static');
assert.equal(config.redirects.length,60,'existing short-path redirect count');
assert.ok(config.redirects.every(r=>!r.has&&r.destination.startsWith('/tools/')),'no cross-host redirects');
const sitemap=readFileSync(join(dist,'sitemap.xml'),'utf8');
const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(locs.length,210);assert.equal(new Set(locs).size,210);
for(const loc of locs){assert.ok(loc.startsWith(origin+'/'));assert.equal(match(new URL(loc).pathname),null,loc+' stays in native static sitemap');}
const robots=readFileSync(join(dist,'robots.txt'),'utf8');
assert.deepEqual(robots.match(/^Sitemap: .+$/gm),['Sitemap: '+origin+'/sitemap.xml','Sitemap: '+origin+'/library-sitemap.xml']);
const home=readFileSync(join(dist,'index.html'),'utf8');
for(const [label,url] of [['Journal','/journal/'],['Pages','/pages/']]){
  const link='<a href="'+url+'" rel="noreferrer">'+label+'</a>';
  assert.ok(home.includes(link),'homepage discovery '+label);
  for(const tool of tools){const html=readFileSync(join(dist,'tools',tool.id,'index.html'),'utf8');assert.ok(html.includes(link),tool.id+' footer '+label);}
  assert.ok(!existsSync(join(dist,url,'index.html')),'do not publish mock CMS index');
}
assert.ok(!existsSync(join(dist,'library-sitemap.xml')),'dynamic sitemap must come from actual hub, not static fake');
const sw=readFileSync(join(dist,'sw.js'),'utf8');
assert.ok(sw.includes("const VERSION = 'iht-v13';"));
assert.ok(sw.includes("url.pathname === '/library-sitemap.xml') return;"),'dynamic CMS bypass');
console.log('CMS integration: 5 exact trusted public rewrites with no-store, 185 native tools and all 210 existing sitemap entries preserved, real discovery links, secondary sitemap and SW bypass. No private/admin route, mock content, or local CMS copy.');
