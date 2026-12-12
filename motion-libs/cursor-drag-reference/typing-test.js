(() => {
  const byId = id => document.getElementById(id);
  const actions = window.CursorDragReferenceActionsEngine;
  const shapes = window.CursorDragReferenceShapes;
  const pointer = shapes.createCursor(byId('pointer-layer'));
  const params = window.CursorTypingParams;
  const initialBadge = byId('initial-badge');
  const input = byId('typing-text');
  const color = byId('typing-color');
  const slider = byId('frame');
  const time = byId('time');
  const play = byId('play');
  const text = byId('typed-text');
  const gradient = byId('typing-gradient');
  const caret = byId('typing-caret');
  caret.setAttribute('fill', shapes.variants.blue);
  const left = Number(text.getAttribute('x'));
  const maxWidth = 1035;
  let take;
  let current = 0;
  let request = 0;
  let startedAt;
  let textWidth = 0;
  let displaySize = 58;

  const editor = createCursorInspector(group=>{
    initialBadge.checked=editor.settings.badge.visible;
    updateGlow();
    for (const [id,values] of Object.entries({pop,glass,glow})) {
      if(group==='all'||group===(id==='pop'?'thinking':id)){
        const data=Object.fromEntries(Object.keys(id==='pop'?params.badge.pop:values).map(k=>[k,values[k]]));
        try {localStorage.setItem('cursor-typing.'+id+'.v1',JSON.stringify(data));} catch { /* session only */ }
      }
    }
    caret.setAttribute('fill',editor.settings.cursor.color);
    if(group==='all'||group==='typing'){
      input.value=editor.settings.typing.phrase;
      color.value=editor.settings.typing.baseColor;
      byId('base-stop').setAttribute('stop-color',color.value);
      rebuild();
    } else updateBadge();
  }, true);
  const {thinking:pop,glass,glow,typing}=editor.settings;
  byId('panel-typing').append(input.closest('label'),color.closest('label'));
  for(const [key,panel] of [['pop','thinking'],['exit','thinking'],['glass','glass'],['glow','glow']]){
    const button=byId('preview-'+key);
    byId('panel-'+panel).append(button);
    button.onclick=()=>{pause();render(take[key+'PreviewAt']);};
  }
  function updateGlow() {
    const { radius, inner, outer } = glow;
    // Widen the source with the blur so even a broad halo has a smooth falloff.
    for (const [layer, blur, strength] of [['inner', radius / 4, inner], ['outer', radius, outer]]) {
      const halo = byId(`${layer}-glow`);
      const width = Math.max(5, blur * 2);
      halo.setAttribute('width', width);
      halo.setAttribute('x', (5 - width) / 2);
      halo.setAttribute('opacity', radius ? strength / 100 : 0);
      halo.style.filter = radius && strength ? `blur(${blur}px)` : 'none';
    }
  }

  function render(seconds) {
    current = Math.min(take.duration, Math.max(0, seconds));
    const frame = take.at(current);
    const pose = editor.styleState(frame.pointer,t=>take.at(t).pointer,current);
    pointer.update({ ...pose, thinkingBadge: frame.badge, glass });
    if (text.textContent !== frame.text) {
      text.textContent = frame.text;
      textWidth = text.getComputedTextLength();
    }
    const end = left + textWidth;
    gradient.setAttribute('x1', Math.max(left, end - displaySize * 2.75));
    gradient.setAttribute('x2', Math.max(left + 1, end));
    caret.setAttribute('transform', `translate(${end + (textWidth ? 4 : 0)} 394)`);
    caret.setAttribute('visibility', frame.caretVisible ? 'visible' : 'hidden');
    slider.value = current;
    time.value = `${current.toFixed(2)} / ${take.duration.toFixed(2)} s`;
    slider.setAttribute('aria-valuetext', time.value);
  }

  function pause() {
    cancelAnimationFrame(request);
    request = 0;
    startedAt = undefined;
    play.textContent = '播放';
  }

  function tick(now) {
    startedAt ??= now - current * 1000;
    render((now - startedAt) / 1000);
    if (current >= take.duration && byId('loop').checked) {
      startedAt=now;
      render(0);
      request=requestAnimationFrame(tick);
    } else if (current >= take.duration) pause();
    else request = requestAnimationFrame(tick);
  }

  function start() {
    if (current >= take.duration) render(0);
    play.textContent = '暂停';
    request = requestAnimationFrame(tick);
  }

  function updateBadge() {
    const showName = initialBadge.checked && !!editor.settings.badge.label.trim();
    byId('badge-mode').textContent = showName ? 'B · 姓名框切换' : 'A · 无框弹出';
    take = window.CursorTyping.create(actions, input.value, { ...typing, initialBadge: showName, pop });
    // Allow the range to reach the final frame without rounding short of its duration.
    slider.max = Math.ceil(take.duration * 100) / 100;
    render(current);
  }

  function rebuild() {
    const phrase = typing.phrase = input.value;
    input.title='打字内容 · 当前 '+phrase+' · 0–64 个字符 · 默认 '+input.defaultValue;
    color.title='已输入文字的底色 · 当前 '+color.value+' · 默认 '+color.defaultValue;
    for (const id of ['preview-glass', 'preview-pop', 'preview-exit']) byId(id).disabled = !phrase;
    text.textContent = phrase;
    text.setAttribute('font-size', 58);
    const width = text.getComputedTextLength();
    displaySize = width > maxWidth ? 58 * maxWidth / width : 58;
    text.setAttribute('font-size', displaySize);
    text.textContent = '';
    textWidth = 0;
    updateBadge();
  }

  play.addEventListener('click', () => {
    if (request) pause();
    else start();
  });
  byId('restart').addEventListener('click', () => {
    pause();
    render(0);
    start();
  });
  input.addEventListener('input', rebuild);
  initialBadge.checked = params.badge.initialBadge;
  editor.settings.badge.visible=initialBadge.checked;
  editor.refresh('badge');
  initialBadge.addEventListener('change', ()=>{
    editor.settings.badge.visible=initialBadge.checked;
    editor.refresh('badge');
    updateBadge();
  });
  for(const [id,dir] of [['prev-frame',-1],['next-frame',1]]) {
    byId(id).onclick=()=>{pause(); render(current+dir/30);};
  }
  updateGlow();
  color.addEventListener('input',()=>{
    byId('base-stop').setAttribute('stop-color',typing.baseColor=color.value);
    color.title='已输入文字的底色 · 当前 '+color.value+' · 默认 '+color.defaultValue;
  });
  slider.addEventListener('input', () => {
    pause();
    render(slider.valueAsNumber);
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.code !== 'Space' || event.target.closest('input, button, a, select, summary')) return;
    event.preventDefault();
    if (!event.repeat) play.click();
  });

  rebuild();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) start();
})();
