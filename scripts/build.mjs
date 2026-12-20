import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { resolve, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(root,process.argv[2]||'dist');
const relativeOut=relative(root,out);
if(!relativeOut||relativeOut.startsWith('..'+sep)||relativeOut==='..'||existsSync(out)){
  throw new Error('Build into a new directory within the project (default: dist).');
}
const pages=['index.html','legal.html'];
const publicFiles=['robots.txt','sitemap.xml'];
const codeFiles=readdirSync(root).filter(name=>/\.(css|js)$/.test(name)).sort();
const hash=createHash('sha256');
function hashFile(name){
  hash.update(name).update('\0').update(readFileSync(join(root,name))).update('\0');
}
for(const name of [...pages,...publicFiles,...codeFiles])hashFile(name);
function hashDir(dir){
  for(const entry of readdirSync(join(root,dir),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const name=dir+'/'+entry.name;
    if(entry.isDirectory())hashDir(name);
    else if(entry.isFile())hashFile(name);
  }
}
hashDir('assets');
const version='r-'+hash.digest('hex').slice(0,20);
const folder='v/'+version;
const dest=join(out,folder);
mkdirSync(dest,{recursive:true});
for(const name of codeFiles)cpSync(join(root,name),join(dest,name));
cpSync(join(root,'assets'),join(dest,'assets'),{recursive:true});
for(const name of pages){
  let html=readFileSync(join(root,name),'utf8');
  if(!/<meta name="station-build" content="[^"]+">/.test(html))throw new Error('Missing version meta in '+name);
  html=html.replace(/(<meta name="station-build" content=")[^"]+(")/,(_,a,b)=>a+version+b);
  // Embed the updater in HTML so a cached document can recover even if
  // its old fingerprinted script files no longer exist.
  html=html.replace('<script src="auto-update.js" defer></script>',()=>'<script>'+readFileSync(join(root,'auto-update.js'),'utf8')+'</script>');
  // HTML documents and anchors remain at stable relative URLs. Every
  // stylesheet, script and image instead receives a unique release path.
  html=html.replace(/\b(src|href|content)="((?:(?:\.\/)?assets\/[^"]+|(?:\.\/)?[^"/]+\.(?:css|js)))"/g,
    (_,attr,path)=>attr+'="'+folder+'/'+path.replace(/^\.\//,'')+'"');
  writeFileSync(join(out,name),html);
}
for(const name of publicFiles)cpSync(join(root,name),join(out,name));
writeFileSync(join(out,'version.json'),JSON.stringify({version})+'\n');
writeFileSync(join(out,'.nojekyll'),'');
console.log('Version '+version+' built into '+out);