/* HTML recreation. Motion helpers and artwork reused from @守拙Shouzhuo,
   Shouzhuo03/Shouzhuo-Video-Projects, CC BY 4.0. */
(() => {
  'use strict';
  const W = 960, H = 720, duration = 24.489;
  const canvas = document.getElementById('film'), ctx = canvas.getContext('2d');
  const {clamp, lerp, springStep, bezier} = window.M;
  const defaults = {hz:3.2, zeta:0.62, zetaBack:0.76, bounce:0.45};
  const params = {...defaults};
  const ease = bezier(.65, 0, .25, 1);
  const progress = (t,a,b) => clamp((t-a)/(b-a));
  const smooth = (t,a,b) => ease(progress(t,a,b));
  const font = (size,weight=700) => `${weight} ${size}px SHS, "Noto Sans SC Fallback", sans-serif`;
  const mono = size => `700 ${size}px ui-monospace, Menlo, monospace`;
  const cat = new Image(); cat.src = 'assets/cat.png';
  const bg = document.createElement('canvas'); bg.width=W; bg.height=H;
  const bx = bg.getContext('2d'), noise = bx.createImageData(W,H);
  let seed = 193;
  for(let i=0;i<noise.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)|0;const v=40+(seed>>>26)/10;noise.data[i]=noise.data[i+1]=noise.data[i+2]=v;noise.data[i+3]=255;}
  bx.putImageData(noise,0,0);
  const vignette=bx.createRadialGradient(480,340,80,480,360,650);vignette.addColorStop(0,'#ffffff02');vignette.addColorStop(1,'#00000020');bx.fillStyle=vignette;bx.fillRect(0,0,W,H);
  const surfaces=[];
  function makeCards(){
    surfaces.length=0;
    ['#2c9d51','#008eff','#ffa600'].forEach((color,id)=>{
      const c=document.createElement('canvas');c.width=520;c.height=680;const g=c.getContext('2d');g.scale(2,2);
      g.fillStyle=color;g.fillRect(0,0,260,340);
      if(id===0){g.imageSmoothingEnabled=false;g.drawImage(cat,42,34,176,176);}
      if(id===1){
        g.save();g.beginPath();g.roundRect(27,24,206,238,5);g.clip();
        const b=g.createLinearGradient(0,0,220,250);b.addColorStop(0,'#809ca8');b.addColorStop(.58,'#425961');b.addColorStop(1,'#172936');g.fillStyle=b;g.fillRect(27,24,206,238);
        const head=g.createLinearGradient(44,20,228,170);head.addColorStop(0,'#a0afb2');head.addColorStop(.55,'#71858d');head.addColorStop(1,'#3c525c');g.fillStyle=head;g.beginPath();g.moveTo(27,24);g.lineTo(194,24);g.lineTo(233,64);g.lineTo(233,177);g.lineTo(27,177);g.closePath();g.fill();
        g.fillStyle='#425864';g.beginPath();g.moveTo(194,24);g.lineTo(194,66);g.lineTo(233,66);g.closePath();g.fill();
        g.fillStyle='#06151c';for(const x of [76,150]){g.fillRect(x,80,29,7);g.fillRect(x,97,29,7);}
        g.fillStyle='#162b3c';g.fillRect(27,177,206,85);g.fillStyle='#d0d7d0';g.beginPath();g.moveTo(117,177);g.lineTo(145,177);g.lineTo(131,262);g.closePath();g.fill();g.fillStyle='#633135';g.beginPath();g.moveTo(125,178);g.lineTo(136,178);g.lineTo(138,234);g.lineTo(132,246);g.lineTo(126,233);g.closePath();g.fill();g.restore();
      }
      if(id===2){
        const lines=[['intro.mp4',true],['240 240     4.2 MB'],['1080 1920   30 帧'],['',false],['timeline.json',true],['80 · 128    29 小节'],['beats = 0.15 3.15,'],['  27.15 36.83 63.39'],['glyph-n.svg',true],['d   M 120 400 V 210'],[' c 120 120 300 120'],['nodes 12 · handles 8']];
        g.textAlign='left';g.textBaseline='top';let y=24;
        lines.forEach(([s,bar])=>{if(bar){g.fillStyle='#27252e';g.fillRect(23,y,214,14);g.fillStyle='#fff';g.font=mono(11);}else{g.fillStyle='#97ddff';if(s)g.fillRect(23,y,Math.min(210,s.length*8),14);g.fillStyle='#20353d';g.font=mono(14);}g.fillText(s,25,y+1);y+=16;});
      }
      g.font=font(31);g.textAlign='center';g.fillStyle='#f2f0e6';g.fillText(['AI复刻','分身乏术','手搓艺术家'][id],130,304);
      surfaces.push(c);
    });
  }
  // All cards are opaque atomic surfaces in a single 2D compositing pass.
  // The painter order changes only at the separated transfer pose, never
  // while their rotated rectangles overlap. No interpenetrating CSS planes.
  const slots=[{x:480,y:342,r:0,s:1,z:2},{x:285,y:272,r:-20,s:.94,z:0},{x:680,y:270,r:25,s:.94,z:1}];
  const orders=[[1,0,2],[0,2,1],[2,1,0]]; // card ID -> slot
  function cardState(t,start){
    const local=t-start;
    let order=orders[0],next=order,u=0,changing=false;
    for(let k=0;k<2;k++){const a=1.15+k*1.05;if(local>=a){order=orders[k];next=orders[k+1];u=progress(local,a,a+.8);changing=u<1;if(!changing)order=next;}}
    const middle=[{x:40,y:275,r:-16,s:.80},{x:480,y:250,r:0,s:.80},{x:920,y:275,r:16,s:.80}];
    return [0,1,2].map(id=>{
      const a=slots[order[id]],b=slots[next[id]];let q={...a};
      if(changing){
        // Transfer lanes depend on the old slot. All three are disjoint at u=.5.
        const m=middle[order[id]===1?0:order[id]===0?1:2];
        const from=u<.5?a:m,to=u<.5?m:b,v=ease(u<.5?u*2:(u-.5)*2);
        q={x:lerp(from.x,to.x,v),y:lerp(from.y,to.y,v),r:lerp(from.r,to.r,v),s:lerp(from.s,to.s,v),z:u<.5?a.z:b.z};
        const response=springStep(Math.max(0,u-.5)*1.6,params.hz,params.zetaBack);
        q.r+=clamp(response-1,-.2,.25)*params.bounce*9*smooth(u,.52,.62);
      }
      const enter=springStep(Math.max(0,local-id*.055),params.hz,params.zeta);
      q.y+=(1-clamp(enter,0,1.15))*600;
      q.s*=1+clamp(enter-1,-.25,.25)*params.bounce*.25;
      q.r+=clamp(enter-1,-.3,.3)*params.bounce*14;
      return {...q,id,alpha:progress(local,id*.055,id*.055+.1)};
    });
  }
  function corners(q){const a=q.r*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [[-130,-170],[130,-170],[130,170],[-130,170]].map(([x,y])=>({x:q.x+(x*c-y*s)*q.s,y:q.y+(x*s+y*c)*q.s}));}
  function overlap(a,b){const A=corners(a),B=corners(b);for(const p of [A,B])for(let i=0;i<4;i++){const v=p[i],w=p[(i+1)%4],n={x:-(w.y-v.y),y:w.x-v.x};const pa=A.map(v=>v.x*n.x+v.y*n.y),pb=B.map(v=>v.x*n.x+v.y*n.y);if(Math.max(...pa)<Math.min(...pb)||Math.max(...pb)<Math.min(...pa))return false;}return true;}
  function text(s,x,y,size=72,o={}){ctx.save();ctx.translate(x,y);ctx.rotate((o.r||0)*Math.PI/180);ctx.scale(o.scale??1,o.scale??1);ctx.globalAlpha=o.alpha??1;ctx.font=font(size,o.weight||700);ctx.textAlign=o.align||'center';ctx.textBaseline='middle';ctx.fillStyle=o.color||'#efeee7';if(o.glow){ctx.shadowColor=o.color||'#9defff';ctx.shadowBlur=14;}ctx.fillText(s,0,0);ctx.restore();}
  function typed(s,t,start,rate=.1){return s.slice(0,Math.max(0,Math.ceil((t-start)/rate)));}
  function star(x,y,r,alpha){ctx.save();ctx.translate(x,y);ctx.globalAlpha=alpha;ctx.fillStyle='#b4f5f1';ctx.shadowColor='#9ee9e9';ctx.shadowBlur=13;ctx.beginPath();for(let i=0;i<10;i++){let a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.42:r;ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}ctx.closePath();ctx.fill();ctx.restore();}
  function sparkles(t,base=0){[[570,285,11],[745,330,15],[602,415,15],[285,420,7],[767,397,6]].forEach(([x,y,r],i)=>star(x,y,r*(.8+.2*Math.sin(t*6+i)),clamp(Math.sin((t-base)*3-i*.7))* .8));}
  function cards(t,start,second=false){
    const local=t-start,state=cardState(t,start),zoom=lerp(1.65,.82,smooth(local,.15,1.05));
    ctx.save();ctx.translate(480,340);ctx.scale(zoom,zoom);ctx.translate(-480,-340);
    if(second){const exit=smooth(local,1.2,2);ctx.translate(0,exit*650);}
    state.sort((a,b)=>a.z-b.z).forEach(q=>{ctx.save();ctx.globalAlpha=q.alpha;ctx.translate(q.x,q.y);ctx.rotate(q.r*Math.PI/180);ctx.scale(q.s,q.s);ctx.shadowColor='#00000026';ctx.shadowBlur=15;ctx.shadowOffsetY=7;ctx.drawImage(surfaces[q.id],-130,-170,260,340);ctx.restore();});ctx.restore();
    const label=typed(second?'所以这三期视频':'就是这三期',t,start+.55,second?.1:.09);
    text(label+(local<1.5?'│':''),480,555,lerp(114,105,smooth(local,.7,1.4)),{scale:1+clamp(springStep(local-.35,params.hz,params.zeta)-1,-.2,.2)*params.bounce*.15});
    if(second)text('都是AI用代码做的',480,225,68,{alpha:smooth(local,1.0,1.4)});
  }
  const codeLines=[
    [['import ','#5699c2'],['{ layout, paint } ','#b3b3ae'],['from ','#5699c2'],['"./motion";','#46865b']],
    [['const ','#5699c2'],['stage = { width: ','#b3b3ae'],['3840','#c99833'],[', height: ','#b3b3ae'],['2880','#c99833'],[' };','#b3b3ae']],
    [['const ','#5699c2'],['palette = [','#b3b3ae'],['"#6BBAFE"','#6bbafe'],[', ','#b3b3ae'],['"#FFA000"','#ffa000'],[', ','#b3b3ae'],['"#2B9B53"','#2b9b53'],['];','#b3b3ae']],
    [['let ','#5699c2'],['progress = frame / ','#b3b3ae'],['30;','#c99833']],
    [['const ','#5699c2'],['ease = t ','#b3b3ae'],['=> ','#5699c2'],['t * t * (3 - 2 * t);','#b3b3ae']],
    [['const ','#5699c2'],['style = { align: ','#b3b3ae'],['"center"','#46865b'],[', weight: ','#b3b3ae'],['700','#c99833'],[' };','#b3b3ae']]
  ];
  function tokens(tokens,x,y,size){ctx.save();ctx.font=mono(size);ctx.textAlign='left';ctx.textBaseline='alphabetic';for(const [s,col]of tokens){ctx.fillStyle=col;ctx.fillText(s,x,y);x+=ctx.measureText(s).width;}ctx.restore();return x;}
  function code(t){
    const a=smooth(t,8.7,9.45);ctx.save();ctx.globalAlpha=a;
    codeLines.forEach((line,i)=>tokens(line,176,69+i*29,18));
    const value=typed('这就是',t,12,.15)+'代码动画?';
    const phrase=value||'代码动画?';
    tokens([['const ','#008fff'],['title = ','#efeee7'],['"','#408b54'],[phrase.replace('动画?',''),'#6bbafe'],['动画','#ffa600'],['?"','#408b54'],[';','#efeee7']],176,278,35);
    ctx.globalAlpha=a*.72;tokens([['const ','#5699c2'],['glyphs = layout(title);','#b3b3ae']],176,324,18);ctx.globalAlpha=a*.24;tokens([['paint(glyphs, palette);','#b3b3ae']],176,353,18);ctx.restore();
    const grow=smooth(t,9.2,9.85);ctx.save();ctx.globalAlpha=a;ctx.lineWidth=1.7;
    for(const [x1,x2,col] of [[554,362,'#76b9e7'],[628,548,'#d79b35']]){ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(x1,289);ctx.bezierCurveTo(x1,356,x2,421,x2,493);ctx.setLineDash([900]);ctx.lineDashOffset=900*(1-grow);ctx.stroke();}ctx.restore();
    const out=phrase.replace(/\?$/,t<15.8?'?':'');text(out,480,551,out.length>7?73:88,{alpha:1});
    if(t>10.25&&t<16.65){const p=smooth(t,10.25,11.4);const x=lerp(650,455,p),y=lerp(411,284,p);ctx.save();ctx.translate(x,y);ctx.scale(1.3,1.3);ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillStyle='white';ctx.strokeStyle='#111';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,30);ctx.lineTo(8,22);ctx.lineTo(13,32);ctx.lineTo(19,29);ctx.lineTo(14,19);ctx.lineTo(27,18);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
  }
  function renderAt(t){
    t=clamp(Number(t)||0,0,duration);ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.drawImage(bg,0,0);
    if(t<1.1){
      const p=springStep(t,params.hz,params.zeta),x=lerp(510,480,clamp(p,0,1.15));
      text('开源我的',x-136,360,64,{alpha:progress(t,0,.2)});text('工程文件',x+145,360,64,{color:'#75bfdc',glow:true,alpha:progress(t,.22,.55)});sparkles(t);
    }else if(t<5.2)cards(t,1.1);
    else if(t<8.65){const p=springStep(t-5.2,params.hz,params.zeta);text('他们是代码动画',480,360,86,{scale:lerp(.88,1,clamp(p,0,1.2)),r:lerp(-1.4,0,smooth(t,5.8,8.3))});if(t<5.65){ctx.save();ctx.translate(0,smooth(t,5.2,5.65)*500);ctx.globalAlpha=1-smooth(t,5.2,5.65);cardState(4.5,1.1).sort((a,b)=>a.z-b.z).forEach(q=>{ctx.save();ctx.translate(q.x,q.y+440);ctx.rotate(q.r*Math.PI/180);ctx.scale(.8,.8);ctx.drawImage(surfaces[q.id],-130,-170,260,340);ctx.restore();});ctx.restore();}}
    else if(t<9.1)text('代码动画?',480,360,80,{scale:lerp(1.1,1,smooth(t,8.65,9.1))});
    else if(t<16.65)code(t);
    else if(t<18.7)cards(t,16.65,true);
    else if(t<19.75)text('都是AI用代码做的',480,360,72,{scale:1+clamp(springStep(t-18.7,params.hz,params.zeta)-1,-.1,.2)*params.bounce*.1});
    else {const p=springStep(t-19.75,params.hz,params.zeta),dy=16*(1-clamp(p,0,1.2));text('开源在这个仓库',480,310+dy,72,{alpha:progress(t,19.75,20)});text('Shouzhuo03/Shouzhuo-Video-Projects',480,377+dy,32,{color:'#83c9e0',alpha:progress(t,19.95,20.3)});text('发给你的Ai',480,447+dy,72,{alpha:progress(t,20.15,20.5)});sparkles(t-19);}
    return t;
  }
  function setParams(v){for(const [key,lo,hi] of [['hz',1,6],['zeta',.2,1.5],['zetaBack',.2,1.5],['bounce',0,1]]){if(Number.isFinite(Number(v[key])))params[key]=clamp(Number(v[key]),lo,hi);}return {...params};}
  const ready=Promise.all([document.fonts.ready,new Promise(resolve=>{cat.onload=resolve;cat.onerror=resolve;if(cat.complete)resolve();})]).then(()=>{makeCards();renderAt(0);});
  window.Film={duration,defaults,params,ready,renderAt,setParams,cardState,overlap};
  window.animation={duration,seek:async t=>{await ready;renderAt(t);}};window.renderAt=renderAt;
})();
