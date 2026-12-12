import { layout as L, input, send } from '../Tune/astra.js';
import { svg } from './index.js';
const {width:w,height:h,ink,font,blue,radius:r}=L;
export const label=(parent,content,size,attrs={})=>{
  const el=svg(parent,'text',{'font-family':font,'font-size':size,'font-weight':400,fill:ink,
    'dominant-baseline':'central','text-anchor':'middle',...attrs});
  el.textContent=content;
  return el;
};
const path=(g,d,stroke=ink,width=3.6)=>svg(g,'path',{d,stroke,'stroke-width':width,
  fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});
const field={x:-w/2,y:-h/2,width:w,height:h,rx:h/2};
export function bar(g){
  const body=svg(g,'rect',{...field,fill:'white',stroke:'#e6e6e6','stroke-width':1.6});
  body.style.filter='drop-shadow(0 3px 5px #0000000b) drop-shadow(0 10px 21px #00000009)';
}
export function title(g){
  label(g,'我们从哪里开始？',L.titleSize,{'font-weight':500,'letter-spacing':-1.4});
}
export function plus(g){path(g,'M-18 0H18 M0 -18V18',ink,4.2);}
export function high(g){
  label(g,'High',34,{x:-13,y:-2,fill:'#646464'});
  path(g,'M36 -4l9 9 9 -9','#707070',3.3);
}
export function mic(g){
  svg(g,'rect',{x:-8.4,y:-21,width:16.8,height:29,rx:8.4,stroke:ink,'stroke-width':3.5,fill:'none'});
  path(g,'M-16 0a16 16 0 0 0 32 0M0 16v6');
}
export function hint(g){
  label(g,'询问 ChatGPT',L.textSize,{x:L.textLeft-L.hint[0],'text-anchor':'start',fill:'#818181',y:-1});
}
export function entry(g){
  const text=label(g,'',L.textSize,{'text-anchor':'start',y:-1});
  const caret=svg(g,'rect',{y:-23,width:3.5,height:46,rx:1.75,fill:blue});
  const letters=Array.from(input.content);
  if (input.keys.length!==letters.length) throw Error('请给每个输入字符安排一次按键');
  return ({elapsed=-1})=>{
    const n=input.keys.filter(at=>elapsed>=at).length;
    text.textContent=letters.slice(0,n).join('');
    caret.setAttribute('x',text.getComputedTextLength()+2);
    caret.style.opacity=elapsed>=input.focus && (elapsed-input.focus)%input.blink<input.blink*.68 ? 1 : 0;
  };
}

let counter=0;
export function button(g){
  const id='input-clip-'+counter++;
  const clip=svg(svg(g,'defs'),'clipPath',{id});
  svg(clip,'rect',{...field,x:field.x+L.bar[0]-L.send[0],y:field.y+L.bar[1]-L.send[1]});
  const disk=svg(g,'circle',{r,fill:blue});
  const channel=svg(g,'g',{'clip-path':'url(#'+id+')'});
  const arrows=svg(channel,'g');
  const arrow='M0 19V-19M-17 -2L0 -19L17 -2';
  path(arrows,arrow,'white',5.3);
  const next=path(arrows,arrow,'white',5.3);
  next.setAttribute('transform','translate(0 '+send.travel+')');
  return ({press=1,roll=0,white=1,scale=1})=>{
    disk.setAttribute('r',r*press);
    arrows.style.filter=roll>0 && roll<1 ? 'drop-shadow(0 .5px 1.1px #1a529944)' : '';
    channel.setAttribute('opacity',white);
    // Cancel expansion of the parent in the clip plane. Crop to the input, never the disk.
    channel.setAttribute('transform','scale('+1/scale+')');
    arrows.setAttribute('transform','scale('+press*scale+') translate(0 '+(-roll*send.travel)+')');
  };
}
