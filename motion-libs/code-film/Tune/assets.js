import { characters, cast, pointer } from '../Characters/index.js';
export const assetNames={red:'红色指针',green:'绿色指针',orange:'橙色指针',blue:'蓝色指针',
  bar:'输入框主体',title:'标题',hint:'占位文字',plus:'加号',high:'High',mic:'麦克风',send:'发送按钮',
  entry:'输入文字',logo:'ChatGPT 标志',words:'品牌文字'};
export const wiggleFields={amplitude:['浮动幅度 px',0,160,1],frequency:['频率 Hz',.1,4,.05],tilt:['最大摆角 °',0,45,1]};
export const makeWiggle=target=>({target,...CursorDragReference.getActionPreset('wiggle').wiggle});

// Controls use the same property names and ranges as cursor-drag-reference/inspector.js.
const shadow={shadowEnabled:['启用投影','bool'],shadow:['阴影颜色','color'],shadowOpacity:['不透明度',0,1,.01],
  shadowBlur:['模糊半径',0,80,.5],shadowX:['水平偏移',-80,80,1],shadowY:['垂直偏移',-80,80,1]};
export const groups={
  cursor:['指针',{color:['主色','color'],size:['大小 px',30,180,1],kind:['指针形态',{auto:'跟随动作',arrow:'普通箭头','open-hand':'张开手掌','closed-hand':'闭合手掌'}]}],
  badge:['姓名框',{label:['文字内容','text'],visible:['显示姓名框','bool'],offsetX:['水平偏移',-200,300,1],offsetY:['垂直偏移',-200,300,1],
    avoid:['箭尾避让','bool'],gap:['最小间距',0,120,1],delay:['跟随延迟 ms',-1,300,1],scale:['整体大小',.25,3,.05],
    fontSize:['字号',8,160,1],weight:['字重',100,900,100],spacing:['字距',-3,30,.5],textColor:['文字颜色','color'],
    followColor:['跟随主色','bool'],background:['背景颜色','color'],opacity:['背景不透明度',0,1,.01],paddingRatio:['内边距比例',0,3,.05],
    separateCorners:['独立圆角','bool'],radius:['统一圆角',0,999,1],tl:['左上',0,300,1],tr:['右上',0,300,1],bl:['左下',0,300,1],br:['右下',0,300,1],
    strokeWidth:['描边粗细',0,16,.2],tintStroke:['描边随背景','bool'],stroke:['描边颜色','color']}],
  shadow:['指针阴影',shadow],badgeShadow:['姓名框阴影',shadow],
  hand:['手掌',{size:['手掌大小',.6,1.6,.01],stroke:['轮廓加粗',0,.8,.05]}],
  transform:['变换',{dx:['水平偏移',-2000,2000,1],dy:['垂直偏移',-2000,2000,1],scale:['缩放',.05,5,.01],
    angle:['旋转 °',-180,180,.5],opacity:['不透明度',0,1,.01]}],
  selection:['拖拽选中框',{visible:['显示选中框','bool'],strokeWidth:['描边粗细',0,16,.2],handleSize:['控制点大小',0,64,1],
    gap:['外围间距',0,100,1],handleColor:['控制点颜色','color'],opacity:['不透明度',0,1,.01]}],
  glow:['打字光标',{radius:['光晕半径',0,24,.5],inner:['内光强度',0,100,1],outer:['外光强度',0,100,1]}]
};
export function assetDefaults(id,style){
  const spec=characters[id];
  const transform={dx:0,dy:0,scale:1,angle:0,opacity:1};
  const selection={...CursorDragReference.selectionDefaults,...pointer.selection};
  if(!spec)return {transform,...(['bar','title','hint','plus','high','mic','send'].includes(id)?{selection}:{}),
    ...(['entry','title'].includes(id)?{glow:CursorTypingParams.glow}:{})};
  const badge=CursorDragReference.badgeStyle(spec.badgeStyle);
  return {cursor:{color:cast[id].color,size:pointer.size,kind:'auto'},badge:{...badge,label:spec.label},
    shadow:{...pointer.cursorShadow,shadowOpacity:style.shadowOpacity,shadowBlur:style.shadowBlur},
    badgeShadow:badge,hand:pointer.handStyle,transform};
}
function valid(value,field){
  if(!field)return false;
  const [,kind,max]=field;
  if(kind==='bool')return typeof value==='boolean';
  if(kind==='text')return typeof value==='string'&&value.length<=64;
  if(kind==='color')return typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
  if(typeof kind==='object')return Object.hasOwn(kind,value);
  return Number.isFinite(value)&&value>=kind&&value<=max;
}
export function validateAssets(data){
  for(const [id,settings] of Object.entries(data.$assets??{})){
    if(!Object.hasOwn(assetNames,id))throw Error('未知素材');
    for(const [group,values] of Object.entries(settings)){
      if(!Object.hasOwn(groups,group)||!Object.entries(values).every(([k,v])=>valid(v,groups[group][1][k])))throw Error('素材参数无效');
    }
  }
  for(const b of data.$tracks?.secondary??[]){
    const w=data.$wiggles?.[b.id];
    if(!w||!Object.hasOwn(assetNames,w.target)||!Object.entries(wiggleFields).every(([k,f])=>valid(w[k],f)))throw Error('摇曳参数无效');
  }
}
