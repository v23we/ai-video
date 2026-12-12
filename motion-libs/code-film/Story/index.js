import { cast, pointer } from '../Characters/index.js';
import { layout as L, grip, weight, carries, timing as T, input, camera, send, brand } from '../Tune/astra.js';

const events = [];
function move(target, id, at, duration, from, to, action='glide', extra={}) {
  const { color, strength } = cast[target];
  events.push({id, target, at, duration, action, options:{...pointer, color, strength, from, to, ...extra}});
}
function tween(id, target, at, duration, from, to, curve='pan') {
  events.push({id, target, at, duration, from, to, curve});
}
for(const id of ['red','green','orange']){
  let last, end;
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
move('blue','clear',T.type+.46,.38,input.point,[412,1148]);
move('blue','aim',T.type+input.keys.at(-1)+.04,.48,[412,1148],input.hover);
move('blue','approach',T.close-.25,.37,input.hover,click);
move('blue','send-click',T.close+send.press-.09,.29,click,click,'click');
move('blue','retreat',T.close+.32,.69,click,[click[0]+94,click[1]+113]);
tween('pointer-out','blue',T.close+.33,.45,{opacity:1},{opacity:0});

tween('input-clock','entry',T.type,T.morph-T.type,{elapsed:0},{elapsed:T.morph-T.type},'linear');
tween('erase','hint',T.type+input.focus-.04,.095,{opacity:1},{opacity:0});
for(const target of ['bar','entry','title','plus','high','mic']){
  tween('fade-'+target,target,T.close+send.fadeAt,send.fadeDuration,{opacity:1},{opacity:0});
}
tween('push',null,T.push,T.close-T.push,{}, {},camera.push);
tween('down','send',T.close+send.press-.055,.079,{press:1},{press:send.depth});
tween('up','send',T.close+send.press+.024,.32,{press:send.depth},{press:1},'spring');
tween('loop','send',T.close+send.arrowAt,send.arrowDuration,{roll:0},{roll:1},[.46,0,.21,1]);
tween('center',null,T.morph,T.reveal-T.morph,{},{},[.4,0,.18,1]);
tween('expand','send',T.morph,.86,{scale:1},{scale:send.finalScale},[.42,0,.23,1]);
tween('button-out','send',T.morph,.71,{opacity:1},{opacity:0});
tween('arrow-out','send',T.morph,.38,{white:1},{white:0});
tween('ink','logo',T.morph+.21,.62,{opacity:0},{opacity:1});
tween('blossom','logo',T.morph+.17,.89,{scale:.60},{scale:1},[.22,.03,.14,1]);
tween('lift','logo',T.reveal,brand.liftDuration,{y:L.send[1]},
  {y:L.send[1]-brand.lift/camera.zoom},[.5,0,.19,1]);
tween('letter-clock','words',T.reveal,T.hold-T.reveal,{elapsed:0},{elapsed:T.hold-T.reveal},'linear');

export const story={events};
