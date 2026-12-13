import { layout } from '../Tune/astra.js';
const names={red:'红色',green:'绿色',orange:'橙色',blue:'蓝色'};
export const cast = {
  red:{ color:'#f14d57', strength:.68, exit:[-218,1402], leave:.64 },
  green:{ color:'#16af78', strength:.81, exit:[-223,590], leave:.73 },
  orange:{ color:'#ff8a22', strength:.92, exit:[1200,718], leave:.51 },
  blue:{ color:'#307cff', strength:.61 },
};
export const characters = Object.fromEntries(Object.keys(cast).map(id=>[id,{
  type:'cursor',label:names[id],
  badgeStyle:{preset:'asymmetric', label:names[id], followColor:true, font:layout.font,
    fontSize:37, weight:500, paddingRatio:.69, strokeWidth:1.8,shadowOpacity:.10,
    ...(id==='blue'?{avoid:false,offsetX:-65,offsetY:79}:
       id==='orange'?{offsetX:16,offsetY:94}:{offsetX:25,offsetY:73}),
  },
}]));
export const pointer = { size:58, badgeDelay:.012, handStyle:{size:1.04,stroke:.62}, selection:{visible:true, gap:9, strokeWidth:2.6,handleSize:12,fade:.14},
  cursorShadow:{shadowEnabled:true,shadow:'#102138',shadowX:0,shadowY:5,shadowBlur:7,shadowOpacity:.28} };
