import { linked } from '../Camera/channels.js';
import { assetNames } from '../Tune/assets.js';
import { composition as c } from '../Composition/settings.js';
import { totalFrames, activeBlock, localTime, resizeEvent } from '../Timeline/blocks.js';
const $=id=>document.getElementById(id);
const copy=x=>structuredClone(x);
const lanes=['depth','secondary'];
const rows=['event',...lanes];
const names={event:'主事件',secondary:'Wiggle',camera:'相机',depth:'景深'};
const seconds=n=>(n/c.fps).toFixed(2);
const limit=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
let counter=0;
const fresh=()=>'clip_'+Date.now().toString(36)+'_'+(++counter);

export function blockEditor({edits,timeline,seek,pause,save,invalidate,defaults,inspectLane}){
  let cameraTools;
  let frame=0,lane='camera',id,clipboard,drag,signature='';
  let total=totalFrames(edits);
  // Freeze pixels per frame while dragging so the boundary stays under the pointer.
  const scaleFrames=()=>lane==='event'&&drag?drag.total:total;
  const pct=n=>100*Math.min(n,scaleFrames())/scaleFrames()+'%';
  const undo=[],redo=[];
  const row=k=>$(k+'Lane');
  const selected=()=>lane!=='camera'&&edits.$tracks[lane].find(b=>b.id===id);
  const data=k=>k==='secondary'?(edits.$wiggles??={}):(edits.$corners??={});
  function snapshot(){
    const values={depth:{},secondary:{}};
    for(const k of lanes)for(const b of edits.$tracks[k]){
      if(data(k)[b.id])values[k][b.id]=data(k)[b.id];
    }
    return copy({tracks:edits.$tracks,values,id,lane,frame,camera:edits.$camera});
  }
  function restore(s){
    for(const k of lanes){
      const values=data(k);
      for(const b of edits.$tracks[k])delete values[b.id];
      Object.assign(values,copy(s.values[k]));
    }
    edits.$tracks=copy(s.tracks);
    edits.$camera=copy(s.camera);cameraTools?.clear();
  }
  function remember(s){
    undo.push(s);
    if(undo.length>40)undo.shift();
    redo.length=0;
  }
  function history(src,dst){
    if(!src.length)return;
    dst.push(snapshot());
    const s=src.pop();
    restore(s);lane=s.lane;id=s.id;if(lane==='camera')inspectLane(lane);
    refresh(s.frame);
  }
  function refresh(t){
    signature='';
    linked(edits);invalidate();
    seek(t);save();
  }
  function insert(block,params,removeId){
    // Split intersected clips, preserving their original source time on each side.
    const values=data(lane),result=[];
    const add=(b,v)=>{
      result.push(b);
      if(v)values[b.id]=copy(v);
    };
    for(const old of edits.$tracks[lane]){
      if(old.id===removeId){delete values[old.id];continue;}
      if(old.end<=block.start||old.start>=block.end){result.push(old);continue;}
      const left=old.start<block.start, right=old.end>block.end;
      if(left){
        const piece={...old,end:block.start,to:localTime(old,block.start)};
        add(piece,values[old.id]);
      }
      if(right){
        const piece={...old,id:left?fresh():old.id,start:block.end,from:localTime(old,block.end)};
        add(piece,values[old.id]);
      }
      if(!left&&!right)delete values[old.id];
    }
    add(block,params);
    edits.$tracks[lane]=result.sort((a,b)=>a.start-b.start);
    id=block.id;
  }
  function paint(){
    const active=selected();
    const key=JSON.stringify([edits.$tracks,edits.$wiggles,lane,id,total,scaleFrames()]);
    if(key!==signature){
      signature=key;
      for(const k of rows){
        const el=row(k);
        el.replaceChildren();
        el.classList.toggle('chosen',lane===k);
        for(const [i,b] of edits.$tracks[k].entries()){
          if(b.start>=Math.min(total,scaleFrames()))continue;
          const node=document.createElement('div');
          const index=timeline.views.findIndex(s=>s.id===b.source);
          const label=k==='event'?String(index+1).padStart(2,'0')+' '+timeline.views[index].name:k==='secondary'?'Wiggle · '+assetNames[data(k)[b.id].target]:names[k]+' '+(i+1);
          node.className='block'+(lane===k&&id===b.id?' selected':'');
          node.dataset.id=b.id;
          node.style.left=pct(b.start);node.style.width=pct(Math.min(total,scaleFrames(),b.end)-b.start);
          node.title=names[k]+' · '+label+'  '+seconds(b.start)+'–'+seconds(b.end)+' s';
          const text=document.createElement('span');
          text.textContent=label;node.append(text);
          for(const edge of ['start','end']){
            if(k==='event'&&edge==='start'&&!i)continue;
            const grip=document.createElement('b');
            grip.dataset.edge=edge;grip.title=k==='event'?'拖动改变前一段时长，后续事件自动顺移':'拖动调整时长';
            node.append(grip);
          }
          el.append(node);
        }
      }
    }
    $('selectionInfo').textContent=names[lane]+(active?' '+seconds(active.start)+' – '+seconds(active.end)+' s  ·  '+(active.end-active.start)+' 帧':' · 空白');
    $('copyBlock').disabled=$('removeBlock').disabled=!active||lane==='event';
    $('pasteBlock').disabled=!clipboard;
    $('addBlock').disabled=lane==='event'||(lane!=='camera'&&!!activeBlock(edits,lane,frame));
    $('addBlock').textContent=lane==='camera'?'＋ 帧':'＋ 块';
    $('addBlock').title=lane==='camera'?'为当前相机参数记录关键帧':'在播放头处的空白区新增块';
    $('undoBlock').disabled=!undo.length;
    $('redoBlock').disabled=!redo.length;
    cameraTools?.paint(frame,lane==='camera',scaleFrames());
  }
  for(const k of rows){
    const el=row(k);
    if(k!=='event')el.ondblclick=e=>{
      if(!e.target.closest('.block'))add(k);
    };
    el.onpointerdown=e=>{
      if(e.button!==0||drag)return;
      e.preventDefault();document.activeElement?.blur();pause();
      const r=el.getBoundingClientRect();
      const f=limit(Math.floor((e.clientX-r.left)*total/r.width),0,total-1);
      const node=e.target.closest('.block');
      lane=k;id=node?.dataset.id;
      inspectLane(k);
      let b=selected();
      if(!b){seek(f);return;}
      let edge=e.target.dataset.edge;
      if(k==='event'){
        if(!edge){seek(limit(f,b.start,b.end-1));return;}
        if(edge==='start'){
          b=edits.$tracks.event[edits.$tracks.event.indexOf(b)-1];
          id=b.id;
          edge='end';
        }
      }
      const at=edge==='start'?b.start:edge==='end'?b.end-1:limit(f,b.start,b.end-1);
      seek(at);
      drag={total,x:e.clientX,width:r.width,edge,b:copy(b),saved:snapshot(),at,delta:0,pointer:e.pointerId};
      el.setPointerCapture(e.pointerId);
      paint();
    };
    el.onpointermove=e=>{
      if(e.pointerId!==drag?.pointer)return;
      const {x,width,edge,b,saved,at}=drag;
      const d=Math.round((e.clientX-x)*drag.total/width);
      if(d===drag.delta)return;
      drag.delta=d;
      restore(saved);
      if(lane==='event'){
        const events=edits.$tracks.event;
        const index=events.findIndex(item=>item.id===b.id);
        resizeEvent(events,index,Math.min(36000,b.end-b.start+d));
        linked(edits);invalidate();
        seek(events[index].end-1);
        return;
      }
      let {start,end}=b;
      if(edge==='start')start=limit(start+d,0,end-1);
      else if(edge==='end')end=limit(end+d,start+1,total);
      else {start=limit(start+d,0,total-(end-start));end=start+(b.end-b.start);}
      if(d){
        const updated={...b,start,end};
        insert(updated,saved.values[lane][b.id],b.id);
      }
      linked(edits);invalidate();
      seek(edge==='end'?end-1:edge==='start'?start:start+at-b.start);
    };
    el.onlostpointercapture=()=>{
      if(!drag)return;
      const {delta,saved}=drag;drag=null;
      if(delta){remember(saved);save();}
      sync(frame);
    };
  }
  $('copyBlock').onclick=()=>{
    if(lane==='camera')return cameraTools.copy();
    if(lane==='event'||!selected())return;
    clipboard=copy({lane,b:selected(),params:data(lane)[id]});paint();
  };
  $('pasteBlock').onclick=()=>{
    if(lane==='camera'&&cameraTools.hasCopy())return cameraTools.paste();
    if(!clipboard)return;
    pause();remember(snapshot());
    const {b,params}=clipboard;
    lane=clipboard.lane;
    const end=Math.min(total,frame+b.end-b.start);
    const pasted={...copy(b),id:fresh(),start:frame,end,to:localTime(b,b.start+end-frame)};
    insert(pasted,params);
    refresh(frame);
  };
  $('removeBlock').onclick=()=>{
    if(lane==='camera')return cameraTools.remove();
    if(lane==='event'||!selected())return;
    pause();remember(snapshot());
    edits.$tracks[lane]=edits.$tracks[lane].filter(b=>b.id!==id);
    delete data(lane)[id];id=null;refresh(frame);
  };
  function add(k,params=defaults(k)){
    if(k==='event'||activeBlock(edits,k,frame))return;
    pause();remember(snapshot());lane=k;
    const shot=activeBlock(edits,'event',frame);
    const end=Math.min(frame+Math.round(c.fps*1.5),edits.$tracks[k].find(b=>b.start>frame)?.start??total,total);
    insert({id:fresh(),source:shot.id,start:frame,end,from:shot.from,to:shot.to},params);
    refresh(frame);
  }
  function apply(k,params){
    const block=activeBlock(edits,k,frame);
    if(!block)return add(k,params);
    pause();remember(snapshot());lane=k;id=block.id;
    data(k)[id]=copy(params);
    refresh(frame);
  }
  function length(frames){
    const events=edits.$tracks.event;
    const b=activeBlock(edits,'event',frame);
    if(frames===b.end-b.start)return;
    pause();remember(snapshot());
    lane='event';id=b.id;
    resizeEvent(events,events.indexOf(b),frames);
    refresh(Math.min(frame,b.end-1));
  }
  $('addBlock').onclick=()=>lane==='camera'?cameraTools.add():add(lane);
  $('undoBlock').onclick=()=>history(undo,redo);
  $('redoBlock').onclick=()=>history(redo,undo);
  window.addEventListener('keydown',e=>{
    if(drag||document.body.classList.contains('clean')||e.target.matches('input:not(#seek),select,textarea'))return;
    const key=e.key.toLowerCase();
    const action=(e.ctrlKey||e.metaKey)?({c:'copy',v:'paste',z:e.shiftKey?'redo':'undo',y:'redo'})[key]:
      ['delete','backspace'].includes(key)?'remove':null;
    if(action){e.preventDefault();$(action+'Block').click();}
  });
  function sync(f){
    total=totalFrames(edits);
    frame=f;
    if(!drag&&lane!=='camera')id=activeBlock(edits,lane,f)?.id;
    $('playhead').style.left=pct(frame);
    paint();
  }
  return {sync,add,apply,length,seek,attach:tools=>cameraTools=tools,
    choose:k=>{lane=k;id=null;sync(frame);},checkpoint:()=>remember(snapshot())};
}
