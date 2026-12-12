(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const create = (tag, text, css) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (css) el.className = css;
    return el;
  };
  const fontList = ['Inter','Microsoft YaHei','PingFang SC','SimHei','SimSun','Arial','Georgia','Times New Roman','system-ui','monospace'];
  const fields = {
    cursor: [
      ['color','指针颜色','color'],['size','指针大小',30,180],
      ['kind','指针形态',{ auto:'跟随动作',arrow:'普通箭头','open-hand':'张开手掌','closed-hand':'闭合手掌' }],
    ],
    badge: [
      ['visible','显示姓名框'], ['label','文字内容','text'], ['scale','整体大小',.25,3,.05],
      ['autoWidth','自适应宽度'], ['width','固定宽度',20,1200], ['height','高度（0 自动）',0,400], ['minWidth','最小宽度',0,1000],
      '文字', ['font','字体','text'], ['fontSize','字号',8,160], ['weight','字重',100,900,100],
      ['spacing','字距',-3,30,.5], ['lineHeight','行高',8,240], ['textColor','文字颜色','color'],
      '框体', ['followColor','跟随指针颜色'], ['background','背景颜色','color'], ['opacity','背景不透明度',0,1,.01],
      ['separateCorners','独立圆角'], ['radius','统一圆角',0,999], ['tl','左上',0,300],['tr','右上',0,300],
      ['br','右下',0,300],['bl','左下',0,300],
      ['separatePadding','独立内边距'], ['padX','水平内边距',0,150],['padY','垂直内边距',0,100],
      ['left','左边距',0,150],['right','右边距',0,150],['top','上边距',0,150],['bottom','下边距',0,150],
      '描边与投影', ['tintStroke','描边随背景'], ['stroke','描边颜色','color'],['strokeWidth','描边粗细',0,16,.2],
      ['shadow','阴影颜色','color'],['shadowDistance','阴影距离',-50,50], ['shadowBlur','阴影模糊',0,80],
      ['shadowOpacity','阴影不透明度',0,1,.01],
      '位置与跟随', ['offsetX','水平间距',-200,300],['offsetY','垂直间距',-200,300],
      ['delay','延迟 ms（-1 随模板）',-1,1000],['avoid','箭尾避让'],
    ],
    thinking: [
      '无框弹出', ['enterDuration','弹出秒数',.15,.85,.01],['exitDuration','收回秒数',.1,1,.01],
      ['spring','弹簧刚度',64,400],['damping','阻尼比',.3,1,.01],['textDelay','文字延迟 s',0,.6,.01],
      '毛玻璃', ['blur','模糊半径',0,20,.5], ['grain','颗粒 %',0,100], ['haze','雾度 %',0,60],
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
    restore.onclick=()=>{ reset(); saved.value=name.value=''; status.textContent='已恢复默认'; };
    status.setAttribute('role','status');
    bar.append(saved,restore,name,save,status);
    section.append(bar);
  }

  window.createCursorInspector = (onChange, typing=false) => {
    const defaults = {
      cursor:{ color:'#367fee',size:typing ? 74 : 96,kind:'auto' },
      badge:{...CursorBadge.badgeStyle(),label:'小明'},
      thinking:{...CursorTypingParams.badge.pop,...CursorTypingParams.badge.glass},
      selection:CursorSelection.selectionDefaults,grab:CursorDragReferenceActionsEngine.grabDefaults,
    };
    const settings = structuredClone(defaults);

    const titles = {cursor:'Cursor · 指针',badge:'Badge · 文字框',thinking:'Thinking · 思考',selection:'Selection Box · 选中框',grab:'Grab · 抓取与松手'};
    const refreshers = {};
    const list = create('datalist'); list.id='fonts';
    fontList.forEach(f=>list.append(new Option(f,f))); $('inspector').append(list);

    for(const key of (typing ? ['cursor','badge'] : Object.keys(fields))) {
      const panel = create('details'), body = create('div',null,'field-grid');
      const model = settings[key];
      panel.append(create('summary', titles[key]));
      panel.open = key==='badge';
      panel.id='panel-'+key;
      $('inspector').append(panel);
      const inputs = {};
      const thumbs = [];
      function refresh() {
        for(const [k,input] of Object.entries(inputs)) {
          if(input.type==='checkbox') input.checked=model[k];
          else if(document.activeElement!==input || String(model[k])!==input.value) input.value=model[k];
          const disabled = (k==='width' && model.autoWidth) ||
            (k==='radius' && model.separateCorners) || (['tl','tr','br','bl'].includes(k)&&!model.separateCorners) ||
            (['padX','padY'].includes(k)&&model.separatePadding) ||
            (['left','right','top','bottom'].includes(k)&&!model.separatePadding);
          input.closest('label').hidden=!!disabled;
        }
        thumbs.forEach(btn=>{
          btn.setAttribute('aria-pressed',btn.dataset.preset===model.preset);
          btn.style.setProperty('--sample',model.followColor ? settings.cursor.color : model.background);
        });
      }
      refreshers[key]=refresh;
      const changed=()=>{refresh(); if(key==='cursor') refreshers.badge?.(); onChange(key);};
      if(key==='badge') {
        const gallery=create('div',null,'badge-gallery');
        for(const [preset,title] of Object.entries({asymmetric:'非对称',capsule:'胶囊形',rectangle:'直角'})) {
          const button=create('button'); button.dataset.preset=preset;
          button.append(create('span','Jake'),create('small',title));
          button.onclick=()=>{
            const {label,visible,offsetX,offsetY,delay,avoid}=model;
            Object.assign(model,CursorBadge.badgeStyle({preset}),{label,visible,offsetX,offsetY,delay,avoid});
            changed();
          };
          thumbs.push(button);gallery.append(button);
        }
        panel.append(gallery);
      }
      presetBar(panel,key,()=>model,value=>{Object.assign(model,value);changed();},
        ()=>{Object.assign(model,defaults[key]);changed();});
      panel.append(body);
      for(const field of fields[key]) {
        if(typeof field==='string'){body.append(create('h3',field));continue;}
        const [prop,label,type,max,step=1]=field;
        const row=create('label',label);
        const input=create(typeof type==='object'?'select':'input');
        input.id=prop==='delay' ? 'badge-follow-delay' : key+'-'+prop;
        inputs[prop]=input;
        if(typeof type==='object') {
          for(const [v,t] of Object.entries(type)) input.add(new Option(t,v));
        } else if(typeof type==='number') {
          input.type='number'; input.min=type; input.max=max; input.step=step;
        } else input.type=type??'checkbox';
        if(prop==='font') input.setAttribute('list','fonts');
        if(type==='text') row.className='wide';
        input.oninput=()=>{
          if(input.type==='number' && (input.value==='' || !input.validity.valid)) return;
          model[prop]=input.type==='checkbox' ? input.checked : input.type==='number' ? input.valueAsNumber : input.value;
          if(prop==='background'||(key==='selection'&&prop==='stroke')) model.followColor=false;
          if(prop==='stroke'&&key==='badge') model.tintStroke=false;
          changed();
        };
        if(input.type==='number') input.onblur=refresh;
        if(prop==='label') input.maxLength=128;
        row.append(input);body.append(row);
      }
      refresh();
    }
    function styleState(pose, at, local) {
      const {badge,cursor,thinking}=settings;
      const state = { ...pose, color:cursor.color, size:cursor.size, badgeStyle:{...badge,fitStage:true}, label:badge.label,
        glass:thinking };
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
    return {settings,styleState,refresh:key=>refreshers[key](),presetBar};
  };
})();
