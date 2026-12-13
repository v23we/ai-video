import { svg } from './index.js';
import { label } from './interface.js';
import { brand, camera } from '../Tune/astra.js';
export function logo(g){
  const size=brand.size/camera.zoom;
  svg(g,'image',{x:-size/2,y:-size/2,width:size,height:size,href:'/Assets/knot.svg'});
}
let clipId=0;
export function words(parent){
  const g=svg(parent,'g',{transform:'scale('+1/camera.zoom+')'});
  const rows=brand.lines.map(({text,delay,size,y,tracking})=>{
    const id='rise-'+clipId++;
    const clip=svg(svg(g,'defs'),'clipPath',{id});
    const top=y-size*.67,bottom=y+size*.69;
    const mask=svg(clip,'rect',{x:-540,width:1080});
    const line=svg(g,'g',{'clip-path':'url(#'+id+')'});
    const glyphs=Array.from(text,ch=>label(line,ch,size,{'font-weight':500,'xml:space':'preserve'}));
    const widths=glyphs.map((node,i)=>text[i]===' '?size*.26:node.getComputedTextLength());
    let x=-(widths.reduce((a,b)=>a+b,0)+(widths.length-1)*tracking)/2;
    glyphs.forEach((node,i)=>{
      node.setAttribute('x',x+widths[i]/2);
      x+=widths[i]+tracking;
    });
    return t=>{
      const u=MotionCore.remap(t,delay,delay+brand.maskDuration);
      const height=(bottom-top)*u*(2-u);
      mask.setAttribute('height',height);
      mask.setAttribute('y',bottom-height);
      glyphs.forEach((node,i)=>{
        const start=delay+i*brand.stagger;
        const phase=MotionCore.remap(t,start,start+brand.bounce);
        const rise=MotionCore.spring(phase,brand.damping,brand.frequency);
        node.setAttribute('y',y+(1-rise)*brand.rise*size);
        node.setAttribute('opacity',MotionCore.remap(phase,0,.19));
      });
    };
  });
  return ({elapsed=-1})=>rows.forEach(render=>render(elapsed));
}
