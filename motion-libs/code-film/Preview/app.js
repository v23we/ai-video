import { tips } from './hints.js';
import { createEngine } from '../Composition/engine.js';
import { composition as c } from '../Composition/settings.js';
import { assetEditor } from './assets.js';
import { keyEditor } from './keys.js';
import { blockEditor } from './tracks.js';
import { activeBlock, totalFrames } from '../Timeline/blocks.js';
import { fields, subFields, neutral, lensFields, defaultDepth, validate, styleDefaults, styleFields } from '../Tune/index.js';
import { shots } from '../Shots/index.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const capture = params.has('capture');
const offline = window.astraOffline;
const storageKey='code-film.astra.v3:'+location.pathname;
const frameOf = t => Math.ceil(t * c.fps - 1e-8);
const pressed = id => $(id).getAttribute('aria-pressed') === 'true';
const toggle = id => $(id).setAttribute('aria-pressed', !pressed(id));

function fit() {
  const { clientWidth: w, clientHeight: h } = $('monitor');
  const padding = document.body.classList.contains('clean') ? 0 : 56;
  const scale = Math.max(.01, Math.min((w-padding)/c.width, (h-padding)/c.height));
  $('stage').style.transform = 'translate(' + (w-scale*c.width)/2 + 'px,' +
    (h-scale*c.height)/2 + 'px) scale(' + scale + ')';
}

function timelineZoom(){
  const view=$('timelineScroll'),scale=$('timelineScale'),fit=$('fitTimeline');
  let zoom=1;
  function setZoom(next,clientX){
    const anchor=MotionCore.clamp(clientX-view.getBoundingClientRect().left-8,0,view.clientWidth-16);
    const time=(view.scrollLeft+anchor)/$('lanes').getBoundingClientRect().width;
    zoom=MotionCore.clamp(next,1,32);
    scale.style.setProperty('--zoom',zoom);
    view.scrollLeft=time*$('lanes').getBoundingClientRect().width-anchor;
    fit.textContent=+zoom.toFixed(2)+'×';
  }
  $('timelineView').addEventListener('wheel',e=>{
    if(!e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const delta=(e.deltaY||e.deltaX)*(e.deltaMode===1?30:e.deltaMode===2?500:1);
    setZoom(zoom*2**(-MotionCore.clamp(delta,-240,240)/360),e.clientX);
  },{passive:false});
  fit.onclick=()=>setZoom(1,0);
  return (frame,frames,previous)=>{
    if(zoom===1||!view.clientWidth)return;
    const x=8+frame/frames*$('lanes').getBoundingClientRect().width-view.scrollLeft;
    if(previous!==undefined&&previous<=frame){
      const last=x-(frame-previous)/frames*$('lanes').getBoundingClientRect().width;
      if(last<0||last>view.clientWidth)return;
    }
    if(x<0||x>view.clientWidth)view.scrollLeft+=x-view.clientWidth*.25;
  };
}

function controls(engine, edits) {
  const revealFrame=timelineZoom();
  const { timeline, renderAt } = engine;
  let frames=totalFrames(edits),last=frames-1;
  const event=()=>activeBlock(edits,'event',frame);
  const cameraLane=()=>$('cameraTrack').value;
  const cameraValues=original=>{
    const state=cameraLane()==='sub'?(original?neutral:engine.inspect().subCamera):engine.inspect()[original?'original':'mainCamera'];
    return Object.fromEntries(Object.keys(fields).map(k=>[k,state[k]]));
  };
  const depthValues=()=>edits.$corners?.[depthBlock?.id]??defaultDepth();
  let frame = 0, current, request, started, cameraBlock, depthBlock, refreshFields=true;
  let clean = params.has('clean');
  let saving = Promise.resolve(), revision = 0;
  const inputs = {};
  $('format').textContent = c.width + ' × ' + c.height + '   /   ' + c.fps + ' FPS';

  document.body.classList.toggle('clean', clean);
  for (const [i, shot] of timeline.views.entries()) {
    $('shot').add(new Option(String(i+1).padStart(2, '0') + '    ' + shot.name, shot.id));
    if (i) {
      const cut = document.createElement('b');
      $('cuts').append(cut);
    }
  }

  function save() {
    if (offline) {
      try {
        localStorage.setItem(storageKey,JSON.stringify(edits));
        $('save').textContent='已保存到此浏览器';
      } catch { $('save').textContent='浏览器未允许保存，仅本次有效'; }
      return;
    }
    const version = ++revision;
    const body = JSON.stringify(edits);
    $('save').textContent = '正在保存…';
    saving = saving.then(async () => {
      const response = await fetch('/Tune/overrides.json', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, keepalive: true,
      });
      if (!response.ok) throw Error('保存失败');
      if (version === revision) $('save').textContent = '已保存到 Tune/overrides.json';
    }).catch(() => { $('save').textContent = '保存失败，请检查本地服务'; });
  }

  function loadFields() {
    const b=event();
    const camera=cameraValues();
    for(const key in fields){
      inputs[key].disabled=!cameraBlock;
      inputs[key].value=+camera[key].toFixed(4);
    }
    const depth=depthValues();
    for(const key in lensFields){
      inputs['lens-'+key].disabled=!depthBlock;
      inputs['lens-'+key].value=depth[key];
    }
    $('lensCurve').disabled=!depthBlock;
    $('lensCurve').value=depth.curve;
    const sub=cameraLane()==='sub';
    for(const [key,[label,min,max]] of Object.entries(sub?subFields:fields)){
      const el=inputs[key];
      el.closest('label').firstChild.nodeValue=label;
      el.min=min;el.max=max;
    }
    tips($('projectPanel'),sub);
    $('newCamera').textContent=sub?'＋ 次相机':'＋ 主相机';
    $('reset').disabled=!cameraBlock;
    $('newCamera').disabled=!!cameraBlock;
    $('newDepth').disabled=!!depthBlock;
    $('copyDepth').disabled=!depthBlock;
    if(document.activeElement!==inputs.length)inputs.length.value=b.end-b.start;
    $('speed').textContent=((frameOf(b.to)-frameOf(b.from))/(b.end-b.start)).toFixed(2)+'×';
    $('interval').textContent=(b.start/c.fps).toFixed(3)+' – '+(b.end/c.fps).toFixed(3)+' s';
    $('shot').value=current.id;
  }
  const redraw=()=>draw(frame);
  let pending;
  function saveSoon(){
    clearTimeout(pending);
    pending=setTimeout(()=>{pending=null;save();},130);
  }
  window.addEventListener('pagehide',()=>{if(pending)save();});
  function number(parent,key,[title,min,max,step],change,read){
    const label=document.createElement('label');
    label.textContent=title;
    const input=document.createElement('input');
    Object.assign(input,{type:'number',min,max,step,name:key});
    label.append(input);
    $(parent).append(label);
    input.onfocus=pause;
    function update(value){
      if(!Number.isFinite(value)||value<+input.min||value>+input.max)return;
      change(value);
      saveSoon();
    }
    input.oninput=()=>update(input.valueAsNumber);
    input.onblur=()=>{input.value=read();};
    input.onkeydown=e=>{
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();
      const sign=e.key==='ArrowLeft'?-1:1;
      input.value=+MotionCore.clamp(read()+sign*step*(e.shiftKey?10:1),+input.min,+input.max).toFixed(4);
      update(input.valueAsNumber);
    };
    const {grip}=addNumberScrub(input,{preview:update,commit:saveSoon,
      unitsPerPixel:step*(key==='x'||key==='y'?1:.35)});
    grip.addEventListener('pointerdown',pause);
    return input;
  }
  inputs.length=number('length','length',['事件时长 · 帧',1,36000,1],
    value=>editor.length(Math.round(value)),()=>event().end-event().start);
  for(const [key,field] of Object.entries(fields)){
    inputs[key]=number('fields',key,field,v=>{
      if(!cameraBlock)return;
      keys.update(key,v);
    },()=>cameraValues()[key]);
  }
  function setLens(key,v){
    if(!depthBlock)return;
    const entry=(edits.$corners??={})[depthBlock.id]??=defaultDepth();
    entry[key]=v;redraw();saveSoon();
  }
  for(const [key,field] of Object.entries(lensFields)){
    inputs['lens-'+key]=number('lensFields','lens-'+key,field,v=>setLens(key,v),()=>depthValues()[key]);
  }
  const focusPoint=$('stage').querySelector('.focus-point');
  function moveFocus(e){
    const r=$('stage').getBoundingClientRect();
    for(const [name,pos] of [['focusX',(e.clientX-r.left)*c.width/r.width],['focusY',(e.clientY-r.top)*c.height/r.height]]){
      const input=inputs['lens-'+name];
      input.value=Math.round(MotionCore.clamp(pos,0,+input.max));
      depthValues()[name]=+input.value;
    }
    redraw();saveSoon();
  }
  focusPoint.onpointerdown=e=>{
    if(e.button||!depthBlock)return;
    pause();editor.checkpoint();focusPoint.setPointerCapture(e.pointerId);
    moveFocus(e);
  };
  focusPoint.onpointermove=e=>{if(focusPoint.hasPointerCapture(e.pointerId))moveFocus(e);};
  $('lensCurve').onchange=()=>setLens('curve',$('lensCurve').value);
  const style=edits.$style??={...styleDefaults};
  for(const [key,field] of Object.entries(styleFields)){
    number('pointerFields',key,field,v=>{style[key]=v;redraw();},()=>style[key]).value=style[key];
  }
  $('baseInk').value=style.ink;
  $('hex').textContent=style.ink.toUpperCase();
  $('baseInk').onpointerdown=pause;
  $('baseInk').oninput=e=>{
    style.ink=e.target.value;
    $('hex').textContent=style.ink.toUpperCase();
    redraw();saveSoon();
  };
  $('findThink').onclick=()=>{
    const b=edits.$tracks.event.find(s=>s.id==='think');
    seek(b.start+Math.floor((b.end-b.start)*.65));
  };
  const editor=blockEditor({edits,timeline,seek,pause,save,
    cameraLane,
    defaults:k=>k==='sub'?{...neutral}:k==='camera'?cameraValues():k==='secondary'?assets.defaults():defaultDepth(),
    inspectLane:k=>{
      if(k==='camera'||k==='sub'){$('cameraTrack').value=k;refreshFields=true;}
      assets.showProject(k==='sub'?'camera':k);
    },
    invalidate:()=>{refreshFields=true;}
  });
  const keys=keyEditor({editor,inputs,read:cameraValues,redraw,edits});
  const assets=assetEditor({editor,edits,redraw,pause,saveSoon,number,style});
  const clipboards={};
  $('cameraTrack').onchange=()=>{
    pause();editor.choose(cameraLane());refreshFields=true;redraw();
  };
  for(const key of ['Depth','Camera']){
    const lane=()=>key==='Camera'?cameraLane():'depth';
    $('new'+key).onclick=()=>editor.add(lane());
    $('copy'+key).onclick=()=>{
      pause();
      clipboards[lane()]=structuredClone(key==='Camera'?cameraValues():depthValues());
      $('paste'+key).disabled=false;
    };
    $('paste'+key).onclick=()=>editor.apply(lane(),clipboards[lane()]);
  }
  $('reset').onclick=()=>editor.apply(cameraLane(),cameraValues(true));
  $('area').onclick=()=>{toggle('area');redraw();};
  function draw(next) {
    if(refreshFields){
      frames=totalFrames(edits);
      $('seek').max=last=frames-1;
      [...$('cuts').children].forEach((cut,i)=>cut.style.left=100*edits.$tracks.event[i+1].start/frames+'%');
    }
    const previous=frame;
    frame = MotionCore.clamp(next, 0, last);
    const t = frame / c.fps;
    const god=!clean&&pressed('god');
    const { camera: a, sourceTime } = renderAt(t, { grid: !clean && pressed('grid'), god,showArea:!clean&&pressed('area') });
    const shot = timeline.shotAt(sourceTime);
    const aBlock=activeBlock(edits,cameraLane(),frame), dBlock=activeBlock(edits,'depth',frame);
    if(shot!==current||aBlock!==cameraBlock||dBlock!==depthBlock||refreshFields){
      current=shot;cameraBlock=aBlock;depthBlock=dBlock;loadFields();refreshFields=false;
    }
    editor.sync(frame);
    if(!clean&&request!=null)revealFrame(frame,frames,previous);
    $('pasteCamera').disabled=!clipboards[cameraLane()];
    keys.sync(cameraBlock,frame,cameraLane()==='sub');
    assets.sync(frame);
    $('live').textContent = [
      'XY    ' + a.x.toFixed(1) + '  ' + a.y.toFixed(1),
      'Zoom  ' + a.zoom.toFixed(2) + '×    ' + (c.width/a.zoom).toFixed(0) + ' px',
      'XYZ   ' + [a.rx,a.ry,a.rz].map(v => v.toFixed(1) + '°').join('  '),
    ].join('\n');
    $('time').textContent = t.toFixed(3) + ' s   ·   F ' + frame + ' / ' + last;
    $('seek').value = frame;
  }
  function pause() {
    cancelAnimationFrame(request);
    request = null;
    $('play').textContent = '播放';
  }
  function seek(next) {
    pause();draw(next);
    if(!clean&&!$('lanes').matches(':active'))revealFrame(frame,frames);
  }
  function tick(now) {
    const next = Math.max(0, Math.floor((now - started) * c.fps / 1000));
    if (next >= frames && !pressed('loop')) return seek(last);
    if (frame !== next % frames) draw(next % frames);
    request = requestAnimationFrame(tick);
  }
  function play() {
    if (request != null) return pause();
    if (frame === last) draw(0);
    started = performance.now() - frame * 1000 / c.fps;
    $('play').textContent = '暂停';
    request = requestAnimationFrame(tick);
  }
  function cleanView() {
    clean = !clean;
    document.body.classList.toggle('clean', clean);
    fit();
    draw(frame);
  }
  $('shot').onchange = () => seek(edits.$tracks.event[$('shot').selectedIndex].start);
  $('play').onclick = play;
  $('restart').onclick = () => { seek(0); play(); };
  $('prev').onclick = () => seek(frame-1);
  $('next').onclick = () => seek(frame+1);
  $('seek').oninput = event => seek(event.target.valueAsNumber);
  $('clean').onclick = cleanView;
  for (const id of ['grid','god','loop']) $(id).onclick = () => { toggle(id); draw(frame); };
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && clean) return cleanView();
    if (e.target.matches('input:not(#seek),select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = { Space: play, ArrowLeft: $('prev').onclick, ArrowRight: $('next').onclick,
      KeyG: $('god').onclick, KeyC: cleanView, KeyR: $('restart').onclick }[e.code];
    if (key) { e.preventDefault(); key(); }
  });
  draw(Math.round((Number(params.get('t')) || 0) * c.fps));
  if (params.has('play') || (offline && !params.has('t'))) play();
}

async function init() {
  await Promise.all([400,500].map(weight=>document.fonts.load(weight+' 64px "Astra UI"')));
  const mark = new Image();
  mark.src = '/Assets/knot.svg';
  await mark.decode();
  let edits = validate(offline ?? await (await fetch('/Tune/overrides.json')).json(), shots);
  if(offline){
    try{const raw=localStorage.getItem(storageKey); if(raw)edits=validate(JSON.parse(raw),shots);}catch{}
  }
  const engine = createEngine($('stage'), edits);
  if (capture) {
    document.body.classList.add('clean');
    engine.renderAt(0);
  } else controls(engine, edits);
  fit();
  new ResizeObserver(fit).observe($('monitor'));
  await document.fonts.ready;
  await Promise.all([...document.images].map(img => img.decode()));
  window.renderAt = async time => {
    const state = engine.renderAt(time);
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img => !img.complete).map(img => img.decode()));
    return state;
  };
  window.inspectMotionFrame = engine.inspect;
  return { get duration(){return totalFrames(edits)/c.fps;}, seek: window.renderAt };
}

window.animationReady = init().catch(error => {
  window.animationError = error.stack || error.message;
  $('error').hidden = false;
  $('error').textContent = error.message;
  throw error;
});
