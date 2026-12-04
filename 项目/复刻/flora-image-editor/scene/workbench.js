(function () {
  'use strict';
  const scene = window.FloraScene;
  if (!scene) return;
  const model = window.FloraAdjustmentModel;
  const { clips, duration, limits, minDuration, round, settingsFor } = model;
  const $ = (id) => document.getElementById(id);
  const toggle = $('flora-edit');
  const api = '/api/studio/flora-adjustments';
  const settingsFile = './adjustments.js';
  const online = /^https?:$/.test(location.protocol);
  const tracks = ['连接线', '图层'];

  const panel = document.createElement('div');
  panel.id = 'flora-workbench';
  panel.lang = 'zh-CN';
  panel.hidden = true;
  panel.innerHTML = `
    <aside class="flora-inspector" aria-label="Flora 动画参数">
      <header class="flora-editor-header"><h2>Flora 动画</h2><button type="button" id="flora-close" aria-label="关闭动画面板">×</button></header>
      <div class="flora-edit-modes" role="group" aria-label="编辑模式">
        <button id="flora-mode-actions" type="button" aria-pressed="true">动作</button>
        <button id="flora-mode-camera" type="button" aria-pressed="false">摄影机</button>
      </div>
      <div id="flora-action-content" class="flora-editor-content">
        <label for="flora-action">动作</label>
        <select id="flora-action"></select>
        <button id="flora-action-path" type="button" hidden>编辑光标路径</button>
        <div id="flora-fields"></div>
        <button id="flora-reset" type="button">恢复此动作</button>
      </div>
      <div id="flora-camera-content" class="flora-editor-content" hidden></div>
      <footer class="flora-editor-footer">
        <div class="flora-editor-actions"><button id="flora-save" type="button" class="flora-primary">保存到 Flora</button>
          <button id="flora-copy" type="button">复制给 AI</button></div>
        <p id="flora-status" role="status"></p>
        <textarea id="flora-ai-text" aria-label="发送给 AI 的内容" readonly hidden></textarea>
        <button id="flora-connect" type="button" hidden>连接工程文件夹</button>
        <button id="flora-download" type="button" hidden>下载设置</button>
      </footer>
    </aside>
    <section class="flora-timeline" aria-label="动画时间轴">
      <div id="flora-time-resize" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="调整时间轴高度"></div>
      <header class="flora-timeline-header">
        <div class="flora-time-left"><h2>时间轴</h2><div id="flora-camera-commands" hidden></div><div id="flora-wire-commands" hidden></div></div>
        <div class="flora-time-tools">
          <div id="flora-time-transport" hidden>
            <button id="flora-time-home" type="button" aria-label="回到开头" title="回到开头">⏮</button>
            <button id="flora-time-play" type="button" aria-label="从当前帧播放" title="从当前帧播放（空格）">▶</button>
            <button id="flora-time-mute" type="button" aria-label="切换配乐" title="切换配乐">♪</button>
          </div>
          <input id="flora-time-entry" aria-label="播放头时间" title="输入秒数，或输入分:秒:帧" value="00:00:00" spellcheck="false">
          <output id="flora-playhead-time">0.000 s</output>
          <button id="flora-time-out" type="button" aria-label="缩小时间轴" title="缩小时间轴（−）">−</button>
          <button id="flora-time-in" type="button" aria-label="放大时间轴" title="放大时间轴（+ 或 =）">+</button>
          <button id="flora-time-fit" type="button" title="显示全片（0）">全片</button>
          <button id="flora-camera-close" type="button" aria-label="关闭动画面板" hidden>×</button>
        </div>
      </header>
      <input id="flora-time-pan" type="range" step="0.001" aria-label="平移时间轴" hidden>
      <div class="flora-timeline-body">
        <div id="flora-ruler" aria-hidden="true">
          <div id="flora-time-ticks"></div>
          <div id="flora-playhead-cap"></div>
        </div>
        <div id="flora-track-scroll">
          <div class="flora-track-content">
            <div id="flora-track-lines"></div>
            <div id="flora-playhead" aria-hidden="true"></div>
          </div>
        </div>
      </div>
      <div id="flora-camera-graph-slot"></div>
      <div id="flora-camera-save-slot"></div>
    </section>`;
  document.body.append(panel);
  toggle.setAttribute('aria-controls', 'flora-workbench');

  const actionSelect = $('flora-action');
  const timelineSection = panel.querySelector('.flora-timeline');
  const inspector = panel.querySelector('.flora-inspector');
  const footer = inspector.querySelector('.flora-editor-footer');
  const fieldsPanel = $('flora-fields');
  const status = $('flora-status');
  const timeDisplay = $('flora-playhead-time');
  const timeEntry = $('flora-time-entry');
  const timePan = $('flora-time-pan');
  const playhead = $('flora-playhead');
  const playheadCap = $('flora-playhead-cap');
  const ruler = $('flora-ruler');
  const trackScroll = $('flora-track-scroll');
  const trackLines = $('flora-track-lines');
  const saveButton = $('flora-save');
  const resetButton = $('flora-reset');
  const downloadButton = $('flora-download');
  const connectButton = $('flora-connect');
  connectButton.hidden = online || typeof window.showDirectoryPicker !== 'function';
  const fieldInputs = new Map();
  const clipElements = new Map();

  let selected = clips[0];
  let draft = scene.getAdjustments();
  let disk = draft;
  let fileHandle;
  let saving = false;
  let syncTimer;
  let pendingRead = false;
  let canSaveRemotely = online;
  let gesture;
  let timelineFrame;
  let cameraMode = false;
  let cameraInspector = false;
  let graphVisible = false;
  let lastTimelineTime;
  let preferredTimeline;
  try { preferredTimeline = Number(localStorage.getItem('flora.timeline.height')) || undefined; } catch (_) {}
  const fps = model.camera.fps;
  const minTimeView = 6 / fps;
  let timelineView = { start: 0, end: duration };

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const percent = (time) => (time - timelineView.start) / (timelineView.end - timelineView.start) * 100 + '%';
  const note = (message) => { status.textContent = message; };

  function timelineHeight(value = preferredTimeline) {
    const fallback = cameraMode ? 244 : 213;
    const minimum = graphVisible ? Math.min(275, Math.max(200, Math.floor(innerHeight * 0.7))) : 145;
    const maximum = Math.max(minimum, Math.floor(Math.min(innerHeight * 0.73, innerHeight - 145)));
    const height = Math.round(clamp(value ?? fallback, minimum, maximum));
    document.body.style.setProperty('--flora-timeline', height + 'px');
    const separator = $('flora-time-resize');
    separator.setAttribute('aria-valuemin', minimum);
    separator.setAttribute('aria-valuemax', maximum);
    separator.setAttribute('aria-valuenow', Math.round(timelineSection.getBoundingClientRect().height) || height);
    scene.fit();
    return height;
  }

  function graphRoom(open) {
    graphVisible = open;
    timelineSection.classList.toggle('flora-graph-open', open);
    timelineHeight(open ? Math.max(345, preferredTimeline ?? 0) : preferredTimeline);
  }

  function timecode(time) {
    const frame = Math.round(time * fps);
    return [Math.floor(frame / fps / 60), Math.floor(frame / fps) % 60, frame % fps]
      .map((value) => String(value).padStart(2, '0')).join(':');
  }

  function updateRuler() {
    if (panel.hidden) return;
    timelineSection.style.setProperty('--flora-scrollbar-width', (trackScroll.offsetWidth - trackScroll.clientWidth) + 'px');
    const { start, end } = timelineView;
    const span = end - start;
    const width = ruler.clientWidth;
    const steps = [1, 2, 3, 5, 10, 15, 30, 60, 120, 300, 600];
    const target = span * fps * 64 / Math.max(100, width);
    const step = steps.find((count) => count >= target) || steps.at(-1);
    const first = Math.ceil(start * fps / step - 1e-7) * step;
    const ticks = [];
    for (let frame = first; frame <= end * fps + 1e-7; frame += step) {
      const tick = document.createElement('span');
      tick.style.left = percent(frame / fps);
      tick.textContent = step < fps ? timecode(frame / fps).slice(3) : frame / fps + ' s';
      ticks.push(tick);
    }
    $('flora-time-ticks').replaceChildren(...ticks);
    const pixelsPerFrame = width / (span * fps);
    timelineSection.style.setProperty('--flora-grid-step', Math.max(1, step * pixelsPerFrame) + 'px');
    timelineSection.style.setProperty('--flora-grid-offset', (first - start * fps) * pixelsPerFrame + 'px');
  }

  function setTimeView(start, span) {
    span = clamp(span, minTimeView, duration);
    start = clamp(start, 0, duration - span);
    timelineView = { start, end: start + span };
    timePan.hidden = span === duration;
    timePan.max = duration - span;
    timePan.value = start;
    $('flora-time-in').disabled = span <= minTimeView;
    $('flora-time-out').disabled = span === duration;
    $('flora-time-fit').disabled = span === duration;
    updateRuler();
    refreshTimeline();
    cameraEditor.sync(scene.getTime());
  }

  function zoomTime(factor) {
    const span = timelineView.end - timelineView.start;
    const next = clamp(span * factor, minTimeView, duration);
    if (Math.abs(next - span) < 1e-7) return;
    const time = scene.getTime();
    const position = (time - timelineView.start) / span;
    const anchor = position < 0 || position > 1 ? 0.5 : position;
    setTimeView(time - anchor * next, next);
  }

  function showTime(time) {
    if (time >= timelineView.start && time <= timelineView.end) return;
    const span = timelineView.end - timelineView.start;
    setTimeView(time - span / 2, span);
  }

  function seekTime(time) {
    const snapped = clamp(Math.round(time * fps) / fps, 0, duration);
    scene.seek(snapped);
    showTime(snapped);
  }

  const cameraEditor = window.FloraCameraWorkbench.mount({
    panel, timeline: trackLines, commands: $('flora-camera-commands'), graphSlot: $('flora-camera-graph-slot'),
    fields: $('flora-camera-content'), scene, graphRoom,
    read: () => draft, change: updateCamera, activate: () => activateCamera(),
    timeView: () => timelineView, timecode, showTime, note,
  });

  for (const clip of clips) actionSelect.add(new Option(clip.label, clip.id));
  for (const track of tracks) {
    const row = document.createElement('div');
    row.className = 'flora-track';
    row.dataset.track = track;
    const name = document.createElement('span');
    name.className = 'flora-track-name';
    name.textContent = track;
    const line = document.createElement('div');
    line.className = 'flora-track-line';
    for (const clip of clips.filter((entry) => entry.track === track)) {
      const segment = document.createElement('button');
      segment.type = 'button';
      segment.className = 'flora-segment';
      segment.dataset.clip = clip.id;
      segment.title = clip.label;
      segment.setAttribute('aria-label', clip.label);
      const left = document.createElement('span');
      const right = document.createElement('span');
      left.className = 'flora-trim flora-trim-start';
      left.dataset.trim = 'start';
      right.className = 'flora-trim flora-trim-end';
      right.dataset.trim = 'end';
      segment.append(left, right);
      segment.addEventListener('click', (event) => {
        if (event.detail === 0) clip.wire ? selectWire(clip) : selectClip(clip);
      });
      segment.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        if (clip.wire) selectWire(clip);
        else selectClip(clip);
        gesture = {
          clip, pointerId: event.pointerId, x: event.clientX,
          trim: event.target.dataset.trim,
          original: settingsFor(clip, draft),
          width: line.getBoundingClientRect().width,
          span: timelineView.end - timelineView.start,
        };
        segment.setPointerCapture(event.pointerId);
      });
      segment.addEventListener('pointermove', (event) => {
        if (gesture?.pointerId !== event.pointerId || !gesture.width) return;
        const { original, trim, x, width, span } = gesture;
        const delta = (event.clientX - x) / width * span;
        if (Math.abs(event.clientX - x) < 2 && !gesture.moved) return;
        gesture.moved = true;
        const { left: min, right: max } = limits(clip);
        const end = round(original.start + original.duration);
        if (trim === 'start') {
          const start = round(clamp(original.start + delta, min, end - minDuration));
          updateClip(clip, { start, duration: round(end - start) });
        } else if (trim === 'end') {
          updateClip(clip, { duration: round(clamp(original.duration + delta, minDuration, max - original.start)) });
        } else {
          updateClip(clip, { start: round(clamp(original.start + delta, min, max - original.duration)) });
        }
      });
      for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        segment.addEventListener(eventName, (event) => {
          if (gesture?.pointerId === event.pointerId) gesture = null;
        });
      }
      line.append(segment);
      clipElements.set(clip.id, segment);
    }
    line.addEventListener('click', (event) => {
      if (event.target !== line) return;
      const rect = line.getBoundingClientRect();
      seekTime(timelineView.start + clamp((event.clientX - rect.left) / rect.width, 0, 1) * (timelineView.end - timelineView.start));
    });
    row.append(name, line);
    trackLines.append(row);
  }

  const wireEditor = window.FloraWireWorkbench.mount({
    commands: $('flora-wire-commands'), timeline: trackLines, cameraEditor, scene, getDraft: () => draft,
    change: updateClip, timeView: () => timelineView, showTime, pick: selectWire, exit: activateCamera, note,
  });

  function activateCamera() {
    wireEditor.close();
    showCamera(true);
  }

  function selectWire(clip) {
    if (wireEditor.active === clip && cameraMode) return;
    selected = clip;
    actionSelect.value = clip.id;
    fieldInputs.clear();
    if (!cameraMode) showCamera(true);
    wireEditor.open(clip);
    refreshTimeline();
  }

  function field(key, definition) {
    const row = document.createElement('div');
    row.className = 'flora-field';
    const label = document.createElement('label');
    label.htmlFor = 'flora-field-' + key;
    label.textContent = definition.label;
    let input;
    if (definition.options) {
      input = document.createElement('select');
      for (const [value, text] of definition.options) input.add(new Option(text, value));
    } else {
      input = document.createElement('input');
      input.type = 'number';
      input.step = String(definition.step);
      if (definition.min !== undefined) input.min = String(definition.min);
      if (definition.max !== undefined) input.max = String(definition.max);
    }
    input.id = label.htmlFor;
    input.addEventListener('change', () => {
      if (input.value !== '') updateClip(selected, { [key]: definition.options ? input.value : Number(input.value) });
      input.value = settingsFor(selected, draft)[key];
    });
    row.append(label, input);

    let slider;
    if (definition.min !== undefined && definition.max !== undefined) {
      slider = document.createElement('input');
      slider.type = 'range';
      slider.min = input.min;
      slider.max = input.max;
      slider.step = input.step;
      slider.setAttribute('aria-label', definition.label + '滑杆');
      slider.addEventListener('input', () => updateClip(selected, { [key]: Number(slider.value) }));
      row.classList.add('flora-field-slider');
      row.append(slider);
    }
    fieldInputs.set(key, { input, slider });
    return row;
  }

  function buildFields() {
    fieldInputs.clear();
    fieldsPanel.replaceChildren(
      field('start', { label: '开始（秒）', step: 0.01 }),
      field('duration', { label: '持续（秒）', step: 0.01 }),
      ...Object.entries(selected.fields).map(([key, definition]) => field(key, definition)),
    );
    refreshFields();
  }

  function refreshFields() {
    const { left, right } = limits(selected);
    const settings = settingsFor(selected, draft);
    const start = fieldInputs.get('start')?.input;
    const length = fieldInputs.get('duration')?.input;
    if (start) { start.min = String(left); start.max = String(round(right - settings.duration)); }
    if (length) { length.min = String(minDuration); length.max = String(round(right - settings.start)); }
    for (const [key, { input, slider }] of fieldInputs) {
      if (input !== document.activeElement || input.type !== 'number') input.value = settings[key];
      if (slider) slider.value = settings[key];
    }
  }

  function refreshTimeline() {
    for (const clip of clips) {
      const { start, duration: length } = settingsFor(clip, draft);
      const button = clipElements.get(clip.id);
      const end = start + length;
      button.hidden = end <= timelineView.start || start >= timelineView.end;
      button.style.left = percent(Math.max(start, timelineView.start));
      button.style.width = Math.max(0, (Math.min(end, timelineView.end) - Math.max(start, timelineView.start)) / (timelineView.end - timelineView.start)) * 100 + '%';
      button.setAttribute('aria-pressed', String(selected === clip));
      button.title = `${clip.label} · ${start.toFixed(2)}s · ${length.toFixed(2)}s`;
    }
    const dirty = !same(disk, draft);
    saveButton.disabled = saving || !dirty;
    resetButton.disabled = !draft[selected.id];
  }

  function selectClip(clip) {
    wireEditor.close();
    showCamera(false);
    const changed = selected !== clip;
    selected = clip;
    actionSelect.value = clip.id;
    $('flora-action-path').hidden = !clip.wire;
    if (changed || !fieldInputs.size) buildFields();
    refreshTimeline();
    const { start, duration: length } = settingsFor(clip, draft);
    if (scene.getTime() < start || scene.getTime() > start + length) seekTime(start + length / 2);
  }

  function setDraft(next) {
    next = model.normalize(next);
    if (!same(next, draft)) {
      scene.applyAdjustments(next);
      draft = next;
    }
    // Keep number input focus during typing but update it after a committed edit.
    refreshFields();
    refreshTimeline();
    cameraEditor.sync(scene.getTime());
  }

  function updateClip(clip, patch) {
    try {
      setDraft({ ...draft, [clip.id]: { ...draft[clip.id], ...patch } });
      note(same(disk, draft) ? '与已保存设置一致' : '有未保存的改动');
      return true;
    } catch (error) {
      note(error.message);
      return false;
    }
  }

  function updateCamera(camera) {
    try {
      setDraft({ ...draft, camera });
      note(same(disk, draft) ? '与已保存设置一致' : '有未保存的改动');
      return true;
    } catch (error) {
      note(error.message);
      return false;
    }
  }

  function mergeDisk(incoming) {
    if (same(disk, incoming)) return false;
    const merged = {};
    let conflict = false;
    function mergeFields(base, local, external, names) {
      const fields = {};
      for (const key of names) {
        const changed = !same(local[key], base[key]);
        if (changed && !same(external[key], base[key]) && !same(local[key], external[key])) conflict = true;
        fields[key] = changed ? local[key] : external[key];
      }
      return fields;
    }
    for (const clip of clips) {
      const base = settingsFor(clip, disk);
      const local = settingsFor(clip, draft);
      const external = settingsFor(clip, incoming);
      const fields = mergeFields(base, local, external, Object.keys(base));
      try {
        Object.assign(merged, model.normalize({ [clip.id]: fields }));
      } catch (_) {
        if (draft[clip.id]) merged[clip.id] = draft[clip.id];
        conflict = true;
      }
    }
    function mergeCamera(base, local, external) {
      if (same(local, base)) return external;
      if (same(external, base) || same(external, local)) return local;
      const objects = [base, local, external].every((value) => value === undefined || (value && typeof value === 'object' && !Array.isArray(value)));
      if (objects && local && external) {
        const result = {};
        for (const key of new Set([...Object.keys(base || {}), ...Object.keys(local), ...Object.keys(external)])) {
          const value = mergeCamera(base?.[key], local[key], external[key]);
          if (value !== undefined) result[key] = value;
        }
        return result;
      }
      conflict = true;
      return local;
    }
    try {
      merged.camera = model.camera.normalize(mergeCamera(disk.camera, draft.camera, incoming.camera) || {});
    } catch (_) {
      conflict = true;
      merged.camera = draft.camera || {};
    }
    if (!same(disk.camera, incoming.camera)) cameraEditor.clearHistory();
    disk = incoming;
    setDraft(merged);
    note(conflict ? '磁盘上有改动。相同参数暂时保留手动值。' : '已读取磁盘上的新调整');
    return true;
  }

  async function readCurrentFile() {
    if (fileHandle) return model.parse(await (await fileHandle.getFile()).text());
    if (!online) return null;
    const res = await fetch(settingsFile, { cache: 'no-store' });
    if (!res.ok) throw new Error('读不到 Flora 的设置文件。');
    return model.parse(await res.text());
  }

  async function pullChanges() {
    if (saving || pendingRead) return;
    pendingRead = true;
    try {
      const details = await readCurrentFile();
      if (details && !saving) mergeDisk(details);
    } catch (_) {
      // Transient or incomplete edits can be read successfully on the next poll.
    } finally {
      pendingRead = false;
    }
  }

  async function selectProjectFile() {
    const directory = await window.showDirectoryPicker({ mode: 'readwrite', id: 'flora-workbench' });
    const sceneDirectory = await directory.getDirectoryHandle('scene');
    const handle = await sceneDirectory.getFileHandle('adjustments.js');
    model.parse(await (await handle.getFile()).text());
    return handle;
  }

  function offerLocalSave() {
    canSaveRemotely = false;
    connectButton.hidden = typeof window.showDirectoryPicker !== 'function';
    downloadButton.hidden = false;
    note(connectButton.hidden ? '本地服务待重启。也可以在 Chrome 连接工程文件夹。'
      : '可以连接工程文件夹，或重启本地服务后直接保存。');
  }

  async function probeSaveRoute() {
    try {
      const response = await fetch(api, { cache: 'no-store' });
      if (!fileHandle && (response.status === 404 || response.status === 405)) offerLocalSave();
    } catch (_) {
      // The next save attempt can retry a transient connection failure.
    }
  }

  async function saveDraft() {
    if (saving || same(disk, draft)) return;
    saving = true;
    refreshTimeline();
    try {
      const snapshot = draft;
      if (canSaveRemotely && !fileHandle) {
        const response = await fetch(api, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ base: disk, next: snapshot }),
        });
        if (response.status === 409) {
          const data = await response.json();
          mergeDisk(data.current);
          return;
        }
        if (response.ok) {
          disk = snapshot;
          note(same(disk, draft) ? '已保存到 Flora' : '已保存。还有新的改动。');
          return;
        }
        if (response.status !== 404 && response.status !== 405) {
          const data = await response.json();
          throw new Error(data.error || '保存失败。');
        }
        offerLocalSave();
        return;
      }
      if (!fileHandle) {
        if (typeof window.showDirectoryPicker !== 'function') {
          note('当前浏览器无法写入工程。可以下载设置文件。');
          downloadButton.hidden = false;
          return;
        }
        note('请选择 flora-image-editor 工程文件夹。');
        try {
          fileHandle = await selectProjectFile();
          connectButton.hidden = true;
          syncTimer ||= setInterval(pullChanges, 1500);
        } catch (error) {
          if (error.name === 'AbortError') { note('已取消选择。'); return; }
          note('请用 Chrome 选择 flora-image-editor 文件夹，或下载设置文件。');
          downloadButton.hidden = false;
          return;
        }
      }
      const onDisk = await readCurrentFile();
      if (mergeDisk(onDisk)) { note(status.textContent + ' 确认后可以再保存。'); return; }
      const writable = await fileHandle.createWritable();
      try {
        await writable.write(model.serialize(snapshot));
        await writable.close();
      } catch (error) {
        await writable.abort().catch(() => {});
        throw error;
      }
      disk = snapshot;
      note(same(disk, draft) ? '已保存到 Flora' : '已保存。还有新的改动。');
    } catch (error) {
      note('保存失败。' + error.message);
    } finally {
      saving = false;
      refreshTimeline();
    }
  }

  function tickTimeline() {
    if (panel.hidden) return;
    const time = scene.getTime();
    if (time !== lastTimelineTime) {
      lastTimelineTime = time;
      showTime(time);
    }
    const portion = (time - timelineView.start) / (timelineView.end - timelineView.start);
    const offscreen = portion < -1e-7 || portion > 1 + 1e-7;
    playhead.hidden = offscreen;
    playheadCap.hidden = offscreen;
    timelineSection.style.setProperty('--flora-playhead-position', clamp(portion, 0, 1));
    timeDisplay.value = time.toFixed(3) + ' s';
    const playing = scene.isPlaying();
    const play = $('flora-time-play');
    const playLabel = playing ? '暂停' : '从当前帧播放';
    if (play.getAttribute('aria-label') !== playLabel) {
      play.textContent = playing ? 'Ⅱ' : '▶';
      play.setAttribute('aria-label', playLabel);
      play.title = playLabel + '（空格）';
    }
    if (document.activeElement !== timeEntry) timeEntry.value = timecode(time);
    cameraEditor.sync(time);
    wireEditor.sync();
    timelineFrame = requestAnimationFrame(tickTimeline);
  }

  function showCamera(on) {
    if (on === cameraMode) return;
    cameraMode = on;
    $('flora-mode-camera').setAttribute('aria-pressed', String(on));
    $('flora-mode-actions').setAttribute('aria-pressed', String(!on));
    $('flora-action-content').hidden = on;
    document.body.classList.toggle('flora-camera-mode', on && !panel.hidden);
    document.body.classList.toggle('flora-camera-properties', on && cameraInspector && !panel.hidden);
    $('flora-time-transport').hidden = !on;
    $('flora-camera-close').hidden = !on;
    (on ? $('flora-camera-save-slot') : inspector).append(footer);
    cameraEditor.setVisible(on);
    timelineHeight();
  }

  function open(on) {
    if (panel.hidden === !on) return;
    panel.hidden = !on;
    toggle.setAttribute('aria-expanded', String(on));
    document.body.classList.toggle('flora-editing', on);
    document.body.classList.toggle('flora-camera-mode', on && cameraMode);
    document.body.classList.toggle('flora-camera-properties', on && cameraMode && cameraInspector);
    timelineHeight();
    if (on) {
      if (cameraMode) cameraEditor.sync(scene.getTime(), true);
      else selectClip(selected);
      setTimeView(timelineView.start, timelineView.end - timelineView.start);
      tickTimeline();
      if (online || fileHandle) {
        pullChanges();
        syncTimer ||= setInterval(pullChanges, 1500);
      }
    } else {
      cancelAnimationFrame(timelineFrame);
      clearInterval(syncTimer);
      syncTimer = null;
    }
  }

  actionSelect.addEventListener('change', () => selectClip(model.byId.get(actionSelect.value)));
  $('flora-mode-actions').addEventListener('click', () => selectClip(selected));
  $('flora-mode-camera').addEventListener('click', activateCamera);
  $('flora-camera-back').addEventListener('click', () => selectClip(selected));
  $('flora-action-path').addEventListener('click', () => selectWire(selected));
  $('flora-camera-close').addEventListener('click', () => { open(false); toggle.focus(); });
  $('flora-camera-options').addEventListener('click', (event) => {
    cameraInspector = !cameraInspector;
    event.currentTarget.setAttribute('aria-pressed', String(cameraInspector));
    document.body.classList.toggle('flora-camera-properties', cameraInspector);
    scene.fit();
  });
  $('flora-time-home').addEventListener('click', () => seekTime(0));
  $('flora-time-play').addEventListener('click', scene.togglePlay);
  $('flora-time-mute').addEventListener('click', (event) => {
    $('hud-mute').click();
    const muted = $('bg-audio').muted;
    event.currentTarget.setAttribute('aria-pressed', String(muted));
    event.currentTarget.textContent = muted ? '♪̸' : '♪';
  });
  $('flora-time-in').addEventListener('click', () => zoomTime(0.5));
  $('flora-time-out').addEventListener('click', () => zoomTime(2));
  $('flora-time-fit').addEventListener('click', () => setTimeView(0, duration));
  timePan.min = 0;
  timePan.addEventListener('input', () => setTimeView(Number(timePan.value), timelineView.end - timelineView.start));
  timeEntry.addEventListener('change', () => {
    const text = timeEntry.value.trim();
    let time;
    if (/^\d+(\.\d+)?$/.test(text)) time = Number(text);
    else if (/^\d+:\d{1,2}:\d{1,2}$/.test(text)) {
      const [minutes, seconds, frames] = text.split(':').map(Number);
      if (seconds < 60 && frames < fps) time = minutes * 60 + seconds + frames / fps;
    }
    if (time !== undefined) seekTime(time);
    timeEntry.value = timecode(scene.getTime());
  });
  timeEntry.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') timeEntry.blur();
  });
  ruler.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const rect = ruler.getBoundingClientRect();
    const { start, end } = timelineView;
    const scrub = (e) => seekTime(start + clamp((e.clientX - rect.left) / rect.width, 0, 1) * (end - start));
    ruler.setPointerCapture(event.pointerId);
    ruler.addEventListener('pointermove', scrub);
    ruler.addEventListener('lostpointercapture', () => ruler.removeEventListener('pointermove', scrub), { once: true });
    scrub(event);
  });
  const separator = $('flora-time-resize');
  function rememberHeight(height) {
    preferredTimeline = timelineHeight(height);
    try { localStorage.setItem('flora.timeline.height', String(preferredTimeline)); } catch (_) {}
  }
  separator.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const y = event.clientY;
    const height = timelineSection.getBoundingClientRect().height;
    let nextHeight;
    let frame;
    const resize = (event) => {
      nextHeight = height + y - event.clientY;
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        timelineHeight(nextHeight);
      });
    };
    separator.setPointerCapture(event.pointerId);
    separator.addEventListener('pointermove', resize);
    separator.addEventListener('lostpointercapture', () => {
      separator.removeEventListener('pointermove', resize);
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (nextHeight !== undefined) rememberHeight(nextHeight);
    }, { once: true });
  });
  separator.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const height = timelineSection.getBoundingClientRect().height;
    rememberHeight(height + (event.key === 'ArrowUp' ? 16 : -16));
  });
  window.addEventListener('resize', () => { timelineHeight(); updateRuler(); });
  new ResizeObserver(updateRuler).observe(trackScroll);
  toggle.addEventListener('click', () => open(panel.hidden));
  $('flora-close').addEventListener('click', () => { open(false); toggle.focus(); });
  resetButton.addEventListener('click', () => {
    const next = { ...draft };
    delete next[selected.id];
    setDraft(next);
    note('已恢复此动作的原始设置');
  });
  saveButton.addEventListener('click', saveDraft);
  connectButton.addEventListener('click', async () => {
    try {
      note('请选择 flora-image-editor 工程文件夹。');
      fileHandle = await selectProjectFile();
      connectButton.hidden = true;
      note('已连接工程文件夹。');
      pullChanges();
      syncTimer ||= setInterval(pullChanges, 1500);
    } catch (error) {
      note(error.name === 'AbortError' ? '已取消选择。' : '请选择包含 scene 的 flora-image-editor 工程文件夹。');
    }
  });
  downloadButton.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([model.serialize(draft)], { type: 'text/javascript;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'adjustments.js';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    note('请将下载的 adjustments.js 放入 Flora 的 scene 文件夹。');
  });
  $('flora-copy').addEventListener('click', async () => {
    const instruction = wireEditor.active ? wireEditor.instruction() : cameraMode ? cameraEditor.instruction() : `帮我调整 Flora 里的「${selected.label}」动作（${selected.id}）。\n` +
      '编辑「项目/复刻/flora-image-editor/scene/adjustments.js」。' +
      '参数范围见 adjustment-model.js。保留其他动作，当前面板参数如下。\n' +
      JSON.stringify(settingsFor(selected, draft), null, 2) + '\n我想调整：';
    try {
      await navigator.clipboard.writeText(instruction);
      note('已复制。发到 Codex，并告诉它想怎么改。');
    } catch (_) {
      const text = $('flora-ai-text');
      text.hidden = false;
      text.value = instruction;
      text.select();
      note('复制这段到 Codex，并告诉它想怎么改。');
    }
  });

  $('viewport').addEventListener('click', (event) => {
    if (panel.hidden || cameraMode) return;
    const byWire = event.target.closest('[data-flora-clip]');
    const clip = byWire ? model.byId.get(byWire.dataset.floraClip) : clips.find((entry) =>
      event.target.closest(entry.target) && scene.getTime() >= entry.window[0] && scene.getTime() < entry.window[1]);
    if (clip?.wire) selectWire(clip);
    else if (clip) selectClip(clip);
  });

  window.addEventListener('keydown', (event) => {
    if (panel.hidden) return;
    const typing = event.target?.closest?.('input, textarea, select, [contenteditable]');
    if (!event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.altKey && !typing) {
      const zoomIn = event.key === '+' || event.key === '=' || event.code === 'NumpadAdd';
      const zoomOut = event.key === '-' || event.key === '−' || event.code === 'NumpadSubtract';
      if (zoomIn || zoomOut || event.key === '0') {
        event.preventDefault();
        if (zoomIn || zoomOut) zoomTime(zoomIn ? 0.5 : 2);
        else setTimeView(0, duration);
        return;
      }
    }
    if (event.code === 'Space' && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.altKey && !typing) {
      event.preventDefault();
      if (!event.repeat) scene.togglePlay();
    }
    if (event.key === 'Escape') { open(false); toggle.focus(); }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      saveDraft();
    }
  });

  if (online) probeSaveRoute();
  const params = new URLSearchParams(location.search);
  if (params.get('edit') === '1') open(true);
  if (params.get('camera') === '1') {
    open(true);
    cameraEditor.select('position', 'a-poster', false);
  }
  const linkedWire = model.byId.get(params.get('wire'));
  if (linkedWire?.wire) {
    open(true);
    selectWire(linkedWire);
  }
})();
