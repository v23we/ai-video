// Seconds, pixels and degrees. All positions are object grip points.
export const layout = {
  font: '"Astra UI", "Source Han Sans SC", "Source Han Sans CN", sans-serif',
  ink:'#171717', blue:'#1479ff', bar:[540,1040], width:944, height:128,
  title:[540,865], plus:[132,1040], hint:[322,1040], textLeft:194,
  high:[735,1040], mic:[847,1040], send:[948,1040],
  titleSize:64, textSize:37, radius:44,
};
export const camera = { zoom:4.24, offset:[-24,50], shutter:.33, push:[.56,0,.22,1.04] };
export const lead=2;
export const opening = {
  origin:[455,1130], close:{x:455,y:1176,zoom:1.67}, click:[249,1157], wait:[344,1229],
  think:lead+1.03, firstKey:lead+2.08, returnName:lead+3.99, select:lead+4.24, drag:lead+4.56, span:1.44,
  lean:-4.4, fix:lead+6.57, build:lead+6.7,
  keys:[[0,'我'],[.135,'们'],[.31,'从'],[.57,'哪'],[.69,'里'],[.86,'开'],
    [.99,'使'],[1.42,'Backspace'],[1.68,'始']],
};
export const timing = Object.fromEntries(Object.entries({
  type:4.5, push:5.60, close:7.85, morph:8.37, reveal:9.20, hold:10.9,
}).map(([key,t])=>[key,opening.build+t]));
export const input = {
  content:'让我们开始吧。', focus:.29, keys:[.48,.72,.98,1.43,1.72,1.99,2.25],
  blink:.74, hover:[811,1168], point:[310,1063],
};
export const send = {
  press:.126, arrowScale:1.2, arrowDuration:.42, travel:93,
  fadeDuration:.55, finalScale:1.65,
};
export const brand = {
  size:248, lift:152, liftDuration:.86, rise:1.03, stagger:.041, bounce:.64,
  damping:.66, frequency:1.66, maskDuration:.48,
  lines:[
    { text:'ChatGPT Astra', delay:.16, size:92, y:94, tracking:-2.7 },
    { text:'6.3', delay:.76, size:110, y:227, tracking:-3.2 },
  ],
};
export const grip = { bar:[286,-12], plus:[12,1], mic:[0,15], high:[24,1], send:[18,12] };
export const weight = {
  heavy:{ tilt:.155, strength:.68, settle:.41, damping:.66, frequency:1.75 },
  type:{ tilt:.20, strength:.70, settle:.34, damping:.59, frequency:1.8 },
  light:{ tilt:.37, strength:.91, settle:.30, damping:.53, frequency:1.95 },
};
// actor, part, pickup time, total span, origin, snap offset, weight
export const carries = [
  ['red','bar',-.16,1.50,[-290,1345],[14,-4],'heavy'],
  ['orange','high',1.02,.99,[1175,1310],[-6,-3],'light'],
  ['red','plus',2.01,.88,[-180,1180],[6,-2],'light'],
  ['green','hint',2.40,1.15,[-220,862],[8,2],'type'],
  ['orange','mic',2.22,.82,[1170,848],[-4,4],'light'],
  ['orange','send',3.24,.92,[1180,1228],[-6,-2],'light'],
].map(([id,part,t,...rest])=>[id,part,t+opening.build,...rest]);
