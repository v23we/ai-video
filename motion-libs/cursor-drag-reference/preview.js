(() => {
  const library = window.CursorDragReference;
  const { fps, frameCount } = library.info;
  const byId = id => document.getElementById(id);
  const pointer = library.createCursor(byId('stage'));
  const slider = byId('frame');
  const name = byId('pointer-name');
  const play = byId('play');
  const previous = byId('previous');
  const next = byId('next');
  const rate = byId('rate');
  const time = byId('time');
  const clips = byId('clip');
  const markers = byId('marker');
  const parameters = byId('parameters');
  const duration = byId('duration');
  const strength = byId('strength');
  const badgeDelay = byId('badge-delay');
  const { clips: sections } = library.actionIndex;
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
  clips.append(templatesGroup, referenceGroup);
  clips.value = 'click';

  function render(value) {
    frame = Math.max(firstFrame, Math.min(value, lastFrame));
    const integerFrame = Math.floor(frame);
    const local = template ? Math.min(frame / fps, template.duration) : frame / fps;
    const states = template ? template.at(local) : library.referenceAt(local);
    pointer.update({ ...states[0], label: name.value.trim() });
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
    if (frame >= lastFrame) pause();
    else request = requestAnimationFrame(tick);
  }

  function step(direction) {
    pause();
    render(Math.floor(frame) + direction);
  }

  function rebuildTemplate() {
    if (![duration, strength, badgeDelay].every(input => input.value !== '' && input.validity.valid)) return;
    pause();
    template = library.createAction(preset, {
      duration: duration.valueAsNumber,
      strength: strength.valueAsNumber,
      badgeDelay: badgeDelay.valueAsNumber / 1000,
    });
    firstFrame = 0;
    lastFrame = Math.ceil(template.duration * fps);
    slider.min = firstFrame;
    slider.max = lastFrame;
    render(firstFrame);
  }

  function setClip() {
    pause();
    const id = clips.value;
    const clip = sections.find(item => item.id === id);
    const isTemplate = library.actionPresets.some(item => item.id === id);
    parameters.hidden = !isTemplate;
    markers.hidden = !clip;
    markers.replaceChildren(new Option('选择动作标记', ''));
    if (isTemplate) {
      preset = library.getActionPreset(id);
      duration.value = preset.duration;
      strength.value = preset.strength ?? 1;
      badgeDelay.value = Math.round((preset.badgeDelay ?? .045) * 1000);
      rebuildTemplate();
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
  name.addEventListener('input', () => render(frame));
  clips.addEventListener('change', setClip);
  for (const input of [duration, strength, badgeDelay]) input.addEventListener('change', rebuildTemplate);
  markers.addEventListener('change', () => {
    if (markers.value === '') return;
    pause();
    render(Number(markers.value));
  });
  setClip();
})();
