const mint='#71f4d3',ice='#efffff',gold='#ffc276';
const clamp01=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp01(x);return x*x*(3-2*x)};
function text(c,s,x,y,size=52,color=ice,align='left',weight=500){c.save();c.font=`${weight} ${size}px Plex`;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y);c.restore()}
function pathStroke(c,path,color=mint,width=3,alpha=1){c.save();c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.shadowColor=color;c.shadowBlur=16;c.stroke(path);c.shadowBlur=0;c.strokeStyle=ice;c.lineWidth=width*.3;c.stroke(path);c.restore()}
function nose(c,t,x,y,scale=1,burst=0){
 c.save();c.translate(x,y);c.scale(scale,scale);
 const p=new Path2D('M -165 -295 C -10 -355 142 -268 136 -129 C 135 -72 163 -37 190 -3 C 212 23 211 41 176 47 L 144 54 Q 139 80 119 88 L 146 104 Q 151 119 131 130 Q 155 150 130 165 L 101 174 Q 98 233 36 255 L -72 279 L -107 354 L -270 354 L -240 195 C -306 137 -333 50 -327 -49 C -325 -152 -261 -258 -165 -295 Z');
 const g=c.createLinearGradient(-320,-200,220,100);g.addColorStop(0,'#091b2c');g.addColorStop(.62,'#123f4a');g.addColorStop(1,'#28676a');c.fillStyle=g;c.fill(p);pathStroke(c,p,mint,3,.95);
 const n=new Path2D('M 112 -73 C 68 -105 -32 -100 -72 -53 C -107 -12 -103 48 -69 76 C -21 108 64 94 123 70 M -63 62 C -56 5 3 -12 88 -7 M -70 40 C -28 -41 35 -43 92 -33 M -71 17 C -38 -62 33 -68 81 -52');pathStroke(c,n,mint,3,.75);
 const tissue=new Path2D('M -81 -60 C -31 -105 49 -97 98 -75 L 85 -60 Q -18 -84 -62 -36 Q -88 9 -60 47 L -74 68 Q -118 17 -81 -60 Z');c.fillStyle='rgba(113,244,211,.13)';c.fill(tissue);
 pathStroke(c,new Path2D('M -73 83 Q -69 145 -104 207 M -50 95 Q -33 154 -43 227'),mint,2,.35);
 pathStroke(c,new Path2D('M 128 57 Q 155 35 178 37 M 103 116 L 138 116 M 72 174 Q 80 163 99 168'),mint,2,.8);
 c.save();c.globalAlpha=.18;for(let i=0;i<18;i++){const yy=-190+i*26;const xx=-255+Math.sin(i*.55)*26;pathStroke(c,new Path2D(`M ${xx} ${yy} q 30 -12 60 -5`),mint,1,.3)}c.restore();
 if(!burst){for(let i=0;i<11;i++){let q=(t*.22+i*.091)%1;let px=440-q*320,py=-30+Math.sin(i*3.12)*72;drawDust(c,px,py,5+i%3,t+i)}}
 if(burst){for(let i=0;i<36;i++){let q=(burst+i*.027)%1;let px=178+q*640;let py=65+Math.sin(i*7.7)*q*230;let a=(1-q)*.8; c.globalAlpha=a;pathStroke(c,new Path2D(`M ${px-50*q} ${py} L ${px} ${py}`),mint,2,a);c.beginPath();c.fillStyle=ice;c.arc(px,py,2.3,0,7);c.fill()}c.globalAlpha=1}
 c.restore();
}
function drawDust(c,x,y,r,t){c.save();c.translate(x,y);c.rotate(t*.4);c.fillStyle=gold;c.shadowColor=gold;c.shadowBlur=12;c.beginPath();for(let j=0;j<10;j++){let a=j*Math.PI/5,rad=r*(j%2?.6:1.4);c.lineTo(Math.cos(a)*rad,Math.sin(a)*rad)}c.closePath();c.fill();c.restore()}
function panel(c,n,label,t){text(c,n,132,126,16,'#71f4d3');text(c,label,200,126,16,'#8ab2ba');c.fillStyle='rgba(113,244,211,.15)';c.fillRect(132,165,1656,1);c.fillStyle=mint;c.fillRect(132,165,1656*clamp01(t/15),2)}
function source(c){text(c,'机制示意 · 非解剖比例',132,856,16,'#63818e');text(c,'来源  NIH / MedlinePlus · Healthdirect',1788,856,16,'#63818e','right')}
function label(c,x,y,dx,dy,s){pathStroke(c,new Path2D(`M ${x} ${y} L ${x+dx*.55} ${y+dy} L ${x+dx} ${y+dy}`),mint,1.5,.5);c.beginPath();c.arc(x,y,5,0,7);c.fillStyle=ice;c.fill();text(c,s,x+dx+(dx>0?12:-12),y+dy-22,24,'#a4d7d5',dx>0?'left':'right')}
function brain(c,t,x,y,r=210){
 c.save();c.translate(x,y);const g=c.createRadialGradient(-60,-60,10,0,0,r);g.addColorStop(0,'#326b72');g.addColorStop(1,'#082a3b');
 const p=new Path2D();for(let i=0;i<=150;i++){let a=i/150*Math.PI*2;let rr=r*(1+.05*Math.sin(a*11)+.025*Math.cos(a*23));let xx=Math.cos(a)*rr*1.15,yy=Math.sin(a)*rr*.85;if(i===0)p.moveTo(xx,yy);else p.lineTo(xx,yy)}p.closePath();c.fillStyle=g;c.fill(p);pathStroke(c,p,mint,3);
 for(let j=0;j<8;j++){let yy=-125+j*35;const p=new Path2D(`M -160 ${yy} C -110 ${yy-70} -70 ${yy+50} -25 ${yy} S 100 ${yy-42} 165 ${yy+10}`);pathStroke(c,p,mint,2,.3+.1*Math.sin(t*2+j))}
 pathStroke(c,new Path2D('M 0 -170 Q -30 -110 0 -50 Q 24 12 0 65 Q -20 120 0 175'),ice,2,.6);
 for(let j=0;j<6;j++){let a=t*1.2+j*1.05;let xx=Math.cos(a)*r*.65,yy=Math.sin(a*1.2)*r*.5;let glow=c.createRadialGradient(xx,yy,1,xx,yy,22);glow.addColorStop(0,'rgba(239,255,255,.9)');glow.addColorStop(.2,'rgba(113,244,211,.5)');glow.addColorStop(1,'rgba(113,244,211,0)');c.fillStyle=glow;c.fillRect(xx-22,yy-22,44,44)}c.restore();
}
