import { putKey, trimKeys } from '../Camera/keys.js';
import { assetNames } from '../Tune/assets.js';
import { composition as c } from '../Composition/settings.js';
import { totalFrames, activeBlock, localTime, resizeEvent } from '../Timeline/blocks.js';
const $=id=>document.getElementById(id);
const copy=x=>structuredClone(x);
const isCamera=k=>k==='camera'||k==='sub';
const lanes=['sub','camera','depth','secondary'];
const rows=['event',...lanes];
const names={event:'主事件',secondary:'Wiggle',camera:'主相机',sub:'次相机',depth:'景深'};
const seconds=n=>(n/c.fps).toFixed(2);
const limit=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
let counter=0;
const fresh=()=>'clip_'+Date.now().toString(36)+'_'+(++counter);

export function blockEditor({edits,timeline,seek,pause,save,invalidate,defaults,inspectLane,cameraLane}){
  let frame=0,lane='camera',id,clipboard,drag,signature='';
  let total=totalFrames(edits);
  // Freeze pixels per frame while dragging so the boundary stays under the pointer.
  const scaleFrames=()=>lane==='event'&&drag?drag.total:total;
  const pct=n=>100*Math.min(n,scaleFrames())/scaleFrames()+'%';
  const undo=[],redo=[];
  const row=k=>$(k+'Lane');
  const selected=()=>edits.$tracks[lane].find(b=>b.id===id);
  const data=k=>isCamera(k)?edits:k==='secondary'?(edits.$wiggles??={}):(edits.$corners??={});
  function snapshot(){
    const values={camera:{},sub:{},depth:{},secondary:{}};
    for(const k of lanes)for(const b of edits.$tracks[k]){
      if(data(k)[b.id])values[k][b.id]=data(k)[b.id];
    }
    return copy({tracks:edits.$tracks,values,id,lane,frame});
  }
  function restore(s){
    for(const k of lanes){
      const values=data(k);
      for(const b of edits.$tracks[k])delete values[b.id];
      Object.assign(values,copy(s.values[k]));
    }
    edits.$tracks=copy(s.tracks);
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
    restore(s);lane=s.lane;id=s.id;if(isCamera(lane))inspectLane(lane);
    refresh(s.frame);
  }
  function refresh(t){
    signature='';
    invalidate();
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
        trimKeys(piece,0,piece.end-old.start);
        add(piece,values[old.id]);
      }
      if(right){
        const piece={...old,id:left?fresh():old.id,start:block.end,from:localTime(old,block.end)};
        trimKeys(piece,piece.start-old.start,old.end-old.start);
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
          for(const key of b.keys??[]){
            const diamond=document.createElement('em');
            diamond.dataset.at=key.at;
            diamond.style.left=100*key.at/(Math.min(total,b.end)-b.start)+'%';
            diamond.title='第 '+(b.start+key.at)+' 帧 · 拖动移动，双击删除';
            node.append(diamond);
          }
          el.append(node);
        }
      }
    }
    for(const k of ['camera','sub'])for(const marker of row(k).querySelectorAll('em')){
      const b=edits.$tracks[k].find(b=>b.id===marker.parentElement.dataset.id);
      marker.classList.toggle('on',b.start+Number(marker.dataset.at)===frame);
    }
    $('selectionInfo').textContent=names[lane]+(active?' '+seconds(active.start)+' – '+seconds(active.end)+' s  ·  '+(active.end-active.start)+' 帧':' · 空白');
    $('copyBlock').disabled=$('removeBlock').disabled=!active||lane==='event';
    $('pasteBlock').disabled=!clipboard;
    $('addBlock').disabled=lane==='event'||!!activeBlock(edits,lane,frame);
    $('undoBlock').disabled=!undo.length;
    $('redoBlock').disabled=!redo.length;
  }
  for(const k of rows){
    const el=row(k);
    if(k!=='event')el.ondblclick=e=>{
      if(!e.target.closest('.block'))add(k);
    };
    let lastKey;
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
      if(e.target.dataset.at!==undefined){
        const key=Number(e.target.dataset.at);
        seek(b.start+key);
        if(lastKey?.id===id&&lastKey.key===key&&e.timeStamp-lastKey.time<350){
          lastKey=null;$('deleteKey').click();return;
        }
        lastKey={id,key,time:e.timeStamp};
        drag={total,x:e.clientX,width:r.width,key,b:copy(b),saved:snapshot(),delta:0,pointer:e.pointerId};
        el.setPointerCapture(e.pointerId);
        return;
      }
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
      if(drag.key!==undefined){
        const keys=selected().keys;
        const i=keys.findIndex(key=>key.at===drag.key);
        const at=limit(drag.key+d,(keys[i-1]?.at??-1)+1,(keys[i+1]?.at??Math.min(total,b.end)-b.start)-1);
        keys[i].at=at;
        invalidate();
        seek(b.start+at);
        return;
      }
      if(lane==='event'){
        const events=edits.$tracks.event;
        const index=events.findIndex(item=>item.id===b.id);
        resizeEvent(events,index,Math.min(36000,b.end-b.start+d));
        invalidate();
        seek(events[index].end-1);
        return;
      }
      let {start,end}=b;
      if(edge==='start')start=limit(start+d,0,end-1);
      else if(edge==='end')end=limit(end+d,start+1,total);
      else {start=limit(start+d,0,total-(end-start));end=start+(b.end-b.start);}
      if(d){
        const updated={...b,start,end};
        if(edge)trimKeys(updated,start-b.start,end-b.start);
        insert(updated,saved.values[lane][b.id],b.id);
      }
      invalidate();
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
    if(lane==='event'||!selected())return;
    clipboard=copy({lane,b:selected(),params:data(lane)[id]});paint();
  };
  $('pasteBlock').onclick=()=>{
    if(!clipboard)return;
    pause();remember(snapshot());
    const {b,params}=clipboard;
    lane=clipboard.lane;if(isCamera(lane))inspectLane(lane);
    const end=Math.min(total,frame+b.end-b.start);
    const pasted={...copy(b),id:fresh(),start:frame,end,to:localTime(b,b.start+end-frame)};
    trimKeys(pasted,0,end-frame);
    insert(pasted,params);
    refresh(frame);
  };
  $('removeBlock').onclick=()=>{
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
    if(isCamera(k)&&block.keys?.length){
      putKey(block,frame,params);
    }else data(k)[id]=copy(params);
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
  $('addBlock').onclick=()=>add(lane);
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
    if(!drag)id=activeBlock(edits,lane,f)?.id;
    $('playhead').style.left=pct(frame);
    paint();
  }
  function changeCamera(change,target){
    const track=cameraLane();
    let b=target??activeBlock(edits,track,frame);
    if(!b){add(track);b=activeBlock(edits,track,frame);}
    else remember(snapshot());
    lane=track;id=b.id;
    pause();change(b);refresh(frame);
  }
  return {sync,add,apply,length,seek,changeCamera,choose:k=>{lane=k;sync(frame);},checkpoint:()=>remember(snapshot())};
}
