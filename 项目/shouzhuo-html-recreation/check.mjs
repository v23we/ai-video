import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
// Exercise actual motion and drawing code without requiring a browser or
// native canvas. This checks geometry and determinism, not visual fidelity.
let commands=[];
const gradient={addColorStop(){}};
const drawing=new Proxy({}, {get(o,k){
  if(k==='createImageData')return(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
  if(k==='createRadialGradient'||k==='createLinearGradient')return()=>gradient;
  if(k==='measureText')return s=>({width:s.length*16});
  if(k in o)return o[k];
  return (...args)=>{assert(args.every(a=>typeof a!=='number'||Number.isFinite(a)),`${String(k)} received a non-finite argument`);commands.push([k,...args.filter(a=>typeof a==='number'||typeof a==='string')]);};
},set(o,k,v){assert(typeof v!=='number'||Number.isFinite(v));o[k]=v;return true;}});
const makeCanvas=()=>({getContext:()=>drawing,width:960,height:720});
const sandbox={console,Uint8ClampedArray,Image:class{complete=true;},document:{getElementById:makeCanvas,createElement:makeCanvas,fonts:{ready:Promise.resolve()}},window:{}};
vm.createContext(sandbox);
for(const file of ['vendor/motion.js','animation.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),sandbox,{filename:file});
await sandbox.window.Film.ready;
const F=sandbox.window.Film;
let frames=0,transfers=0;
for(const hz of [1,3.2,6])for(const zeta of [.2,.62,1,1.5])for(const zetaBack of [.2,.76,1.5])for(const bounce of [0,1]){
  F.setParams({hz,zeta,zetaBack,bounce});
  for(const start of [1.1,16.65]){
    for(let frame=0;frame<125;frame++){
      const t=start+frame/30;
      for(const s of F.cardState(t,start))for(const key of ['x','y','r','s','z','alpha'])assert(Number.isFinite(s[key]));
      frames++;
    }
    for(const local of [1.55,2.6]){
      const states=F.cardState(start+local,start);
      for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)assert(!F.overlap(states[a],states[b]),`Unsafe depth transfer at ${start+local}, ${JSON.stringify(F.params)}`);
      const before=F.cardState(start+local-1e-5,start),after=F.cardState(start+local+1e-5,start);
      for(let a=0;a<3;a++)assert(Math.hypot(before[a].x-after[a].x,before[a].y-after[a].y)<.05,'Transfer pose discontinuity');
      transfers++;
    }
  }
}
F.setParams(F.defaults);
for(let i=0;i<=Math.ceil(F.duration*30);i++){commands=[];F.renderAt(i/30);frames++;}
for(const t of [.55,2.4,4.7,7,11.5,14,17.4,21.5]){
  commands=[];F.renderAt(t);const first=JSON.stringify(commands);
  F.renderAt(20);F.renderAt(0);commands=[];F.renderAt(t);
  assert.equal(JSON.stringify(commands),first,`Seeking changed rendering at ${t}`);
}
assert.equal(F.setParams({hz:Infinity,zeta:NaN}).hz,F.defaults.hz);
console.log(`PASS: ${frames} frame evaluations; ${transfers} safe depth transfers; 72 motion combinations; deterministic random seeking. Browser appearance requires manual review.`);
