/* Eight-hour day — procedural Canvas keyframes, no external assets.
 * API: EightHours.renderFrame(ctx, sceneIndex, timeSeconds)
 * Coordinates use a 512 × 512 design space; destination can be any square size.
 * All animation is a pure function of time, with seeded texture for stable exports.
 */
(function(root){
'use strict';
const TAU=Math.PI*2;
const scenes=[
 {name:'现代下班',chapter:'序幕',note:'黄昏、工位与疲惫的纸片人。时钟停在 18:00。',color:'#85b5cf'},
 {name:'16 小时工厂',chapter:'第一幕',note:'重复运转的机器、弯曲的身体与高处的工厂主。',color:'#c88b58'},
 {name:'一天的三个八小时',chapter:'第二幕',note:'三个等大扇区分别呈现工作、休闲和睡眠。',color:'#a8c99b'},
 {name:'芝加哥抗争',chapter:'第三幕',note:'黑白人群与红色纸片构成抗争的视觉高潮。',color:'#df665b'},
 {name:'中国五四时期',chapter:'中国段落',note:'学生与工人并肩前行；横幅留白，无字幕。',color:'#dcab80'},
 {name:'福特流水线',chapter:'福特段落',note:'蓝白厂房、五枚金币与有序的汽车流水线。',color:'#8bc7d4'}
];
let c,t=0,seed=1;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function poly(a,fill,stroke){c.beginPath();a.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=.7;c.stroke();}}
function line(a,col,w=1){c.beginPath();a.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.strokeStyle=col;c.lineWidth=w;c.lineCap='butt';c.lineJoin='miter';c.stroke();}
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
function ellipse(x,y,rx,ry,col){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=col;c.fill();}
function circle(x,y,r,col){ellipse(x,y,r,r,col);}
function shade(hex,n){let a=hex.replace('#','');return '#'+[0,2,4].map(k=>Math.max(0,Math.min(255,parseInt(a.slice(k,k+2),16)+n)).toString(16).padStart(2,'0')).join('');}
function P(x,y,z=0){return [256+(x-y)*29,280+(x+y)*15-z*39];}
function box(x,y,z,w,d,h,col){let A=P(x,y,z),B=P(x+w,y,z),C=P(x+w,y+d,z),D=P(x,y+d,z),a=P(x,y,z+h),b=P(x+w,y,z+h),cc=P(x+w,y+d,z+h),dd=P(x,y+d,z+h);poly([D,C,cc,dd],shade(col,-25));poly([B,C,cc,b],shade(col,-44));poly([a,b,cc,dd],shade(col,22));}
function shadow(x,y,w=1){let q=P(x,y);ellipse(q[0]+10,q[1]+4,w*20,w*7,'#080c133d');}
function background(top,bottom){let g=c.createLinearGradient(0,0,0,512);g.addColorStop(0,top);g.addColorStop(1,bottom);rect(0,0,512,512,g);}
function floor(col){box(-4.7,-4.7,-.35,9.4,9.4,.35,col);for(let x=-4.5;x<4.7;x+=.75)for(let y=-4.5;y<4.7;y+=.75){let v=rand();if(v>.25)poly([P(x,y,.006),P(x+.69,y,.006),P(x+.69,y+.69,.006),P(x,y+.69,.006)],shade(col,Math.floor(v*18)-8));}}
function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#00000000');rect(x-r,y-r,2*r,2*r,g);}
function beam(a,b,d,col){poly([a,b,[b[0]+d,b[1]+320],[a[0]+d-90,a[1]+320]],col);}
function paper(x,y,s=1,pose='stand',cap=true,col='#eee8d6',phase=0){
 c.save();c.translate(x,y);c.scale(s,s);let bob=Math.sin(t*3+phase)*1.1;
 let head=[0,-61+bob],hip=[0,-23+bob],neck=[0,-45+bob],arms,legs;
 if(pose==='work'){head=[-13,-52+bob];neck=[-10,-39+bob];hip=[3,-22];arms=[[-10,-39],[-22,-28],[-35,-31]];legs=[[-14,0],[3,-22],[18,0]];}
 else if(pose==='raise'){arms=[[-24,-63],[-17,-40],[0,-42],[16,-48],[23,-71+Math.sin(t*3+phase)*2]];legs=[[-15,0],[0,-24],[14,0]];}
 else if(pose==='walk'){let v=Math.sin(t*3+phase)*7;arms=[[-18,-24-v],[0,-44],[18,-24+v]];legs=[[-14-v,0],[0,-23],[14+v,-2]];}
 else if(pose==='sit'){head=[-5,-45];neck=[-5,-30];hip=[0,-7];arms=[[-5,-30],[9,-15],[24,-15]];legs=[[0,-7],[20,-7],[27,10]];}
 else if(pose==='slump'){head=[-20,-37];neck=[-12,-26];hip=[9,-10];arms=[[-12,-26],[-27,-17],[-43,-20]];legs=[[9,-10],[24,-10],[27,13]];}
 else {arms=[[-17,-23],[0,-44],[18,-23]];legs=[[-13,0],[0,-23],[14,0]];}
 // Thin offset edge makes this a paper cutout, never a solid human model.
 c.save();c.translate(2,1);line(legs,'#75736a',6);line([hip,neck],'#75736a',7);line(arms,'#75736a',5);circle(head[0],head[1],10,'#75736a');c.restore();
 line(legs,col,6);line([hip,neck],col,7);line(arms,col,5);circle(head[0],head[1],10,col);
 if(cap){poly([[head[0]-11,head[1]-5],[head[0]-9,head[1]-13],[head[0]+6,head[1]-13],[head[0]+11,head[1]-5]],'#64727a');rect(head[0]-13,head[1]-6,26,3,'#859298');}
 if(pose==='owner'){rect(head[0]-9,head[1]-28,18,18,'#111821');rect(head[0]-14,head[1]-11,28,4,'#111821');c.strokeStyle='#d7b66e';c.lineWidth=1.3;c.beginPath();c.arc(head[0]+5,head[1],4,0,TAU);c.stroke();}
 c.restore();
}
function person(x,y,s,pose,cap=true,col,phase=0,z=0){shadow(x,y,s*.65);let q=P(x,y,z);paper(...q,s,pose,cap,col,phase);}
function gear(x,y,r,rot,col){let pts=[];for(let i=0;i<64;i++){let a=i/64*TAU+rot,k=i%4<2?r:r*.84;pts.push([x+Math.cos(a)*k,y+Math.sin(a)*k]);}poly(pts,col);circle(x,y,r*.58,shade(col,-29));circle(x,y,r*.15,shade(col,48));for(let i=0;i<5;i++){let a=i/5*TAU+rot;line([[x+Math.cos(a)*r*.2,y+Math.sin(a)*r*.2],[x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.58]],col,r*.13);}}
function smoke(x,y,scale,col){for(let i=0;i<7;i++){let u=(i/7+t*.12)%1;let size=(10+u*24)*scale;rect(x+Math.sin(u*6+t*.4)*10*scale-size/2,y-u*100*scale,size,size,col);}}
function lamp(x,y,h=2.6){let p=P(x,y),q=P(x,y,h);line([p,q],'#333b3e',3);rect(q[0]-6,q[1]-10,12,14,'#d0a05f');rect(q[0]-4,q[1]-7,8,10,'#ffdf9a');poly([[q[0]-10,q[1]-10],[q[0],q[1]-17],[q[0]+10,q[1]-10]],'#293239');glow(q[0],q[1],50,'#f5c47d24');}
function windowPane(x,y,w,h){rect(x,y,w,h,'#142737');rect(x+3,y+3,w-6,h-6,'#86a8ad');for(let k=1;k<3;k++)rect(x+k*w/3,y,2,h,'#243440');rect(x,y+h*.5,w,2,'#243440');}
function office(){
 background('#192838','#596b79');
 poly([[0,0],[512,0],[512,235],[0,135]],'#273c50');
 for(let i=0;i<4;i++){let x=40+i*124,y=37+i*11;rect(x,y,90,124,'#111f32');let g=c.createLinearGradient(0,y,0,y+124);g.addColorStop(0,'#53748d');g.addColorStop(.65,'#db9c80');g.addColorStop(1,'#f4c08f');rect(x+5,y+5,80,114,g);for(let j=0;j<5;j++)rect(x+6+j*15,y+80-rand()*25,13,39+rand()*12,'#465365');rect(x+42,y,4,124,'#263d50');}
 floor('#586675');beam([160,72],[205,80],150,'#ffc78b12');
 function desk(x,y,sitter=false){box(x,y,0,.12,.12,1.3,'#253947');box(x+1.8,y,0,.12,.12,1.3,'#253947');box(x+1.8,y+1.05,0,.12,.12,1.3,'#253947');box(x,y,1.3,2,1.2,.12,'#899b9f');let p=P(x+.7,y+.35,1.45);line([[p[0],p[1]],[p[0],p[1]-10]],'#1c3041',4);rect(p[0]-22,p[1]-42,43,30,'#152b3b');rect(p[0]-19,p[1]-39,37,24,'#80becb');rect(p[0]-15,p[1]-34,20,2,'#d7eef0');rect(p[0]-15,p[1]-29,28,2,'#4c93aa');poly([P(x+.5,y+.7,1.45),P(x+1.5,y+.7,1.45),P(x+1.5,y+1,1.45),P(x+.5,y+1,1.45)],'#263c4b');if(sitter){box(x+2,y+.4,.2,.75,.7,.4,'#2c3b4d');let q=P(x+2.1,y+.8,.65);paper(q[0],q[1],1.35,'slump',false);}}
 desk(-2.9,-3.4);desk(.5,-3.4);desk(-.9,.7,true);
 let q=P(-.7,.85,1.6);rect(q[0]-28,q[1]-7,27,13,'#142734');c.fillStyle='#d4edf0';c.font='7px monospace';c.fillText('18:00',q[0]-26,q[1]+2);
 box(-3.8,2.5,0,.65,.65,.55,'#b38e70');let p=P(-3.5,2.8,.6);line([[p[0],p[1]],[p[0],p[1]-33]],'#687d65',3);for(let i=0;i<5;i++)poly([[p[0],p[1]-i*6],[p[0]+(i%2?18:-18),p[1]-15-i*5],[p[0]+(i%2?10:-10),p[1]-i*5]],'#8caa86');
 glow(300,240,170,'#8fc4dc15');
}
function loom(x,y,k){box(x,y,0,1.4,1.2,.35,'#3b3935');box(x,y,.35,.15,1.2,1.7,'#6e5542');box(x+1.25,y,.35,.15,1.2,1.7,'#6e5542');box(x,y,1.9,1.4,.15,.2,'#a4835d');poly([P(x+.15,y,1.8),P(x+1.2,y,1.8),P(x+1.2,y+.9,.65),P(x+.15,y+.9,.65)],'#b5a184');for(let i=0;i<12;i++)line([P(x+.15+i*.085,y,1.8),P(x+.15+i*.085,y+.9,.65)],i%2?'#dbc9a4':'#796b58',.8);let g=P(x+1.6,y+.6,.65);gear(...g,15,t*.5+k,'#8f714f');let a=P(x+1.5,y+1.1,.3);line([a,[a[0]-11,a[1]-28-Math.sin(t*3+k)*4]],'#b49c74',4);}
function factory(){
 background('#181d21','#564238');
 for(let i=0;i<5;i++){rect(20+i*114,0,15,253,'#2c2e2c');windowPane(43+i*112,38,55,88);}
 for(let i=0;i<4;i++)beam([55+i*112,65],[80+i*112,65],-45,'#dbb36a09');
 floor('#574b3e');
 for(let i=0;i<3;i++){let x=-3.8+i*2.5;loom(x,-2.7,i);person(x+1.1,-.7,1,'work',true,'#ddd8c8',i);}
 box(-4,-4,2.9,7.8,1,.2,'#383a35');for(let i=0;i<9;i++){line([P(-4+i,-3,3),P(-4+i,-3,3.8)],'#66675b',2);}line([P(-4,-3,3.8),P(4,-3,3.8)],'#85806b',2);
 let q=P(2.3,-3.6,3.15);paper(q[0],q[1],.85,'owner',false,'#10161a');
 loom(-2.1,1.7,4);person(-.8,3.7,1.3,'work',true,'#eee5cf',3);lamp(3.9,1.4);smoke(70,169,.8,'#a69b7d13');glow(280,238,190,'#e99d4c0c');
}
function thirds(){
 background('#14282b','#2e4643');let cx=256,cy=286,rx=198,ry=108;
 ellipse(cx,cy+42,213,116,'#08191d5c');
 function wedge(a,b,col){let top=[[cx,cy]],side=[];for(let i=0;i<=50;i++){let n=a+(b-a)*i/50;top.push([cx+Math.cos(n)*rx,cy+Math.sin(n)*ry]);}poly(top.map(p=>[p[0],p[1]+28]),shade(col,-38));poly(top,col);line(top,'#1a3036',5);for(let i=0;i<100;i++){let ang=a+rand()*(b-a),rad=Math.sqrt(rand())*.91;rect(cx+Math.cos(ang)*rx*rad,cy+Math.sin(ang)*ry*rad,2+rand()*5,2,shade(col,rand()>.5?9:-10));}}
 wedge(Math.PI*7/6,Math.PI*11/6,'#6b9274');wedge(-Math.PI/6,Math.PI/2,'#3b5877');wedge(Math.PI/2,Math.PI*7/6,'#92694e');
 // Small semantic props are placed inside their corresponding equal sector.
 c.save();c.translate(149,273);rect(-31,-56,8,60,'#523d30');rect(23,-56,8,60,'#523d30');rect(-31,-60,62,7,'#c49a6a');for(let i=0;i<10;i++)line([[-21+i*5,-53],[-21+i*5,-2]],'#e2c59a',1);gear(34,-13,15,t*.4,'#d4a46c');c.restore();paper(130,320,.83,'work');
 let tr=[268,182];line([[tr[0],tr[1]],[tr[0],tr[1]-56]],'#605447',9);poly([[223,149],[245,103],[281,108],[304,140],[283,164],[244,164]],'#88ad7e');poly([[245,103],[281,108],[269,145],[240,141]],'#b4cb8b');paper(246,223,.7,'sit',false);poly([[278,216],[293,210],[304,215],[288,222]],'#e7debe');
 poly([[318,281],[360,302],[360,335],[318,314]],'#294252');poly([[282,297],[318,280],[360,302],[325,320]],'#aabac2');poly([[282,297],[325,320],[325,339],[282,315]],'#344f75');ellipse(301,294,10,7,'#e5ddc8');poly([[308,293],[345,310],[324,321],[293,305]],'#6f8bad');
 circle(372,223,18,'#eed79c');circle(380,215,17,'#284252');
 paper(110,423,1.15,'raise',false);poly([[103,375],[110,379],[103,383]],'#7bbd95');poly([[117,375],[110,379],[117,383]],'#7bbd95');beam([180,-10],[260,-10],55,'#e8d89a0b');glow(260,165,170,'#b8d9a112');
}
function building(x,y,w=1.5,d=1.2,h=3,col='#384149',chinese=false){box(x,y,0,w,d,h,col);if(chinese){poly([P(x-.2,y-.2,h),P(x+w+.2,y-.2,h),P(x+w+.2,y+d+.2,h),P(x-.2,y+d+.2,h)],'#343b40');poly([P(x-.2,y-.2,h),P(x+w+.2,y-.2,h),P(x+w/2,y+d/2,h+.6)],'#677172');poly([P(x+w+.2,y-.2,h),P(x+w+.2,y+d+.2,h),P(x+w/2,y+d/2,h+.6)],'#232d33');}for(let j=0;j<3;j++){let z=.6+j*.75;poly([P(x+w+.01,y+.2,z),P(x+w+.01,y+.85,z),P(x+w+.01,y+.85,z+.4),P(x+w+.01,y+.2,z+.4)],chinese?'#c9aa7b':'#65747a');}}
function banner(x,y,w,h,phase=0){line([[x,y+h+61],[x,y-6]],'#b9a897',3);let sway=Math.sin(t*1.7+phase)*4;poly([[x,y],[x+w*.5,y-2+sway],[x+w,y+5],[x+w,y+h+5],[x+w*.5,y+h-2+sway],[x,y+h]],'#c44137');poly([[x+w*.5,y-2+sway],[x+w,y+5],[x+w,y+h+5],[x+w*.5,y+h-2+sway]],'#a63032');}
function crowd(chinese){
 background(chinese?'#4b5355':'#141d24',chinese?'#b29776':'#414b50');
 floor(chinese?'#7c7667':'#42494c');
 for(let i=0;i<3;i++){building(-4.5+i*2,-4,1.6,1.3,2.7+i%2*.45,chinese?'#6d6f67':'#373d40',chinese);building(-4.6,-1.9+i*2,1.1,1.5,2.7,chinese?'#717369':'#343b40',chinese);}
 if(chinese)beam([290,-25],[370,-25],-170,'#ffdfac17');else beam([260,50],[280,50],-100,'#f1efdf15');
 const units=[];for(let row=0;row<4;row++)for(let col=0;col<5;col++){let x=-1.7+col*1.05,y=-2+row*1.6;units.push({x,y,order:x+y,col,row});}units.sort((a,b)=>a.order-b.order);
 for(let u of units){let s=.65+u.row*.055;person(u.x,u.y,s,chinese?'walk':'raise',true,u.col%3===0?'#b9c2c0':'#e2dfd2',u.row+u.col);}
 banner(221,171,98,28);banner(367,208,68,23,2);
 if(chinese){paper(251,424,1.18,'raise',true);paper(312,412,1.1,'walk',true,'#e3dcca',1);poly([[223,342],[235,337],[243,358],[232,362]],'#f4edda');}
 else {paper(263,431,1.28,'raise',true);paper(333,403,1,'raise',true,'#c6c9c0',3);}
 lamp(4.2,-1.6,3.1);lamp(-2.9,2.7,3);
 for(let i=0;i<27;i++){let x=(rand()*580+t*(5+i%3))%580-34,y=(rand()*490+t*(4+i%4))%490;poly([[x,y],[x+3+i%4,y+1],[x+2,y+7]],chinese?'#cf665860':'#ed554abd');}
 glow(270,130,210,chinese?'#f9d3a623':'#e9ede711');
}
function car(x,y){box(x,y,.25,1.1,2.1,.38,'#23353e');box(x+.12,y+.2,.63,.86,.8,.4,'#263e49');box(x+.12,y+1.07,.63,.86,.75,.75,'#263740');poly([P(x+.14,y+1.07,1),P(x+.96,y+1.07,1),P(x+.96,y+1.07,1.32),P(x+.14,y+1.07,1.32)],'#9dc8d1');box(x+.05,y+1.02,1.4,1,.94,.1,'#121f29');for(let yy of [.4,1.65])for(let xx of [0,1.12]){let p=P(x+xx,y+yy,.3);ellipse(...p,9,12,'#17242b');ellipse(...p,5,7,'#89969b');line([[p[0]-4,p[1]-5],[p[0]+4,p[1]+5]],'#d3dbd8',1);line([[p[0]-4,p[1]+5],[p[0]+4,p[1]-5]],'#d3dbd8',1);}let p=P(x+.5,y,.87);rect(p[0]-6,p[1]-7,13,16,'#76878a');for(let j=0;j<5;j++)rect(p[0]-4+j*2,p[1]-5,1,12,'#293d46');}
function ford(){
 background('#608193','#d6e1dc');
 for(let i=0;i<5;i++){windowPane(5+i*115,20,85,133);rect(1+i*115,0,6,223,'#3e5a69');}for(let i=0;i<4;i++){line([[i*150-90,0],[i*150+100,190]],'#405c69',5);}
 floor('#a1b0af');
 box(-3.4,-3.6,.05,1.9,7.6,.22,'#536f7c');box(.1,-3.6,.05,1.9,7.6,.22,'#536f7c');
 for(let i=0;i<20;i++){let yy=-3.5+((i*.4+t*.18)%7.5);line([P(-3.4,yy,.3),P(-1.5,yy,.3)],'#b4c5c8',2);line([P(.1,yy,.3),P(2,yy,.3)],'#b4c5c8',2);}
 car(-3,-2.9);car(.5,-2.5);person(3.2,-1.2,.85,'work',true);car(-3,.3);car(.5,.8);person(-.5,2.6,.95,'stand',true);person(3.4,2.4,1,'work',true);
 box(-.8,3.6,0,2.2,1,.8,'#728f9a');let p=P(-.4,3.9,.95);for(let i=0;i<5;i++){let yy=p[1]-i*5;ellipse(p[0],yy+2,13,6,'#9d772f');ellipse(p[0],yy,13,5,'#e9c565');line([[p[0]-8,yy-1],[p[0]+2,yy-3]],'#ffec9b',1);}
 let q=P(3.8,4,.1);paper(q[0],q[1],1.1,'stand',false,'#273c4c');c.strokeStyle='#c4dae0';c.lineWidth=1.2;c.beginPath();c.arc(q[0],q[1]-36,5,0,TAU);c.stroke();line([[q[0],q[1]-41],[q[0],q[1]-31]],'#c4dae0',1);line([[q[0]-5,q[1]-36],[q[0]+5,q[1]-36]],'#c4dae0',1);glow(281,110,225,'#e0f8fa20');
}
function finish(i){
 // Stable fine grain, vignette and sparse atmospheric dust are procedural.
 for(let n=0;n<1900;n++){let x=rand()*512,y=rand()*512;rect(Math.floor(x),Math.floor(y),1,1,rand()>.5?'#ffffff07':'#0000000a');}
 for(let n=0;n<38;n++){let x=(rand()*512+Math.sin(t*.25+n)*3)%512,y=(rand()*512-t*(1+n%3)+512)%512;rect(x,y,1,1,i===3?'#e5e9e657':'#f5e9ca4a');}
 let v=c.createRadialGradient(256,250,145,256,256,355);v.addColorStop(0,'#08111b00');v.addColorStop(1,'#08111b8c');rect(0,0,512,512,v);
}
function renderFrame(ctx,sceneIndex,timeSeconds=0){
 if(!Number.isInteger(sceneIndex)||sceneIndex<0||sceneIndex>=scenes.length)throw new RangeError('sceneIndex must be 0…5');
 c=ctx;t=Number.isFinite(timeSeconds)?Math.max(0,timeSeconds):0;seed=4181+sceneIndex*311;
 c.save();c.setTransform(c.canvas.width/512,0,0,c.canvas.height/512,0,0);c.clearRect(0,0,512,512);[office,factory,thirds,()=>crowd(false),()=>crowd(true),ford][sceneIndex]();finish(sceneIndex);c.restore();
}
const api={renderFrame,scenes,version:'1.0.0'};if(typeof module==='object'&&module.exports)module.exports=api;else root.EightHours=api;
})(typeof globalThis!=='undefined'?globalThis:this);
