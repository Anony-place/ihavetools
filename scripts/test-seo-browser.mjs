// Test new SEO pages as served from the production allowlisted output.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import AxeBuilder from '@axe-core/playwright';
import { articles, toolContent, categoryJourneys } from './editorial.mjs';
const dist=resolve(fileURLToPath(new URL('../dist/',import.meta.url)));
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.json':'application/json','.xml':'application/xml','.txt':'text/plain','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  try {
    let path=resolve(dist,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(path!==dist&&!path.startsWith(dist+sep))throw Error('Bad path');
    if((await stat(path)).isDirectory())path=resolve(path,'index.html');
    res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream'});
    res.end(await readFile(path));
  }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.CHROMIUM_SINGLE_PROCESS==='1'?['--single-process','--no-zygote']:[])]});
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const paths=['/guides/',...articles.map(a=>'/guides/'+a.slug+'/')];
  for(const width of [320,390,900,1440]) {
    await page.setViewportSize({width,height:844});
    for(const path of paths) {
      const response=await page.goto(origin+path,{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200,path);
      assert.equal(await page.locator('h1').count(),1,path);
      await page.evaluate(()=>document.fonts.ready);
      const dimensions=await page.evaluate(()=>({page:document.documentElement.scrollWidth,screen:innerWidth}));
      assert.ok(dimensions.page<=dimensions.screen+1,`${path} overflows at ${width}px: ${JSON.stringify(dimensions)}`);
      if(width===390) {
        const result=await new AxeBuilder({page}).include('main').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
        assert.deepEqual(result.violations.map(v=>v.id),[],path);
      }
    }
  }
  // Target all tool routes receiving new editorial sections at narrow/desktop widths.
  for (const width of [320,900]) {
    await page.setViewportSize({width,height:844});
    for(const [id,entry] of Object.entries(toolContent)) {
      const response=await page.goto(origin+'/tools/'+id+'/',{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200,id);
      await page.locator('#tool-app > *').first().waitFor();
      for(const section of entry.sections) assert.ok(await page.getByRole('heading',{name:section.h,exact:true}).isVisible(),id);
      await page.evaluate(()=>document.fonts.ready);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${id}: overflow at ${width}`);
    }
  }
  for(const [category,journey] of Object.entries(categoryJourneys)) {
    for(const width of [320,900]){
      await page.setViewportSize({width,height:844}); await page.goto(origin+'/categories/'+category+'/');
      assert.ok(await page.getByRole('heading',{name:journey.heading,exact:true}).isVisible());
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),category);
      for(const [id] of journey.steps){
        const link=page.locator(`.task-journey a[href="/tools/${id}/"]`);
        assert.equal(await link.count(),1,id);
      }
    }
    for(const [id] of journey.steps){
      await page.goto(origin+'/categories/'+category+'/'); await page.locator(`.task-journey a[href="/tools/${id}/"]`).click();
      assert.equal(new URL(page.url()).pathname,'/tools/'+id+'/');
      await page.locator('#tool-app > *').first().waitFor();
    }
  }
  await page.goto(origin+'/about/');
  assert.ok(await page.locator('#editorial-method').isVisible());
  assert.equal(await page.locator('main a[href="https://github.com/Anony-place/ihavetools/issues"]').count(),1);
  // Follow live article, anchor and tool links, not merely check for text.
  await page.goto(origin+'/guides/');
  const a=articles[0], route='/guides/'+a.slug+'/';
  await page.locator(`main h3 a[href="${route}"]`).click();
  assert.equal(new URL(page.url()).pathname,route);
  await page.locator('.editorial-toc a').first().click();
  assert.equal(new URL(page.url()).hash,'#section-1');
  await page.locator(`.editorial-tools a[href="/tools/${a.relatedTools[0]}/"]`).click();
  assert.equal(new URL(page.url()).pathname,'/tools/'+a.relatedTools[0]+'/');
  await page.locator('#tool-app > *').first().waitFor();
  await page.locator(`main .editorial-links a[href="${route}"]`).click();
  assert.equal(new URL(page.url()).pathname,route);
  await page.setViewportSize({width:320,height:844});
  await page.getByRole('button',{name:'Open menu'}).click();
  await page.getByRole('navigation',{name:'Mobile menu'}).getByRole('link',{name:'Practical guides'}).click();
  assert.equal(new URL(page.url()).pathname,'/guides/');
  assert.deepEqual(errors,[]);
  const staticContext=await browser.newContext({javaScriptEnabled:false});
  const staticPage=await staticContext.newPage();
  await staticPage.goto(origin+route,{waitUntil:'domcontentloaded'});
  assert.equal(await staticPage.locator('h1').textContent(),a.title);
  assert.ok((await staticPage.locator('.editorial-body').textContent()).includes(a.sections[0].paragraphs[0]));
  assert.equal((await staticPage.request.get(origin+'/scripts/editorial/articles.json')).status(),404);
  assert.equal((await staticPage.request.get(origin+'/docs/upgrade-dev.md')).status(),404);
  console.log(`SEO browser checks passed: ${paths.length} pages × 4 viewports, ${Object.keys(toolContent).length} updated tool pages × 2 viewports, mobile accessibility, article/TOC/tool links, no-JS content, 3 manual category journeys and each linked tool, About methodology, private build input not packaged.`);
}finally{await browser?.close();server.close();}
