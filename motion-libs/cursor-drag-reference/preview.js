(() => {
  const library = window.IndependentCursorActions ?? window.CursorDragReference;
  const { fps = 30, frameCount = 1 } = library.info ?? {};
  const byId = id => document.getElementById(id);
  const pointer = library.createCursor
    ? library.createCursor(byId('stage'))
    : window.CursorGlyphs.createCursor(byId('stage'));
  const slider = byId('frame');
  const name = byId('pointer-name');
  const palette = window.CursorDragReferenceShapes?.variants;
  const colors = byId('pointer-colors');
  let autosave;
  let selectedColor = 'blue';
  for (const [id, label] of Object.entries(colors ? { blue: '蓝色', orange: '橙色', violet: '紫色', red: '红色' } : {})) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.color = id;
    button.style.setProperty('--swatch', palette[id]);
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(id === selectedColor));
    button.title = label;
    button.addEventListener('click', () => {
      selectedColor = id;
      if (bench) {
        bench.settings.cursor.color=palette[id];
        bench.refresh('cursor');
        autosave?.();
      }
      for (const choice of colors.children) {
        choice.setAttribute('aria-pressed', String(choice.dataset.color === id));
      }
      render(frame);
    });
    colors.append(button);
  }
  const play = byId('play');
  const previous = byId('previous');
  const next = byId('next');
  const rate = byId('rate');
  const time = byId('time');
  const clips = byId('clip');
  const previousAction = byId('previous-action');
  const nextAction = byId('next-action');
  const markers = byId('marker');
  const parameters = byId('parameters');
  const duration = byId('duration');
  const strength = byId('strength');
  const strengthHelp = byId('strength-help');
  const wiggleInputs = [...parameters.querySelectorAll('[data-wiggle]')];
  const badgeDelay = byId('badge-delay');
  const presetList = byId('preset-list');
  const presetName = byId('preset-name');
  const presetStatus = byId('preset-status');
  const presets = window.CursorPresetStore;
  const resetPreset = byId('reset-preset');
  const savePreset = byId('save-preset');
  const sections = library.actionIndex?.clips ?? [];
  const actionIds = library.actionPresets.map(({ id }) => id);
  let firstFrame = 0;
  let lastFrame = frameCount - 1;
  let preset;
  let template;
  let frame = 0;
  let playing = false;
  let request = 0;
  let previousTime;

  const templatesGroup = document.createElement('optgroup');
  templatesGroup.label = '独立动作模板';
  for (const { id, title } of library.actionPresets) templatesGroup.append(new Option(title, id));
  const referenceGroup = document.createElement('optgroup');
  referenceGroup.label = '原片对照';
  referenceGroup.append(new Option('原片全片', 'reference'));
  for (const clip of sections) {
    referenceGroup.append(new Option(`${clip.sourceStart.toFixed(2)} s · ${clip.title}`, clip.id));
  }
  clips.append(templatesGroup);
  if (library.actionIndex) clips.append(referenceGroup);
  const memory=new Map();
  const bench = window.createReferenceBench?.(componentChanged,{
    reset:()=>writeOptions({wiggle:readOptions()?.wiggle},true),
  });
  clips.value = bench ? 'object-drag-short' : 'click';

  if(bench){
    for(const input of wiggleInputs)byId('wiggle-fields').append(input.closest('label'));
    byId('reset-wiggle').onclick=e=>{
      e.preventDefault();e.stopPropagation();
      writeOptions({...readOptions(),wiggle:preset.wiggle},true);
    };
  }
  function componentChanged(group) {
    if(group==='all'){
      memory.clear();
      if(template)writeOptions({},true);
    }
    if(group==='cursor'||group==='all') for(const button of colors.children) {
      button.setAttribute('aria-pressed',String(palette[button.dataset.color]===bench.settings.cursor.color));
    }
    if (template && ['thinking','grab','selection','badge'].includes(group)) rebuildTemplate(true);
    else {
      render(frame);
      autosave?.();
    }
  }

  function render(value) {
    frame = Math.max(firstFrame, Math.min(value, lastFrame));
    const integerFrame = Math.floor(frame);
    const local = template ? Math.min(frame / fps, template.duration) : frame / fps;
    const states = template ? template.at(local) : library.referenceAt(local);
    if (bench) pointer.update(bench.render(states[0],template,local));
    else pointer.update({ ...states[0], color: palette?.[selectedColor], label: name?.value.trim() }, local);
    slider.value = integerFrame;
    time.value = template ? `模板 ${local.toFixed(2)} s` : `原片 ${(integerFrame / fps).toFixed(2)} s`;
    slider.setAttribute('aria-valuetext', time.value);
    previous.disabled = integerFrame === firstFrame;
    next.disabled = integerFrame === lastFrame;
  }

  function pause() {
    playing = false;
    previousTime = undefined;
    cancelAnimationFrame(request);
    play.textContent = '播放';
  }

  function tick(now) {
    if (!playing) return;
    const elapsed = previousTime === undefined ? 0 : now - previousTime;
    previousTime = now;
    render(frame + elapsed * Number(rate.value) * fps / 1000);
    if (frame >= lastFrame && byId('loop')?.checked) {
      render(firstFrame);
      request=requestAnimationFrame(tick);
    } else if (frame >= lastFrame) pause();
    else request = requestAnimationFrame(tick);
  }

  function step(direction) {
    pause();
    render(Math.floor(frame) + direction);
  }

  function readOptions() {
    const inputs = [duration];
    if (preset.strengthControl) inputs.push(strength);
    if (preset.wiggle) inputs.push(...wiggleInputs);
    if (badgeDelay && !preset.wiggle) inputs.push(badgeDelay);
    if (!inputs.every(input => input.value !== '' && input.validity.valid)) return;
    return {
      duration: duration.valueAsNumber,
      strength: preset.strengthControl ? strength.valueAsNumber : 1,
      badgeDelay: badgeDelay && !preset.wiggle ? badgeDelay.valueAsNumber / 1000 : undefined,
      wiggle: preset.wiggle && Object.fromEntries(wiggleInputs.map(input => [input.dataset.wiggle, input.valueAsNumber])),
    };
  }

  function rebuildTemplate(keepFrame = false) {
    const options = readOptions();
    if (!options) return;
    if (keepFrame!==true) pause();
    if(bench){
      memory.set(preset.id,options);
      autosave?.();
      const tips=[
        [duration,'片段总时长','s',preset.duration],
        [strength,'调节前摇、路径弧度与倾斜','',preset.strength??1],
        [badgeDelay,'模板姓名框跟随延迟','ms',Math.round((preset.badgeDelay??.045)*1000)],
        ...wiggleInputs.map(n=>[n,({amplitude:'浮动范围',frequency:'每秒摇曳次数',tilt:'最大倾斜角度'})[n.dataset.wiggle],
          ({amplitude:'px',frequency:'Hz',tilt:'°'})[n.dataset.wiggle],preset.wiggle?.[n.dataset.wiggle]])
      ];
      for(const [n,help,unit,def] of tips)if(n)n.closest('label').title=help+' · 当前 '+n.value+unit+' · 范围 '+n.min+'–'+n.max+unit+' · 默认 '+def+unit;
    }
    const cfg = bench?.settings;
    template = library.createAction(preset, cfg ? { ...options, grab:cfg.grab, selection:cfg.selection,
      badgeStyle:cfg.badge,pop:cfg.thinking } : options);
    firstFrame = 0;
    lastFrame = Math.ceil(template.duration * fps);
    slider.min = firstFrame;
    slider.max = lastFrame;
    render(keepFrame === true ? frame : firstFrame);
  }

  const numberFields = [duration, strength, badgeDelay, ...wiggleInputs].filter(Boolean);
  const scrubbers = window.addNumberScrub ? numberFields.map(field => window.addNumberScrub(field, {
    unitsPerPixel: field === duration ? 1 / 64 : undefined,
    preview: () => rebuildTemplate(true),
    commit: () => { if (!bench && !playing) { render(firstFrame); play.click(); } },
  })) : [];

  function writeOptions(options,keep=false) {
    if (badgeDelay) badgeDelay.value = Math.round((options.badgeDelay ?? preset.badgeDelay ?? .045)*1000);
    duration.value = options.duration ?? preset.duration;
    strength.value = options.strength ?? preset.strength ?? 1;
    for (const field of wiggleInputs) {
      if (preset.wiggle) field.value = options.wiggle?.[field.dataset.wiggle] ?? preset.wiggle[field.dataset.wiggle];
    }
    scrubbers.forEach(({ measure }) => measure());
    rebuildTemplate(keep);
  }

  function setClip() {
    pause();
    const id = clips.value;
    const clip = sections.find(item => item.id === id);
    const actionIndex = actionIds.indexOf(id);
    const isTemplate = actionIndex >= 0;
    previousAction.disabled = actionIndex <= 0;
    nextAction.disabled = !isTemplate || actionIndex === actionIds.length - 1;
    parameters.hidden = !isTemplate;
    if (bench) bench.context(id,!isTemplate);
    if (presetList) {
      const isWiggle = id === 'wiggle';
      presetList.hidden = savePreset.hidden = !isWiggle;
      resetPreset.hidden = Boolean(bench) || !isWiggle;
      if (isWiggle) presets.fill(presetList, id);
      presetList.value = '';
      presetName.value = '';
      presetStatus.textContent = '';
    }
    if (markers) {
      markers.hidden = !clip;
      markers.replaceChildren(new Option('选择动作标记', ''));
    }
    if (isTemplate) {
      preset = library.getActionPreset(id);
      duration.value = preset.duration;
      strength.value = preset.strength ?? 1;
      strength.closest('label').hidden = !preset.strengthControl;
      strengthHelp.hidden = !preset.strengthControl;
      for (const input of wiggleInputs) {
        input.closest('label').hidden = !preset.wiggle;
        if (preset.wiggle) input.value = preset.wiggle[input.dataset.wiggle];
      }
      strengthHelp.textContent = preset.strengthControl === 'drag'
        ? '移动力度控制拖拽的前摇、路径弧度和指针倾斜。0 为直线拖动，1 为默认值。'
        : '移动力度控制指针倾斜。0 关闭倾斜，1 为默认值。';
      if (badgeDelay) {
        if(!bench) badgeDelay.closest('label').hidden=Boolean(preset.wiggle);
        badgeDelay.value = Math.round((preset.badgeDelay ?? .045) * 1000);
      }
      writeOptions(memory.get(id)??{});
      return;
    }
    template = undefined;
    firstFrame = clip?.startFrame ?? 0;
    lastFrame = (clip?.endFrame ?? frameCount) - 1;
    slider.min = firstFrame;
    slider.max = lastFrame;
    for (const marker of clip?.markers ?? []) {
      markers.add(new Option(`${(marker.frame / fps).toFixed(2)} s · ${marker.label}`, marker.frame));
    }
    render(firstFrame);
    autosave?.();
  }

  function stepAction(direction) {
    const index = actionIds.indexOf(clips.value);
    const target = actionIds[index + direction];
    if (index < 0 || !target) return;
    clips.value = target;
    setClip();
  }

  play.addEventListener('click', () => {
    if (playing) {
      pause();
      return;
    }
    if (frame >= lastFrame) render(firstFrame);
    playing = true;
    play.textContent = '暂停';
    request = requestAnimationFrame(tick);
  });
  slider.addEventListener('input', () => {
    pause();
    render(Number(slider.value));
  });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  name?.addEventListener('input', () => render(frame));
  clips.addEventListener('change', setClip);
  previousAction.addEventListener('click', () => stepAction(-1));
  nextAction.addEventListener('click', () => stepAction(1));
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, select, textarea, summary'))) return;
    const shortcuts = { ArrowLeft: previousAction, ArrowRight: nextAction, ' ': play };
    const button = Object.hasOwn(shortcuts, event.key) ? shortcuts[event.key] : null;
    if (!button || button.disabled) return;
    event.preventDefault();
    if (button === play && event.repeat) return;
    button.click();
  });
  for (const input of numberFields) {
    if (bench) {
      input.addEventListener('input',()=>rebuildTemplate(true));
      input.addEventListener('change',()=>{
        const min=+input.min, step=+input.step;
        const value=input.value===''?min:input.valueAsNumber;
        input.value=Math.max(min,Math.min(+input.max,min+Math.round((value-min)/step)*step)).toFixed(4)*1;
        rebuildTemplate(true);
      });
    }
    else input.addEventListener('change', rebuildTemplate);
  }
  if (presetList) {
    presetList.addEventListener('change', () => {
      if (clips.value !== 'wiggle') return;
      try {
        const item = presets.get(preset.id, presetList.value);
        if (!item) return;
        presetName.value = item.name;
        writeOptions(item.options,!!bench);
        presetStatus.textContent = '已载入';
      } catch {
        presetStatus.textContent = '无法读取本地预设';
      }
    });
    resetPreset.addEventListener('click', () => {
      if (clips.value !== 'wiggle') return;
      writeOptions({},!!bench);
      presetList.value = '';
      presetName.value = '';
      presetStatus.textContent = '已恢复默认';
    });
    savePreset.addEventListener('submit', event => {
      event.preventDefault();
      if (clips.value !== 'wiggle') return;
      const label = presetName.value.trim();
      const options = readOptions();
      if (!label || !options) {
        presetStatus.textContent = '请填写名称并检查参数';
        return;
      }
      try {
        presets.save(preset.id, label, options);
        presets.fill(presetList, preset.id);
        presetList.value = label;
        presetStatus.textContent = '已保存到此浏览器';
      } catch {
        presetStatus.textContent = '浏览器无法保存本地预设';
      }
    });
  }
  markers?.addEventListener('change', () => {
    if (markers.value === '') return;
    pause();
    render(Number(markers.value));
  });
  if(bench) {
    const subject=byId('object-type');
    rate.addEventListener('change',()=>autosave());
    const defaults=Object.fromEntries(actionIds.map(id=>{
      const p=library.getActionPreset(id);
      return [id,{duration:p.duration,strength:p.strength??1,
        badgeDelay:p.wiggle?undefined:p.badgeDelay??.045,wiggle:p.wiggle}];
    }));
    autosave=createCursorWorkspace(bench,{
      page:'main',
      read:()=>({clip:clips.value, actions:{...defaults,...Object.fromEntries(memory)}, rate:rate.value, subject:subject.value}),
      load(state){
        memory.clear();
        for (const [id,options] of Object.entries(state.actions??{})){
          if(!actionIds.includes(id)||!options)continue;
          const valid=(input,value)=>Number.isFinite(value)&&value>=+input.min&&value<=+input.max;
          const values={};
          if(valid(duration,options.duration))values.duration=options.duration;
          if(valid(strength,options.strength))values.strength=options.strength;
          if(valid(badgeDelay,options.badgeDelay*1000))values.badgeDelay=options.badgeDelay;
          if(id==='wiggle'){
            values.wiggle={};
            for(const input of wiggleInputs){
              const k=input.dataset.wiggle;
              if(valid(input,options.wiggle?.[k]))values.wiggle[k]=options.wiggle[k];
            }
          }
          memory.set(id,values);
        }
        clips.value=state.clip??'object-drag-short';
        if(!clips.value)clips.value='object-drag-short';
        rate.value=['0.5','0.25'].includes(state.rate)?state.rate:'1';
        subject.value=state.subject==='art-text'?'art-text':'art';
        setClip();
        bench.content();
        componentChanged('cursor');
      },
    });
  } else setClip();
  if (bench && !matchMedia('(prefers-reduced-motion: reduce)').matches) play.click();
})();
