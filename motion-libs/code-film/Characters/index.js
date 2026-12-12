export const cast = {
  red:{ color:'#f14d57', strength:.68, exit:[-115,1402], leave:.64 },
  green:{ color:'#16af78', strength:.81, exit:[-132,590], leave:.73 },
  orange:{ color:'#ff8a22', strength:.92, exit:[1200,718], leave:.51 },
  blue:{ color:'#307cff', strength:.61 },
};
export const characters = Object.fromEntries(Object.keys(cast).map(id=>[id,{type:'cursor',label:''}]));
export const pointer = { size:58, handStyle:{size:1.04,stroke:.62}, selection:{visible:false},
  cursorShadow:{shadowEnabled:true,shadow:'#102138',shadowX:0,shadowY:3,shadowBlur:5,shadowOpacity:.15} };
