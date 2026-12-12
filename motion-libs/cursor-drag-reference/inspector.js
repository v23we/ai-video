(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const create = (tag, text, css) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (css) el.className = css;
    return el;
  };
  const hints={delay:'姓名框落后指针的时间，-1 使用模板值',gap:'与目标之间的最小留白',height:'设为 0 按行高自动计算',
    radius:'控制圆角，实际半径不超过短边的一半',separateCorners:'分别调节四个角',autoWidth:'按文字长度伸缩',lineHeight:'自动高度下的最小文字行高',
    font:'设置英文、数字和半角符号字体',zhFont:'设置汉字和全角标点字体',curl:'控制手指闭合幅度',damping:'越大越快消除回弹',
    spring:'控制弹出速度',tilt:'控制物体跟随手掌的旋转比例',shadowX:'正值右移，负值左移',shadowY:'正值下移，负值上移',
    shadowBlur:'增大使阴影边缘更柔和',thinkingHold:'Thinking 完整出现到首字的时间',letterInterval:'相邻字符的显示间隔',
    keep:'松手后继续显示选中框',avoid:'防止文字框压住指针',followColor:'背景或描边与指针同色'};
  Object.assign(hints,{
    padX:'左右两侧各留出的空间',padY:'上下两侧各留出的空间',offsetX:'正值向右，负值向左',offsetY:'正值向下，负值向上',
    width:'关闭自适应后指定宽度，长文字按比例缩小',minWidth:'文字较短时框体仍保持的宽度',spacing:'增加或收紧姓名中相邻字符的距离',
    textDelay:'从弹出开始到文字浮现的等待时间',enterDuration:'框体弹出至停稳的时间',exitDuration:'文字淡出后框体收缩的时间',
    open:'箭头过渡到张手的时间',close:'从张手到握紧的时间',release:'从握紧到张手的时间',returnArrow:'从张手恢复箭头的时间',
    grain:'切换时的颗粒与折射强度',haze:'切换时的白雾浓度',blur:'切换中段文字的模糊程度',
    pauseAtInput:'滑入停稳后到单击的间隔',inner:'光标中心的亮度',outer:'光标外围的亮度',
    wordFont:'独立设置 Thinking 字体，保留扫光',shadowOpacity:'调整投影深浅，0 表示透明',
    fade:'选中框淡入或淡出的时间',tintStroke:'按框体底色生成较深的轮廓',zoom:'以抓取点为中心缩放物体',
    tl:'左上角半径，最大为短边的一半',tr:'右上角半径，最大为短边的一半',
    bl:'左下角半径，最大为短边的一半',br:'右下角半径，最大为短边的一半'
  });
  function units(k,group){
    if(group==='hand'&&k==='stroke')return 'px';
    if(['opacity','shadowOpacity','inner','outer','grain','haze'].includes(k))return '%';
    if(['close','release','open','returnArrow','fade','enterDuration','exitDuration','textDelay','thinkingHold','pauseAtInput','letterInterval'].includes(k))return 's';
    if(k==='delay')return 'ms';
    if(['scale','zoom','tilt','curl'].includes(k)||k==='size'&&group==='hand')return '×';
    if(['fontSize','wordSize','zhSize','spacing','lineHeight','width','minWidth','height','tl','tr','br','bl','size','radius','padX','padY','shadowBlur','shadowX','shadowY','offsetX','offsetY','gap','strokeWidth','handleSize','blur'].includes(k))return 'px';
    return '';
  }
  function bounded(input,n){
    const min=+input.min,step=+input.step;
    return +Math.min(+input.max,Math.max(min,min+Math.round((n-min)/step)*step)).toFixed(5);
  }
  const shadowFields=[['shadowEnabled','启用投影'],['shadow','阴影颜色','color'],['shadowOpacity','不透明度',0,1,.01],
    ['shadowX','水平偏移',-80,80],['shadowY','垂直偏移',-80,80],['shadowBlur','模糊半径',0,80,.5]];
  const fields = {
    cursor: [
      ['color','指针颜色','color'],['size','指针大小',30,180],
      ['kind','指针形态',{ auto:'跟随动作',arrow:'普通箭头','open-hand':'张开手掌','closed-hand':'闭合手掌' }],
    ],
    cursorShadow:shadowFields,
    hand:[['size','手掌大小',.6,1.6,.01],['stroke','轮廓加粗',0,.8,.05]],
    badge: [
      ['visible','显示姓名框'], ['label','文字内容','text'], ['scale','整体大小',.25,3,.05],
      ['autoWidth','自适应宽度'], ['width','固定宽度',20,1200], ['height','高度（0 自动）',0,400], ['minWidth','最小宽度',0,1000],
      '中文', ['zhFont','中文字体','text'],['zhSize','中文字号',8,160],['zhWeight','中文字重',100,900,100],
      '英文', ['font','英文字体','text'], ['fontSize','英文字号',8,160], ['weight','英文字重',100,900,100],
      ['spacing','字距',-3,30,.5], ['lineHeight','行高',8,240], ['textColor','文字颜色','color'],
      '框体', ['followColor','跟随指针颜色'], ['background','背景颜色','color'], ['opacity','背景不透明度',0,1,.01],
      ['separateCorners','独立圆角'], ['radius','统一圆角',0,999], ['tl','左上',0,300],['tr','右上',0,300],
      ['br','右下',0,300],['bl','左下',0,300],
      ['padX','水平内边距',0,60],['padY','垂直内边距',0,60],
      '描边', ['tintStroke','描边随背景'], ['stroke','描边颜色','color'],['strokeWidth','描边粗细',0,16,.2],
      '位置与跟随', ['offsetX','水平偏移',-200,300],['offsetY','垂直偏移',-200,300],
      ['delay','延迟 ms（-1 随模板）',-1,300],['avoid','箭尾避让'],['gap','最小间距',0,120],
    ],
    badgeShadow:shadowFields,
    typing:[['pauseAtInput','点击前停留',0,3,.01],['thinkingHold','思考停留',0,6,.01],['letterInterval','打字间隔',.03,1,.01]],
    thinking: [
      ['wordFont','Thinking 字体','text'],['wordSize','字号',8,160],['wordWeight','字重',100,900,100],
      '无框弹出', ['enterDuration','弹出秒数',.15,.85,.01],['exitDuration','收回秒数',.1,1,.01],
      ['spring','弹簧刚度',64,400],['damping','阻尼比',.3,1,.01],['textDelay','文字延迟 s',0,.6,.01],
    ],
    glow:[['radius','光晕半径',0,24,.5],['inner','内光强度',0,100],['outer','外光强度',0,100]],
    glass:[ ['blur','模糊半径',0,20,.5], ['grain','颗粒 %',0,100], ['haze','雾度 %',0,60],
    ],
    selection: [
      ['visible','显示选中框'],['keep','放下后保留'], ['followColor','跟随指针颜色'],['stroke','描边颜色','color'],
      ['strokeWidth','描边粗细',0,16,.2], ['handleSize','控制点直径',0,64], ['handleColor','控制点颜色','color'],
      ['radius','圆角半径',0,120],['gap','外围间距',0,100],['opacity','不透明度',0,1,.01],['fade','淡入淡出 s',.01,.25,.01],
    ],
    grab: [
      ['open','箭头转手掌 s',.04,.24,.01],['close','抓取 s',.04,.32,.01],['release','松手 s',.04,.32,.01],
      ['returnArrow','恢复箭头 s',.04,.24,.01],['curl','握紧程度',.4,1,.01],['tilt','物体随动角度比例',0,1,.05],
      ['zoom','物体大小',.4,1.5,.05],
    ],
  };
  function presetBar(section,key,get,put,reset) {
    const bar = create('div',null,'look-store');
    const saved = create('select'), name = create('input'), status = create('small');
    saved.setAttribute('aria-label','已保存的 '+key+' 预设');
    name.type='text'; name.maxLength=48; name.placeholder='自定义预设名称';
    const save = create('button','保存'), restore = create('button','恢复默认');
    const id = 'cursor-reference.'+key+'.v1';
    function read() {
      try { return JSON.parse(localStorage.getItem(id)) || []; } catch { return []; }
    }
    function refresh() {
      saved.replaceChildren(new Option('选用自定义预设',''));
      for(const row of read()) saved.add(new Option(row.name,row.name));
    }
    refresh();
    saved.onfocus=()=>{ const last=saved.value; refresh(); saved.value=last; };
    saved.onchange=()=>{
      const row=read().find(v=>v.name===saved.value);
      if(row){ name.value=row.name; put(row.value); status.textContent='已载入'; }
    };
    save.onclick=()=>{
      const title=name.value.trim();
      if(!title){ name.focus(); status.textContent='请先输入名称';return; }
      const list=read().filter(v=>v.name!==title);
      list.push({name:title,value:get()});
      try { localStorage.setItem(id,JSON.stringify(list)); refresh(); saved.value=title; status.textContent='已保存，同名可覆盖'; }
      catch { status.textContent='浏览器未允许本地保存'; }
    };
    const clear=()=>{saved.value=name.value=status.textContent='';};
    restore.onclick=()=>{
      const active=key==='badge' && read().find(v=>v.name===saved.value);
      if(active) {put(active.value);status.textContent='已恢复当前预设';return;}
      reset(); clear(); status.textContent='已恢复默认';
    };
    status.setAttribute('role','status');
    bar.append(saved,name,save,status);
    restore.className='panel-reset';
    restore.type='button';
    restore.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();});
    section.querySelector('summary').append(restore);
    section.append(bar);
    return clear;
  }

  window.createCursorInspector = (onChange, typing=false) => {
    const baseBadge = preset=>({...CursorBadge.badgeStyle({preset}),label:'小明'});
    const shadowOf = style=>Object.fromEntries(shadowFields.map(([prop])=>[prop,style[prop]]));
    const defaults = {
      cursor:{color:'#367fee',size:typing?74:96,kind:'auto'},
      cursorShadow:{shadowEnabled:true,shadow:'#352711',shadowOpacity:.24,shadowX:0,shadowY:8,shadowBlur:12},
      hand:{size:1,stroke:.4}, badge:baseBadge('asymmetric'), badgeShadow:shadowOf(baseBadge('asymmetric')),
      thinking:{...CursorTypingParams.badge.pop,wordFont:baseBadge().wordFont,wordSize:38,wordWeight:600},
      glass:CursorTypingParams.badge.glass, glow:CursorTypingParams.glow,
      typing:{phrase:$('typing-text')?.value,baseColor:$('typing-color')?.value,pauseAtInput:CursorTypingParams.pauseAtInput,thinkingHold:CursorTypingParams.thinkingHold,letterInterval:.12},
      selection:CursorSelection.selectionDefaults,grab:CursorDragReferenceActionsEngine.grabDefaults,
    };
    const settings=structuredClone(defaults);
    const titles={cursor:'Cursor · 指针',cursorShadow:'Cursor Shadow · 指针阴影',hand:'Hand · 手掌',badge:'Badge · 文字框',
      badgeShadow:'Badge Shadow · 文字框阴影',thinking:'Thinking · 思考',glass:'Glass · 毛玻璃',typing:'Typing · 打字',
      glow:'Glow · 光晕',selection:'Selection Box · 选中框',grab:'Grab · 抓取与松手'};
    const refreshers={},panels={},clearPreset={};
    const globalReset=create('button','全部恢复默认','reset-all');
    globalReset.id='reset-all';
    $('inspector').prepend(globalReset);
    let action=typing?'typing':'object-drag-short';
    let reference=false;
    function context(id=action,isReference=reference) {
      reference=isReference;
      action=id;
      const object=id.startsWith('object-'), gesture=['grab','ungrab'].includes(id);
      const thought=typing||id.startsWith('thinking');
      const name=id==='thinking-glass'||(id!=='thinking-pop'&&settings.badge.visible);
      const glass=thought && name && (id==='thinking-glass'||!!settings.badge.label.trim());
      const pointer=id!=='selection';
      const allowed={cursor:pointer||settings.selection.followColor,cursorShadow:pointer,hand:object||gesture||settings.cursor.kind.endsWith('-hand')&&pointer,
        badge:pointer,badgeShadow:pointer&&(name||thought),selection:object||!pointer,grab:object||gesture,thinking:thought,glass,typing,glow:typing};
      for(const [key,panel] of Object.entries(panels)){
        panel.hidden=!allowed[key] || (reference && !['cursor','cursorShadow','badge'].includes(key));
        const fields=panel.querySelectorAll('[data-field]');
        for(const row of fields){
          const k=row.dataset.field;
          let hide=false;
          if(key==='badge'){
            const b=settings.badge;
            hide=(!name && !thought && k!=='visible') || (!name && ['label','font','fontSize','weight','zhFont','zhSize','zhWeight','spacing','textColor','width','autoWidth'].includes(k))
              || (k==='visible'&&['thinking-pop','thinking-glass'].includes(id)) || (k==='width'&&b.autoWidth)
              || (k==='radius'&&b.separateCorners) || (['tl','tr','br','bl'].includes(k)&&!b.separateCorners) || (k==='gap'&&!b.avoid);
          }
          if(key==='thinking') hide=glass&&!k.startsWith('word');
          if(!pointer && key==='cursor') hide=k!=='color';
          if(reference && key!=='cursorShadow') hide ||= !['color','label','visible'].includes(k);
          if(key==='selection'&&!settings.selection.visible) hide=k!=='visible';
          if(key==='grab'&&!object) hide=!['curl',id==='grab'?'close':'release'].includes(k);
          if(key.endsWith('Shadow')) hide=k!=='shadowEnabled'&&!settings[key].shadowEnabled;
          row.hidden=hide;
        }
        for(const h of panel.querySelectorAll('h3')){
          let next=h.nextElementSibling;
          while(next?.hidden && next.tagName!=='H3')next=next.nextElementSibling;
          h.hidden=!next||next.tagName==='H3';
        }
        const gallery=panel.querySelector('.badge-gallery');
        if(gallery)gallery.hidden=reference||(!name&&!thought);
      }
      if($('preview-pop')) for(const k of ['pop','exit']) $('preview-'+k).hidden=glass;
    }
    function refreshAll(){Object.values(refreshers).forEach(refresh=>refresh());context();}
    globalReset.onclick=()=>{
      for(const key of Object.keys(settings)) Object.assign(settings[key],defaults[key]);
      Object.values(clearPreset).forEach(clear=>clear());
      refreshAll(); onChange('all');
    };

    for(const key of Object.keys(fields).filter(k=>typing?!['selection','grab'].includes(k):!['typing','glow'].includes(k))) {
      const panel = create('details'), body = create('div',null,'field-grid');
      panels[key]=panel;
      const model = settings[key];
      const baseline=()=>key==='badge'?baseBadge(model.preset):key==='badgeShadow'?shadowOf(baseBadge(settings.badge.preset)):defaults[key];
      panel.append(create('summary', titles[key]));
      panel.open = typing ? key==='typing'||key==='thinking' : key==='badge';
      panel.id='panel-'+key;
      $('inspector').append(panel);
      let prior;
      if(typing && ['thinking','glass','glow'].includes(key)){
        const id=key==='thinking'?'pop':key;
        try { prior=JSON.parse(localStorage.getItem('cursor-typing.'+id+'.v1')); } catch { /* optional */ }
      }
      const inputs = {};
      const thumbs = [];
      function refresh() {
        for(const [k,input] of Object.entries(inputs)) {
          if(input.type==='checkbox') input.checked=model[k];
          else if(document.activeElement!==input || String(model[k])!==input.value) input.value=model[k];
          const field=fields[key].find(v=>v[0]===k);
          const unit=units(k,key), current=model[k], def=baseline()[k];
          const format=v=>typeof v==='boolean'?(v?'开启':'关闭'):unit==='%' && input.max==='1'?Math.round(v*100)+'%':v+unit;
          const range=input.type==='number'?' · 范围 '+format(+input.min)+' ～ '+format(+input.max):'';
          const tip=field[1]+' · '+(key==='hand'&&k==='stroke'?'增加手掌外轮廓和指缝的线宽':key==='glow'&&k==='radius'?'控制光晕扩散范围，0 关闭':hints[k]||'设置'+titles[key].split(' · ')[1]+'的'+field[1])+'\n当前 '+format(current)+range+' · 默认 '+format(def);
          input.title=input.closest('label').title=tip;
          input.setAttribute('aria-description',tip);
          input.measure?.();
        }
        thumbs.forEach(btn=>{
          btn.setAttribute('aria-pressed',btn.dataset.preset===model.preset);
          btn.style.setProperty('--sample',model.followColor ? settings.cursor.color : model.background);
        });
      }
      refreshers[key]=refresh;
      const changed=()=>{refresh(); if(key==='cursor') refreshers.badge?.(); context(); onChange(key);};
      if(key==='badge') {
        const gallery=create('div',null,'badge-gallery');
        for(const [preset,title] of Object.entries({asymmetric:'非对称',capsule:'胶囊形',rectangle:'直角'})) {
          const button=create('button'); button.dataset.preset=preset;
          button.append(create('span','Jake'),create('small',title));
          button.onclick=()=>{
            clearPreset.badge();clearPreset.badgeShadow();
            const {label,visible,offsetX,offsetY,delay,avoid,gap}=model;
            Object.assign(model,CursorBadge.badgeStyle({preset}),{label,visible,offsetX,offsetY,delay,avoid,gap});
            Object.assign(settings.badgeShadow,shadowOf(model));
            refreshers.badgeShadow();
            changed();
          };
          thumbs.push(button);gallery.append(button);
        }
        panel.append(gallery);
      }
      clearPreset[key]=presetBar(panel,key,()=>model,value=>{
        if(key==='typing'){
          if(typeof value.phrase==='string') model.phrase=value.phrase.slice(0,64);
          if(/^#[0-9a-f]{6}$/i.test(value.baseColor))model.baseColor=value.baseColor;
        }
        if(key==='badge'&&CursorBadge.badgePresets[value.preset]) model.preset=value.preset;
        for(const [k,input] of Object.entries(inputs)){
          const v=value[k];
          if(typeof v!==typeof model[k])continue;
          if(input.type==='number')model[k]=bounded(input,v);
          else model[k]=v;
        }
        changed();
      },()=>{Object.assign(model,baseline());changed();});
      panel.append(body);
      for(const field of fields[key]) {
        if(typeof field==='string'){body.append(create('h3',field));continue;}
        const [prop,label,type,max,step=1]=field;
        const row=create('label',label);
        row.dataset.field=prop;
        const isWeight=/weight$/i.test(prop);
        const input=create(isWeight||typeof type==='object'?'select':'input');
        input.id=prop==='delay' ? 'badge-follow-delay' : key+'-'+prop;
        inputs[prop]=input;
        if(isWeight) {
          input.oninput=()=>{model[prop]=Number(input.value);changed();};
          row.append(input);body.append(row);continue;
        } else if(typeof type==='object') {
          for(const [v,t] of Object.entries(type)) input.add(new Option(t,v));
        } else if(typeof type==='number') {
          input.type='number'; input.min=type; input.max=max; input.step=step;
          if(Number.isFinite(prior?.[prop]))model[prop]=bounded(input,prior[prop]);
        } else input.type=type??'checkbox';
        if(type==='text') row.className='wide';
        input.oninput=()=>{
          if(input.type==='number' && (input.value==='' || !input.validity.valid)) return;
          model[prop]=input.type==='checkbox' ? input.checked : input.type==='number' ? input.valueAsNumber : input.value;
          if(prop==='background'||(key==='selection'&&prop==='stroke')) model.followColor=false;
          if(prop==='stroke'&&key==='badge') model.tintStroke=false;
          changed();
        };
        if(input.type==='number') {
          const unit=units(prop,key);
          if(unit&&!label.endsWith(' '+unit)&&prop!=='delay')row.firstChild.textContent+=' · '+(unit==='%'&&max===1?'0–1':unit);
          input.onblur=()=>{input.value=bounded(input,input.value===''?model[prop]:input.valueAsNumber);input.oninput();};
        }
        if(prop==='label') input.maxLength=128;
        row.append(input);body.append(row);
        if(input.type==='number')input.measure=addNumberScrub(input,{preview:()=>input.oninput(),commit:()=>input.onblur()}).measure;
      }
      for(const [prop,weight,title] of [['font','weight','英文字体'],['zhFont','zhWeight','中文字体'],['wordFont','wordWeight','Thinking 字体']]){
        if(inputs[prop]) bindFontPicker(inputs,model,baseline,changed,prop,weight,title);
      }
      refresh();
    }
    context();
    function styleState(pose, at, local) {
      const {badge,cursor,thinking,badgeShadow,cursorShadow,hand,glass}=settings;
      const state = { ...pose, color:cursor.color, size:cursor.size, badgeStyle:{...badge,...badgeShadow,wordFont:thinking.wordFont,wordWeight:thinking.wordWeight,wordSize:thinking.wordSize,fitStage:true}, label:badge.label,
        glass,cursorShadow,handStyle:hand };
      if(cursor.kind!=='auto') {
        state.kind=cursor.kind; state.handMix=cursor.kind==='arrow'?0:1; state.grip=cursor.kind==='closed-hand'?1:0;
      }
      if(state.badge) {
        const follow = badge.delay<0 || pose.badgeStyle ? null : at(Math.max(0,local-badge.delay/1000));
        const x = follow ? follow.x : state.badge.x-34*pose.size/100;
        const y = follow ? follow.y : state.badge.y-25*pose.size/100;
        state.badge={x:x+34*state.size/100,y:y+25*state.size/100};
        if(follow) state.badgeAngle=follow.angle;
      }
      return state;
    }
    return {settings,styleState,context,refresh:key=>{refreshers[key]();if(key==='cursor')refreshers.badge();context();},presetBar};
  };
})();
