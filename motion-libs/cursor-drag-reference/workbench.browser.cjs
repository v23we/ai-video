// Optional integration test. Run with Playwright and a local Chrome installation.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const url = name=>pathToFileURL(join(__dirname,name+'.html')).href;
const reference = name=>readFileSync(join(__dirname,'svg',name+'-reference.svg'),'utf8');

async function gestures(page) {
  const errors=await page.evaluate(async refs=>{
    const stage=document.querySelector('#stage');
    const hand=CursorHand.createHand(stage);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=440;
    const ctx=canvas.getContext('2d');
    async function pixels(svg){
      const img=new Image();
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      await img.decode();
      ctx.clearRect(0,0,440,440);
      ctx.drawImage(img,0,0,440,440);
      return ctx.getImageData(0,0,440,440).data;
    }
    const wrap=body=>'<svg width="440" height="440" viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
    const result=[];
    for(const grip of [0,1]){
      hand.update({grip,color:'#1570EF',size:1/4.65,transform:'translate(11 11)'});
      const actual=await pixels(wrap(hand.element.outerHTML));
      const expected=await pixels(wrap('<g transform="translate('+(grip?'2.79524 3.3':'1.4 .2')+')">'+refs[grip]+'</g>'));
      let diff=0;
      for(let i=0;i<actual.length;i++)diff+=Math.abs(actual[i]-expected[i]);
      result.push(diff/actual.length/255);
    }
    hand.element.remove();
    return result;
  },[reference('hand'),reference('grabbing')]);
  console.log('Mean normalized RGBA error (open, closed)',errors);
  assert.ok(errors[0]<.04 && errors[1]<.004);
}

async function run(browser){
  const context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1360,height:850}});
  const errors=[];
  context.on('page',p=>{
    p.on('pageerror',e=>errors.push(e.message));
    p.on('dialog',d=>d.accept());
    p.setDefaultTimeout(4000);
  });
  let page=await context.newPage();
  const get=id=>page.locator('#'+id);
  const click=id=>get(id).click();
  const input=(id,v)=>get(id).fill(String(v));
  const value=async(id,v)=>assert.equal(await get(id).inputValue(),String(v),id);
  const action=id=>get('clip').selectOption(id);
  const jump=id=>page.locator('.directory [aria-controls="'+id+'"]').click();
  async function panels(...ids){
    const visible=await page.locator('#inspector > details:not([hidden])').evaluateAll(els=>els.map(e=>e.id));
    const targets=await page.locator('.directory [aria-controls]').evaluateAll(els=>els.map(e=>e.getAttribute('aria-controls')));
    assert.deepEqual(targets,visible);
    assert.deepEqual(visible.sort(),ids.map(id=>['motion','wiggle'].includes(id)?id+'-panel':'panel-'+id).sort());
  }
  await page.goto(url('index'));
  await gestures(page);
  // Scrub without typing; neither autoplay nor a change event is required.
  const grip=page.locator('#motion-panel .duration-grip').first();
  const rect=await grip.boundingBox();
  await page.mouse.move(rect.x+5,rect.y+8);
  await page.mouse.down();
  await page.mouse.move(rect.x+37,rect.y+8);
  await page.mouse.up();
  await value('duration',2.32);
  await page.reload();
  await value('duration',2.32);
  await page.locator('#motion-panel .panel-reset').click();
  await value('duration',1.82);
  await action('click');
  await click('loop');
  await click('play');
  await page.waitForFunction(()=>+document.getElementById('frame').value>5);
  await page.waitForFunction(()=>+document.getElementById('frame').value<5);
  await click('play');
  await click('loop');
  assert.equal(await page.locator('#inspector form,#inspector .look-store,#inspector [placeholder*=预设]').count(),0);
  const standard=['cursor','cursorShadow','badge','badgeShadow'];
  const base=['motion',...standard];
  for(const id of ['glide','click','hover','drag-short','release-rebound']){
    await action(id);await panels(...base);
  }
  await jump('panel-cursor');
  await get('cursor-kind').selectOption('open-hand');
  await panels(...base,'hand');
  await get('cursor-kind').selectOption('auto');
  await action('grab');await panels(...base,'hand','grab');
  await action('object-drag-long');await panels(...base,'hand','grab','selection');
  for(const id of ['panel-grab','panel-selection','panel-cursorShadow','panel-hand']){
    await jump(id);
    await page.waitForFunction(id=>document.querySelector('.directory [aria-current=true]').getAttribute('aria-controls')===id,id);
    assert.ok(await get(id).evaluate(p=>p.open&&Math.abs(p.getBoundingClientRect().top-p.parentElement.getBoundingClientRect().top)<2));
  }
  await get('inspector').evaluate(e=>e.scrollTop=0);
  await page.waitForFunction(()=>document.querySelector('.directory [aria-current=true]').getAttribute('aria-controls')==='motion-panel');
  await page.locator('[data-color=orange]').click();
  await value('cursor-color','#cd6f58');
  await get('cursor-color').evaluate(n=>{n.value='#159863';n.dispatchEvent(new Event('input'));});
  for(const fraction of [0,.1,.32,.5,.84,1]){
    await get('frame').evaluate((n,f)=>{n.value=n.max*f;n.dispatchEvent(new Event('input'));},fraction);
    await panels(...base,'hand','grab','selection');
    if(fraction===.5)assert.equal(await page.locator('#stage g[stroke="#159863"] > path').first().getAttribute('fill'),'#159863');
  }
  await input('duration',3.15);
  await input('hand-size',1.32);
  await input('selection-gap',27);
  await input('grab-close',.26);
  await action('wiggle');await panels(...base,'wiggle');
  await page.locator('[data-wiggle=tilt]').fill('15');
  await action('thinking-pop');await panels(...base, 'thinkingText','thinking');
  await jump('panel-thinking');
  await input('thinking-spring',274);
  await action('thinking-glass');await panels(...base, 'thinkingText','glass');
  await jump('panel-glass');
  await input('glass-blur',13);
  await jump('panel-badge');
  await input('badge-label','Leo');
  await click('thinkingText-font');
  await page.locator('.font-menu input').fill('Georgia');
  await page.locator('.font-results button').first().click();
  await get('thinkingText-weight').selectOption('700');
  await input('thinkingText-fontSize',38);
  await input('thinkingText-spacing',2);
  await get('thinkingText-textColor').evaluate(n=>{n.value='#ffeedd';n.dispatchEvent(new Event('input'));});
  await click('badge-font');
  await page.locator('.font-menu input').fill('Arial');
  await page.locator('.font-results button').first().click();
  await get('badge-weight').selectOption('400');
  async function measure(size){
    await input('badge-fontSize',size);
    return page.evaluate(()=>{
      const name=document.querySelector('[id$="-badge-name"]');
      const word=document.querySelector('[id$="-badge-thinking"]');
      const metrics=[];
      for(const [frame,node] of [[0,name],[42,word]]){
        const slider=document.getElementById('frame');
        slider.value=frame;
        slider.dispatchEvent(new Event('input'));
        const bg=document.querySelector('[id$="-badge-bounds"]').getBBox();
        const scale=node.transform.baseVal.consolidate().matrix.a;
        const ctx=document.createElement('canvas').getContext('2d');
        ctx.font=node.getAttribute('font-weight')+' 240px '+node.getAttribute('font-family');
        const m=ctx.measureText(node.textContent);
        const h=(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)*scale*+node.getAttribute('font-size')/240;
        metrics.push({w:bg.width,height:bg.height,h,size:node.getAttribute('font-size'),family:node.getAttribute('font-family'),weight:node.getAttribute('font-weight')});
      }
      return metrics;
    });
  }
  const small=await measure(16),large=await measure(52);
  for(const pair of [small,large]){
    const [name,word]=pair;
    assert.equal(word.size,'38');
    assert.match(word.family,/^Georgia,/);
    assert.match(name.family,/^Arial,/);
    assert.equal(name.weight,'400');
    assert.equal(word.weight,'700');
  }
  assert.deepEqual(small[1],large[1]);
  assert.equal(await page.locator('[id$="-badge-thinking"]').getAttribute('letter-spacing'),'2');
  assert.equal(await page.locator('[id$="-thinking-shine"]').getAttribute('data-ink'),'#ffeedd');
  await input('thinkingText-fontSize',60);
  const largerWord=await measure(52);
  assert.deepEqual(large[0],largerWord[0]);
  assert.ok(largerWord[1].height>large[1].height && largerWord[1].w>large[1].w);
  assert.ok(large[0].height-large[0].h>small[0].height-small[0].h);
  await input('badge-paddingRatio',1.5);
  await page.locator('[data-preset=capsule]').click();
  await value('badge-fontSize',52);
  await input('workspace-name','Design');
  await click('workspace-save');
  await input('badge-label','Ada');
  await click('workspace-save');
  await page.reload();
  await value('badge-label','Ada');
  await value('clip','thinking-glass');
  assert.ok(await get('panel-glass').evaluate(p=>p.open));
  await page.close();
  page=await context.newPage();
  await page.goto(url('index'));
  await value('badge-label','Ada');
  await get('workspace-list').selectOption('Design');
  await click('workspace-load');
  await value('badge-label','Leo');
  await value('cursor-color','#159863');
  await value('badge-fontSize',52);
  await value('badge-paddingRatio',1.5);
  await value('thinkingText-font','Georgia');
  await value('thinkingText-fontSize',60);
  await value('thinkingText-textColor','#ffeedd');
  await value('glass-blur',13);
  await action('thinking-pop');
  await value('thinking-spring',274);
  await action('object-drag-long');
  for(const [id,v] of Object.entries({duration:3.15,'hand-size':1.32,'selection-gap':27,'grab-close':.26}))await value(id,v);
  await action('wiggle');
  assert.equal(await page.locator('[data-wiggle=tilt]').inputValue(),'15');
  await input('workspace-name','Version 2');
  await click('workspace-rename');
  await click('workspace-overwrite');
  await action('click');
  await click('workspace-load');
  await value('clip','wiggle');
  await click('workspace-delete');
  assert.equal(await page.locator('#workspace-list option').count(),1);
  await page.locator('#panel-badge .panel-reset').click();
  await page.reload();
  await value('badge-label','小明');
  await action('object-drag-long');
  await value('grab-close',.26);
  await click('reset-all');
  await page.reload();
  await value('grab-close',.18);
  await value('duration',2.35);
  await action('thinking');
  await panels(...base, 'thinkingText','glass');
  await input('badge-label','');
  await panels(...base, 'thinkingText','thinking');
  await input('badge-label','Leo');
  await panels(...base, 'thinkingText','glass');
  await action('reference');
  await panels('cursor','cursorShadow','badge');
  await click('next');
  await value('frame',1);
  await page.setViewportSize({width:720,height:820});
  const wide=await get('inspector').evaluate(el=>el.clientWidth);
  await click('toggle-directory');
  assert.ok(await get('inspector').evaluate(el=>el.clientWidth)>wide);
  assert.equal(await page.locator('.directory div').isVisible(),false);
  await page.setViewportSize({width:1360,height:850});
  await action('glide');
  await input('duration',1.41);
  await page.goto(url('typing-test'));
  await panels(...standard,'typing','glow', 'thinkingText','glass');
  await click('initial-badge');
  await panels(...standard,'typing','glow', 'thinkingText','thinking');
  await input('typing-text','Hello 你好');
  await jump('panel-glow');
  await input('glow-radius',18);
  await page.reload();
  await panels(...standard,'typing','glow', 'thinkingText','thinking');
  await value('typing-text','Hello 你好');
  await value('glow-radius',18);
  await click('preview-pop');
  await click('preview-exit');
  await click('initial-badge');
  await jump('panel-glass');
  await click('preview-glass');
  await input('workspace-name','Both pages');
  await click('workspace-save');
  await input('typing-text','New text');
  await page.goto(url('index'));
  await get('workspace-list').selectOption('Both pages');
  await click('workspace-load');
  await value('clip','glide');
  await value('duration',1.41);
  await input('duration',1.92);
  await click('workspace-overwrite');
  await page.goto(url('typing-test'));
  await value('typing-text','New text');
  await get('workspace-list').selectOption('Both pages');
  await click('workspace-load');
  await value('typing-text','Hello 你好');
  await value('glow-radius',18);

  // Seed isolated legacy storage, as left by a previous version.
  await page.evaluate(()=>{
    localStorage.removeItem('cursor-reference.presets.v2');
    localStorage.removeItem('cursor-reference.typing.v2');
    localStorage.setItem('cursor-typing.glow.v1',JSON.stringify({radius:21}));
    for(const [group,value] of Object.entries({
      badge:{label:'小红',zhFont:'SimSun',zhSize:37,zhWeight:400,padX:19},
      hand:{size:1.25},motion:{id:'grab',options:{duration:2.5}},
    }))localStorage.setItem('cursor-reference.'+group+'.v1',JSON.stringify([{name:'旧预设',value}]));
  });
  await page.reload();
  await value('glow-radius',21);
  await page.goto(url('index'));
  await get('workspace-list').selectOption('旧预设');
  await click('workspace-load');
  await value('clip','grab');
  await value('duration',2.5);
  await value('hand-size',1.25);
  await value('badge-font','SimSun');
  await value('badge-fontSize',37);
  await value('badge-padX',19);
  assert.equal(await get('badge-autoLayout').isChecked(),false);
  for(const demo of ['test','../Cursor-Motion-Library/index']){
    await page.goto(url(demo));
    await click('play');
    await page.waitForFunction(()=>+document.getElementById('frame').value>0);
  }
  assert.deepEqual(errors,[]);
  console.log('Workbench controls, navigation, typography, drafts and presets passed');
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {await run(browser);} finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
