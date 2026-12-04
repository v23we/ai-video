const fs=require('node:fs'), path=require('node:path');
const root=__dirname, skill=path.resolve(root,'../../leaderai-media-toolkit-main/skills/lead-knowledge-animation');
for(const p of ['film','film/fonts','film/assets','work','out','out/stills'])fs.mkdirSync(path.join(root,p),{recursive:true});
for(const p of ['motion.js','kit.js'])fs.copyFileSync(path.join(skill,'assets/starter',p),path.join(root,'film',p));
fs.copyFileSync('C:/Windows/Fonts/NotoSansSC-VF.ttf',path.join(root,'film/fonts/NotoSansSC.ttf'));
const music=fs.readdirSync(path.resolve(root,'../..')).find(n=>n.endsWith('.mp3'));
fs.copyFileSync(path.resolve(root,'../..',music),path.join(root,'film/assets/music.mp3'));
const lines=[
 {id:'hook1',start:.3,end:2.5,text:'喷嚏不一定是感冒',hook:true},
 {id:'hook2',start:2.5,end:5,text:'它是身体的[清除反射]',hook:true},
 {id:'title',start:5,end:6.3,text:'一声喷嚏的诞生',card:true},
 {id:'irritant',start:6.3,end:8.8,text:'灰尘等刺激鼻腔[黏膜]'},
 {id:'signal',start:8.8,end:11.3,text:'[神经]把信号传给脑部'},
 {id:'sneeze',start:11.3,end:15,text:'脑部协调肌肉，用[气流]排出刺激物'}
];
fs.writeFileSync(path.join(root,'work/lines.json'),JSON.stringify({font:'sans',duration:15,lines},null,2));
fs.writeFileSync(path.join(root,'film/timing.js'),'const LINES='+JSON.stringify(lines)+';');
fs.writeFileSync(path.join(root,'work/source-music.txt'),'User supplied: '+music+'\nUsed only for this requested production; redistribution rights not independently verified.');
const rate=48000,count=15*rate,wav=Buffer.alloc(44+count*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(count*2,40);let seed=713;
for(let i=0;i<count;i++){let t=i/rate,v=0;seed=(Math.imul(seed,1664525)+1013904223)>>>0;let noise=seed/4294967296*2-1;for(const [at,f,g,d] of [[5,160,.10,.35],[8.8,850,.035,.18]]){let x=t-at;if(x>=0&&x<d)v+=Math.sin(x*Math.PI*2*f)*Math.exp(-x*22)*g*Math.min(1,x/.005)}let x=t-11.65;if(x>0&&x<.55)v+=noise*.07*Math.sin(Math.PI*x/.55)**2;wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2)}fs.writeFileSync(path.join(root,'work/sfx.wav'),wav);
console.log('Project ready:',root);
