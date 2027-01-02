#!/usr/bin/env node
// Validate every production-packaged tool page served over HTTP, without
// executing JavaScript: search metadata, crawlability, visible useful content,
// schema parity, internal links and inventory. This is not an indexing test.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { tools, site, categories, toolById } from '../assets/js/registry.js';
import { toolSearchContent, editorialTool, contextualToolLinks } from './editorial.mjs';

const root=resolve(fileURLToPath(new URL('../dist/',import.meta.url)));
const types={'.html':'text/html; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8'};
const server=createServer(async (req,res)=>{
  try{
    let path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(path!==root&&!path.startsWith(root+sep))throw Error('invalid path');
    if((await stat(path)).isDirectory())path=resolve(path,'index.html');
    res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(await readFile(path));
  }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port, origin=site.url.replace(/\/$/,'');
const fetchText=async path=>{
  const res=await fetch(base+path);
  assert.equal(res.status,200,path+' HTTP status');
  return res.text();
};
const parse=async path=>new JSDOM(await fetchText(path),{url:origin+path});
const norm=s=>s.replace(/\s+/g,' ').trim();
const text=(doc,selector)=>doc.querySelector(selector)?.textContent;
const attribute=(doc,selector,attr)=>doc.querySelector(selector)?.getAttribute(attr);
const links=doc=>new Set([...doc.querySelectorAll('main a[href]')].map(a=>a.getAttribute('href')));
const href=id=>'/tools/'+id+'/';
try{
  assert.equal(Object.keys(toolSearchContent).length,tools.length);
  const coverage=(await readFile(new URL('../docs/per-tool-search-intents.tsv',import.meta.url),'utf8')).replace(/\n$/,'').split('\n');
  assert.equal(coverage.length,tools.length+1,'coverage report row count');
  const report=new Map(coverage.slice(1).map(row=>{const fields=row.split('\t');return [fields[0],fields];}));
  assert.equal(report.size,tools.length,'coverage report unique ids');
  for(const tool of tools){
    const e=toolSearchContent[tool.id],r=report.get(tool.id);assert.ok(r,tool.id+' coverage report');
    const row=[tool.id,origin+href(tool.id),tool.categories[0],tool.engine,e.seoTitle,e.metaDescription,e.sections.map(s=>s.heading).join('; ')||'—',(contextualToolLinks[tool.id]||[]).map(([id])=>id).join('; ')||'—'];
    assert.deepEqual(r,row,tool.id+' coverage report drift');
  }
  const robots=await fetchText('/robots.txt');
  assert.match(robots,/User-agent: \*/);assert.match(robots,/Allow: \//);
  assert.ok(robots.includes('Sitemap: '+origin+'/sitemap.xml'));
  assert.doesNotMatch(robots,/Disallow:\s*\/(?:tools(?:\/|\s|$)|\s*$)/i);
  const sitemap=await fetchText('/sitemap.xml');
  const entries=[...sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)];
  const listed=new Map();
  for(const [,loc,tail] of entries){assert.ok(!listed.has(loc),'duplicate sitemap '+loc);listed.set(loc,tail.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]);}
  const expected=new Set(tools.map(t=>origin+href(t.id)));
  assert.deepEqual(new Set([...listed.keys()].filter(x=>x.startsWith(origin+'/tools/'))),expected);
  const home=await parse('/'),homeLinks=links(home.window.document);home.window.close();
  const categoryLinks=new Map();
  for(const cat of categories){const dom=await parse('/categories/'+cat.id+'/');categoryLinks.set(cat.id,links(dom.window.document));dom.window.close();}
  const titles=new Set(),descriptions=new Set(),inbound=new Map(tools.map(t=>[t.id,new Set()]));
  let sections=0,sectionsPages=0,metadataOnly=0;
  for(const original of tools){
    const t=editorialTool(original),id=t.id,route=href(id),entry=toolSearchContent[id],canonical=origin+route;
    const dom=await parse(route),doc=dom.window.document;
    try {
      assert.equal(doc.title,entry.seoTitle+' | '+site.name,id+' unique title');
      const meta=attribute(doc,'meta[name="description"]','content');
      assert.equal(meta,norm(entry.metaDescription),id+' search snippet');
      assert.ok(!titles.has(doc.title.toLowerCase())&&!descriptions.has(meta.toLowerCase()),id+' duplicate metadata');
      titles.add(doc.title.toLowerCase());descriptions.add(meta.toLowerCase());
      assert.equal(doc.querySelectorAll('h1').length,1,id+' H1');
      assert.equal(norm(text(doc,'h1')),t.name,id+' task H1');
      assert.equal(text(doc,'.tool-heading .lede'),t.description,id+' detailed visible description preserved');
      assert.equal(doc.querySelectorAll('link[rel="canonical"]').length,1,id+' canonical count');
      assert.equal(attribute(doc,'link[rel="canonical"]','href'),canonical,id+' self canonical');
      assert.match(attribute(doc,'meta[name="robots"]','content'),/^index, follow\b/,id+' indexable robots');
      assert.equal(attribute(doc,'meta[property="og:url"]','content'),canonical,id+' social URL');
      assert.equal(attribute(doc,'meta[property="og:title"]','content'),doc.title,id+' OG title');
      assert.equal(attribute(doc,'meta[name="twitter:title"]','content'),doc.title,id+' Twitter title');
      assert.equal(attribute(doc,'meta[property="og:description"]','content'),meta,id+' OG description');
      assert.equal(attribute(doc,'meta[name="twitter:description"]','content'),meta,id+' Twitter description');
      assert.ok(listed.has(canonical),id+' sitemap');assert.equal(listed.get(canonical),t.modified,id+' maintained lastmod');
      assert.equal(attribute(doc,'#tool-app','data-tool-id'),id,id+' real engine entry point');
      assert.equal(doc.querySelector('#tool-app').children.length,0,id+' no fabricated precomputed output');
      assert.match(text(doc,'noscript'),/JavaScript is required/,id+' no-JS fallback');
      const schemas=[...doc.querySelectorAll('script[type="application/ld+json"]')].map(e=>JSON.parse(e.textContent));
      const app=schemas.find(s=>s['@type']==='WebApplication'),how=schemas.find(s=>s['@type']==='HowTo'),faq=schemas.find(s=>s['@type']==='FAQPage'),crumb=schemas.find(s=>s['@type']==='BreadcrumbList');
      assert.equal(app.url,canonical,id+' application URL');assert.equal(app.name,t.name,id+' application name');assert.equal(app.description,t.description,id+' application description');assert.equal(app.dateModified,t.modified,id+' schema date');
      assert.equal(app.offers.price,'0',id+' free truthful price');assert.equal(app.browserRequirements,'Requires JavaScript',id+' framework requirement');assert.ok(!app.aggregateRating&&!app.review,id+' no invented reviews or ratings');
      assert.deepEqual(how.step.map(s=>s.text),[...doc.querySelectorAll('.howto li')].map(e=>e.textContent),id+' HowTo parity');
      assert.deepEqual(faq.mainEntity.map(s=>[s.name,s.acceptedAnswer.text]),[...doc.querySelectorAll('.faq-list details')].map(e=>[e.querySelector('summary').textContent,e.querySelector('.faq-a').textContent]),id+' visible FAQ parity');
      assert.equal(crumb.itemListElement.at(-1).item,canonical,id+' breadcrumb URL');
      assert.ok(homeLinks.has(route),id+' home link');
      for(const cat of t.categories)assert.ok(categoryLinks.get(cat).has(route),id+' category link '+cat);
      for(const a of doc.querySelectorAll('.tool-docs a[href^="/tools/"],.workflow-strip a[href^="/tools/"]')){
        const target=a.getAttribute('href').match(/^\/tools\/([^/]+)\/$/)?.[1];
        assert.ok(target&&toolById.has(target),id+' invalid contextual link');
        if(target!==id)inbound.get(target).add(id);
      }
      if(entry.sections.length)sectionsPages++;else metadataOnly++;
      for(const section of entry.sections){
        const headings=[...doc.querySelectorAll('.tool-docs h3')].filter(e=>e.textContent===section.heading);
        assert.equal(headings.length,1,id+' unique new section visible without executing JS');
        const block=[];for(let el=headings[0].nextElementSibling;el&&el.tagName!=='H3';el=el.nextElementSibling)block.push(el);
        for(const paragraph of section.paragraphs)assert.ok(block.some(e=>e.tagName==='P'&&e.textContent===paragraph),id+' text rendered verbatim');
        for(const bullet of section.bullets||[])assert.ok(block.some(e=>[...e.querySelectorAll('li')].some(li=>li.textContent===bullet)),id+' bullet rendered verbatim');
        sections++;
      }
      for(const [target,note] of contextualToolLinks[id]||[]) assert.ok([...doc.querySelectorAll('.tool-docs a')].some(a=>a.getAttribute('href')===href(target)&&a.parentElement.textContent.includes(note)),id+' contextual link');
    }finally{dom.window.close();}
  }
  for(const id of ['lorem-ipsum-generator','quadratic-equation-solver','prime-factorization-calculator','rd-calculator'])assert.ok(inbound.get(id).size>=2,id+' needs contextual inbound links');
  for(const path of ['/scripts/editorial/tool-search-content.json','/assets/js/registry.js','/assets/js/registry-seo-content.js','/docs/per-tool-search-intents.tsv']){
    const r=await fetch(base+path);assert.equal(r.status,404,path+' build-only data not published');
  }
  const orphaned=[...inbound].filter(([,v])=>!v.size).map(([k])=>k);
  assert.deepEqual(orphaned,[],'no tool should have zero contextual inbound links after repair');
  console.log('Per-tool SEO package check: '+tools.length+'/'+tools.length+' real HTTP 200 routes, '+titles.size+' unique titles, '+descriptions.size+' unique descriptions, '+sections+' new task sections on '+sectionsPages+' pages, '+metadataOnly+' pages with existing guide paragraphs retained. Canonicals, robots, sitemap, static schema parity, home/category links, all contextual targets and private source exclusions verified. No ranking or indexing claim.');
}finally{server.close();}
