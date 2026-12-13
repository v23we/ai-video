import { composition as c } from '../Composition/settings.js';

const boundary=t=>Math.ceil(t*c.fps-1e-8);
export const totalFrames=edits=>edits.$tracks?.event?.at(-1)?.end??boundary(c.duration);
export function initTracks(timeline,edits){
  if(edits.$tracks?.event){edits.$tracks.secondary??=[];edits.$tracks.sub??=[];return;}
  const event=timeline.views.map(s=>({
    id:s.id,source:s.id,start:boundary(s.time),end:boundary(s.endTime),
    from:s.time,to:s.endTime,
  }));
  // Keep authored camera motion under the optional overrides, including in gaps.
  const camera=[],depth=[];
  for(const b of edits.$tracks?.camera??[]){
    const params=edits[b.id];
    if(!params&&b.id===b.source)continue;
    const id=b.id===b.source?'clip_import_'+camera.length:b.id;
    if(id!==b.id)delete edits[b.id];
    edits[id]={...timeline.views.find(v=>v.id===b.source)?.camera,...params};
    delete edits[id].dof;
    camera.push({...b,id});
  }
  for(const b of edits.$tracks?.depth??[]){
    if(!(b.dof>0))continue;
    const {dof,...block}=b;
    const blur=Math.min(80,Math.round(dof*40)/2);
    (edits.$corners??={})[b.id]={focusX:480,focusY:360,angle:0,width:160,radius:blur,falloff:280,curve:'smooth'};
    depth.push(block);
  }
  edits.$tracks={event,camera,depth,secondary:[],sub:[]};
}
export function activeBlock(edits,lane,frame){
  return edits.$tracks[lane].find(b=>b.start<=frame&&frame<b.end);
}
export const localTime=(b,frame)=>b.from+(b.to-b.from)*(frame-b.start)/(b.end-b.start);

// Ripple only the storyline. Lens edits stay at their absolute frame numbers.
export function resizeEvent(events,index,length){
  const b=events[index];
  const delta=Math.max(1,Math.round(length))-(b.end-b.start);
  b.end+=delta;
  for(const next of events.slice(index+1)){
    next.start+=delta;
    next.end+=delta;
  }
}
export function checkTracks(tracks,shots) {
  if(!tracks||typeof tracks!=='object')throw Error('时间轴格式错误');
  const lanes=['camera','depth'];
  if(tracks.event)lanes.push('event');
  if(tracks.sub)lanes.push('sub');
  if(tracks.secondary)lanes.push('secondary');
  for(const lane of lanes){
    const ids=new Set();
    let cursor=0;
    if(!Array.isArray(tracks[lane]))throw Error('缺少时间轴');
    if(lane==='event'&&tracks.event.length!==shots.length)throw Error('事件数量错误');
    for(const [i,b] of tracks[lane].entries()){
      if(!b||typeof b.id!=='string'||ids.has(b.id)||!shots.some(s=>s.id===b.source)||
        !(b.id===b.source||/^clip_[a-z0-9_]+$/.test(b.id))||
        !Number.isSafeInteger(b.start)||!Number.isSafeInteger(b.end)||b.start<cursor||b.end<=b.start||
        !Number.isFinite(b.from)||!Number.isFinite(b.to)||b.from<0||b.from>=b.to||b.to>c.duration+.0001||
        (lane==='event'&&(b.start!==cursor||b.id!==shots[i].id||b.source!==b.id||
          Math.abs(b.from-shots[i].at)>1e-6||Math.abs(b.to-(shots[i+1]?.at??c.duration))>1e-6)))
        throw Error('时间块无效');
      cursor=b.end;
      ids.add(b.id);
    }
  }
}
