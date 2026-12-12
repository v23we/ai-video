// Seconds, pixels and degrees. All positions are object grip points.
export const layout = {
  font: '"Astra UI", "Source Han Sans SC", "Source Han Sans CN", sans-serif',
  ink:'#171717', blue:'#1479ff', bar:[540,1040], width:944, height:128,
  title:[550,865], plus:[132,1040], hint:[322,1040], textLeft:194,
  high:[735,1040], mic:[847,1040], send:[948,1040],
  titleSize:64, textSize:37, radius:44,
};
export const camera = { zoom:4.24, offset:[-12,-6], shutter:.33, push:[.56,0,.22,1.04] };
export const timing = { type:4.5, push:6, close:6.8, morph:7.7, reveal:8.8, hold:10.5 };
export const input = {
  content:'让我们开始吧。', focus:.29, keys:[.41,.515,.60,.735,.855,.94,1.09],
  blink:.74, hover:[811,1168], point:[310,1063],
};
export const send = {
  press:.126, depth:.89, arrowAt:.18, arrowDuration:.625, travel:94,
  fadeAt:.24, fadeDuration:.76, finalScale:1.84,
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
  ['red','bar',.015,1.50,[-290,1345],[14,-4],'heavy'],
  ['green','title',.09,1.60,[1430,490],[-9,3],'type'],
  ['orange','high',.91,1.07,[1175,1310],[-6,-3],'light'],
  ['red','plus',2.01,.88,[-104,1180],[6,-2],'light'],
  ['green','hint',2.26,1.17,[-190,886],[8,2],'type'],
  ['orange','mic',2.22,.82,[1170,848],[-4,4],'light'],
  ['orange','send',3.24,.92,[1180,1228],[-6,-2],'light'],
];
