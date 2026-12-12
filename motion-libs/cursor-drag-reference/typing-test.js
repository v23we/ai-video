(() => {
  const byId = id => document.getElementById(id);
  const actions = window.CursorDragReferenceActionsEngine;
  const shapes = window.CursorDragReferenceShapes;
  const pointer = shapes.createCursor(byId('pointer-layer'), { badgeContent: byId('badge-content') });
  const badgeBounds = byId('badge-bounds');
  const name = byId('badge-name');
  const thinking = byId('badge-thinking');
  const shine = byId('thinking-shine');
  const glassLabels = byId('glass-labels');
  const glassBlur = byId('glass-blur');
  const glassRefraction = byId('glass-refraction');
  const glassGrain = byId('glass-grain');
  const glassHaze = byId('glass-haze');
  const params = window.CursorTypingParams;
  const glass = { ...params.badge.glass };
  const glow = { ...params.glow };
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

  function renderLabel(node, { y, scale, opacity }) {
    node.setAttribute('transform', `translate(0 ${y}) scale(${scale})`);
    node.setAttribute('opacity', opacity);
  }

  function renderGlass(frost) {
    glassHaze.setAttribute('opacity', frost * glass.haze / 100);
    if (!frost || !(glass.blur || glass.grain)) {
      glassLabels.removeAttribute('filter');
      return;
    }
    const grain = frost * glass.grain / 100;
    glassBlur.setAttribute('stdDeviation', frost * glass.blur);
    glassRefraction.setAttribute('scale', 22 * grain);
    glassGrain.setAttribute('slope', grain);
    glassLabels.setAttribute('filter', 'url(#frosted-glass)');
  }

  function render(seconds) {
    current = Math.min(take.duration, Math.max(0, seconds));
    const frame = take.at(current);
    const { badge } = frame;
    const badgeWidth = 140 + 64 * badge.expansion;
    pointer.update({ ...frame.pointer, color: shapes.variants.blue, badgeWidth });
    badgeBounds.setAttribute('x', -badgeWidth / 2);
    badgeBounds.setAttribute('width', badgeWidth);
    renderLabel(name, badge.name);
    renderLabel(thinking, badge.thinking);
    renderGlass(badge.frost);
    // Wrap only once the highlight has cleared the entire word.
    shine.setAttribute('gradientTransform', `translate(${1.7 * badge.shine - .85} 0)`);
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
    if (current >= take.duration) pause();
    else request = requestAnimationFrame(tick);
  }

  function start() {
    if (current >= take.duration) render(0);
    play.textContent = '暂停';
    request = requestAnimationFrame(tick);
  }

  function rebuild() {
    pause();
    const phrase = input.value;
    take = window.CursorTyping.create(actions, phrase);
    byId('preview-glass').disabled = !phrase;
    text.textContent = phrase;
    text.setAttribute('font-size', 58);
    const width = text.getComputedTextLength();
    displaySize = width > maxWidth ? 58 * maxWidth / width : 58;
    text.setAttribute('font-size', displaySize);
    text.textContent = '';
    textWidth = 0;
    // Allow the range to reach the final frame without rounding short of its duration.
    slider.max = Math.ceil(take.duration * 100) / 100;
    render(0);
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

  function bindEffect(id, defaults, settings, update) {
    const storageKey = `cursor-typing.${id}.v1`;
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Storage is optional on file URLs. */ }
    function setValue(key, value) {
      const control = byId(key);
      control.value = value;
      settings[key] = control.valueAsNumber;
      const unit = key === 'blur' || key === 'radius' ? ' px' : '%';
      const display = control.value + unit;
      control.nextElementSibling.value = display;
      control.setAttribute('aria-valuetext', display);
    }
    for (const [key, value] of Object.entries(defaults)) {
      setValue(key, Number.isFinite(saved?.[key]) ? saved[key] : value);
      byId(key).addEventListener('input', event => {
        setValue(key, event.target.valueAsNumber);
        update();
      });
      byId(key).addEventListener('change', () => {
        try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* Session only. */ }
      });
    }
    byId(`preview-${id}`).addEventListener('click', () => {
      pause();
      render(take[`${id}PreviewAt`]);
    });
    byId(`reset-${id}`).addEventListener('click', () => {
      for (const [key, value] of Object.entries(defaults)) setValue(key, value);
      try { localStorage.removeItem(storageKey); } catch { /* Session only. */ }
      update();
    });
  }
  bindEffect('glass', params.badge.glass, glass, () => render(current));
  bindEffect('glow', params.glow, glow, updateGlow);
  updateGlow();
  color.addEventListener('input', () => byId('base-stop').setAttribute('stop-color', color.value));
  slider.addEventListener('input', () => {
    pause();
    render(slider.valueAsNumber);
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.code !== 'Space' || event.target.closest('input, button, a')) return;
    event.preventDefault();
    if (!event.repeat) play.click();
  });

  rebuild();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) start();
})();
