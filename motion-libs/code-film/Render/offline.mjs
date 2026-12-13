// Package the existing preview and its module graph for double-click playback.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const data=(type,path)=>'data:'+type+';base64,'+readFileSync(new URL(path,root)).toString('base64');
const mark=data('image/svg+xml','Assets/knot.svg');
const imports={};
function pack(path) {
  const name='astra/'+path;
  if (imports[name]) return name;
  const source=read(path)
    .replaceAll('/Assets/knot.svg',mark)
    .replace(/from '(\.[^']+)'/g,(_,dep)=>"from '"+pack(posix.join(posix.dirname(path),dep))+"'");
  imports[name]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
  return name;
}
const main=pack('Preview/app.js');
const css=read('Preview/style.css')
  .replace(/@import url\("\/lib\/([^"]+)"\);/,(_,path)=>read('../../motion-libs/'+path))
  .replace(/\/(Assets\/\w+\.otf)/g,(_,path)=>data('font/otf',path));
const html=read('index.html')
  .replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+css+'</style>')
  .replace(/<script src="\/lib\/([^"]+)"><\/script>/g,(_,file)=>
    '<script src="'+data('text/javascript','../../motion-libs/'+file)+'"></script>')
  .replace(/<script type="module"[^>]+><\/script>/,()=>[
    '<script>window.astraOffline='+JSON.stringify(JSON.parse(read('Tune/overrides.json'))).replaceAll('<','\\u003c')+'</script>',
    '<script type="importmap">'+JSON.stringify({imports})+'</script>',
    '<script type="module">import "'+main+'"</script>',
    '<!-- '+read('Assets/OFL.txt')+' -->',
  ].join('\n'));
mkdirSync(new URL('out/',root),{recursive:true});
const out=new URL('out/ChatGPT-Astra-6.3-v3.html',root);
writeFileSync(out,html);
console.log(fileURLToPath(out));
