import { timing as t, layout, camera } from '../Tune/astra.js';
const [x,y]=layout.send, {zoom,offset,shutter}=camera;
const detail={x:x+offset[0],y:y+offset[1],zoom};
const centered={x,y,zoom};
function shot(id,name,at,camera={},moves=[]){return {id,name,at,scene:'astra',camera,moves};}
export const shots=[
  shot('build','界面组装',0),
  shot('type','输入文字',t.type),
  shot('push','镜头推进',t.push,{shutter},[{event:'push',to:detail}]),
  shot('send','点击发送',t.close,detail),
  shot('morph','品牌转场',t.morph,detail,[{event:'center',to:centered}]),
  shot('reveal','逐字揭示',t.reveal,centered),
  shot('end','最终定格',t.hold,centered),
];
