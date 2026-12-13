import { channels,names,presets,emptyLayer,put } from './channels.js';
import { activeBlock,localTime,totalFrames } from '../Timeline/blocks.js';
import { composition as c } from '../Composition/settings.js';
import { cameraAt,projectPlane } from './index.js';
import { heldCamera,keyedCamera } from './keys.js';
import { curveFor } from '../Motion/index.js';
import { neutral,fields } from '../Tune/index.js';

const cache=new Map();
export function progress(k,t){
  if(t<=0)return 0;
  if(t>=1)return 1;
  if(k.curve==='hold')return 0;
  if(k.curve==='linear')return t;
  if(k.curve==='spring')return MotionCore.spring(t,k.damping??.72,k.spring??2.35);
  const b=k.curve==='custom'&&k.bezier?k.bezier:presets[k.curve][1];
  const id=b.join();
  if(!cache.has(id)){if(cache.size>128)cache.clear();cache.set(id,curveFor(b));}
  return cache.get(id)(t);
}
function resolve(k,name,base){
  if(k.mode==='ai')return base;
  if(k.mode==='absolute')return k.value;
  return name==='zoom'?base*k.value:base+k.value;
}
function adjusted(layer,base,f){
  const result={...base};
  for(const [name,keys] of Object.entries(layer.tracks)){
    if(layer.disabled[name])continue;
    let lo=0,hi=keys.length;
    while(lo<hi){
      const middle=(lo+hi)>>>1;
      if(keys[middle].at<=f)lo=middle+1;else hi=middle;
    }
    const i=lo-1;
    if(i<0)continue;
    const a=keys[i],z=keys[i+1],start=resolve(a,name,base[name]);
    let value=start;
    if(z){
      const end=resolve(z,name,base[name]),u=progress(a,(f-a.at)/(z.at-a.at));
      value=name==='zoom'?start*(end/start)**u:start+(end-start)*u;
    }
    const [,min,max]=channels[name];
    result[name]=MotionCore.clamp(value,min,max);
  }
  return result;
}
function motion(cam,f){
  const t=f/c.fps;
  return {...cam,x:cam.x+cam.drift*Math.sin(t*1.37)+cam.shake*(.6*Math.sin(t*67)+.4*Math.sin(t*103)),
    y:cam.y+.65*cam.drift*Math.sin(t*1.91)+cam.shake*(.55*Math.sin(t*79)+.45*Math.sin(t*119))};
}

// Keep the original blocks in the document as a recovery copy. Convert each original
// interval independently, sampling overlaps where an absolute and a relative move coexist.
function migrate(edits,timeline){
  const layer=edits.$camera=emptyLayer();
  const {camera,sub}=edits.$tracks;
  if(!camera.length&&!sub.length&&!timeline.views.some(v=>edits[v.id]))return;
  const stops=new Set([0,totalFrames(edits)]);
  for(const b of [...camera,...sub])for(const f of [b.start,b.end,...(b.keys??[]).map(k=>k.at+b.start)])stops.add(f);
  for(const b of edits.$tracks.event)if(edits[b.id]){stops.add(b.start);stops.add(b.end);}
  const cuts=[...stops].sort((a,b)=>a-b);
  for(let i=0;i<cuts.length-1;i++){
    const f=cuts[i],end=cuts[i+1];
    const main=activeBlock(edits,'camera',f),aux=activeBlock(edits,'sub',f),held=heldCamera(edits,f);
    const event=activeBlock(edits,'event',f);
    const local=event&&edits[event.id];
    const shot=event&&timeline.views.find(v=>v.id===event.id);
    const original=at=>cameraAt(localTime(event,at),shot,edits,(id,t)=>timeline.stateAt(t).get(id));
    for(const name of Object.keys(neutral)){
      const keyed=b=>b?.keys?.some(k=>name in k.values);
      const abs=main&&(name in (edits[main.id]??{})||keyed(main))||keyed(held)||local&&name in local;
      const off=aux&&(keyed(aux)||(edits[aux.id]?.[name]??neutral[name])!==neutral[name]);
      if(!abs&&!off){
        const last=layer.tracks[name]?.at(-1);
        if(last&&last.mode!=='ai')put(layer,name,f,0,'ai','hold');
        continue;
      }
      const sample=at=>{
        const delta=aux?keyedCamera({...neutral,...edits[aux.id]},aux,at,curveFor)[name]:neutral[name];
        if(!abs)return delta;
        const base=local?original(at):{...neutral};
        if(main)keyedCamera(Object.assign(base,edits[main.id]),main,at,curveFor);
        if(held)keyedCamera(base,held,held.end-1,curveFor);
        if(!aux)return base[name];
        const [,min,max]=fields[name];
        return MotionCore.clamp(name==='zoom'?base[name]*delta:base[name]+delta,min,max);
      };
      const v=sample(f),mode=abs?'absolute':'offset';
      const moving=local&&shot.moves.length||v!==sample(end-1)||v!==sample((end+f)/2);
      if(moving)for(let j=f;j<end;j++)put(layer,name,j,sample(j),mode,j===end-1?'hold':'linear');
      else put(layer,name,f,v,mode,'hold');
    }
  }
  layer.notice='已将旧相机块转为全局关键帧，原数据保留。旧块边界保留原切换，运动模糊的子帧可能略有不同。';
}
export function cameraSystem(timeline,edits){
  if(!edits.$camera)migrate(edits,timeline);
  function evaluate(f,before=false,position){
    f=Math.max(0,Math.min(totalFrames(edits)-1e-7,f));
    const event=activeBlock(edits,'event',f);
    const t=localTime(event,f);
    const shot=timeline.views.find(v=>v.id===event.id);
    const ai=cameraAt(t,shot,{},position??((id,s)=>timeline.stateAt(s).get(id)));
    Object.assign(ai,{focusX:ai.x,focusY:ai.y,drift:0,shake:0});
    const layer=edits.$camera;
    let base=ai;
    const stack=[];
    for(let i=layer.version;i>0;i=layer.versions[i-1].parent)stack.push(layer.versions[i-1]);
    for(const v of stack.reverse())base=adjusted(v,base,f);
    const target=adjusted(layer,base,f);
    const camera=motion(before?ai:layer.enabled?target:base,f);
    return {ai,base,target,camera};
  }
  return evaluate;
}
export function projectFocus(cam,projection=projectPlane(cam)){
  const p=projection.matrix.transformPoint(new DOMPoint(cam.focusX,cam.focusY));
  return [p.x/p.w,p.y/p.w];
}
