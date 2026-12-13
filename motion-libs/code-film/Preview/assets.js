import { tips } from './hints.js';
import { assetNames, groups, assetDefaults, wiggleFields, makeWiggle } from '../Tune/assets.js';
import { activeBlock } from '../Timeline/blocks.js';

const $=id=>document.getElementById(id);
const create=(tag,parent,text)=>{
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  parent.append(el);
  return el;
};

export function assetEditor({edits,editor,redraw,pause,saveSoon,number,style}){
  const stage=$('stage'),panel=$('assetPanel'),aside=panel.parentElement;
  const box=create('div',stage);
  box.id='selectionBox';box.hidden=true;
  for(let i=0;i<4;i++)create('b',box);
  let selected,wiggle,frame,drag;
  const values=edits.$assets??={};
  const list=$('assetList');
  const aim=$('wiggleTarget');
  const wigInputs={};
  for(const [id,name] of Object.entries(assetNames)){
    aim.add(new Option(name,id));
    list.add(new Option(name,id));
  }
  list.onchange=()=>list.value?select(list.value):showProject();
  for(const [key,field] of Object.entries(wiggleFields)){
    wigInputs[key]=number('wiggleFields',key,field,v=>{
      if(wiggle){wiggle[key]=v;redraw();}
    },()=>wiggle?.[key]??0);
  }
  aim.onchange=()=>{
    if(!wiggle)return;
    pause();editor.checkpoint();wiggle.target=aim.value;redraw();saveSoon();
  };
  function setTarget(target){
    if(wiggle)editor.apply('secondary',{...wiggle,target});
    else editor.add('secondary',makeWiggle(target));
    showProject('secondary');
  }
  $('newWiggle').onclick=()=>setTarget(aim.value);
  const node=id=>stage.querySelector('[data-pick=true] [data-asset="'+id+'"]');
  function visible(group){
    return group&&group.style.display!=='none'&&Number(group.style.opacity)>.01;
  }
  // Ignore hidden hands, hidden Thinking glyphs, and the second clipped send arrow.
  function bounds(group){
    const parts=[];
    for(const el of group.querySelectorAll('path,rect,text,image,circle')){
      if(el.closest('defs,clipPath,[display="none"],[opacity="0"],[visibility="hidden"]')||
        el.closest('[clip-path^="url(#send-"]')||el.style.opacity==='0'||el.getAttribute('fill')==='none'&&!el.hasAttribute('stroke'))continue;
      const rect=el.getBoundingClientRect();
      if(rect.width||rect.height)parts.push(rect);
    }
    if(!parts.length)return;
    return {left:Math.min(...parts.map(p=>p.left)),right:Math.max(...parts.map(p=>p.right)),
      top:Math.min(...parts.map(p=>p.top)),bottom:Math.max(...parts.map(p=>p.bottom))};
  }
  function outline(){
    box.hidden=true;
    if(!selected||document.body.classList.contains('clean'))return;
    const group=node(selected);
    if(!visible(group))return;
    const p=bounds(group);
    if(!p)return;
    const r=stage.getBoundingClientRect(),scale=stage.offsetWidth/r.width;
    box.hidden=false;
    Object.assign(box.style,{left:(p.left-r.left)*scale-6+'px',top:(p.top-r.top)*scale-6+'px',
      width:(p.right-p.left)*scale+12+'px',height:(p.bottom-p.top)*scale+12+'px'});
  }
  function showProject(lane){
    const was=selected;
    selected=null;list.value='';box.hidden=true;
    panel.hidden=true;$('projectPanel').hidden=false;
    if(was)aside.scrollTop=0;
    if(lane){
      const target={camera:'cameraTitle',secondary:'wigglePanel',depth:'depthTitle',event:'projectPanel'}[lane];
      aside.scrollTop=$(target).getBoundingClientRect().top-aside.getBoundingClientRect().top+aside.scrollTop-12;
    }
  }
  function select(id){
    pause();
    selected=id;list.value=id;
    $('projectPanel').hidden=true;
    panel.hidden=false;panel.replaceChildren();aside.scrollTop=0;
    const title=create('h2',panel,assetNames[id]);
    create('button',title,'返回项目').onclick=()=>showProject();
    const tools=create('div',panel);tools.className='params';
    create('button',tools,wiggle?'设为摇曳目标':'＋ 添加摇曳').onclick=()=>setTarget(id);
    create('button',tools,'还原素材').onclick=()=>{delete values[id];select(id);redraw();saveSoon();};
    const defaults=assetDefaults(id,style);
    const read=(group,name)=>values[id]?.[group]?.[name]??defaults[group][name];
    const write=(group,name,value)=>{
      ((values[id]??={})[group]??={})[name]=value;
      redraw();saveSoon();
    };
    for(const group of Object.keys(defaults)){
      const [name,fields]=groups[group];
      const details=create('details',panel);
      details.open=['cursor','badge','transform','glow'].includes(group);
      create('summary',details,name);
      const grid=create('div',details);
      grid.id='asset-'+group;grid.className='fieldGrid';
      for(const [key,field] of Object.entries(fields)){
        const [caption,type]=field;
        const prop=group+'-'+key;
        const get=()=>read(group,key);
        const set=v=>write(group,key,v);
        if(typeof type==='number'){
          const input=number(grid.id,prop,field,set,get);
          input.value=get();continue;
        }
        const label=create('label',grid,caption);
        const input=create(typeof type==='object'?'select':'input',label);
        input.name=prop;
        if(typeof type==='object')for(const [value,text] of Object.entries(type))input.add(new Option(text,value));
        else input.type=type==='bool'?'checkbox':type;
        if(type==='bool')input.checked=get();
        else input.value=get();
        if(type==='text')input.maxLength=64;
        input.oninput=()=>{pause();set(type==='bool'?input.checked:input.value);};
      }
    }
    tips(panel);
    outline();
  }
  document.addEventListener('pointerdown',e=>{
    if(e.button||document.body.classList.contains('clean'))return;
    if(aside.contains(e.target)){
      if(e.target===aside||e.target===panel)showProject();
      return;
    }
    const group=e.target.closest('[data-pick=true] [data-asset]');
    if(!group||!visible(group)){
      if(!e.target.closest('button,input,select,.block,.lane'))showProject();
      return;
    }
    e.preventDefault();
    const id=group.dataset.asset;
    if(id!==selected)select(id);else pause();
    const badge=!!e.target.closest('[data-badge]');
    if(!badge&&group.querySelector('[data-badge]'))return;
    const matrix=group.ownerSVGElement.getScreenCTM().inverse();
    const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix);
    const input=k=>panel.querySelector('[name='+(badge?'badge-offset'+k:'transform-d'+k.toLowerCase())+']');
    const size=badge?(values[id]?.cursor?.size??assetDefaults(id,style).cursor.size):100;
    drag={id,matrix,pos,input,size,badge,x:+input('X').value,y:+input('Y').value,pointer:e.pointerId};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.pointer)return;
    const {id,matrix,pos,input,size,x,y}=drag;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix);
    const settings=(values[id]??={})[drag.badge?'badge':'transform']??={};
    for(const [key,v] of [['X',x+(p.x-pos.x)*100/size],['Y',y+(p.y-pos.y)*100/size]]){
      const control=input(key);
      const prop=drag.badge?'offset'+key:'d'+key.toLowerCase();
      control.value=settings[prop]=Math.round(MotionCore.clamp(v,+control.min,+control.max));
    }
    redraw();saveSoon();
  });
  stage.addEventListener('lostpointercapture',()=>{drag=null;});
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&selected)showProject();});
  function sync(f){
    frame=f;
    const b=activeBlock(edits,'secondary',frame);
    wiggle=b&&edits.$wiggles[b.id];
    $('wiggleControls').hidden=!wiggle;
    $('newWiggle').disabled=!!wiggle;
    if(wiggle){
      aim.value=wiggle.target;
      for(const [key,input] of Object.entries(wigInputs))if(input!==document.activeElement)input.value=wiggle[key];
    }else aim.value=defaultTarget();
    outline();
  }
  function defaultTarget(){
    if(selected)return selected;
    const shot=activeBlock(edits,'event',frame)?.id;
    if(['end','reveal','morph'].includes(shot))return 'logo';
    if(['type','push','send'].includes(shot))return 'blue';
    if(shot==='build')return 'bar';
    return 'orange';
  }
  return {sync,showProject,defaults:()=>makeWiggle(defaultTarget())};
}
