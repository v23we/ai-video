(() => {
  'use strict';
  const $=id=>document.getElementById(id),F=window.Film,q=new URLSearchParams(location.search);
  let time=0,playing=false,origin=0,last=0,frame=0;
  const chapters=[[0,'01 开源工程'],[1.1,'02 卡片轮换'],[5.2,'03 代码动画'],[9.1,'04 代码连线'],[16.65,'05 三期视频'],[19.75,'06 开源仓库']];
  const fmt=t=>`00:${String(Math.floor(t)).padStart(2,'0')}.${String(Math.floor((t%1)*100)).padStart(2,'0')}`;
  function show(t){time=F.renderAt(t);$('scrub').value=time;$('clock').textContent=fmt(time);const idx=chapters.findLastIndex(([a])=>time>=a);document.querySelectorAll('.chapters button').forEach((b,i)=>b.classList.toggle('active',i===idx));}
  function pause(){playing=false;cancelAnimationFrame(frame);$('play').textContent='▶ 播放';}
  function tick(now){if(!playing)return;const t=origin+(now-last)/1000;if(t>=F.duration){if($('loop').checked){origin=0;last=now;show(0);}else{show(F.duration);pause();return;}}else show(t);frame=requestAnimationFrame(tick);}
  function play(){if(playing){pause();return;}if(time>=F.duration)show(0);playing=true;origin=time;last=performance.now();$('play').textContent='Ⅱ 暂停';frame=requestAnimationFrame(tick);}
  $('play').onclick=play;$('replay').onclick=()=>{pause();show(0);play();};$('scrub').oninput=e=>{pause();show(+e.target.value);};
  chapters.forEach(([t,label])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{pause();show(t+.05);};$('chapters').append(b);});
  let graph;
  function update(v,save=true){F.setParams(v);for(const key of Object.keys(F.defaults)){$(key).value=F.params[key];$(`${key}-val`).textContent=key==='hz'?`${F.params[key].toFixed(1)} Hz`:F.params[key].toFixed(2);}graph?.setParams(F.params.hz,F.params.zeta,F.params.zetaBack,false);show(time);if(save)try{localStorage.setItem('shouzhuo-recreation-v1',JSON.stringify(F.params));}catch{} }
  for(const key of Object.keys(F.defaults))$(key).oninput=e=>update({[key]:+e.target.value});
  const presets={soft:{hz:2.5,zeta:.84,zetaBack:.92,bounce:.28},snappy:{hz:4.6,zeta:.8,zetaBack:.9,bounce:.24},springy:{hz:3.2,zeta:.35,zetaBack:.5,bounce:.8}};
  document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>update(presets[b.dataset.preset]));
  $('reset').onclick=()=>update(F.defaults);
  $('export').onclick=()=>{const blob=new Blob([JSON.stringify({version:1,width:960,height:720,fps:30,duration:F.duration,silent:true,motion:F.params},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='motion-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('notice').textContent='参数已导出';};
  $('clean').onclick=()=>window.open(location.pathname+'?clean=1&t='+time,'_blank','noopener');
  document.addEventListener('keydown',e=>{if(e.target.matches('input,button,textarea,select'))return;if(e.code==='Space'){e.preventDefault();play();}else if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();pause();show(time+(e.code==='ArrowRight'?1:-1)/30);}else if(e.code==='KeyR'){$('replay').click();}else if(e.code==='Escape')document.body.classList.remove('clean');});
  F.ready.then(()=>{graph=new SpringEditor($('spring-graph'));let saved={};if(!q.has('capture'))try{saved=JSON.parse(localStorage.getItem('shouzhuo-recreation-v1')||'{}');}catch{}update({...F.defaults,...saved},false);if(q.has('clean')||q.has('capture'))document.body.classList.add('clean');show(Number(q.get('t'))||0);if(q.has('autoplay'))play();window.studioReady=true;});
  window.addEventListener('resize',()=>graph?.resize());
  window.Studio={seek(t){pause();show(t);},get time(){return time;},get playing(){return playing;}};
})();
