(function () {
  'use strict';

  const { CURSOR, PUSH, SLIDE, PLAYER, BG, modules, categories, recipe } = StudioModules;
  const $ = id => document.getElementById(id);
  const clamp = MotionCore.clamp;
  const drafts = new Map();
  const selected = Object.fromEntries(Object.entries(modules).map(([id, module]) => [id, module.defaultKey]));
  const openGroups = new Map();
  const assist = { onion: false, path: false, bones: false };
  const fps = 60;
  let library = CURSOR;
  let graphMode = 'value';
  let graphId = '';
  let stage, stageType, layout;
  let time = 0;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let previousTick;
  let pendingFrame = 0;
  let needsConfigure = false;
  let online = false;
  let saveRequest;
  let toastTimer;

  const nav = $('navigation');
  const controls = $('controls');
  const scene = $('stage');
  const viewport = $('viewport');
  const play = $('play');
  const seek = $('seek');
  const graphPicker = document.createElement('select');
  graphPicker.className = 'graph-picker';
  graphPicker.setAttribute('aria-label', '曲线相位');
  $('curve').before(graphPicker);

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
  }

  function active() {
    const module = modules[library];
    const key = selected[library];
    const id = library + '/' + key;
    if (!drafts.has(id)) {
      const original = module.prepare(structuredClone(module.registry[key]));
      drafts.set(id, { original, params: structuredClone(original), media: null, dirty: false });
    }
    return drafts.get(id);
  }

  function at(model, path) {
    return path.split('.').reduce((object, key) => object?.[key], model);
  }

  function put(model, path, value) {
    const parts = path.split('.');
    const key = parts.pop();
    const object = parts.reduce((cursor, part) => cursor[part] ??= {}, model);
    object[key] = value;
  }

  function dirty(draft) {
    draft.dirty = draft.media !== null || JSON.stringify(draft.params) !== JSON.stringify(draft.original);
    $('draft').hidden = !draft.dirty;
    $('reset').disabled = !draft.dirty;
  }

  function edit(path, value) {
    const draft = active();
    put(draft.params, path, value);
    if (library === BG && value > 0) {
      if (path === 'grid.textureOpacity') draft.params.grid.textureUrl ||= '../assets/paper-texture.jpg';
      if (path === 'grid.dustOpacity') draft.params.grid.dustUrl ||= '../assets/film-dust.jpg';
    }
    if (library === BG && path === 'stageBg') {
      draft.params.grid.baseColor = value;
      draft.params.grid.paperGradient = 'none';
    }
    if (library === SLIDE && path === 'blendMode' && value === 'relay') {
      draft.params.overlap ||= 0.09;
      draft.params.fadePortion ||= 0.42;
    }
    dirty(draft);
    queueRender(true);
  }

  const curve = MotionCurveEditor.create({
    canvas: $('curve'),
    onChange(path, bezier) { edit(path, bezier); },
    onSeek(value) { seekTo(value); },
  });

  function renderNavigation() {
    for (const [name, ids] of categories) {
      const group = document.createElement('section');
      group.className = 'nav-group';
      const title = document.createElement('h2');
      title.textContent = name;
      const links = document.createElement('div');
      for (const id of ids) {
        const module = modules[id];
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.library = id;
        const icon = document.createElement('i');
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = module.icon;
        button.append(icon, module.title);
        button.onclick = () => switchLibrary(id);
        links.append(button);
      }
      group.append(title, links);
      nav.append(group);
    }
  }

  function option(label, value) { return new Option(label, value); }

  function formatRange(value, field) {
    const places = String(field.step).split('.')[1]?.length ?? 0;
    return Number(value).toFixed(places) + field.unit;
  }

  function renderMedia(container, draft) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm';
    fileInput.hidden = true;
    const wrap = document.createElement('div');
    wrap.className = 'media-line';
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.textContent = '替换图像或视频';
    choose.onclick = () => fileInput.click();
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.textContent = '恢复内置画面';
    const name = document.createElement('span');
    const refresh = () => {
      const p = draft.params;
      const replacement = p.mediaAsset || p.imageSrc || p.videoSrc;
      name.textContent = draft.media?.file.name || p.mediaName && replacement ||
        (replacement ? '已保存的' + (p.mediaType === 'video' || p.videoSrc ? '视频' : '图片') : '内置画面');
      clear.disabled = !draft.media && !replacement;
    };
    const releaseMedia = () => {
      if (draft.media) URL.revokeObjectURL(draft.media.url);
      draft.media = null;
    };
    clear.onclick = () => {
      releaseMedia();
      for (const field of ['mediaAsset', 'mediaType', 'mediaName', 'videoSrc', 'imageSrc']) delete draft.params[field];
      refresh();
      dirty(draft);
      queueRender(true);
    };
    fileInput.onchange = () => {
      const [file] = fileInput.files;
      fileInput.value = '';
      if (!file) return;
      const formats = new Set(fileInput.accept.split(','));
      if (!formats.has(file.type) || !file.size) {
        toast('请选择 PNG、JPEG、WebP、GIF、AVIF、MP4 或 WebM。');
        return;
      }
      releaseMedia();
      draft.media = { file, url: URL.createObjectURL(file), kind: file.type.split('/')[0] };
      refresh();
      dirty(draft);
      queueRender(true);
    };
    refresh();
    wrap.append(choose, clear, name, fileInput);
    container.append(wrap);
  }

  function renderControls() {
    const draft = active();
    const groups = modules[library].controls(draft.params);
    const groupOpen = openGroups.get(library) ?? new Map();
    openGroups.set(library, groupOpen);
    const oldScroll = controls.scrollTop;
    controls.replaceChildren();
    for (const { title, fields, open } of groups) {
      const details = document.createElement('details');
      details.className = 'control-group';
      details.open = groupOpen.get(title) ?? open;
      details.addEventListener('toggle', () => {
        if (details.isConnected) groupOpen.set(title, details.open);
      });
      const summary = document.createElement('summary');
      summary.textContent = title;
      const groupContent = document.createElement('div');
      for (const field of fields) {
        const { type, path, label } = field;
        if (type === 'media') {
          renderMedia(groupContent, draft);
          continue;
        }
        const value = at(draft.params, path);
        const row = document.createElement('label');
        row.className = 'field';
        const caption = document.createElement('span');
        caption.textContent = label;
        row.append(caption);
        if (type === 'select') {
          const select = document.createElement('select');
          field.choices.forEach(([key, text], i) => select.options.add(option(text, i)));
          select.selectedIndex = Math.max(0, field.choices.findIndex(([key]) => key === (value ?? field.choices[0][0])));
          select.onchange = () => edit(path, field.choices[select.selectedIndex][0]);
          row.append(select);
        } else {
          const input = document.createElement('input');
          input.type = type;
          input.setAttribute('aria-label', label);
          if (type === 'range') {
            const wrap = document.createElement('span');
            wrap.className = 'range-wrap';
            const output = document.createElement('output');
            for (const key of ['min', 'max', 'step']) input[key] = field[key];
            input.value = value ?? field.min;
            output.textContent = formatRange(input.valueAsNumber, field);
            input.oninput = () => {
              output.textContent = formatRange(input.valueAsNumber, field);
              edit(path, input.valueAsNumber);
            };
            wrap.append(input, output);
            row.append(wrap);
          } else {
            if (type === 'checkbox') input.checked = Boolean(value);
            else { input.value = value ?? ''; if (type === 'text') input.maxLength = 160; }
            input.oninput = () => edit(path, type === 'checkbox' ? input.checked : input.value);
            row.append(input);
          }
        }
        groupContent.append(row);
      }
      details.append(summary, groupContent);
      controls.append(details);
    }
    controls.scrollTop = oldScroll;
    dirty(draft);
  }

  function renderHeader() {
    const module = modules[library];
    const key = selected[library];
    const draft = active();
    $('module-id').textContent = library;
    $('module-title').textContent = module.title;
    $('note-label').textContent = draft.params.label || key;
    $('note-scenario').textContent = draft.params.scenario || module.usage;
    $('note-key').textContent = key;
    const picker = $('preset');
    picker.replaceChildren(...Object.entries(module.registry).map(([key, p]) => option(p.label || key, key)));
    picker.value = key;
    for (const button of nav.querySelectorAll('button')) {
      button.setAttribute('aria-current', String(button.dataset.library === library));
    }
    $('assist').hidden = library !== CURSOR;
    $('independent-cursor').hidden = library !== CURSOR;
    $('compare').hidden = library !== SLIDE && library !== PUSH;
    for (const button of $('compare').querySelectorAll('button')) {
      const id = button.dataset.library;
      button.setAttribute('aria-pressed', String(id === library && (library !== PUSH || Boolean(draft.params.transition))));
    }
  }

  function switchLibrary(id, key = selected[id], comparison = false) {
    if (id === library && key === selected[id] && layout) return;
    const previousLibrary = library;
    const previousDraft = active();
    library = id;
    selected[id] = key;
    if (!comparison || (previousLibrary === PUSH && !previousDraft.params.transition)) time = 0;
    graphId = '';
    if (id !== previousLibrary) controls.scrollTop = 0;
    renderHeader();
    renderControls();
    queueRender(true);
  }

  function updatePlay() {
    play.textContent = playing ? 'Ⅱ' : '▶';
    play.setAttribute('aria-label', playing ? '暂停' : '播放');
    play.title = (playing ? '暂停' : '播放') + ' · 空格';
  }

  function togglePlay() {
    if (!playing && time >= layout.duration) time = 0;
    playing = !playing;
    previousTick = undefined;
    updatePlay();
    queueRender();
  }

  function seekTo(value) {
    playing = false;
    previousTick = undefined;
    time = clamp(value, 0, layout?.duration ?? 3);
    updatePlay();
    queueRender();
  }

  function step(direction) {
    const frames = direction > 0 ? Math.floor(time * fps + 1e-6) : Math.ceil(time * fps - 1e-6);
    const last = Math.floor(layout.duration * fps + 1e-6);
    const next = frames + direction;
    seekTo(next < 0 ? layout.duration : next > last ? 0 : next / fps);
  }

  function resize() {
    const scale = Math.min(viewport.clientWidth / StudioStage.WIDTH, viewport.clientHeight / StudioStage.HEIGHT);
    scene.style.transform = `translate(-50%, -50%) scale(${scale})`;
    queueRender();
  }

  function configure() {
    const type = library === SLIDE ? PUSH : library;
    const draft = active();
    if (type !== stageType) {
      stage?.destroy?.();
      stage = StudioStage.create(scene, type);
      stageType = type;
    }
    layout = stage.set(draft.params, draft.media, library);
    time = Math.min(time, layout.duration);
    const pickerValues = Array.from(graphPicker.options, option => option.value);
    const trackValues = layout.tracks.map(track => track.id);
    if (pickerValues.join('|') !== trackValues.join('|')) {
      graphPicker.replaceChildren(...layout.tracks.map(track => option(track.title, track.id)));
    }
    if (!trackValues.includes(graphId)) graphId = trackValues.includes('outBezier') ? 'outBezier' : trackValues[0];
    graphPicker.value = graphId;
    graphPicker.hidden = layout.tracks.length < 2;
    seek.max = layout.duration;
  }

  function queueRender(configureStage = false) {
    if (configureStage) needsConfigure = true;
    if (!pendingFrame) pendingFrame = requestAnimationFrame(tick);
  }

  function tick(now) {
    pendingFrame = 0;
    if (needsConfigure) {
      needsConfigure = false;
      configure();
    }
    if (!layout) return;
    if (playing && previousTick !== undefined) {
      const delta = (now - previousTick) / 1000 * Number($('rate').value);
      time = (time + Math.min(delta, 0.1)) % layout.duration;
    }
    previousTick = playing ? now : undefined;
    const frame = stage.render(time, assist);
    $('stage-status').value = frame.status;
    $('timecode').value = time.toFixed(2) + ' / ' + layout.duration.toFixed(2) + ' s';
    seek.value = time;
    const track = layout.tracks.find(item => item.id === graphId);
    const graphTime = track.pingPong ? Math.min(time, layout.duration - time) : time;
    curve.draw({ ...track, key: [library, selected[library], track.id].join('/'),
      mode: graphMode, time: graphTime, sampleTime: frame.sampleTime });
    if (playing) queueRender();
  }

  async function json(url, options) {
    const response = await fetch(url, options);
    let result;
    try { result = await response.json(); } catch { throw new Error('无法连接预设保存服务。'); }
    if (!response.ok || !result.ok) throw new Error(result.error || '请求失败。');
    return result;
  }

  function connection(status) {
    online = status;
    const el = $('connection');
    el.dataset.online = String(status);
    el.textContent = status ? '预设服务已连接' : '本地预览 · 保存服务未连接';
  }

  function saveKey(id) {
    const prefix = id === CURSOR ? 'CURSOR' : id.toUpperCase().replaceAll('-', '_');
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    return prefix + '_' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function openSave() {
    const draft = active();
    saveRequest = { id: library, base: selected[library], key: saveKey(library), draft, busy: false };
    $('save-error').hidden = true;
    $('preset-name').value = '';
    $('preset-scenario').value = draft.params.scenario || '';
    $('save-dialog').showModal();
    $('preset-name').focus();
  }

  async function save(event) {
    event.preventDefault();
    const request = saveRequest;
    if (!request || request.busy) return;
    const { id, base, key, draft } = request;
    request.busy = true;
    $('confirm-save').disabled = $('cancel-save').disabled = true;
    $('save-error').hidden = true;
    const params = structuredClone(draft.params);
    params.label = $('preset-name').value.trim();
    params.scenario = $('preset-scenario').value.trim();
    try {
      if (!params.label || !params.scenario) throw new Error('请填写风格名和适用场景。');
      if (draft.media) {
        const { file } = draft.media;
        const uploaded = await json('/api/studio/player-media', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
        params.mediaAsset = uploaded.asset;
        params.mediaType = uploaded.type;
        params.mediaName = file.name;
        delete params.imageSrc;
        delete params.videoSrc;
      }
      const response = await json('/api/studio/save', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lib: id, key, preset: params }),
      });
      modules[id].registry[response.key] = response.preset;
      if (draft.media) URL.revokeObjectURL(draft.media.url);
      drafts.delete(id + '/' + base);
      connection(true);
      $('save-dialog').close();
      switchLibrary(id, response.key);
      toast('预设已保存到 ' + modules[id].title);
    } catch (err) {
      $('save-error').textContent = err.message || '无法保存预设。';
      $('save-error').hidden = false;
    } finally {
      request.busy = false;
      $('confirm-save').disabled = $('cancel-save').disabled = false;
    }
  }

  async function copyRecipe() {
    const draft = active();
    if (draft.media) {
      toast('先另存预设，让调用配方能引用屏幕媒体。');
      openSave();
      return;
    }
    const text = recipe(library, selected[library], draft.params, draft.dirty);
    try {
      await navigator.clipboard.writeText(text);
      toast('AI 调用提示词已复制');
    } catch {
      $('recipe').value = text;
      $('copy-dialog').showModal();
      $('recipe').select();
    }
  }

  renderNavigation();
  renderHeader();
  renderControls();
  updatePlay();
  new ResizeObserver(resize).observe(viewport);
  new ResizeObserver(() => queueRender()).observe($('curve'));
  queueRender(true);

  $('preset').onchange = event => switchLibrary(library, event.target.value);
  play.onclick = togglePlay;
  $('previous').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  seek.oninput = () => seekTo(seek.valueAsNumber);
  $('rate').onchange = () => { previousTick = undefined; };
  graphPicker.onchange = () => { graphId = graphPicker.value; queueRender(); };
  $('reset').onclick = () => {
    const draft = active();
    if (draft.media) URL.revokeObjectURL(draft.media.url);
    draft.media = null;
    draft.params = structuredClone(draft.original);
    renderControls();
    queueRender(true);
  };
  for (const button of document.querySelectorAll('[data-graph]')) {
    button.onclick = () => {
      graphMode = button.dataset.graph;
      for (const choice of document.querySelectorAll('[data-graph]')) {
        choice.setAttribute('aria-pressed', String(choice === button));
      }
      queueRender();
    };
  }
  for (const button of $('assist').querySelectorAll('button')) {
    button.onclick = () => {
      const id = button.dataset.assist;
      assist[id] = !assist[id];
      button.setAttribute('aria-pressed', String(assist[id]));
      queueRender();
    };
  }
  for (const button of $('compare').querySelectorAll('button')) {
    button.onclick = () => {
      const id = button.dataset.library;
      const key = id === PUSH && !modules[PUSH].registry[selected[PUSH]].transition ? modules[PUSH].defaultKey : selected[id];
      switchLibrary(id, key, true);
    };
  }
  $('save').onclick = openSave;
  $('save-form').onsubmit = save;
  $('cancel-save').onclick = () => $('save-dialog').close();
  $('save-dialog').addEventListener('cancel', event => { if (saveRequest?.busy) event.preventDefault(); });
  $('copy').onclick = copyRecipe;
  $('close-copy').onclick = () => $('copy-dialog').close();

  document.addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]') || event.defaultPrevented || !layout ||
        event.target.closest('button, input, select, textarea, canvas, summary, [contenteditable]')) return;
    if (event.code === 'Space' || event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (event.code === 'Space') togglePlay();
      else step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  const query = new URLSearchParams(location.search);
  function openRequestedAsset() {
    const id = query.get('library');
    const key = query.get('preset');
    if (Object.hasOwn(modules, id) && Object.hasOwn(modules[id].registry, key)) switchLibrary(id, key);
  }
  openRequestedAsset();
  json('/api/studio/presets?scope=libraries').then(({ presets }) => {
    for (const [id, registry] of Object.entries(presets)) {
      if (!modules[id]) continue;
      Object.assign(modules[id].registry, registry);
      for (const key of Object.keys(registry)) {
        const slot = id + '/' + key;
        if (!drafts.get(slot)?.dirty) drafts.delete(slot);
      }
    }
    renderHeader();
    renderControls();
    queueRender(true);
    connection(true);
    openRequestedAsset();
  }).catch(() => { if (!online) connection(false); });
})();
