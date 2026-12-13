import { svg } from '../Components/index.js';
import { composition as c } from './settings.js';

const response={linear:t=>t,smooth:t=>t*t*(3-2*t),in:t=>t*t,out:t=>t*(2-t)};
const {width:w,height:h}=c;

// Interpolate three aperture sizes along the normal of the focus plane.
function band(settings,index){
  const {angle,focusX,focusY,width,curve,falloff}=settings;
  const a=angle*Math.PI/180,nx=-Math.sin(a),ny=Math.cos(a);
  const center=(Math.abs(nx)*w+Math.abs(ny)*h)/2+nx*(focusX-w/2)+ny*(focusY-h/2);
  const stops=[];
  for(const sign of [-1,1])for(let i=0;i<=24;i++){
    const u=sign<0?1-i/24:i/24;
    const opacity=Math.min(1,Math.max(0,response[curve](u)*3-index));
    const pos=center+sign*(width/2+u*falloff);
    stops.push('rgba(0,0,0,'+opacity.toFixed(4)+') '+pos.toFixed(2)+'px');
  }
  return 'linear-gradient('+(180+angle)+'deg,'+stops.join(',')+')';
}

export function depthLayer(stage){
  const root=document.createElement('div');
  root.className='layer depth-corner';
  stage.append(root);
  const passes=[0,1,2].map(index=>{
    const layer=document.createElement('div');
    layer.className='layer';root.append(layer);
    const image=document.createElement('div');
    image.className='layer';layer.append(image);
    // Project each pupil sample on an HTML plane so perspective is retained.
    const samples=Array.from({length:9},(_,i)=>{
      const g=document.createElement('div');
      g.className='layer';
      g.style.opacity=1/(i+1);
      g.style.background=c.background;
      image.append(g);
      const use=svg(g,'svg',{width:w,height:h,overflow:'visible'});
      use.classList.add('layer');
      const ref=svg(use,'use');
      const r=Math.sqrt((i+.5)/9),a=i*2.39996323;
      return {g,use,ref,x:r*Math.cos(a),y:r*Math.sin(a)};
    });
    return {index,layer,image,samples};
  });
  const guide=svg(root,'svg',{width:w,height:h});
  guide.classList.add('layer');
  const axis=svg(guide,'g',{stroke:'#8253e5','stroke-width':2});
  const borders=[-1,1].map(()=>svg(axis,'rect',{x:-1500,width:3000,height:1500,fill:'#8854ee','fill-opacity':.18}));
  svg(axis,'path',{d:'M-1500 0H1500','stroke-dasharray':'9 7'});
  svg(axis,'circle',{r:9,fill:'white',class:'focus-point','pointer-events':'all',cursor:'move'});
  let last='';
  return (settings,show,source)=>{
    root.hidden=!settings||(!settings.radius&&!show);
    if(root.hidden)return;
    const hash=JSON.stringify(settings)+source.sourceId;
    for(const {index,layer,image,samples} of passes){
      layer.hidden=!settings.radius;
      if(layer.hidden)continue;
      if(hash!==last){
        layer.style.maskImage=band(settings,index);
        const radius=settings.radius*(index+1)/3;
        image.style.filter='blur('+radius*.23+'px)';
        for(const {g,ref,x,y} of samples){
          g.style.transform='translate('+radius*x+'px,'+radius*y+'px)';
          ref.setAttribute('href','#'+source.sourceId);
        }
      }
      image.style.background=source.frame.style.background;
      for(const {use} of samples){
        use.style.transform=source.plane.style.transform;
        use.style.transformOrigin='0 0';
      }
    }
    last=hash;
    guide.style.display=show?'':'none';
    if(show){
      axis.setAttribute('transform','translate('+settings.focusX+' '+settings.focusY+') rotate('+settings.angle+')');
      borders[0].setAttribute('y',-1500-settings.width/2);
      borders[1].setAttribute('y',settings.width/2);
    }
  };
}
