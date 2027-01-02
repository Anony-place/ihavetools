import {createServer} from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+sep))throw Error('invalid path');if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(p));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r)); const base='http://127.0.0.1:'+server.address().port;
const out=process.env.UX_SCREENSHOTS||'/tmp/iht-ux-screenshots';await mkdir(out,{recursive:true});let browser;
try{browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.CHROMIUM_SINGLE_PROCESS==='1'?['--single-process','--no-zygote']:[])]});
const ctx=await browser.newContext({serviceWorkers:'block'});await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
const p=await ctx.newPage();
for(const [id,path] of [['home','/'],['pdf-category','/categories/pdf/'],['pdf-merge','/tools/pdf-merge/'],['json-formatter','/tools/json-formatter/'],['image-compressor','/tools/image-compressor/'],['percentage-calculator','/tools/percentage-calculator/']]){
 for(const [theme,width,height] of [['light',1440,900],['light',390,844],['dark',390,844],['dark',1440,900]]){
  await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:theme});await p.goto(base+path,{waitUntil:'domcontentloaded'});if(path.startsWith('/tools/'))await p.locator('#tool-app > *').first().waitFor({state:'attached'});
  await p.evaluate(async(theme)=>{document.documentElement.setAttribute('data-theme',theme);await document.fonts.ready},theme);
  await p.screenshot({path:resolve(out,id+'-'+width+'-'+theme+'.png'),animations:'disabled'});
  console.log(id,width,theme,await p.evaluate(()=>{let a=document.querySelector('#tool-app input,#tool-app textarea,#tool-app select,#tool-app button');let b=document.querySelector('.tool-panel');let c=document.querySelector('.category-tools .card-grid,.home-category-grid,.card-grid:not([hidden])'), search=document.querySelector('#global-search');return {firstControl:a?.getBoundingClientRect().top,panel:b?.getBoundingClientRect().top,firstGrid:c?.getBoundingClientRect().top,search:search?.getBoundingClientRect().top,scrollWidth:document.documentElement.scrollWidth}}));
 }
}
}finally{await browser?.close();server.close()}
