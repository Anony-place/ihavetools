#!/usr/bin/env node
// Integration checks using the actual tool pages in Chromium and real generated
// image/audio/PDF bytes. The microphone input is synthetic test audio supplied
// by Chromium's fake-device flag; the recorder and decoder are real browser APIs.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,extname,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {PDFDocument,degrees,rgb} from 'pdf-lib';
import sharp from 'sharp';
import {unzipSync} from '../assets/vendor/fflate.js';
import {encodeWav} from '../assets/js/tools/audio.js';
import {calculateInvoice,computeSignatureRect} from '../assets/js/tools/pdf.js';
import {stripJpegMetadata,optimizeSvg} from '../assets/js/tools/image.js';
import {tools} from '../assets/js/registry.js';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const dir=await mkdtemp(join(tmpdir(),'iht-media-'));
const types={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{try{let file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file!==root&&!file.startsWith(root+sep))throw Error('path');if((await stat(file)).isDirectory())file=join(file,'index.html');res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(file));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
const fixture=(name,mimeType,buffer)=>({name,mimeType,buffer:Buffer.from(buffer)});
const textOf=async bytes=>{const path=join(dir,'test.pdf');await writeFile(path,bytes);return execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'});};
const sourcePdf=await PDFDocument.create();
sourcePdf.addPage([200,300]).drawText('Audit Alpha',{x:20,y:180,size:12});
sourcePdf.addPage([300,200]).drawRectangle({x:0,y:0,width:300,height:200,color:rgb(1,0,0)});
sourcePdf.getPage(1).drawText('Audit Beta',{x:20,y:60,size:12});
sourcePdf.setTitle('Audit document');sourcePdf.setAuthor('Synthetic test');
const pdfBytes=Buffer.from(await sourcePdf.save({useObjectStreams:false}));
const pdfInput=fixture('audit.pdf','application/pdf',pdfBytes);
const png=await sharp({create:{width:80,height:40,channels:4,background:'#ff0000'}}).png().toBuffer();
const tall=await sharp({create:{width:20,height:60,channels:4,background:'#00ff00'}}).png().toBuffer();
const jpg=await sharp(png).jpeg().withMetadata({orientation:1}).toBuffer();
const webp=await sharp(png).webp().toBuffer();
const pngInput=fixture('audit.png','image/png',png);
const wav=Buffer.from(encodeWav([Float32Array.from({length:44100},(_,i)=>.25*Math.sin(2*Math.PI*440*i/44100))],44100));
const wavInput=fixture('audit.wav','audio/wav',wav);
const mp4=fixture('audit.mp4','video/mp4',await readFile(join(root,'scripts/fixtures/ffmpeg-test.mp4')));
const wavDuration=b=>{assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE');assert.equal(b.readUInt16LE(34),16);return b.readUInt32LE(40)/(b.readUInt32LE(24)*b.readUInt16LE(22)*2);};
// Offline fallback for environments without a Chromium binary. It exercises
// the actual generated layouts and production modules via jsdom. Real binary
// exports use the real pdf-lib and WAV encoders; canvas/hardware are NOT
// certified by this path. Set MEDIA_DOM=1 to run.
if(process.env.MEDIA_DOM==='1'){
  const {JSDOM,VirtualConsole}=await import('jsdom');
  const PDFLib=await import('pdf-lib');
  const image=await import('../assets/js/tools/image.js');
  const pdf=await import('../assets/js/tools/pdf.js');
  const audio=await import('../assets/js/tools/audio.js');
  const records=[],problems=[];
  const waitFor=async pred=>{for(let i=0;i<100;i++){if(pred())return;await new Promise(r=>setTimeout(r,10));}throw Error('Expected DOM state not reached');};
  const setup=async(id,engine)=>{
    const dom=new JSDOM(await readFile(join(root,'tools',id,'index.html'),'utf8'),{url:base+'/tools/'+id+'/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
    const w=dom.window; global.window=w;global.document=w.document;global.Node=w.Node;global.Element=w.Element;global.HTMLElement=w.HTMLElement;global.DOMParser=w.DOMParser;
    global.FileReader=class {
      readAsArrayBuffer(file){const r=new w.FileReader();r.onload=()=>{const bytes=new Uint8Array(r.result.byteLength);bytes.set(new w.Uint8Array(r.result));this.result=bytes.buffer;this.onload?.();};r.onerror=()=>this.onerror?.();r.readAsArrayBuffer(file);}
      readAsText(file){const r=new w.FileReader();r.onload=()=>{this.result=r.result;this.onload?.();};r.onerror=()=>this.onerror?.();r.readAsText(file);}
      readAsDataURL(file){const r=new w.FileReader();r.onload=()=>{this.result=r.result;this.onload?.();};r.onerror=()=>this.onerror?.();r.readAsDataURL(file);}
    };global.File=w.File;global.location=w.location;global.history=w.history;global.localStorage=w.localStorage;
    Object.defineProperty(global,'navigator',{value:w.navigator,configurable:true});
    w.PDFLib=PDFLib;
    const urls=new Map(),dls=[];
    const create=URL.createObjectURL, revoke=URL.revokeObjectURL;
    URL.createObjectURL=blob=>{const url='blob:test/'+urls.size;urls.set(url,blob);return url;};URL.revokeObjectURL=()=>{};
    w.HTMLAnchorElement.prototype.click=function(){dls.push({name:this.download,blob:urls.get(this.href)});};
    const mod=await import('../assets/js/tools/'+engine+'.js?offline='+id+Date.now());
    mod.mount(id);
    const app=w.document.querySelector('#tool-app');
    assert.ok(app?.children.length,'UI did not mount');
    const control=name=>{const direct=app.querySelector('[aria-label="'+name+'"]');if(direct && ['INPUT','SELECT','TEXTAREA'].includes(direct.tagName))return direct;const label=[...app.querySelectorAll('label')].find(e=>e.textContent.trim().startsWith(name));const c=label?.control||label?.querySelector('input,textarea,select')||((name==='Markdown document input'||name==='SVG source code')?app.querySelector('textarea'):null);assert.ok(c,'Missing input '+name);return c;};
    const fire=(el,type)=>el.dispatchEvent(new w.Event(type,{bubbles:true}));
    const fill=(name,value)=>{const c=control(name);c.value=value;fire(c,'input');};
    const click=name=>{const b=[...app.querySelectorAll('button')].find(b=>b.textContent.trim()===name);assert.ok(b,'Missing button '+name);b.click();return b;};
    const file=f=>{const picker=app.querySelector('input[type=file]');const files=(Array.isArray(f)?f:[f]).map(v=>new w.File([v.buffer],v.name,{type:v.mimeType}));Object.defineProperty(picker,'files',{configurable:true,value:files});fire(picker,'change');};
    const download=async(name)=>{const count=dls.length;click(name);await waitFor(()=>dls.length>count);const d=dls.at(-1);assert.ok(d.blob);return {name:d.name,bytes:Buffer.from(await d.blob.arrayBuffer())};};
    return {w,app,control,click,fill,file,download,status:()=>app.querySelector('.status-line')?.textContent||'',close:()=>{w.dispatchEvent(new w.Event('pagehide'));w.close();URL.createObjectURL=create;URL.revokeObjectURL=revoke;}};
  };
  const domRun=async(id,engine,fn)=>{const d=await setup(id,engine);try{await fn(d);records.push(id);console.log('PASS DOM '+id);}catch(e){problems.push(id);console.error('FAIL DOM '+id,e.message,d.status());}finally{d.close();}};
  await domRun('invoice-generator','pdf',async d=>{
    assert.equal(d.control('From (Your business)').value,'');d.click('Download PDF Invoice');assert.match(d.status(),/Enter invoice number/);
    d.fill('Invoice #','IHT-003');d.fill('From (Your business)','User company');d.fill('Bill to (Client)','Actual client');d.fill('Item 1 description','Original service');d.fill('Item 1 unit price','20');d.fill('Item 1 quantity','2');
    for(let i=2;i<=25;i++){d.click('Add line item');d.fill('Item '+i+' description','Line '+i+' '+('Extended text '.repeat(4))+' END-'+i);d.fill('Item '+i+' unit price','1');}
    d.fill('Payment notes / terms','NOTES-START\n'+('Payment information. '.repeat(40))+' NOTES-LATEST');
    const out=await d.download('Download PDF Invoice');const t=await textOf(out.bytes);
    assert.ok((await PDFDocument.load(out.bytes)).getPageCount()>1);assert.match(t,/END-25/);assert.match(t,/NOTES-LATEST/);assert.match(t,/64\.00/);
  });
  await domRun('markdown-to-pdf','pdf',async d=>{assert.equal(d.control('Markdown document input').value,'');d.fill('Markdown document input','# Heading\n\n```\nline one\n    line two\n'+('W'.repeat(120))+' END-CODE\n```\n\nClosing');const r=await d.download('Download PDF');const t=await textOf(r.bytes);assert.match(t,/line one/);assert.match(t,/line two/);assert.equal((t.match(/W/g)||[]).length,120);assert.match(t,/END-CODE/);assert.match(t,/Closing/);});
  await domRun('pdf-text-watermark','pdf',async d=>{d.file(pdfInput);d.fill('Pages to watermark','1-2');d.fill('Watermark text','TEST MARK');d.fill('Font size (points)','15');const r=await d.download('Export watermarked PDF');assert.equal((await PDFDocument.load(r.bytes)).getPageCount(),2);assert.match(await textOf(r.bytes),/TEST MARK/);});
  await domRun('pdf-merge','pdf',async d=>{d.file([pdfInput,fixture('second.pdf','application/pdf',pdfBytes)]);const r=await d.download('Merge PDFs');assert.equal((await PDFDocument.load(r.bytes)).getPageCount(),4);});
  await domRun('pdf-split','pdf',async d=>{d.file(pdfInput);d.fill('Pages to extract','2');const r=await d.download('Split PDF');const p=await PDFDocument.load(r.bytes);assert.equal(p.getPageCount(),1);assert.equal(p.getPage(0).getWidth(),300);});
  await domRun('pdf-rotate','pdf',async d=>{d.file(pdfInput);d.click('Even pages');const r=await d.download('Rotate PDF');assert.deepEqual((await PDFDocument.load(r.bytes)).getPages().map(p=>p.getRotation().angle),[0,90]);});
  await domRun('pdf-page-size-inspector','pdf',async d=>{d.file(pdfInput);await waitFor(()=>/Page 2/.test(d.app.textContent));assert.match(d.app.textContent,/200.*300/);});
  await domRun('pdf-metadata-viewer','pdf',async d=>{d.file(pdfInput);await waitFor(()=>/Audit document/.test(d.app.textContent));assert.match(d.app.textContent,/Synthetic test/);});
  await domRun('pdf-compress','pdf',async d=>{d.file(pdfInput);d.click('Compress PDF');await waitFor(()=>/Reduced by|already tightly compressed/.test(d.status()));const r=await d.download('Download compressed PDF');assert.equal((await PDFDocument.load(r.bytes)).getPageCount(),2);assert.match(await textOf(r.bytes),/Audit Alpha/);});
  await domRun('pdf-organizer','pdf',async d=>{d.file(pdfInput);await waitFor(()=>d.app.querySelector('[aria-label="Move page 2 up"]'));d.app.querySelector('[aria-label="Move page 2 up"]').click();const r=await d.download('Export organized PDF');assert.deepEqual((await PDFDocument.load(r.bytes)).getPages().map(p=>p.getWidth()),[300,200]);});
  await domRun('image-to-pdf','pdf',async d=>{d.file(pngInput);d.click('Image size');const r=await d.download('Convert to PDF');assert.deepEqual((await PDFDocument.load(r.bytes)).getPage(0).getSize(),{width:80,height:40});});
  await domRun('svg-optimizer','image',async d=>{const ctrl=d.control('SVG source code');assert.equal(ctrl.value,'');d.fill('SVG source code','<svg xmlns="http://www.w3.org/2000/svg" width="100.00"><!-- demo --><text>A  B</text></svg>');d.click('Optimize SVG');assert.match(d.app.textContent,/A  B/);const r=await d.download('Download .svg');assert.match(r.bytes.toString(),/width="100"/);assert.doesNotMatch(r.bytes.toString(),/demo/);});
  await domRun('subtitle-converter','audio',async d=>{d.fill('Subtitle text','1\n00:00:01,000 --> 00:00:03,000\nActual cue');d.fill('Shift seconds','1.5');d.click('Convert subtitles');const r=await d.download('Download subtitles');assert.match(r.bytes.toString(),/02\.500 --> 00:00:04\.500\nActual cue/);});
  await domRun('video-bitrate-calculator','audio',async d=>{d.fill('Duration (seconds)','80');d.fill('Video bitrate (Mbps)','2');d.fill('Audio bitrate (kbps)','0');d.click('Calculate estimate');assert.match(d.app.textContent,/Estimated total: 20 MB/);});
  await domRun('slow-motion-calculator','audio',async d=>{const [a,b,c]=d.app.querySelectorAll('input[type=number]');a.value='2';b.value='120';c.value='30';d.click('Calculate slow motion');assert.match(d.app.textContent,/Conformed duration: 8 seconds/);});
  await domRun('tone-generator','audio',async d=>{d.fill('Duration (seconds, 0.1–60)','0.2');const r=await d.download('Download WAV');assert.ok(Math.abs(wavDuration(r.bytes)-.2)<.001);assert.ok(r.bytes.subarray(44).some(v=>v!==0));});
  await domRun('mp4-inspector','audio',async d=>{d.file(mp4);await waitFor(()=>/Parsed/.test(d.status()));assert.match(d.app.textContent,/128×96/);assert.match(d.app.textContent,/avc1/);});
  // Actual bytes through pure engines when canvas/microphone hardware is absent.
  const cleaned=image.stripJpegMetadata(Buffer.concat([jpg,Buffer.from('trailing private text')])).bytes;
  const metadata=image.parseImageMetadata(Uint8Array.from(jpg).buffer);assert.equal(metadata.type,'jpeg');assert.match(JSON.stringify(metadata),/orientation/i);
  const m=await sharp(cleaned).metadata();assert.equal(m.exif,undefined);assert.equal(m.width,80);assert.ok(!Buffer.from(cleaned).includes(Buffer.from('trailing private text')));
  assert.equal(image.sniffImageType(png),'png');assert.equal(image.sniffImageType(jpg),'jpeg');assert.equal(image.sniffImageType(webp),'webp');
  const ico=image.buildIcoFromPngs([{size:16,png:await sharp(png).resize(16,16).png().toBuffer()}]);assert.equal(Buffer.from(ico).readUInt16LE(4),1);
  const samples=audio.resampleLinear(Float32Array.from({length:44100},(_,i)=>Math.sin(2*Math.PI*440*i/44100)),2);
  assert.equal(samples.length,22050);assert.ok(Math.abs(wavDuration(Buffer.from(audio.encodeWav([samples],44100)))-.5)<.001);
  assert.equal(pdf.calculateInvoice({items:[{qty:1,unitPrice:.335},{qty:1,unitPrice:.335}]}).subtotal,.68);
  const rect=pdf.computeSignatureRect(24,20,640,190,{margin:36,reservedHeight:12});assert.ok(rect.width>0&&rect.y+rect.height+12<=20);
  console.log(JSON.stringify({domPassed:records,domFailed:problems,note:'Real Chromium canvas, microphone, codec and PDF.js raster/extractor tests remain separate.'},null,2));
  server.close();await rm(dir,{recursive:true,force:true});process.exit(problems.length?1:0);
}

let browser;
const passed=[],failed=[];
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',...(process.env.CHROMIUM_SINGLE_PROCESS==='1'?['--single-process','--no-zygote']:[])]});
  const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'block',viewport:{width:390,height:844}});
  await context.grantPermissions(['microphone']);
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  const ui=()=>page.locator('#tool-app');
  const button=(name)=>ui().getByRole('button',{name,exact:typeof name==='string'});
  const label=(name)=>ui().getByLabel(name,{exact:typeof name==='string'});
  const file=async f=>ui().locator('input[type=file]').first().setInputFiles(f);
  const click=async n=>button(n).click();
  const fill=async(n,v)=>label(n).fill(String(v));
  const status=async re=>ui().locator('.status-line').getByText(re).waitFor();
  const content=()=>ui().innerText();
  const download=async n=>{const result=page.waitForEvent('download',{timeout:10000});result.catch(()=>{});await click(n);const d=await result;return {bytes:await readFile(await d.path()),name:d.suggestedFilename()};};
  const outputPdf=async n=>PDFDocument.load((await download(n)).bytes);
  const imageCheck=async(n,w,h,format)=>{const r=await download(n),m=await sharp(r.bytes).metadata();assert.deepEqual([m.width,m.height,m.format],[w,h,format]);return r;};
  const run=async(id,fn)=>{
    if(process.env.MEDIA_FILTER && !id.includes(process.env.MEDIA_FILTER))return;
    const errs=[];const onError=e=>errs.push(e.message);page.on('pageerror',onError);
    try{
      assert.equal((await page.goto(base+'/tools/'+id+'/',{waitUntil:'load'})).status(),200);
      await ui().locator(':scope > *').first().waitFor({state:'attached'});
      await fn();
      assert.deepEqual(errs,[],'browser runtime errors');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile overflow');
      passed.push(id);console.log('PASS '+id);
    }catch(e){failed.push(id);console.error('FAIL '+id+' '+e.message.split('\n').slice(0,5).join(' '));console.error((await content().catch(()=>'' )).slice(0,600));}
    finally{page.off('pageerror',onError);}
  };
  await run('pdf-page-size-inspector',async()=>{await file(pdfInput);await ui().getByText('Page 2',{exact:false}).first().waitFor();const out=await ui().locator('[aria-label="PDF page sizes output"]').textContent();assert.match(out,/200.*300/);assert.match(out,/300.*200/);});
  await run('pdf-text-extractor',async()=>{await file(pdfInput);await fill('Pages to extract','1-2');await click('Extract text');await status(/Text layer extracted/);assert.match(await ui().locator('[aria-label="Extracted PDF text output"]').textContent(),/Audit Alpha[\s\S]*Audit Beta/);await fill('Pages to extract','9');await click('Extract text');await status(/page.*(?:exist|between|range)|Could not extract/i);});
  await run('pdf-text-watermark',async()=>{await file(pdfInput);await fill('Pages to watermark','1-2');await fill('Watermark text','INTEGRATION TEST');await fill('Font size (points)','15');const r=await download('Export watermarked PDF');assert.equal((await PDFDocument.load(r.bytes)).getPageCount(),2);assert.match(await textOf(r.bytes),/INTEGRATION TEST/);});
  await run('pdf-metadata-viewer',async()=>{await file(pdfInput);await ui().getByText('Audit document',{exact:false}).first().waitFor();assert.match(await content(),/Synthetic test/);});
  await run('pdf-merge',async()=>{await file([pdfInput,fixture('second.pdf','application/pdf',pdfBytes)]);await status(/2 PDFs ready/);const r=await outputPdf('Merge PDFs');assert.equal(r.getPageCount(),4);});
  await run('pdf-rotate',async()=>{await file(pdfInput);await click('Even pages');const r=await outputPdf('Rotate PDF');assert.deepEqual(r.getPages().map(p=>p.getRotation().angle),[0,90]);});
  await run('pdf-split',async()=>{await file(pdfInput);await fill('Pages to extract','2');const r=await outputPdf('Split PDF');assert.equal(r.getPageCount(),1);assert.equal(r.getPage(0).getWidth(),300);});
  await run('pdf-organizer',async()=>{await file(pdfInput);await click('Move page 2 up');await click('Rotate page 2 clockwise');const r=await outputPdf('Export organized PDF');assert.deepEqual(r.getPages().map(p=>p.getWidth()),[300,200]);assert.equal(r.getPage(0).getRotation().angle,90);});
  await run('pdf-to-image',async()=>{await file(pdfInput);await status(/PDF opened/);await label('Resolution').selectOption('1');await fill('Page number','2');await click('Render page');await status(/Rendered page 2/);const r=await imageCheck('Download image',300,200,'png');const px=await sharp(r.bytes).removeAlpha().extract({left:10,top:10,width:1,height:1}).raw().toBuffer();assert.ok(px[0]>240&&px[1]<20&&px[2]<20);});
  await run('image-to-pdf',async()=>{await file(pngInput);await click('Image size');const r=await outputPdf('Convert to PDF');assert.deepEqual([r.getPage(0).getWidth(),r.getPage(0).getHeight()],[80,40]);});
  await run('pdf-compress',async()=>{await file(pdfInput);await click('Compress PDF');const r=await download('Download compressed PDF');assert.equal((await PDFDocument.load(r.bytes)).getPageCount(),2);assert.match(await textOf(r.bytes),/Audit Alpha/);});
  await run('invoice-generator',async()=>{
    assert.equal(await label('From (Your business)').inputValue(),'');assert.doesNotMatch(await content(),/Studio North LLC|Acme Corp/);
    await click('Download PDF Invoice');await status(/Enter invoice number/);
    await fill('Invoice #','IHT-001');await fill('From (Your business)','Actual sender');await fill('Bill to (Client)','Actual recipient');await fill('Item 1 description','First real item');await fill('Item 1 quantity','2');await fill('Item 1 unit price','10.25');await fill('Tax (%)','10');
    for(let i=2;i<=25;i++){await click('Add line item');await fill('Item '+i+' description','Line item '+i+' -- long description '+('extended words '.repeat(4))+' END-'+i);await fill('Item '+i+' unit price','1');}
    await fill('Payment notes / terms','Notes start\n'+('Additional note words. '.repeat(50))+' NOTES-END');
    const r=await download('Download PDF Invoice');assert.equal(r.name,'IHT-001.pdf');assert.ok((await PDFDocument.load(r.bytes)).getPageCount()>1);
    const t=await textOf(r.bytes);assert.match(t,/Actual sender/);assert.match(t,/Actual recipient/);assert.match(t,/END-25/);assert.match(t,/NOTES-END/);assert.match(t,/48\.95/);
    await fill('Item 1 quantity','-1');await click('Download PDF Invoice');await status(/positive quantity|cannot be negative/);
  });
  await run('pdf-sign',async()=>{await file(pdfInput);await click('Type signature');assert.equal(await label('Typed signature name').inputValue(),'');await click('Sign PDF');await status(/Enter your name/);await fill('Typed signature name','Synthetic Tester');await click('Sign PDF');await status(/Signed 1 page/);const r=await download('Download signed PDF');assert.equal((await PDFDocument.load(r.bytes)).getPageCount(),2);assert.ok((await PDFDocument.load(r.bytes)).context.enumerateIndirectObjects().some(([,v])=>String(v).includes('/Subtype /Image')));await fill('Typed signature name','Changed');assert.ok(await button('Download signed PDF').isDisabled());
    const rotated=await PDFDocument.create();const rp=rotated.addPage([300,400]);rp.setCropBox(20,30,240,330);rp.setRotation(degrees(90));
    await file(fixture('rotated.pdf','application/pdf',await rotated.save()));await click('Sign PDF');await status(/Signed 1 page/);
    const rr=await download('Download signed PDF');
    const pixels=await page.evaluate(async bytes=>{const pdfjs=await import('/assets/vendor/pdfjs.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/assets/vendor/pdfjs.worker.min.mjs';const task=pdfjs.getDocument({data:new Uint8Array(bytes),useSystemFonts:true,isEvalSupported:false});const doc=await task.promise;try{const p=await doc.getPage(1),v=p.getViewport({scale:1}),canvas=document.createElement('canvas');canvas.width=v.width;canvas.height=v.height;const c=canvas.getContext('2d');await p.render({canvasContext:c,viewport:v}).promise;const data=c.getImageData(0,0,v.width,v.height).data;let ink=0,outside=0;for(let y=0;y<v.height;y++)for(let x=0;x<v.width;x++){const i=(y*v.width+x)*4;if(data[i]<150&&data[i+1]<150&&data[i+2]<150){ink++;if(x<v.width*.5||y<v.height*.5)outside++;}}return {ink,outside};}finally{await task.destroy();}},[...rr.bytes]);
    assert.ok(pixels.ink>10&&pixels.outside===0,'signature ink and date are visible in bottom-right of rotated crop');});
  await run('markdown-to-pdf',async()=>{assert.equal(await label('Markdown document input').inputValue(),'');await click('Download PDF');await status(/Enter some Markdown/);await fill('Markdown document input','# Custom heading\n\n```\nline one\n    second line\n'+('W'.repeat(120))+' END-CODE\n```\n\nClosing text');const r=await download('Download PDF');const t=await textOf(r.bytes);assert.match(t,/Custom heading/);assert.match(t,/line one/);assert.match(t,/second line/);assert.equal((t.match(/W/g)||[]).length,120);assert.match(t,/END-CODE/);assert.match(t,/Closing text/);});
  await run('image-compressor',async()=>{await file(pngInput);await fill('Target size (KiB)','5');await click('Compress');await ui().locator('.img-preview').waitFor();const r=await imageCheck('Download compressed image',80,40,'jpeg');assert.ok(r.bytes.length<5120);});
  await run('bulk-image-resizer',async()=>{await file([pngInput,fixture('portrait.png','image/png',tall),fixture('invalid.png','image/png','bad')]);await fill('Maximum width (px)','40');await fill('Maximum height (px)','30');await label('Output format').selectOption('png');await click('Process images');await status(/2 of 3 images ready/);const zip=unzipSync((await download('Download ZIP')).bytes);assert.equal(Object.keys(zip).length,2);const dims=await Promise.all(Object.values(zip).map(async b=>{const m=await sharp(b).metadata();return [m.width,m.height];}));assert.deepEqual(dims,[[40,20],[10,30]]);});
  await run('image-resizer',async()=>{await file(pngInput);await status(/Loaded/);await fill('Width (px)','40');await click('Resize');await imageCheck(/Download 40 × 20/,40,20,'png');});
  await run('image-cropper',async()=>{await file(pngInput);await status(/Loaded/);await fill('Left (px)','10');await fill('Top (px)','10');await fill('Crop width (px)','20');await fill('Crop height (px)','10');await click('Crop');await imageCheck(/Download 20 × 10 PNG/,20,10,'png');});
  await run('image-rotator',async()=>{await file(pngInput);await status(/Image ready/);await label('Rotation').selectOption('90');await click('Create preview');await imageCheck(/Download.*PNG/,40,80,'png');});
  for(const [id,inp,out,btn] of [['image-converter',pngInput,'png','Convert'],['jpg-to-png',fixture('audit.jpg','image/jpeg',jpg),'png','Convert to PNG'],['png-to-jpg',pngInput,'jpeg','Convert to JPG'],['webp-to-png',fixture('audit.webp','image/webp',webp),'png','Convert to PNG'],['jpg-to-webp',fixture('audit.jpg','image/jpeg',jpg),'webp','Convert to WEBP']]){
    await run(id,async()=>{await file(inp);await status(/Loaded/);await click(btn);await imageCheck('Download '+out.toUpperCase(),80,40,out);});
  }
  await run('image-metadata-viewer',async()=>{await file(fixture('audit.jpg','image/jpeg',jpg));await status(/Analysed/);assert.match(await content(),/80\s*[×x]\s*40|Width[^\n]*80/i);assert.match(await content(),/Orientation/i);});
  await run('svg-optimizer',async()=>{assert.equal(await label('SVG source code').inputValue(),'');const svg='<svg xmlns="http://www.w3.org/2000/svg" width="100.0000" height="100.000"><!-- removable comment --><text x="10" y="20" xml:space="preserve">A  B</text><rect width="20.000" height="20.500" /></svg>';await fill('SVG source code',svg);await click('Optimize SVG');const r=await download('Download .svg');assert.match(r.bytes.toString(),/A  B/);assert.match(r.bytes.toString(),/width="100"/);assert.doesNotMatch(r.bytes.toString(),/removable comment/);await fill('SVG source code','<svg><bad>');await status(/well-formed SVG/);});
  await run('favicon-generator',async()=>{await click('Upload image');await click('Download favicon.ico only');await status(/Drop an image first|Choose an actual image|Drop an image/);await file(pngInput);await status(/Live favicon previews ready/);await fill('Site name for manifest','Actual Site');const files=unzipSync((await download('Download full ZIP pack')).bytes);assert.equal(Object.keys(files).length,9);const ico=Buffer.from(files['favicon.ico']);assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),3);assert.equal(JSON.parse(Buffer.from(files['site.webmanifest']).toString()).name,'Actual Site');const m=await sharp(files['android-chrome-512x512.png']).metadata();assert.equal(m.width,512);await file(fixture('bad.png','image/png','not image'));await status(/could not be decoded/);assert.equal(await ui().locator('.fav-tile').count(),0);});
  await run('image-exif-remover',async()=>{assert.ok((await sharp(jpg).metadata()).exif);await file(fixture('audit.jpg','image/jpeg',jpg));await status(/Processed 1 of 1/);assert.match(await content(),/[1-9][0-9]* selected metadata entr/);const cleaned=(await download('Download')).bytes;const meta=await sharp(cleaned).metadata();assert.equal(meta.exif,undefined);assert.deepEqual([meta.width,meta.height],[80,40]);assert.ok((await sharp(cleaned).raw().toBuffer()).length>0);});
  await run('subtitle-converter',async()=>{await fill('Subtitle text','1\n00:00:01,000 --> 00:00:02,000\nActual cue');await fill('Shift seconds','1.5');await click('Convert subtitles');const out=(await download('Download subtitles')).bytes.toString();assert.match(out,/WEBVTT\n\n00:00:02\.500 --> 00:00:03\.500\nActual cue/);});
  await run('video-bitrate-calculator',async()=>{await fill('Duration (seconds)','80');await fill('Video bitrate (Mbps)','2');await fill('Audio bitrate (kbps)','0');await click('Calculate estimate');assert.match(await content(),/Estimated total: 20 MB/);});
  await run('slow-motion-calculator',async()=>{const nums=ui().locator('input[type=number]');await nums.nth(0).fill('2');await nums.nth(1).fill('120');await nums.nth(2).fill('30');await click('Calculate slow motion');assert.match(await content(),/Conformed duration: 8 seconds/);});
  await run('tone-generator',async()=>{await fill('Duration (seconds, 0.1–60)','0.2');const b=(await download('Download WAV')).bytes;assert.ok(Math.abs(wavDuration(b)-0.2)<.001);assert.equal(b.readUInt32LE(24),44100);assert.ok(b.subarray(44).some(n=>n!==0));});
  await run('audio-trimmer',async()=>{await file(wavInput);await status(/Loaded/);await fill('Keep from (seconds)','0.1');await fill('Keep until (seconds)','0.3');assert.ok(Math.abs(wavDuration((await download('Export WAV of selection')).bytes)-.2)<.003);});
  await run('audio-speed-changer',async()=>{await file(wavInput);await status(/Loaded/);await fill('Speed (0.25×–4×)','200');assert.ok(Math.abs(wavDuration((await download('Export WAV')).bytes)-.5)<.003);});
  await run('mp4-inspector',async()=>{await file(mp4);await status(/Parsed/);assert.match(await content(),/128×96/);assert.match(await content(),/avc1/);});
  await run('extract-audio',async()=>{await file(mp4);await status(/Audio track decoded/);const d=wavDuration((await download('Export audio as WAV')).bytes);assert.ok(Math.abs(d-2)<.06,`expected a 2-second audio track, got ${d} seconds`);});
  await run('voice-recorder',async()=>{await click('Start recording');await status(/Recording in progress/);await page.waitForTimeout(700);await click('Pause');await status(/paused/);await click('Resume');await page.waitForTimeout(400);await click('Stop & prepare WAV');await status(/encoded uncompressed WAV|WAV encoding unavailable/);const d=await download(/Download (WAV|native recording)/);if(d.name.endsWith('.wav'))assert.ok(wavDuration(d.bytes)>.2);else throw Error('Native recording fallback - WAV path unverified in this runtime');await click('Clear');assert.ok(await button('Download WAV').isDisabled());});
  // Focused pure regressions: currency sums, tiny page signature geometry, scan markers.
  assert.equal(calculateInvoice({items:[{qty:1,unitPrice:.335},{qty:1,unitPrice:.335}]}).subtotal,.68);
  const rect=computeSignatureRect(24,20,640,190,{margin:36,reservedHeight:12});assert.ok(rect.width>0&&rect.y+rect.height+12<=20);
  const progressive=await sharp(png).jpeg({progressive:true}).withMetadata({orientation:1}).toBuffer();const cleanedProgressive=stripJpegMetadata(progressive).bytes;assert.equal((await sharp(cleanedProgressive).metadata()).exif,undefined);assert.equal((await sharp(cleanedProgressive).metadata()).width,80);
  const trailing=Buffer.concat([jpg,Buffer.from('private trailer')]);const stripped=stripJpegMetadata(trailing);assert.equal(Buffer.from(stripped.bytes).includes(Buffer.from('private trailer')),false);
  assert.throws(()=>stripJpegMetadata(Uint8Array.from([255,216,255,217]).slice(0,3)),/valid JPEG|truncated/);
  assert.match(optimizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><text>A  B</text></svg>').output,/A  B/);
  if(!process.env.MEDIA_FILTER){const expected=tools.filter(t=>['pdf','image','audio'].includes(t.engine)).map(t=>t.id).sort();assert.deepEqual([...passed,...failed].sort(),expected);}
  console.log(JSON.stringify({passed,failed,total:passed.length+failed.length},null,2));if(failed.length)process.exitCode=1;
}finally{await browser?.close();server.close();await rm(dir,{recursive:true,force:true});}
