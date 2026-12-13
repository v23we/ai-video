import { validateLayer } from '../Camera/channels.js';
import { validKeys } from '../Camera/keys.js';
import { validateAssets } from './assets.js';
import { checkTracks } from '../Timeline/blocks.js';

export const tune = {
  camera: {
    x: 540, y: 960, zoom: .82,
    rx: 0, ry: 0, rz: 0, fov: 58, dof: 0, shutter: 0,
  },
  samples: 6,
  curves: {
    pan: [0.42, 0, 0.58, 1],
    whip: [0.86, 0, 0.14, 1],
    spring: { damping: 0.72, frequency: 2.35 },
  },
  cursor: {}, // Partial overrides by action id. Keep library values by default.
};

// Shared by the inspector and the local save endpoint.
export const fields = {
  x: ['中心 X', -50000, 50000, 1],
  y: ['中心 Y', -50000, 50000, 1],
  zoom: ['缩放', 0.1, 12, 0.01],
  fov: ['视角 °', 10, 110, 1],
  rx: ['俯仰 X °', -50, 50, 0.5],
  ry: ['偏航 Y °', -50, 50, 0.5],
  rz: ['旋转 Z °', -180, 180, 0.5],
  shutter: ['快门 / 帧', 0, 1, 0.01],
};

export const styleDefaults={ink:'#ffe1bd',shadowOpacity:.28,shadowBlur:7};
export const styleFields={shadowOpacity:['阴影浓度',0,1,.01],shadowBlur:['阴影模糊',0,40,.5]};
export const subFields={...fields,x:['水平偏移',-50000,50000,1],y:['垂直偏移',-50000,50000,1],
 zoom:['相对缩放',.1,12,.01],fov:['视角偏移 °',-100,100,1],shutter:['快门增量',-1,1,.01]};
export const neutral={x:0,y:0,zoom:1,rx:0,ry:0,rz:0,fov:0,shutter:0};
export const lensFields={focusX:['焦点 X · px',0,960,1],focusY:['焦点 Y · px',0,720,1],
 angle:['焦平面角度 °',-180,180,.5],width:['清晰区宽度 px',0,1200,1],
 radius:['模糊半径 px',0,80,.5],falloff:['过渡距离 px',1,1200,1]};
export const defaultDepth=()=>({focusX:480,focusY:360,angle:0,width:160,radius:14,falloff:230,curve:'smooth'});
const valid=(v,field)=>Number.isFinite(v)&&v>=field[1]&&v<=field[2];

export function validate(data, shots) {
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  if (!record(data)) throw Error('镜头参数格式错误');
  if(data.$tracks)checkTracks(data.$tracks,shots);
  validateAssets(data);
  validateLayer(data.$camera);
  for(const b of data.$tracks?.camera??[])if(!validKeys(b,fields))throw Error('相机关键帧无效');
  for(const b of data.$tracks?.sub??[])if(!validKeys(b,subFields)||!/^clip_/.test(b.id)||data.$tracks.camera.some(a=>a.id===b.id))throw Error('次相机参数无效');
  delete data.$masks;
  if(!data.$tracks?.event){
    for(const [id,values] of Object.entries(data)){
      if(!id.startsWith('$')&&record(values))delete values.dof;
    }
  }
  const known=(id,lane)=>shots.some(s=>s.id===id)||data.$tracks?.[lane].some(b=>b.id===id);
  for (const [id, values] of Object.entries(data)) {
    if(['$camera','$tracks','$assets','$wiggles'].includes(id))continue;
    if(id==='$style'){
      if(!record(values)||!/^#[0-9a-f]{6}$/i.test(values.ink)||
        !Object.keys(styleFields).every(k=>valid(values[k],styleFields[k])))throw Error('指针参数错误');
      continue;
    }
    if(id==='$corners'){
      if(!record(values))throw Error('景深参数错误');
      for(const [name,settings] of Object.entries(values)){
        if(!known(name,'depth')||!record(settings))throw Error('景深参数错误');
        if(settings.tl){
          const old=['tl','tr','bl','br'].map(k=>settings[k]);
          values[name]={...defaultDepth(),radius:Math.max(...old.map(v=>v.blur)),falloff:Math.max(1,Math.round(old.reduce((n,v)=>n+v.feather,0)/4))};
        }
        if(!['smooth','linear','in','out'].includes(values[name].curve)||!Object.entries(lensFields).every(([k,f])=>valid(values[name][k],f)))throw Error('景深参数错误');
      }
      continue;
    }
    const sub=data.$tracks?.sub?.some(b=>b.id===id);
    if (!record(values)||(!sub&&!known(id,'camera'))) throw Error('未知镜头 '+id);
    const limits=sub?subFields:fields;
    for (const [key, value] of Object.entries(values)) {
      if (!Object.hasOwn(limits, key) || !Number.isFinite(value) ||
          value < limits[key][1] || value > limits[key][2]) throw Error('参数超出范围 ' + key);
    }
  }
  return data;
}
