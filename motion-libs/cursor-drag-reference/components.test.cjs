const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./cursor-drag-reference.js');
const { variants } = require('./lib/shapes.js');
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' != '+b);

test('all hand poses are continuous, bounded and match all eight exported assets', () => {
  const points = grip => lib.handPath(grip).match(/-?\d*\.?\d+/g).map(Number);
  let last = points(0);
  for (let i=1; i<=120; i++) {
    const values = points(i/120);
    assert.equal(values.length,last.length);
    values.forEach((n,k)=>{
      assert.ok(n>=-.1 && n<=20.3);
      assert.ok(Math.abs(n-last[k])<.1);
    });
    last = values;
  }
  for(const [id,color] of Object.entries(variants)) {
    for(const state of ['open','closed']) {
      const file=path.join(__dirname,'svg',id+'-'+state+'-hand.svg');
      assert.equal(fs.readFileSync(file,'utf8').trim(),lib.handSVG(color,state==='closed'));
    }
  }
});

test('both resting widths fit the ink and interpolate in either direction without squeezing it', () => {
  for(const preset of Object.keys(lib.badgePresets)) for(const autoLayout of [true,false]) {
    for(const fontSize of [8,30,160]) for(const length of [28,184,912]) {
      const style=lib.badgeStyle({preset,autoLayout,autoWidth:false,fontSize,width:111,height:64});
      const layout=t=>lib.layoutBadge(style,length,166,t);
      const a=layout(0), b=layout(1);
      const margin=2*a.padX+style.strokeWidth;
      assert.ok(a.width+1e-6>=length+margin && b.width+1e-6>=166+margin);
      assert.ok(a.height>=a.lineHeight+2*a.padY);
      if(!autoLayout)assert.ok(a.width>=111&&a.height>=64);
      for(const t of [0,.2,.6,1]){
        const d=layout(t);
        close(d.width,a.width+(b.width-a.width)*t);
        close(d.height,a.height);
        assert.equal(d.nameFit,1);
        assert.equal(d.wordFit,1);
      }
    }
  }
});

test('padding, line height and geometry scale with measured ink',()=>{
  const size=(ink,paddingRatio=1)=>lib.layoutBadge(lib.badgeStyle({paddingRatio}),100,30,0,false,ink);
  const a=size(12),b=size(24),c=size(24,1.5);
  for(const k of ['padX','padY','lineHeight'])close(a[k]*2,b[k]);
  close(c.padY,1.5*b.padY);
  close(c.padX,1.5*b.padX);
  close(c.lineHeight,b.lineHeight);
  assert.ok(c.width>b.width && b.width>a.width && c.height>b.height && b.height>a.height);
});

test('auto Thinking responds to the initial badge, independent of color and silhouette', () => {
  for(const preset of Object.keys(lib.badgePresets)) for(const color of [...Object.values(variants),'#2e9a72']) {
    for (const visible of [true,false]) {
      const badgeStyle=lib.badgeStyle({preset,visible});
      const clip=lib.createAction('thinking',{badgeStyle,color});
      const first=clip.at(0)[0], mid=clip.at(1.3)[0], last=clip.at(clip.duration)[0];
      assert.equal(first.thinkingBadge.name.opacity,Number(visible));
      assert.equal(last.thinkingBadge.name.opacity,Number(visible));
      assert.equal(mid.thinkingBadge.thinking.opacity,1);
      assert.equal(mid.color,color);
      assert.equal(mid.badgeStyle.preset,preset);
      assert.equal(clip.at(.6)[0].thinkingBadge.frost>0,visible);
    }
  }
});

for(const id of ['drag-short','drag-long','press-nudge']) {
  test(id+' keeps the original path, tilt, scale and pivot throughout the drag',()=>{
    for (const strength of [0,.7,1,1.7]) {
      const original=lib.createAction(id,{strength});
      const clip=lib.createObjectDrag(id,{strength});
      assert.equal(clip.at(0)[0].kind,'arrow');
      assert.equal(clip.at(.19)[0].kind,'open-hand');
      assert.equal(clip.at(.34)[0].object.selection,1);
      assert.equal(clip.at(clip.grabAt)[0].grip,1);
      assert.equal(clip.at(clip.releaseAt+.21)[0].kind,'open-hand');
      assert.equal(clip.at(clip.duration)[0].kind,'arrow');
      assert.equal(clip.at(clip.duration)[0].object.selection,0);
      const other=lib.createObjectDrag(id,{strength,badgeStyle:{preset:'rectangle',delay:75},selection:{keep:true}});
      assert.equal(other.at(other.duration)[0].object.selection,1);
      for(let i=0;i<=200;i++) {
        const t=original.duration*i/200;
        const [base]=original.at(t);
        const [state]=clip.at(t+clip.motionAt);
        const [changed]=other.at(t+clip.motionAt);
        assert.equal(base.object,undefined);
        for(const key of ['x','y','angle','scale']) {
          close(state[key],base[key]);
          close(state[key],changed[key]);
        }
        close(state.object.x,state.x);
        close(state.object.y,state.y);
        if(base.held) close(state.grip,1);
      }
    }
  });
}

test('selection tracks resized and transformed targets without changing the target',()=>{
  const doc={createElementNS:()=>({
    style:{},children:[],append(...nodes){this.children.push(...nodes)},
    setAttribute(k,v){this[k]=v},remove(){this.removed=true},
  })};
  let overlay, width=140, pose='rotate(22)';
  const target=Object.freeze({ownerDocument:doc,namespaceURI:'http://www.w3.org/2000/svg',
    parentNode:{},getBBox:()=>({x:-10,y:0,width,height:92}),getAttribute:()=>pose,
    after(node){overlay=node}});
  const box=lib.createSelectionBox(target,{auto:false,gap:6,color:'#ff7700'});
  assert.equal(overlay.children.length,5);
  assert.equal(overlay.children[0].width,152);
  assert.equal(overlay.stroke,'#ff7700');
  pose='translate(100 30) rotate(36) scale(.82)';
  width=260;
  box.update({followColor:false,stroke:'#447766'});
  assert.equal(overlay.transform,pose);
  assert.equal(overlay.children[4].cx,256);
  assert.equal(overlay.stroke,'#447766');
  box.hide();assert.equal(overlay.style.opacity,0);
  box.show();assert.equal(overlay.style.opacity,1);
  box.remove();assert.ok(overlay.removed);
});

test('Thinking stays anchored and the standalone Wiggle still moves',()=>{
  for(const id of ['thinking','thinking-pop','thinking-glass','wiggle']){
    const clip=lib.createAction(id);
    const positions=new Set();
    for(let frame=0;frame<=120;frame++){
      const [{x,y,angle}]=clip.at(clip.duration*frame/120);
      positions.add([x,y,angle].join(','));
    }
    assert.equal(positions.size===1,id!=='wiggle');
  }
});

test('Typing settles before click and stays still through both badge transitions',()=>{
  for(const initialBadge of [true,false]){
    const clip=require('./lib/typing.js').create(lib,'Leo你好',{initialBadge});
    for(let t=clip.pressAt-.45;t<clip.duration;t+=1/60){
      const {x,y,angle}=clip.at(t).pointer;
      close(x,222); close(y,526); close(angle,0);
    }
    assert.equal(clip.at(clip.firstLetterAt-.01).text,'');
    assert.equal(clip.at(clip.firstLetterAt).text,'L');
    assert.equal(clip.at(clip.duration).text,'Leo你好');
  }
});

test('mixed labels use one face, size and weight with fallback and ignore legacy overrides',()=>{
  const doc={createElementNS:()=>({
    ownerDocument:doc,style:{},children:[],
    append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]},
    setAttribute(k,v){this[k]=v},getComputedTextLength(){return 70},
    getBBox(){return {x:-35,y:-15,width:70,height:30}}
  })};
  const badge=lib.createBadge(doc.createElementNS());
  const style={zhFont:'SimSun',zhSize:90,zhWeight:800,font:'Arial',fontSize:22,weight:300};
  const mixed=badge.update({style,label:'Leo你好，12'});
  const name=badge.element.children[1];
  assert.equal(name.textContent,'Leo你好，12');
  assert.match(name['font-family'],/^Arial, .*Microsoft YaHei/);
  assert.equal(name['font-size'],22);
  assert.equal(name['font-weight'],300);
  const latin=badge.update({style,label:'Leo'});
  assert.equal(mixed.height,latin.height);
  assert.equal(latin.height,badge.update({style:{...style,zhSize:150},label:'Leo'}).height);
});

test('independent shadows, hand extent and arrow clearance',()=>{
  const badge=lib.badgeStyle(),cursor={...badge,shadowX:-12,shadowY:3};
  const original=lib.shadowFilter(badge);
  assert.match(lib.shadowFilter(cursor),/-12px 3px/);
  cursor.shadowEnabled=false;
  assert.equal(lib.shadowFilter(cursor),'none');
  assert.equal(lib.shadowFilter(badge),original);
  const {behindPointer}=require('./lib/badge-layout.js');
  const dist=gap=>Math.hypot(...behindPointer({x:0,y:0,angle:0,unit:1,scale:1,gap},[0,0],120,70));
  close(dist(32)-dist(6),26);
  for(const grip of [0,.25,.5,.75,1]){
    const coords=lib.handPath(grip).match(/-?\d*\.?\d+/g).map(Number);
    close(Math.max(...coords),20.2-1.9*grip);
  }
});
