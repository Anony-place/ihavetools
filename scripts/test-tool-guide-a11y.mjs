// Verify visible contextual guide links in the real production allowlisted site.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import AxeBuilder from '@axe-core/playwright';
import { contextualToolLinks } from './editorial.mjs';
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
  // The same representative standard routes as test-browser plus all eight
  // sources of the newly authored contextual links. Deduplicate shared routes.
  const standard=['/','/tools/json-formatter/','/tools/html-live-preview/','/tools/uuid-generator/','/tools/qr-code-generator/','/tools/pdf-merge/','/tools/scientific-calculator/','/tools/spin-wheel/'];
  const routes=[...new Set([...standard,...Object.keys(contextualToolLinks).map(id=>'/tools/'+id+'/')])];
  const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number);
  const luminance=color=>{const c=rgb(color).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
  const contrast=(a,b)=>{const v=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (v[0]+.05)/(v[1]+.05);};
  let scans=0,focusChecks=0;
  await page.goto(origin+'/');
  for(const theme of ['light','dark']){
    await page.emulateMedia({colorScheme:theme});
    // Persist the real theme preference before navigation, so initial paint
    // and contrast checks use the final theme instead of an animated blend.
    await page.evaluate(theme=>localStorage.setItem('iht-theme',theme),theme);
    for(const path of routes){
      const response=await page.goto(origin+path,{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200,path);
      if(path!=='/')await page.locator('#tool-app > *').first().waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme,path+' applied theme');
      await page.evaluate(()=>document.fonts.ready);
      const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),[],theme+' '+path+' accessibility');
      scans++;
      const source=path.split('/')[2];
      for(const [target] of contextualToolLinks[source]||[]){
        const link=page.locator('.tool-docs a[href="/tools/'+target+'/"]');
        assert.equal(await link.count(),1,source+' contextual link');
        const style=await link.evaluate(el=>{
          const computed=getComputedStyle(el);
          let background='rgba(0, 0, 0, 0)';let node=el;
          while(node){const bg=getComputedStyle(node).backgroundColor;if(bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent'){background=bg;break;}node=node.parentElement;}
          return {decoration:computed.textDecorationLine,color:computed.color,background};
        });
        assert.match(style.decoration,/underline/,theme+' '+source+' contextual link has a visible non-color distinction');
        assert.ok(contrast(style.color,style.background)>=4.5,theme+' '+source+' contextual link/background contrast: '+JSON.stringify(style));
        // Enter keyboard modality then focus the real guide anchor.
        await page.keyboard.press('Tab');
        await link.focus();
        const focus=await link.evaluate(el=>({active:document.activeElement===el,visible:el.matches(':focus-visible'),outline:getComputedStyle(el).outlineStyle,width:parseFloat(getComputedStyle(el).outlineWidth)}));
        assert.ok(focus.active&&focus.visible&&focus.outline!=='none'&&focus.width>=2,theme+' '+source+' guide link keyboard focus: '+JSON.stringify(focus));focusChecks++;
      }
    }
    console.log('✓ '+routes.length+' full-page '+theme+' WCAG axe scans and contextual guide-link readability/keyboard focus');
  }
  assert.equal(scans,routes.length*2);
  assert.equal(focusChecks,Object.values(contextualToolLinks).flat().length*2);
  assert.deepEqual(errors,[]);
  console.log('Guide-link accessibility: '+scans+' full-page scans, '+focusChecks+' actual contextual anchor underline/contrast/focus checks, zero violations.');
}finally{await browser?.close();server.close();}
