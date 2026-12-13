import { layout as L, input, send, opening as A } from '../Tune/astra.js';
import { cast } from '../Characters/index.js';
import { svg, glowFilter } from './index.js';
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
let typeId=0;
export function title(g){
  const color=cast.orange.color, size=L.titleSize, step=size-1.4;
  let content='';
  const keys=A.keys.map(([offset,key])=>{
    content=key==='Backspace'?content.slice(0,-1):content+key;
    return {at:A.firstKey+offset,content,key};
  });
  const left=-content.length*step/2;
  const id='typing-gradient-'+typeId++;
  const gradient=svg(svg(g,'defs'),'linearGradient',{id,gradientUnits:'userSpaceOnUse',y1:0,y2:0});
  svg(gradient,'stop',{offset:0,'stop-color':ink});
  svg(gradient,'stop',{offset:1,'stop-color':color});
  const text=label(g,'',size,{x:left,'text-anchor':'start','font-weight':500,'letter-spacing':-1.4});
  const caret=svg(g,'rect',{y:-size*.565,width:5,height:size*1.13,rx:2.5,fill:color});
  caret.style.filter=glowFilter(color);
  const halo=label(g,'',size,{'font-weight':500,fill:color});
  halo.style.filter='blur(6px)';
  return ({elapsed:t=0,glow,color:tint})=>{
    caret.style.filter=glowFilter(tint??color,glow);
    caret.setAttribute('fill',tint??color);
    gradient.lastElementChild.setAttribute('stop-color',tint??color);
    halo.setAttribute('fill',tint??color);
    const key=keys.findLast(k=>k.at<=t);
    const value=key?.content??'';
    const end=left+step*value.length;
    const fade=1-MotionCore.remap(t,A.returnName,A.select+.05);
    const fresh=key && key.key!=='Backspace'?1-MotionCore.remap(t-key.at,.09,.40):0;
    const blink=t<A.firstKey ? .22+.78*Math.cos((t-A.think)*Math.PI/.85)**2 : 1;
    caret.setAttribute('x',end+(value?4:0));
    caret.style.opacity=t<A.think?0:fade*blink;
    text.textContent=value;
    text.setAttribute('fill',fresh?'url(#'+id+')':ink);
    const tail=size*1.9;
    gradient.setAttribute('x1',end-tail*fresh);
    gradient.setAttribute('x2',end+tail*(1-fresh));
    halo.textContent=fresh?value.at(-1):'';
    halo.setAttribute('x',end-step/2);
    halo.style.opacity=.32*fresh;
  };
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
  const id='entry-gradient-'+typeId++;
  const gradient=svg(svg(g,'defs'),'linearGradient',{id,gradientUnits:'userSpaceOnUse',y1:0,y2:0});
  svg(gradient,'stop',{offset:0,'stop-color':ink});
  svg(gradient,'stop',{offset:1,'stop-color':blue});
  const text=label(g,'',L.textSize,{'text-anchor':'start',y:-1,fill:'url(#'+id+')'});
  // Scale the Typing reference's two glow passes and sharp core to the field.
  const caret=svg(g,'g',{fill:blue});
  const scale=L.textSize/58;
  const strips=[0,1,2].map(()=>svg(caret,'rect',{y:-37,height:74}));
  let glowKey;
  function setGlow(values){
    const {radius,inner,outer}={...CursorTypingParams.glow,...values};
    const next=[radius,inner,outer].join();
    if(next===glowKey)return;
    glowKey=next;
    [[radius,outer],[radius/4,inner],[0,100]].forEach(([blur,strength],i)=>{
      const strip=strips[i],width=Math.max(5,blur*2);
      for(const [key,v] of Object.entries({x:(5-width)/2,width,rx:Math.min(width/2,10),opacity:strength/100}))strip.setAttribute(key,v);
      strip.style.filter=blur?'blur('+blur+'px)':'none';
    });
  }
  const letters=Array.from(input.content);
  if (input.keys.length!==letters.length) throw Error('请给每个输入字符安排一次按键');
  return ({elapsed=-1,glow})=>{
    setGlow(glow);
    const n=input.keys.filter(at=>elapsed>=at).length;
    const value=letters.slice(0,n).join('');
    if(text.textContent!==value)text.textContent=value;
    const end=text.getComputedTextLength();
    gradient.setAttribute('x1',Math.max(0,end-L.textSize*2.75));
    gradient.setAttribute('x2',Math.max(1,end));
    caret.setAttribute('transform','translate('+(end+(n?4:0))+' -1) scale('+scale+')');
    caret.style.opacity=elapsed>=input.focus && (elapsed<=input.keys.at(-1)+.2 || (elapsed-input.focus)%input.blink<input.blink*.68) ? 1 : 0;
  };
}

let counter=0;
export function button(g){
  const id='send-clip-'+counter++;
  const clip=svg(svg(g,'defs'),'clipPath',{id});
  svg(clip,'circle',{r:r-.3});
  svg(g,'circle',{r,fill:blue});
  const channel=svg(g,'g',{'clip-path':'url(#'+id+')'});
  const arrows=svg(channel,'g');
  const arrow='M0 19V-19M-17 -2L0 -19L17 -2';
  path(arrows,arrow,'white',5.3);
  const next=path(arrows,arrow,'white',5.3);
  next.setAttribute('transform','translate(0 '+send.travel+')');
  return ({arrowScale=1,roll=0,white=1})=>{
    channel.setAttribute('opacity',white);
    arrows.setAttribute('transform','scale('+arrowScale+') translate(0 '+(-roll*send.travel)+')');
  };
}
