import { timing as t, lead, opening as a, layout, camera, input } from '../Tune/astra.js';
const [x,y]=layout.send, {zoom,offset,shutter}=camera;
const detail={x:x+offset[0],y:y+offset[1],zoom:2.45};
const centered={x,y,zoom};
const caret=n=>layout.textLeft+layout.textSize*n;
const typing={x:caret(3)-6,y:layout.bar[1]+55,zoom:2.21,shutter};
const follow={event:'track-input',to:{x:caret(input.content.length)-58}};
function shot(id,name,at,camera={},moves=[]){return {id,name,at,hardCut:id==='push',scene:'astra',camera,moves};}
export const shots=[
  shot('blank','空白',0),
  shot('create','橙色入场',lead,{},[{event:'close-in',to:a.close}]),
  shot('think','点击与思考',a.think,a.close),
  shot('write','输入与改字',a.firstKey,a.close),
  shot('grab','抓取标题',a.select,a.close,[{event:'pull-out',to:{x:540,y:960,zoom:.82}}]),
  shot('align','点击校正',lead+6.0),
  shot('build','界面组装',a.build),
  shot('type','输入文字',t.type),
  shot('push','跟随输入',t.push,typing,[follow,{event:'push',to:detail}]),
  shot('send','点击发送',t.close,detail,[{event:'center',to:centered}]),
  shot('morph','品牌转场',t.morph,centered),
  shot('reveal','逐字揭示',t.reveal,centered),
  shot('end','最终定格',t.hold,centered),
];
