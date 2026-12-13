import { cast, pointer } from '../Characters/index.js';
import { layout as L, lead, opening as A, grip, weight, carries, timing as T, input, camera, send, brand } from '../Tune/astra.js';

const events = [];
function move(target, id, at, duration, from, to, action='glide', extra={}) {
  const { color, strength } = cast[target];
  events.push({id, target, at, duration, action, options:{...pointer, color, strength, from, to, ...extra}});
}
function tween(id, target, at, duration, from, to, curve='pan') {
  events.push({id, target, at, duration, from, to, curve});
}
// The same title node stays on screen from the first keystroke through alignment.
const orange=(id,t,d,from,to,action='glide',extra={})=>move('orange',id,t,d,from,to,action,extra);
const [tx,ty]=L.title;
const [cx,cy]=A.origin;
const landing=[tx+6,ty+5], left=[tx-188,ty+41];
tween('close-in',null,lead+.12,.84,{},{},[.45,.02,.18,1]);
orange('arrive',lead+.045,.92,[1190,1550],A.click);
orange('create-title',lead+.92,.32,A.click,A.click,'click');
orange('make-room',lead+1.19,.68,A.click,A.wait);
orange('reach-title',lead+4.22,A.drag-lead-4.22,A.wait,A.origin);
tween('title-clock','title',lead,A.drag-lead,{x:cx,y:cy,elapsed:lead},{x:cx,y:cy,elapsed:A.drag},'linear');
tween('pull-out',null,A.drag-.12,1.30,{},{},[.45,.02,.24,1]);
orange('carry-title',A.drag,A.span,A.origin,landing,'object-drag-long',
  {strength:weight.type.strength,grab:{tilt:weight.type.tilt},selection:{...pointer.selection,keep:true}});
Object.assign(events.at(-1),{object:'title',transport:true,grabFraction:.20,landingAngle:A.lean});
tween('frame-title','title',A.select,.205,{selection:0},{selection:1});
tween('settle-title','title',{ref:'carry-title',point:'release'},.35,
  {x:landing[0],y:landing[1],angle:A.lean},{x:tx,y:ty,angle:A.lean+.52},
  {damping:.55,frequency:1.82});
orange('inspect-left',A.drag+A.span,.43,landing,left);
orange('tap-left',A.fix-.093,.31,left,left,'click');
tween('level','title',A.fix,.54,{angle:A.lean+.52},{angle:0},{damping:.49,frequency:1.68});
tween('clear-frame','title',A.fix+.38,.21,{selection:1},{selection:0});
for(const id of ['red','green','orange']){
  let last, end;
  if(id==='orange'){last=left;end=A.fix+.35;}
  for(const [,part,start,span,origin,[dx,dy],kind] of carries.filter(c=>c[0]===id)){
    const {tilt,strength,settle,damping,frequency}=weight[kind];
    const [x,y]=L[part], [gx,gy]=grip[part]??[0,0], drop=[x+dx+gx,y+dy+gy];
    if(last) move(id,'get-'+part,end,start-end,last,origin);
    move(id,'carry-'+part,start,span,origin,drop,'object-drag-long',{strength, grab:{tilt}});
    Object.assign(events.at(-1),{object:part,transport:true,pivot:[gx,gy]});
    tween('snap-'+part,part,{ref:'carry-'+part,point:'release'},settle,
      {x:drop[0]-gx,y:drop[1]-gy},{x,y},{damping,frequency});
    last=drop;
    end=start+span;
  }
  move(id,'exit-'+id,end,cast[id].leave,last,cast[id].exit);
}

const start=[554,1246], click=[L.send[0]+27,L.send[1]+34];
move('blue','enter',T.type-.59,.58,[890,2010],start);
move('blue','focus',T.type,.26,start,input.point);
move('blue','tap',T.type+input.focus-.08,.26,input.point,input.point,'click');
const rest=[381,1120], panStart=T.type+input.keys.at(-1)+.20;
const travelCurve=[.46,0,.22,1];
move('blue','clear',T.type+.46,.38,input.point,rest);
move('blue','aim',panStart,T.close-panStart,rest,[925,1113],'glide',{strength:.4});
events.at(-1).travel=travelCurve;
move('blue','approach',T.close-.06,.22,[925,1113],click);
move('blue','send-click',T.close+send.press-.09,.29,click,click,'click');
move('blue','retreat',T.close+.17,.52,click,[click[0]+47,click[1]+106]);
tween('pointer-out','blue',T.close+.17,.34,{opacity:1},{opacity:0});

tween('input-clock','entry',T.type,T.morph-T.type,{elapsed:0},{elapsed:T.morph-T.type},'linear');
tween('erase','hint',T.type+input.focus-.04,.095,{opacity:1},{opacity:0});
const hit=T.close+send.press;
tween('leave-title','title',T.push,0,{opacity:1},{opacity:0},'linear');
for(const target of ['bar','entry','plus','high','mic']){
  tween('fade-'+target,target,hit,send.fadeDuration,{opacity:1},{opacity:0});
}
tween('track-input',null,T.push,panStart-T.push,{},{},[.29,0,.71,1]);
tween('push',null,panStart,T.close-panStart,{}, {},travelCurve);
tween('center',null,hit,T.morph-hit,{},{},[.4,0,.18,1]);
tween('arrow-pop','send',hit-.03,.105,{arrowScale:1},{arrowScale:send.arrowScale},[.18,0,.25,1]);
tween('loop','send',hit,send.arrowDuration,{roll:0},{roll:1},[.42,0,.22,1]);
tween('expand','send',hit,.66,{scale:1},{scale:send.finalScale},[.38,0,.24,1]);
tween('button-out','send',hit,.64,{opacity:1},{opacity:0});
tween('arrow-out','send',hit+.135,.112,{white:1},{white:0});
tween('ink','logo',hit+.025,.635,{opacity:0},{opacity:1},[.52,0,.28,1]);
tween('blossom','logo',hit+.025,.74,{scale:.68},{scale:1},[.22,.03,.14,1]);
tween('lift','logo',T.reveal,brand.liftDuration,{y:L.send[1]},
  {y:L.send[1]-brand.lift/camera.zoom},[.5,0,.19,1]);
tween('letter-clock','words',T.reveal,T.hold-T.reveal,{elapsed:0},{elapsed:T.hold-T.reveal},'linear');

export const story={events};
