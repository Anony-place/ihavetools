import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{try{
  let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(p!==root&&!p.startsWith(root+sep))throw Error('invalid path');
  if((await stat(p)).isDirectory())p=resolve(p,'index.html');
  res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream','Cache-Control':'no-store'});
  res.end(await readFile(p));
}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.CHROMIUM_SINGLE_PROCESS==='1'?['--single-process','--no-zygote']:[])]});
  const ctx=await browser.newContext({serviceWorkers:'block'});await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const page=await ctx.newPage();
  let expectedTheme;
  const go=async(path)=>{const r=await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);if(path.startsWith('/tools/'))await page.locator('#tool-app > *').first().waitFor({state:'attached'});await page.evaluate(()=>document.fonts.ready);if(expectedTheme)assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),expectedTheme,path+' applied theme');};
  const chooseTheme=async theme=>{
    // Set the same preference the real theme toggle persists, before
    // navigation. This tests the steady user-visible theme without sampling
    // intermediate animated foreground/background colors.
    await page.emulateMedia({colorScheme:theme});
    await page.evaluate(value=>localStorage.setItem('iht-theme',value),theme);
    expectedTheme=theme;
  };
  await go('/');
  // Keep the actual theme-toggle interaction covered independently of the
  // steady-theme Axe scans. Verify the new mode and persisted preference.
  const beforeTheme=await page.evaluate(()=>document.documentElement.dataset.theme);
  const toggledTheme=beforeTheme==='dark'?'light':'dark';
  await page.locator('.theme-toggle').click();
  await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,toggledTheme);
  assert.equal(await page.evaluate(()=>localStorage.getItem('iht-theme')),toggledTheme,'theme toggle persists the actual user preference');
  console.log('✓ actual theme toggle changes and persists theme');
  const toolPath=id=>'/tools/'+id+'/';
  const paths=['/','/categories/pdf/',toolPath('pdf-merge'),toolPath('json-formatter'),toolPath('image-compressor'),toolPath('percentage-calculator')];
  const layout=(await readFile(resolve(root,'assets/css/styles.css'),'utf8'));
  assert.ok(layout.includes('--control-border')); // visual borders supplemented by measured colors below
  // Evaluate actual computed boundary contrast on a representative text input.
  function luminance(rgb){const c=rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];}
  function contrast(a,b){const pair=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (pair[0]+.05)/(pair[1]+.05);}
  let checks=0;
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:900});
    for(const theme of ['light','dark']){
      await chooseTheme(theme);
      for(const path of paths){
        await go(path);

        const info=await page.evaluate(()=>{
          const panel=document.querySelector('.tool-panel');const intro=document.querySelector('.tool-intro');const b=panel?.getBoundingClientRect();const heading=intro?.querySelector('.tool-heading')?.getBoundingClientRect();
          return {width:document.documentElement.scrollWidth,viewport:innerWidth,panelTop:b?.top,panelLeft:b?.left,headingLeft:heading?.left,categoryTop:document.querySelector('.category-tools .card-grid,.home-category-grid')?.getBoundingClientRect().top};
        });
        assert.ok(info.width<=width+1,`${path} ${width} ${theme} page overflow ${info.width}`);
        if(info.panelTop!==undefined){assert.ok(info.panelTop<510,`${path} workspace displaced ${JSON.stringify(info)}`);assert.ok(Math.abs(info.panelLeft-info.headingLeft)<2,`${path} misaligned workspace`);assert.equal(await page.locator('.tool-loading').isVisible(),false);}
        if(info.categoryTop!==undefined)assert.ok(info.categoryTop<730,`${path} categories too low`);
        if(path===toolPath('json-formatter')){
          const field=page.locator('#tool-app textarea');
          const colors=await field.evaluate(el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).borderTopColor]);
          assert.ok(contrast(...colors)>=3,`input boundary contrast ${contrast(...colors)} ${theme}`);
          const rects=await page.evaluate(()=>[document.querySelector('#tool-app textarea').getBoundingClientRect().toJSON(),document.querySelector('#tool-app .result-panel').getBoundingClientRect().toJSON()]);
          if(width>=1100)assert.ok(rects[1].left>rects[0].right);else assert.ok(rects[1].top>rects[0].bottom);
        }
        if([390,1440].includes(width)){
          const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
          assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],`${path} ${width} ${theme} accessibility`);
        }
        checks++;
      }
    }
  }
  console.log(`✓ ${checks} route/viewport/theme layout checks; 24 full-page axe scans, computed control contrast >=3:1`);
  const makePdf=async width=>{const d=await PDFDocument.create();d.addPage([width,300]);return Buffer.from(await d.save());};
  const first=await makePdf(100),second=await makePdf(200); const fixtureImage=await sharp({create:{width:80,height:60,channels:3,background:'#6688aa'}}).png().toBuffer();
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:900});
    await go(toolPath('pdf-merge'));
    const merge=page.getByRole('button',{name:'Merge PDFs'}),clear=page.getByRole('button',{name:'Clear list'});
    assert.ok(await merge.isDisabled());assert.ok(await clear.isDisabled());
    const picker=page.locator('#tool-app input[type=file]');await picker.setInputFiles({name:'first.pdf',mimeType:'application/pdf',buffer:first});await page.locator('.file-row').first().waitFor();
    assert.ok(await merge.isDisabled());assert.ok(await clear.isEnabled());
    await picker.setInputFiles({name:'second.pdf',mimeType:'application/pdf',buffer:second});await page.getByText('2 PDFs ready.',{exact:false}).waitFor();assert.ok(await merge.isEnabled());
    await page.locator('.file-row').nth(1).getByRole('button',{name:'Move up'}).click();
    const dl=page.waitForEvent('download');await merge.click();const merged=await PDFDocument.load(await readFile(await (await dl).path()));
    assert.deepEqual(merged.getPages().map(p=>p.getWidth()),[200,100]);await clear.click();assert.ok(await merge.isDisabled());
    await go(toolPath('json-formatter'));const jsonInput=page.getByLabel('JSON input');const copy=page.getByRole('button',{name:'Copy',exact:true}),download=page.getByRole('button',{name:'Download',exact:true});
    assert.ok(await copy.isDisabled());assert.ok(await download.isDisabled());
    await jsonInput.fill('{"id":"001","n":9007199254740993}');await page.getByRole('button',{name:'Format',exact:true}).click();assert.ok(await download.isEnabled());
    const jsonDl=page.waitForEvent('download');await download.click();assert.match((await readFile(await(await jsonDl).path())).toString(),/9007199254740993/);
    await jsonInput.fill('{bad}');assert.ok(await download.isDisabled());await page.getByRole('button',{name:'Format',exact:true}).click();assert.match(await page.locator('#tool-app .status-line').innerText(),/Line/);
    await go(toolPath('image-compressor'));await page.locator('#tool-app input[type=file]').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:fixtureImage});await page.getByText(/Loaded sample.png/).waitFor();await page.getByLabel('Max width (px)').fill('40');await page.getByRole('button',{name:'Compress',exact:true}).click();const dlButton=page.getByRole('button',{name:'Download compressed image'});await dlButton.waitFor();const imageDl=page.waitForEvent('download');await dlButton.click();const metadata=await sharp(await readFile(await(await imageDl).path())).metadata();assert.equal(metadata.width,40);assert.equal(metadata.height,30);await page.getByLabel('Max width (px)').fill('0');assert.equal(await dlButton.count(),0);await page.getByRole('button',{name:'Compress',exact:true}).click();await page.getByText(/Max width must be/).waitFor();
    await go(toolPath('percentage-calculator'));await page.getByLabel('Percentage (X)').fill('15');await page.getByLabel('Of number (Y)').fill('240');await page.getByRole('button',{name:'Calculate',exact:true}).click();assert.match(await page.locator('.calculator-result').innerText(),/36/);await page.getByLabel('Of number (Y)').fill('100');assert.match(await page.locator('.calculator-result').innerText(),/Enter both/);
    await go('/');const search=page.getByLabel('Search tools',{exact:true});await search.fill('combine two PDFs');await page.getByRole('option',{name:/PDF Merge/}).waitFor();await search.press('ArrowDown');await search.press('Enter');await page.waitForURL('**/tools/pdf-merge/');assert.ok(await page.getByRole('heading',{name:'PDF Merge',exact:true}).isVisible());await page.locator('.tool-page-head [data-fav-toggle]').click();assert.equal(await page.locator('.tool-page-head [data-fav-toggle]').getAttribute('aria-pressed'),'true');
    await go('/');await page.locator('#favourites-section').waitFor({state:'visible'});assert.ok(await page.locator('#favourites-section').isVisible());assert.ok(await page.locator('#favourites-section a[href="/tools/pdf-merge/"]').isVisible());await page.locator('#favourites-section [data-fav-toggle]').click();assert.equal(await page.locator('#favourites-section').isVisible(),false);
    console.log(`✓ ${width}px PDF reorder/actual download, JSON exact tokens/error/download, image actual resized output/stale result/validation, calculator, keyboard search and favourite persistence`);
  }
  // Reproduce the social-preview warning seen on the 320px CI route, and
  // verify the actual semantic backgrounds rather than ignoring contrast.
  await page.setViewportSize({width:320,height:844});
  for(const theme of ['light','dark']){
    await chooseTheme(theme);
    await go(toolPath('open-graph-preview'));
    await page.getByLabel('Social image URL (optional)').fill('https://example.com/image.jpg?a=1&b=2');
    await page.getByLabel('Social image alt text (optional)').fill('A "cat"');
    assert.match(await page.getByRole('region',{name:'Open Graph tags output'}).innerText(),/og:image:alt" content="A &quot;cat&quot;"/);
    assert.equal(await page.locator('#tool-app .preview-frame img').count(),0);
    const warning=page.locator('#tool-app .status-line.warning');
    assert.match(await warning.innerText(),/Basic Open Graph data missing/);
    const contrastFor=async locator=>contrast(...await locator.evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el).backgroundColor]));
    assert.ok(await contrastFor(warning)>=4.5,`warning contrast ${theme}`);
    for(const selector of ['span[data-fav-label]','span[data-copy-label]','button[aria-label="Copy"]']){
      const control=page.locator(selector);
      const colors=await control.evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el.closest('button')||el).backgroundColor]);
      assert.ok(contrast(...colors)>=4.5,theme+' '+selector+' stable control contrast: '+JSON.stringify(colors));
    }
    const social=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    assert.deepEqual(social.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],`social preview ${theme}`);
    await page.getByLabel('URL',{exact:true}).fill('javascript:alert(1)');
    const error=page.locator('#tool-app .status-line.error');
    assert.match(await error.innerText(),/HTTP/);assert.ok(await contrastFor(error)>=4.5,`error contrast ${theme}`);
    // Check shared notification surfaces in both themes using real render helper.
    await page.evaluate(async()=>{const {toast}=await import('/assets/js/ui.js');toast('Test successful notification','success');toast('Test error notification','error');});
    assert.ok(await contrastFor(page.locator('.toast.success'))>=4.5,`success toast contrast ${theme}`);
    assert.ok(await contrastFor(page.locator('.toast.error'))>=4.5,`error toast contrast ${theme}`);
    console.log(`✓ exact social warning, invalid URL error and notification contrast: ${theme}`);
  }
  // Reuse the same browser context because standalone headless Chromium may
  // crash while disposing an auxiliary context in single-process mode.
  await page.route('**/assets/js/tools/developer.js',r=>r.abort());
  await page.goto(base+toolPath('json-formatter'));
  await page.locator('#tool-app [role=alert]').waitFor();
  assert.match(await page.locator('#tool-app [role=alert]').innerText(),/The tool could not load/);
  assert.equal(await page.locator('.tool-loading').isVisible(),false);
  console.log('✓ explicit module-loading failure instead of blank workspace');
} finally { await browser?.close();server.close(); }
