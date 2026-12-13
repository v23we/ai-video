export const channels={
 x:['位置 X',-50000,50000,1],y:['位置 Y',-50000,50000,1],zoom:['缩放 ×',.01,100,.01],
 rz:['旋转 Z °',-360,360,.5],rx:['俯仰 X °',-65,65,.5],ry:['偏航 Y °',-65,65,.5],
 fov:['视角 °',10,110,1],shutter:['快门 / 帧',0,1,.01],
 focusX:['焦点 X',-50000,50000,1],focusY:['焦点 Y',-50000,50000,1],
 drift:['漂移 px',0,200,.5],shake:['抖动 px',0,100,.1]
};
export const names=Object.keys(channels);
export const presets={
 pan:['缓入缓出',[.42,0,.58,1]],linear:['线性',[0,0,1,1]],in:['缓入',[.42,0,1,1]],out:['缓出',[0,0,.58,1]],
 smooth:['平滑',[.33,0,.67,1]],fast:['快进慢出',[.12,.78,.25,1]],slow:['慢进快出',[.75,0,.88,.22]],whip:['快速推拉',[.86,0,.14,1]],
 hold:['保持'],spring:['弹簧'],custom:['自定义贝塞尔',[.42,0,.58,1]]
};
export const emptyLayer=()=>({tracks:{},disabled:{},enabled:true,mode:'offset',versions:[],version:0});
export const limits=(name,mode)=>mode==='absolute'||name==='zoom'?channels[name]:
 [channels[name][0],-channels[name][2],channels[name][2],channels[name][3]];
export function validateLayer(layer){
  if(!layer)return;
  if(!['offset','absolute'].includes(layer.mode)||!Array.isArray(layer.versions)||!Number.isInteger(layer.version)||layer.version<0||layer.version>layer.versions.length)throw Error('相机版本错误');
  for(const [i,item] of [layer,...layer.versions].entries()){
    if(i&&(!Number.isInteger(item.parent)||item.parent<0||item.parent>=i))throw Error('相机版本引用无效');
    for(const [name,keys] of Object.entries(item.tracks)){
      if(!names.includes(name)||!Array.isArray(keys))throw Error('相机通道错误');
      for(const [i,k] of keys.entries()){
        if(!Number.isSafeInteger(k.at)||k.at<0||i&&keys[i-1].at>=k.at||!Number.isFinite(k.value)||
          !['ai','offset','absolute'].includes(k.mode)||!Object.hasOwn(presets,k.curve)||
          (name==='zoom'&&k.mode!=='ai'&&k.value<=0)||
          (k.spring!=null&&!Number.isFinite(k.spring))||(k.damping!=null&&!Number.isFinite(k.damping))||
          (k.link&&(!['event','secondary'].includes(k.link.lane)||!Number.isSafeInteger(k.link.delta)))||
          (k.bezier&&(!Array.isArray(k.bezier)||k.bezier.length!==4||!k.bezier.every(Number.isFinite))))throw Error('全局关键帧无效');
      }
    }
  }
}
export function put(layer,name,at,value,mode=layer.mode,curve='pan'){
  const arr=layer.tracks[name]??=[];
  const append=!arr.length||arr.at(-1).at<at;
  let key=append?null:arr.find(k=>k.at===at);
  if(!key){key={at,curve};arr.push(key);if(!append)arr.sort((a,b)=>a.at-b.at);}
  Object.assign(key,{value,mode});
  return key;
}
export function relative(name,value,base){return name==='zoom'?value/base:value-base;}
export function controlValue(state,name,mode){
  const v=state.target[name];
  return mode==='absolute'?v:relative(name,v,state.base[name]);
}
export function linked(edits){
  for(const keys of Object.values(edits.$camera.tracks)){
    if(!keys.some(k=>k.link))continue;
    const occupied=new Set(keys.filter(k=>!k.link).map(k=>k.at));
    for(const k of keys){
      if(!k.link)continue;
      const b=edits.$tracks[k.link.lane].find(b=>b.id===k.link.id);
      if(!b)delete k.link;
      else k.at=Math.max(0,b.start+k.link.delta);
      while(occupied.has(k.at))k.at++;
      occupied.add(k.at);
    }
    keys.sort((a,b)=>a.at-b.at);

  }
}
