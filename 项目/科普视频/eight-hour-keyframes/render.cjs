// npm install @napi-rs/canvas  (Node 18+)
// node render.cjs             (renders six PNG keyframes and a contact sheet)
const {createCanvas}=require('@napi-rs/canvas');
const {renderFrame,scenes}=require('./renderer.js');
const fs=require('fs'),path=require('path');
fs.mkdirSync(path.join(__dirname,'frames'),{recursive:true});
const sheet=createCanvas(1560,1130),sc=sheet.getContext('2d');
sc.fillStyle='#101b24';sc.fillRect(0,0,1560,1130);
sc.fillStyle='#eee9dc';sc.font='bold 28px sans-serif';sc.fillText('EIGHT HOURS / PROCEDURAL KEYFRAMES',28,43);
sc.fillStyle='#82969f';sc.font='15px sans-serif';sc.fillText('CANVAS 2D  ·  6 SCENES  ·  1:1  ·  CODE ONLY',28,72);
for(let i=0;i<scenes.length;i++){
 const low=createCanvas(512,512);renderFrame(low.getContext('2d'),i,2);
 const out=createCanvas(1024,1024),oc=out.getContext('2d');oc.imageSmoothingEnabled=false;oc.drawImage(low,0,0,1024,1024);
 fs.writeFileSync(path.join(__dirname,'frames',`0${i+1}.png`),out.toBuffer('image/png'));
 const x=28+(i%3)*512,y=96+Math.floor(i/3)*511;
 sc.drawImage(low,x,y,480,480);sc.fillStyle='#b9cacd';sc.font='13px monospace';sc.fillText(`0${i+1} / ${['OFFICE','FACTORY','THREE EIGHTS','CHICAGO','CHINA 1919','FORD'][i]}`,x,y+499);
}
fs.writeFileSync(path.join(__dirname,'contact-sheet.png'),sheet.toBuffer('image/png'));
console.log('Rendered six 1024×1024 keyframes and contact-sheet.png');
