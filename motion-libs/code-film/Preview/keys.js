import { channels,names,limits,controlValue,relative,put,presets } from '../Camera/channels.js';
import { progress } from '../Camera/global.js';
import { totalFrames,activeBlock } from '../Timeline/blocks.js';
import { cameraTrack } from './camera-track.js';
import { cameraView } from './camera-view.js';
import { composition as c } from '../Composition/settings.js';
const $=id=>document.getElementById(id);
const fmt=v=>+v.toFixed(4);
const hints={x:'全局场景像素，向右为正',y:'全局场景像素，向下为正',zoom:'倍率，相对值 1 保持基础景别，2 放大一倍',
 rx:'绕水平轴俯仰，单位为度',ry:'绕垂直轴偏航，单位为度',rz:'顺时针为正，单位为度',
 fov:'以度为单位，主要影响倾斜时的透视',shutter:'以帧为单位，增大可加强运动模糊',
 focusX:'对焦点的全局横坐标，向右为正。开启景深跟随后可见',focusY:'对焦点的全局纵坐标，向下为正。开启景深跟随后可见',
 drift:'慢速漂移幅度，单位为场景像素',shake:'快速抖动幅度，单位为场景像素'};
export function keyEditor({editor,engine,edits,redraw,saveSoon,save,pause,seek,number,assets}){
  const layer=()=>edits.$camera,read=()=>engine.inspect(),keys=n=>layer().tracks[n]??[];
  const last=()=>totalFrames(edits)-1;
  let frame=0,active='x',duration=18,curve='pan',changing=false;
  const pendingCurve={};
  const rows={},modes=()=>layer().mode;
  const current=n=>controlValue(read(),n,modes());
  const checkpoint=()=>{pause();editor.checkpoint();};
  const commit=()=>{redraw();saveSoon();};
  const start=()=>{if(!changing){checkpoint();changing=true;}};
  const finish=()=>{changing=false;};
  function activate(n){
    if(!n)return;
    active=n;$('channel').value=n;
    for(const name in rows)rows[name].label.classList.toggle('editing',name===n);
    drawCurve();
  }
  function write(n,value,mode=modes(),at=frame){
    const l=layer();
    delete l.disabled[n];
    return put(l,n,at,value,mode,pendingCurve[n]??'pan');
  }
  function mark(n=active,value=current(n)){
    activate(n);write(n,value);
    track.select(n,frame);editor.choose('camera');commit();
  }
  function add(){checkpoint();mark();}
  const track=cameraTrack({edits,editor,seek,pause,saveSoon,redraw,assets,activate,add,active:()=>active});
  editor.attach(track);
  function button(parent,text,title,fn){
    const b=document.createElement('button');
    b.textContent=text;b.title=title;b.onclick=e=>{e.preventDefault();fn(e);};parent.append(b);return b;
  }
  const scope={};
  for(const [label,list] of [['位置',['x','y']],['缩放',['zoom']],['旋转',['rz']],['倾斜',['rx','ry']],['焦点',['focusX','focusY']],['视角',['fov']],['运动',['drift','shake','shutter']]]){
    const el=document.createElement('label'),check=document.createElement('input');check.type='checkbox';
    check.title='勾选后，匹配和过渡只影响所选组。全不选时只影响当前参数。';
    scope[label]={list,check};el.append(check,label);$('scope').append(el);
  }
  const targets=()=>{
    const a=Object.values(scope).filter(s=>s.check.checked).flatMap(s=>s.list);
    return a.length?a:[active];
  };
  for(const n of names){
    $('channel').add(new Option(channels[n][0],n));
    const input=number('fields',n,limits(n,modes()),v=>{start();mark(n,v);},()=>current(n));
    const label=input.closest('label'),strip=document.createElement('div');
    strip.className='channelStrip';label.insertBefore(strip,label.querySelector('.scrub-field'));
    const eye=button(strip,'●','单独启用或停用此参数的修正',()=>{
      checkpoint();layer().disabled[n]=!layer().disabled[n];commit();
    });
    button(strip,'↺','当前帧归还 AI，保留其他帧',()=>reset([n],0));
    const key=button(strip,'◇','记录此参数，Alt + 点击删除当前帧',e=>{
      if(e.altKey){track.select(n,frame);track.remove();return;}
      activate(n);add();
    });
    key.className='fieldKey';
    const out=document.createElement('small');label.append(out);
    input.addEventListener('focus',()=>activate(n));
    label.querySelector('.duration-grip').addEventListener('pointerdown',()=>activate(n));
    input.addEventListener('blur',finish);
    label.addEventListener('lostpointercapture',finish);
    rows[n]={label,input,key,eye,out};
  }
  const transition=number('transition','transitionFrames',['过渡时长 · 帧',0,3600,1],v=>duration=Math.round(v),()=>duration);
  transition.value=duration;transition.closest('label').title='从当前帧开始计算。0 表示立即交还控制。';
  function setMode(){
    const mode=modes();$('mode').value=mode;
    for(const [n,{label,input}] of Object.entries(rows)){
      const [,min,max]=limits(n,mode);input.min=min;input.max=max;
      label.title=input.title=(mode==='offset'?'相对修正 · ':'绝对目标 · ')+hints[n];
    }
  }
  $('mode').onchange=()=>{editor.checkpoint();layer().mode=$('mode').value;setMode();commit();};
  $('channel').onchange=()=>activate($('channel').value);
  $('addKey').onclick=add;
  $('deleteKey').onclick=()=>{track.select(active,frame);track.remove();};
  $('prevKey').onclick=()=>seek(keys(active).findLast(k=>k.at<frame).at);
  $('nextKey').onclick=()=>seek(keys(active).find(k=>k.at>frame).at);
  $('before').onclick=()=>{$('before').setAttribute('aria-pressed',$('before').getAttribute('aria-pressed')!=='true');redraw();};
  $('enableCam').onclick=()=>{checkpoint();layer().enabled=!layer().enabled;commit();};
  let params;
  $('copyCam').onclick=()=>{
    params=targets().map(n=>[n,current(n),modes()]);
    $('pasteCam').disabled=false;
  };
  $('pasteCam').onclick=()=>{
    checkpoint();
    for(const args of params)write(...args);
    track.clear();editor.choose('camera');commit();
  };
  function guard(n,at){
    if(at<=0||!keys(n).some(k=>k.at<at)||keys(n).some(k=>k.at===at-1))return;
    const mode=keys(n).findLast(k=>k.at<at).mode;
    const s=engine.evaluate(at-1);
    write(n,mode==='ai'?0:controlValue(s,n,mode),mode,at-1).curve='hold';
  }
  function transitionRange(list,span,restore){
    checkpoint();
    const end=Math.min(last(),frame+span);
    const a=engine.evaluate(frame),z=engine.evaluate(end);
    for(const n of list){
      if(restore&&!keys(n).some(k=>k.at<=end))continue;
      const entry=keys(n).find(k=>k.at===frame);
      if(restore&&(!span||!entry))guard(n,frame);
      layer().tracks[n]=keys(n).filter(k=>k.at<=frame||k.at>=end);
      if(end>frame){
        const left=entry??write(n,controlValue(a,n,modes()),modes());
        left.curve=$('transitionEase').value;
      }
      if(restore)write(n,0,'ai',end).curve='hold';
      else if(!keys(n).some(k=>k.at===end))write(n,controlValue(z,n,modes()),modes(),end);
    }
    track.clear();commit();
  }
  function reset(list,span){transitionRange(list,span,true);}
  $('reset').onclick=()=>reset(targets(),duration);
  $('resetAll').onclick=()=>reset(names,duration);
  $('clearLayer').onclick=()=>{checkpoint();layer().tracks={};layer().disabled={};track.clear();commit();};
  $('smooth').onclick=()=>transitionRange(targets(),duration,false);
  $('hold').onclick=()=>{
    checkpoint();
    for(const n of targets())write(n,controlValue(read(),n,'offset'),'offset').curve='hold';
    commit();
  };
  function match(at,list){
    if(at<1)return;
    checkpoint();
    const a=engine.evaluate(at-1).camera,z=engine.evaluate(at);
    for(const n of list){
      guard(n,at);
      const v=a[n]-(n==='x'||n==='y'?z.camera[n]-z.target[n]:0);
      write(n,relative(n,v,z.base[n]),'offset',at);
    }
    seek(at);saveSoon();
  }
  $('matchFrame').onclick=()=>match(frame,targets());
  $('matchShot').onclick=()=>match(activeBlock(edits,'event',frame).start,targets());
  $('checkCuts').onclick=()=>{
    const report=$('report');report.replaceChildren();
    let issues=0;
    for(const [i,b] of edits.$tracks.event.entries()){
      if(!i)continue;
      const a=engine.evaluate(b.start-1),z=engine.evaluate(b.start);
      const jump=['x','y','zoom','rx','ry','rz'].filter(n=>{
        const delta=n==='zoom'?Math.abs(Math.log(z.camera.zoom/a.camera.zoom)):Math.abs(z.camera[n]-a.camera[n]);
        return delta>({x:10,y:10,zoom:.025}[n]??1);
      });
      const hard=engine.timeline.views[i].hardCut;
      if(!hard&&!jump.length)continue;
      const line=document.createElement('p');
      line.textContent=engine.timeline.views[i].name+(hard?' · 原片硬切':' · 检查 '+jump.join(' / '));
      button(line,'定位','查看分镜的第一帧',()=>seek(b.start));
      if(!hard){issues++;button(line,'匹配','仅修正列出的跳变参数',()=>match(b.start,jump));}
      report.append(line);
    }
    report.prepend(issues?'建议检查 '+issues+' 处':'连续分镜未发现明显跳变');
  };
  $('bake').onclick=()=>{
    pause();
    if(!layer().enabled||$('before').getAttribute('aria-pressed')==='true'||!confirm('将当前最终镜头保存为新的基础版本并清空当前修正层？原始 AI 镜头和旧版本仍可选择。'))return;
    checkpoint();
    const l=layer();
    l.versions.push(structuredClone({tracks:l.tracks,disabled:l.disabled,parent:l.version}));
    l.version=l.versions.length;l.tracks={};l.disabled={};track.clear();commit();
  };
  $('versions').onchange=()=>{checkpoint();layer().version=+$('versions').value;commit();};
  $('saveProject').onclick=()=>{
    save();const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(edits)],{type:'application/json'}));
    a.download='overrides.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };

  for(const [k,[title]] of Object.entries(presets)){
    $('curve').add(new Option(title,k));
    if(k!=='custom')$('transitionEase').add(new Option('过渡 · '+title,k));
  }
  const segment=()=>{
    const arr=keys(active),i=arr.findLastIndex(k=>k.at<=frame);
    return [arr[i],arr[i+1]];
  };
  $('curve').onchange=()=>{
    checkpoint();curve=$('curve').value;
    const [a]=segment();if(a)a.curve=curve;else pendingCurve[active]=curve;commit();
  };
  const spring={};
  for(const [n,field,initial] of [['spring',['弹簧频率',.5,6,.05],2.35],['damping',['阻尼比',.05,1,.01],.72]]){
    const read=()=>segment()[0]?.[n]??initial;
    spring[n]=number('springParams',n,field,v=>{const [a]=segment();if(a){start();a[n]=v;commit();}},read);
    spring[n].onblur=()=>{spring[n].value=read();finish();};
    spring[n].closest('label').addEventListener('lostpointercapture',finish);
    spring[n].title=spring[n].closest('label').title=n==='spring'?'仅弹簧曲线生效，增大使回弹更快':'增大可减弱弹簧过冲';
  }
  let editing;
  const graph=MotionCurveEditor.create({canvas:$('graph'),
    onSeek:t=>seek(Math.round(t*c.fps)),
    onChange(_,bez){
      const [a]=segment();if(!a)return;
      if(!editing)checkpoint();
      editing=true;a.curve='custom';a.bezier=bez.slice();commit();
    },onCommit:()=>{editing=false;saveSoon();}
  });
  function drawCurve(){
    const [a,b]=segment();
    curve=a?.curve??pendingCurve[active]??'pan';
    $('curve').value=curve;$('springParams').hidden=curve!=='spring';
    for(const n in spring){
      spring[n].disabled=!a;
      if(document.activeElement!==spring[n])spring[n].value=a?.[n]??(n==='spring'?2.35:.72);
    }
    if(!$('curves').open)return;
    const ready=!!(a&&b);
    $('graph').parentElement.hidden=!ready;
    if(!ready){$('curveInfo').textContent='请在同一参数的两个关键帧间定位。';return;}
    const value=u=>{
      const f=a.at+(b.at-a.at)*u;
      if(a.mode!==b.mode||a.mode==='ai')return engine.evaluate(f).target[active];
      const t=progress(a,u);
      return active==='zoom'?a.value*(b.value/a.value)**t:a.value+(b.value-a.value)*t;
    };
    const first=value(0),distance=value(1)-first;
    $('curveInfo').textContent=a.at+' → '+b.at+' 帧 · '+fmt(first)+' → '+fmt(first+distance);
    const normalized=u=>distance?(value(u)-first)/distance:progress(a,u);
    graph.draw({key:active+':'+a.at,mode:$('graphMode').value,time:frame/c.fps,unit:' /s',
      segments:[{id:active,label:channels[active][0],start:a.at/c.fps,duration:(b.at-a.at)/c.fps,
        bezier:curve==='custom'&&a.bezier?a.bezier:presets[curve][1]??[.33,0,.67,1],distance,valueWeight:Math.abs(distance)||1,
        sampler:u=>{const l=Math.max(0,u-.001),r=Math.min(1,u+.001);return {progress:normalized(u),slope:(normalized(r)-normalized(l))/(r-l)};}}]});
  }
  $('curves').ontoggle=drawCurve;$('graphMode').onchange=drawCurve;
  const view=cameraView({read,pause,checkpoint,assets,commit,write,modes,activate});
  function sync(f,clean,god){
    frame=f;
    if(clean){view.sync(true,god);return;}
    const l=layer(),state=read();
    if($('mode').value!==l.mode)setMode();
    $('migration').hidden=!l.notice;
    if(l.notice)$('migration').textContent=l.notice;
    if($('versions').options.length!==l.versions.length+1){
      $('versions').replaceChildren(new Option('原始 AI 基础相机',0));
      l.versions.forEach((_,i)=>$('versions').add(new Option('烘焙版本 '+(i+1),i+1)));
    }
    $('versions').value=l.version;
    $('bake').disabled=!l.enabled||$('before').getAttribute('aria-pressed')==='true';
    $('before').textContent=$('before').getAttribute('aria-pressed')==='true'?'返回修正':'对比原片';
    $('enableCam').textContent=l.enabled?'修正开启':'修正关闭';
    $('enableCam').setAttribute('aria-pressed',l.enabled);
    const lines=[];
    for(const [n,row] of Object.entries(rows)){
      const k=keys(n).find(k=>k.at===frame);
      if(document.activeElement!==row.input)row.input.value=fmt(current(n));
      const mode=keys(n).findLast(k=>k.at<=frame)?.mode;
      const tag=l.disabled[n]?'已停用':mode==='offset'?'相对':mode==='absolute'?'绝对':'AI';
      row.out.textContent='最终 '+fmt(state.camera[n])+' · '+tag;
      row.out.title='当前关键帧控制方式 · '+tag+'，最终值 '+fmt(state.camera[n]);
      row.key.textContent=k?'◆':'◇';row.key.classList.toggle('on',!!k);
      row.key.classList.toggle('animated',keys(n).length>0);
      row.eye.textContent=l.disabled[n]?'○':'●';
      row.eye.style.color=l.disabled[n]?'#8692a0':'#76e1c5';
      if($('values').open)lines.push(channels[n][0]+'  '+[state.ai[n],controlValue(state,n,'offset'),state.camera[n]].map(fmt).join(' / '));
    }
    $('breakdown').textContent=lines.join('\n');
    $('prevKey').disabled=!keys(active).some(k=>k.at<frame);
    $('nextKey').disabled=!keys(active).some(k=>k.at>frame);
    $('deleteKey').disabled=!keys(active).some(k=>k.at===frame);
    $('addKey').textContent='◇ '+channels[active][0];
    drawCurve();view.sync(clean,god);
  }
  $('values').ontoggle=()=>{if($('values').open)redraw();};
  setMode();activate('x');
  return {sync,clearView:view.clear};
}
