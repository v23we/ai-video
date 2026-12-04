import { clamp, EDIT_FORMAT, readEdits, readManifest } from './project-format.mjs';
import { builtIns, builtInUrl, readBuiltIn, stageFolder, dropStage, createChannel, importedData } from './project-loader.mjs';

const byId = id => document.getElementById(id);
const selector = byId('project-select');
const frame = byId('project-iframe');
const wrapper = byId('project-frame-wrapper');
const stage = byId('viewport-stage');
const playButton = byId('btn-play');
const eventSelect = byId('event-select');
const curvePoints = ['p1x', 'p1y', 'p2x', 'p2y'].map(key => byId('input-' + key));
const defaultCurve = [0.70, 0, 0.32, 1];
const enterBase = { s0: 0.55, dy: 0.45, blur: 0.2, settle: 45, origin: '50% 80%', hz: 3.2, zeta: 0.45, zetaBack: 0.25 };
const enterFields = { s0: 'enter-s0', dy: 'enter-dy', blur: 'enter-blur', settle: 'enter-settle',
  hz: 'spring-hz', zeta: 'spring-zeta', zetaBack: 'spring-zetaback' };

const projects = new Map(builtIns.map(p => [p.id, p]));
let project;
let source;
let channel;
let edits;
let enter = { ...enterBase };
let selected;
let time = 0;
let playing = false;
let playback = 0;
let loading = false;
let loadVersion = 0;
let currentRender;
let queuedFrame;
let shownTime = -1;
let mode = 'project';
let toastTimer;

const fps = () => edits?.fps ?? source?.fps ?? 30;
const duration = () => edits?.durationSeconds ?? source?.duration ?? 1;
const frameCount = () => Math.max(1, Math.ceil(duration() * fps() - 1e-8));
const sourcePerSecond = () => source.fps * source.duration / duration();
const clip = () => source?.clips.find(item => item.id === selected);
const fresh = id => readEdits({ format: EDIT_FORMAT, projectId: id }, id);
const storageKey = id => `motion-workbench:edits:${id}`;

function saved(id) {
  try { return readEdits(JSON.parse(localStorage.getItem(storageKey(id))), id); }
  catch { return fresh(id); }
}

function save() {
  try { localStorage.setItem(storageKey(project.id), JSON.stringify(edits)); }
  catch { toast('浏览器存储不可用，请下载调整 JSON。'); }
  byId('full-export-code').textContent = JSON.stringify(edits, null, 2);
}

function toast(message) {
  const node = byId('toast-notice');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 3400);
}

function showPane(name) {
  document.querySelectorAll('.inspector-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.pane === name));
  document.querySelectorAll('.inspector-pane').forEach(pane => pane.classList.toggle('active', pane.id === `pane-${name}`));
  if (name === 'curve') curveEditor.resize();
  if (name === 'spring') springEditor.resize();
}

const sandbox = new MotionSandbox(byId('sandbox-view-container'), { fps: 30, enterParams: enter });
const curveEditor = new CurveEditor(byId('curve-canvas'), {
  onChange(data) {
    [...data.p1, ...data.p2].forEach((value, i) => { curvePoints[i].value = Number(value.toFixed(3)); });
    byId('curve-code-box').textContent = `${data.css}\n${data.js}`;
    sandbox.setExitEase(t => curveEditor.evaluate(t));
    document.querySelectorAll('#curve-presets-grid button').forEach(button => {
      button.classList.toggle('active', [...data.p1, ...data.p2].join(',') === `${button.dataset.p1},${button.dataset.p2}`);
    });
  }
});
const springEditor = new SpringEditor(byId('spring-canvas'), enter);
const timeline = new TimelineUI(byId('timeline-panel'), {
  onSeek(t) { pause(); seek(t); },
  onSelect(item, type) {
    pause();
    if (type === 'clip') chooseEvent(item.id, true);
    seek(item.start);
  },
  onEdit(item, trim, delta) {
    if (loading || !source) return;
    pause();
    chooseEvent(item.id, true);
    const frames = Math.round(delta * sourcePerSecond());
    if (frames) editTiming(trim, (trim ? item.durationFrames : item.startFrame) + frames);
  }
});

function fitPreview() {
  if (!project) return;
  const fixed = byId('view-zoom-select').value;
  const availableW = (stage.clientWidth - 32) / (mode === 'split' ? 2 : 1);
  const availableH = stage.clientHeight - 32;
  const nativeWidth = project.width;
  const nativeHeight = project.height;
  const renderScale = project.id === '01-split-desktop' ? Math.min(1, 960 / nativeWidth) : 1;
  const factor = fixed === 'fit' ? Math.min(availableW / nativeWidth, availableH / nativeHeight) : Number(fixed);
  if (factor <= 0) return;
  wrapper.style.width = `${Math.round(nativeWidth * factor)}px`;
  wrapper.style.height = `${Math.round(nativeHeight * factor)}px`;
  frame.style.width = `${Math.round(nativeWidth * renderScale)}px`;
  frame.style.height = `${Math.round(nativeHeight * renderScale)}px`;
  frame.style.transform = `scale(${factor / renderScale})`;
}

function setMode(next) {
  mode = next;
  ['project', 'sandbox', 'split'].forEach(key => byId(`tab-mode-${key}`).classList.toggle('active', key === next));
  wrapper.hidden = next === 'sandbox';
  const box = byId('sandbox-view-container');
  box.classList.toggle('active', next !== 'project');
  box.style.display = next === 'project' ? 'none' : 'flex';
  if (next !== 'project') sandbox.triggerEnter();
  fitPreview();
}

function timecode(t) {
  const cs = Math.floor(t * 100 + 1e-7);
  return `${String(Math.floor(cs / 6000)).padStart(2, '0')}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

function showFrame(t, force = false) {
  if (!source || loading) return;
  const f = Math.min(frameCount() - 1, Math.round(t * fps()));
  const nativeTime = f / fps() / duration() * source.duration;
  if (!currentRender && nativeTime === shownTime && !force) return;
  queuedFrame = { nativeTime, adapter: source };
  pumpFrame();
}

async function pumpFrame() {
  if (currentRender || !queuedFrame || loading) return;
  const task = queuedFrame;
  queuedFrame = undefined;
  currentRender = task;
  try {
    await task.adapter.seek(task.nativeTime);
    if (task.adapter === source) shownTime = task.nativeTime;
  } catch (error) {
    if (task.adapter === source && !loading) { pause(); toast(error.message); }
  } finally {
    if (currentRender === task) currentRender = undefined;
    if (queuedFrame?.nativeTime === shownTime && queuedFrame?.adapter === source) queuedFrame = undefined;
    if (queuedFrame?.adapter === source) pumpFrame();
  }
}

function seek(value, snap = true, force = false) {
  if (!source) return;
  const t = clamp(value, 0, duration());
  time = snap && t < duration() - 1e-8 ? Math.min(duration(), Math.round(t * fps()) / fps()) : t;
  const f = Math.min(frameCount() - 1, Math.floor(time * fps() + 1e-8));
  byId('time-display').textContent = timecode(time);
  byId('frame-display').textContent = `${f} / ${frameCount()} 帧`;
  const nativeTime = time / duration() * source.duration;
  const bar = source.bars.findLast(marker => marker.start <= nativeTime);
  byId('bar-display').textContent = bar?.label ?? '—';
  timeline.setTime(time);
  showFrame(f / fps(), force);
}

function pause() {
  playing = false;
  cancelAnimationFrame(playback);
  playButton.textContent = '播放';
  playButton.classList.remove('playing');
}

function togglePlay() {
  if (!source || loading) return;
  if (playing) return pause();
  const range = timeline.loop;
  if (time >= duration() || range.enabled && (time < range.in || time >= range.out)) seek(range.enabled ? range.in : 0);
  let last = performance.now();
  playing = true;
  playButton.textContent = '暂停';
  playButton.classList.add('playing');
  function tick(now) {
    const next = time + (now - last) / 1000 * Number(byId('speed-select').value);
    last = now;
    const loop = timeline.loop;
    if (loop.enabled && next >= loop.out) seek(loop.in + (next - loop.in) % (loop.out - loop.in), false);
    else if (next >= duration()) { seek(duration()); return pause(); }
    else seek(next, false);
    playback = requestAnimationFrame(tick);
  }
  playback = requestAnimationFrame(tick);
}

function step(delta) {
  pause();
  seek((Math.min(frameCount() - 1, Math.floor(time * fps() + 1e-8)) + delta) / fps());
}

function jumpShot(direction) {
  if (!source) return;
  pause();
  const scale = duration() / source.duration;
  const current = time / scale;
  const threshold = 0.55 / fps() / scale;
  const shot = direction > 0 ? source.shots.find(s => s.start > current + threshold) :
    source.shots.findLast(s => s.start < current - threshold);
  seek(shot ? shot.start * scale : direction < 0 ? 0 : time);
}

function drawTracks() {
  const ratio = duration() / source.duration;
  const timing = [{ label: '镜头', type: 'shot', items: source.shots.map(s => ({
    ...s, label: s.label ?? s.id, start: s.start * ratio, end: s.end * ratio
  })) }];
  if (source.bars.length) timing.unshift({ label: '节拍 / 标记', type: 'beat', items: source.bars.map(b => ({
    ...b, start: b.start * ratio, end: b.start * ratio
  })) });
  const tracks = new Map();
  for (const item of source.clips) {
    const entries = tracks.get(item.track) ?? [];
    const start = item.startFrame / source.fps * ratio;
    entries.push({ ...item, start, end: start + item.durationFrames / source.fps * ratio });
    tracks.set(item.track, entries);
  }
  for (const [label, items] of tracks) {
    const rows = [];
    for (const item of items.sort((a, b) => a.start - b.start)) {
      let row = rows.find(r => r.end <= item.start);
      if (!row) { row = { end: 0, items: [] }; rows.push(row); }
      row.items.push(item);
      row.end = Math.max(item.start + 0.08, item.end);
    }
    rows.forEach((row, i) => timing.push({ label: i ? `${label} ${i + 1}` : label, type: 'clip', items: row.items }));
  }
  timeline.setData({ duration: duration(), fps: fps(), groups: timing, selected });
}

function refreshSummary() {
  if (!source) return;
  byId('project-duration').value = Number(duration().toFixed(4));
  byId('project-frames').value = frameCount();
  byId('fps-select').value = fps();
  byId('project-details').textContent = `${source.width} × ${source.height} · 源 ${source.fps} FPS · ${source.duration.toFixed(3)} 秒`;
  const editableCount = source.clips.filter(item => item.timing).length;
  byId('project-status').textContent = `${source.title} · ${source.shots.length} 个镜头 · ${source.clips.length} 个事件${editableCount ? '' : ' · 事件只读，可调整合成时长及帧率'}`;
  byId('btn-download-tune').hidden = !source.tune;
  byId('btn-apply-spring-to-project').disabled = !source.tune;
  byId('btn-apply-enter-to-project').disabled = !source.tune;
}

function fillEventSelect() {
  eventSelect.replaceChildren();
  if (!source.clips.length) eventSelect.append(new Option('没有动效事件', ''));
  for (const item of [...source.clips].sort((a, b) => a.startFrame - b.startFrame)) {
    eventSelect.append(new Option(`${item.label} · ${item.startFrame.toFixed(item.timing ? 0 : 1)}f`, item.id));
  }
}

function chooseEvent(id, switchTab = false) {
  if (!source) return;
  selected = source.clips.some(c => c.id === id) ? id : source.clips[0]?.id;
  if (selected) eventSelect.value = selected;
  timeline.select(selected);
  const item = clip();
  const start = byId('event-start');
  const length = byId('event-duration');
  start.value = item ? Number(item.startFrame.toFixed(item.timing ? 0 : 2)) : '';
  length.value = item ? Number(item.durationFrames.toFixed(item.timing ? 0 : 2)) : '';
  start.disabled = !item?.timing;
  length.disabled = !item?.canDuration;
  byId('btn-jump-event').disabled = !item;
  byId('btn-preview-event').disabled = !item?.durationFrames;
  byId('btn-preview-curve-event').disabled = !item?.durationFrames;
  byId('btn-event-curve').disabled = !item?.canCurve && !item?.bezier;
  byId('btn-reset-event').disabled = !edits.events[selected];
  const outputStart = item ? item.startFrame / sourcePerSecond() : 0;
  byId('event-details').textContent = item ? [
    item.id, item.track, `合成 ${outputStart.toFixed(3)} 秒 · ${Math.round(outputStart * fps())}f`,
    item.ref ? `依赖 ${item.ref} / ${({ start: '开始', end: '结束', arrive: '到位', peak: '速度峰值' })[item.at] ?? '开始'} ${item.offset >= 0 ? '+' : ''}${item.offset}f` : '',
    item.timing ? `以下以源 ${source.fps} FPS 计` : '源事件只读'
  ].filter(Boolean).join('  ·  ') : '项目未声明事件。';
  const properties = byId('event-properties');
  properties.replaceChildren();
  for (const property of item?.properties ?? []) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    label.textContent = property.label;
    input.type = 'number';
    input.min = property.min;
    input.max = property.max;
    input.step = property.step;
    input.value = item.params[property.id];
    input.onchange = () => {
      if (!Number.isFinite(input.valueAsNumber)) return chooseEvent(selected);
      editEvent({ params: { ...edits.events[item.id]?.params, [property.id]: clamp(input.valueAsNumber, property.min, property.max) } });
    };
    label.append(input);
    properties.append(label);
  }
  byId('keyframes-details').hidden = !item?.keyframes?.length;
  byId('keyframes-summary').textContent = `源关键帧 · ${item?.keyframes?.length ?? 0}`;
  byId('event-keyframes').textContent = item?.keyframes ? Array.from(item.keyframes).join(', ') : '';
  refreshCurve(item);
  if (switchTab) showPane('timing');
}

function refreshCurve(item) {
  byId('curve-target').textContent = item?.canCurve || item?.bezier ? item.label : '沙盒曲线';
  byId('btn-apply-curve-to-project').disabled = !item?.canCurve && !item?.bezier;
  const points = item?.bezier ?? defaultCurve;
  curveEditor.setCurve(...points);
  curveEditor.setReference(item?.bezier ? null : item?.samples ?? null);
}

function syncEnter() {
  for (const [key, field] of Object.entries(enterFields)) {
    byId('slider-' + field).value = enter[key];
    byId('num-' + field).value = enter[key];
  }
  byId('select-enter-origin').value = enter.origin;
  springEditor.setParams(enter.hz, enter.zeta, enter.zetaBack, false);
  sandbox.setEnterParams(enter);
}

function loadedFrame(url, isolated) {
  if (isolated) frame.setAttribute('sandbox', 'allow-scripts');
  else frame.removeAttribute('sandbox');
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('预览页面加载超时。')), 12000);
    frame.onload = () => { clearTimeout(timer); resolve(); };
    frame.src = url;
  });
}

async function loadProject(next, config = saved(next.id), preserve = false) {
  const version = ++loadVersion;
  pause();
  loading = true;
  project = next;
  selector.value = next.id;
  const position = preserve ? time : 0;
  const previousEvent = preserve ? selected : undefined;
  queuedFrame = undefined;
  currentRender = undefined;
  shownTime = -1;
  channel?.close();
  channel = undefined;
  source = undefined;
  byId('project-status').textContent = `正在读取「${next.title}」…`;
  fitPreview();
  try {
    const url = new URL(next.url ?? builtInUrl(next, config), location.href);
    url.searchParams.set('studioRev', version);
    await loadedFrame(url.href, Boolean(next.url));
    if (version !== loadVersion) return false;
    let data;
    if (next.url) {
      channel = createChannel(frame.contentWindow);
      await channel.send('hello');
      data = importedData(next, channel, config);
      await data.configure();
    } else {
      data = await readBuiltIn(next, frame.contentWindow);
      if (frame.contentWindow.workbenchTuneError) throw new Error(frame.contentWindow.workbenchTuneError);
      data.seek = data.fastPreview() ?? data.seek;
    }
    if (version !== loadVersion) return false;
    const initialFrame = Math.min(
      Math.max(0, Math.ceil((config.durationSeconds ?? data.duration) * (config.fps ?? data.fps) - 1e-8) - 1),
      Math.round(position * (config.fps ?? data.fps))
    );
    await data.seek(initialFrame / (config.fps ?? data.fps) / (config.durationSeconds ?? data.duration) * data.duration);
    if (version !== loadVersion) return false;
    source = data;
    edits = config;
    enter = { ...enterBase, ...source.tune?.global.enter };
    loadedUI(previousEvent, position, preserve);
    return true;
  } catch (error) {
    if (version !== loadVersion) return false;
    byId('project-status').textContent = next.url && !channel ? '无法加载导入的工程。' : error.message;
    toast(error.message);
    return false;
  } finally {
    if (version === loadVersion) {
      loading = false;
      if (source) seek(position, true, true);
    }
  }
}

function loadedUI(id, position, preserve = true) {
  syncEnter();
  sandbox.setFps(source.fps);
  fillEventSelect();
  drawTracks();
  if (!preserve) timeline.resetLoop();
  chooseEvent(id);
  refreshSummary();
  seek(position, true, true);
  save();
}

async function applyConfig(config, message) {
  if (!source || loading) return false;
  const old = edits;
  const active = project;
  const previousEvent = selected;
  pause();
  let ok = true;
  if (project.url) {
    const next = importedData(project, channel, config);
    loading = true;
    try {
      await next.configure();
      if (project !== active) return false;
      source = next;
      edits = config;
      shownTime = -1;
      loadedUI(previousEvent, time);
    } catch (error) {
      if (project === active) {
        await source.configure().catch(() => {});
        toast(error.message);
      }
      ok = false;
    } finally {
      if (project === active) { loading = false; seek(time, true, true); }
    }
  } else if (source.tune && (JSON.stringify(old.events) !== JSON.stringify(config.events) || JSON.stringify(old.enter) !== JSON.stringify(config.enter))) {
    ok = await loadProject(project, config, true);
    if (!ok && project === active) await loadProject(active, old, true);
  } else {
    edits = config;
    drawTracks();
    chooseEvent(previousEvent);
    refreshSummary();
    seek(time, true, true);
    save();
  }
  if (ok && message) toast(message);
  return ok;
}

function editEvent(patch) {
  if (!clip() || loading) return;
  const config = structuredClone(edits);
  config.events[selected] = { ...config.events[selected], ...patch };
  void applyConfig(config);
}

function editTiming(trim, value) {
  const item = clip();
  if (!Number.isFinite(value) || !(trim ? item?.canDuration : item?.timing)) return chooseEvent(selected);
  const last = Math.round(source.duration * source.fps);
  const n = Math.round(value);
  if (trim) {
    const max = item.timing === 'absolute' ? Math.max(1, last - item.startFrame) : source.fps * 1800;
    editEvent({ durationFrames: clamp(n, 1, max) });
  } else if (item.timing === 'relative') {
    editEvent({ offset: clamp(n, 0, source.fps * 1800) - item.baseFrame });
  } else editEvent({ startFrame: clamp(n, 0, Math.max(0, last - item.durationFrames)) });
}

function updateExportSetting(field, value) {
  const config = structuredClone(edits);
  config[field] = value;
  void applyConfig(config);
}

function bindEnterFields() {
  for (const [key, field] of Object.entries(enterFields)) {
    const slider = byId('slider-' + field);
    const number = byId('num-' + field);
    function update(value) {
      if (!Number.isFinite(value)) return syncEnter();
      enter[key] = clamp(value, Number(slider.min), Number(slider.max));
      syncEnter();
    }
    slider.oninput = () => update(slider.valueAsNumber);
    number.onchange = () => update(number.valueAsNumber);
  }
  byId('select-enter-origin').onchange = event => { enter.origin = event.target.value; syncEnter(); };
  document.querySelector('#pane-spring .presets-grid').onclick = event => {
    const button = event.target.closest('[data-hz]');
    if (!button) return;
    Object.assign(enter, { hz: +button.dataset.hz, zeta: +button.dataset.zeta, zetaBack: +button.dataset.zb });
    document.querySelectorAll('#pane-spring .preset-chip').forEach(chip => chip.classList.toggle('active', chip === button));
    syncEnter();
  };
  function applyEnter() {
    if (!source?.tune) return;
    const config = structuredClone(edits);
    const { zetaBack, ...settings } = enter;
    config.enter = settings;
    void applyConfig(config, '已更新《复刻》的全局入场参数。');
  }
  byId('btn-apply-spring-to-project').onclick = () => {
    if (!source?.tune) return;
    const config = structuredClone(edits);
    config.enter = { ...config.enter, hz: enter.hz, zeta: enter.zeta };
    void applyConfig(config, '已更新《复刻》的入场弹簧参数。');
  };
  byId('btn-apply-enter-to-project').onclick = applyEnter;
}

function download(contents, name, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('已复制。'); }
  catch { toast('剪贴板不可用，可选中文本复制。'); }
}

function restoreImports() {
  try {
    for (const item of JSON.parse(sessionStorage.getItem('motion-workbench:imports') ?? '[]')) projects.set(item.id, item);
  } catch {}
}

function fillProjects() {
  selector.replaceChildren(...Array.from(projects.values(), p => new Option(p.title, p.id)));
  if (project) selector.value = project.id;
}

restoreImports();
fillProjects();
new ResizeObserver(fitPreview).observe(stage);
selector.onchange = () => { setMode('project'); void loadProject(projects.get(selector.value)); };
byId('btn-import-folder').onclick = () => byId('folder-input').click();
byId('folder-input').onchange = async event => {
  const files = [...event.target.files];
  event.target.value = '';
  if (!files.length) return;
  const button = byId('btn-import-folder');
  button.disabled = true;
  selector.disabled = true;
  button.textContent = '正在导入…';
  try {
    const imported = await stageFolder(files);
    const previous = projects.get(imported.id);
    projects.set(imported.id, imported);
    fillProjects();
    setMode('project');
    if (!(await loadProject(imported))) {
      if (previous) projects.set(previous.id, previous);
      else projects.delete(imported.id);
      await dropStage(imported.importId);
      fillProjects();
      await loadProject(previous ?? builtIns[0]);
      return;
    }
    if (previous?.importId) await dropStage(previous.importId);
    sessionStorage.setItem('motion-workbench:imports', JSON.stringify(Array.from(projects.values()).filter(p => p.importId)));
    showPane('timing');
  } catch (error) { toast(error.message); }
  finally { selector.disabled = false; button.disabled = false; button.textContent = '导入项目'; }
};

byId('btn-play').onclick = togglePlay;
byId('btn-step-back').onclick = () => step(-1);
byId('btn-step-fwd').onclick = () => step(1);
byId('btn-prev-shot').onclick = () => jumpShot(-1);
byId('btn-next-shot').onclick = () => jumpShot(1);
byId('view-zoom-select').onchange = fitPreview;
byId('toggle-safe-guides').onchange = event => byId('safe-guides').classList.toggle('active', event.target.checked);
byId('toggle-onion-skin').onchange = event => sandbox.toggleOnionSkin(event.target.checked);
for (const key of ['project', 'sandbox', 'split']) byId(`tab-mode-${key}`).onclick = () => setMode(key);
document.querySelectorAll('.inspector-tab').forEach(tab => { tab.onclick = () => showPane(tab.dataset.pane); });
byId('fps-select').onchange = event => {
  if (!source || loading) return;
  updateExportSetting('fps', clamp(Math.round(event.target.valueAsNumber || source.fps), 1, 120));
};
byId('project-duration').onchange = event => {
  if (!source || loading) return;
  updateExportSetting('durationSeconds', clamp(event.target.valueAsNumber || source.duration, 1 / fps(), 1800));
};
byId('project-frames').onchange = event => {
  if (!source || loading) return;
  updateExportSetting('durationSeconds', clamp(Math.round(event.target.valueAsNumber || frameCount()) / fps(), 1 / fps(), 1800));
};
eventSelect.onchange = () => { pause(); chooseEvent(eventSelect.value); byId('btn-jump-event').click(); };
byId('event-start').onchange = event => editTiming(false, event.target.valueAsNumber);
byId('event-duration').onchange = event => editTiming(true, event.target.valueAsNumber);
byId('btn-jump-event').onclick = () => { if (clip()) { pause(); seek(clip().startFrame / sourcePerSecond()); } };
function previewEvent() {
  const item = clip();
  if (loading || !item?.durationFrames) return;
  const start = item.startFrame / sourcePerSecond();
  const end = (item.startFrame + item.durationFrames) / sourcePerSecond();
  pause();
  timeline.setLoopRange(start, end);
  seek(start, false);
  togglePlay();
}
byId('btn-preview-event').onclick = previewEvent;
byId('btn-preview-curve-event').onclick = previewEvent;
byId('btn-event-curve').onclick = () => showPane('curve');
byId('btn-reset-event').onclick = () => {
  const config = structuredClone(edits);
  delete config.events[selected];
  void applyConfig(config);
};
byId('curve-mode-select').onchange = event => curveEditor.setMode(event.target.value);
for (const input of curvePoints) {
  input.onchange = () => curveEditor.setCurve(...curvePoints.map(el => clamp(
    Number.isFinite(el.valueAsNumber) ? el.valueAsNumber : 0, Number(el.min), Number(el.max))));
}
byId('curve-presets-grid').onclick = event => {
  const button = event.target.closest('[data-p1]');
  if (button) curveEditor.setCurve(...`${button.dataset.p1},${button.dataset.p2}`.split(',').map(Number));
};
byId('btn-apply-curve-to-project').onclick = () => {
  const item = clip();
  if (!item?.canCurve && !item?.bezier) return;
  editEvent({ bezier: [...curveEditor.p1, ...curveEditor.p2] });
};
byId('btn-copy-curve').onclick = () => copy(byId('curve-code-box').textContent);
byId('btn-copy-spring').onclick = () => copy(JSON.stringify({ hz: enter.hz, zeta: enter.zeta, zetaBack: enter.zetaBack }));
bindEnterFields();
byId('btn-trigger-enter').onclick = () => { setMode(mode === 'project' ? 'sandbox' : mode); sandbox.triggerEnter(); };
byId('btn-trigger-exit').onclick = () => {
  if (mode === 'project') setMode('sandbox');
  sandbox.triggerExit();
};
byId('btn-loop-sandbox').onclick = event => {
  const enabled = event.target.classList.toggle('primary');
  if (enabled && mode === 'project') setMode('sandbox');
  event.target.textContent = enabled ? '停止沙盒循环' : '开启沙盒循环';
  sandbox.toggleLoop(enabled);
};
byId('btn-export-top').onclick = () => showPane('export');
byId('btn-download-config').onclick = () => {
  if (source && !loading) download(JSON.stringify(edits, null, 2) + '\n', `${project.id}.motion-edits.json`, 'application/json');
};
byId('btn-download-tune').onclick = () => {
  if (source?.tune && !loading) download(`window.TUNE = ${JSON.stringify(source.tune, null, 2)};\n`, 'tune.js', 'application/javascript');
};
byId('btn-import-edits').onclick = () => byId('edits-input').click();
byId('edits-input').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || !source) return;
  try {
    const data = readEdits(JSON.parse(await file.text()), project.id);
    await applyConfig(data, '已加载调整配置。');
  } catch (error) { toast(error.message); }
};
byId('btn-reset-project').onclick = () => { if (source) void applyConfig(fresh(project.id), '已恢复项目默认。'); };

const shortcuts = byId('shortcuts-modal');
byId('btn-shortcuts').onclick = () => shortcuts.classList.add('active');
byId('modal-close-btn').onclick = () => shortcuts.classList.remove('active');
shortcuts.onclick = event => { if (event.target === shortcuts) shortcuts.classList.remove('active'); };
addEventListener('keydown', event => {
  if (event.key === 'Escape') shortcuts.classList.remove('active');
  if (event.target.matches?.('input, select, textarea, button') || shortcuts.classList.contains('active') || !source) return;
  const key = event.key.toLowerCase();
  if (![' ', 'arrowleft', 'arrowright', 'a', 'd', 'i', 'o', 'l'].includes(key)) return;
  event.preventDefault();
  if (key === ' ') togglePlay();
  else if (key === 'arrowleft' || key === 'arrowright') step((key === 'arrowleft' ? -1 : 1) * (event.shiftKey ? 10 : 1));
  else if (key === 'a' || key === 'd') jumpShot(key === 'a' ? -1 : 1);
  else if (key === 'i') timeline.setLoopIn(time);
  else if (key === 'o') timeline.setLoopOut(time);
  else timeline.toggleLoop();
});

void loadProject(builtIns[0]);

// The template runs through the same sandbox and bridge as a folder import.
fetch('./examples/card-study/motion.project.json')
  .then(response => response.json())
  .then(raw => {
    const example = readManifest(raw);
    if (projects.has(example.id)) return;
    projects.set(example.id, { ...example, url: './examples/card-study/' + example.entry });
    fillProjects();
  })
  .catch(() => {});
