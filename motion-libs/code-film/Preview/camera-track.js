import { names,channels,put } from '../Camera/channels.js';
import { totalFrames } from '../Timeline/blocks.js';

const $=id=>document.getElementById(id);
const token=(n,k)=>n+':'+k.at;
const lane=$('cameraLane');
export function cameraTrack({edits,editor,seek,pause,saveSoon,redraw,assets,activate,add,active}){
  let selection=new Set(),clipboard=[],frame=0,expanded=false,drag,signature='',lastFrame=-1;
  const manual=new Set();
  const layer=()=>edits.$camera;
  const entries=()=>names.flatMap(n=>(layer().tracks[n]??[]).map(k=>({n,k})));
  const selected=()=>entries().filter(({n,k})=>selection.has(token(n,k)));
  function choose(){editor.choose('camera');assets.showProject('camera');}
  function update(){signature='';redraw();saveSoon();}
  function remove(){
    if(!selection.size)selection.add(active()+':'+frame);
    if(!selected().length)return;
    editor.checkpoint();
    for(const n in layer().tracks)layer().tracks[n]=layer().tracks[n].filter(k=>!selection.has(token(n,k)));
    selection.clear();update();
  }
  function copy(){
    const items=selected();
    if(!items.length)return;
    clipboard=structuredClone(items);
    redraw();
  }
  function paste(){
    if(!clipboard.length)return;
    editor.checkpoint();selection.clear();
    const from=Math.min(...clipboard.map(o=>o.k.at));
    for(const {n,k} of structuredClone(clipboard)){
      const at=frame+k.at-from;
      if(at>=totalFrames(edits))continue;
      delete k.link;
      layer().tracks[n]=(layer().tracks[n]??[]).filter(item=>item.at!==at);
      const key=put(layer(),n,at,k.value,k.mode);
      delete key.link;
      Object.assign(key,k,{at});selection.add(token(n,key));
    }
    update();
  }
  for(const n of names){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.title='手动显示此通道，即使没有关键帧';
    input.onchange=()=>{if(input.checked)manual.add(n);else manual.delete(n);expanded=true;update();};
    label.append(input,channels[n][0]);$('trackOptions').append(label);
  }
  $('expand').onclick=()=>{expanded=!expanded;choose();update();};
  for(const id of ['baseRow','snap'])$(id).onclick=()=>{
    $(id).setAttribute('aria-pressed',!pressed(id));update();
  };
  const pressed=id=>$(id).getAttribute('aria-pressed')==='true';
  $('bind').onclick=()=>{
    if(!selected().length)return;
    const [lane,id]=$('linkTo').value.split(':');
    const event=edits.$tracks[lane]?.find(b=>b.id===id);
    editor.checkpoint();
    for(const {k} of selected()){
      if(event)k.link={lane,id,delta:k.at-event.start};else delete k.link;
    }
    update();
  };
  function paint(f,chosen,total){
    frame=f;
    const tracks=layer().tracks;
    if(!chosen&&selection.size){selection.clear();lastFrame=-1;}
    const rows=expanded?names.filter(n=>manual.has(n)||tracks[n]?.length):[];
    const events=edits.$tracks.event,extras=edits.$tracks.secondary;
    const sig=JSON.stringify([tracks,rows,expanded,pressed('baseRow'),total,events,extras]);
    if(sig!==signature){
      signature=sig;lastFrame=-1;
      const list=$('linkTo'),old=list.value;
      list.replaceChildren(new Option('全局时间 · 不关联',''));
      for(const key of ['event','secondary'])edits.$tracks[key].forEach((b,i)=>
        list.add(new Option((key==='event'?'主事件 ':'次要事件 ')+(i+1)+' · '+(b.start/60).toFixed(2)+'s',key+':'+b.id)));
      list.value=old;
      $('expand').textContent=(expanded?'▾':'▸')+' 相机';
      const labels=$('channelNames'),host=$('channelRows');
      labels.replaceChildren();host.replaceChildren();lane.replaceChildren();
      function row(n,label){
        const el=document.createElement('div'),cap=document.createElement('button');
        el.className='lane channelRow';el.dataset.name=n;
        cap.textContent=label;cap.title=label;
        cap.onclick=()=>{choose();if(n)activate(n);};
        labels.append(cap);host.append(el);return el;
      }
      if(pressed('baseRow')){
        const base=row('','AI 🔒');
        events.forEach((b,i)=>{
          const el=document.createElement('span');el.textContent=String(i+1).padStart(2,'0');
          el.style.left=(100*b.start/total)+'%';el.style.width=100*(b.end-b.start)/total+'%';
          el.title='只读 · 点击跳至分镜起点';el.onclick=()=>seek(b.start);base.append(el);
        });
      }
      const dom=Object.fromEntries(rows.map(n=>[n,row(n,channels[n][0])]));
      const marks=new Map();
      function marker(parent,at,n){
        const em=document.createElement('em');em.dataset.at=at;em.dataset.name=n;
        em.style.left=100*at/total+'%';em.title='第 '+at+' 帧 · Shift 多选 · 拖动改时间';
        parent.append(em);return em;
      }
      for(const {n,k} of entries()){
        if(k.at>=total)continue;
        if(!marks.has(k.at))marks.set(k.at,marker(lane,k.at,''));
        if(dom[n])marker(dom[n],k.at,n).classList.toggle('linked',!!k.link);
        if(k.link)marks.get(k.at).classList.add('linked');
      }
    }
    if(lastFrame!==frame||chosen){
      for(const el of document.querySelectorAll('#cameraLane em,#channelRows em')){
        const at=+el.dataset.at,n=el.dataset.name;
        el.classList.toggle('on',at===frame);
        el.classList.toggle('picked',n?selection.has(n+':'+at):names.some(k=>selection.has(k+':'+at)));
      }
      lastFrame=frame;
    }
    lane.classList.toggle('chosen',chosen);
    if(chosen){
      $('selectionInfo').textContent=selection.size?'已选 '+selection.size+' 个参数帧':'全局相机';
      $('addBlock').disabled=false;
      $('copyBlock').disabled=$('removeBlock').disabled=!selection.size;
      $('pasteBlock').disabled=!clipboard.length;
    }
    $('bind').disabled=!selection.size;
  }
  for(const root of [lane,$('channelRows')]){
    root.onpointerdown=e=>{
      const row=e.target.closest('.lane');
      if(e.button||!row||row.dataset.name==='')return;
      e.preventDefault();document.activeElement?.blur();pause();
      const bounds=lane.getBoundingClientRect(),total=totalFrames(edits);
      const m=e.target.closest('em'),n=row.dataset.name;
      const at=m?+m.dataset.at:MotionCore.clamp(Math.round((e.clientX-bounds.left)*total/bounds.width),0,total-1);
      choose();
      if(n)activate(n);
      if(!m){selection.clear();seek(at);return;}
      const keys=entries().filter(o=>o.k.at===at&&(!n||n===o.n));
      const multi=e.shiftKey||e.ctrlKey||e.metaKey;
      const has=keys.every(o=>selection.has(token(o.n,o.k)));
      if(!multi&&!has)selection.clear();
      for(const o of keys){
        const id=token(o.n,o.k);
        if(multi&&has)selection.delete(id);else selection.add(id);
      }
      if(!n&&keys.length&&!keys.some(o=>o.n===active()))activate(keys[0].n);
      seek(at);
      if(multi&&has)return;
      const items=selected().map(o=>({...o,start:o.k.at}));
      drag={x:e.clientX,at,items,ratio:total/bounds.width,changed:false};
      root.setPointerCapture(e.pointerId);
    };
    root.ondblclick=e=>{if(!e.target.closest('em')&&e.target.closest('.lane')?.dataset.name!=='')add();};
    root.onpointermove=e=>{
      if(!drag||!root.hasPointerCapture(e.pointerId))return;
      const {items,at,x,ratio}=drag;
      let d=Math.round((e.clientX-x)*ratio);
      if(!d&&!drag.changed)return;
      if(pressed('snap')&&!e.altKey){
        const bounds=['event','secondary','depth'].flatMap(n=>edits.$tracks[n].flatMap(b=>[b.start,b.end]));
        const best=bounds.reduce((v,f)=>Math.abs(f-at-d)<Math.abs(v)?f-at-d:v,Infinity);
        if(Math.abs(best)<8*ratio)d+=best;
      }
      d=MotionCore.clamp(d,-Math.min(...items.map(o=>o.start)),totalFrames(edits)-1-Math.max(...items.map(o=>o.start)));
      if(items.some(o=>layer().tracks[o.n].some(k=>k.at===o.start+d&&!items.some(i=>i.k===k))))return;
      if(!drag.changed){editor.checkpoint();drag.changed=true;}
      selection.clear();
      for(const {n,k,start} of items){
        if(k.link)k.link.delta+=start+d-k.at;
        k.at=start+d;selection.add(token(n,k));
      }
      for(const arr of Object.values(layer().tracks))arr.sort((a,b)=>a.at-b.at);
      seek(at+d);
    };
    root.onlostpointercapture=()=>{if(drag?.changed)saveSoon();drag=null;};
  }
  return {paint,copy,remove,paste,add,hasCopy:()=>!!clipboard.length,select:(name,at)=>{selection=new Set([name+':'+at]);},clear:()=>selection.clear()};
}
