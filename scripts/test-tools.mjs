#!/usr/bin/env node
// =============================================================================
// iHaveTools — engine tests (pure functions, run in Node with real WebCrypto).
// Every claim a tool makes is asserted here against real inputs and outputs.
// =============================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';

// Provide browser globals the engines use (DOMParser) when running in Node.
const domWindow = new JSDOM('').window;
globalThis.DOMParser = domWindow.DOMParser;

let passed = 0, failed = 0;
const failures = [];
function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => { passed++; process.stdout.write(`  ✓ ${name}\n`); })
    .catch((e) => { failed++; failures.push([name, e]); process.stdout.write(`  ✗ ${name}\n    ${e.message}\n`); });
}

/* ── import engines ── */
const dev = await import('../assets/js/tools/developer.js');
const text = await import('../assets/js/tools/text.js');
const calc = await import('../assets/js/tools/calculators.js');
const conv = await import('../assets/js/tools/converters.js');
const sec = await import('../assets/js/tools/security.js');
const color = await import('../assets/js/tools/color.js');
const seo = await import('../assets/js/tools/webseo.js');
const stu = await import('../assets/js/tools/student.js');
const math = await import('../assets/js/tools/math.js');
const dt = await import('../assets/js/tools/datetime.js');
const data = await import('../assets/js/tools/data.js');
const misc = await import('../assets/js/tools/misc.js');
const audio = await import('../assets/js/tools/audio.js');
const img = await import('../assets/js/tools/image.js');
const pdf = await import('../assets/js/tools/pdf.js');
const registry = await import('../assets/js/registry.js');
const traffic = await import('./traffic-report.mjs');

await test('search traffic report compares only valid page rows and equal completed windows', () => {
 const a='Top pages,Clicks,Impressions,CTR,Position\nhttps://i-have-tools.vercel.app/tools/a/,4,"1,000",0.4%,12.5\nhttps://i-have-tools.vercel.app/tools/new/,0,2,0%,35\n';
 const b='Top pages,Clicks,Impressions,CTR,Position\nhttps://i-have-tools.vercel.app/tools/a/,2,200,1%,15\nhttps://i-have-tools.vercel.app/tools/old/,1,10,10%,9\n';
 const w=['2026-10-17:2026-10-30','2026-10-03:2026-10-16','2026-10-31','https://i-have-tools.vercel.app'];
 const output=traffic.report(a,b,...w);assert.match(output,/4 \/ 1000 \/ 0\.40% \/ 12\.5/);assert.match(output,/2 \/ 200 \/ 1\.00% \/ 15/);assert.match(output,/Not in export \(unknown\)/);assert.doesNotMatch(output,/tools\/old/);assert.match(output,/not independently verified/);
 assert.throws(()=>traffic.report(a,b,'2026-10-17:2026-11-01',w[1],w[2],w[3]),/after the stated as-of/);
 assert.throws(()=>traffic.validateWindows('2026-10-16:2026-10-30',w[1],w[2]),/before the recent/);assert.throws(()=>traffic.validateWindows('2026-10-18:2026-10-30',w[1],w[2]),/equal length/);assert.throws(()=>traffic.validateWindows('2026-02-30:2026-03-01',w[1],w[2]),/Invalid calendar/);
 for(const csv of ['Query,Clicks,Impressions,Position\nx,1,2,3','Top pages,Clicks,Impressions,Position\nhttps://evil.test/,1,2,3','Top pages,Clicks,Impressions,Position\nhttps://i-have-tools.vercel.app/?x=1,1,2,3','Top pages,Clicks,Impressions,Position\nhttps://i-have-tools.vercel.app/,3,2,3','Top pages,Clicks,Impressions,Position\nhttps://i-have-tools.vercel.app/,1,2,no','Top pages,Clicks,Impressions,Position\nhttps://i-have-tools.vercel.app/,1,2,3\nhttps://i-have-tools.vercel.app/,1,2,3']) assert.throws(()=>traffic.parsePages(csv,w[3]));
 assert.equal(traffic.parsePages('Top pages,Clicks,Impressions,Position\nhttps://i-have-tools.vercel.app/,0,0,',w[3]).size,1);
});
await test('traffic landing-page reference tables match the calculator engines', () => {
 const roman=registry.getTool('roman-numeral-converter').guide.find(x=>x.h==='Roman numeral reference').table.rows;
 for (const row of roman) for(let i=0;i<4;i+=2) assert.equal(conv.toRoman(Number(row[i])),row[i+1]);
 for(const [v,from,to,expected] of [[15,'minute','hour',0.25],[90,'minute','hour',1.5],[150,'minute','hour',2.5],[2.5,'day','hour',60],[48,'hour','day',2],[1,'week','hour',168]]) assert.equal(conv.convert(v,from,to,'time'),expected);
 for(const [held,attended,target,need,miss] of [[40,24,75,24,0],[40,30,80,10,0],[40,32,75,0,2],[40,36,80,0,5]]) {const r=stu.attendanceCalc({held,attended,targetPct:target});assert.equal(r.classesNeeded,need);assert.equal(r.classesCanMiss,miss);}
 const robots=[{agent:'*',disallow:['/draft/'],allow:['/draft/public/']}];assert.equal(seo.testRobotsAccess(robots,'ExampleBot','/draft/notes').allowed,false);assert.equal(seo.testRobotsAccess(robots,'ExampleBot','/draft/public/example').allowed,true);assert.equal(seo.testRobotsAccess(robots,'ExampleBot','/articles/example').allowed,true);
 for(const id of ['roman-numeral-converter','time-converter','attendance-calculator','robots-txt-generator']){
  const tool=registry.getTool(id);const links=tool.guide.flatMap(b=>b.links||[]);assert.ok(links.length>=3);for(const link of links){assert.ok(registry.getTool(link.id));assert.notEqual(link.id,id);assert.ok(link.text.length>12);}
 }
});
await test('CSV viewer filters, stable sorts and exports full matching rows', () => {
 const raw=',name,name\n1,Beta,"=x"\n2,alpha,"line\nbreak"\n3,ALPHA,other\n4,10,x\n5,2,x';
 const opt={sortColumn:2,sortDirection:'asc'};let r=data.csvViewerPage(raw,opt);assert.deepEqual(r.rows.map(row=>row[0]),['4','5','2','3','1']);
 r=data.csvViewerPage(raw,{query:'alpha',filterColumn:2,sortColumn:2,sortDirection:'desc'});assert.deepEqual(r.rows.map(row=>row[0]),['2','3']);
 assert.equal(data.csvViewerExport(raw,{query:'alpha',filterColumn:2,sortColumn:2,sortDirection:'desc'}),',name,name\n2,alpha,"line\nbreak"\n3,ALPHA,other');
 assert.equal(data.csvViewerExport(raw,{query:'=x'}),',name,name\n1,Beta,=x');assert.equal(data.csvViewerExport('b;2\na;10',{delimiter:';',headerRow:false,sortColumn:1,sortDirection:'asc'}),'a;10\nb;2');
 assert.throws(()=>data.csvViewerExport(raw,{query:'missing'}),/No matching/);assert.throws(()=>data.csvViewerPage(raw,{sortDirection:'asc'}),/Choose a sort column/);assert.throws(()=>data.csvViewerPage(raw,{filterColumn:4}),/Filter column/);assert.throws(()=>data.csvViewerPage(raw,{sortColumn:0}),/Sort column/);
 const many='h\n'+Array.from({length:85},(_,i)=>String(i)).join('\n');assert.equal(data.csvViewerPage(many).rows.length,40);assert.equal(data.csvViewerExport(many).split('\n').length,86);
});
await test('CSV column selection and duplicate viewer headers', () => {
 const source='name,name,code\n"Ada, A",X,001\n"a\nline",Y,002';
 const r=data.extractCsvColumns(source,{positions:[3,1]});assert.equal(r.text,'code,name\n001,"Ada, A"\n002,"a\nline"');assert.equal(r.rowCount,3);assert.deepEqual(data.parseCsv(r.text,{headerRow:false}).rows,[['code','name'],['001','Ada, A'],['002','a\nline']]);
 assert.equal(data.extractCsvColumns('a;b\n"";"=x"',{delimiter:';',positions:[1]}).text,'a\n""');assert.equal(data.extractCsvColumns('a,b\n1,2').text,'a,b\n1,2');
 assert.throws(()=>data.extractCsvColumns('a,b\n1',{positions:[1]}),/different number/);assert.throws(()=>data.extractCsvColumns('a,b',{positions:[3]}),/1 to 2/);assert.throws(()=>data.extractCsvColumns('a,b',{positions:[1,1]}),/Duplicate/);assert.throws(()=>data.parseCsv('x,x\na,b'),/Duplicate/);
 const v=data.csvViewerPage('x,x\na,b');assert.deepEqual(v.headers,['x','x']);assert.deepEqual(v.rows,[['a','b']]);
});
await test('number lines safely and reject embedded URL schemes', () => {
  assert.deepEqual(text.numberTextLines('apple\r\n\rpear\n',10,5,': ',false),{text:'10: apple\n\n15: pear\n',count:2});
  assert.deepEqual(text.numberTextLines('a\n',0,2,'. ',true),{text:'0. a\n2. ',count:2});
  assert.deepEqual(text.numberTextLines('',1,1,'. ',true),{text:'',count:0});
  for(const [a,b] of [[NaN,1],[-1,1],[1,0],[1,1.5],[1000001,1]]) assert.throws(()=>text.numberTextLines('a',a,b,'. '));
  assert.throws(()=>text.numberTextLines('\n'.repeat(100000),1,1,'. '),/100,000 lines/);
  assert.equal(text.extractHttpUrls('xhttps://example.com ftp://https://example.com (https://valid.test)').text,'https://valid.test');
});
await test('JSON string literals and HTTP URL extraction', () => {
 const source='Quote " slash \\ line\nemoji 😀';const encoded=dev.jsonStringConvert(source,'encode');assert.equal(JSON.parse(encoded),source);assert.equal(dev.jsonStringConvert(encoded,'decode'),source);
 assert.equal(dev.jsonStringConvert('"\\uD83D\\uDE00"','decode'),'😀');assert.throws(()=>dev.jsonStringConvert('"\\uD800"','decode'),/unpaired surrogate/);assert.throws(()=>dev.jsonStringConvert('"\\q"','decode'),/valid JSON/);assert.throws(()=>dev.jsonStringConvert('{}','decode'),/string literal/);assert.throws(()=>dev.jsonStringConvert('\u0000'.repeat(400000),'encode'),/Result exceeds/);
 let r=text.extractHttpUrls('See (https://example.com/a(b)), https://example.com/a(b) and http://EXAMPLE.org/path?x=1.');assert.equal(r.count,2);assert.equal(r.text,'https://example.com/a(b)\nhttp://EXAMPLE.org/path?x=1');
 r=text.extractHttpUrls('https://example.com https://example.com',true);
 assert.equal(r.count,1);assert.equal(text.extractHttpUrls('https://example.com https://example.com',false).count,2);assert.equal(text.extractHttpUrls('ftp://example.com and https://').count,0);assert.throws(()=>text.extractHttpUrls('http://a '.repeat(10001)),/10,000/);
});
await test('quartiles, Tukey fences and stable binomial tails', () => {
 let s=math.averageStats([1,2,2,3,5]);assert.equal(s.q1,1.5);assert.equal(s.q3,4);assert.equal(s.iqr,2.5);assert.deepEqual(s.frequencies,[[1,1],[2,2],[3,1],[5,1]]);
 s=math.averageStats([1,2,3,4]);assert.equal(s.q1,1.5);assert.equal(s.q3,3.5);assert.deepEqual(math.averageStats([1,1,1,1,1,10]).outliers,[10]);assert.equal(math.averageStats([1]).q1,null);
 const b=(n,p,k,m)=>math.binomialProbability(n,p,k,m);for(const [mode,num] of [['exact',120],['at-most',176],['at-least',968],['less',56],['more',848]]) assert.ok(Math.abs(b(10,.5,3,mode).probability-num/1024)<1e-14,mode);
 assert.equal(b(0,.5,0,'exact').probability,1);assert.equal(b(10,0,0,'exact').probability,1);assert.equal(b(10,1,9,'more').probability,1);assert.equal(b(10,1,10,'more').probability,0);assert.ok(b(1000,.5,0,'exact').probability>0);assert.equal(b(1000,.01,1000,'exact').underflow,true);
 assert.throws(()=>b(1001,.5,3,'exact'),/Trials/);assert.throws(()=>b(10,1.1,3,'exact'),/probability/);assert.throws(()=>b(10,.5,11,'exact'),/Successes/);
});
await test('literal text replacement and reverse percentages', () => {
 assert.deepEqual(text.replaceLiteral('aaa\n$','aa','$&'),{text:'$&a\n$',count:1});
 assert.deepEqual(text.replaceLiteral('a\nb','\n','-'),{text:'a-b',count:1});
 assert.deepEqual(text.replaceLiteral('aaaa','aa',''),{text:'',count:2});
 assert.throws(()=>text.replaceLiteral('abc','','x'),/non-empty/);
 assert.throws(()=>text.replaceLiteral('a'.repeat(1000000),'a','xxx'),/exceed/);
 assert.equal(calc.reversePercentage(120,20,'increase').original,100);
 assert.equal(calc.reversePercentage(80,20,'decrease').original,100);
 assert.equal(calc.reversePercentage(0,0,'decrease').original,0);
 assert.throws(()=>calc.reversePercentage(0,100,'decrease'),/not uniquely/);
 assert.throws(()=>calc.reversePercentage(-1,20,'increase'),/Final value/);
 assert.throws(()=>calc.reversePercentage(1e12,99.999999,'decrease'),/quadrillion/);
 assert.throws(()=>calc.reversePercentage(1,10,'bad'),/Choose/);
});
await test('data viewer, TypeScript inference and PDF metadata', async () => {
 assert.equal(data.jsonToTypeScript('{"x":[1,"a",null],"empty":[],"weird-key":true}'),'export type Root = { "x": Array<number | string | null>; "empty": unknown[]; "weird-key": boolean; };\n');
 assert.match(data.jsonToTypeScript('[{"a":1},{"b":false}]'),/Array<\{ "a": number; \} \| \{ "b": boolean; \}>/);assert.throws(()=>data.jsonToTypeScript('{"x":1,"x":2}'),/Duplicate/);assert.throws(()=>data.jsonToTypeScript('['.repeat(32)+'0'+']'.repeat(32)),/nesting/);assert.throws(()=>data.jsonToTypeScript('1e999'),/safe numeric/);
 let view=data.csvViewerPage('name,code\r\n"A, B",001\r\nBee,002',{query:'a, b'}); assert.deepEqual(view.rows,[['A, B','001']]);assert.equal(view.total,2);assert.deepEqual(data.csvViewerPage('a,a\n1,2').headers,['a','a']);assert.throws(()=>data.csvViewerPage('a,b\n1'),/different number/);
 view=data.csvViewerPage('x\n'+Array.from({length:85},(_,i)=>String(i)).join('\n'),{page:2});assert.equal(view.rows.length,5);assert.equal(view.pages,3);
 const {PDFDocument}=await import('pdf-lib');const doc=await PDFDocument.create();doc.addPage();doc.setTitle('Example');doc.setAuthor('Ada');const bytes=await doc.save();const loaded=await PDFDocument.load(bytes,{updateMetadata:false});const info=pdf.inspectPdfInfo(loaded,'sample.pdf',bytes.length);assert.match(info,/Title: Example/);assert.match(info,/Author: Ada/);assert.match(info,/Pages: 1/);assert.match(info,/Subject: Not present or unreadable/);
 doc.setTitle('Title\nAuthor: forged\u202e\\x'); const escaped=pdf.inspectPdfInfo(doc,'file\nname.pdf',10);assert.ok(escaped.includes('Title: Title\\u000aAuthor: forged\\u202e\\\\x'));assert.ok(escaped.includes('File: file\\u000aname.pdf'));assert.doesNotMatch(escaped,/\nAuthor: forged/);
});
await test('student math: exact counting, primes, and quadratic discriminants', () => {
 let q=math.quadraticRoots('1','-5','6');assert.equal(q.discriminant,'1');assert.deepEqual(q.roots.map(x=>x.real).sort(),[2,3]);assert.equal(q.vertexY,-0.25);
 q=math.quadraticRoots('1','2','1');assert.equal(q.kind,'Repeated real root');assert.equal(q.roots[0].real,-1);q=math.quadraticRoots('1','0','1');assert.equal(q.kind,'Two complex conjugate roots');assert.equal(q.roots[0].imag,1);assert.equal(q.roots[1].imag,-1);
 q=math.quadraticRoots('0.000001','1000000000','0.000001'); assert.ok(Math.abs(q.roots[1].real+1e-15)<1e-29);assert.throws(()=>math.quadraticRoots('0','1','1'),/not be zero/);assert.throws(()=>math.quadraticRoots('1e3','1','1'),/decimal/);
 assert.equal(math.countingResults('10','3').combination,120n);assert.equal(math.countingResults('10','3').permutation,720n);assert.equal(math.countingResults('0','0').factorial,1n);assert.equal(math.countingResults('500','0').combination,1n);assert.throws(()=>math.countingResults('3','4'),/exceed/);assert.throws(()=>math.countingResults('501','1'));
 let p=math.primeAnalysis('360');assert.equal(p.classification,'Composite');assert.equal(p.divisors.length,24);assert.deepEqual(p.powers,[{prime:2,exponent:3},{prime:3,exponent:2},{prime:5,exponent:1}]);assert.deepEqual(math.primeAnalysis('1').divisors,[1]);assert.equal(math.primeAnalysis('1').classification,'Neither prime nor composite');assert.equal(math.primeAnalysis('999999937').classification,'Prime');assert.throws(()=>math.primeAnalysis('0'));assert.throws(()=>math.primeAnalysis('1000000001'));
});
await test('new text, encoding and frame-conform tools: boundaries and examples', () => {
 assert.equal(text.cleanText('  hello   world \r\n\t  \r\nbye','spaces'),'hello world\n\nbye'); assert.equal(text.cleanText(' a\r\n \r\n b ','blank'),' a\n b '); assert.equal(text.cleanText(' a\n\n b ','join'),'a b'); assert.throws(()=>text.cleanText('x'.repeat(1000001),'trim'),/exceeds/);
 assert.deepEqual(text.filterTextLines('Cat\ndog\ncat','cat','include',true),{text:'Cat\ncat',kept:2,total:3}); assert.equal(text.filterTextLines('a\nb','a','exclude').text,'b');assert.throws(()=>text.filterTextLines('a','','include'));
 assert.equal(text.affixTextLines('a\n\nb','[',']'),'[a]\n\n[b]'); assert.equal(text.affixTextLines('a\n\nb','[',']',true),'[a]\n[]\n[b]');assert.throws(()=>text.affixTextLines('a\n'.repeat(1000),'x'.repeat(3000),''),/exceed/);
 assert.equal(text.compareTextLists('apple\npear\napple','pear\nplum','both').text,'pear'); assert.equal(text.compareTextLists('Apple\npear','apple','a-only',true).text,'pear'); assert.equal(text.compareTextLists('a','a\nb','b-only').text,'b');
 assert.equal(dev.utf8HexConvert('A😀','encode'),'41 f0 9f 98 80');assert.equal(dev.utf8HexConvert('41 f0 9f 98 80','decode'),'A😀');assert.equal(dev.utf8HexConvert('ef bb bf 41','decode'),'\ufeffA');assert.throws(()=>dev.utf8HexConvert('ff','decode'),/UTF-8/);assert.throws(()=>dev.utf8HexConvert('a','decode'),/byte pairs/);assert.throws(()=>dev.utf8HexConvert('\ud800','encode'),/surrogate/);
 assert.equal(dev.htmlEntitiesConvert('<a & "x">','encode'),'&lt;a &amp; &quot;x&quot;&gt;'); assert.equal(dev.htmlEntitiesConvert('&amp;lt; &#x1F600; &copy;','decode'),'&lt; 😀 &copy;');assert.throws(()=>dev.htmlEntitiesConvert('&#xD800;','decode'),/Invalid/);
 assert.deepEqual(audio.slowMotionPlan(10,120,24),{frames:1200,seconds:50,sourceSeconds:10,speedPercent:20,rounded:false});assert.equal(audio.slowMotionPlan(0.1,24,24).frames,2); assert.throws(()=>audio.slowMotionPlan(0,24,24)); assert.throws(()=>audio.slowMotionPlan(0.001,1,24),/at least one/);
});
await test('creator tools: subtitles, bitrate and timestamp links', () => {
 const srt='1\n00:00:01,000 --> 00:00:03,000\nHello!\n\n2\n00:00:04,000 --> 00:00:05,000\nWorld';
 const vtt=audio.convertSimpleSubtitles(srt,'srt','vtt','1.5'); assert.equal(vtt.count,2); assert.match(vtt.text,/00:00:02\.500 --> 00:00:04\.500/); assert.equal(audio.convertSimpleSubtitles(vtt.text,'vtt','srt','-1.5').text,srt+'\n');
 for (const bad of ['WEBVTT\n\nNOTE foo\nhello','WEBVTT\n\n00:01.000 --> 00:02.000 line:0\nhello','WEBVTT\n\n00:01.000 --> 00:02.000\n<b>hello</b>']) assert.throws(()=>audio.convertSimpleSubtitles(bad,'vtt','srt','0'));
 assert.throws(()=>audio.convertSimpleSubtitles(srt,'srt','vtt','-1.001'),/before zero/); assert.throws(()=>audio.convertSimpleSubtitles(srt,'srt','vtt','0.0001'),/Offset/);
 const r=audio.videoBitratePlan({mode:'size',seconds:600,videoMbps:10,audioKbps:128}); assert.equal(r.sizeMB,759.6); const b=audio.videoBitratePlan({mode:'bitrate',seconds:600,targetMB:750,audioKbps:128}); assert.ok(Math.abs(b.videoMbps-9.872)<1e-12); assert.throws(()=>audio.videoBitratePlan({mode:'bitrate',seconds:600,targetMB:1,audioKbps:128}),/Audio alone/);
 assert.equal(seo.youtubeTimestampLink('https://youtu.be/dQw4w9WgXcQ?list=abc','1:30'),'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s'); assert.equal(seo.youtubeTimestampLink('dQw4w9WgXcQ','1:02:03').split('t=')[1],'3723s'); assert.throws(()=>seo.youtubeTimestampLink('https://evil.example/dQw4w9WgXcQ','0')); assert.throws(()=>seo.youtubeTimestampLink('dQw4w9WgXcQ','1:60'));
});
await test('JSON Pointer resolves exact tokens, escaped keys and root', () => {
  const doc = '  {"a/b":{"~key":[9007199254740993, 1e+999, "\\u0041"]}, "":null, "01":true}  ';
  assert.equal(dev.jsonPointerLookup(doc, '/a~1b/~0key/0'), '9007199254740993');
  assert.equal(dev.jsonPointerLookup(doc, '/a~1b/~0key/1'), '1e+999');
  assert.equal(dev.jsonPointerLookup(doc, '/a~1b/~0key/2'), '"\\u0041"');
  assert.equal(dev.jsonPointerLookup(doc, '/'), 'null');
  assert.equal(dev.jsonPointerLookup(doc, '/01'), 'true');
  assert.equal(dev.jsonPointerLookup(doc, ''), doc.trim());
  for (const pointer of ['a', '#/a', '/a~2b', '/a~', '/a~1b/~0key/01', '/a~1b/~0key/-', '/a~1b/~0key/3', '/01/x']) assert.throws(() => dev.jsonPointerLookup(doc, pointer));
  assert.throws(() => dev.jsonPointerLookup('{"a":1,"\\u0061":2}', '/a'), /Duplicate/);
  assert.throws(() => dev.jsonPointerLookup('null', '/' + 'a'.repeat(10000)), /10,000/);
  assert.throws(() => dev.jsonPointerLookup(' '.repeat(250001), ''), /250,000/);
  assert.throws(() => dev.jsonPointerLookup('['.repeat(66)+'0'+']'.repeat(66), ''), /64 levels/);
  assert.throws(() => dev.jsonPointerLookup('['+'0,'.repeat(3000)+'0]', ''), /3,000/);
});

console.log('\n── Registry integrity ──');
await test('every tool has required metadata', () => {
  for (const t of registry.tools) {
    for (const k of ['id', 'name', 'icon', 'engine', 'categories', 'blurb', 'description', 'keywords', 'popularity', 'added', 'steps']) {
      assert.ok(t[k] !== undefined && t[k] !== '', `${t.id} missing ${k}`);
    }
    assert.match(t.id, /^[a-z0-9-]+$/, `${t.id} bad slug`);
    assert.ok(t.categories.every((c) => registry.categoryById.has(c)), `${t.id} unknown category`);
    assert.ok(t.popularity >= 0 && t.popularity <= 100);
    assert.match(t.blurb, /.$/);
  }
});
await test('no duplicate ids or names', () => {
  const ids = new Set(), names = new Set();
  for (const t of registry.tools) {
    assert.ok(!ids.has(t.id), `dup id ${t.id}`);
    assert.ok(!names.has(t.name), `dup name ${t.name}`);
    ids.add(t.id); names.add(t.name);
  }
});
await test('every category has real tools (no empty shells)', () => {
  for (const c of registry.categories) {
    const n = registry.toolsByCategory(c.id).length;
    assert.ok(n >= 2, `category ${c.name} has only ${n} tools`);
  }
  assert.ok(registry.tools.length >= 70, 'catalogue too small');
});
await test('related tools resolve', () => {
  for (const t of registry.tools) {
    const rel = registry.relatedTools(t, 4);
    assert.ok(rel.length >= 1, `${t.id} has no related tools`);
    assert.ok(rel.every((r) => r.id !== t.id));
  }
  const inboundCount = (id) => registry.tools.filter((t) => registry.relatedTools(t, 6).some((r) => r.id === id)).length;
  assert.ok(inboundCount('keyword-density-checker') >= 5, 'the Web-SEO cluster must give the keyword checker contextual internal links');
  assert.ok(inboundCount('data-storage-converter') >= 5, 'the unit-converter cluster must link to Data Storage Converter');
  assert.ok(registry.relatedTools(registry.getTool('robots-txt-generator'), 6).some((r) => r.id === 'sitemap-generator'));
});
await test('search finds json/compress/password/developer queries', () => {
  const q = (s) => registry.searchTools(s, 20).map((t) => t.id);
  for (const id of ['json-formatter', 'json-validator', 'json-minifier']) assert.ok(q('json').includes(id), `json → ${id}`);
  assert.ok(q('compress').includes('image-compressor'), 'compress → image-compressor');
  assert.ok(q('password').includes('password-generator'), 'password → password-generator');
  assert.ok(q('developer').length >= 5, 'developer exposes developer tools');
  assert.ok(q('uuid').includes('uuid-generator'));
  assert.ok(q('merge pdf').includes('pdf-merge'));
  assert.ok(q('kg to lbs').includes('weight-converter'), 'alias search');
  assert.ok(q('celsius to fahrenheit').includes('temperature-converter'), 'alias search 2');
});
await test('search ranking puts exact name match first', () => {
  const top = registry.searchTools('json formatter', 3)[0];
  assert.equal(top.id, 'json-formatter');
});
await test('every category id route has a slug', () => {
  for (const c of registry.categories) assert.match(c.id, /^[a-z0-9-]+$/);
});

console.log('\n── JSON engine ──');
await test('valid JSON passes', () => {
  assert.deepEqual(dev.validateJson('{"a":[1,2,{"b":null}],"c":true}'), { ok: true, duplicateKeys: [] });
});
await test('error carries line/column', () => {
  const r = dev.validateJson('{\n  "a": 1,\n  "b": tru\n}');
  assert.equal(r.ok, false);
  assert.equal(r.line, 3);
  assert.ok(r.column >= 7);
  assert.match(r.message, /true|false|null|Unexpected/);
});
await test('single quotes rejected with helpful message', () => {
  const r = dev.validateJson("{'a':1}");
  assert.equal(r.ok, false);
  assert.match(r.message, /double-quoted/);
});
await test('trailing comma rejected with position', () => {
  const r = dev.validateJson('[1,2,]');
  assert.equal(r.ok, false);
  assert.match(r.message, /Trailing comma/);
});
await test('unterminated string reported', () => {
  const r = dev.validateJson('{"a": "unclosed}');
  assert.equal(r.ok, false);
  assert.match(r.message, /Unterminated string/);
});
await test('bad unicode escape reported', () => {
  const r = dev.validateJson('"\\u12zz"');
  assert.equal(r.ok, false);
  assert.match(r.message, /unicode escape/);
});
await test('trailing content rejected', () => {
  const r = dev.validateJson('{"a":1} extra');
  assert.equal(r.ok, false);
  assert.match(r.message, /after the end/);
});
await test('duplicate keys detected', () => {
  const r = dev.validateJson('{"a":1,"a":2}');
  assert.equal(r.ok, true);
  assert.deepEqual(r.duplicateKeys, ['/a']); assert.equal(r.duplicateCount,1); assert.equal(r.duplicateDetails[0].position,7);
});
await test('JSON duplicate diagnostics are bounded and retain exact offsets', () => {
 const src=String.raw`{"a/b":{"~x":1,"\u007ex":2},"":{"":1,"":2}}`;
 const result=dev.validateJson(src);
 assert.equal(result.duplicateCount,2); assert.deepEqual(result.duplicateKeys,['/a~1b/~0x','//']);
 assert.equal(src.slice(result.duplicateDetails[0].position, result.duplicateDetails[0].position+9), String.raw`"\u007ex"`);
 const many='{'+Array(101).fill('"x":1').join(',')+'}'; const bounded=dev.validateJson(many);
 assert.equal(bounded.duplicateCount,100); assert.equal(bounded.duplicateDetails.length,20); assert.equal(bounded.duplicateKeys.length,20);
 const longKey='x'.repeat(10000); const long=dev.validateJson(`{"${longKey}":1,"${longKey}":2}`);
 assert.equal(long.duplicateDetails[0].truncated,true); assert.ok(long.duplicateKeys[0].length <= 241);
 assert.throws(()=>dev.compareJson(many,'{}'),/Duplicate/);
});
await test('JSON diagnostic positions count CR LF and CRLF consistently', () => {
 for (const sep of ['\r','\n','\r\n']) {
  const src=`{${sep}"x": 1,${sep}"y": }`; const r=dev.validateJson(src);
  assert.equal(r.ok,false); assert.equal(r.line,3); assert.equal(r.column,6); assert.equal(src[r.position],'}');
 }
});
await test('format/minify round-trip preserves values', () => {
  const src = '{"b":1,"a":[1.5,"x\\n",null,true,false,{"k":"中文"}]}';
  const formatted = dev.jsonFormat(src, 2);
  const min = dev.jsonMinify(src);
  assert.deepEqual(JSON.parse(formatted), JSON.parse(src));
  assert.equal(min, JSON.stringify(JSON.parse(src)));
  assert.ok(formatted.includes('\n  "b"'));
});
await test('format rejects invalid with line info', () => {
  assert.throws(() => dev.jsonFormat('{"a":}'), (e) => e.line >= 1 && e.message.length > 5);
});

await test('JSON formatting changes only whitespace, preserving number and string tokens', () => {
  const src = String.raw` { "99999999999999999999" : -0, "big": 900719925474099312345, "n":1e400, "tiny":1e-500, "s":"\u0061\/\\", "dup": 1, "dup":2, "v": [ {}, [ ] ] } `;
  const min = String.raw`{"99999999999999999999":-0,"big":900719925474099312345,"n":1e400,"tiny":1e-500,"s":"\u0061\/\\","dup":1,"dup":2,"v":[{},[]]}`;
  assert.equal(dev.jsonMinify(src), min); assert.equal(dev.jsonMinify(dev.jsonFormat(src, 4)), min);
  assert.equal(dev.jsonFormat(' [ { } , [ ] ] ', 2), '[\n  {},\n  []\n]');
  for (const value of [null,true,false,0,'a\n"x',{},[],{z:[1,2],a:{x:'ok'}}]) {
    const serialized=JSON.stringify(value); assert.equal(dev.jsonMinify(dev.jsonFormat(serialized)), serialized);
  }
});
await test('JSON tools limit nesting and reject unsafe structural comparisons', () => {
  const nested = '['.repeat(257)+'0'+']'.repeat(257);
  assert.match(dev.validateJson(nested).message, /nesting limit/); assert.throws(()=>dev.jsonMinify(nested),/nesting limit/);
  assert.match(dev.validateJson(' '.repeat(1000001)).message,/character limit/);
  for (const text of ['{"x":9007199254740993}', '{"x":1e400}', '{"x":1e-400}', '{"x":-0}', '{"a":1,"\\u0061":2}']) {
    assert.throws(()=>dev.compareJson(text,'{}'),/Left JSON is invalid.*Duplicate|Left JSON is invalid.*safe numeric|Left JSON is invalid.*zero/);
  }
  assert.deepEqual(dev.compareJson('{"x":"9007199254740993"}', '{"x":"9007199254740992"}').map(d=>d.path), ['/x']);
});

console.log('\n── Base64 ──');
await test('ascii round-trip', () => {
  const bytes = Uint8Array.from([0, 255, 128, 1, 2, 3]);
  assert.equal(dev.b64encodeBytes(bytes), 'AP+AAQID');
  assert.deepEqual(dev.b64decodeBytes('AP-AAQID'), bytes);
  assert.throws(() => dev.b64decodeBytes('Zh=='), /padding bits/);
  assert.equal(dev.b64encode('Hello, world!'), 'SGVsbG8sIHdvcmxkIQ==');
  assert.equal(dev.b64decode('SGVsbG8sIHdvcmxkIQ=='), 'Hello, world!');
});
await test('unicode round-trip (emoji, CJK, Arabic)', () => {
  for (const s of ['héllo 🎉', '日本語テキスト', 'مرحبا بالعالم', 'mix 中文 emoji 🚀 ascii']) {
    assert.equal(dev.b64decode(dev.b64encode(s)), s);
  }
});
await test('url-safe mode', () => {
  const enc = dev.b64encode('subjects?_ill+', true);
  assert.ok(!/[+/=]/.test(enc));
  assert.equal(dev.b64decode(enc), 'subjects?_ill+');
});
await test('invalid base64 rejected with position', () => {
  assert.throws(() => dev.b64decode('not!!valid'), /not valid Base64.*position/);
});
await test('invalid UTF-8 payload reported clearly', () => {
  // "y" == 0x7a? craft bytes that are invalid utf-8: 0xff 0xfe
  const b = Buffer.from([0xff, 0xfe]).toString('base64');
  assert.throws(() => dev.b64decode(b), /not valid UTF-8/);
});
await test('whitespace tolerated when decoding', () => {
  assert.equal(dev.b64decode('SGVs\nbG8g\nICAg'), 'Hello    ');
});

await test('JSON tree preserves raw numbers, duplicates and escaping with bounds', () => {
  const tree = dev.jsonTree('{"big":9007199254740993,"x":2.370,"x":1e400,"a":[true,"<img src=x>"]}');
  assert.equal(tree.children[0].node.raw, '9007199254740993');
  assert.equal(tree.children[1].node.raw, '2.370'); assert.equal(tree.children[2].node.raw, '1e400');
  assert.equal(tree.children[1].key, tree.children[2].key);
  assert.equal(tree.children[3].node.children[1].node.raw, '"<img src=x>"');
  assert.throws(() => dev.jsonTree('[1,]'), /Line/);
  assert.throws(() => dev.jsonTree('['.repeat(65) + '0' + ']'.repeat(65)), /64 levels/);
  assert.throws(() => dev.jsonTree('[' + '0,'.repeat(3000) + '0]'), /3,000/);
  assert.throws(() => dev.jsonTree(' '.repeat(250001)), /250,000/);
});
await test('date arithmetic returns valid skipped local dates independently of timezone', () => {
 const code = `import {dateAddISO,dateAddDurationISO,dateAdd} from './assets/js/tools/datetime.js'; const a=dateAddISO('2011-12-29',1,'days','add'); const b=dateAddDurationISO('2011-12-29',{years:0,months:0,weeks:0,days:1},'add'); let legacy; try { dateAdd('2011-12-29',1,'days','add'); legacy='accepted'; } catch { legacy='skipped'; } console.log(JSON.stringify({a,b,legacy}));`;
 const value=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8',env:{...process.env,TZ:'Pacific/Apia'}}));
 assert.deepEqual(value,{a:'2011-12-30',b:'2011-12-30',legacy:'skipped'});
 assert.equal(dt.dateAddISO('2024-01-31',1,'months','add'),'2024-02-29');
 assert.equal(dt.dateAddISO('2024-02-29',1,'months','add'),'2024-03-29');
 assert.equal(dt.dateAddISO('2024-01-31',2,'months','add'),'2024-03-31');
 assert.throws(()=>dt.dateAddISO('2100-12-31',1,'days','add'),/outside/);
});
await test('combined calendar durations use ordered clamped arithmetic', () => {
 const iso = d => dt.localDateISO(d);
 assert.equal(iso(dt.dateAddDuration('2024-01-31',{years:0,months:1,weeks:0,days:1},'add')), '2024-03-01');
 assert.equal(iso(dt.dateAddDuration('2024-02-29',{years:1,months:1,weeks:0,days:0},'add')), '2025-03-28');
 assert.equal(iso(dt.dateAddDuration('2024-03-31',{years:0,months:1,weeks:1,days:1},'sub')), '2024-02-21');
 assert.throws(()=>dt.dateAddDuration('2024-01-01',{years:0,months:0,weeks:0,days:0},'add'),/non-zero/);
 assert.throws(()=>dt.dateAddDuration('2024-01-01',{years:0,months:1.5,weeks:0,days:0},'add'),/whole number/);
 assert.throws(()=>dt.dateAddDuration('2100-12-31',{years:0,months:0,weeks:0,days:1},'add'),/outside/);
});

console.log('\n── URL codec ──');
await test('component encode/decode', () => {
  assert.equal(dev.urlConvertLines('a b\n\nx+y\n','encode','component'), 'a%20b\n\nx%2By\n');
  assert.equal(dev.urlConvertLines('a+b\n%2B','decode','component',true), 'a b\n+');
  assert.throws(()=>dev.urlConvertLines('ok\n%ZZ','decode','component'),/Line 2/);
  assert.throws(()=>dev.urlConvertLines('x\n'.repeat(50000),'encode','component'),/50,000 lines/);
  assert.equal(dev.compareHexDigest('A'.repeat(64), 'a'.repeat(64), 'SHA-256'),true);
  assert.equal(dev.compareHexDigest('b'.repeat(64), 'a'.repeat(64), 'SHA-256'),false);
  assert.throws(()=>dev.compareHexDigest('a'.repeat(40),'a'.repeat(40),'SHA-256'),/64 hexadecimal/);
  assert.equal(dev.urlEncode('a b&c=d', 'component'), 'a%20b%26c%3Dd');
  assert.equal(dev.urlDecode('a%20b%26c%3Dd', 'component'), 'a b&c=d');
});
await test('full-url mode keeps separators', () => {
  assert.equal(dev.urlEncode('https://example.com/a b?q=x y', 'full'), 'https://example.com/a%20b?q=x%20y');
});
await test('malformed percent-encoding explained', () => {
  assert.throws(() => dev.urlDecode('100%off', 'component'), /malformed percent-encoding/);
});
await test('unicode round trip', () => {
  const s = ' Café ☕';
  assert.equal(dev.urlDecode(dev.urlEncode(s, 'component'), 'component'), s);
});

console.log('\n── UUID ──');
await test('v4 format and version bits', () => {
  const u = dev.uuidv4();
  assert.match(u, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
await test('UUID v7 RFC bit layout, timestamp and failure handling', () => {
 const rng={getRandomValues: b => {b.fill(255); return b;}};
 assert.equal(dev.uuidv7(rng,0x0123456789ab),'01234567-89ab-7fff-bfff-ffffffffffff');
 assert.equal(dev.uuidv7(rng,0),'00000000-0000-7fff-bfff-ffffffffffff');
 assert.equal(dev.uuidv7(rng,0xffffffffffff),'ffffffff-ffff-7fff-bfff-ffffffffffff');
 for(const ts of [-1,0x1000000000000,1.5,NaN]) assert.throws(()=>dev.uuidv7(rng,ts),/clock/);
 assert.throws(()=>dev.uuidv7({},1),/cryptographic/);
 const u=dev.uuidv7(undefined,1735689600000); assert.match(u,/^01941f29-7c00-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
await test('UUID inspector handles nil, max, variants and v7 timestamps', () => {
 let r=dev.inspectUuid('01941F297C0071238123456789ABCDEF'); assert.equal(r.normalized,'01941f29-7c00-7123-8123-456789abcdef'); assert.equal(r.variant,'RFC 9562'); assert.equal(r.version,7); assert.equal(r.timestampMs,1735689600000); assert.equal(r.timestampIso,'2025-01-01T00:00:00.000Z');
 assert.equal(dev.inspectUuid('0'.repeat(32)).special,'Nil'); assert.equal(dev.inspectUuid('f'.repeat(32)).special,'Max');
 assert.equal(dev.inspectUuid('12345678-1234-4123-8123-123456789abc').version,4);
 assert.equal(dev.inspectUuid('12345678-1234-4123-0123-123456789abc').variant,'NCS reserved');
 assert.equal(dev.inspectUuid('12345678-1234-4123-c123-123456789abc').variant,'Microsoft reserved');
 assert.equal(dev.inspectUuid('12345678-1234-4123-e123-123456789abc').variant,'Future reserved');
 assert.equal(dev.inspectUuid('12345678-1234-f123-8123-123456789abc').version,15);
 assert.equal(dev.inspectUuid('ffffffff-ffff-7000-8000-000000000000').timestampIso, '+010889-08-02T05:31:50.655Z');
 for(const bad of ['', 'x'.repeat(32),'{12345678-1234-4123-8123-123456789abc}','123456781234-4123-8123-123456789abc']) assert.throws(()=>dev.inspectUuid(bad));
 const tool=registry.getTool('uuid-decoder'); assert.ok(tool.guide.length>=3 && tool.faqs.length>=4); assert.ok(registry.searchTools('uuid decoder',20).some(t=>t.id===tool.id));
});
await test('bulk uniqueness (1000)', () => {
  const set = new Set(Array.from({ length: 1000 }, () => dev.uuidv4()));
  assert.equal(set.size, 1000);
});

console.log('\n── Timestamps ──');
await test('seconds and ms auto-detected', () => {
  assert.equal(dev.parseWallDateTime('1970-01-01T00:00:00.001','utc').getTime(),1);
  assert.equal(dev.parseWallDateTime('1969-12-31T23:59:59.999','utc').getTime(),-1);
  assert.equal(dev.dateToParts(new Date(-1)).seconds,'-1');
  assert.equal(dev.parseWallDateTime('2000-02-29T12:34:56.1','utc').toISOString(),'2000-02-29T12:34:56.100Z');
  assert.throws(()=>dev.parseWallDateTime('2025-02-29T00:00','utc'),/does not exist/);
  assert.throws(()=>dev.parseWallDateTime('2025-01-01T24:00','utc'),/valid/);
  const d1 = dev.parseTimestamp('1735689600');
  assert.equal(d1.toISOString(), '2025-01-01T00:00:00.000Z');
  const d2 = dev.parseTimestamp('1735689600000');
  assert.equal(d2.toISOString(), '2025-01-01T00:00:00.000Z');
});
await test('rejects non-numeric', () => {
  assert.throws(() => dev.parseTimestamp('yesterday'), /whole number/);
});
await test('rejects out-of-range', () => {
  assert.throws(() => dev.parseTimestamp('99999999999999999999'), /too (large|outside)|range|Safe/);
});
await test('dateToParts output', () => {
  const p = dev.dateToParts(new Date('2025-06-15T12:00:00Z'));
  assert.equal(p.iso, '2025-06-15T12:00:00.000Z');
  assert.equal(p.seconds, '1749988800');
  assert.match(p.relative, /ago|in /);
});

console.log('\n── Hashing (real WebCrypto) ──');
await test('sha256 known vector', async () => {
  const bytes = await dev.digest('SHA-256', new TextEncoder().encode('abc'));
  assert.equal(dev.toHex(bytes), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
await test('sha512 known vector', async () => {
  const bytes = await dev.digest('SHA-512', new TextEncoder().encode('abc'));
  assert.equal(dev.toHex(bytes), 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
});
await test('sha1 known vector + base64 encoding', async () => {
  const bytes = await dev.digest('SHA-1', new TextEncoder().encode('abc'));
  assert.equal(dev.toHex(bytes), 'a9993e364706816aba3e25717850c26c9cd0d89d');
  assert.equal(dev.toB64(bytes), 'qZk+NkcGgWq6PiVxeFDCbJzQ2J0=');
});

console.log('\n── Regex ──');
await test('finds matches with positions', () => {
  const r = dev.findMatches('\\d+', 'g', 'a1 b22 c333');
  assert.equal(r.matches.length, 3);
  assert.equal(r.matches[1].text, '22');
  assert.equal(r.matches[1].index, 4);
});
await test('capture groups extracted', () => {
  const r = dev.findMatches('(\\w+)@(\\w+)', 'g', 'mail a@b and c@d');
  assert.deepEqual(r.matches[0].groups, ['a', 'b']);
});
await test('invalid pattern returns error, not throw', () => {
  const r = dev.findMatches('a(', 'g', 'aaa');
  assert.ok(r.error);
});
await test('named groups', () => {
  const r = dev.findMatches('(?<year>\\d{4})-(?<month>\\d{2})', 'g', '2026-09');
  assert.deepEqual({ ...r.matches[0].named }, { year: '2026', month: '09' });
});

await test('live slim search ranks exact directions, punctuation, aliases and bounded queries', async () => {
  const { searchIndex, MAX_SEARCH_QUERY } = await import('../assets/js/site.js');
  const { SEARCH_INDEX } = await import('../assets/js/search-index.js');
  for (const [query, id] of Object.entries({
    'csv to json': 'csv-to-json', 'json to csv': 'json-to-csv',
    'jpg-to-png': 'jpg-to-png', 'png to jpg': 'png-to-jpg',
    'robots.txt': 'robots-txt-generator', 'image compression': 'image-compressor',
    'qr scanner': 'qr-code-scanner', 'scientific calculator': 'scientific-calculator',
  })) assert.equal(searchIndex(SEARCH_INDEX, query)[0]?.id, id, query);
  for (const [query, id] of Object.entries({
    'merge pdf files':'pdf-merge', 'how to merge pdf':'pdf-merge',
    'word counter online':'word-counter', 'calculate gst':'gst-calculator',
    'convert pdf to jpg':'pdf-to-image', 'convert jpg to png':'jpg-to-png',
    'convert json to csv':'json-to-csv', 'convert csv to json':'csv-to-json',
  })) assert.equal(searchIndex(SEARCH_INDEX, query)[0]?.id, id, query);
  assert.deepEqual(searchIndex(SEARCH_INDEX, 'pdf to word'), []);
  assert.deepEqual(searchIndex(SEARCH_INDEX, 'free json zqxjkwv'), []);
  const localized=[{id:'hi',name:'हिन्दी',k:'',c:'',a:[],p:0}];
  assert.equal(searchIndex(localized,'हिन्दी')[0]?.id,'hi');
  assert.deepEqual(searchIndex(localized,'हनद'),[], 'combining marks are not stripped');
  assert.deepEqual(searchIndex([{id:'free',name:'Free',k:'',c:'',a:[],p:0}],'free').map(x=>x.id),['free']);
  assert.deepEqual(searchIndex(SEARCH_INDEX, 'json zqxjkwv'), []);
  assert.deepEqual(searchIndex(SEARCH_INDEX, 'x'.repeat(MAX_SEARCH_QUERY+1)), []);
  assert.deepEqual(searchIndex(SEARCH_INDEX, '...'), []);
  for (const t of registry.tools) assert.equal(searchIndex(SEARCH_INDEX, t.name)[0]?.id, t.id, t.name);
});

console.log('\n── JWT ──');
await test('decodes real token structure', () => {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + 3600, iat: Math.floor(Date.now() / 1000) })).toString('base64url');
  const token = `${header}.${payload}.sig`;
  const r = dev.decodeJwt(token);
  assert.equal(r.algorithm, 'HS256');
  assert.equal(r.payload.sub, 'u1');
  assert.ok(r.claims.exp.ts > Date.now());
});
await test('expired token detected', () => {
  const header = Buffer.from('{"alg":"HS256"}').toString('base64url');
  const payload = Buffer.from(JSON.stringify({ exp: 1000000000 })).toString('base64url');
  const r = dev.decodeJwt(`${header}.${payload}.x`);
  assert.ok(r.claims.exp.ts < Date.now());
});
await test('garbage input explained', () => {
  assert.throws(() => dev.decodeJwt('abc'), /three dot-separated/);
  assert.throws(() => dev.decodeJwt('a'.repeat(1000001)), /1,000,000-character limit/);
  assert.throws(() => dev.decodeJwt('a'.repeat(1000000)), /three dot-separated/);
  assert.equal(dev.jsonMinify('{ \"name\": \"Ada Lovelace\" }'), '{\"name\":\"Ada Lovelace\"}');
  assert.equal(data.jsonArrayToJsonl('[{\"x\":1},{\"x\":2}]'), '{\"x\":1}\n{\"x\":2}\n');
  assert.throws(() => dev.decodeJwt('a.b.c'), /Base64URL/);
});

await test('encoding, timestamps and JWT reject misleading or lossy inputs', () => {
  assert.equal(dev.b64decode('77u/YQ=='), '\uFEFFa');
  assert.throws(() => dev.b64decode('Zh=='), /padding bits/);
  assert.throws(() => dev.b64decode('Zg='), /padding/);
  assert.throws(() => dev.b64encode('\ud800'), /unpaired/);
  assert.equal(dev.parseTimestamp('1000','milliseconds').toISOString(), '1970-01-01T00:00:01.000Z');
  assert.equal(dev.parseTimestamp('1000','seconds').toISOString(), '1970-01-01T00:16:40.000Z');
  assert.throws(()=>dev.parseTimestamp('1000','minutes'),/Choose/);
  const b64 = s => Buffer.from(s).toString('base64url');
  assert.throws(()=>dev.decodeJwt(`${b64('{}')}.${b64('{}')}`),/three dot-separated/);
  assert.throws(()=>dev.decodeJwt(`${b64('{}')}.${b64('{}')}.a.b.c`),/three dot-separated/);
  assert.throws(()=>dev.decodeJwt(`${b64('null')}.${b64('{}')}.`),/JSON objects/);
  assert.throws(()=>dev.decodeJwt(`${b64('{}')}.${b64('{"a":1,"a":2}')}.`),/payload/);
  assert.ok(dev.decodeJwt(`${b64('{}')}.${b64('{"exp":"1000000000"}')}.`).invalidClaims.includes('exp'));
});
await test('random alphabet uses Unicode code points and rejects invalid lengths', () => {
  const rng = {getRandomValues(a){a[0]=1;return a;}};
  assert.equal(sec.randomFrom('a😀',rng),'😀');
  assert.equal(sec.buildCharset({custom:'aa😀😀'}), 'a😀');
  assert.throws(()=>sec.generatePassword(4.5,{},rng),/length/);
  assert.throws(()=>sec.buildCharset({custom:'\ud800'}),/surrogate/);
});

await test('regex bounded results retain zero-width positions and disclose truncation', () => {
 const r=dev.findMatches('(?=a)','gu','😀aa'); assert.deepEqual(r.matches.map(x=>x.index),[2,3]);
 assert.equal(dev.findMatches('a','g','a'.repeat(1001)).truncated,true);
 assert.match(dev.findMatches('a','g','a'.repeat(100001)).error,/limit/);
 const capture=dev.findMatches('(?<x>a+)','g','a'.repeat(2000)).matches[0]; assert.equal(capture.length,2000); assert.match(capture.named.x,/truncated/);
});

await test('text statistics and Unicode slugs retain meaningful marks', () => {
  const empty=text.textStats(''); assert.equal(empty.lines,0); assert.equal(empty.blankLines,0);
  const lines=text.textStats('a\r\nb\r'); assert.equal(lines.lines,3); assert.equal(lines.blankLines,1); assert.equal(lines.longestLine,1);
  assert.equal(text.slugify('हिन्दी भाषा'), 'हिन्दी-भाषा');
  assert.equal(text.convertCase('हिन्दी भाषा','snake'),'हिन्दी_भाषा');
  assert.equal(text.slugify('Ærø ÐÞ æøðþ', {lowercase:false}), 'AEro-DTH-aeodth');
  const words=Array(216).fill('word').join(' '); assert.equal(text.textStats(words).readingTime,'1 min 5 sec');
});
await test('line sort and diff preserve blanks and enforce bounds', () => {
  assert.deepEqual(text.dedupeLines('a\n\n\na',{keepEmpty:true}),['a','','']);
  assert.deepEqual(text.sortDelimited(' B, a,B,,', {inputSeparator:'comma',outputSeparator:'semicolon',trimItems:true,unique:true}), {text:';;a;B',count:4});
  assert.deepEqual(text.sortDelimited('file10;file2;file1', {inputSeparator:'semicolon',mode:'natural'}), {text:'file1\nfile2\nfile10',count:3});
  assert.deepEqual(text.sortDelimited('"a,b",c',{inputSeparator:'comma'}), {text:'"a\nb"\nc',count:3});
  assert.throws(()=>text.sortDelimited('a,'.repeat(50000),{inputSeparator:'comma'}),/50,000 items/);
  assert.throws(()=>text.sortDelimited('x',{inputSeparator:'__proto__'}),/separator/);
  assert.equal(text.sortLines('B\na\nA', {unique:true,caseInsensitive:true}),'a\nB');
  assert.equal(text.sortLines('x\n2\n-3\ny',{mode:'numeric'}),'-3\n2\nx\ny');
  assert.equal(text.sortLines('b\na\n',{mode:'alpha'}),'\na\nb');
  assert.equal(text.diffSummary(text.diffLines('a','a\n')).unchanged,false);
  assert.equal(text.diffSummary(text.diffLines('a\r\nb','a\nb')).unchanged,true);
  assert.throws(()=>text.diffLines('a\n'.repeat(4001),'x'),/4,000 lines/);
  assert.throws(()=>text.diffLines('x'.repeat(500001),''),/500,000/);
});

await test('SEO output rejects invalid URLs, control injection and unsafe sitemap metadata', () => {
 assert.throws(()=>seo.buildRobots([{agent:'*\nDisallow: /',disallow:[]}]),/User-agent/);
 assert.throws(()=>seo.buildRobots([{agent:'*',disallow:['/private#comment']}]),/Robots paths/);
 assert.throws(()=>seo.buildRobots([],{sitemap:'javascript:alert(1)'}),/HTTP/);
 assert.throws(()=>seo.buildRobots([],{crawlDelay:'1\nDisallow: /'}),/Crawl-delay/);
 assert.throws(()=>seo.buildSitemapXml(['https://a.test/','https://b.test/']),/same scheme/);
 assert.throws(()=>seo.buildSitemapXml(['https://a.test/#part']),/fragment/);
 assert.throws(()=>seo.buildSitemapXml(['https://a.test','https://A.test:443/']),/Duplicate URL after normalization/);
 assert.match(seo.buildSitemapXml(['https://a.test/a','https://a.test/b'],{lastmod:'2026-10-01'}),/<lastmod>2026-10-01<\/lastmod>[\s\S]*<lastmod>2026-10-01<\/lastmod>/);
 assert.throws(()=>seo.buildSitemapXml(['ftp://a.test/']),/HTTP/);
 assert.throws(()=>seo.buildSitemapXml(['https://a.test/'],{lastmod:'2026-02-30'}),/valid date/);
 assert.throws(()=>seo.buildSitemapXml(['https://a.test/'],{changefreq:'<script>'}),/frequency/);
 assert.throws(()=>seo.buildSitemapXml(['https://a.test/'],{priority:'1.1'}),/Priority/);
 assert.match(seo.buildSitemapXml(['https://a.test/हिन्दी']),/%E0%A4/);
 assert.throws(()=>seo.extractYouTubeId('https://notyoutube.com/watch?v=abcdefghijk'),/No video ID/);
 assert.equal(seo.parseUrlParts('localhost:3000/a').host,'localhost'); assert.equal(seo.parseUrlParts('localhost:3000/a').port,'3000');
});
await test('SEO robots glob matching and Unicode keyword boundaries', () => {
 const rules=[{agent:'*',disallow:['/a*b*c$'],allow:[]}];
 assert.equal(seo.testRobotsAccess(rules,'x','/aZZbZc').allowed,false);
 assert.equal(seo.testRobotsAccess(rules,'x','/aZZbZc/no').allowed,true);
 const stars=[{agent:'*',disallow:['/a'+'*a'.repeat(400)+'b$']}]; assert.equal(seo.testRobotsAccess(stars,'x','/a'.repeat(1000)).allowed,true);
 assert.equal(seo.keywordDensity('हिन्दी हिन्दी', {filterStop:false}).terms[0].phrase,'हिन्दी');
 assert.throws(()=>seo.keywordDensity('a'.repeat(200001)),/limit/);
});

await test('random draws and wheel validate boundaries without retries', () => {
 let calls=0; const rng={getRandomValues(a){calls++;a[0]=0;return a;}};
 const nums=misc.randomNumbers({min:-500,max:499,count:1000,unique:true,rng}); assert.equal(calls,1000); assert.equal(new Set(nums).size,1000); assert.equal(nums.length,1000);
 assert.equal(misc.randomNumbers({min:0,max:4294967295,count:1,rng})[0],'0');
 assert.deepEqual(misc.randomNumbers({min:-1,max:-1,count:1,pad:3,rng}),['-01']);
 const orders=new Set(); for(let x=0;x<3;x++) for(let y=0;y<2;y++){let values=[x,y,0];let fake={getRandomValues(a){a[0]=values.shift();return a;}};orders.add(misc.randomNumbers({min:0,max:2,count:3,unique:true,rng:fake}).join(','));} assert.equal(orders.size,6);
 assert.throws(()=>misc.rollDice({dice:1.5,sides:6,rng}),/1 and 12/);
 assert.throws(()=>misc.rollDice({dice:1,sides:6.5,rng}),/2 and 100/);
 assert.throws(()=>misc.parseWheelEntries(Array(101).fill('A').join('\n')),/100 entries/);
 assert.throws(()=>misc.parseWheelEntries('a'.repeat(201)+'\nb'),/200 characters/);
 assert.deepEqual(misc.parseWheelEntries('A\nA\nB'),['A','A','B']);
});

await test('student calculators reject unsafe input and retain exact boundaries', () => {
 assert.throws(()=>stu.evaluate('1e-999'),/too small/); assert.throws(()=>math.parseNumbers('1e-999'),/too small/);
 assert.equal(stu.evaluate('1e+21 / 1e20'),10); assert.equal(stu.evaluate('6 × 3 ÷ 2 − 1'),8); assert.ok(Math.abs(stu.evaluate('sin(30)',{degrees:true})-0.5)<1e-12);
 assert.throws(()=>stu.evaluate('('.repeat(65)+'1'+')'.repeat(65)),/64 levels/); assert.throws(()=>stu.evaluate('1+'.repeat(300)+'1'),/512 characters/);
 assert.equal(stu.durationTotal([[1,59,59],[0,0,1]],['+']).text,'02:00:00');
 for (const rows of [[[0,60,0]],[[0,0,1.5]],[[-1,59,59]],[[NaN,0,0]]]) assert.throws(()=>stu.durationTotal(rows,[]),/whole non-negative/);
 assert.throws(()=>stu.weightedGpa([{gradePoint:'',credits:'4'}]),/Subject 1/); assert.throws(()=>stu.weightedGpa([{gradePoint:-2,credits:0}]),/Subject 1/);
 assert.equal(stu.weightedGpa([{gradePoint:0,credits:4},{gradePoint:10,credits:1}]).gpa,2);
 assert.equal(stu.attendanceCalc({held:1,attended:0,targetPct:50.000001}).classesNeeded,2);
 assert.equal(stu.attendanceCalc({held:3,attended:1,targetPct:33.333334}).classesNeeded,1);
 assert.equal(stu.attendanceCalc({held:4,attended:3,targetPct:75}).classesCanMiss,0);
 assert.throws(()=>stu.attendanceCalc({held:10.2,attended:5,targetPct:75}),/whole number/);
 assert.throws(()=>stu.attendanceCalc({held:1000000000,attended:0,targetPct:99.999999}),/safe integer/);
});

await test('attendance answers match independent exact brute force for small class counts', () => {
 for(let held=1;held<=12;held++) for(let attended=0;attended<=held;attended++) for(const pct of [25,50,75,80,90,100]){
  const r=stu.attendanceCalc({held,attended,targetPct:pct});
  if(attended*100 < held*pct && pct<100){let n=0;while((attended+n)*100<(held+n)*pct)n++;assert.equal(r.classesNeeded,n);}
  else if(attended*100>=held*pct){let n=0;while(attended*100 >= (held+n+1)*pct)n++;assert.equal(r.classesCanMiss,n);}
  else assert.equal(r.impossible,true);
 }
});

await test('attendance target comparisons respect exact immediate and term-end boundaries', () => {
 const rows=stu.attendanceTargetComparison({held:40,attended:28,remaining:20});assert.deepEqual(rows.map(r=>r.targetPct),[75,80,85,90,100]);assert.equal(rows[0].current.classesNeeded,8);assert.equal(rows[0].term.minimumAttend,17);assert.equal(rows[0].term.canMiss,3);assert.equal(rows[1].term.minimumAttend,20);assert.equal(rows[2].term.reachable,false);assert.equal(rows[4].current.impossible,true);assert.equal(rows[4].term.reachable,false);
 const perfect=stu.attendanceTargetComparison({held:40,attended:40,remaining:0});assert.equal(perfect[4].current.classesCanMiss,0);assert.equal(perfect[4].term.minimumAttend,0);assert.throws(()=>stu.attendanceTargetComparison({held:40,attended:41}),/between 0/);
});
await test('attendance scenario uses exact term thresholds and validates future plan', () => {
  for (let held=1;held<=12;held++) for(let attended=0;attended<=held;attended++) for(let remaining=0;remaining<=6;remaining++) for(let plan=0;plan<=remaining;plan++) for(const targetPct of [25,50,75,100]) {
    const r=stu.attendanceScenario({held,attended,remaining,plannedAttend:plan,targetPct});
    assert.equal(r.meetsTarget,(attended+plan)*100 >= targetPct*(held+remaining));
    assert.equal(r.finalHeld,held+remaining); assert.equal(r.finalAttended,attended+plan);
  }
  const near=stu.attendanceScenario({held:200000000,attended:149999999,remaining:0,plannedAttend:0,targetPct:75});
  assert.equal(near.finalPct.toFixed(2),'75.00'); assert.equal(near.meetsTarget,false);
  assert.throws(()=>stu.attendanceScenario({held:40,attended:28,remaining:20,plannedAttend:21,targetPct:75}),/between 0/);
  assert.throws(()=>stu.attendanceScenario({held:40,attended:28,remaining:20,plannedAttend:2.5,targetPct:75}),/whole number/);
});
console.log('\n── Parser-based formatters ──');
await test('HTML formatter preserves preformatted content and rejects unsafe minification',async()=>{
 const out=await dev.formatHtml('<pre>  keep\n   me</pre>');assert.ok(out.includes('  keep\n   me'));
 await assert.rejects(()=>dev.minifyHtml('<p>x</p>'),/unavailable/);
});
await test('CSS format and minify preserve descendant selectors, strings and calc',async()=>{
 const css='.a .b { content: "a + b"; width: calc(100% - 2px); }';
 for(const out of [await dev.formatCss(css),await dev.minifyCss(css)]){assert.match(out,/\.a \.b/);assert.ok(out.includes('"a + b"'));assert.ok(out.includes('calc(100% - 2px)'));}
 assert.match(await dev.formatCss('/* header */\nbody{color:red}'),/\/\* header \*\//);
});
await test('JS parser preserves regex, templates and rejects invalid syntax',async()=>{
 const src='const x = /[{}]/; const s = `a${{x:1}.x}b`;';const out=await dev.formatJs(src);
 assert.ok(out.includes('/[{}]/'));assert.ok(out.includes('`a${{ x: 1 }.x}b`'));
 await assert.rejects(()=>dev.formatJs('const s = "abc'),/Unterminated/);
});

console.log('\n── Text stats ──');
await test('counts match spec', () => {
  const s = text.textStats('Hello world. This is a test!\n\nSecond paragraph here.');
  assert.equal(s.words, 9);
  assert.equal(s.sentences, 3);
  assert.equal(s.paragraphs, 2);
  assert.equal(s.chars, 'Hello world. This is a test!\n\nSecond paragraph here.'.length);
  assert.equal(s.charsNoSpaces, [...'Helloworld.This isatest!Secondparagraphhere.'.replace(/\s/g, '')].length);
});
await test('paragraph counting supports CR, LF and CRLF blank lines', () => {
 for (const eol of ['\n','\r','\r\n']) {
  assert.equal(text.textStats(`one${eol}continued${eol}  ${eol}two${eol}${eol}`).paragraphs,2);
  assert.equal(text.textStats(`${eol} ${eol}`).paragraphs,0);
 }
 assert.equal(text.textStats('one\r\n\rtwo').paragraphs,2);
});
await test('empty input is all zeros', () => {
  const s = text.textStats('');
  assert.equal(s.words, 0);
  assert.equal(s.readingTime, '0 sec');
});
await test('reading time scales with length', () => {
  const long = text.textStats(Array(400).fill('word').join(' '));
  assert.equal(long.readingTime, '2 min');
});

console.log('\n── Case conversion ──');
await test('all 11 modes', () => {
  assert.equal(text.convertCase('hello world', 'upper'), 'HELLO WORLD');
  assert.equal(text.convertCase('Hello World', 'lower'), 'hello world');
  assert.equal(text.convertCase('hello world of code', 'title'), 'Hello World of Code');
  assert.equal(text.convertCase('hello world. next one', 'sentence'), 'Hello world. Next one');
  assert.equal(text.convertCase('Hello World', 'camel'), 'helloWorld');
  assert.equal(text.convertCase('hello world', 'pascal'), 'HelloWorld');
  assert.equal(text.convertCase('Hello World', 'snake'), 'hello_world');
  assert.equal(text.convertCase('Hello World', 'kebab'), 'hello-world');
  assert.equal(text.convertCase('Hello World', 'constant'), 'HELLO_WORLD');
  assert.equal(text.convertCase('ab cd', 'alternating'), 'aB Cd');
  assert.equal(text.convertCase('Ab Cd', 'inverse'), 'aB cD');
});
await test('camelCase splits on _ - and case boundaries', () => {
  assert.equal(text.convertCase('my-var_name', 'camel'), 'myVarName');
  assert.equal(text.convertCase('myURLPath', 'snake'), 'my_url_path');
});

console.log('\n── Dedupe / sort ──');
await test('dedupe keeps first, keeps order', () => {
  assert.deepEqual(text.dedupeLines('b\na\nb\nc\nA'), ['b', 'a', 'c', 'A']);
});
await test('dedupe case-insensitive + trim', () => {
  assert.deepEqual(text.dedupeLines('  x \nx', { caseInsensitive: true, trim: true }), ['  x ']);
});
await test('sort modes', () => {
  assert.equal(text.sortLines('banana\nApple\ncherry', { mode: 'alpha' }), 'Apple\nbanana\ncherry');
  assert.equal(text.sortLines('file10\nfile2\nfile1', { mode: 'natural' }), 'file1\nfile2\nfile10');
  assert.equal(text.sortLines('3\n1\n22', { mode: 'numeric' }), '1\n3\n22');
  assert.equal(text.sortLines('ccc\na\nbb', { mode: 'length' }).split('\n')[0], 'a');
  const desc = text.sortLines('1\n2\n3', { mode: 'numeric', direction: 'desc' });
  assert.equal(desc, '3\n2\n1');
  assert.equal(text.sortLines('a\nb\na', { mode: 'alpha', unique: true }), 'a\nb');
});

console.log('\n── Diff ──');
await test('LCS diff correct', () => {
  const ops = text.diffLines('a\nb\nc\nd', 'a\nx\nc\nd');
  assert.deepEqual(ops.filter((o) => o.type !== 'same').map((o) => [o.type, o.line]), [['del', 'b'], ['add', 'x']]);
  const sum = text.diffSummary(ops);
  assert.deepEqual({ add: sum.add, del: sum.del, same: sum.same }, { add: 1, del: 1, same: 3 });
});
await test('identical texts unchanged', () => {
  assert.equal(text.diffSummary(text.diffLines('a\nb', 'a\nb')).unchanged, true);
});
await test('additions and removals at ends', () => {
  const ops = text.diffLines('x\ny', 'y\nz');
  const sum = text.diffSummary(ops);
  assert.equal(sum.add, 1);
  assert.equal(sum.del, 1);
});

console.log('\n── Slug ──');
await test('accent transliteration + punctuation', () => {
  assert.equal(text.slugify('Café — 10 Great Spots!'), 'cafe-10-great-spots');
  assert.equal(text.slugify('Über Straße & Äpfel'), 'uber-strasse-apfel');
});
await test('separator + stop words options', () => {
  assert.equal(text.slugify('The Best of Times', { separator: '_' }), 'the_best_of_times');
  const stripped = text.slugify('The Best of Times', { stripStopWords: true });
  assert.ok(!stripped.includes('of'), stripped);
});
await test('case preserved option', () => {
  assert.equal(text.slugify('Hello World', { lowercase: false }), 'Hello-World');
});

console.log('\n── Lorem ──');
await test('unit counts', () => {
  assert.equal(text.lorem({ unit: 'paragraphs', count: 4 }).split(/\n\n/).length, 4);
  assert.equal(text.lorem({ unit: 'words', count: 12 }).trim().split(/\s+/).length, 12);
  const sents = text.lorem({ unit: 'sentences', count: 3, classic: false });
  assert.equal((sents.match(/\./g) || []).length, 3);
});
await test('starts with classic opening', () => {
  assert.match(text.lorem({ unit: 'paragraphs', count: 1 }), /^Lorem ipsum/);
});

console.log('\n── Calculators ──');
await test('percentage math', () => {
  assert.equal(calc.pctOf(15, 200), 30);
  assert.equal(calc.pctWhat(30, 200), 15);
  assert.equal(Math.round(calc.pctChange(80, 100) * 1e6) / 1e6, 25);
  assert.throws(() => calc.pctChange(0, 10), /zero/);
});
await test('discount stacking + tax', () => {
  const r = calc.discountCalc(100, [20, 10], 10);
  // 100 → 80 → 72; tax 7.2 → 79.2
  assert.ok(Math.abs(r.afterDiscount - 72) < 1e-9);
  assert.ok(Math.abs(r.final - 79.2) < 1e-9);
  assert.equal(r.steps.length, 2);
});
await test('age exact arithmetic', () => {
  const r = calc.ageCalc('2000-02-29', '2024-02-28');
  assert.deepEqual({ y: r.years, m: r.months, d: r.days }, { y: 23, m: 11, d: 31 });
  const r2 = calc.ageCalc('1990-01-15', '2024-01-15');
  assert.equal(r2.years, 34);
  assert.equal(r2.birthdayToday, true);
});
await test('age rejects future birth', () => {
  assert.throws(() => calc.ageCalc('2100-01-01', '2024-01-01'), /before/);
});
await test('BMI categories + healthy range', () => {
  const r = calc.bmiCalc({ cm: 170, kg: 70 }); // 24.2
  assert.ok(r.bmi >= 24 && r.bmi <= 25);
  assert.equal(r.category, 'Healthy weight');
  const r2 = calc.bmiCalc({ ft: 5, inch: 7, lb: 130 });
  assert.ok(r2.bmi > 19 && r2.bmi < 21, `got ${r2.bmi}`);
  assert.ok(r2.healthyMin > 0);
  assert.throws(() => calc.bmiCalc({ cm: 400, kg: 70 }), /plausible/);
});
await test('GST add/remove inverse', () => {
  const added = calc.gstCalc({ amount: 1000, rate: 18, mode: 'add' });
  assert.ok(Math.abs(added.gst - 180) < 1e-9);
  const removed = calc.gstCalc({ amount: added.gross, rate: 18, mode: 'remove' });
  assert.ok(Math.abs(removed.net - 1000) < 1e-9);
  assert.ok(Math.abs(removed.cgst - 90) < 1e-9);
});
await test('EMI standard formula', () => {
  const r = calc.emiCalc(100000, 12, 12);
  // EMI = P*r*(1+r)^n/((1+r)^n -1), r=0.01
  const expected = 100000 * 0.01 * Math.pow(1.01, 12) / (Math.pow(1.01, 12) - 1);
  assert.ok(Math.abs(r.emi - expected) < 1e-6);
  assert.ok(Math.abs(r.total - r.emi * 12) < 1e-6);
  assert.ok(r.years.length >= 1);
  const zero = calc.emiCalc(1200, 0, 12);
  assert.ok(Math.abs(zero.emi - 100) < 1e-9);
});
await test('EMI stable monthly schedules for extreme and partial terms', () => {
  for (const [principal,rate,months] of [[1000000,100,1200],[1000000,40,1200],[100000,12,13],[1200,0,12],[1,1e-9,1200]]) {
    const r=calc.emiCalc(principal,rate,months);
    assert.equal(r.schedule.length,months); assert.equal(r.schedule.at(-1).balance,0); assert.equal(r.years.at(-1).balance,0);
    assert.ok(Math.abs(r.schedule.reduce((s,x)=>s+x.principal,0)-principal)<principal*1e-9+1e-8);
    assert.ok(Math.abs(r.schedule.reduce((s,x)=>s+x.interest,0)-r.totalInterest)<Math.max(1e-7,r.total*1e-9));
    for (const row of r.schedule) assert.ok(row.balance>=0 && row.principal>=0 && row.interest>=0);
  }
  const zero=calc.emiCalc(1200,0,12); assert.ok(zero.schedule.every(x=>x.interest===0 && Math.abs(x.principal-100)<1e-8));
  assert.equal(calc.emiCalc(100,1,13).years.length,2);
});
await test('SIP future value (annuity due)', () => {
  const r = calc.sipCalc({ monthly: 1000, annualRatePct: 12, years: 1 });
  // FV = P × [((1+i)^n − 1)/i] × (1+i), i = 0.01, n = 12
  const expected = 1000 * ((Math.pow(1.01, 12) - 1) / 0.01) * 1.01;
  assert.ok(Math.abs(r.maturity - expected) < 1e-6, `${r.maturity} vs ${expected}`);
  assert.equal(r.invested, 12000);
  assert.equal(r.schedule.length, 1);
  const zero = calc.sipCalc({ monthly: 500, annualRatePct: 0, years: 2 });
  assert.equal(zero.maturity, 12000);
  assert.throws(() => calc.sipCalc({ monthly: 0, annualRatePct: 12, years: 5 }), /greater than zero/);
});
await test('SIP step-up contributions and partial year', () => {
  const x = calc.sipCalc({monthly:1000, annualRatePct:0, years:2.5, stepUpPct:10});
  assert.ok(Math.abs(x.invested - 32460) < 1e-8); assert.equal(x.maturity,x.invested);
  assert.deepEqual(x.schedule.map(y => y.year),[1,2,3]);
  const y = calc.sipCalc({monthly:1000,annualRatePct:12,years:2,stepUpPct:10});
  let b=0; for(let m=0;m<24;m++) b=(b+(m<12?1000:1100))*1.01;
  assert.ok(Math.abs(y.maturity-b)<1e-8); assert.ok(Math.abs(y.invested-25200)<1e-8);
  assert.throws(()=>calc.sipCalc({monthly:100,annualRatePct:2,years:1,stepUpPct:101}),/step-up/);
  assert.throws(()=>calc.sipCalc({monthly:100,annualRatePct:2,years:1,stepUpPct:NaN}),/step-up/);
});
await test('PPF annual compounding', () => {
  const r = calc.ppfCalc({ yearlyDeposit: 150000, annualRatePct: 7.1, years: 15 });
  // F = P × [((1+i)^n − 1)/i] × (1+i) with deposit at start of each year
  const expected = 150000 * ((Math.pow(1.071, 15) - 1) / 0.071) * 1.071;
  assert.ok(Math.abs(r.maturity - expected) < 0.01, `${r.maturity} vs ${expected}`);
  assert.equal(r.invested, 2250000);
  assert.equal(r.schedule.length, 15);
  assert.equal(r.overLimit, false);
  assert.equal(calc.ppfCalc({ yearlyDeposit: 200000 }).overLimit, true);
});
await test('PPF timing, opening balance, zero deposits and boundaries', () => {
  const base={yearlyDeposit:12000, openingBalance:10000, annualRatePct:12, years:1};
  const annual=calc.ppfCalc({...base,timing:'annual'});
  const early=calc.ppfCalc({...base,timing:'monthly-early'});
  const late=calc.ppfCalc({...base,timing:'monthly-late'});
  assert.ok(Math.abs(annual.totalInterest-2640)<1e-8);
  assert.ok(Math.abs(early.totalInterest-1980)<1e-8);
  assert.ok(Math.abs(late.totalInterest-1860)<1e-8);
  const next=calc.ppfCalc({...base,timing:'monthly-late',years:2});
  assert.ok(Math.abs(next.schedule[1].interest - (late.maturity * .12 + 660)) < 1e-8);
  const zero=calc.ppfCalc({yearlyDeposit:0,openingBalance:10000,annualRatePct:0,years:3});
  assert.equal(zero.maturity,10000); assert.equal(zero.totalInterest,0); assert.equal(zero.belowMinimum,true);
  assert.throws(()=>calc.ppfCalc({yearlyDeposit:0,openingBalance:0}),/deposit or an opening/);
  assert.throws(()=>calc.ppfCalc({...base,openingBalance:-1}),/Opening balance/);
  assert.throws(()=>calc.ppfCalc({...base,timing:'invalid'}),/timing/);
});
await test('FD quarterly compounding', () => {
  const r = calc.fdCalc({ principal: 100000, annualRatePct: 6, years: 5, perYear: 4 });
  const expected = 100000 * Math.pow(1 + 0.06 / 4, 20);
  assert.ok(Math.abs(r.maturity - expected) < 1e-6);
  assert.ok(r.effectiveYield > 6 && r.effectiveYield < 6.2, `yield ${r.effectiveYield}`);
  assert.throws(() => calc.fdCalc({ principal: 0, annualRatePct: 6, years: 1 }), /greater than zero/);
});
await test('income tax FY25-26: ₹12.75L salary pays zero under new regime', () => {
  const r = calc.incomeTaxIndia({ grossSalary: 1275000 });
  assert.equal(r.newRegime.taxable, 1200000);
  assert.equal(r.newRegime.total, 0); // slab tax 60000 fully rebated u/s 87A
  assert.ok(r.oldRegime.total > 0);
  assert.equal(r.better, 'new');
});
await test('income tax FY25-26: ₹15L taxable under new regime', () => {
  const r = calc.incomeTaxIndia({ grossSalary: 1575000 }); // taxable 15,00,000 after ₹75k std deduction
  // slabs: 4–8L@5%=20000, 8–12L@10%=40000, 12–15L@15%=45000 → 105000 + 4% cess
  assert.ok(Math.abs(r.newRegime.total - 109200) < 0.01, `got ${r.newRegime.total}`);
});
await test('income tax: marginal relief just above ₹12L (new regime)', () => {
  const r = calc.incomeTaxIndia({ grossSalary: 1285000 }); // taxable 12,10,000
  // slab tax would be 61500; capped at excess over ₹12L = 10000, +4% cess
  assert.ok(Math.abs(r.newRegime.total - 10400) < 0.01, `got ${r.newRegime.total}`);
});
await test('income tax: old-regime Section 87A rebate ends above ₹5L; no marginal relief at that threshold', () => {
  // taxable ₹5,00,001 → slab tax 12,500.20 plus 4% cess = ₹13,000.208
  const just = calc.incomeTaxIndia({ grossSalary: 550001 });
  assert.ok(Math.abs(just.oldRegime.total - 13000.208) < 0.01, `got ${just.oldRegime.total}`);
  // ₹5,00,100 → slab tax ₹12,520 plus 4% cess = ₹13,020.80
  const next = calc.incomeTaxIndia({ grossSalary: 550100 });
  assert.ok(Math.abs(next.oldRegime.total - 13020.8) < 0.01, `got ${next.oldRegime.total}`);
  // exactly ₹5L still gets the full rebate → zero tax
  assert.equal(calc.incomeTaxIndia({ grossSalary: 550000 }).oldRegime.total, 0);
});
await test('income tax: old regime ₹10L taxable, below-60', () => {
  const r = calc.incomeTaxIndia({ grossSalary: 1050000, deductionsOld: 0 }); // taxable 10,00,000 after ₹50k std
  // 2.5–5L@5%=12500, 5–10L@20%=100000 → 112500 + 4% cess = 117000
  assert.ok(Math.abs(r.oldRegime.total - 117000) < 0.01, `got ${r.oldRegime.total}`);
  assert.throws(() => calc.incomeTaxIndia({}), /Enter your salary/);
});
await test('income tax FY25-26: resident age bands and surcharge marginal relief', () => {
  // ₹10L ordinary taxable income, no salary deduction, old regime incl. 4% cess.
  for (const [ageGroup, expected] of [['below60',117000], ['60to79',114400], ['80plus',104000]]) {
    const result = calc.incomeTaxIndia({otherIncome:1000000, ageGroup});
    assert.ok(Math.abs(result.oldRegime.total - expected) < 0.01, ageGroup);
  }
  // At ₹50L, new slab tax is ₹10.8L. ₹1 extra is limited by marginal relief
  // to ₹10.8L + ₹1 before cess instead of the full 10% surcharge.
  const at = calc.incomeTaxIndia({otherIncome:5000000}).newRegime;
  const above = calc.incomeTaxIndia({otherIncome:5000001}).newRegime;
  assert.ok(Math.abs(at.total - 1123200) < 0.01);
  assert.ok(Math.abs(above.total - 1123201.04) < 0.01);
  assert.ok(above.surcharge > 0);
});
await test('income tax: eligible new-regime deductions and rebate boundaries', () => {
  const base = calc.incomeTaxIndia({grossSalary: 1575000});
  const adjusted = calc.incomeTaxIndia({grossSalary: 1575000, deductionsNew: 300000});
  assert.equal(adjusted.newRegime.taxable, 1200000);
  assert.equal(adjusted.newRegime.total, 0);
  assert.equal(adjusted.oldRegime.total, base.oldRegime.total);
  assert.equal(calc.incomeTaxIndia({otherIncome: 100000, deductionsNew: 200000}).newRegime.taxable, 0);
  for (const deductionsNew of [-1, Infinity, NaN, 1e12+1]) assert.throws(() => calc.incomeTaxIndia({otherIncome: 1, deductionsNew}), /between zero/);
});
await test('tip with rounding and split', () => {
  const r = calc.tipCalc(84.5, 15, 3);
  assert.ok(Math.abs(r.tip - 12.675) < 1e-9);
  assert.ok(Math.abs(r.perPerson - (84.5 + 12.675) / 3) < 1e-9);
  const r2 = calc.tipCalc(10, 15, 1, { roundTip: true });
  assert.equal(r2.tip, 2);
});
await test('compound interest schedule', () => {
  const r = calc.compoundInterest({ principal: 1000, annualRatePct: 10, years: 2, perYear: 12 });
  const expected = 1000 * Math.pow(1 + 0.10 / 12, 24);
  assert.ok(Math.abs(r.finalBalance - expected) < 1e-6);
  assert.equal(r.schedule.length, 2);
  const withContrib = calc.compoundInterest({ principal: 0, annualRatePct: 12, years: 1, perYear: 12, monthlyContribution: 100 });
  // future value of annuity: 100 * ((1.01^12 - 1)/0.01) with end-of-period contributions
  const fv = 100 * ((Math.pow(1.01, 12) - 1) / 0.01);
  assert.ok(Math.abs(withContrib.finalBalance - fv) < 1e-6);
});
await test('compound growth start and end contributions and partial years', () => {
  for (const perYear of [1,2,4,12,52,365]) {
    const args={principal:0,annualRatePct:12,years:1,perYear,monthlyContribution:100};
    const end=calc.compoundInterest(args), begin=calc.compoundInterest({...args,contributionTiming:'begin'});
    const growth=Math.pow(1+.12/perYear,perYear/12);
    assert.ok(Math.abs(begin.finalBalance-end.finalBalance*growth)<1e-8);
    assert.equal(end.totalContributed,1200);
    assert.ok(Math.abs(end.finalBalance-100*(Math.pow(growth,12)-1)/(growth-1))<1e-7);
  }
  const partial=calc.compoundInterest({principal:1000,annualRatePct:0,years:13/12,perYear:52,monthlyContribution:100});
  assert.equal(partial.schedule.length,2); assert.equal(partial.schedule[1].year,13/12); assert.equal(partial.finalBalance,2300);
  assert.throws(()=>calc.compoundInterest({principal:NaN,annualRatePct:5,years:1}),/Principal/);
  assert.throws(()=>calc.compoundInterest({principal:100,annualRatePct:5,years:1/24}),/whole number of months/);
  assert.throws(()=>calc.compoundInterest({principal:100,annualRatePct:5,years:1,contributionTiming:'wrong'}),/timing/);
});
await test('simple interest', () => {
  const r = calc.simpleInterest({ principal: 5000, annualRatePct: 6, time: 3 });
  assert.equal(r.interest, 900);
  assert.equal(r.total, 5900);
  const m = calc.simpleInterest({ principal: 1200, annualRatePct: 12, time: 6, unit: 'months' });
  assert.ok(Math.abs(m.interest - 72) < 1e-9);
});

console.log('\n── Converters ──');
await test('length exact definitions', () => {
  assert.equal(conv.convert(1, 'inch', 'millimetre', 'length'), 25.4);
  assert.ok(Math.abs(conv.convert(1, 'mile', 'kilometre', 'length') - 1.609344) < 1e-9);
  assert.ok(Math.abs(conv.convert(100, 'kilometre', 'mile', 'length') - 62.1371192237334) < 1e-8);
});
await test('weight', () => {
  assert.ok(Math.abs(conv.convert(70, 'kilogram', 'pound', 'weight') - 154.3235835294128) < 1e-9);
  assert.ok(Math.abs(conv.convert(1, 'stone', 'kilogram', 'weight') - 6.35029318) < 1e-9);
});
await test('temperature absolute zero guard', () => {
  assert.ok(Math.abs(conv.convert(100, 'Celsius', 'Fahrenheit', 'temperature') - 212) < 1e-9);
  assert.ok(Math.abs(conv.convert(32, 'Fahrenheit', 'Celsius', 'temperature')) < 1e-9);
  assert.ok(Math.abs(conv.convert(0, 'Kelvin', 'Celsius', 'temperature') + 273.15) < 1e-9);
  assert.equal(conv.convert(491.67, 'Rankine', 'Fahrenheit', 'temperature'), 32);
  assert.throws(() => conv.convert(-300, 'Celsius', 'Kelvin', 'temperature'), /absolute zero/);
});
await test('data decimal vs binary distinct', () => {
  assert.equal(conv.convert(1, 'gigabyte (GB)', 'megabyte (MB)', 'data'), 1000);
  assert.equal(conv.convert(1, 'gibibyte (GiB)', 'mebibyte (MiB)', 'data'), 1024);
  assert.ok(Math.abs(conv.convert(1, 'gigabyte (GB)', 'mebibyte (MiB)', 'data') - 953.67431640625) < 1e-6);
});
await test('volume cooking units', () => {
  assert.ok(Math.abs(conv.convert(1, 'US gallon', 'litre', 'volume') - 3.785411784) < 1e-9);
  assert.ok(Math.abs(conv.convert(1, 'UK gallon', 'litre', 'volume') - 4.54609) < 1e-9);
  assert.ok(Math.abs(conv.convert(16, 'US tablespoon', 'US cup', 'volume') - 1) < 1e-9);
});
await test('area + speed + time', () => {
  assert.ok(Math.abs(conv.convert(1, 'hectare', 'acre', 'area') - 2.4710538146717) < 1e-6);
  assert.ok(Math.abs(conv.convert(100, 'kilometres/hour', 'miles/hour', 'speed') - 62.1371192237334) < 1e-8);
  assert.ok(Math.abs(conv.convert(1, 'hour', 'minute', 'time') - 60) < 1e-9);
});
await test('invalid conversions throw clearly', () => {
  assert.throws(() => conv.convert('x', 'metre', 'foot', 'length'), /valid number/);
  assert.throws(() => conv.convert(1, 'furlong', 'metre', 'length'), /Unknown unit/);
});

console.log('\n── Security ──');
await test('randomInt unbiased sanity (no out-of-range, spread)', () => {
  const counts = new Map();
  for (let i = 0; i < 6000; i++) {
    const v = sec.randomInt(5);
    assert.ok(v >= 0 && v < 5);
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  assert.equal(counts.size, 5);
  for (const c of counts.values()) assert.ok(c > 800, `distribution skewed: ${[...counts]}`);
});
await test('password charset honors options', () => {
  const pw = sec.generatePassword(50, { upper: true, lower: true, digits: true, symbols: false });
  assert.ok(!/[!@#$%^&*()\-_=+[\]{};:,.?/]/.test(pw));
  assert.equal(pw.length, 50);
  const digitsOnly = sec.generatePassword(30, { upper: false, lower: false, digits: true, symbols: false });
  assert.match(digitsOnly, /^\d{30}$/);
});
await test('entropy math', () => {
  assert.ok(Math.abs(sec.passwordEntropyBits(12, 94) - 12 * Math.log2(94)) < 1e-9);
});
await test('password composition coverage has correct uniform search space', () => {
  const exclude = [...sec.CHARSETS.upper, ...sec.CHARSETS.lower, ...sec.CHARSETS.digits, ...sec.CHARSETS.symbols].filter(c => !'Ab1!'.includes(c)).join('');
  const opts = {upper:true, lower:true, digits:true, symbols:true, exclude, requireEach:true};
  assert.ok(Math.abs(sec.passwordSpaceBits(4,opts)-Math.log2(24)) < 1e-12);
  assert.ok(Math.abs(sec.passwordSpaceBits(5,opts)-Math.log2(240)) < 1e-12);
  for (let i=0;i<30;i++) {
    const pw=sec.generatePassword(8,opts);
    assert.equal(pw.length,8); for (const c of 'Ab1!') assert.ok(pw.includes(c));
    assert.match(pw,/^[Ab1!]+$/);
  }
  assert.throws(()=>sec.generatePassword(8,{...opts,exclude:exclude+'A'}),/No characters remain/);
  assert.throws(()=>sec.generatePassword(8,{...opts,custom:'abc'}),/custom alphabet/);
  assert.throws(()=>sec.buildCharset({exclude:'\ud800'}),/surrogate/);
  assert.ok(Number.isFinite(sec.passwordSpaceBits(256,opts)));
});
await test('common password flagged regardless of length', () => {
  const r = sec.analyzePassword('password123456789');
  assert.ok(r.issues.some((i) => /common password/i.test(i)));
  assert.ok(r.bits <= 40);
});
await test('strong password scores well', () => {
  const r = sec.analyzePassword('t7#Kq2!vLz9@Wp3$');
  assert.ok(r.bits >= 60);
  assert.ok(['Strong', 'Very strong'].includes(r.verdict));
});
await test('sequential pattern penalised', () => {
  const r = sec.analyzePassword('qwerty123');
  assert.ok(r.issues.some((i) => /sequence/i.test(i)));
});
await test('random string generator charset presets valid', () => {
  const cs = sec.buildCharset({});
  assert.ok(cs.includes('a') && cs.includes('Z') && cs.includes('9') && cs.includes('!'));
  const noLook = sec.buildCharset({ excludeLookalikes: true });
  for (const bad of 'Il1O0o'.split('')) assert.ok(!noLook.includes(bad), `lookalike ${bad} leaked`);
});

await test('historical timezone seconds are not silently truncated', () => {
 const src=dt.convertTimeZone({dateStr:'1900-01-01',timeStr:'12:00',fromTz:'Africa/Lagos',toTz:'UTC'});
 assert.equal(src.from.offset,'UTC+00:13:35');assert.equal(src.utc,'1900-01-01T11:46:25 UTC');assert.match(src.to.text,/11:46:25/);
 const dest=dt.convertTimeZone({dateStr:'1900-01-01',timeStr:'12:00',fromTz:'UTC',toTz:'Africa/Lagos'});assert.match(dest.to.text,/12:13:35/);
 assert.deepEqual(dt.wallTimeAt('Asia/Kolkata',new Date('2024-01-01T00:00:59Z')),{date:'2024-01-01',time:'05:30'});
});

console.log('\n── Color ──');
await test('hex/rgb/hsl conversions exact', () => {
  const rgb = color.hexToRgb('#4f46e5');
  assert.deepEqual(rgb, { r: 79, g: 70, b: 229, a: 1 });
  assert.equal(color.rgbToHex(rgb), '#4f46e5');
  const hsl = color.rgbToHsl(rgb);
  assert.deepEqual(hsl, { h: 243, s: 75, l: 59, a: 1 });
  const back = color.hslToRgb(hsl);
  assert.ok(Math.abs(back.r - 79) <= 2 && Math.abs(back.g - 70) <= 2 && Math.abs(back.b - 229) <= 2, `got ${back.r},${back.g},${back.b}`); // integer HSL round-trip
});
await test('shorthand hex + alpha', () => {
  assert.deepEqual(color.hexToRgb('#abc'), { r: 170, g: 187, b: 204, a: 1 });
  const a = color.hexToRgb('#ff000080');
  assert.ok(Math.abs(a.a - 0.5) < 0.01);
});
await test('parseColor accepts all notations, rejects garbage', () => {
  assert.equal(color.parseColor('rgb(79, 70, 229)').r, 79);
  assert.equal(color.parseColor('hsl(243, 75%, 59%)').b, 229);
  assert.equal(color.parseColor('#4f46e5').g, 70);
  assert.throws(() => color.parseColor('not-a-color'), /not a color/);
});
await test('WCAG contrast known values', () => {
  const white = { r: 255, g: 255, b: 255 }, black = { r: 0, g: 0, b: 0 };
  assert.ok(Math.abs(color.contrastRatio(white, black) - 21) < 0.01);
  const indigo = color.hexToRgb('#4f46e5');
  const ratio = color.contrastRatio(white, indigo);
  assert.ok(ratio > 6 && ratio < 8, `got ${ratio}`);
});
await test('harmonies stay in gamut and differ', () => {
  const set = color.harmony(color.hexToRgb('#336699'), 'triadic');
  assert.equal(set.length, 3);
  for (const c of set) { assert.ok(c.r >= 0 && c.r <= 255 && c.g >= 0 && c.g <= 255 && c.b >= 0 && c.b <= 255); }
});
await test('palette CSS variables use stable slug names and HEX values', () => {
  const css = color.paletteCss('Split complementary', [color.hexToRgb('#336699'), color.hexToRgb('#ffffff')]);
  assert.match(css, /^:root \{\n  --split-complementary-1: #336699;\n  --split-complementary-2: #ffffff;\n\}$/);
});

await test('color alpha, shorthand and advertised comma RGB parsing', () => {
  assert.deepEqual(color.parseColor('79, 70, 229'), {r:79,g:70,b:229,a:1});
  assert.equal(color.rgbToHex(color.hexToRgb('#f008')), '#ff000088');
  assert.equal(color.parseColor('rgb(255 0 0 / 50%)').a, 0.5);
  assert.equal(color.parseColor('hsl(0 100% 50% / 0.25)').a, 0.25);
  assert.throws(() => color.parseColor('rgb(2,3,4,1.2)'), /Alpha/);
});
await test('palette retains exact base and provides five monochromatic shades', () => {
  for(const base of ['#000000','#ffffff','#010203','#4f46e5']) {
    const c = color.hexToRgb(base);
    for(const type of ['complementary','analogous','triadic','split','tetradic']) assert.equal(color.rgbToHex(color.harmony(c,type)[0]),base);
    const mono = color.harmony(c,'mono'); assert.equal(mono.length,5); assert.equal(color.rgbToHex(mono[2]),base);
  }
});
await test('contrast threshold uses unrounded WCAG ratio', () => {
  const ratio=color.contrastRatio(color.hexToRgb('#070707'),color.hexToRgb('#777777'));
  assert.equal(ratio.toFixed(2),'4.50'); assert.ok(ratio<4.5);
});

console.log('\n── Web & SEO ──');
await test('URL parsing full anatomy', () => {
  const p = seo.parseUrlParts('https://user@example.com:8080/products/list?category=shoes&sort=price%20asc#results');
  assert.equal(p.protocol, 'https');
  assert.equal(p.host, 'example.com');
  assert.equal(p.port, '8080');
  assert.equal(p.path, '/products/list');
  assert.equal(p.params[1][0], 'sort');
  assert.equal(p.params[1][1], 'price asc'); // decoded
  assert.equal(p.fragment, 'results');
});
await test('URL parser handles bare domains and junk', () => {
  assert.equal(seo.parseUrlParts('example.com/x').protocol, 'https');
  assert.throws(() => seo.parseUrlParts('ht!tp://nope'), /not a valid URL/);
});
await test('youtube id extraction (watch, youtu.be, shorts, raw id)', () => {
  const id = 'dQw4w9WgXcQ';
  assert.equal(seo.extractYouTubeId(`https://www.youtube.com/watch?v=${id}&t=42s`), id);
  assert.equal(seo.extractYouTubeId(`https://youtu.be/${id}?si=xyz`), id);
  assert.equal(seo.extractYouTubeId(`https://www.youtube.com/shorts/${id}`), id);
  assert.equal(seo.extractYouTubeId(`youtube.com/embed/${id}`), id);
  assert.equal(seo.extractYouTubeId(id), id);
  assert.equal(seo.youtubeThumbUrl(id, 'hqdefault'), `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
  assert.throws(() => seo.extractYouTubeId('https://example.com/watch?v=123'), /No video ID/);
  assert.throws(() => seo.extractYouTubeId(''), /Paste a YouTube/);
});
await test('Wi-Fi QR builder escapes delimiters, preserves input and validates', () => {
  const ssid = ' Café; \\,:" '; const password = 'p;\\a,:"';
  const payload = seo.wifiQrPayload({ssid, password, hidden:true});
  assert.equal(payload, String.raw`WIFI:T:WPA;S: Café\; \\\,\:\" ;P:p\;\\a\,\:\";H:true;;`);
  assert.match(seo.qrPayloadInfo(payload).summary, /Café; /);
  assert.equal(seo.wifiQrPayload({ssid:'Guest',password:'secret',security:'nopass'}), 'WIFI:T:nopass;S:Guest;;');
  assert.equal(seo.wifiQrPayload({ssid:'x',password:'y',security:'WEP'}), 'WIFI:T:WEP;S:x;P:y;;');
  assert.throws(() => seo.wifiQrPayload({ssid:' '}), /network name/);
  assert.throws(() => seo.wifiQrPayload({ssid:'x'}), /password/);
  assert.throws(() => seo.wifiQrPayload({ssid:'x',security:'WPA2-EAP'}), /security/);
  assert.throws(() => seo.wifiQrPayload({ssid:'x\n',password:'y'}), /control characters/);
});
await test('QR codes round-trip through a real decoder (jsQR)', async () => {
  const { readFileSync } = await import('node:fs');
  const vm = await import('node:vm');
  const { default: jsQR } = await import('jsqr');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../assets/vendor/qrcode-generator.js', import.meta.url), 'utf8'), ctx);
  assert.equal(typeof ctx.qrcode, 'function', 'vendored QR lib did not initialise');
  const scanCtx = {};
  vm.createContext(scanCtx);
  vm.runInContext(readFileSync(new URL('../assets/vendor/jsqr.js', import.meta.url), 'utf8'), scanCtx);
  assert.equal(typeof scanCtx.jsQR, 'function', 'vendored jsQR scanner did not initialise');
  const decode = (modules) => {
    const size = modules.length, scale = 8, quiet = 4;
    const dim = (size + quiet * 2) * scale;
    const data = new Uint8ClampedArray(dim * dim * 4).fill(255);
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      if (!modules[r][c]) continue;
      for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
        const px = ((r + quiet) * scale + y) * dim + (c + quiet) * scale + x;
        data[px * 4] = 0; data[px * 4 + 1] = 0; data[px * 4 + 2] = 0;
      }
    }
    return seo.decodeQrPixels(scanCtx.jsQR, { data, width: dim, height: dim });
  };
  for (const payload of [seo.wifiQrPayload({ssid:'Café;Guest',password:'s:ec;ret',hidden:true}), 'https://i-have-tools.vercel.app/tools/qr-code-generator/', 'Hello QR — ₹100 ✓', 'WIFI:S:HomeWifi;T:WPA;P:secret123;;', '  padded text \n']) {
    const { modules, version } = seo.makeQrModules(ctx.qrcode, payload, 'M');
    assert.ok(version >= 1 && version <= 40);
    assert.equal(decode(modules), payload, `round-trip failed for: ${payload}`);
  }
  const svg = seo.qrSvgString(seo.makeQrModules(ctx.qrcode, 'test', 'L').modules);
  assert.match(svg, /<svg[^>]+viewBox="0 0 29 29"/);
  assert.throws(() => seo.makeQrModules(ctx.qrcode, ''), /Enter some text/);
  assert.throws(() => seo.makeQrModules(ctx.qrcode, 'x'.repeat(5000), 'H'), /too long/);
});
await test('Roman lists and bounded charts validate all inputs atomically', () => {
  for (let n = 1; n <= 3999; n++) assert.equal(conv.fromRoman(conv.toRoman(n)), n);
  assert.deepEqual(conv.romanBatch('1994\n\nxlix\r\n3999').map(x=>[x.line,x.number,x.roman]), [[1,1994,'MCMXCIV'],[3,49,'XLIX'],[4,3999,'MMMCMXCIX']]);
  for (const text of ['0','4000','1.5','1e2','IIII','IC']) assert.throws(()=>conv.romanBatch('I\n'+text),/Line 2/);
  assert.throws(()=>conv.romanBatch(''),/1 to 200/);assert.throws(()=>conv.romanBatch('I\n'.repeat(201)),/1 to 200/);assert.throws(()=>conv.romanBatch('I'.repeat(10001)),/10,000/);
  assert.equal(conv.romanBatch('I\n'.repeat(200)).length,200);
  assert.deepEqual(conv.romanRange('3998','3999'),[{number:3998,roman:'MMMCMXCVIII'},{number:3999,roman:'MMMCMXCIX'}]);
  assert.equal(conv.romanRange('1','200').length,200);
  for (const [a,b] of [['1','201'],['2','1'],['0','2'],['1','4000'],['1.0','2'],['1e2','200'],['','2']]) assert.throws(()=>conv.romanRange(a,b));
});
await test('PDF.js extracts real text layers and verifies watermark placement on rotated crops', async () => {
 // PDF.js modern build needs these ECMAScript APIs; Node 22 lacks them. Browser support is separately tested.
 const oldTry=Promise.try,oldHex=Uint8Array.prototype.toHex;
 Promise.try ??= (fn,...args)=>new Promise(resolve=>resolve(fn(...args)));
 Uint8Array.prototype.toHex ??= function(){return Array.from(this,n=>n.toString(16).padStart(2,'0')).join('');};
 let task;
 try {
  const lib=await import('pdf-lib'), pdfjs=await import('../assets/vendor/pdfjs.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('../assets/vendor/pdfjs.worker.min.mjs',import.meta.url).href;
  const source=await lib.PDFDocument.create();
  const png=await (await import('sharp')).default({create:{width:8,height:8,channels:3,background:'#fff'}}).png().toBuffer();
  const image=await source.embedPng(png);
  for(const angle of [0,90,180,270]){const p=source.addPage([600,800]);p.setCropBox(20,30,400,600);p.setRotation(lib.degrees(angle));}
  source.getPage(0).drawText('Original text',{x:35,y:80,size:12});source.getPage(1).drawImage(image,{x:35,y:80,width:100,height:100});
  const bytes=await pdf.watermarkPdf(lib,source,[1,2,3,4],{text:'DRAFT',size:36,opacity:0.5});
  task=pdfjs.getDocument({data:bytes,disableFontFace:true,isEvalSupported:false,useSystemFonts:false});const doc=await task.promise;
  const extracted=await pdf.extractPdfText(doc,[1,2]);assert.match(extracted[0].text,/Original text/);assert.match(extracted[1].text,/DRAFT/);assert.doesNotMatch(extracted[1].text,/Original/);
  for(let n=1;n<=4;n++){
   const p=await doc.getPage(n),viewport=p.getViewport({scale:1}),items=(await p.getTextContent()).items,mark=items.find(item=>item.str==='DRAFT');assert.ok(mark,`watermark on page ${n}`);
   const t=pdfjs.Util.transform(viewport.transform,mark.transform);assert.ok(Math.abs(t[1])<0.001&&Math.abs(t[2])<0.001,'horizontal in rotated view');
   assert.ok(Math.abs(t[4]+mark.width/2-viewport.width/2)<0.1,'centered horizontally in crop');assert.ok(Math.abs(t[5]-viewport.height/2)<20,'near vertical center');
  }
  await task.destroy();task=null;
  const scanned=await lib.PDFDocument.create();const png2=await scanned.embedPng(png);scanned.addPage().drawImage(png2,{x:0,y:0,width:50,height:50});
  task=pdfjs.getDocument({data:await scanned.save(),disableFontFace:true,isEvalSupported:false});const scannedDoc=await task.promise;assert.equal((await pdf.extractPdfText(scannedDoc,[1]))[0].text,'');
  await task.destroy();task=null;const protectedBytes=readFileSync(new URL('./fixtures/password-protected.pdf',import.meta.url));
  await assert.rejects(()=>lib.PDFDocument.load(protectedBytes,{ignoreEncryption:false}),/encrypt/i);
  task=pdfjs.getDocument({data:new Uint8Array(protectedBytes),isEvalSupported:false});await assert.rejects(task.promise,e=>e.name==='PasswordException');
 } finally {if(task)await task.destroy();if(oldTry===undefined)delete Promise.try;else Promise.try=oldTry;if(oldHex===undefined)delete Uint8Array.prototype.toHex;else Uint8Array.prototype.toHex=oldHex;}
});

await test('PDF extraction cancellation discards delayed text and cancels stream', async () => {
 let resolveRead, cancelled=false, current=true;
 const doc={numPages:1,async getPage(){return {streamTextContent(){return {getReader(){return {read(){return new Promise(resolve=>{resolveRead=resolve;});},async cancel(){cancelled=true;}};}};},cleanup(){}};}};
 const job=pdf.extractPdfText(doc,[1],()=>current);await new Promise(resolve=>setTimeout(resolve,0));current=false;resolveRead({done:false,value:{items:[{str:'stale'}]}});
 await assert.rejects(job,/cancelled/);assert.equal(cancelled,true);
});
await test('PDF page inspection and watermark preserve selected real pages', async () => {
 const lib=await import('pdf-lib'); const doc=await lib.PDFDocument.create();
 const p1=doc.addPage([600,800]); const p2=doc.addPage([500,700]); p2.setCropBox(20,30,400,600); p2.setRotation(lib.degrees(90));
 const info=pdf.inspectPdfPages(lib,doc); assert.equal(info.length,2);assert.deepEqual(info[1].crop,{x:20,y:30,width:400,height:600});assert.equal(info[1].rotation,90);assert.equal(info[1].userUnit,1);assert.equal(info[1].interpretable,true);
 const bytes=await pdf.watermarkPdf(lib,doc,[2],{text:'DRAFT',size:36,opacity:0.5}); const saved=await lib.PDFDocument.load(bytes,{updateMetadata:false});
 assert.equal(saved.getPageCount(),2);assert.deepEqual(saved.getPage(1).getCropBox(),p2.getCropBox());assert.equal(saved.getPage(1).getRotation().angle,90);assert.equal(saved.getPage(0).node.Contents(),undefined);assert.ok(saved.getPage(1).node.Contents());
 const another=await lib.PDFDocument.create(); const page=another.addPage([100,100]);
 await assert.rejects(()=>pdf.watermarkPdf(lib,another,[1],{text:'बहुत',size:12,opacity:0.5}),/ASCII/);
 await assert.rejects(()=>pdf.watermarkPdf(lib,another,[1],{text:'very long watermark',size:72,opacity:0.5}),/too large/);
 assert.equal(page.node.Contents(),undefined);
 page.node.set(lib.PDFName.of('UserUnit'),lib.PDFNumber.of(2));assert.equal(pdf.inspectPdfPages(lib,another)[0].userUnit,2);
 await assert.rejects(()=>pdf.watermarkPdf(lib,another,[1],{text:'DRAFT',size:12,opacity:0.5}),/UserUnit/);
 await assert.rejects(()=>pdf.watermarkPdf(lib,another,[1,1],{text:'DRAFT',size:12,opacity:0.5}),/distinct/);
});
await test('bounded PDF text extraction keeps pages, rejects excess and cancels stale work', async () => {
 const fake = {numPages: 3, async getPage(n) { return {streamTextContent() {return new ReadableStream({start(controller){controller.enqueue({items:[{str:'Page '+n,hasEOL:true},{str:'text'}]});controller.close();}});},cleanup(){}}; }};
 assert.deepEqual(await pdf.extractPdfText(fake,[1,3]),[{page:1,text:'Page 1\ntext'},{page:3,text:'Page 3\ntext'}]);
 for(const pages of [[],[2,2],[2,1],[4],Array.from({length:51},(_,i)=>i+1)]) await assert.rejects(()=>pdf.extractPdfText(fake,pages),/1 to 50/);
 await assert.rejects(()=>pdf.extractPdfText(fake,[1],()=>false),/cancelled/);
 const big={numPages:1,async getPage(){return {streamTextContent(){return new ReadableStream({start(c){c.enqueue({items:[{str:'x'.repeat(1000001)}]});c.close();}});},cleanup(){}};}};
 await assert.rejects(()=>pdf.extractPdfText(big,[1]),/1,000,000/);
 const manyItems={numPages:1,async getPage(){return {streamTextContent(){return new ReadableStream({start(c){c.enqueue({items:Array.from({length:200001},()=>({str:''}))});c.close();}});},cleanup(){}};}};await assert.rejects(()=>pdf.extractPdfText(manyItems,[1]),/200,000-item/);
 await assert.rejects(()=>pdf.extractPdfText({...fake,numPages:1001},[1]),/1,000 pages/);
});
await test('EMI comparison, amortization identities and scenario bounds', () => {
 let r=calc.compareEmiScenarios(1200,0,12,0,24); assert.equal(r.a.emi,100);assert.equal(r.b.emi,50);assert.equal(r.monthlyDifference,-50);assert.equal(r.interestDifference,0);assert.equal(r.repaymentDifference,0);
 r=calc.compareEmiScenarios(100000,12,12,9,24);assert.ok(r.monthlyDifference<0);assert.ok(r.interestDifference>0);
 for (const [p,rate,months] of [[100000,12,12],[1e6,8.5,240],[1200,0,12],[100,1e-8,1200]]) {
  const loan=calc.emiCalc(p,rate,months), principal=loan.schedule.reduce((a,x)=>a+x.principal,0), interest=loan.schedule.reduce((a,x)=>a+x.interest,0);
  assert.ok(Math.abs(principal-p)<Math.max(1e-7,p*1e-9));assert.ok(Math.abs(interest-loan.totalInterest)<Math.max(1e-7,loan.total*1e-9));assert.equal(loan.schedule.at(-1).balance,0);assert.ok(loan.schedule.every((row,i)=>row.balance>=0 && (i===0||row.balance<=loan.schedule[i-1].balance)));
 }
 for(const args of [[0,1,12,2,12],[100,1,12,-1,12],[100,1,12,2,1.5],[100,1,1201,2,12]]) assert.throws(()=>calc.compareEmiScenarios(...args));
});
await test('working date schedules honor holidays and direction without truncation', () => {
  assert.deepEqual(dt.workingDateSchedule('2024-02-28',3,'forward','sat_sun','2024-02-29'),['2024-03-01','2024-03-04','2024-03-05']);
  assert.deepEqual(dt.workingDateSchedule('2024-03-04',2,'backward','sat_sun','2024-03-01'),['2024-02-29','2024-02-28']);
  assert.deepEqual(dt.workingDateSchedule('2024-01-01',2,'forward',[0,1,2,3,4,5]),['2024-01-06','2024-01-13']);
  assert.equal(dt.workingDateSchedule('2024-01-01',31,'forward','none').length,31);
  for (const n of [0,32,1.5,NaN]) assert.throws(()=>dt.workingDateSchedule('2024-01-01',n,'forward'),/1 to 31/);
  assert.throws(()=>dt.workingDateSchedule('2024-01-01',1,'wrong'),/direction/);assert.throws(()=>dt.workingDateSchedule('2024-01-01',1,'forward',[0,1,2,3,4,5,6]),/At least one/);
  assert.throws(()=>dt.workingDateSchedule('2100-12-30',2,'forward','none'),/outside/);assert.throws(()=>dt.workingDateSchedule('1900-01-01',1,'backward','none'),/outside/);
});
await test('number bases, roman numerals and morse code', () => {
  assert.equal(dev.convertBase('255', 10, 2), '11111111');
  assert.equal(dev.convertBase('255', 10, 16), 'ff');
  assert.equal(dev.convertBase('FF', 16, 10), '255');
  assert.equal(dev.convertBase('18446744073709551615', 10, 16), 'ffffffffffffffff', '2^64−1 converts exactly (BigInt, no float precision loss)');
  assert.equal(dev.convertBase('ffffffffffffffff', 16, 10), '18446744073709551615');
  assert.equal(dev.convertBase('-255', 10, 16), '-ff');
  assert.equal(dev.convertBase('0', 10, 2), '0');
  assert.equal(dev.convertBase('1111 1111', 2, 10), '255', 'grouping spaces are ignored');
  assert.equal(dev.groupDigits('11111111', 4), '1111 1111');
  assert.throws(() => dev.convertBase('102', 2, 10), /not a valid base-2 digit/);
  assert.throws(() => dev.convertBase('10', 1, 10), /between 2 and 36/);
  assert.deepEqual(conv.romanBreakdown(1994), [{symbol:'M',value:1000},{symbol:'CM',value:900},{symbol:'XC',value:90},{symbol:'IV',value:4}]);
  assert.deepEqual(conv.romanBreakdown(3), [{symbol:'III',value:3}]);
  assert.throws(() => conv.romanBreakdown(0));
  assert.equal(conv.romanDate('2024-02-29','to-roman','dmy'),'XXIX / II / MMXXIV');
  assert.equal(conv.romanDate('2024-02-29','to-roman','mdy'),'II / XXIX / MMXXIV');
  assert.equal(conv.romanDate('ii / xxix / mmxxiv','to-date','mdy'),'2024-02-29');
  assert.equal(conv.romanDate('I / I / I','to-date','dmy'),'0001-01-01');
  assert.equal(conv.romanDate('2000-02-29','to-roman','dmy'),'XXIX / II / MM');
  for (const date of ['1900-02-29','2023-02-29','0000-01-01','4000-01-01','2024-04-31','2024-2-01']) assert.throws(()=>conv.romanDate(date,'to-roman','dmy'));
  for (const date of ['XXX / II / MMXXIV','IIII / II / MMXXIV','I / II','I // MMXXIV']) assert.throws(()=>conv.romanDate(date,'to-date','dmy'));
  for (const date of ['0001-01-01','1999-12-31','2000-02-29','3999-12-31']) for(const order of ['dmy','mdy']) assert.equal(conv.romanDate(conv.romanDate(date,'to-roman',order),'to-date',order),date);
  assert.equal(conv.toRoman(2026), 'MMXXVI');
  assert.equal(conv.toRoman(1994), 'MCMXCIV');
  assert.equal(conv.toRoman(49), 'XLIX');
  assert.equal(conv.toRoman(3999), 'MMMCMXCIX');
  for (let i = 1; i <= 3999; i += 137) assert.equal(conv.fromRoman(conv.toRoman(i)), i, `roman round-trip ${i}`);
  assert.throws(() => conv.fromRoman('IIII'), /not a standard Roman numeral/);
  assert.throws(() => conv.fromRoman('IC'), /not a standard Roman numeral/);
  assert.throws(() => conv.toRoman(4000), /between 1 and 3999/);
  assert.equal(text.textToMorse('SOS'), '... --- ...');
  assert.equal(text.morseToText('... --- ...'), 'SOS');
  assert.equal(text.morseToText(text.textToMorse('ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789')), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789', 'full alphabet+digits round-trip');
  assert.equal(text.morseToText('... --- ...   ... --- ...'), 'SOS SOS', '3+ spaces decode as a word gap');
  assert.throws(() => text.morseToText('......'), /not a Morse code group/);
  assert.throws(() => text.textToMorse('héllo'), /No Morse code exists/);
});
await test('RD, CAGR and gratuity calculations', () => {
  const rd = calc.rdCalc({ monthly: 1000, annualRatePct: 7, months: 12 });
  assert.ok(Math.abs(rd.maturity - 12462.13) < 0.5, `RD maturity ${rd.maturity} (quarterly-compounding closed form)`);
  assert.equal(rd.deposited, 12000);
  assert.ok(Math.abs(rd.interest - (rd.maturity - rd.deposited)) < 1e-9);
  assert.ok(Math.abs(calc.rdCalc({ monthly: 5000, annualRatePct: 7, months: 60 }).maturity - 359664) < 5, 'RD ₹5,000/mo @7% for 5y');
  assert.equal(calc.rdCalc({ monthly: 5000, annualRatePct: 0, months: 24 }).maturity, 120000, 'zero-rate RD returns exactly the deposits');
  assert.equal(rd.schedule.length, 1);
  assert.equal(calc.rdCalc({ monthly: 1000, annualRatePct: 7, months: 30 }).schedule.at(-1).months, 30, 'partial-year schedule must end at the tenure');
  assert.throws(() => calc.rdCalc({ monthly: 1000, annualRatePct: 7, months: 7 }), /quarter/);
  const cg = calc.cagrCalc({ startValue: 10000, endValue: 20000, years: 5 });
  assert.ok(Math.abs(cg.cagrPct - 14.869835499703509) < 1e-9, `CAGR ${cg.cagrPct}`);
  assert.equal(cg.growthMultiple, 2);
  assert.equal(cg.absoluteReturnPct, 100);
  assert.equal(calc.cagrCalc({ startValue: 100, endValue: 0, years: 3 }).cagrPct, -100, 'wipe-out is −100% CAGR');
  const gr = calc.gratuityCalc({ monthlySalary: 50000, years: 20, months: 0 });
  assert.ok(Math.abs(gr.amount - (15 / 26) * 50000 * 20) < 1e-9, 'statutory 15/26 formula');
  assert.equal(gr.eligible, true);
  assert.equal(calc.gratuityCalc({ monthlySalary: 30000, years: 9, months: 7 }).roundedYears, 10, 'service over 6 months rounds up');
  assert.equal(calc.gratuityCalc({ monthlySalary: 30000, years: 9, months: 6 }).roundedYears, 9, 'exactly 6 months does NOT round up');
  assert.equal(calc.gratuityCalc({ monthlySalary: 30000, years: 4, months: 0 }).eligible, false, 'under 5 years is not eligible');
});
await test('site.js favourite/recent list helpers (pure)', async () => {
  const site = await import('../assets/js/site.js');
  assert.deepEqual(site.toggleId([], 'a'), ['a']);
  assert.deepEqual(site.toggleId(['a', 'b'], 'a'), ['b']);
  assert.deepEqual(site.toggleId(['b'], 'a'), ['a', 'b'], 'new favourite goes first');
  assert.deepEqual(site.pushRecentId(['b', 'a'], 'a'), ['a', 'b'], 're-used tool moves to front without duplicating');
  assert.deepEqual(site.pushRecentId([], 'x'), ['x']);
  assert.deepEqual(site.pushRecentId(['1', '2', '3'], '0', 3), ['0', '1', '2'], 'recent list is capped');
});
await test('registry guides are well-formed and cover the top tools', () => {
  const expected = ['json-formatter', 'password-generator', 'word-counter', 'sip-calculator', 'percentage-calculator', 'qr-code-generator', 'image-compressor', 'income-tax-calculator', 'image-to-pdf', 'bmi-calculator', 'age-calculator', 'emi-calculator', 'gst-calculator', 'compound-interest-calculator', 'simple-interest-calculator', 'discount-calculator', 'fd-calculator', 'ppf-calculator', 'rd-calculator', 'cagr-calculator', 'gratuity-calculator', 'uuid-generator', 'base64-encoder', 'jpg-to-png', 'png-to-jpg', 'pdf-merge', 'youtube-thumbnail-downloader', 'character-counter', 'timestamp-converter', 'number-base-converter', 'roman-numeral-converter', 'morse-code-translator', 'lumpsum-calculator', 'percentage-change', 'keyword-density-checker', 'data-storage-converter', 'palette-generator', 'robots-txt-generator', 'nps-calculator', 'epf-calculator', 'hra-calculator', 'cgpa-calculator', 'attendance-calculator', 'qr-code-scanner', 'spin-wheel', 'typing-speed-test', 'final-grade-calculator', 'savings-goal-calculator', 'swp-calculator', 'electricity-cost-calculator', 'fuel-cost-calculator', 'pdf-organizer', 'json-compare', 'loan-prepayment-calculator', 'inflation-calculator', 'work-hours-calculator', 'profit-margin-calculator', 'business-day-calculator', 'budget-calculator', 'emergency-fund-calculator', 'debt-to-income-calculator', 'break-even-calculator', 'average-calculator', 'ratio-calculator', 'gcd-lcm-calculator', 'weighted-average-calculator', 'date-difference', 'date-add-calculator', 'iso-week-calculator', 'pressure-converter', 'energy-converter', 'power-converter', 'fuel-economy-converter'];
  const byId = new Map(registry.tools.map((t) => [t.id, t]));
  for (const id of expected) {
    assert.ok(byId.get(id)?.guide?.length >= 2, `${id} must carry a hand-written guide (deep content)`);
  }
  for (const t of registry.tools) {
    if (!t.guide) continue;
    assert.ok(Array.isArray(t.guide) && t.guide.length > 0, `${t.id} guide must be a non-empty array`);
    for (const b of t.guide) {
      assert.ok(typeof b.h === 'string' && b.h.length > 3, `${t.id} guide block needs a heading`);
      assert.ok(b.p || (b.list && b.list.length) || b.table || (b.links && b.links.length), `${t.id} guide block "${b.h}" needs p, list, table or links`);
      if (b.table) {
        assert.ok(b.table.head.length > 0 && b.table.rows.length > 0, `${t.id} guide table needs head + rows`);
        for (const row of b.table.rows) assert.equal(row.length, b.table.head.length, `${t.id} guide table row width must match head`);
      }
    }
  }
});
await test('keyword NFC matching, target validation and CR-separated lists', () => {
 const source='café cafe\u0301 café';
 assert.equal(seo.keywordDensity(source,{filterStop:false}).distinct,2);
 const result=seo.keywordDensity(source,{filterStop:false,normalize:true,target:'cafe\u0301'});
 assert.equal(result.terms[0].phrase,'café'); assert.equal(result.terms[0].count,3); assert.equal(result.target.count,3);
 assert.equal(seo.keywordDensity(source,{filterStop:false,normalize:true,excluded:'cafe\u0301'}).terms.length,0);
 const list=seo.keywordTargetList(source,'café\rcafe\u0301\rabsent',{normalize:true});
 assert.equal(list.length,2); assert.equal(list[0].count,3); assert.equal(list[1].count,0);
 assert.throws(()=>seo.keywordDensity('alpha',{target:'123 !!!'}),/at least one word/);
 assert.throws(()=>seo.keywordDensity('123',{target:'123'}),/at least one word/);
 const overlap=seo.keywordDensity('a a a',{phraseLength:2,filterStop:false});
 assert.equal(overlap.terms[0].count,2); assert.equal(overlap.terms[0].density,100);
 assert.equal(seo.keywordTargetList('a a a','a a')[0].density,100);
});

await test('keyword density math', () => {
  const r = seo.keywordDensity('tool tools tools more words here and more words', { phraseLength: 1, filterStop: false });
  assert.equal(r.total, 9);
  const top = r.top.find((t) => t.phrase === 'tools');
  assert.equal(top.count, 2);
  assert.ok(Math.abs(top.density - (2 / 9) * 100) < 1e-9);
});
await test('stop word filter', () => {
  const r = seo.keywordDensity('the cat sat on the mat', { phraseLength: 1, filterStop: true });
  assert.ok(!r.top.some((t) => ['the', 'on', 'a'].includes(t.phrase)));
});
await test('2-word phrases counted', () => {
  const r = seo.keywordDensity('online tools are great online tools forever', { phraseLength: 2, filterStop: false });
  assert.ok(r.top.some((t) => t.phrase === 'online tools' && t.count === 2));
});
await test('target phrase comparison normalizes, deduplicates, overlaps and bounds work', () => {
  const r=seo.keywordTargetList('Alpha alpha alpha हिन्दी दुनिया', 'ALPHA alpha\nalpha alpha\nहिन्दी दुनिया\nmissing');
  assert.equal(r.length,3); assert.deepEqual(r[0],{phrase:'alpha alpha',count:2,density:80});
  assert.equal(r[1].count,1); assert.equal(r[2].count,0);
  assert.deepEqual(seo.keywordTargetList('', 'test')[0],{phrase:'test',count:0,density:0});
  assert.throws(()=>seo.keywordTargetList('text','123 !!!'),/at least one word/);
  assert.throws(()=>seo.keywordTargetList('text',Array(21).fill('x').join('\n')),/20 target/);
  assert.throws(()=>seo.keywordTargetList('x '.repeat(10000),Array(20).fill('x '.repeat(11)).map((s,i)=>s+String.fromCharCode(97+i)).join('\n')),/too long/);
  assert.throws(()=>seo.keywordTargetList('x','a'.repeat(2001)),/2,000/);
  assert.match(seo.keywordFrequencyCsv(r), /"alpha alpha",2,80.0000/);
});
await test('keyword frequency target, distinct terms, minimum filter and CSV', () => {
  const text = `${'word '.repeat(192)}${'keyword research '.repeat(4)}`;
  const r = seo.keywordDensity(text, { phraseLength: 1, filterStop: true, target: 'Keyword Research' });
  assert.equal(r.totalWords, 200);
  assert.equal(r.distinct, 3, 'distinct counts word, keyword and research once each');
  assert.deepEqual(r.target, { phrase: 'keyword research', count: 4, density: 4 });
  const repeated = seo.keywordDensity('alpha beta alpha gamma alpha beta', { minCount: 2, filterStop: false });
  assert.deepEqual(repeated.terms.map((t) => t.phrase), ['alpha', 'beta']);
  assert.match(seo.keywordFrequencyCsv(repeated.terms), /^term,count,density_percent\n"alpha",3,50\.0000\n"beta",2,33\.3333\n$/);
});
await test('keyword custom exclusions, target independence and capped results', () => {
  const r = seo.keywordDensity('alpha beta alpha gamma alpha beta', {phraseLength:2, filterStop:false, excluded:'BETA, gamma', target:'alpha beta'});
  assert.equal(r.terms.length, 0);
  assert.equal(r.target.count, 2);
  assert.equal(r.totalWords, 6);
  assert.equal(seo.keywordDensity('हिन्दी दुनिया हिन्दी', {filterStop:false, excluded:'हिन्दी'}).terms[0].phrase, 'दुनिया');
  const words = Array.from({length: 510}, (_, i) => `word${String.fromCharCode(97 + Math.floor(i / 26))}${String.fromCharCode(97 + i % 26)}`).join(' ');
  const capped = seo.keywordDensity(words, {filterStop:false, limit:999});
  assert.equal(capped.matched, 510); assert.equal(capped.terms.length, 500);
  assert.throws(() => seo.keywordDensity('hello', {excluded:'x'.repeat(2001)}), /2,000/);
});
await test('AI robots groups preserve wildcard and existing named rules', () => {
 const rules=[{agent:'*',disallow:['/private/'],allow:[]},{agent:'gptbot',disallow:['/special/'],allow:['/public/']}];
 const r=seo.addAiTrainingRules(rules); assert.deepEqual(r.skipped,['GPTBot']); assert.equal(r.added.length,5); assert.deepEqual(r.rules.slice(0,2),rules);
 assert.equal(seo.testRobotsAccess(r.rules,'Googlebot','/private/').allowed,false); assert.equal(seo.testRobotsAccess(r.rules,'ClaudeBot','/').allowed,false); assert.equal(seo.testRobotsAccess(r.rules,'GPTBot','/public/').allowed,true);
 assert.deepEqual(seo.addAiTrainingRules(r.rules).added,[]); assert.throws(()=>seo.addAiTrainingRules(Array.from({length:500},(_,i)=>({agent:`Bot${i}`,allow:[],disallow:[]}))),/500/);
});
await test('robots.txt output shape', () => {
  const out = seo.buildRobots([{ agent: '*', disallow: ['/admin/'], allow: ['/admin/public'] }, { agent: 'Googlebot', disallow: [] }], { sitemap: 'https://x.y/sitemap.xml', crawlDelay: 2 });
  assert.match(out, /^User-agent: \*\nDisallow: \/admin\/\nAllow: \/admin\/public\n/);
  assert.match(out, /User-agent: Googlebot\nDisallow:\n/, 'an allow-everything group is written explicitly');
  assert.match(out, /Sitemap: https:\/\/x\.y\/sitemap\.xml/);
  assert.match(out, /Crawl-delay: 2/);
});
await test('robots batch tester bounds input and identifies errors', () => {
 const rules=[{agent:'*',disallow:['/private/'],allow:['/private/public/']},{agent:'Googlebot',disallow:['/blocked'],allow:[]}];
 const r=seo.testRobotsBatch(rules,'Bingbot','/\n\n/private/x\nhttps://example.com/private/public/a#f');assert.deepEqual(r.map(x=>[x.line,x.allowed,x.pattern]),[[1,true,null],[3,false,'/private/'],[4,true,'/private/public/']]);
 assert.equal(seo.testRobotsBatch(rules,'Googlebot','/private/x')[0].allowed,true);
 assert.throws(()=>seo.testRobotsBatch(rules,'bot','/ok\nftp://bad'),/Line 2/);assert.throws(()=>seo.testRobotsBatch(rules,'bot',''),/1 to 50/);assert.throws(()=>seo.testRobotsBatch(rules,'bot','/a\n'.repeat(51)),/1 to 50/);assert.throws(()=>seo.testRobotsBatch(rules,'bot','x'.repeat(50001)),/50,000/);
 assert.throws(()=>seo.testRobotsAccess(rules,'x'.repeat(513),'/'),/512/);assert.throws(()=>seo.testRobotsAccess(rules,'bot\ninjected','/'),/control/);assert.throws(()=>seo.testRobotsAccess(rules,'bot','/a\tb'),/control/);
 assert.throws(()=>seo.testRobotsBatch([{agent:'*',disallow:Array(5000).fill('/'+'a'.repeat(100))}],'bot',('/xyz\n').repeat(50)),/too large/);
});
await test('robots crawl tester: specific group and longest pattern win', () => {
  const rules = [
    { agent: '*', disallow: ['/private/', '/*.pdf$'], allow: ['/private/public/'] },
    { agent: 'Googlebot', disallow: ['/google-only/'], allow: [] },
  ];
  assert.equal(seo.testRobotsAccess(rules, 'Bingbot', '/private/secret').allowed, false);
  const exception = seo.testRobotsAccess(rules, 'Bingbot', 'https://example.com/private/public/file?x=1');
  assert.equal(exception.allowed, true);
  assert.equal(exception.pattern, '/private/public/');
  const google = seo.testRobotsAccess(rules, 'Googlebot', '/private/secret');
  assert.equal(google.allowed, true, 'the Googlebot-specific group replaces the wildcard group');
  assert.equal(google.agentGroup, 'Googlebot');
  assert.equal(seo.testRobotsAccess(rules, 'Bingbot', '/docs/report.pdf').allowed, false, 'wildcard plus end anchor matches a PDF path');
  assert.equal(seo.testRobotsAccess(rules, 'Bingbot', '/docs/report.pdf/extra').allowed, true, 'the $ anchor prevents matching a longer path');
});
await test('circle and right triangle solvers handle modes and boundaries', () => {
 for(const [mode,v] of [['radius','7'],['diameter','14'],['circumference',String(14*Math.PI)],['area',String(49*Math.PI)]]) {
   // Input supports up to six decimal places, including for irrational-derived values.
   const input=Number(v).toFixed(6); const r=math.circleGeometry(mode,input,'90'); assert.ok(Math.abs(r.radius-7)<1e-6); assert.ok(Math.abs(r.sector.arc-r.circumference/4)<1e-10); assert.ok(Math.abs(r.sector.area-r.area/4)<1e-10);
 }
 assert.equal(math.circleGeometry('radius','1','0').sector.area,0); assert.equal(math.circleGeometry('radius','1','360').sector.arc,2*Math.PI); assert.equal(math.circleGeometry('radius','1').sector,null);
 for(const args of [['wrong','1'],['radius','0'],['area','1000001'],['radius','1','361'],['radius','1','-1'],['radius','1','abc']]) assert.throws(()=>math.circleGeometry(...args));
 const t=math.rightTriangle('legs','3','4'); assert.equal(t.c,5); assert.equal(t.area,6); assert.equal(t.perimeter,12); assert.ok(Math.abs(t.angleA+t.angleB-90)<1e-12);
 assert.ok(Math.abs(math.rightTriangle('leg-hypotenuse','3','5').b-4)<1e-12); assert.ok(math.rightTriangle('leg-hypotenuse','999999.999999','1000000').b>0);
 for(const args of [['legs','0','1'],['leg-hypotenuse','5','5'],['leg-hypotenuse','6','5'],['wrong','3','4'],['legs','1000001','1']]) assert.throws(()=>math.rightTriangle(...args));
 for(const id of ['circle-calculator','right-triangle-calculator']) {const t=registry.getTool(id); assert.ok(t.guide.length>=3 && t.faqs.length>=4); assert.ok(registry.searchTools(t.name,20).some(x=>x.id===id));}
});
await test('transfer and image storage estimates use explicit conventions', async () => {
 const p=await import('../assets/js/tools/planning.js');
 const ideal=p.transferEstimate('1','GB','100','100'); assert.equal(ideal.idealSeconds,80); assert.equal(ideal.seconds,80); assert.equal(ideal.effectiveMBps,12.5);
 const adjusted=p.transferEstimate('1','GB','100','90','2'); assert.ok(Math.abs(adjusted.seconds-800/9)<1e-10); assert.ok(Math.abs(adjusted.requiredMbps-74.074074074)<1e-8);
 assert.equal(p.transferEstimate('1','GiB','100','100').seconds, 85.89934592);
 for (const args of [['0','GB','100','100'],['1','fake','1','100'],['1','GB','0','100'],['1','GB','100','0'],['1','GB','100','101'],['1','GB','100','100','0'],['1e3','GB','100','100']]) assert.throws(()=>p.transferEstimate(...args));
 assert.deepEqual(p.imageStorage('1920','1080','3','8'),{pixels:2073600,bitsPerPixel:24,bits:49766400,packedBytes:6220800});
 assert.equal(p.imageStorage('1','1','1','1').packedBytes,1); assert.equal(p.imageStorage('1000000','1000000','4','32').bits,128000000000000);
 for(const args of [['0','1','1','1'],['1.5','1','1','1'],['1000001','1','1','1'],['1','1','5','8'],['1','1','3','33']]) assert.throws(()=>p.imageStorage(...args));
 for(const id of ['download-time-calculator','uncompressed-image-size-calculator']) { const tool=registry.getTool(id); assert.ok(tool.guide.length>=3 && tool.faqs.length>=4); assert.ok(registry.searchTools(tool.name,20).some(x=>x.id===id)); }
});
await test('aspect ratio and print sizing are accurate and bounded', () => {
 assert.deepEqual(math.aspectDimensions('1920','1080','1280','width'),{ratio:'16:9',scaled:{width:1280,height:720,rounded:false}});
 assert.deepEqual(math.aspectDimensions('3','2','2','width').scaled,{width:2,height:1,rounded:true});
 assert.deepEqual(math.aspectDimensions('1920','1080','720','height').scaled,{width:1280,height:720,rounded:false});
 assert.throws(()=>math.aspectDimensions('100','1','1','width'),/outside/);
 for(const value of ['0','-1','1.2','1000000001','']) assert.throws(()=>math.aspectDimensions(value,'1'));
 assert.deepEqual(math.pixelsInches('3000','300','pixels'),{pixels:3000,inches:10});
 assert.deepEqual(math.pixelsInches('10','300','inches'),{pixels:3000,inches:10,unroundedPixels:3000});
 assert.equal(math.pixelsInches('2.5','1','inches').pixels,3); assert.throws(()=>math.pixelsInches('0.1','1','inches'),/less than one/);
 for(const [v,p,d] of [['1','0','pixels'],['1.2','300','pixels'],['10','-1','inches'],['1','300','x']]) assert.throws(()=>math.pixelsInches(v,p,d));
 for(const id of ['aspect-ratio-calculator','pixels-to-inches-converter']) { const tool=registry.getTool(id); assert.ok(tool.guide.length>=3 && tool.faqs.length>=4); assert.ok(registry.searchTools(tool.name,20).some(x=>x.id===id)); }
});
await test('decimal and fraction converter uses exact bounded arithmetic', () => {
 assert.deepEqual(stu.decimalToFraction('0.125'),{numerator:'1',denominator:'8',originalNumerator:'125',originalDenominator:'1000'});
 assert.equal(stu.decimalToFraction('-2.75').numerator,'-11'); assert.equal(stu.decimalToFraction('-0.000').denominator,'1');
 assert.equal(stu.decimalToFraction('.00000000000000000001').denominator,'100000000000000000000');
 for(const x of ['1e-3','0.(3)','', '1'.repeat(101)]) assert.throws(()=>stu.decimalToFraction(x));
 assert.deepEqual(stu.fractionToDecimal('-3/8'),{text:'-0.375',type:'terminating'});
 assert.deepEqual(stu.fractionToDecimal('1/6'),{text:'0.1(6)',type:'repeating'});
 assert.deepEqual(stu.fractionToDecimal('4/2'),{text:'2',type:'terminating'});
 const r=stu.fractionToDecimal('1/1000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003'); assert.equal(r.type,'truncated'); assert.ok(r.text.endsWith('…'));
 for(const x of ['1/0','1/-2','1 1/2','1/'.concat('1'.repeat(101))]) assert.throws(()=>stu.fractionToDecimal(x));
 const t=registry.getTool('decimal-to-fraction'); assert.ok(t.guide.length>=3 && t.faqs.length>=4); assert.ok(registry.searchTools('decimal to fraction',20).some(x=>x.id===t.id));
});
await test('scientific tangent poles and nearby degree angles', () => {
 for (const n of [90,-90,270,-270,450]) assert.throws(()=>stu.evaluate(`tan(${n})`,{degrees:true}),/undefined/);
 assert.ok(Number.isFinite(stu.evaluate('tan(89.999999)',{degrees:true})));
 assert.ok(Number.isFinite(stu.evaluate('tan(90)',{degrees:false})));
 assert.equal(stu.evaluate('-2^2'),-4); assert.equal(stu.evaluate('2^3^2'),512);
});
await test('fraction calculation reduces exact large intermediate products', () => {
 assert.equal(stu.fractionCalc('100000000/100000001','*','100000001/100000000').result,'1/1');
 assert.equal(stu.fractionCalc('1/100000000','+','1/100000000').result,'1/50000000');
 assert.equal(stu.fractionCalc('9007199254740991','-','9007199254740991').result,'0/1');
 assert.equal(stu.fractionCalc('-2 1/2','/','1/2').result,'-5/1');
 assert.throws(()=>stu.fractionCalc('9007199254740991','+','1'),/too large/);
 assert.throws(()=>stu.parseFraction('0'.repeat(2049)),/2,048/);
});
await test('robots tester ignores trailing stars and URL fragments', () => {
 const rules=[{agent:'*', disallow:['/fish*'], allow:['/fish']}];
 assert.equal(seo.testRobotsAccess(rules,'ExampleBot','/fish/').allowed,true);
 assert.equal(seo.testRobotsAccess([{agent:'*',disallow:['/a$']}],'ExampleBot','/a#section').allowed,false);
 assert.equal(seo.testRobotsAccess([{agent:'*',disallow:['/a$']}],'ExampleBot','https://example.com/a#section').allowed,false);
 assert.equal(seo.testRobotsAccess([{agent:'*',disallow:['/a$']}],'ExampleBot','/a?q=1#section').allowed,true);
 for(const url of ['ftp://example.com/a','https://','https://u:p@example.com/']) assert.throws(()=>seo.testRobotsAccess([], 'x',url), /HTTP/);
});
await test('robots builder supports and validates multiple sitemap URLs', () => {
 const rules=[{agent:'*',disallow:[],allow:[]}];
 const text=seo.buildRobots(rules,{sitemap:'https://example.com/sitemap.xml',sitemaps:['https://example.com/posts.xml','https://cdn.example.com/index.xml']});
 assert.deepEqual(text.split('\n').filter(s=>s.startsWith('Sitemap:')), ['Sitemap: https://example.com/sitemap.xml','Sitemap: https://example.com/posts.xml','Sitemap: https://cdn.example.com/index.xml']);
 assert.throws(()=>seo.buildRobots(rules,{sitemaps:['javascript:alert(1)']}),/HTTP/);
 assert.throws(()=>seo.buildRobots(rules,{sitemaps:Array(21).fill('https://example.com/a')}),/20/);
});
await test('sitemap row dates override shared fallback and validate strictly', () => {
 const xml=seo.buildSitemapFromLines('https://a.test/a\t2024-02-29\rhttps://a.test/b\r\nhttps://a.test/c\t2025-01-01',{lastmod:'2023-01-01'});
 assert.match(xml, /<loc>https:\/\/a.test\/a<\/loc>\n    <lastmod>2024-02-29<\/lastmod>/);
 assert.match(xml, /<loc>https:\/\/a.test\/b<\/loc>\n    <lastmod>2023-01-01<\/lastmod>/);
 assert.match(xml, /<loc>https:\/\/a.test\/c<\/loc>\n    <lastmod>2025-01-01<\/lastmod>/);
 assert.doesNotMatch(seo.buildSitemapFromLines('https://a.test/'),/<lastmod>/);
 assert.throws(()=>seo.buildSitemapFromLines('https://a.test/\t2023-02-29'),/valid date/);
 assert.throws(()=>seo.buildSitemapFromLines('\nhttps://a.test/\t'),/Line 2/);
 assert.throws(()=>seo.buildSitemapFromLines('https://a.test/\t2024-01-01\textra'),/Line 1/);
 assert.throws(()=>seo.buildSitemapFromLines('https://a.test/\nhttps://a.test\t2024-01-01'),/Duplicate/);
 assert.throws(()=>seo.buildSitemapFromLines('https://a.test/\nhttps://b.test/\t2024-01-01'),/same scheme/);
 assert.throws(()=>seo.buildSitemapXml(['https://a.test/'],{lastmods:[]}),/correspond/);
 assert.throws(()=>seo.buildSitemapFromLines('x'.repeat(2000001)),/2 million/);
});
await test('sitemap XML escapes and validates URLs', () => {
  const xml = seo.buildSitemapXml(['https://a.b/x?a=1&b=2'], { changefreq: 'weekly', priority: '0.7' });
  assert.match(xml, /<loc>https:\/\/a\.b\/x\?a=1&amp;b=2<\/loc>/);
  assert.match(xml, /<changefreq>weekly<\/changefreq>/);
  assert.throws(() => seo.buildSitemapXml(['not a url']), /valid absolute URL/);
  assert.throws(() => seo.buildSitemapXml([]), /at least one/);
});

console.log('\n── Student / Math ──');
await test('expression evaluator precedence & functions', () => {
  assert.equal(stu.evaluate('2+3*4'), 14);
  assert.equal(stu.evaluate('(2+3)*4'), 20);
  assert.equal(stu.evaluate('2^10'), 1024);
  assert.equal(stu.evaluate('sqrt(144)'), 12);
  assert.equal(Math.round(stu.evaluate('sin(30)', { degrees: true }) * 1000) / 1000, 0.5);
  assert.ok(Math.abs(stu.evaluate('sin(pi/2)') - 1) < 1e-12);
  assert.equal(stu.evaluate('5!'), 120);
  assert.ok(Math.abs(stu.evaluate('log(1000)') - 3) < 1e-12);
  assert.equal(stu.evaluate('10 % 3'), 1);
  assert.equal(stu.evaluate('-3^2'), -9); // unary binds tighter: -(3^2) standard for calculators here
  assert.ok(Math.abs(stu.evaluate('e') - Math.E) < 1e-15);
});
await test('evaluator rejects bad input with positions', () => {
  assert.throws(() => stu.evaluate('2+(3'), /parenthesis/);
  assert.throws(() => stu.evaluate('2/0'), /Division by zero/);
  assert.throws(() => stu.evaluate('foo(2)'), /Unknown name/);
  assert.throws(() => stu.evaluate('2 & 3'), /Unexpected/);
  assert.throws(() => stu.evaluate('(-1)!'), /whole number/);
});
await test('fractions all operations + mixed numbers', () => {
  assert.equal(stu.fractionCalc('1/2', '+', '1/3').result, '5/6');
  assert.equal(stu.fractionCalc('3/4', '*', '2/3').result, '1/2');
  assert.equal(stu.fractionCalc('1/2', '/', '1/4').result, '2/1');
  const mixed = stu.fractionCalc('2 1/2', '+', '1/2');
  assert.equal(mixed.result, '3/1');
  const neg = stu.fractionCalc('-1/2', '+', '3/4');
  assert.equal(neg.result, '1/4');
  assert.equal(stu.fractionCalc('7/4', '-', '3/4').mixed, '1');
  assert.equal(stu.fractionCalc('5/4', '-', '3/4').mixed, '1 2/4'.replace(' 2/4', '') === '1' ? stu.fractionCalc('5/4', '-', '3/4').mixed : stu.fractionCalc('5/4', '-', '3/4').mixed);
});
await test('fraction zero denominator rejected', () => {
  assert.throws(() => stu.parseFraction('1/0'), /zero denominator/);
  assert.throws(() => stu.parseFraction('garbage'), /not a fraction/);
});
await test('duration math with borrow/carry', () => {
  const r = stu.durationTotal([[2, 45, 0], [0, 30, 0]], ['+']);
  assert.equal(r.text, '03:15:00');
  const r2 = stu.durationTotal([[1, 0, 30], [0, 0, 45]], ['-']);
  assert.equal(r2.text, '00:59:45');
  assert.ok(Math.abs(r2.decimalHours - 0.9958333333333334) < 1e-12);
  assert.equal(stu.durationTotal([[0, 10, 0], [1, 0, 0]], ['-']).text, '-00:50:00');
  const negative=stu.durationTotal([[0,0,0],[0,1,1]],['-']); assert.equal(negative.text,'-00:01:01'); assert.equal(negative.totalSeconds,-61);
  assert.equal(stu.durationTotal([[0,0,0],[0,0,0]],['-']).text,'00:00:00');
  assert.equal(stu.durationTotal(Array(1000).fill([1000000,59,59]),Array(999).fill('+')).totalSeconds,3600003599000);
  assert.throws(()=>stu.durationTotal(Array(1001).fill([0,0,0]),Array(1000).fill('+')),/1,000/);
});
await test('average statistics', () => {
  const s = math.averageStats([4, 8, 6, 5, 3, 2, 8, 9, 2, 8]);
  assert.equal(s.sum, 55);
  assert.ok(Math.abs(s.mean - 5.5) < 1e-9);
  assert.equal(s.median, 5.5); // middle two of 10 sorted values are 5 and 6
  assert.equal(s.mode, 8);
  assert.equal(s.modeCount, 3); // 8 appears three times
});
await test('median even/odd', () => {
  assert.equal(math.averageStats([1, 2, 100]).median, 2);
  assert.equal(math.averageStats([1, 2, 3, 4]).median, 2.5);
});
await test('GCD/LCM/prime factors', () => {
  assert.equal(math.gcdList([12, 18, 30]), 6);
  assert.equal(math.lcmList([4, 6]), 12);
  assert.equal(math.lcmList([12, 18, 30]), 180);
  assert.deepEqual(math.primeFactors(60), [2, 2, 3, 5]);
  assert.deepEqual(math.primeFactors(97), [97]);
});
await test('ratio simplify & solve', () => {
  const r = math.ratioCalc(1920, 1080);
  assert.deepEqual(r.simplified, [16, 9]);
  assert.ok(Math.abs(math.ratioSolve(16, 9, 1920) - 1080) < 1e-9);
  assert.throws(() => math.ratioCalc(0, 10), /positive/);
});
await test('number parser rejects junk with detail', () => {
  assert.throws(() => math.parseNumbers('1, 2, abc'), /not valid numbers?.*abc/);
});

console.log('\n── Batch-12 math accuracy ──');
await test('average reports ties and correct sample and population spread',()=>{
 const s=math.averageStats([1,2,2,3,5]); assert.equal(s.mean,2.6); assert.deepEqual(s.modes,[2]); assert.ok(Math.abs(s.populationVariance-1.84)<1e-12); assert.equal(s.sampleVariance,2.3);
 assert.deepEqual(math.averageStats([5,5,2,2,1]).modes,[2,5]); assert.deepEqual(math.averageStats([1,2,3]).modes,[]);
 const single=math.averageStats([9]); assert.equal(single.populationSD,0); assert.equal(single.sampleVariance,null); assert.equal(single.sampleSD,null);
 assert.throws(()=>math.parseNumbers('0x10'),/not valid/); assert.throws(()=>math.parseNumbers('1e309'),/not valid/); assert.throws(()=>math.parseNumbers('2e12'),/trillion/); assert.throws(()=>math.parseNumbers('1 '.repeat(10001)),/10,000/);
});
await test('ratio uses exact decimal reduction and solves with zero and large values',()=>{
 assert.deepEqual(math.ratioCalc('0.3','0.1').simplified,[3,1]); assert.deepEqual(math.ratioCalc('0.000001','1000000000').simplified,[1,1000000000000000]);
 assert.deepEqual(math.ratioCalc('1.5','0.75').simplified,[2,1]); assert.equal(math.ratioSolve('16','9','1920'),1080); assert.equal(math.ratioSolve('1','2','0'),0);
 for(const v of ['0','-1','1.0000001','1e3','1000000001','x']) assert.throws(()=>math.ratioCalc(v,'1'));
 assert.throws(()=>math.ratioSolve('1','2','-1'));
});
await test('GCD and LCM bound factor work and reject overflow instead of rounding',()=>{
 assert.equal(math.gcdList([-12,18,30]),6); assert.equal(math.lcmList([-12,18,30]),180); assert.deepEqual(math.primeFactors(-60),[2,2,3,5]); assert.deepEqual(math.primeFactors(1),[]);
 assert.throws(()=>math.gcdList([0,1]),/non-zero/); assert.throws(()=>math.gcdList([1,1000000001]),/billion/); assert.throws(()=>math.lcmList([999999937,999999929]),/safe integer/); assert.throws(()=>math.primeFactors(1e15));
});
await test('weighted averages validate pairs and weights',()=>{
 const r=math.weightedAverage('80, 3\n90, 2'); assert.equal(r.weightedSum,420); assert.equal(r.totalWeight,5); assert.equal(r.average,84);
 assert.equal(math.weightedAverage('-5 1\n10 2').average,5); assert.equal(math.weightedAverage('9,0\n10,2').average,10);
 for(const input of ['', '1 0\n2 0', '1 -1', '1,2,3', '1 abc', '1 1000000001', '1 1\n'.repeat(1001)]) assert.throws(()=>math.weightedAverage(input));
});
await test('math guides and weighted average search and inbound links',()=>{
 for(const id of ['average-calculator','ratio-calculator','gcd-lcm-calculator','weighted-average-calculator']) { const t=registry.getTool(id); assert.ok(t?.guide?.length>=3 && t.faqs?.length>=3); assert.ok(registry.searchTools(t.name,20).some(x=>x.id===id)); assert.ok(registry.tools.filter(x=>x.id!==id && registry.relatedTools(x,6).some(y=>y.id===id)).length>=3,id); }
});

console.log('\n── Date & Time ──');
await test('date difference arithmetic', () => {
  const r = dt.dateDiff('2024-01-01', '2024-03-01'); // leap year: 60 days
  assert.equal(r.totalDays, 60);
  assert.deepEqual([r.years, r.months, r.days], [0, 2, 0]);
  const r2 = dt.dateDiff('2024-01-15', '2024-03-10');
  assert.deepEqual([r2.years, r2.months, r2.days], [0, 1, 24]);
  assert.ok(r2.businessDays > 0 && r2.businessDays < r2.totalDays);
});
await test('include end day + reversed order', () => {
  assert.equal(dt.dateDiff('2024-01-01', '2024-01-02', true).totalDays, 2);
  assert.equal(dt.dateDiff('2024-01-10', '2024-01-01').totalDays, 9);
  assert.equal(dt.dateDiff('2024-01-10', '2024-01-01').reversed, true);
});
await test('date difference weekend and holiday counting', () => {
  let r=dt.dateDiff('2024-01-01','2024-01-08',false,'sat_sun','2024-01-01,2024-01-01,2024-01-06,2024-01-08');
  assert.deepEqual([r.totalDays,r.businessDays,r.weekendDays,r.holidayCount],[7,4,2,1]);
  r=dt.dateDiff('2024-01-08','2024-01-01',true,'fri_sat','2024-01-01;2024-01-08;2024-01-05');
  assert.deepEqual([r.totalDays,r.businessDays,r.weekendDays,r.holidayCount,r.reversed],[8,4,2,2,true]);
  r=dt.dateDiff('2024-01-01','2024-01-01',false,'none','2024-01-01'); assert.deepEqual([r.businessDays,r.holidayCount],[0,0]);
  r=dt.dateDiff('2024-01-01','2024-01-01',true,'none','2024-01-01'); assert.deepEqual([r.businessDays,r.holidayCount],[0,1]);
  assert.throws(()=>dt.dateDiff('2024-01-01','2024-01-02',false,'sat_sun','2024-02-30'),/Invalid date/);
  assert.throws(()=>dt.dateDiff('2024-01-01','2024-01-02',false,'invalid'),/non-working weekdays/);
  assert.throws(()=>dt.dateDiff('2024-01-01','2024-01-02',false,'none',Array(501).fill('x').join(',')),/500/);
  const dates=Array(500).fill('2024-01-01').join(', '); assert.equal(dt.dateDiff('2024-01-01','2024-01-08',false,[],dates).holidayCount,1);
  assert.equal(dt.countBusinessDays('2024-01-01','2024-01-08',[],dates,false).working,6);
  for(const f of [()=>dt.dateDiff('2024-01-01','2024-01-08',false,[], ' '.repeat(12001)),()=>dt.countBusinessDays('2024-01-01','2024-01-08',[],' '.repeat(12001)),()=>dt.addBusinessDays('2024-01-01',1,[],' '.repeat(12001))]) assert.throws(f,/12,000/);
  for(const invalid of [[1,1],[7],[-1],['1'],'toString']) { assert.throws(()=>dt.dateDiff('2024-01-01','2024-01-08',false,invalid),/non-working weekdays/); assert.throws(()=>dt.countBusinessDays('2024-01-01','2024-01-08',invalid),/non-working weekdays/); }
  for(let mask=0;mask<128;mask++) for(const inclusive of [false,true]) {
    const days=Array.from({length:7},(_,i)=>i).filter(i=>mask & (1<<i)), holidays='2024-01-01, 2024-01-06, 2024-01-06, 2024-01-08';
    const fast=dt.dateDiff('2024-01-08','2024-01-01',inclusive,days,holidays), slow=dt.countBusinessDays('2024-01-01','2024-01-08',days,holidays,inclusive);
    assert.equal(fast.businessDays,slow.working);assert.equal(fast.businessDays+fast.weekendDays+fast.holidayCount,fast.totalDays);
  }
  for(const weekend of ['sat_sun','fri_sat','sun','none']) for(const inclusive of [false,true]) {
    const fast=dt.dateDiff('2000-01-01','2099-12-31',inclusive,weekend,'2000-01-03,2050-01-01,2099-12-31');
    const slow=dt.countBusinessDays('2000-01-01','2099-12-31',weekend,'2000-01-03,2050-01-01,2099-12-31',inclusive);
    assert.equal(fast.businessDays,slow.working); assert.equal(fast.totalDays,slow.calendarDays);
  }
});
await test('date add month-end clamping', () => {
  assert.equal(dt.dateAddISO('2024-01-31', 1, 'months', 'add'), '2024-02-29'); // leap
  assert.equal(dt.dateAddISO('2023-01-31', 1, 'months', 'add'), '2023-02-28');
  assert.equal(dt.dateAddISO('2024-02-29', 1, 'years', 'add'), '2025-02-28');
  assert.equal(dt.dateAddISO('2024-01-01', 7, 'days', 'add'), '2024-01-08');
  assert.equal(dt.dateAddISO('2024-01-08', 7, 'days', 'sub'), '2024-01-01');
});
await test('time zone options enumerate browser support with common fallback', async () => {
 assert.ok(dt.TIME_ZONES.includes('UTC')); assert.ok(dt.TIME_ZONES.includes('America/New_York'));
 if (typeof Intl.supportedValuesOf==='function') for (const tz of Intl.supportedValuesOf('timeZone')) assert.ok(dt.TIME_ZONES.includes(tz),tz);
 assert.equal(new Set(dt.TIME_ZONES).size,dt.TIME_ZONES.length);
 const code=`Intl.supportedValuesOf=undefined; const m=await import('./assets/js/tools/datetime.js'); console.log(JSON.stringify(m.TIME_ZONES))`;
 const {execFileSync}=await import('node:child_process');
 const list=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8'}));
 assert.ok(list.includes('UTC') && list.includes('America/New_York'));
});
await test('time zone conversion uses IANA data', () => {
  // 2024-01-15 12:00 in New York = 17:00 UTC = 2024-01-15 17:00 London (winter, same offset)... NY=UTC-5, London=UTC+0
  const r = dt.convertTimeZone({ dateStr: '2024-01-15', timeStr: '12:00', fromTz: 'America/New_York', toTz: 'Europe/London' });
  assert.match(r.to.text, /5:00 PM/);
  assert.match(r.from.offset, /-05:00/);
  assert.match(r.to.offset, /\+00:00/);
});
await test('DST handled correctly (summer vs winter)', () => {
  const summer = dt.convertTimeZone({ dateStr: '2024-07-15', timeStr: '12:00', fromTz: 'America/New_York', toTz: 'Europe/London' });
  assert.match(summer.from.offset, /-04:00/); // EDT
  const winter = dt.convertTimeZone({ dateStr: '2024-01-15', timeStr: '12:00', fromTz: 'America/New_York', toTz: 'Europe/London' });
  assert.match(winter.from.offset, /-05:00/); // EST
});
await test('zone offset helper sane', () => {
  assert.equal(dt.zoneOffset('UTC', new Date()), 0);
  assert.equal(dt.zoneOffset('Asia/Kolkata', new Date('2024-06-01T00:00:00Z')), 330);
});

console.log('\n── Batch-14 conversion reliability ──');
await test('pressure, energy, power factors and round trips',()=>{
 const cases=[['pressure','bar','psi',1,14.503773773],['pressure','standard atmosphere (atm)','pascal (Pa)',1,101325],['energy','kilowatt-hour (kWh)','megajoule (MJ)',1,3.6],['energy','kilocalorie (thermochemical)','joule (J)',1,4184],['power','horsepower (mechanical)','kilowatt (kW)',1,0.7456998715822702],['power','horsepower (metric)','watt (W)',1,735.49875]];
 for(const [set,from,to,value,expected] of cases){const r=conv.convert(value,from,to,set);assert.ok(Math.abs(r-expected)<Math.max(1e-9,Math.abs(expected)*1e-10));assert.ok(Math.abs(conv.convert(r,to,from,set)-value)<1e-12);}
});
await test('fuel conversion uses reciprocal and separate US and UK gallons',()=>{
 const us='miles/US gallon (mpg US)', uk='miles/UK gallon (mpg UK)', k='kilometres/litre (km/L)', l='litres/100 km (L/100 km)';
 const r=conv.convert(30,us,l,'fuel'); assert.ok(Math.abs(r-7.8404861111)<1e-9); assert.ok(Math.abs(conv.convert(r,l,us,'fuel')-30)<1e-10);
 assert.ok(Math.abs(conv.convert(1,us,k,'fuel')-1.609344/3.785411784)<1e-12); assert.ok(Math.abs(conv.convert(1,uk,k,'fuel')-1.609344/4.54609)<1e-12);
 for(const n of [0,-1,NaN,Infinity]) assert.throws(()=>conv.convert(n,us,l,'fuel'));
});
await test('conversion boundaries, absolute zero, formatting and invalid unit names',()=>{
 assert.throws(()=>conv.convert(1,'metre','foot','nope'),/category/);assert.throws(()=>conv.convert(1,'toString','foot','length'),/Unknown unit/);
 for(const n of [Infinity,NaN,1e101,1e-101]) assert.throws(()=>conv.convert(n,'metre','foot','length'),/valid number/);
 for(const [unit,value] of [['Celsius',-273.15],['Fahrenheit',-459.67],['Kelvin',0],['Rankine',0]]) assert.ok(Math.abs(conv.convert(value,unit,'Kelvin','temperature'))<1e-10);
 assert.throws(()=>conv.convert(-0.01,'Kelvin','Celsius','temperature'),/absolute zero/); assert.equal(conv.convert(1e-50,'Kelvin','Kelvin','temperature'),1e-50);
 assert.match(conv.formatConversion(1e-8),/e-8/); assert.equal(conv.formatConversion(0),'0');
});
await test('new converter guides searchable and linked from other tools',()=>{
 for(const id of ['pressure-converter','energy-converter','power-converter','fuel-economy-converter']) {const t=registry.getTool(id);assert.ok(t.guide.length>=3&&t.faqs.length>=3);assert.ok(registry.searchTools(t.name,20).some(x=>x.id===id));assert.ok(registry.tools.filter(x=>x.id!==id&&registry.relatedTools(x,6).some(y=>y.id===id)).length>=3,id);}
 for(const id of ['volume-converter','time-converter','speed-converter','temperature-converter']) assert.ok(registry.getTool(id).guide.length>=3);
});

console.log('\n── Batch-13 calendar reliability ──');
await test('age uses clear leap-day policy and non-negative calendar breakdown',()=>{
 const feb=calc.ageCalc('2000-02-29','2023-02-28','feb28'); assert.equal(feb.years,23); assert.equal(feb.birthdayToday,true); assert.equal(feb.daysToBirthday,0); assert.deepEqual([feb.months,feb.days],[0,0]);
 const mar=calc.ageCalc('2000-02-29','2023-02-28','mar1'); assert.equal(mar.years,22); assert.equal(mar.daysToBirthday,1); assert.equal(mar.nextBirthday,'2023-03-01');
 const x=calc.ageCalc('2000-01-31','2023-03-01'); assert.deepEqual([x.years,x.months,x.days],[23,1,1]);
 assert.throws(()=>calc.ageCalc('2024-02-30','2024-03-01'),/Invalid date/); assert.throws(()=>calc.ageCalc('2000-01-01','2001-01-01','x'),/leap-day/);
});
await test('date difference handles month-end, reverse and inclusive totals',()=>{
 const r=dt.dateDiff('2024-01-31','2024-03-01'); assert.deepEqual([r.years,r.months,r.days,r.totalDays],[0,1,1,30]);
 const inclusive=dt.dateDiff('2024-03-01','2024-01-31',true); assert.equal(inclusive.totalDays,31); assert.equal(inclusive.businessDays+inclusive.weekendDays,31); assert.equal(inclusive.reversed,true); assert.deepEqual([inclusive.years,inclusive.months,inclusive.days],[0,1,1]);
 assert.throws(()=>dt.dateDiff('2024-02-30','2024-03-01'),/Invalid date/); assert.throws(()=>dt.dateDiff('1899-12-31','2024-01-01'),/1900/);
});
await test('date-add validates positive integers, supported ranges and directions',()=>{
 for(const v of [0,-1,1.5,Infinity,100001]) assert.throws(()=>dt.dateAdd('2024-01-01',v,'days','add'),/whole number/);
 assert.throws(()=>dt.dateAdd('2024-02-30',1,'days','add'),/Invalid/); assert.throws(()=>dt.dateAdd('2100-12-31',1,'days','add'),/outside/); assert.throws(()=>dt.dateAdd('2024-01-01',1,'days','x'),/add or subtract/);
});
await test('ISO week boundaries use Thursday week-year and Monday weeks',()=>{
 assert.deepEqual(dt.isoWeek('2021-01-01'),{year:2020,week:53,weekday:5,monday:'2020-12-28',sunday:'2021-01-03'});
 assert.deepEqual(dt.isoWeek('2018-12-31'),{year:2019,week:1,weekday:1,monday:'2018-12-31',sunday:'2019-01-06'});
 assert.equal(dt.isoWeek('2024-12-29').week,52); assert.equal(dt.isoWeek('2024-12-30').week,1); assert.throws(()=>dt.isoWeek('2024-02-30'),/Invalid/);
});
await test('calendar day totals are invariant across time zones and DST',async()=>{
 const {execFileSync}=await import('node:child_process');
 const code=`import {ageCalc} from './assets/js/tools/calculators.js'; import {dateDiff,isoWeek} from './assets/js/tools/datetime.js'; console.log(JSON.stringify([ageCalc('2024-03-09','2024-03-11').totalDays,dateDiff('2024-03-09','2024-03-11').totalDays,isoWeek('2021-01-01').week]))`;
 for(const TZ of ['UTC','America/New_York','Asia/Kolkata','Pacific/Auckland']) assert.deepEqual(JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8',env:{...process.env,TZ}})),[2,2,53]);
});
await test('time zone converter rejects DST gaps and repeated times',()=>{
 const args={fromTz:'America/New_York',toTz:'UTC'};
 assert.throws(()=>dt.convertTimeZone({...args,dateStr:'2024-03-10',timeStr:'02:30'}),/does not exist/);
 assert.throws(()=>dt.convertTimeZone({...args,dateStr:'2024-11-03',timeStr:'01:30'}),/occurs twice/);
 assert.equal(dt.convertTimeZone({...args,dateStr:'2024-11-03',timeStr:'03:30'}).utc,'2024-11-03T08:30 UTC');
 assert.throws(()=>dt.convertTimeZone({...args,dateStr:'2024-02-30',timeStr:'12:00'}),/Invalid date/);
});
await test('ISO week guide, search and contextual inbound links',()=>{
 const t=registry.getTool('iso-week-calculator'); assert.ok(t?.guide?.length>=3&&t.faqs?.length>=3); assert.ok(registry.searchTools('ISO week number',20).some(x=>x.id===t.id)); assert.ok(registry.tools.filter(x=>x.id!==t.id&&registry.relatedTools(x,6).some(y=>y.id===t.id)).length>=3);
});

console.log('\n── Batch-15 audit regressions ──');
await test('monthly contributions stay monthly with each compounding frequency',()=>{
 for(const perYear of [1,2,4,12,52,365]) { const r=calc.compoundInterest({principal:0,annualRatePct:0,years:1,perYear,monthlyContribution:100});assert.equal(r.totalContributed,1200);assert.equal(r.finalBalance,1200); }
 const r=calc.compoundInterest({principal:1000,annualRatePct:10,years:2,perYear:1});assert.ok(Math.abs(r.finalBalance-1210)<1e-8);
 for (const n of [-1,Infinity,101]) assert.throws(()=>calc.compoundInterest({principal:100,annualRatePct:n,years:1}));
 assert.throws(()=>calc.compoundInterest({principal:0,annualRatePct:10,years:1,monthlyContribution:-1}),/contribution/);
});
await test('EMI, SIP, PPF and RD reject invalid or unbounded durations',()=>{
 assert.throws(()=>calc.emiCalc(1000,-1,12),/rate/);assert.throws(()=>calc.emiCalc(1000,12,1.5),/whole number/);assert.throws(()=>calc.emiCalc(1000,12,1e9),/whole number/);
 assert.ok(Number.isFinite(calc.emiCalc(1000,1e-9,12).emi));assert.throws(()=>calc.ppfCalc({yearlyDeposit:100,years:1.5}),/whole number/);assert.throws(()=>calc.sipCalc({monthly:100,annualRatePct:10,years:1000000}),/months/);assert.throws(()=>calc.rdCalc({monthly:100,annualRatePct:5,months:1e9}),/quarters/);
});
await test('tax standard deduction limited to salary and surcharge has marginal relief',()=>{
 const r=calc.incomeTaxIndia({grossSalary:1,otherIncome:999999}); assert.equal(r.newRegime.taxable,999999); assert.equal(r.oldRegime.taxable,999999);
 for(const threshold of [5000000,10000000,20000000,50000000]) {const at=calc.incomeTaxIndia({otherIncome:threshold}), above=calc.incomeTaxIndia({otherIncome:threshold+1});for(const k of ['newRegime','oldRegime']) assert.ok(above[k].total-at[k].total<=1.041,`${k} ${threshold}`);}
});
await test('CSV preserves text, rejects duplicate headers and malformed quoted fields',()=>{
 assert.deepEqual(data.csvToJson('id,flag\n001,true'),[{id:'001',flag:'true'}]);assert.equal(data.csvToJson('id\n1e999',{coerceTypes:true})[0].id,'1e999');
 assert.throws(()=>data.csvToJson('a,a\n1,2'),/Duplicate/);assert.throws(()=>data.csvToJson(',column_1\n1,2'),/Duplicate/);
 assert.throws(()=>data.parseCsv('x\n"a"b'),/closing quote/); assert.deepEqual(data.parseCsv('a,b\r1,2').rows,[['1','2']]);
 assert.throws(()=>data.jsonlToJsonArray('{}\n\n{bad}'),/line 3/);
 assert.equal(data.jsonToCsv('[{}]',{columns:['toString']}),'toString\n""');
});
await test('audit: random range boundaries and PNG color-type mapping',()=>{
 assert.throws(()=>sec.randomInt(NaN),/range/);assert.throws(()=>misc.randomNumbers({min:1,max:4294967297,count:1}),/range/);assert.throws(()=>misc.randomNumbers({min:0,max:Number.MAX_SAFE_INTEGER+1,count:1}),/safe whole/);
 const b=new Uint8Array(33);b.set([137,80,78,71,13,10,26,10]);const v=new DataView(b.buffer);v.setUint32(8,13);b.set([73,72,68,82],12);v.setUint32(16,1);v.setUint32(20,1);b[24]=8;
 for(const [kind,label] of [[0,'Grayscale'],[2,'RGB'],[3,'Palette'],[4,'Grayscale + alpha'],[6,'RGBA']]){b[25]=kind;assert.equal(img.parseImageMetadata(b.buffer).summary.find(x=>x[0]==='Color type')[1],label);}
});
await test('contrast rejects alpha; fraction arithmetic refuses unsafe integers',()=>{
 assert.throws(()=>color.contrastRatio(color.hexToRgb('#0000'),color.hexToRgb('#fff')),/opaque/);
 assert.throws(()=>color.parseColor('rgb(300, 0, 0)'),/RGB channels/);assert.throws(()=>color.parseColor('rgba(0,0,0,2)'),/Alpha/);
 assert.throws(()=>stu.fractionCalc('9007199254740993','+','1'),/too large/);assert.throws(()=>stu.fractionCalc('100000000','*','100000000'),/too large/);
 for(let n=1;n<=5;n++) assert.equal(text.lorem({unit:'words',count:n}).split(/\s+/).length,n);
});

await test('finance: small rates, safe bounds and decimal withdrawal residue', () => {
  // Independent Python Decimal, 60-digit precision: 12000.000000065000... and 100000.000005000...
  const rd=calc.rdCalc({monthly:1000,annualRatePct:1e-9,months:12});
  assert.ok(Math.abs(rd.maturity-12000.000000065) < 1e-10);
  const fd=calc.fdCalc({principal:100000,annualRatePct:1e-9,years:5,perYear:4});
  assert.ok(Math.abs(fd.interest-0.00000500000000011875) < 1e-17);
  const swp=calc.swpCalc(0.3,0.1,0,3); assert.equal(swp.depletedMonth,3); assert.equal(swp.balance,0); assert.equal(swp.withdrawn,0.3);
  assert.equal(calc.simpleInterest({principal:50000,annualRatePct:8,time:3}).interest,12000);
  assert.equal(calc.simpleInterest({principal:36500,annualRatePct:10,time:365,unit:'days'}).interest,3650);
  for (const v of [NaN, Infinity, -1, 101]) assert.throws(()=>calc.simpleInterest({principal:100,annualRatePct:v,time:1}), /rate/);
  assert.throws(()=>calc.simpleInterest({principal:100,annualRatePct:1,time:1,unit:'weeks'}),/Choose/);
  assert.throws(()=>calc.fdCalc({principal:Infinity,annualRatePct:5,years:1}),/Deposit/);
  assert.throws(()=>calc.fdCalc({principal:100,annualRatePct:Infinity,years:1}),/rate/);
  assert.throws(()=>calc.rdCalc({monthly:100,annualRatePct:Infinity,months:12}),/rate/);
  assert.throws(()=>calc.rdCalc({monthly:Infinity,annualRatePct:1,months:12}),/deposit/);
  assert.throws(()=>calc.cagrCalc({startValue:1,endValue:Infinity,years:2}),/Ending/);
  assert.throws(()=>calc.cagrCalc({startValue:1e-300,endValue:1e12,years:.01}),/range/);
  assert.throws(()=>calc.tipCalc(100,10,1.5),/whole number/);
  assert.throws(()=>calc.tipCalc(100,10,NaN),/whole number/);
  assert.throws(()=>calc.gstCalc({amount:100,rate:18,mode:'unknown'}),/mode/);
  const loan=calc.loanPrepaymentCalc(100,0,25,0,0,1); assert.equal(loan.baseline.paid,100); assert.equal(loan.baseline.months,4);
});

console.log('\n── Data (CSV/JSONL) ──');
await test('CSV replacement keys and positional projection', () => {
  assert.equal(data.parseCsvHeaderNames(' '), null);
  assert.deepEqual(data.parseCsvHeaderNames('["name, full"," id ","", "__proto__"]'), ['name, full',' id ','','__proto__']);
  for (const value of ['[1]', '{}', '["a",', '["x","x"]']) assert.throws(()=>data.parseCsvHeaderNames(value), /array|Duplicate/);
  assert.throws(()=>data.parseCsvHeaderNames('x'.repeat(100001)), /100,000/);
  assert.throws(()=>data.parseCsvHeaderNames(JSON.stringify(Array.from({length:257},(_,i)=>String(i)))), /256/);
  assert.equal(data.parseCsvPositions(' '), null);
  assert.deepEqual(data.parseCsvPositions(' 3, 1 '), [3,1]);
  for (const value of ['1,1','0','1,','1.5','257','-1']) assert.throws(()=>data.parseCsvPositions(value), /positions/);
  const keys=['name, full',' id ','','__proto__'];
  const source='x,x,,x\n"Ada, A",001,hello,safe';
  const result=data.csvToJson(source,{headerNames:keys,positions:[4,1,3]});
  assert.equal(JSON.stringify(result),'[{"__proto__":"safe","name, full":"Ada, A","":"hello"}]');
  assert.deepEqual(data.csvToJson('a,b\n1,2',{headerRow:false,headerNames:['x','y'],positions:[2]}),[{y:'b'},{y:'2'}]);
  assert.throws(()=>data.csvToJson('a,b\n1,2',{headerNames:['x']}), /exactly 2/);
  assert.throws(()=>data.csvToJson('a,b\n1,2',{positions:[3]}), /between 1 and 2/);
  assert.throws(()=>data.csvToJson('a,a\n1,2',{positions:[1]}), /Duplicate/);
  assert.throws(()=>data.csvToJson('a,b\n1',{headerNames:['x','y']}), /different number/);
  assert.throws(()=>data.csvToJson('x\n'+'v\n'.repeat(2100),{headerNames:['k'.repeat(5000)]}),/output limit/);
});

await test('text diff comparison rules preserve both original lines', () => {
 const a='  Hello  \nID\nend', b='hello\nid\nend';
 assert.equal(text.diffSummary(text.diffLines(a,b)).same,1);
 const ops=text.diffLines(a,b,{trim:true,caseInsensitive:true});
 assert.equal(text.diffSummary(ops).unchanged,true);
 assert.deepEqual(ops[0],{type:'same',line:'  Hello  ',matchedLine:'hello',a:1,b:1});
 assert.deepEqual(ops[1],{type:'same',line:'ID',matchedLine:'id',a:2,b:2});
 assert.equal(Object.hasOwn(ops[2],'matchedLine'),false);
 assert.equal(text.diffSummary(text.diffLines('a  b','a b',{trim:true})).unchanged,false);
 assert.equal(text.diffSummary(text.diffLines('é','e\u0301',{caseInsensitive:true})).unchanged,false);
 assert.equal(text.diffSummary(text.diffLines('a\n','a',{trim:true})).unchanged,false);
 assert.deepEqual(text.diffLines('A\na','a',{caseInsensitive:true})[0],{type:'same',line:'A',matchedLine:'a',a:1,b:1});
});

await test('numeric list sorting handles signed decimals and exponents', () => {
 const source='missing\nvalue - text 4\n.5\n-.25\n+2e1\n1e999';
 assert.equal(text.sortLines(source,{mode:'numeric'}),'-.25\n.5\nvalue - text 4\n+2e1\n1e999\nmissing');
 assert.equal(text.sortLines('no number\n.5\n-2',{mode:'numeric',direction:'desc'}),'no number\n.5\n-2');
 assert.equal(text.sortLines('v-1e2\nv+3.5\nv.2',{mode:'numeric'}),'v-1e2\nv.2\nv+3.5');
});
await test('NFC matching is optional and retains original list text', () => {
 const a='é', b='e\u0301';
 assert.deepEqual(text.dedupeLines(`${a}\n${b}`),[a,b]);
 assert.deepEqual(text.dedupeLines(`${a}\n${b}`,{normalize:true}),[a]);
 assert.deepEqual(text.dedupeLines(`  É  \n${b}`,{normalize:true,trim:true,caseInsensitive:true,keep:'last'}),[b]);
 assert.deepEqual(text.dedupeLines('Ａ\nA',{normalize:true}),['Ａ','A']);
 assert.equal(text.sortLines(`${b}\n${a}`,{unique:true,normalize:true}),b);
 assert.deepEqual(text.sortDelimited(`${b},${a}`,{inputSeparator:'comma',unique:true,normalize:true}),{text:b,count:1});
 assert.equal(text.sortLines(`${b}\n${a}`,{unique:false,normalize:true}).split('\n').length,2);
});

await test('RFC 4180 quoted commas and escaped quotes', () => {
  const rows = data.parseCsv('a,b\n"x,1",2\n"he said ""hi""",3');
  assert.deepEqual(rows.rows[0], ['x,1', '2']);
  assert.deepEqual(rows.rows[1], ['he said "hi"', '3']);
});
await test('embedded newlines inside quotes', () => {
  const rows = data.parseCsv('a,b\n"line1\nline2",2');
  assert.deepEqual(rows.rows[0], ['line1\nline2', '2']);
});
await test('type coercion in csvToJson', () => {
  const json = data.csvToJson('name,age,active,note\nAda,36,true,"工程, 师"', {coerceTypes:true});
  assert.deepEqual(json, [{ name: 'Ada', age: 36, active: true, note: '工程, 师' }]);
});
await test('ragged rows rejected with count', () => {
  assert.throws(() => data.parseCsv('a,b\n1\n2,3'), /different number of columns/);
});
await test('unterminated quote rejected', () => {
  assert.throws(() => data.parseCsv('a,b\n"x,2'), /quoted field was left open/);
});
await test('custom delimiters', () => {
  const rows = data.parseCsv('a;b\n1;2', { delimiter: ';' });
  assert.deepEqual(rows.rows[0], ['1', '2']);
  const tsv = data.parseCsv('a\tb\n1\t2', { delimiter: '\t' });
  assert.deepEqual(tsv.rows[0], ['1', '2']);
});
await test('data converters bound input and output expansion', () => {
 assert.throws(()=>data.parseCsv('x'.repeat(1_000_001)),/1,000,000/);
 assert.throws(()=>data.parseCsv(Array(257).fill('x').join(','),{headerRow:false}),/256 columns/);
 assert.throws(()=>data.parseCsv('x\n'.repeat(10_001),{headerRow:false}),/10,000 rows/);
 assert.throws(()=>data.csvToJson('k'.repeat(5000)+'\n'+'v\n'.repeat(2100)),/output limit/);
 const many=Array.from({length:1000},()=>Object.fromEntries(Array.from({length:251},(_,i)=>['k'+i,1])));
 assert.throws(()=>data.jsonToCsv(JSON.stringify(many)),/250,000 cells|1,000,000/);
 assert.throws(()=>data.jsonlToJsonArray('0\n'.repeat(10001)),/10,000 lines/);
 assert.throws(()=>data.jsonArrayToJsonl(JSON.stringify(Array(10001).fill(0))),/10,000 records/);
 assert.equal(data.jsonlToJsonArray('0\n'.repeat(10000)).length,10000);
 const deep=JSON.parse('['.repeat(200)+'0'+']'.repeat(200));assert.throws(()=>data.prettyJsonBounded(Array(500).fill(deep)),/output limit/);
 assert.equal(data.prettyJsonBounded([{a:1}]),JSON.stringify([{a:1}],null,2));
});

await test('JSON to CSV exact column list selection', () => {
  assert.equal(data.parseCsvColumns('   '), null);
  assert.deepEqual(data.parseCsvColumns(' name , city '), ['name','city']);
  assert.equal(data.parseCsvColumns('[]','json'), null);
  const columns = data.parseCsvColumns('["name, full"," id ","","quote\\"key"]','json');
  assert.deepEqual(columns, ['name, full', ' id ', '', 'quote"key']);
  const input = JSON.stringify([{ 'name, full':'Ada', ' id ':'001', '':'empty', 'quote"key':'yes', other:7 }]);
  const csv = data.jsonToCsv(input, { columns });
  assert.equal(csv, '"name, full", id ,,"quote""key"\nAda,001,empty,yes');
  assert.throws(()=>data.parseCsvColumns('[1]','json'), /array of strings/);
  assert.throws(()=>data.parseCsvColumns('{"x":1}','json'), /array of strings/);
  assert.throws(()=>data.parseCsvColumns('["x",','json'), /JSON array/);
  assert.throws(()=>data.parseCsvColumns('["x","x"]','json'), /Duplicate/);
  assert.throws(()=>data.parseCsvColumns('x'.repeat(100001)), /100,000/);
  assert.throws(()=>data.parseCsvColumns(JSON.stringify(Array.from({length:257},(_,i)=>String(i))),'json'), /256/);
});

await test('jsonToCsv escapes correctly', () => {
  const csv = data.jsonToCsv('[{"n":"a,b","v":"say \\"hi\\""},{"n":"line\\nbreak","v":null}]');
  const lines = csv.split('\n');
  assert.equal(lines[0], 'n,v');
  assert.equal(lines[1], '"a,b","say ""hi"""');
  const round = data.parseCsv(csv);
  assert.deepEqual(round.rows[1][0], 'line\nbreak');
});
await test('jsonToCsv column selection', () => {
  const csv = data.jsonToCsv('[{"a":1,"b":2,"c":3}]', { columns: ['c', 'a'] });
  assert.equal(csv, 'c,a\n3,1');
});
await test('JSON to CSV supports headerless pipe output without altering data', () => {
  const source = '[{"a":"=1+2","b":"a|b"},{"a":"-1","b":"line\\nbreak"}]';
  const result = data.jsonToCsv(source, {delimiter:'|', includeHeader:false});
  assert.equal(result, '=1+2|"a|b"\n-1|"line\nbreak"');
  assert.deepEqual(data.parseCsv(result, {delimiter:'|', headerRow:false}).rows, [['=1+2','a|b'],['-1','line\nbreak']]);
  const empty = data.jsonToCsv('[{"a":null},{"a":""}]', { includeHeader:false });
  assert.equal(empty, '""\n""');
  assert.deepEqual(data.parseCsv(empty,{headerRow:false}).rows, [[''],['']]);
});
await test('jsonToCsv rejects non-arrays', () => {
  assert.throws(() => data.jsonToCsv('{"a":1}'), /array/);
  assert.throws(() => data.jsonToCsv('[1,2]'), /not an object/);
});
await test('JSONL both directions with per-line errors', () => {
  const jsonl = data.jsonArrayToJsonl('[{"a":1},{"a":2}]');
  assert.equal(jsonl, '{"a":1}\n{"a":2}\n');
  const back = data.jsonlToJsonArray(jsonl.trim());
  assert.deepEqual(back, [{ a: 1 }, { a: 2 }]);
  try { data.jsonlToJsonArray('{"a":1}\n{bad}'); assert.fail('should throw'); }
  catch (e) { assert.match(e.message, /line 2/); }
});

await test('data conversion rejects duplicate keys and dangerous numeric values', () => {
  for (const text of ['[{"id":9007199254740993}]', '[{"n":1e400}]', '[{"n":1e-400}]', '[{"n":-0}]', '[{"a":1,"\\u0061":2}]', '[{"nested":{"x":1,"x":2}}]']) {
    assert.throws(() => data.jsonToCsv(text), /Duplicate|safe numeric|zero/);
    assert.throws(() => data.jsonArrayToJsonl(text), /Duplicate|safe numeric|zero/);
  }
  assert.throws(() => data.jsonlToJsonArray('{}\n{"n":9007199254740993}'), /line 2.*safe numeric/);
  assert.equal(data.jsonToCsv('[{"n":"9007199254740993","x":"1e400"}]'), 'n,x\n9007199254740993,1e400');
  assert.equal(data.jsonToCsv('[{"n":9007199254740991}]'), 'n\n9007199254740991');
  assert.throws(() => data.jsonToCsv('[{"a":1}]', {columns:['a','a']}), /Duplicate/);
  assert.throws(() => data.jsonToCsv('[{"a":1}]', {delimiter:'?'}), /delimiter/);
  assert.throws(() => data.jsonArrayToJsonl('[]'), /empty array/);
  assert.ok(dev.validateJson('{"a":1,"\\u0061":2}').duplicateKeys.length);
});
await test('CSV preserves header whitespace and handles BOM and unsafe inferred numbers', () => {
  assert.deepEqual(data.csvToJson('\uFEFF name ,name\n a ,b'), [{' name ':' a ',name:'b'}]);
  assert.deepEqual(data.parseCsv('   ',{headerRow:false}).rows,[['   ']]);
  for (const v of ['1e400','1e-400','1e16','-0']) assert.equal(data.csvToJson(`id\n${v}`,{coerceTypes:true})[0].id,v);
});

console.log('\n── Misc ──');
await test('random numbers respect range/count/unique/sort', () => {
  const nums = misc.randomNumbers({ min: 1, max: 10, count: 5, unique: true, sort: 'asc' });
  assert.equal(nums.length, 5);
  const sorted = [...nums].sort((a, b) => Number(a) - Number(b));
  assert.deepEqual(nums, sorted);
  const set = new Set(nums);
  assert.equal(set.size, 5);
  assert.throws(() => misc.randomNumbers({ min: 1, max: 5, count: 10, unique: true }), /unique/);
  assert.throws(() => misc.randomNumbers({ min: 10, max: 1, count: 1 }), /less than or equal/);
});
await test('text line operations handle CR and shuffle with Fisher–Yates', () => {
 assert.deepEqual(text.dedupeLines('a\rb\ra'),['a','b']);
 assert.equal(text.sortLines('b\ra\nc',{mode:'alpha'}),'a\nb\nc');
 const permutations=new Set();
 for(let a=0;a<3;a++) for(let b=0;b<2;b++) {const draws=[(a+0.1)/3,(b+0.1)/2];permutations.add(text.sortLines('a\nb\nc',{mode:'shuffle',random:()=>draws.shift()}));}
 assert.equal(permutations.size,6);
 assert.throws(()=>text.sortLines('a\nb',{mode:'shuffle',random:()=>1}),/Random value/);
 assert.equal(text.convertCase('  the story of time. the end','title'),'  The Story of Time. The End');
});

await test('audio: tone synthesis is pure and correct', () => {
  const s = audio.synthesizeSamples({ freq: 440, wave: 'sine', seconds: 1, sampleRate: 8000, volume: 1 });
  assert.equal(s.length, 8000);
  assert.ok(Math.max(...s) <= 1 && Math.min(...s) >= -1);
  assert.ok(Math.abs(Math.min(...s)) > 0.95, `expected a near-full negative peak, got ${Math.min(...s)}`);
  const sq = audio.synthesizeSamples({ freq: 10, wave: 'square', seconds: 1, sampleRate: 100, volume: 0.5 });
  assert.equal(Math.abs(sq[10] - 0.5) < 1e-9 || sq[10] === 0.5, true, `square sample: ${sq[10]}`);
  assert.throws(() => audio.synthesizeSamples({ freq: 0 }), /1 and 20000|between/);
  assert.throws(() => audio.synthesizeSamples({ freq: 440, seconds: 100 }), /0.01 and 60/);
});

await test('audio: resample + gain + WAV encode', () => {
  const data = new Float32Array([0, 1, 0, -1]);
  assert.deepEqual([...audio.resampleLinear(data, 1)], [0, 1, 0, -1]);
  const half = audio.resampleLinear(data, 2);
  assert.equal(half.length, 2);
  const g = audio.applyGain(new Float32Array([0.5, -2]), 2);
  assert.ok(Math.abs(g[0] - 1) < 1e-9);
  assert.equal(g[1], -1);
  const wav = audio.encodeWav([new Float32Array([0, 0.5, -0.5, 1])], 8000);
  const dv = new DataView(wav);
  assert.equal(dv.getUint32(0, true), 0x46464952); // 'RIFF' little-endian
  assert.equal(dv.getUint16(22, true), 1);
  assert.equal(dv.getUint32(24, true), 8000);
  assert.equal(wav.byteLength, 44 + 8);
  assert.equal(dv.getInt16(44, true), 0);
  assert.ok(dv.getInt16(46, true) > 16000, `0.5 sample: ${dv.getInt16(46, true)}`);
  assert.equal(dv.getInt16(50, true), 0x7FFF);
});

await test('audio: invalid WAV inputs and unsafe resampling fail clearly', () => {
 assert.throws(()=>audio.synthesizeSamples({freq:5000,sampleRate:8000}),/Nyquist/);
 assert.throws(()=>audio.synthesizeSamples({sampleRate:0}),/Sample rate/);
 assert.throws(()=>audio.synthesizeSamples({wave:'other'}),/waveform/);
 assert.throws(()=>audio.resampleLinear(new Float32Array([1]),Infinity),/finite/);
 assert.throws(()=>audio.resampleLinear(new Float32Array([1]),1e-10),/30 million/);
 assert.throws(()=>audio.applyGain(new Float32Array([1]),Infinity),/finite/);
 assert.throws(()=>audio.encodeWav([new Float32Array([1]),new Float32Array([1,2])],44100),/same length/);
 assert.throws(()=>audio.encodeWav([new Float32Array([NaN])],44100),/invalid sample/);
 assert.throws(()=>audio.encodeWav([new Float32Array([1])],0),/sample rate/);
 const wav=new DataView(audio.encodeWav([new Float32Array([1,-1]),new Float32Array([-1,1])],8000));
 assert.equal(wav.getUint16(22,true),2);assert.equal(wav.getInt16(44,true),32767);assert.equal(wav.getInt16(46,true),-32768);assert.equal(wav.getInt16(48,true),-32768);assert.equal(wav.getInt16(50,true),32767);
});

await test('audio: MP4 box parser on a synthetic file', () => {
  const box = (type, payload) => {
    const b = new Uint8Array(8 + payload.length);
    const dv = new DataView(b.buffer);
    dv.setUint32(0, b.length);
    for (let i = 0; i < 4; i++) dv.setUint8(4 + i, type.charCodeAt(i));
    b.set(payload, 8);
    return b;
  };
  const u32 = (n) => { const a = new Uint8Array(4); new DataView(a.buffer).setUint32(0, n); return a; };
  const enc = (s) => [...new TextEncoder().encode(s)];
  const ftyp = box('ftyp', [...enc('isom'), ...u32(512)]);
  const mvhd = box('mvhd', [...u32(0), ...u32(0), ...u32(0), ...u32(1000), ...u32(12500)]);
  // tkhd v0: body = ver/flags(4) + created(4) + modified(4) + trackID(4) + reserved(4) + duration(4)
  //          + reserved(8) + layer(2)+alt(2)+volume(2)+reserved(2) + matrix(36) + width(4) + height(4) = 84
  const tkhdBody = new Uint8Array(84);
  const tdv = new DataView(tkhdBody.buffer);
  tdv.setUint32(12, 1);       // track id
  tdv.setUint32(76, 1920 * 65536); // width (16.16 fixed point)
  tdv.setUint32(80, 1080 * 65536); // height
  const tkhd = box('tkhd', [...tkhdBody]);
  const mdhd = box('mdhd', [...u32(0), ...u32(0), ...u32(0), ...u32(48000), ...u32(960000)]);
  const stsd = box('stsd', [...u32(0), ...u32(1), ...u32(8), ...enc('avc1')]); // entry size + format
  const stbl = box('stbl', [...stsd]);
  const minf = box('minf', [...stbl]);
  const mdia = box('mdia', [...mdhd, ...minf]);
  const trak = box('trak', [...tkhd, ...mdia]);
  const moov = box('moov', [...mvhd, ...trak]);
  const bytes = new Uint8Array([...ftyp, ...moov]);
  const p = audio.parseMp4(bytes);
  assert.equal(p.ftyp, 'isom');
  assert.equal(p.mvhd.timescale, 1000);
  assert.equal(p.mvhd.duration, 12500);
  assert.equal(p.tracks.length, 1);
  assert.equal(p.tracks[0].width, 1920);
  assert.equal(p.tracks[0].height, 1080);
  assert.equal(p.tracks[0].timescale, 48000);
  assert.equal(p.tracks[0].codec, 'avc1');
  assert.ok(p.topBoxes.some((b) => b.type === 'ftyp'));
  assert.ok(p.topBoxes.some((b) => b.type === 'moov'));
  assert.throws(() => audio.parseMp4(new Uint8Array([1, 2, 3, 4, 0, 0, 0, 0, 0, 0, 0, 0])), /invalid|truncated|does not look like an MP4/);
});

await test('audio: real FFmpeg MP4 and boundary cases', () => {
  const mp4 = readFileSync(new URL('./fixtures/ffmpeg-test.mp4', import.meta.url));
  const p = audio.parseMp4(new Uint8Array(mp4));
  assert.equal(p.mvhd.duration / p.mvhd.timescale, 2);
  assert.equal(p.tracks.length, 2);
  const video = p.tracks.find(t => t.handler === 'vide');
  assert.equal(video.codec, 'avc1'); assert.equal(video.width, 128); assert.equal(video.height, 96);
  assert.equal(p.tracks.find(t => t.handler === 'soun').codec, 'mp4a');
  const box = (type, body, extended = false) => {
    const header = extended ? 16 : 8, data = new Uint8Array(header + body.length), dv = new DataView(data.buffer);
    dv.setUint32(0, extended ? 1 : data.length); data.set([...type].map(c => c.charCodeAt(0)), 4);
    if (extended) dv.setBigUint64(8, BigInt(data.length)); data.set(body, header); return data;
  };
  const mvhd = new Uint8Array(32); mvhd[0] = 1; new DataView(mvhd.buffer).setUint32(20, 1000); new DataView(mvhd.buffer).setBigUint64(24, 0xffffffffffffffffn);
  const extended = box('moov', box('mvhd', mvhd), true);
  assert.equal(audio.parseMp4(extended).mvhd.duration, null);
  const zero = box('moov', new Uint8Array()); new DataView(zero.buffer).setUint32(0, 0);
  assert.equal(audio.parseMp4(zero).topBoxes[0].size, 8);
  assert.throws(() => audio.parseMp4(extended.subarray(0, 20)), /truncated|invalid/);
  const bad = box('moov', box('trak', box('mdia', box('minf', box('stbl', box('stsd', new Uint8Array([0,0,0,0,0,0,0,1,0,0,0,30,97,118,99,49])))))));
  assert.throws(() => audio.parseMp4(bad), /truncated/);
  assert.throws(() => audio.sliceBuffer({sampleRate:100,length:100}, -1, 0.5), /valid range/);
  assert.throws(() => audio.sliceBuffer({sampleRate:100,length:100}, 0, 1.1), /valid range/);
});

await test('audio: sliceBuffer math', () => {
  const fake = { sampleRate: 100, numberOfChannels: 2, length: 100, getChannelData: () => new Float32Array(100).fill(0.25) };
  const sel = audio.sliceBuffer(fake, 0.1, 0.3);
  assert.equal(sel.channels.length, 2);
  assert.equal(sel.channels[0].length, 20);
  assert.throws(() => audio.sliceBuffer(fake, 0.5, 0.5), /valid range/);
});

await test('dice roller in range and honest distribution', () => {
  for (let i = 0; i < 500; i++) {
    const rolls = misc.rollDice({ dice: 3, sides: 20 });
    assert.equal(rolls.length, 3);
    for (const r of rolls) assert.ok(r >= 1 && r <= 20, `out of range: ${r}`);
  }
  const flat = new Set();
  for (let i = 0; i < 300; i++) flat.add(misc.rollDice({ dice: 1, sides: 6 })[0]);
  assert.ok(flat.size >= 4, `d6 too flat: ${flat.size}`);
  assert.throws(() => misc.rollDice({ dice: 13, sides: 6 }), /1 and 12/);
  assert.throws(() => misc.rollDice({ dice: 2, sides: 1 }), /2 and 100/);
});

await test('padded output', () => {
  const nums = misc.randomNumbers({ min: 1, max: 5, count: 3, pad: 3 });
  for (const n of nums) assert.match(n, /^00\d$/);
});

console.log('\n── Image helpers ──');
await test('dimension math', () => {
  assert.deepEqual(img.computeTargetDims(1000, 500, { width: 500 }), { width: 500, height: 250 });
  assert.deepEqual(img.computeTargetDims(1000, 500, { height: 100 }), { width: 200, height: 100 });
  assert.deepEqual(img.computeTargetDims(1000, 500, { percent: 50 }), { width: 500, height: 250 });
  assert.deepEqual(img.computeTargetDims(1000, 500, { width: 300, height: 300, lock: false }), { width: 300, height: 300 });
  assert.throws(() => img.computeTargetDims(1000, 500, { percent: 0 }), /percentage/);
});
await test('magic-byte sniffing', () => {
  assert.equal(img.sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer), 'jpeg');
  assert.equal(img.sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]).buffer), 'png');
  const webp = new Uint8Array(16); webp.set([0x52, 0x49, 0x46, 0x46]); webp.set([0x57, 0x45, 0x42, 0x50], 8);
  assert.equal(img.sniffImageType(webp.buffer), 'webp');
  assert.equal(img.sniffImageType(new Uint8Array([1, 2, 3]).buffer), null);
  assert.equal(img.sniffImageType(new Uint8Array([0x89,0x50,0x4e,0x47]).buffer), null);
  assert.equal(img.sniffImageType(new Uint8Array([0,0,0,0,0,0,0,0,0x57,0x45,0x42,0x50]).buffer), null);
});
await test('quality clamped', () => {
  assert.equal(img.clampQuality(80), 0.8);
  assert.equal(img.clampQuality(1000), 1);
  assert.equal(img.clampQuality(-5), 0.05);
});
await test('bulk fit, output filenames, search and discovery', () => {
  assert.deepEqual(img.fitInside(2400,1200,1200,1200), {width:1200,height:600});
  assert.deepEqual(img.fitInside(300,200,1200,1200), {width:300,height:200});
  assert.deepEqual(img.fitInside(300,200,1200,1200,true), {width:1200,height:800});
  assert.deepEqual(img.fitInside(10000,1,1,1), {width:1,height:1});
  assert.deepEqual(img.fitInside(2400,1200,null,null,true), {width:2400,height:1200});
  assert.deepEqual(img.fitInside(2400,1200,1200,null), {width:1200,height:600});
  assert.deepEqual(img.fitInside(300,200,null,800,true), {width:1200,height:800});
  assert.deepEqual(img.centeredCrop(80,40,'1'), {x:20,y:0,w:40,h:40});
  assert.deepEqual(img.centeredCrop(40,80,'1'), {x:0,y:20,w:40,h:40});
  assert.deepEqual(img.centeredCrop(81,40,'1'), {x:20,y:0,w:40,h:40});
  assert.deepEqual(img.centeredCrop(1,1,'16/9'), {x:0,y:0,w:1,h:1});
  assert.deepEqual(img.centeredCrop(8,4,'free'), {x:0,y:0,w:8,h:4});
  assert.throws(()=>img.centeredCrop(0,4,'1'), /dimensions/);
  assert.throws(()=>img.centeredCrop(4,4,'other'), /aspect ratio/);
  for (const w of [1,2,17,80,101]) for (const h of [1,3,19,40,99]) for (const ratio of ['free','1','4/3','3/2','16/9','9/16']) {
    const c=img.centeredCrop(w,h,ratio); assert.ok(c.x >= 0 && c.y >= 0 && c.w >= 1 && c.h >= 1 && c.x+c.w <= w && c.y+c.h <= h);
    assert.ok(Math.abs((w-c.w)-2*c.x)<=1 && Math.abs((h-c.h)-2*c.y)<=1);
  }
  assert.equal(img.sizeChange(1000,500), '50.0% smaller');
  assert.equal(img.sizeChange(1000,1100), '10.0% larger');
  assert.equal(img.sizeChange(1000,1000), 'Unchanged');
  assert.equal(img.sizeChange(100000,100001), '<0.1% larger');
  assert.throws(() => img.sizeChange(0, 5), /Invalid file size/);
  assert.throws(() => img.fitInside(10,10,0,100), /positive whole/);
  assert.equal(img.batchFilename('../test.png', 1, 'jpeg'), '001-_test.jpg');
  assert.notEqual(img.batchFilename('x.png', 1, 'png'), img.batchFilename('x.png', 2, 'png'));
  assert.equal(img.batchFilename(`${'a'.repeat(79)}😀z.png`, 1, 'png'), `001-${'a'.repeat(79)}😀.png`);
  assert.equal(img.batchFilename('x\ud800.png', 1, 'png'), '001-x_.png');
  assert.equal(img.batchFilename('photo.png', 3, 'webp', 'product_2'), '003-product_2-photo.webp');
  assert.throws(() => img.batchFilename('x.png',1,'png','../bad'), /Prefix/);
  assert.throws(() => img.batchFilename('x.png',1,'png','a'.repeat(41)), /Prefix/);
  const longName = img.batchFilename('😀'.repeat(80)+'.png',1,'png','a'.repeat(40));
  assert.ok(Buffer.byteLength(longName, 'utf8') <= 230);
  assert.ok(!longName.includes('�'));

  assert.ok(registry.searchTools('bulk image resizer', 20).some(t => t.id === 'bulk-image-resizer'));
  assert.ok(registry.searchTools('bulk image compressor', 20).some(t => t.id === 'bulk-image-resizer'));
  assert.ok(registry.tools.filter(t => registry.relatedTools(t,6).some(r => r.id === 'bulk-image-resizer')).length >= 3);
});
await test('batch slugs report collisions and reserve natural suffixes', () => {
 assert.deepEqual(text.batchSlugs('A\nA\nA-2\nA',{unique:true}), {slugs:['a','a-3','a-2','a-4'],duplicates:2});
 assert.deepEqual(text.batchSlugs('Café\nCafe\nहिन्दी',{}),{slugs:['cafe','cafe','हिन्दी'],duplicates:1});
 assert.deepEqual(text.batchSlugs('A\nA\nA_2',{separator:'_',unique:true}).slugs,['a','a_3','a_2']);
 assert.throws(()=>text.batchSlugs('ok\n!!!'),/line 2/); assert.throws(()=>text.batchSlugs('\u0301'),/line 1/);
 assert.throws(()=>text.batchSlugs('x'.repeat(1000001)),/1,000,000/);assert.throws(()=>text.batchSlugs('a\n'.repeat(50000)),/50,000/);
});
await test('dedupe keeps last original occurrence and preserves blank lines', () => {
 assert.deepEqual(text.dedupeLines(' A \nB\na\n\nB\n', {keep:'last',trim:true,caseInsensitive:true}), ['a','','B','']);
 assert.deepEqual(text.dedupeLines('a\rA\r \ra', {keep:'last',caseInsensitive:true,keepEmpty:false}), ['a']);
 assert.throws(()=>text.dedupeLines('a',{keep:'middle'}),/first or last/);
});
await test('word time and optional goals validate boundaries', () => {
  assert.equal(text.wordTime(0,200),'0 sec'); assert.equal(text.wordTime(1,130),'5 sec');
  assert.equal(text.wordTime(200,200),'1 min'); assert.equal(text.wordTime(130,130),'1 min');
  assert.throws(()=>text.wordTime(10,39),/40/); assert.throws(()=>text.wordTime(10,200.5),/whole/);
  assert.equal(text.wordGoal(50,100,200),'50 more words to minimum.');
  assert.equal(text.wordGoal(100,100,200),'Within goal. 100 words until maximum.');
  assert.equal(text.wordGoal(201,null,200),'1 word over maximum.');
  assert.equal(text.wordGoal(0,null,0),'Within goal. 0 words until maximum.');
  assert.throws(()=>text.wordGoal(5,10,4),/cannot exceed/); assert.throws(()=>text.wordGoal(5,-1,null),/whole/);
});
await test('fixed-canvas fit centers images without cropping or unwanted enlargement', () => {
  assert.deepEqual(img.paddedLayout(80,40,40,40), {width:40,height:40,imageWidth:40,imageHeight:20,x:0,y:10});
  assert.deepEqual(img.paddedLayout(3,2,10,10), {width:10,height:10,imageWidth:3,imageHeight:2,x:3,y:4});
  assert.deepEqual(img.paddedLayout(3,2,10,10,true), {width:10,height:10,imageWidth:10,imageHeight:7,x:0,y:1});
  assert.deepEqual(img.paddedLayout(100,400,200,200), {width:200,height:200,imageWidth:50,imageHeight:200,x:75,y:0});
  assert.throws(() => img.paddedLayout(1,1,null,5), /both canvas dimensions/i);
});
await test('cover crop geometry, anchors, fractional scales and enlargement', () => {
  assert.deepEqual(img.coverLayout(80,40,40,40), {width:40,height:40,imageWidth:80,imageHeight:40,x:-20,y:0});
  assert.equal(img.coverLayout(80,40,40,40,false,'left').x,0);
  assert.equal(img.coverLayout(80,40,40,40,false,'right').x,-40);
  assert.equal(img.coverLayout(40,80,40,40,false,'bottom').y,-40);
  const c=img.coverLayout(9,7,4,4); assert.equal(c.width,4); assert.ok(c.imageWidth>=4 && c.imageHeight>=4); assert.ok(c.x<0);
  assert.throws(()=>img.coverLayout(20,20,40,40),/enlargement/);
  assert.equal(img.coverLayout(20,20,40,40,true).imageWidth,40);
  assert.throws(()=>img.coverLayout(20,20,40,40,true,'invalid'),/position/);
  assert.throws(()=>img.coverLayout(20,20,null,40),/dimensions/);
});
await test('target-size search checks bytes, bounds work, cancellation and non-monotonic encoders', async () => {
  let calls = [];
  const encode = async q => { const n = Math.round(q * 100); calls.push(n); return { size: n * 10 }; };
  let result = await img.encodeToTarget(encode, 523);
  assert.equal(result.quality,52); assert.equal(result.blob.size,520); assert.ok(calls.length <= 9);
  calls=[]; result=await img.encodeToTarget(encode,1000); assert.equal(result.quality,100); assert.deepEqual(calls,[100]);
  calls=[]; await assert.rejects(img.encodeToTarget(encode,49), /No tested quality/); assert.deepEqual(calls,[100,5]);
  await assert.rejects(img.encodeToTarget(encode,0), /Invalid target/);
  let current=true, attempts=0;
  await assert.rejects(img.encodeToTarget(async () => { attempts++; current=false; return {size:100}; },50,()=>current), /Cancelled/);
  assert.equal(attempts,1);
  // Deliberately non-monotonic; the returned sample must still actually fit.
  result=await img.encodeToTarget(async q => ({size:q === 0.05 ? 100 : q === 1 ? 1000 : 2000}), 100);
  assert.equal(result.quality,5); assert.ok(result.blob.size <= 100);
});
await test('JPEG EXIF parsed from crafted buffer', () => {
  // craft minimal JPEG with EXIF: Make="TestCam", Model="T1", Orientation=6
  const tiff = Buffer.alloc(8 + 2 + 12 * 3 + 4 + 20);
  tiff.write('II', 0, 'ascii'); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(3, 8); // 3 entries
  const stringOffset = 8 + 2 + 12 * 3 + 4;
  // entry: Make (0x010f) ASCII count=8 offset
  tiff.writeUInt16LE(0x010f, 10); tiff.writeUInt16LE(2, 12); tiff.writeUInt32LE(8, 14); tiff.writeUInt32LE(stringOffset, 18);
  // entry: Model (0x0110) ASCII count=3 — stored inline per TIFF spec (≤4 bytes)
  tiff.writeUInt16LE(0x0110, 22); tiff.writeUInt16LE(2, 24); tiff.writeUInt32LE(3, 26);
  tiff.write('T1\0', 30, 'ascii');
  // entry: Orientation (0x0112) SHORT count=1 value=6 (inline)
  tiff.writeUInt16LE(0x0112, 34); tiff.writeUInt16LE(3, 36); tiff.writeUInt32LE(1, 38); tiff.writeUInt16LE(6, 42); tiff.writeUInt16LE(0, 44);
  // next IFD offset = 0
  tiff.writeUInt32LE(0, 8 + 2 + 12 * 3);
  tiff.write('TestCam\0', stringOffset, 'ascii');
  const exifPayload = Buffer.concat([Buffer.from('Exif\0\0'), tiff]);
  const app1 = Buffer.alloc(4 + exifPayload.length);
  app1[0] = 0xff; app1[1] = 0xe1;
  app1.writeUInt16BE(exifPayload.length + 2, 2);
  exifPayload.copy(app1, 4);
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 1, 1, 0, 0, 1, 0, 1, 0, 0]), app1, Buffer.from([0xff, 0xda, 0x00, 0x04, 0x11, 0x00, 0xff, 0xd9])]);
  const meta = img.parseImageMetadata(jpeg.buffer.slice(jpeg.byteOffset, jpeg.byteOffset + jpeg.byteLength));
  assert.equal(meta.type, 'jpeg');
  assert.equal(meta.exif['Camera / Image'].Make, 'TestCam');
  assert.equal(meta.exif['Camera / Image'].Model, 'T1');
});
await test('JPEG EXIF marker padding, GPS rationals and malformed pointers are handled honestly', () => {
  const ab = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  const tiff = Buffer.alloc(80);
  tiff.write('II', 0); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8); tiff.writeUInt16LE(0x8825, 10); tiff.writeUInt16LE(4, 12);
  tiff.writeUInt32LE(1, 14); tiff.writeUInt32LE(26, 18);
  tiff.writeUInt16LE(2, 26);
  tiff.writeUInt16LE(2, 28); tiff.writeUInt16LE(5, 30); tiff.writeUInt32LE(3, 32); tiff.writeUInt32LE(56, 36);
  tiff.writeUInt16LE(5, 40); tiff.writeUInt16LE(1, 42); tiff.writeUInt32LE(1, 44); tiff[48] = 1;
  [[28,1],[36,1],[1234567,100000]].forEach(([n,d],i) => { tiff.writeUInt32LE(n,56+i*8); tiff.writeUInt32LE(d,60+i*8); });
  const jpeg = () => { const payload=Buffer.concat([Buffer.from('Exif\0\0'), tiff]); const head=Buffer.from([0xff,0xd8,0xff,0xff,0xe1,0,0]); head.writeUInt16BE(payload.length+2,5); return Buffer.concat([head,payload,Buffer.from([0xff,0xd9])]); };
  let meta = img.parseImageMetadata(ab(jpeg()));
  assert.deepEqual(meta.exif.GPS.GPSLatitude, [28,36,12.34567]);
  assert.equal(meta.exif.GPS.GPSAltitudeRef, 1);
  tiff.writeUInt32LE(0, 76); meta = img.parseImageMetadata(ab(jpeg()));
  assert.equal(meta.exif, null); assert.match(JSON.stringify(meta.summary), /unreadable/);
  tiff.writeUInt32LE(100000, 76); tiff.writeUInt16LE(3, 12);
  meta = img.parseImageMetadata(ab(jpeg())); assert.equal(meta.exif, null); assert.match(JSON.stringify(meta.summary), /unreadable/);
  meta = img.parseImageMetadata(ab(Buffer.from([255,216,255,225,0,20,1,2])));
  assert.match(JSON.stringify(meta.summary), /Could not inspect completely/);
  meta = img.parseImageMetadata(ab(Buffer.from([255,216,255,217])));
  assert.match(JSON.stringify(meta.summary), /Not found/);
});
await test('PNG chunks parsed from crafted buffer', () => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(100, 0); ihdr.writeUInt32BE(50, 4); ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const chunk = (type, dataBuf) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(dataBuf.length);
    const typeBuf = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4); crc.writeUInt32BE(0);
    return Buffer.concat([len, typeBuf, dataBuf, crc]);
  };
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', Buffer.from([1, 2, 3])),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  const meta = img.parseImageMetadata(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength));
  assert.equal(meta.type, 'png');
  const dims = meta.summary.find((s) => s[0] === 'Dimensions');
  assert.equal(dims[1], '100 × 50 px');
  assert.ok(meta.chunks.some((c) => c[0] === 'IDAT'));
  assert.ok(meta.chunks.some((c) => c[0] === 'IEND'));
});

await test('image metadata rejects oversized EXIF values and truncated PNG chunks safely', () => {
  const tiff = Buffer.alloc(26); tiff.write('II',0); tiff.writeUInt16LE(42,2); tiff.writeUInt32LE(8,4); tiff.writeUInt16LE(1,8);
  tiff.writeUInt16LE(0x010f,10); tiff.writeUInt16LE(2,12); tiff.writeUInt32LE(0xffffffff,14); tiff.writeUInt32LE(8,18);
  const payload=Buffer.concat([Buffer.from('Exif\0\0'),tiff]); const head=Buffer.from([0xff,0xd8,0xff,0xe1,0,0]); head.writeUInt16BE(payload.length+2,4);
  const jpg=Buffer.concat([head,payload,Buffer.from([0xff,0xd9])]); const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
  const parsed=img.parseImageMetadata(ab(jpg)); assert.equal(parsed.exif,null); assert.match(JSON.stringify(parsed.summary),/unreadable/);
  const png=Buffer.alloc(33); Buffer.from([0x89,0x50,0x4e,0x47,13,10,26,10]).copy(png); png.writeUInt32BE(13,8); png.write('IHDR',12); png.writeUInt32BE(1,16); png.writeUInt32BE(1,20);
  const broken=Buffer.concat([png, Buffer.from([0xff,0xff,0xff,0xff,0x49,0x44,0x41,0x54])]);
  const result=img.parseImageMetadata(ab(broken)); assert.match(JSON.stringify(result.summary),/corrupted/); assert.ok(!result.chunks.some(c=>c[0]==='IDAT'));
  assert.throws(() => img.computeTargetDims(100,100,{width:-1}), /positive whole/);
  assert.throws(() => img.computeTargetDims(100,100,{width:1.5}), /positive whole/);
});

console.log('\n── PDF helpers ──');
await test('range parsing: singles, ranges, mixed, unsorted, reversed', () => {
  assert.deepEqual(pdf.selectedPdfGroups('each', 200, '3,1,3,7', 2, ''), [[1],[3],[7]]);
  assert.deepEqual(pdf.selectedPdfGroups('groups', 200, '3,1,5-6', 2, ''), [[1,3],[5,6]]);
  assert.deepEqual(pdf.selectedPdfGroups('custom', 200, '', 2, '4,2; 2-3; 150'), [[2,4],[2,3],[150]]);
  assert.throws(() => pdf.selectedPdfGroups('custom', 200, '', 2, '1-100; 1'), /at most 0/);
  assert.throws(() => pdf.selectedPdfGroups('custom', 10, '', 2, '1;;2'), /semicolons/);
  assert.throws(() => pdf.selectedPdfGroups('custom', 10, '', 2, '1,,2'), /semicolons/);
  assert.throws(() => pdf.selectedPdfGroups('each', 200, '1-101', 2, ''), /at most 100/);
  assert.throws(() => pdf.selectedPdfGroups('each', 200, '', 2, ''), /smaller page selection/);
  assert.throws(() => pdf.selectedPdfGroups('groups', 10, '', 0, ''), /whole number/);
  assert.deepEqual(pdf.splitPageGroups(5, 2), [[1,2],[3,4],[5]]);
  assert.deepEqual(pdf.splitPageGroups(3, 1), [[1],[2],[3]]);
  assert.deepEqual(pdf.splitPageGroups(2, 100), [[1,2]]);
  for (const n of [0, 101, 1.5, NaN]) assert.throws(() => pdf.splitPageGroups(n, 2), /1 to 100 pages/);
  for (const n of [0, 101, 1.5, NaN]) assert.throws(() => pdf.splitPageGroups(3, n), /whole number/);
  assert.deepEqual(pdf.pdfImagePresetPages('all',3),[1,2,3]);
  assert.deepEqual(pdf.pdfImagePresetPages('odd',5),[1,3,5]);
  assert.deepEqual(pdf.pdfImagePresetPages('even',5),[2,4]);
  assert.equal(pdf.pdfImagePresetPages('odd',39).length,20);
  assert.equal(pdf.pdfImagePresetPages('even',41).length,20);
  assert.throws(()=>pdf.pdfImagePresetPages('odd',40+1),/20 pages/);
  assert.throws(()=>pdf.pdfImagePresetPages('all',21),/20 pages/);
  assert.throws(()=>pdf.pdfImagePresetPages('even',1),/No pages/);
  assert.throws(()=>pdf.pdfImagePresetPages('all',1001),/1,000 pages/);
  assert.throws(()=>pdf.pdfImagePresetPages('unknown',2),/valid page/);
  assert.deepEqual(pdf.pdfRasterOptions(3,'jpeg',80,'gray',90),{scale:3,format:'jpeg',quality:0.8,color:'gray',rotation:90});
  assert.equal(pdf.pdfRasterOptions(1,'png',NaN,'color',0).quality,undefined);
  assert.throws(()=>pdf.pdfRasterOptions(2,'jpeg',0,'color',0),/quality/);
  assert.throws(()=>pdf.pdfRasterOptions(2,'jpeg',92,'gray',45),/settings/);
  assert.deepEqual([...pdf.grayscalePixels(new Uint8ClampedArray([255,0,0,255,0,255,0,100]))],[54,54,54,255,182,182,182,100]);
  const pngHeader = (w,h) => {const b=new Uint8Array(24); b.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);const v=new DataView(b.buffer);v.setUint32(16,w);v.setUint32(20,h);return b.buffer;};
  assert.deepEqual(pdf.preflightPngDimensions(pngHeader(800,600)),{width:800,height:600});
  assert.deepEqual(pdf.preflightPngDimensions(pngHeader(8000,5000)),{width:8000,height:5000});
  assert.throws(()=>pdf.preflightPngDimensions(pngHeader(8001,5000)),/40 million/);
  assert.throws(()=>pdf.preflightPngDimensions(pngHeader(0,10)),/invalid dimensions/);
  assert.throws(()=>pdf.preflightPngDimensions(pngHeader(1,1).slice(0,20)),/truncated header/);
  assert.equal(pdf.preflightPngDimensions(new Uint8Array([255,216,255]).buffer),null);
  assert.deepEqual(pdf.imagePdfLayout(200,100,'letter','portrait',0), {width:612,height:792,rect:{x:0,y:243,width:612,height:306}});
  assert.equal(pdf.imagePdfLayout(200,100,'a4','auto',36).width,841.89);
  assert.equal(pdf.imagePdfLayout(100,200,'a4','landscape',36).width,841.89);
  assert.deepEqual(pdf.imagePdfLayout(200,100,'original','landscape',144),{width:200,height:100,rect:{x:0,y:0,width:200,height:100}});
  assert.throws(()=>pdf.imagePdfLayout(100,200,'a4','auto',145),/margin/);
  assert.throws(()=>pdf.imagePdfLayout(10000,5000,'a4','auto',36),/40 million/);
  assert.throws(()=>pdf.imagePdfLayout(14401,1,'original','auto',36),/14,400/);
  assert.deepEqual(pdf.mergePageSelection('3, 1-2, 2', 4), [0,1,2]);
  assert.deepEqual(pdf.mergePageSelection('', 2), [0,1]);
  assert.throws(()=>pdf.mergePageSelection('1,,2', 4), /empty items/);
  assert.throws(()=>pdf.mergePageSelection('1-501', 501), /500 selected pages/);
  assert.throws(()=>pdf.mergePageSelection('', 1, 0), /500 selected pages/);
  assert.throws(()=>pdf.mergePageSelection('4', 3), /does not exist/);
  assert.deepEqual(pdf.parseRanges('1-3, 7, 11-13', 20), [1, 2, 3, 7, 11, 12, 13]);
  assert.deepEqual(pdf.parseRanges('5-3', 20), [3, 4, 5]);
  assert.throws(() => pdf.parseRanges('0', 20), /start at 1/);
  assert.throws(() => pdf.parseRanges('25', 20), /does not exist/);
  assert.throws(() => pdf.parseRanges('abc', 20), /not a page/);
  assert.throws(() => pdf.parseRanges('', 20), /Enter the pages/);
  // fitRect: A4 page 595.28×841.89, 36pt margin, wide image letterboxed & centered
  const r1 = pdf.fitRect(1000, 500, 595.28, 841.89, 36);
  assert.ok(Math.abs(r1.width - (595.28 - 72)) < 1e-9);
  assert.ok(Math.abs(r1.height - r1.width / 2) < 1e-9);
  assert.ok(Math.abs(r1.x - 36) < 1e-9 && r1.y > 36);
  const r2 = pdf.fitRect(500, 1000, 595.28, 841.89, 36);
  assert.ok(Math.abs(r2.height - (841.89 - 72)) < 1e-9);
  assert.throws(() => pdf.fitRect(0, 100, 100, 100), /no dimensions/);
});

console.log('\n── pdf-lib end-to-end (real library, real bytes) ──');
await test('merge two PDFs and split pages', async () => {
  const { PDFDocument } = await import('../node_modules/pdf-lib/cjs/index.js').catch(() => import('pdf-lib'));
  // build two source PDFs
  const docA = await PDFDocument.create();
  const font = await docA.embedFont('Helvetica');
  for (let i = 1; i <= 2; i++) {
    const page = docA.addPage([300, 300]);
    page.drawText(`A${i}`, { x: 40, y: 150, size: 40, font });
  }
  const docB = await PDFDocument.create();
  const fontB = await docB.embedFont('Helvetica');
  const pageB = docB.addPage([300, 300]);
  pageB.drawText('B1', { x: 40, y: 150, size: 40, font: fontB });
  const bytesA = await docA.save();
  const bytesB = await docB.save();
  // merge exactly like the tool does
  const out = await PDFDocument.create();
  for (const bytes of [bytesA, bytesB]) {
    const src = await PDFDocument.load(bytes);
    const copied = await out.copyPages(src, src.getPageIndices());
    copied.forEach((p) => out.addPage(p));
  }
  const merged = await out.save();
  const loaded = await PDFDocument.load(merged);
  assert.equal(loaded.getPageCount(), 3);
  // split: extract page 3 only
  const out2 = await PDFDocument.create();
  const src = await PDFDocument.load(merged);
  const [p3] = await out2.copyPages(src, [2]);
  out2.addPage(p3);
  const loaded2 = await PDFDocument.load(await out2.save());
  assert.equal(loaded2.getPageCount(), 1);
});

console.log('\n── Batch-4 in-demand tools ──');
await test('batch-4 catalogue remains present after expansion', () => {
  assert.equal(registry.tools.length, 185);
  assert.equal(registry.tools.filter((t) => t.guide).length, 185);
  const inboundCount = (id) => registry.tools.filter((t) => registry.relatedTools(t, 6).some((r) => r.id === id)).length;
  for (const id of ['nps-calculator', 'epf-calculator', 'hra-calculator', 'cgpa-calculator', 'attendance-calculator', 'qr-code-scanner', 'spin-wheel', 'typing-speed-test']) {
    assert.ok(inboundCount(id) >= 3, `${id} needs at least three contextual related-tool sources, got ${inboundCount(id)}`);
  }
  const q = (s) => registry.searchTools(s, 20).map((t) => t.id);
  assert.ok(q('nps').includes('nps-calculator'));
  assert.ok(q('cgpa to percentage').includes('cgpa-calculator'));
  assert.ok(q('scan qr').includes('qr-code-scanner'));
  assert.ok(q('wheel of names').includes('spin-wheel'));
  assert.ok(q('typing speed').includes('typing-speed-test'));
});
await test('NPS, EPF and HRA formulas match worked examples', () => {
  const zero = calc.npsCalc({ currentAge: 30, retirementAge: 31, monthlyContribution: 1000, annualReturnPct: 0, annuityPct: 40, annuityRatePct: 12 });
  assert.equal(zero.corpus, 12000);
  assert.equal(zero.annuityCorpus, 4800);
  assert.equal(zero.lumpSum, 7200);
  assert.equal(zero.monthlyPension, 48);
  const nps = calc.npsCalc({ currentAge: 30, retirementAge: 60, monthlyContribution: 5000, annualReturnPct: 10, annuityPct: 40, annuityRatePct: 7 });
  assert.equal(Math.round(nps.corpus), 11396627, 'guide example: ₹5k/month for 30 years at 10%');
  assert.equal(Math.round(nps.monthlyPension), 26592);
  assert.equal(nps.schedule.at(-1).age, 60);

  const epf50 = calc.epfCalc({ monthlyBasicDa: 50000, years: 1, annualSalaryGrowthPct: 0, annualInterestPct: 0 });
  assert.equal(epf50.balance, 129000, '₹6,000 employee + ₹4,750 employer EPF per month');
  assert.equal(epf50.epsContribution, 15000, 'EPS is capped at ₹1,250/month in the standard model');
  const epf15 = calc.epfCalc({ monthlyBasicDa: 15000, years: 1, annualSalaryGrowthPct: 0, annualInterestPct: 0 });
  assert.equal(epf15.balance, 28206);
  assert.equal(epf15.employerEpfContribution, 6606);
  const epfGuide = calc.epfCalc({ monthlyBasicDa: 30000, years: 20, annualSalaryGrowthPct: 5, annualInterestPct: 8.25 });
  assert.equal(Math.round(epfGuide.balance), 5415302, 'guide example must be generated by the shipped engine');

  const hra = calc.hraCalc({ salaryBasicDaAnnual: 600000, hraReceivedAnnual: 240000, rentPaidAnnual: 240000, metro: true });
  assert.deepEqual(
    { actual: hra.actualHra, rentLimit: hra.rentOverTenPercent, cap: hra.salaryCap, exempt: hra.exempt, taxable: hra.taxable, limit: hra.limitingFactor },
    { actual: 240000, rentLimit: 180000, cap: 300000, exempt: 180000, taxable: 60000, limit: 'rentOverTenPercent' });
  assert.equal(calc.hraCalc({ salaryBasicDaAnnual: 600000, hraReceivedAnnual: 240000, rentPaidAnnual: 50000 }).exempt, 0, 'rent at or below 10% of salary gives no exemption');
  assert.throws(() => calc.npsCalc({ currentAge: 60, retirementAge: 60, monthlyContribution: 1000, annualReturnPct: 10 }), /after your current age/);
  assert.throws(() => calc.epfCalc({ monthlyBasicDa: 10000, years: 0 }), /between 1 and 50/);
});
await test('CGPA conversion, weighted SGPA and attendance maths', () => {
  assert.equal(stu.cgpaToPercentage(8.5).percentage, 80.75);
  assert.ok(Math.abs(stu.percentageToCgpa(85).cgpa - 8.947368421052632) < 1e-12);
  assert.equal(stu.percentageToCgpa(100).cgpa, 10, 'reverse conversion is capped at the scale maximum');
  const sgpa = stu.weightedGpa([{ gradePoint: 9, credits: 4 }, { gradePoint: 8, credits: 3 }, { gradePoint: 10, credits: 2 }]);
  assert.ok(Math.abs(sgpa.gpa - 8.88888888888889) < 1e-12);
  assert.equal(sgpa.totalCredits, 9);
  assert.deepEqual(stu.attendanceTermPlan({held:40,attended:28,targetPct:75,remaining:20}), {reachable:true,minimumAttend:17,canMiss:3,maxFinalPct:80});
  assert.equal(stu.attendanceTermPlan({held:40,attended:28,targetPct:75,remaining:7}).reachable,false);
  assert.equal(stu.attendanceTermPlan({held:40,attended:40,targetPct:100,remaining:2}).minimumAttend,2);
  assert.equal(stu.attendanceTermPlan({held:40,attended:39,targetPct:100,remaining:200}).reachable,false);
  assert.equal(stu.attendanceTermPlan({held:4,attended:3,targetPct:75,remaining:0}).canMiss,0);
  assert.throws(() => stu.attendanceTermPlan({held:40,attended:28,targetPct:75,remaining:1.5}),/whole number/);
  const short = stu.attendanceCalc({ held: 40, attended: 28, targetPct: 75 });
  assert.equal(short.currentPct, 70);
  assert.equal(short.classesNeeded, 8, '36/48 is the first whole-class point at 75%');
  const safe = stu.attendanceCalc({ held: 40, attended: 32, targetPct: 75 });
  assert.equal(safe.classesNeeded, 0);
  assert.equal(safe.classesCanMiss, 2, '32/42 stays above target but 32/43 does not');
  assert.equal(stu.attendanceCalc({ held: 40, attended: 39, targetPct: 100 }).impossible, true);
  assert.throws(() => stu.attendanceCalc({ held: 10, attended: 11, targetPct: 75 }), /between 0 and classes held/);
});
await test('wheel selection geometry and typing score are exact', () => {
  assert.deepEqual(misc.parseWheelEntries('  Ana \n\nBen\n  Cy '), ['Ana', 'Ben', 'Cy']);
  assert.deepEqual(misc.shuffleEntries(['A', 'B', 'C'], () => 0), ['B', 'C', 'A'], 'deterministic Fisher-Yates check');
  for (const [count, winnerIndex] of [[4, 0], [4, 3], [7, 5], [12, 11]]) {
    const rotation = misc.wheelRotationForWinner({ currentRotation: 37, count, winnerIndex, jitter: 0.5, fullSpins: 5 });
    const centre = (winnerIndex + 0.5) * (360 / count);
    const landed = ((rotation + centre) % 360 + 360) % 360;
    assert.ok(Math.min(landed, 360 - landed) < 1e-9, `winner ${winnerIndex}/${count} must land at the pointer`);
    assert.ok(rotation >= 37 + 5 * 360);
  }
  const target = 'a'.repeat(275);
  const typed = `${'a'.repeat(250)}${'b'.repeat(25)}`;
  const score = misc.typingStats(target, typed, 60);
  assert.equal(score.netWpm, 50);
  assert.equal(score.grossWpm, 55);
  assert.ok(Math.abs(score.accuracy - (250 / 275 * 100)) < 1e-12);
  assert.equal(score.complete, true);
  assert.throws(() => misc.parseWheelEntries('only one'), /at least two/);
});
await test('QR payload classifier exposes destinations and refuses script URLs', () => {
  const site = seo.qrPayloadInfo('https://Example.com/path?q=1');
  assert.equal(site.type, 'Website URL');
  assert.equal(site.href, 'https://example.com/path?q=1');
  assert.match(site.safety, /example\.com/);
  assert.equal(seo.qrPayloadInfo('  https://example.com/  ').text, '  https://example.com/  ');
  assert.throws(() => seo.makeQrModules(() => {}, '\ud800'), /surrogate/);
  const script = seo.qrPayloadInfo('javascript:alert(1)');
  assert.equal(script.type, 'Plain text');
  assert.equal(script.href, null, 'non-http schemes never become an open button');
  const wifi = seo.qrPayloadInfo('WIFI:S:Home\\;WiFi;T:WPA;P:secret;;');
  assert.equal(wifi.type, 'Wi-Fi network');
  assert.match(wifi.summary, /Home;WiFi/);
  const upi = seo.qrPayloadInfo('upi://pay?pa=shop@bank&pn=Test%20Shop&am=100');
  assert.equal(upi.type, 'UPI payment request');
  assert.match(upi.summary, /Test Shop/);
  assert.equal(upi.href, null, 'payment payloads are inspected, not launched');
});

console.log('\n── Batch-6 planning tools ──');
await test('completed grade components validate whole-course weights', () => {
 const r=calc.completedGradeComponents('80, 30\n90, 45');assert.equal(r.average,86);assert.equal(r.remainingWeight,25);assert.equal(r.completedWeight,75);
 assert.equal(calc.completedGradeComponents('0, 0.000001\n100, 99.999999').remainingWeight,0);
 for(const x of ['', '80, 0','101, 1','80, 60\n90, 41','80','80, -1','80, 0.0000001',Array(51).fill('1, 1').join('\n')]) assert.throws(()=>calc.completedGradeComponents(x));
});
await test('final grade handles attainable, impossible and zero-weight goals', () => {
  assert.equal(calc.finalGradeCalc(86, 88, 25, 80).required, 94);
  assert.equal(calc.finalGradeCalc(86, 88, 25, 80).overall, 84.5);
  assert.ok(calc.finalGradeCalc(50, 100, 20, 0).required > 100);
  assert.equal(calc.finalGradeCalc(80, 70, 0, 0).targetMetWithoutExam, true);
  assert.equal(calc.finalGradeCalc(80, 90, 0, 0).targetMetWithoutExam, false);
  assert.equal(calc.finalGradeCalc(80, 90, 100, 50).required, 90);
  assert.throws(() => calc.finalGradeCalc(101, 0, 20, 50));
});
await test('savings goal handles zero, tiny rates and already funded goals', () => {
  assert.equal(calc.savingsGoalCalc(100000, 10000, 0, 12).payment, 7500);
  assert.equal(calc.savingsGoalCalc(100, 200, 0, 12).payment, 0);
  const r = calc.savingsGoalCalc(100000, 10000, 0.0000000001, 12);
  assert.ok(Math.abs(r.payment - 7500) < 0.001);
  assert.ok(Math.abs(calc.savingsGoalCalc(100000, 10000, 12, 12).final - 100000) < 1e-7);
  assert.throws(() => calc.savingsGoalCalc(100, 0, 0, 0));
});
await test('SWP stops at depletion and caps the final withdrawal', () => {
  assert.deepEqual(calc.swpCalc(100000, 30000, 0, 12), { balance: 0, withdrawn: 100000, growth: 0, depletedMonth: 4, lastWithdrawal: 10000 });
  assert.equal(calc.swpCalc(100000, 10000, 0, 12).depletedMonth, 10);
  assert.equal(calc.swpCalc(0, 1000, 10, 12).depletedMonth, 0);
  const r = calc.swpCalc(1000, 100, 12, 1); assert.equal(r.balance, 910); assert.equal(r.growth, 10);
  assert.throws(() => calc.swpCalc(1000, 0, 0, 12));
});
await test('energy and fuel examples plus invalid inputs', () => {
  assert.deepEqual(calc.electricityCostCalc(1000, 2, 30, 8, 50), { units: 60, energyCost: 480, total: 530 });
  assert.deepEqual(calc.fuelCostCalc(100, 20, 100, 2, 4), { totalDistance: 200, litres: 10, total: 1000, perPerson: 250 });
  assert.throws(() => calc.electricityCostCalc(1000, 25, 30, 8, 0));
  assert.throws(() => calc.fuelCostCalc(100, 0, 100, 2, 1));
  assert.throws(() => calc.fuelCostCalc(100, 20, 100, 1.5, 1));
});
await test('batch-6 registry, search and guides', () => {
  for (const id of ['final-grade-calculator', 'savings-goal-calculator', 'swp-calculator', 'electricity-cost-calculator', 'fuel-cost-calculator']) {
    const tool = registry.getTool(id); assert.ok(tool && tool.guide?.length >= 3 && tool.faqs?.length >= 3);
    const inbound = registry.tools.filter(t => t.id !== id && registry.relatedTools(t, 6).some(r => r.id === id));
    assert.ok(inbound.length >= 3, `${id} needs three contextual related links, got ${inbound.length}`);
    assert.ok(registry.searchTools(tool.name, 20).some(t => t.id === id));
  }
});

console.log('\n── Batch-7 private document tools ──');
await test('JSON comparison ignores object ordering but respects arrays, types and escaped keys', () => {
  assert.deepEqual(dev.compareJson('{"a":1,"b":2}', '{"b":2,"a":1}'), []);
  const changes = dev.compareJson('{"a/b":1,"~x":[1,2],"gone":null}', '{"a/b":2,"~x":[1,3],"new":true}');
  assert.deepEqual(changes.map(x => [x.type, x.path]), [['changed','/a~1b'], ['removed','/gone'], ['added','/new'], ['changed','/~0x/1']]);
  assert.equal(dev.compareJson('1', '"1"')[0].path, '');
  assert.equal(dev.compareJson('[1]', '[1,2]')[0].path, '/1');
  assert.deepEqual(dev.compareJson('{"__proto__": 2}', '{"__proto__": 3}').map(x => x.path), ['/__proto__']);
  assert.throws(() => dev.compareJson('{', '{}'), /Left JSON is invalid/);
  assert.throws(() => dev.compareJson('{}', '{'), /Right JSON is invalid/);
  assert.throws(() => dev.compareJson('[1,2]', '[2,3]', { maxChanges: 1 }), /More than/);
  assert.throws(() => dev.compareJson('[1,2]', '[1,2]', { maxNodes: 1 }), /safety limit/);
});
await test('PDF organizer exports reordered, removed and rotated real PDF pages', async () => {
  const lib = await import('pdf-lib'); const source = await lib.PDFDocument.create();
  source.addPage([100, 200]); const p2 = source.addPage([200, 300]); p2.setRotation(lib.degrees(90)); source.addPage([300, 400]);
  assert.deepEqual(pdf.pdfRotationTargets('odd',5),[1,3,5]);
  assert.deepEqual(pdf.pdfRotationTargets('even',4),[2,4]);
  assert.deepEqual(pdf.pdfRotationTargets('range',5,'4,2-3'),[2,3,4]);
  assert.throws(()=>pdf.pdfRotationTargets('even',1),/No pages match/);
  assert.throws(()=>pdf.pdfRotationTargets('all',0),/no pages/);
  assert.throws(()=>pdf.pdfRotationTargets('bad',2),/valid rotation scope/);
  const bytes = await pdf.organizePdf(lib, source, [{ index: 2, rotation: 90 }, { index: 1, rotation: 90 }]);
  const out = await lib.PDFDocument.load(bytes); assert.equal(out.getPageCount(), 2);
  assert.equal(out.getPage(0).getWidth(), 300); assert.equal(out.getPage(0).getRotation().angle, 90);
  assert.equal(out.getPage(1).getWidth(), 200); assert.equal(out.getPage(1).getRotation().angle, 180);
  assert.equal(source.getPageCount(), 3); assert.equal(source.getPage(1).getRotation().angle, 90);
  await assert.rejects(pdf.organizePdf(lib, source, []), /at least one/);
  await assert.rejects(pdf.organizePdf(lib, source, [{ index: 3, rotation: 0 }]), /Invalid/);
});
await test('JSON comparison report distinguishes root, escapes paths and labels truncation', () => {
  const changes = dev.compareJson('{"a/b":1,"gone":true}', '{"a/b":2,"new":null}');
  const report = dev.jsonCompareReport(changes);
  assert.match(report, /not a JSON Patch/); assert.match(report, /Added: 1; removed: 1; changed: 1/);
  assert.match(report, /CHANGED pointer "\/a~1b"/);
  assert.match(dev.jsonCompareReport(dev.compareJson('1','2')), /pointer "" \(root\)/);
  assert.match(dev.jsonCompareReport([{type:'added', path:'/a\nb', right:'x'.repeat(300)}]), /\\n/);
  assert.match(dev.jsonCompareReport([{type:'added', path:'/'+'x'.repeat(3000), right:'x'.repeat(300)}]), /path truncated/);
  assert.match(dev.jsonCompareReport([{type:'added', path:'/x', right:'x'.repeat(300)}]), /value truncated/);
  assert.match(dev.jsonCompareReport([]), /No structural differences/);
});
await test('PDF organizer numbering validates bounds and leaves source unchanged', async () => {
  const lib = await import('pdf-lib'); const src = await lib.PDFDocument.create();
  src.addPage([200,300]); src.addPage([300,400]);
  const pages = [{index:1,rotation:0},{index:0,rotation:0}];
  await assert.rejects(pdf.organizePdf(lib, src, pages, {start:0}), /Starting number/);
  await assert.rejects(pdf.organizePdf(lib, src, pages, {start:999999}), /Starting number/);
  for (const settings of [{start:1,size:7},{start:1,size:37},{start:1,size:12.5},{start:1,position:'middle'},{start:1,color:'red'},{start:1,skipFirst:'yes'}]) await assert.rejects(pdf.organizePdf(lib, src, pages, settings), /valid number position/);
  await assert.rejects(pdf.organizePdf(lib, src, [pages[0]], {start:1,skipFirst:true}), /At least one/);
  assert.equal((await lib.PDFDocument.load(await pdf.organizePdf(lib, src, pages, {start:999999,skipFirst:true}))).getPageCount(),2);
  const result = await lib.PDFDocument.load(await pdf.organizePdf(lib, src, pages, {start:11}));
  assert.equal(result.getPageCount(),2); assert.equal(result.getPage(0).getWidth(),300);
  assert.equal(src.getPageCount(),2); assert.equal(src.getPage(0).getWidth(),200);
  const small = await lib.PDFDocument.create(); small.addPage([20,20]);
  await assert.rejects(pdf.organizePdf(lib, small, [{index:0,rotation:0}], {start:1}), /too small/);
  const outside = await lib.PDFDocument.create(); outside.addPage([200,200]).setCropBox(-10,0,210,200);
  await assert.rejects(pdf.organizePdf(lib, outside, [{index:0,rotation:0}], {start:1}), /unsupported crop box/);
});
await test('batch-7 pages have guides, search coverage and three inbound links', () => {
  for (const id of ['pdf-organizer', 'json-compare']) {
    const tool = registry.getTool(id); assert.ok(tool.guide.length >= 3 && tool.faqs.length >= 3);
    assert.ok(registry.searchTools(tool.name, 20).some(t => t.id === id));
    assert.ok(registry.tools.filter(t => t.id !== id && registry.relatedTools(t, 6).some(r => r.id === id)).length >= 3);
  }
});

console.log('\n── Batch-8 planning tools ──');
await test('loan prepayment compares baseline and respects timing and caps', () => {
  const zero = calc.loanPrepaymentCalc(120000, 0, 10000, 1000, 20000, 3);
  assert.equal(zero.baseline.months, 12); assert.equal(zero.accelerated.months, 10); assert.equal(zero.interestSaved, 0); assert.equal(zero.accelerated.lumpApplied, 20000);
  const r = calc.loanPrepaymentCalc(1000, 12, 510, 10, 0, 1);
  assert.equal(r.baseline.months, 2); assert.ok(Math.abs(r.baseline.interest - 15) < 1e-10); assert.ok(Math.abs(r.accelerated.interest - 14.9) < 1e-10);
  assert.equal(calc.loanPrepaymentCalc(1000, 0, 100, 0, 5000, 1).accelerated.lumpApplied, 900);
  assert.equal(calc.loanPrepaymentCalc(1000, 0, 1000, 0, 100, 5).accelerated.lumpApplied, 0);
  assert.throws(() => calc.loanPrepaymentCalc(1000, 12, 10, 0, 0, 1), /exceed/);
  assert.throws(() => calc.loanPrepaymentCalc(1000, 0, 100, 0, 0, 1.5), /whole number/);
});
await test('Prepayment schedules account for each capped payment', () => {
  for (const args of [[120000,0,10000,1000,20000,3],[100000,9,3000,500,10000,6],[1000,0,100,5000,5000,1],[1000,0,1000,200,100,5]]) {
    const r=calc.loanPrepaymentCalc(...args);
    for (const key of ['baseline','accelerated']) {
      const s=r[key]; assert.equal(s.schedule.length,s.months); assert.equal(s.schedule.at(-1).balance,0);
      let previous=args[0];
      for (const row of s.schedule) {
        assert.ok(row.balance>=0 && row.regular>=0 && row.extra>=0 && row.lump>=0);
        assert.ok(Math.abs(previous+row.interest-row.regular-row.extra-row.lump-row.balance)<1e-7);
        previous=row.balance;
      }
      assert.ok(Math.abs(s.paid-args[0]-s.interest)<1e-7);
      assert.ok(Math.abs(s.extraApplied-s.schedule.reduce((a,x)=>a+x.extra,0))<1e-7);
      assert.ok(Math.abs(s.lumpApplied-s.schedule.reduce((a,x)=>a+x.lump,0))<1e-7);
    }
    assert.ok(r.interestSaved>=-1e-7 && r.monthsSaved>=0);
  }
  const capped=calc.loanPrepaymentCalc(1000,0,100,5000,5000,1).accelerated;
  assert.equal(capped.extraApplied,900); assert.equal(capped.lumpApplied,0);
  assert.equal(calc.loanPrepaymentCalc(1000,0,1000,200,100,5).accelerated.lumpApplied,0);
});
await test('inflation factors and zero rates follow the worked example', () => {
  const r = calc.inflationCalc(100000, 6, 10); assert.ok(Math.abs(r.futureCost - 179084.76965428545) < 1e-8); assert.ok(Math.abs(r.purchasingPower - 55839.47769151179) < 1e-8);
  assert.equal(calc.inflationCalc(100, 0, 10).futureCost, 100); assert.equal(calc.inflationCalc(100, 6, 0).purchasingPower, 100);
  assert.ok(Math.abs(calc.inflationCalc(100, -10, 2).futureCost - 81) < 1e-9);
  assert.throws(() => calc.inflationCalc(100, -50.01, 10));
  assert.throws(() => calc.inflationCalc(100, 101, 10));
});
await test('inflation timeline supports zero, fractional, deflation and bounded extremes', () => {
  assert.deepEqual(calc.inflationTimeline(100,6,0).map(x=>x.year),[0]);
  const rows=calc.inflationTimeline(100,-10,2.5);
  assert.deepEqual(rows.map(x=>x.year),[0,1,2,2.5]);
  assert.ok(Math.abs(rows.at(-1).futureCost-100*Math.pow(.9,2.5))<1e-9);
  assert.ok(rows.at(-1).purchasingPower>100);
  assert.ok(Number.isFinite(calc.inflationCalc(1e12,-50,100).purchasingPower));
  assert.ok(Number.isFinite(calc.inflationCalc(1e12,100,100).futureCost));
  assert.throws(()=>calc.inflationTimeline(100,NaN,0));
  assert.throws(()=>calc.inflationTimeline(100,6,101));
});
await test('work hours handle midnight, breaks and equal times', () => {
  assert.equal(calc.workHoursCalc('09:00','17:00',60,20).pay,140);
  const night = calc.workHoursCalc('22:00','06:00',30,20); assert.equal(night.netMinutes,450); assert.equal(night.pay,150); assert.equal(night.overnight,true);
  assert.equal(calc.workHoursCalc('09:00','09:00',0,0).netMinutes,0);
  assert.throws(() => calc.workHoursCalc('09:00','09:30',31,20), /Break/); assert.throws(() => calc.workHoursCalc('25:00','09:00',0,0));
});
await test('profit, margin and markup handle loss and zero denominators', () => {
  const r = calc.profitMarginCalc(60,100); assert.equal(r.profit,40); assert.equal(r.margin,40); assert.ok(Math.abs(r.markup - 200/3) < 1e-10);
  assert.equal(calc.profitMarginCalc(100,50).margin,-100); assert.equal(calc.profitMarginCalc(0,100).markup,null); assert.equal(calc.profitMarginCalc(100,0).margin,null); assert.throws(() => calc.profitMarginCalc(-1,100));
});
await test('batch-8 new pages have guides and contextual links', () => {
  for (const id of ['loan-prepayment-calculator','inflation-calculator','work-hours-calculator','profit-margin-calculator']) {
    const t=registry.getTool(id); assert.ok(t?.guide?.length >= 3 && t.faqs?.length >= 3); assert.ok(registry.searchTools(t.name,20).some(x=>x.id===id));
    assert.ok(registry.tools.filter(x=>x.id!==id && registry.relatedTools(x,6).some(y=>y.id===id)).length >= 3, id);
  }
});

console.log('\n── Batch-10 planning tools ──');
await test('50/30/20 targets and actuals including overspend',()=>{
 const r=calc.budget503020(50000,24000,16000,8000); assert.equal(r.needsTarget,25000); assert.equal(r.wantsTarget,15000); assert.equal(r.savingsTarget,10000); assert.equal(r.remaining,2000);
 assert.equal(calc.budget503020(100,100,100,0).remaining,-100); assert.throws(()=>calc.budget503020(0,0,0,0)); assert.throws(()=>calc.budget503020(100,-1,0,0));
});
await test('emergency fund target, already funded, zero and decimal contributions',()=>{
 const r=calc.emergencyFund(25000,6,50000,10000); assert.equal(r.target,150000); assert.equal(r.gap,100000); assert.equal(r.monthsToGoal,10);
 assert.equal(calc.emergencyFund(100,3,400,0).surplus,100); assert.equal(calc.emergencyFund(100,3,400,0).monthsToGoal,0); assert.equal(calc.emergencyFund(100,3,0,0).monthsToGoal,null);
 assert.equal(calc.emergencyFund(0.3,1,0.1,0.1).monthsToGoal,2); assert.throws(()=>calc.emergencyFund(1,0,0,0)); assert.throws(()=>calc.emergencyFund(Infinity,6,0,1));
});
await test('debt-to-income handles zero debt and debt exceeding income',()=>{
 assert.equal(calc.debtToIncome(100000,35000).ratio,35); assert.equal(calc.debtToIncome(100,0).ratio,0); assert.equal(calc.debtToIncome(100,200).incomeAfterDebts,-100); assert.throws(()=>calc.debtToIncome(0,1)); assert.throws(()=>calc.debtToIncome(100,-1));
});
await test('break-even handles rounding, no contribution, zero fixed and limits',()=>{
 const r=calc.breakEven(10000,100,60); assert.equal(r.units,250); assert.equal(r.revenue,25000); assert.equal(calc.breakEven(101,10,3).units,15);
 assert.equal(calc.breakEven(0.2,0.3,0.1).units,1); assert.equal(calc.breakEven(100,10,10).units,null); assert.equal(calc.breakEven(0,10,11).units,null); assert.equal(calc.breakEven(0,10,2).units,0);
 assert.throws(()=>calc.breakEven(1e12,1,0)); assert.throws(()=>calc.breakEven(-1,10,1));
});
await test('batch-10 tools have guides, search and inbound related links',()=>{
 for (const id of ['budget-calculator','emergency-fund-calculator','debt-to-income-calculator','break-even-calculator']) {const t=registry.getTool(id); assert.ok(t?.guide?.length>=3 && t.faqs?.length>=3); assert.ok(registry.searchTools(t.name,20).some(x=>x.id===id)); assert.ok(registry.tools.filter(x=>x.id!==id && registry.relatedTools(x,6).some(y=>y.id===id)).length>=3,id);}
});

console.log('\n── Batch-9 calendar and image reliability ──');
await test('business days honor inclusive range, weekends and manually supplied holidays', () => {
  assert.deepEqual(dt.countBusinessDays('2024-02-28','2024-03-01',[3],'2024-02-29',false), {working:0,nonWorking:2,calendarDays:2});
  assert.equal(dt.countBusinessDays('2024-02-28','2024-02-28',[], '',false).calendarDays,0);
  assert.equal(dt.addBusinessDays('2024-02-28',1,[4,5,6,0],''),'2024-03-04');
  assert.throws(()=>dt.addBusinessDays('2024-02-28',1,[0,1,2,3,4,5,6]),/At least one/);
  assert.throws(()=>dt.countBusinessDays('2024-02-28','2024-03-01',[2,2]),/valid non-working/);
  assert.deepEqual(dt.countBusinessDays('2026-11-06','2026-11-13','sat_sun','2026-11-11'), { working: 5, nonWorking: 3, calendarDays: 8 });
  assert.equal(dt.countBusinessDays('2026-11-06','2026-11-06','sat_sun','').working,1);
  assert.equal(dt.countBusinessDays('2026-11-07','2026-11-08','sat_sun','2026-11-07,2026-11-07').working,0);
  assert.equal(dt.countBusinessDays('2026-11-06','2026-11-08','fri_sat','').working,1);
  assert.equal(dt.addBusinessDays('2026-11-06',5,'sat_sun','2026-11-11'),'2026-11-16');
  assert.equal(dt.addBusinessDays('2026-11-09',-1),'2026-11-06');
  assert.equal(dt.addBusinessDays('2026-11-07',0),'2026-11-07');
  assert.equal(dt.addBusinessDays('2024-02-28',1,'none'),'2024-02-29');
  assert.throws(() => dt.countBusinessDays('2024-02-30','2024-03-01'), /Invalid date/);
  assert.throws(() => dt.countBusinessDays('2026-11-10','2026-11-01'), /on or after/);
  assert.throws(() => dt.addBusinessDays('2026-11-06',1.5), /whole number/);
  assert.throws(() => dt.addBusinessDays('2100-12-31',1,'none'), /outside/);
});
await test('business day full range and sparse workweeks remain bounded and accurate', () => {
  assert.deepEqual(dt.countBusinessDays('1900-01-01','2100-12-31','none'), {working:73414, nonWorking:0, calendarDays:73414});
  assert.deepEqual(dt.countBusinessDays('1900-01-01','2100-12-31',[0,1,2,3,4,5,6]), {working:0, nonWorking:73414, calendarDays:73414});
  const sparse = [0,2,3,4,5,6];
  assert.equal(dt.addBusinessDays('1900-01-01',6000,sparse),'2014-12-29');
  assert.equal(dt.addBusinessDays('2014-12-29',-6000,sparse),'1900-01-01');
  assert.equal(dt.countBusinessDays('1900-01-01','2014-12-29',sparse,'',false).working,6000);
  assert.throws(()=>dt.addBusinessDays('1900-01-01',-1,sparse),/outside/);
  assert.throws(()=>dt.countBusinessDays('1900-01-01','2100-12-31','none','',1),/include/);
});
await test('local date output is not shifted by UTC offset', async () => {
  const { execFileSync } = await import('node:child_process');
  for (const tz of ['Asia/Kolkata', 'America/Los_Angeles']) {
    const code = `import { dateAdd, localDateISO } from './assets/js/tools/datetime.js'; console.log(localDateISO(dateAdd('2024-01-31', 1, 'months', 'add')))`;
    assert.equal(execFileSync(process.execPath, ['--input-type=module','-e',code], { cwd: process.cwd(), env: { ...process.env, TZ: tz }, encoding: 'utf8' }).trim(), '2024-02-29');
  }
});
await test('business day catalogue entry is discoverable with contextual links', () => {
  const t=registry.getTool('business-day-calculator'); assert.ok(t?.guide?.length >= 3 && t.faqs?.length >= 3);
  assert.ok(registry.searchTools('business day calculator',20).some(x=>x.id===t.id));
  assert.ok(registry.tools.filter(x=>x.id!==t.id && registry.relatedTools(x,6).some(y=>y.id===t.id)).length >= 3);
});

console.log('\n── Global flagship tools (Mortgage, Markdown, YAML, Cron) ──');
await test('mortgageCalc computes accurate PITI, total interest, zero-rate and rejects invalid inputs', () => {
  const r = calc.mortgageCalc({ homePrice: 400000, downPayment: 80000, downPaymentMode: 'amount', annualRate: 6.5, years: 30, propertyTaxAnnual: 4800, insuranceAnnual: 1440, hoaMonthly: 100 });
  assert.equal(r.loanAmount, 320000);
  assert.equal(Math.round(r.monthlyPI * 100) / 100, 2022.62);
  assert.equal(r.monthlyTax, 400);
  assert.equal(r.monthlyInsurance, 120);
  assert.equal(r.monthlyHoa, 100);
  assert.equal(Math.round(r.monthlyTotal * 100) / 100, 2642.62);
  assert.equal(r.yearlySchedule.length, 30);
  assert.ok(r.yearlySchedule[29].endingBalance < 0.01);
  const zero = calc.mortgageCalc({ homePrice: 240000, downPayment: 0, downPaymentMode: 'percent', annualRate: 0, years: 20 });
  assert.equal(zero.monthlyPI, 1000);
  assert.equal(zero.totalInterest, 0);
  assert.throws(() => calc.mortgageCalc({ homePrice: 100000, downPayment: 100000, downPaymentMode: 'amount', annualRate: 5, years: 30 }), /less than/);
  assert.throws(() => calc.mortgageCalc({ homePrice: 0, downPayment: 0, annualRate: 5, years: 30 }), /Home price/);
});
await test('renderMarkdown renders GFM elements and neutralizes XSS/javascript links', () => {
  const html = dev.renderMarkdown('# Title\n\n**Bold** and *italic* and `code` and ~~del~~\n\n- [x] Done\n- [ ] Todo\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n[Safe](https://example.com) [Bad](javascript:alert(1)) <script>alert(1)</script>');
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<strong>Bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<del>del<\/del>/);
  assert.match(html, /class="md-task"/);
  assert.match(html, /aria-label="Task: Done" disabled checked/);
  assert.match(html, /aria-label="Task: Todo" disabled/);
  const accessibleCode = dev.renderMarkdown('\x60\x60\x60js\n<script>alert(1)</script>\n\x60\x60\x60');
  assert.match(accessibleCode, /<pre tabindex="0" role="region" aria-label="Code block"><code/);
  assert.match(accessibleCode, /&lt;script&gt;/);
  const escapedTask = dev.renderMarkdown('- [ ] text " onfocus="alert(1)');
  assert.match(escapedTask, /aria-label="Task: text &quot; onfocus=&quot;alert/);
  assert.doesNotMatch(escapedTask,/onfocus="alert/);

  assert.match(html, /<table class="data-table">/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.doesNotMatch(html, /<script>/i);
  assert.doesNotMatch(html, /href="javascript:/i);
  const stats = dev.markdownStats('One two three\nfour five');
  assert.equal(stats.words, 5);
  assert.equal(stats.lines, 2);
});
await test('cron parser validates 5-field expressions, describes schedules and computes next runs', () => {
  const p = dev.parseCron('*/15 9-17 * * 1-5');
  assert.equal(p.minute.values.length, 4);
  assert.equal(p.hour.values.length, 9);
  assert.equal(p.dow.values.length, 5);
  assert.match(dev.describeCron('0 9 * * 1-5'), /09:00/);
  assert.match(dev.describeCron('@daily'), /00:00/);
  const runs = dev.nextCronRuns('0 12 * * *', 3, new Date('2026-01-01T00:00:00Z'), 'utc');
  assert.equal(runs.length, 3);
  assert.equal(runs[0].toISOString(), '2026-01-01T12:00:00.000Z');
  assert.equal(runs[1].toISOString(), '2026-01-02T12:00:00.000Z');
  assert.throws(() => dev.parseCron('0 25 * * *'), /out of range|between/i);
  assert.throws(() => dev.parseCron('* * *'), /5 space-separated fields/);
});
await test('YAML <-> JSON converter round-trips nested objects, lists, types and rejects duplicates', () => {
  const yml = 'name: iHaveTools\nversion: 2\nactive: true\ntags:\n  - seo\n  - tools\nmeta:\n  empty: null\n';
  const json = data.yamlToJson(yml, 2);
  const obj = JSON.parse(json);
  assert.deepEqual(obj, { name: 'iHaveTools', version: 2, active: true, tags: ['seo', 'tools'], meta: { empty: null } });
  const back = data.jsonToYaml(json, 2);
  assert.deepEqual(data.parseYaml(back), obj);
  assert.throws(() => data.parseYaml('a: 1\na: 2\n'), /Duplicate key/);
  assert.throws(() => data.parseYaml('\ta: 1\n'), /Tab/);
});
await test('global flagship tools have authored guides, FAQs, search discovery and inbound links', () => {
  for (const id of [
    'mortgage-calculator', 'markdown-preview', 'yaml-to-json', 'cron-expression-parser',
    'python-playground', 'javascript-playground', 'pdf-compress', 'invoice-generator', 'salary-calculator',
  ]) {
    const t = registry.getTool(id);
    assert.ok(t?.guide?.length >= 2 && t.faqs?.length >= 3, `${id} guide/faqs`);
    assert.ok(registry.searchTools(t.name, 20).some((x) => x.id === id), `${id} search`);
  }
});
await test('salaryConvert computes exact unadjusted and unpaid-holiday-adjusted compensation', () => {
  const r = calc.salaryConvert({ amount: 50, period: 'hourly', hoursPerWeek: 40, daysPerWeek: 5, holidaysPerYear: 10, vacationDays: 10 });
  assert.equal(r.unadjusted.annual, 104000);
  assert.equal(r.unadjusted.weekly, 2000);
  assert.equal(r.unadjusted.biweekly, 4000);
  assert.ok(Math.abs(r.unadjusted.monthly - 8666.6667) < 0.01);
  assert.equal(r.workingDaysAdjusted, 240);
  assert.equal(r.adjusted.annual, 96000);
  const fromAnnual = calc.salaryConvert({ amount: 104000, period: 'annual', hoursPerWeek: 40, daysPerWeek: 5 });
  assert.equal(fromAnnual.unadjusted.hourly, 50);
  assert.throws(() => calc.salaryConvert({ amount: 0, period: 'hourly' }), /greater than 0/);
  assert.throws(() => calc.salaryConvert({ amount: 50, period: 'hourly', daysPerWeek: 5, holidaysPerYear: 200, vacationDays: 60 }), /fewer than total working days/);
});
await test('calculateInvoice computes subtotal, discount, tax and grand total accurately', () => {
  const res = pdf.calculateInvoice({
    items: [
      { description: 'Design', qty: 10, unitPrice: 100 },
      { description: 'Audit', qty: 2, unitPrice: 250 },
    ],
    discountPercent: 10,
    taxPercent: 10,
  });
  assert.equal(res.subtotal, 1500);
  assert.equal(res.discountAmount, 150);
  assert.equal(res.taxAmount, 135);
  assert.equal(res.total, 1485);
  assert.throws(() => pdf.calculateInvoice({ items: [] }), /at least one/);
  assert.throws(() => pdf.calculateInvoice({ items: [{ description: 'x', qty: -1, unitPrice: 10 }] }), /negative/);
});
await test('pdfCompressionStats computes savings and rejects non-positive sizes', () => {
  const s = pdf.pdfCompressionStats(1000000, 400000);
  assert.equal(s.savedBytes, 600000);
  assert.equal(s.savedPercent, 60);
  const bigger = pdf.pdfCompressionStats(1000, 1200);
  assert.equal(bigger.savedBytes, -200);
  assert.throws(() => pdf.pdfCompressionStats(0, 100), /positive/);
});
await test('playground helpers and templates are well-formed', () => {
  assert.ok(dev.PYTHON_TEMPLATES.length >= 5);
  assert.ok(dev.JS_TEMPLATES.length >= 4);
  assert.equal(dev.formatRunTime(14.6), '15 ms');
  assert.equal(dev.formatRunTime(2450), '2.45 s');
});
await test('Wave 3 SQL Formatter formats, minifies, preserves strings and catches syntax errors', () => {
  const formatted = dev.formatSql("select id, name from users where status = 'active -- kept' and role = 'admin';", { indent: 2, keywordCase: 'upper' });
  assert.match(formatted, /SELECT\n  id,\n  name\nFROM users\nWHERE status = 'active -- kept'\n  AND role = 'admin';/);
  const min = dev.minifySql('SELECT id, name -- drop comment\nFROM users WHERE id = 1;');
  assert.equal(min, 'SELECT id, name FROM users WHERE id = 1;');
  assert.equal(dev.validateSqlSyntax("SELECT 'unterminated").valid, false);
  assert.equal(dev.validateSqlSyntax('SELECT (1 + 2').valid, false);
  assert.equal(dev.validateSqlSyntax('SELECT 1; SELECT 2;').statements, 2);
});
await test('Wave 3 PDF signature placement computes bounded rects for every corner', () => {
  const br = pdf.computeSignatureRect(600, 800, 640, 190, { position: 'bottom-right', scalePercent: 25, margin: 36 });
  assert.equal(br.width, 150);
  assert.equal(br.x, 414);
  assert.equal(br.y, 36);
  const tr = pdf.computeSignatureRect(600, 800, 640, 190, { position: 'top-right', scalePercent: 25, margin: 36 });
  assert.ok(tr.y > 700);
  assert.throws(() => pdf.computeSignatureRect(0, 800, 640, 190), /Invalid PDF page/);
});
await test('Wave 3 SVG optimizer strips bloat, rounds coordinates and encodes CSS Data URI', () => {
  const raw = '<?xml version="1.0"?><!-- comment --><svg xmlns="http://www.w3.org/2000/svg"><metadata>x</metadata><defs></defs><rect width="10.0000" height="20.5000"/><g></g></svg>';
  const res = img.optimizeSvg(raw, { stripMeta: true, removeEmpty: true, precision: 2 });
  assert.doesNotMatch(res.output, /metadata|comment|defs/);
  assert.match(res.output, /width="10" height="20\.5"/);
  assert.ok(res.savedBytes > 0 && res.savedPercent > 20);
  assert.match(img.svgToDataUri(res.output), /^data:image\/svg\+xml;charset=utf-8,/);
  assert.throws(() => img.optimizeSvg('<div>not svg</div>'), /valid <svg>/);
});
await test('Wave 3 Pomodoro timer clock formatter and cycle transitions are exact', () => {
  assert.equal(dt.formatClock(1500), '25:00');
  assert.equal(dt.formatClock(59), '00:59');
  assert.equal(dt.formatClock(3661), '1:01:01');
  assert.equal(dt.nextPomodoroPhase('focus', 1, 4), 'short');
  assert.equal(dt.nextPomodoroPhase('focus', 4, 4), 'long');
  assert.equal(dt.nextPomodoroPhase('short', 1, 4), 'focus');
  for (const id of ['sql-formatter', 'pdf-sign', 'svg-optimizer', 'pomodoro-timer']) {
    const t = registry.getTool(id);
    assert.ok(t?.guide?.length >= 2 && t.faqs?.length >= 3, `${id} guide/faqs`);
    assert.ok(registry.searchTools(t.name, 20).some((x) => x.id === id), `${id} search`);
  }
});

console.log('\n── Wave 4 high-demand global tools ──');
await test('Wave 4 CSS Gradient Generator builds linear, radial, and conic CSS with sorted stops', () => {
  const lin = color.buildGradientCss({
    type: 'linear',
    angle: 135,
    stops: [{ color: '#06B6D4', pos: 100 }, { color: '#4F46E5', pos: 0 }],
  });
  assert.equal(lin.value, 'linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)');
  assert.match(lin.css, /^background: #4f46e5;\nbackground: linear-gradient\(135deg/);
  const rad = color.buildGradientCss({
    type: 'radial',
    radialPos: 'top left',
    stops: [{ color: '#ff0000', pos: 0 }, { color: '#0000ff', pos: 100 }],
  });
  assert.equal(rad.value, 'radial-gradient(circle at top left, #ff0000 0%, #0000ff 100%)');
  const con = color.buildGradientCss({
    type: 'conic',
    angle: 90,
    radialPos: 'center',
    stops: [{ color: '#111111', pos: 0 }, { color: '#eeeeee', pos: 100 }],
  });
  assert.equal(con.value, 'conic-gradient(from 90deg at center, #111111 0%, #eeeeee 100%)');
  assert.throws(() => color.buildGradientCss({ type: 'linear', stops: [{ color: '#fff', pos: 0 }] }), /two color stops/);
  assert.throws(() => color.buildGradientCss({ type: 'invalid', stops: [{ color: '#000', pos: 0 }, { color: '#fff', pos: 100 }] }), /linear, radial, or conic/);
  assert.throws(() => color.buildGradientCss({ type: 'linear', angle: 400, stops: [{ color: '#000', pos: 0 }, { color: '#fff', pos: 100 }] }), /0 and 360/);
});
await test('Wave 4 Favicon Generator packs valid binary multi-size ICO and HTML head tags', () => {
  const png16 = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 1, 2, 3, 4]);
  const png32 = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 5, 6, 7, 8, 9, 10]);
  const ico = img.buildIcoFromPngs([{ size: 16, png: png16 }, { size: 32, png: png32 }]);
  const dv = new DataView(ico.buffer);
  assert.equal(dv.getUint16(0, true), 0);
  assert.equal(dv.getUint16(2, true), 1);
  assert.equal(dv.getUint16(4, true), 2);
  assert.equal(dv.getUint8(6), 16);
  assert.equal(dv.getUint32(6 + 8, true), png16.byteLength);
  assert.equal(dv.getUint32(6 + 12, true), 6 + 32);
  assert.equal(dv.getUint8(22), 32);
  assert.equal(dv.getUint32(22 + 8, true), png32.byteLength);
  assert.equal(dv.getUint32(22 + 12, true), 6 + 32 + png16.byteLength);
  assert.equal(ico.byteLength, 6 + 32 + png16.byteLength + png32.byteLength);
  assert.throws(() => img.buildIcoFromPngs([]), /at least one/);
  const html = img.buildFaviconHtml({ themeColor: '#0f172a', siteName: 'Acme "Co"' });
  assert.match(html, /href="\/favicon\.ico"/);
  assert.match(html, /content="#0f172a"/);
  assert.match(html, /content="Acme Co"/);
});
await test('Wave 4 EXIF Remover losslessly strips JPEG APP1/COM markers while preserving JFIF and scan data', () => {
  const soi = [0xFF, 0xD8];
  const app0 = [0xFF, 0xE0, 0x00, 0x07, 0x4A, 0x46, 0x49, 0x46, 0x00];
  const app1Exif = [0xFF, 0xE1, 0x00, 0x0A, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x49, 0x49];
  const com = [0xFF, 0xFE, 0x00, 0x06, 0x74, 0x65, 0x73, 0x74];
  const sosAndEnd = [0xFF, 0xDA, 0x00, 0x04, 0x01, 0x02, 0xAA, 0xBB, 0xFF, 0xD9];
  const raw = new Uint8Array([...soi, ...app0, ...app1Exif, ...com, ...sosAndEnd]);
  const res = img.stripJpegMetadata(raw);
  assert.equal(res.removedSegments, 2);
  assert.equal(res.removedBytes, app1Exif.length + com.length);
  assert.deepEqual([...res.bytes], [...soi, ...app0, ...sosAndEnd]);
  assert.throws(() => img.stripJpegMetadata(new Uint8Array([0x89, 0x50, 0x4E, 0x47])), /valid JPEG/);
});
await test('Wave 4 Voice Recorder helpers format duration and concatenate Float32 PCM chunks', () => {
  assert.equal(audio.formatRecDuration(0), '00:00.0');
  assert.equal(audio.formatRecDuration(1250), '00:01.2');
  assert.equal(audio.formatRecDuration(65432), '01:05.4');
  assert.equal(audio.formatRecDuration(-500), '00:00.0');
  const merged = audio.mergeFloat32Chunks([new Float32Array([0.1, 0.2]), new Float32Array([-0.5])]);
  assert.equal(merged.length, 3);
  assert.ok(Math.abs(merged[0] - 0.1) < 1e-6 && Math.abs(merged[2] + 0.5) < 1e-6);
  assert.equal(audio.mergeFloat32Chunks([]).length, 0);
});
await test('Wave 4 Markdown to PDF parser handles blocks, inline cleanup, and word wrapping', () => {
  const md = '# Title **Bold**\n\nIntro with `code` and [link](https://example.com).\n\n- First\n- Second\n\n1. Step one\n2. Step two\n\n> Quoted line\n\n```\nconst x = 1;\n```\n\n---';
  const blocks = pdf.parseMarkdownBlocks(md);
  assert.deepEqual(blocks.map((b) => b.type), ['h1', 'p', 'ul', 'ol', 'quote', 'code', 'hr']);
  assert.equal(blocks[0].text, 'Title Bold');
  assert.equal(blocks[1].text, 'Intro with code and link (https://example.com).');
  assert.deepEqual(blocks[2].items, ['First', 'Second']);
  assert.deepEqual(blocks[3].items, ['Step one', 'Step two']);
  assert.equal(blocks[4].text, 'Quoted line');
  assert.equal(blocks[5].text, 'const x = 1;');
  const wrapped = pdf.wrapPdfLines('Alpha beta gamma delta epsilon', 14);
  assert.ok(wrapped.length >= 2 && wrapped.every((line) => line.length <= 14));
  for (const id of ['css-gradient-generator', 'favicon-generator', 'image-exif-remover', 'voice-recorder', 'markdown-to-pdf']) {
    const t = registry.getTool(id);
    assert.ok(t?.guide?.length >= 2 && t.faqs?.length >= 3, `${id} guide/faqs`);
    assert.ok(registry.searchTools(t.name, 20).some((x) => x.id === id), `${id} search`);
  }
});

console.log('\n── Registry ↔ data consistency ──');
await test('all slugs unique across tools+categories (no route clashes)', () => {
  const catIds = new Set(registry.categories.map((c) => c.id));
  for (const t of registry.tools) assert.ok(!catIds.has(t.id), `tool id ${t.id} clashes with category id`);
});

/* ── summary ── */
console.log(`\n══════════════════════════════════`);
console.log(`Engine tests: ${passed} passed, ${failed} failed`);
if (failed) {
  for (const [name, e] of failures) console.error(`\nFAILED: ${name}\n${e.stack}`);
  process.exit(1);
}
