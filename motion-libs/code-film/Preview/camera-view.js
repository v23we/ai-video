import { channels,relative } from '../Camera/channels.js';
import { projectPlane,worldPoint } from '../Camera/index.js';
import { composition as c } from '../Composition/settings.js';

const $=id=>document.getElementById(id);
export function cameraView({read,checkpoint,assets,commit,write,modes,activate}){
  const stage=$('stage'),monitor=$('monitor'),tool=$('viewTool');
  const dot=document.createElement('div');dot.id='cameraFocus';stage.append(dot);
  let panX=0,panY=0,scale=1,drag,god=false;
  const clean=()=>document.body.classList.contains('clean');
  function view(){
    const x=panX+(1-scale)*monitor.clientWidth/2,y=panY+(1-scale)*monitor.clientHeight/2;
    stage.style.translate=x+'px '+y+'px';stage.style.scale=scale;
  }
  new ResizeObserver(view).observe(monitor);
  function clear(){panX=panY=0;scale=1;view();}
  $('fitView').onclick=clear;
  function sync(hidden,overview){
    god=overview;
    const focus=tool.value==='focus'&&!god&&!hidden;
    dot.hidden=!focus;
    if(focus){const [x,y]=read().point;dot.style.left=x+'px';dot.style.top=y+'px';}
    stage.dataset.cameraTool=hidden?'asset':tool.value;
  }
  tool.onchange=()=>{if(tool.value!=='asset')assets.showProject('camera');sync(false,god);};
  function set(n,v,s){
    const [,min,max]=channels[n];v=MotionCore.clamp(v,min,max);
    write(n,modes()==='offset'?relative(n,v,s.base[n]):v);
  }
  function coord(e,d){
    const p=new DOMPoint(e.clientX,e.clientY);
    if(d.inverse)return p.matrixTransform(d.inverse);
    const [x,y]=worldPoint(d.matrix,(p.x-d.rect.left)*c.width/d.rect.width,(p.y-d.rect.top)*c.height/d.rect.height);
    return {x,y};
  }
  function move(e){
    const d=drag;
    if(!d||e.pointerId!==d.id)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y,s=d.state;
    if(d.action==='view'){panX=d.panX+dx;panY=d.panY+dy;view();return;}
    if(d.action==='tilt'){
      set('rx',s.target.rx-dy*.15,s);set('ry',s.target.ry+dx*.15,s);
    }else{
      const point=coord(e,d);
      if(d.action==='focus'){
        set('focusX',point.x,s);set('focusY',point.y,s);
      }else{
        const direction=d.inverse?1:-1;
        set('x',s.target.x+(point.x-d.origin.x)*direction,s);
        set('y',s.target.y+(point.y-d.origin.y)*direction,s);
      }
    }
    commit();
  }
  monitor.addEventListener('pointerdown',e=>{
    if(clean()||e.button===2)return;
    const action=e.button===1?'view':tool.value;
    if(action==='asset')return;
    e.stopPropagation();e.preventDefault();
    if(action!=='view'){
      document.activeElement?.blur();checkpoint();assets.showProject('camera');
      activate(action==='tilt'?'rx':action==='focus'?'focusX':'x');
    }
    const state=read();
    drag={state,action,panX,panY,id:e.pointerId,x:e.clientX,y:e.clientY,rect:stage.getBoundingClientRect(),
      matrix:projectPlane(state.camera).matrix,inverse:god?stage.querySelector('[data-overview]').getScreenCTM().inverse():null};
    drag.origin=coord(e,drag);monitor.setPointerCapture(e.pointerId);
    if(action==='focus')move(e);
  },true);
  monitor.addEventListener('pointermove',move);
  monitor.addEventListener('lostpointercapture',()=>drag=null);
  monitor.addEventListener('wheel',e=>{
    if(clean()||tool.value==='asset')return;
    e.preventDefault();
    const factor=Math.exp(-Math.sign(e.deltaY)*.075);
    if(tool.value==='view'){scale=MotionCore.clamp(scale*factor,.25,5);view();return;}
    checkpoint();activate('zoom');const s=read();
    set('zoom',s.target.zoom*factor,s);commit();
  },{passive:false});
  return {sync,clear};
}
