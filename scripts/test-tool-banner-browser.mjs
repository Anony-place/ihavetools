import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {approvedToolBanners,renderToolBanner} from './ad-placement.mjs';

const host='tools.oopssecurity.in', approval=approvedToolBanners[host], markup=renderToolBanner(host);
assert.ok(markup,'approved production banner config');
assert.equal(renderToolBanner(host,{...approval,approved:false}),'');
assert.equal(renderToolBanner('other.invalid',approval),'');
assert.equal(renderToolBanner(host,{...approval,desktop:{...approval.desktop,width:729},mobile:{...approval.mobile,src:'http://bauval.org/x'}}),'');
assert.equal(renderToolBanner(host,{...approval,desktop:{...approval.desktop,src:'https://other.invalid/x'},mobile:{...approval.mobile,key:'wrong'}}),'');
const css=readFileSync(new URL('../assets/css/styles.css',import.meta.url),'utf8');
const helper=readFileSync(new URL('../assets/js/tool-banner.js',import.meta.url),'utf8');
const html='<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body class="page-tool"><main><label>Private sample<input id="private-input" value="synthetic-only"></label><div style="height:1800px"></div>'+markup+'<p>Help below the banner.</p></main><script>window.fixtureReports=[];window.addEventListener("message",e=>{if(e.data&&e.data.kind==="fixture-ad")window.fixtureReports.push(e.data)})</script><script type="module">import{initToolBanner}from"/helper.js";window.initToolBanner=initToolBanner;window.firstInit=initToolBanner()</script></body></html>';
// These are synthetic, locally fulfilled provider responses. Every request is
// intercepted or aborted; no live publisher impression, ad click, or DNS query.
const fixtureScript=`(()=>{
  let parentBlocked=false,storageBlocked=false,topBlocked=false,popupBlocked=false;
  try{parent.document.getElementById('private-input').value}catch{parentBlocked=true}
  try{parent.localStorage.getItem('private')}catch{storageBlocked=true}
  try{top.location.href='https://ad-probe.invalid/blocked-top'}catch{topBlocked=true}
  try{popupBlocked=window.open('https://ad-probe.invalid/blocked-popup')===null}catch{popupBlocked=true}
  parent.postMessage({kind:'fixture-ad',parentBlocked,storageBlocked,topBlocked,popupBlocked,referrer:document.referrer,options:atOptions},'*');
})();`;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.CHROMIUM_SINGLE_PROCESS==='1'?['--single-process','--no-zygote']:[])]});
try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const page=await context.newPage();
  let requests=[],unexpected=[],popups=0;
  const zones=[approval.desktop,approval.mobile];
  page.on('popup',()=>popups++);
  await context.route('**/*',async route=>{
    const url=route.request().url(),parsed=new URL(url);
    const zone=zones.find(z=>url===z.src);
    if(zone){requests.push({url,referer:route.request().headers()['referer']});return route.fulfill({contentType:'application/javascript',body:fixtureScript,headers:{'cross-origin-resource-policy':'cross-origin'}});}
    if([host,'preview.invalid','i-have-tools.vercel.app','ihavetools.vercel.app'].includes(parsed.hostname)){
      if(parsed.pathname==='/fixture')return route.fulfill({contentType:'text/html',body:html});
      if(parsed.pathname==='/style.css')return route.fulfill({contentType:'text/css',body:css});
      if(parsed.pathname==='/helper.js')return route.fulfill({contentType:'application/javascript',body:helper});
    }
    // Local fonts and unrelated resources do not affect the banner lifecycle.
    if(parsed.hostname==='ad-probe.invalid')unexpected.push(url);
    return route.abort();
  });
  for(const [width,height] of [[320,700],[390,844],[1440,900]]){
    requests=[];unexpected=[];popups=0;
    await page.setViewportSize({width,height});
    await page.goto('https://'+host+'/fixture');
    await page.waitForFunction(()=>typeof window.firstInit==='boolean');
    assert.equal(await page.evaluate(()=>window.firstInit),true);
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.tool-banner-mount iframe').count(),0,'unseen banner is inert');
    assert.equal(requests.length,0,'no network before visibility');
    await page.locator('.tool-banner').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>window.fixtureReports.length===1);
    const zone=width>=728?approval.desktop:approval.mobile;
    assert.deepEqual(requests,[{url:zone.src,referer:undefined}]);
    const result=await page.evaluate(()=>window.fixtureReports[0]);
    assert.deepEqual(result,{kind:'fixture-ad',parentBlocked:true,storageBlocked:true,topBlocked:true,popupBlocked:true,referrer:'',options:{key:zone.key,format:'iframe',height:zone.height,width:zone.width,params:{}}});
    const frame=page.locator('.tool-banner-mount iframe');
    assert.equal(await frame.count(),1);
    assert.equal(await frame.getAttribute('sandbox'),'allow-scripts');
    assert.equal(await frame.getAttribute('referrerpolicy'),'no-referrer');
    assert.equal((await frame.boundingBox()).width,zone.width);
    assert.equal((await frame.boundingBox()).height,zone.height);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'no horizontal overflow');
    assert.equal(await page.evaluate(()=>window.initToolBanner()),false);
    await page.setViewportSize({width:width<728?1440:390,height});
    await page.waitForTimeout(250);
    assert.equal(requests.length,1,'no repeated request on resize/re-init');
    assert.equal(await frame.count(),1);
    assert.equal(popups,0);assert.deepEqual(unexpected,[]);
    assert.equal(await page.locator('#private-input').inputValue(),'synthetic-only');
    assert.equal(page.url(),'https://'+host+'/fixture');
    console.log('PASS '+width+'px: one lazy '+zone.width+'×'+zone.height+' frame, isolated parent/settings/storage/navigation/popup, no referrer/reload or overflow');
  }
  for(const [url,width] of [['https://preview.invalid/fixture',390],['https://i-have-tools.vercel.app/fixture',390],['https://ihavetools.vercel.app/fixture',1440],['http://'+host+'/fixture',390],['https://'+host+'/fixture',319]]){
    requests=[];await page.setViewportSize({width,height:800});await page.goto(url);await page.waitForFunction(()=>typeof window.firstInit==='boolean');
    assert.equal(await page.evaluate(()=>window.firstInit),false,url+' must fail closed');
    assert.equal(await page.locator('.tool-banner').isVisible(),false);
    assert.equal(await page.locator('.tool-banner-mount iframe').count(),0);assert.deepEqual(requests,[]);
  }
  console.log('PASS both legacy aliases, preview, HTTP and insufficient-width fail closed (zero third-party requests). All provider responses synthetic and intercepted.');
}finally{await browser.close();}
