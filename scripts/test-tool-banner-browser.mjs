import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createServer as createHttpsServer} from 'node:https';
import {createServer as createHttpServer} from 'node:http';
import {chromium} from 'playwright-core';
import {approvedToolBanners,renderToolBanner} from './ad-placement.mjs';

const productionHost='tools.oopssecurity.in', approval=approvedToolBanners[productionHost];
assert.ok(renderToolBanner(productionHost),'approved production banner config');
assert.equal(renderToolBanner(productionHost,{...approval,approved:false}),'');
assert.equal(renderToolBanner('other.invalid',approval),'');
assert.equal(renderToolBanner(productionHost,{...approval,desktop:{...approval.desktop,width:729},mobile:{...approval.mobile,src:'http://bauval.org/x'}}),'');
assert.equal(renderToolBanner(productionHost,{...approval,desktop:{...approval.desktop,src:'https://other.invalid/x'},mobile:{...approval.mobile,key:'wrong'}}),'');
const css=readFileSync(new URL('../assets/css/styles.css',import.meta.url),'utf8');
const helper=readFileSync(new URL('../assets/js/tool-banner.js',import.meta.url),'utf8');
// Use real HTTPS requests to a disposable loopback-only fixture, not
// browser route interception: Chromium isolates sandboxed srcdoc frames
// into another process whose cross-origin requests may bypass page routing.
// The positive fixture uses two separate loopback HTTPS origins; DNS is locked to loopback.
// Production provider URLs are never present in this rendered fixture.
const host='127.0.0.1', adHost='127.0.0.1';
const temp=mkdtempSync(join(tmpdir(),'ihavetools-ad-fixture-'));
let browser,httpsServer,httpServer,adServer,requests=[],unexpected=[],popups=0;
let markup,zones,fixtureScript,httpsPort,httpPort,adPort;
const html=()=>`<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body class="page-tool"><main><label>Private sample<input id="private-input" value="synthetic-only"></label><div style="height:1800px"></div>${markup}<p>Help below the banner.</p></main><script>window.fixtureReports=[];window.addEventListener("message",e=>{if(e.data&&e.data.kind==="fixture-ad")window.fixtureReports.push(e.data)})</script><script type="module">import{initToolBanner}from"/helper.js";window.initToolBanner=initToolBanner;window.firstInit=initToolBanner()</script></body></html>`;
const handler=(req,res)=>{
  const hostname=req.headers.host?.split(':')[0];
  const send=(contentType,body)=>{res.writeHead(200,{'Content-Type':contentType,'Cache-Control':'no-store'});res.end(body);};
  if(req.headers.host===adHost+':'+adPort){
    const zone=zones.find(z=>new URL(z.src).pathname===req.url);
    if(zone){requests.push({url:zone.src,referer:req.headers.referer});return send('application/javascript',fixtureScript);}
    unexpected.push(req.url);
  }
  if([host,'preview.invalid','i-have-tools.vercel.app','ihavetools.vercel.app'].includes(hostname)){
    if(req.url==='/fixture')return send('text/html',html());
    if(req.url==='/style.css')return send('text/css',css);
    if(req.url==='/helper.js')return send('application/javascript',helper);
  }
  res.writeHead(404);res.end('Fixture resource not found');
};
const listen=server=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve(server.address().port));});
try{
  // Ephemeral self-signed certificate solely for this local test. It is never
  // used by production or sent to an external service.
  const key=join(temp,'key.pem'),cert=join(temp,'cert.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
  httpsServer=createHttpsServer({key:readFileSync(key),cert:readFileSync(cert)},handler);
  adServer=createHttpsServer({key:readFileSync(key),cert:readFileSync(cert)},handler);
  httpServer=createHttpServer(handler);
  httpsPort=await listen(httpsServer);httpPort=await listen(httpServer);adPort=await listen(adServer);
  const zone=(key,width,height)=>({key,width,height,providerHost:adHost,src:'https://'+adHost+':'+adPort+'/'+width+'.js'});
  const fixtureApproval={host,approved:true,desktop:zone('a'.repeat(32),728,90),mobile:zone('b'.repeat(32),320,50)};
  zones=[fixtureApproval.desktop,fixtureApproval.mobile];
  markup=renderToolBanner(host,fixtureApproval);
  assert.ok(markup);assert.doesNotMatch(markup,/bauval\.org/);
  fixtureScript=`(()=>{
    let parentBlocked=false,storageBlocked=false,topBlocked=false,popupBlocked=false;
    try{parent.document.getElementById('private-input').value}catch{parentBlocked=true}
    try{parent.localStorage.getItem('private')}catch{storageBlocked=true}
    try{top.location.href='https://${adHost}:${adPort}/blocked-top'}catch{topBlocked=true}
    try{popupBlocked=window.open('https://${adHost}:${adPort}/blocked-popup')===null}catch{popupBlocked=true}
    parent.postMessage({kind:'fixture-ad',parentBlocked,storageBlocked,topBlocked,popupBlocked,referrer:document.referrer,options:atOptions},'*');
  })();`;
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server','--disable-background-networking','--disable-component-update','--host-resolver-rules=MAP * 127.0.0.1',...(process.env.CHROMIUM_SINGLE_PROCESS==='1'?['--single-process','--no-zygote']:[])]});
  const context=await browser.newContext({serviceWorkers:'block',ignoreHTTPSErrors:true});
  // Actual provider test requests use loopback HTTPS on a separate origin.
  // For negative hostname cases, only the top-level fixture and its local
  // dependencies are fulfilled by Playwright; any other request is blocked.
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname===host&&[httpsPort,httpPort,adPort].includes(Number(u.port)))return route.continue();
    if(['preview.invalid','i-have-tools.vercel.app','ihavetools.vercel.app'].includes(u.hostname)){
      if(u.pathname==='/fixture')return route.fulfill({contentType:'text/html',body:html()});
      if(u.pathname==='/style.css')return route.fulfill({contentType:'text/css',body:css});
      if(u.pathname==='/helper.js')return route.fulfill({contentType:'application/javascript',body:helper});
    }
    return route.abort();
  });
  const page=await context.newPage();page.on('popup',()=>popups++);
  const fixtureUrl='https://'+host+':'+httpsPort+'/fixture';
  for(const [width,height] of [[320,700],[390,844],[1440,900]]){
    requests=[];unexpected=[];popups=0;
    await page.setViewportSize({width,height});
    await page.goto(fixtureUrl);
    await page.waitForFunction(()=>typeof window.firstInit==='boolean');
    assert.equal(await page.evaluate(()=>window.firstInit),true);
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.tool-banner-mount iframe').count(),0,'unseen banner is inert');
    assert.equal(requests.length,0,'no request before visibility');
    await page.locator('.tool-banner').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>window.fixtureReports.length===1);
    const zone=width>=728?fixtureApproval.desktop:fixtureApproval.mobile;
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
    assert.equal(page.url(),fixtureUrl);
    console.log('PASS '+width+'px: one lazy '+zone.width+'×'+zone.height+' loopback fixture frame, isolated parent/storage/navigation/popup, no referrer/reload or overflow');
  }
  for(const [url,width] of [['https://preview.invalid:'+httpsPort+'/fixture',390],['https://i-have-tools.vercel.app:'+httpsPort+'/fixture',390],['https://ihavetools.vercel.app:'+httpsPort+'/fixture',1440],['http://'+host+':'+httpPort+'/fixture',390],[fixtureUrl,319]]){
    requests=[];await page.setViewportSize({width,height:800});await page.goto(url);await page.waitForFunction(()=>typeof window.firstInit==='boolean');
    assert.equal(await page.evaluate(()=>window.firstInit),false,url+' must fail closed');
    assert.equal(await page.locator('.tool-banner').isVisible(),false);
    assert.equal(await page.locator('.tool-banner-mount iframe').count(),0);assert.deepEqual(requests,[]);
  }
  console.log('PASS both legacy aliases, preview, HTTP and insufficient-width fail closed (zero requests). All ad responses synthetic, loopback-only; no production impressions.');
}finally{
  await browser?.close();
  for(const server of [httpServer,httpsServer,adServer])if(server){server.closeAllConnections();server.close();}
  rmSync(temp,{recursive:true,force:true});
}
