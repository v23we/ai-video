export const curves={
  pan:['缓入缓出','pan'],linear:['线性','linear'],in:['缓入',[.42,0,1,1]],
  out:['缓出',[0,0,.58,1]],whip:['快速推拉','whip'],hold:['保持',null]
};
const eases=new Map();
function ease(curve,t,curveFor){
  if(curve==='hold')return 0;
  if(!eases.has(curve))eases.set(curve,curveFor(curves[curve][1]));
  return eases.get(curve)(t);
}
export function heldCamera(edits,frame){
  const last=edits.$tracks.camera.findLast(b=>b.start<=frame);
  return last?.end<=frame&&last.keys?.length&&last.holdAfter!==false?last:null;
}
export function keyAt(b,frame){
  return b?.keys?.find(k=>k.at===frame-b.start);
}
export function putKey(b,frame,values,curve){
  const keys=b.keys??=[];
  const key=keyAt(b,frame);
  if(key)Object.assign(key.values,values);
  else {
    keys.push({at:frame-b.start,values:{...values},curve:curve??'pan'});
    keys.sort((a,b)=>a.at-b.at);
  }
}
// Sparse channels are independent. A zoom key does not break an X/Y pan.
export function keyedCamera(camera,b,frame,curveFor){
  if(!b?.keys?.length)return camera;
  const t=frame-b.start;
  for(const field of Object.keys(camera)){
    const a=b.keys.findLast(k=>k.at<=t&&field in k.values);
    const z=b.keys.find(k=>k.at>t&&field in k.values);
    if(!a&&!z)continue;
    if(!a||!z){camera[field]=(a??z).values[field];continue;}
    const u=ease(a.curve,(t-a.at)/(z.at-a.at),curveFor);
    const start=a.values[field],end=z.values[field];
    camera[field]=field==='zoom'?start*(end/start)**u:start+(end-start)*u;
  }
  return camera;
}
export function trimKeys(b,first,last){
  if(!b.keys)return;
  b.keys=b.keys.filter(k=>k.at>=first&&k.at<last).map(k=>({...k,at:k.at-first}));
}
export function validKeys(b,fields){
  if(b.holdAfter!==undefined&&typeof b.holdAfter!=='boolean')return false;
  if(b.keys===undefined)return true;
  return Array.isArray(b.keys)&&b.keys.every((k,i)=>k&&Number.isSafeInteger(k.at)&&k.at>=0&&k.at<b.end-b.start&&
    (!i||b.keys[i-1].at<k.at)&&Object.hasOwn(curves,k.curve)&&k.values&&Object.keys(k.values).length&&
    Object.entries(k.values).every(([name,v])=>Object.hasOwn(fields,name)&&Number.isFinite(v)&&v>=fields[name][1]&&v<=fields[name][2]));
}
