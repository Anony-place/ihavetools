// Publish only the files the static website needs. Never copy build scripts,
// reports, git metadata, dependencies, source registry or developer configs.
import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=dirname(dirname(fileURLToPath(import.meta.url))), out=resolve(root,'dist');
rmSync(out,{recursive:true,force:true}); mkdirSync(out,{recursive:true});
const publicFiles=['index.html','404.html','offline.html','robots.txt','sitemap.xml','llms.txt','manifest.webmanifest','sw.js','assets','tools','categories','guides','about','privacy-policy','terms'];
for (const name of publicFiles) {
 const src=resolve(root,name); if(!existsSync(src)) throw Error(`Missing public asset: ${name}`);
 cpSync(src,resolve(out,name),{recursive:true,filter:(path)=>!/(?:^|[/\\])(?:registry\.js|registry-seo-content\.js)$/.test(path)});
}
console.log('Production package ready in dist/ (public assets only)');
