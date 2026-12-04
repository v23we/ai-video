(function () {
  'use strict';

  const SWITCH_VIRTUAL_KEY = '__SWITCH_PAIR__';
  const SINGLE_PUSH_KEY = 'VOX_FAST_PUSH_12F';
  const DEFAULT_SCENE_URL = '../../项目/gemini-neon-promo/scene/index.html';

  const BUILTIN_KEYS = {
    'fast-push-blur': new Set(['VOX_FAST_PUSH_12F', 'VOX_FAST_PUSH_10F', 'VOX_SWITCH_OUT', 'VOX_SWITCH_IN', 'VOX_POSTERIZED_12FPS']),
    'screen-moire': new Set(['SHOUZHUO_OPTICAL', 'MACRO_LCD', 'SUBTLE_OLED']),
    'bg-presets': new Set(['SUNLIT_GRID_DESK', 'PURE_WHITE_GRID', 'DARK_BLUEPRINT_DESK']),
  };

  const SHORT_LABELS = {
    [SINGLE_PUSH_KEY]: '单主体',
    SHOUZHUO_OPTICAL: 'Shouzhuo 光学',
    MACRO_LCD: '微距单反屏摄',
    SUBTLE_OLED: '轻盈 OLED',
    SUNLIT_GRID_DESK: '日光极简网格',
    PURE_WHITE_GRID: '纯白网格',
    DARK_BLUEPRINT_DESK: '暗黑工程桌',
  };

  const deepClone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function deepMerge(base, over) {
    const out = deepClone(base || {});
    if (!over || typeof over !== 'object') return out;
    for (const [k, v] of Object.entries(over)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], v);
      } else if (v !== undefined) {
        out[k] = deepClone(v);
      }
    }
    return out;
  }

  function getPath(obj, path) {
    if (!obj) return undefined;
    const parts = path.split('.');
    let cur = obj;
    for (const p of parts) {
      if (cur == null || typeof cur !== 'object' || !(p in cur)) return undefined;
      cur = cur[p];
    }
    return cur;
  }

  function setPath(obj, path, value) {
    const parts = path.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function deletePath(obj, path) {
    if (!obj) return;
    const parts = path.split('.');
    const stack = [];
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') return;
      stack.push([cur, parts[i]]);
      cur = cur[parts[i]];
    }
    delete cur[parts[parts.length - 1]];
    // Prune empty parent override objects
    for (let i = stack.length - 1; i >= 0; i--) {
      const [parent, key] = stack[i];
      if (parent[key] && typeof parent[key] === 'object' && !Array.isArray(parent[key]) && Object.keys(parent[key]).length === 0) {
        delete parent[key];
      }
    }
  }

  function countLeafOverrides(obj) {
    if (!obj || typeof obj !== 'object') return 0;
    let n = 0;
    for (const [k, v] of Object.entries(obj)) {
      if (k === 'influence' && Array.isArray(obj.bezier)) continue;
      if (v && typeof v === 'object' && !Array.isArray(v)) n += countLeafOverrides(v);
      else if (v !== undefined) n += 1;
    }
    return n;
  }

  const state = {
    online: false,
    scope: 'project', // 'project' | 'global'
    activeLib: 'fast-push-blur',
    presets: {
      'fast-push-blur': deepClone(window.FastPushBlur.PRESETS),
      'screen-moire': deepClone(window.ScreenMoire.PRESETS),
      'bg-presets': deepClone(window.BgPresets.PRESETS),
    },
    selectedKey: {
      'fast-push-blur': 'VOX_FAST_PUSH_12F',
      'screen-moire': 'SHOUZHUO_OPTICAL',
      'bg-presets': 'SUNLIT_GRID_DESK',
    },
    dirtyGlobal: {
      'fast-push-blur': false,
      'screen-moire': false,
      'bg-presets': false,
    },
    dirtyProject: false,
    projectConfigLoaded: false,
    projects: [],
    selectedProject: 'gemini-neon-promo',
    projectConfig: {
      'bg-presets': { preset: 'SUNLIT_GRID_DESK', overrides: {} },
      'screen-moire': { preset: 'SHOUZHUO_OPTICAL', overrides: {} },
      'fast-push-blur': {
        preset: 'VOX_FAST_PUSH_12F',
        overrides: {},
        switchOut: { preset: 'VOX_SWITCH_OUT', overrides: {} },
        switchIn: { preset: 'VOX_SWITCH_IN', overrides: {} },
      },
      'player-presets': { preset: 'MAC_NEON_CINEMA', overrides: {} },
    },

    playing: true,
    rate: 1.0,
    playTime: 0,
    cycleCount: 0,
    graphMode: 'speed',

    moireAutoLoop: true,
    moireScale: 1.65,
    moireBlur: 0,
    moireInstance: null,

    bgInstance: null,
    bgTime: 0,

  };

  const $ = (s) => document.querySelector(s);
  const dom = {
    scopeBtns: document.querySelectorAll('.scope-btn'),
    scopeProjectBtn: $('#scope-project'),
    scopeSwitch: $('.scope-switch'),
    workspace: $('#preset-workspace'),
    directionalWorkspace: $('#directional-workspace'),
    directionalFrame: $('#directional-frame'),
    manifestBar: $('#manifest-bar'),
    libTabs: document.querySelectorAll('button.lib-tab'),
    connBadge: $('#conn-badge'),
    connText: $('#conn-text'),
    btnLiveScene: $('#btn-live-scene'),
    btnSaveApply: $('#btn-save-apply'),
    btnSaveText: $('#btn-save-text'),

    presetSelect: $('#preset-select'),
    btnNewPreset: $('#btn-new-preset'),
    playbackRate: $('#playback-rate'),

    stageFastPush: $('#stage-fast-push'),
    stageScreenMoire: $('#stage-screen-moire'),
    stageBgPresets: $('#stage-bg-presets'),

    fpCamera: $('#fp-camera'),
    fpSubA: $('#fp-subject-a'),
    fpSubB: $('#fp-subject-b'),
    hudPhase: $('#hud-phase'),
    hudMetrics: $('#hud-metrics'),

    moireStage: $('#moire-stage'),
    moireCamera: $('#moire-camera'),
    moireTransport: $('#moire-transport'),
    moireAuto: $('#moire-auto'),
    moireZoom: $('#moire-zoom'),
    moireZoomValue: $('#moire-zoom-value'),

    bgStage: $('#bg-preview-stage'),
    bgCamera: $('#bg-preview-camera'),

    transportBar: $('#transport-bar'),
    btnPlay: $('#btn-play'),
    scrub: $('#timeline-scrub'),
    cutMarker: $('#cut-marker'),
    timecode: $('#timecode'),

    graphCard: $('#graph-card'),
    btnResetCurve: $('#btn-reset-curve'),
    graphModeBtns: document.querySelectorAll('[data-graph-mode]'),
    curveCanvas: $('#curve-canvas'),

    inspectorBody: $('#inspector-body'),
    inspectorFooter: $('.inspector-footer'),
    btnResetAll: $('#btn-reset-all'),
    btnBindProject: $('#btn-bind-project'),
    btnDeletePreset: $('#btn-delete-preset'),

    modalNew: $('#modal-new'),
    newPresetKey: $('#new-preset-key'),
    newPresetLabel: $('#new-preset-label'),
    btnModalCancel: $('#btn-modal-cancel'),
    btnModalConfirm: $('#btn-modal-confirm'),

    scenePreview: $('#scene-preview'),
    liveSceneIframe: $('#live-scene-iframe'),
    btnReloadIframe: $('#btn-reload-iframe'),
    btnOpenTab: $('#btn-open-tab'),
    btnCloseScene: $('#btn-close-scene'),

    toast: $('#toast'),
  };

  let toastTimer = null;
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2800);
  }

  function isProjectScope() {
    return state.scope === 'project';
  }

  function isSwitchMode() {
    return state.activeLib === 'fast-push-blur' && state.selectedKey['fast-push-blur'] === SWITCH_VIRTUAL_KEY;
  }

  function ensureProjectEntry(libId) {
    if (!state.projectConfig[libId]) {
      const firstKey = Object.keys(state.presets[libId] || {})[0] || '';
      state.projectConfig[libId] = { preset: firstKey, overrides: {} };
    }
    const e = state.projectConfig[libId];
    if (!e.overrides) e.overrides = {};
    if (libId === 'fast-push-blur') {
      if (!e.switchOut) e.switchOut = { preset: 'VOX_SWITCH_OUT', overrides: {} };
      if (!e.switchOut.overrides) e.switchOut.overrides = {};
      if (!e.switchIn) e.switchIn = { preset: 'VOX_SWITCH_IN', overrides: {} };
      if (!e.switchIn.overrides) e.switchIn.overrides = {};
    }
    return e;
  }

  function currentPresetKey() {
    const key = state.selectedKey[state.activeLib];
    if (state.activeLib === 'fast-push-blur' && !isProjectScope() && key !== SWITCH_VIRTUAL_KEY) return SINGLE_PUSH_KEY;
    return key;
  }

  // Returns the EFFECTIVE preset object used for live rendering (base merged with project overrides when in project scope)
  function getEffectivePreset(libId, key) {
    const map = state.presets[libId];
    const base = map[key] || Object.values(map)[0];
    if (!isProjectScope()) return base;
    const entry = ensureProjectEntry(libId);
    if (libId === 'fast-push-blur' && key === 'VOX_SWITCH_OUT') {
      return deepMerge(map[entry.switchOut.preset || 'VOX_SWITCH_OUT'] || base, entry.switchOut.overrides);
    }
    if (libId === 'fast-push-blur' && key === 'VOX_SWITCH_IN') {
      return deepMerge(map[entry.switchIn.preset || 'VOX_SWITCH_IN'] || base, entry.switchIn.overrides);
    }
    return deepMerge(base, entry.overrides);
  }

  function getActiveOverridesBucket(subSlot = null) {
    const entry = ensureProjectEntry(state.activeLib);
    if (subSlot === 'out') return entry.switchOut.overrides;
    if (subSlot === 'in') return entry.switchIn.overrides;
    return entry.overrides;
  }

  function countLibOverrides(libId) {
    const entry = state.projectConfig[libId];
    if (!entry) return 0;
    let total = countLeafOverrides(entry.overrides);
    if (libId === 'fast-push-blur') {
      total += countLeafOverrides(entry.switchOut?.overrides);
      total += countLeafOverrides(entry.switchIn?.overrides);
    }
    return total;
  }

  function markDirty() {
    if (isProjectScope()) {
      state.dirtyProject = true;
    } else {
      state.dirtyGlobal[state.activeLib] = true;
    }
    updateSaveButton();
    refreshResetControls();
    renderManifestBar();
    queueSceneSync();
  }

  function updateSaveButton() {
    const dirty = isProjectScope()
      ? state.dirtyProject
      : Boolean(state.dirtyGlobal[state.activeLib]);
    dom.btnSaveApply.classList.toggle('has-dirty', dirty);
    dom.btnSaveText.textContent = isProjectScope() ? '保存到本项目' : '保存到公共库';
  }

  function getParamDestination(subSlot) {
    if (isProjectScope()) return getActiveOverridesBucket(subSlot);
    const key = subSlot === 'out' ? 'VOX_SWITCH_OUT' : (subSlot === 'in' ? 'VOX_SWITCH_IN' : currentPresetKey());
    return state.presets[state.activeLib][key];
  }

  function writeParam(path, value, subSlot = null) {
    setPath(getParamDestination(subSlot), path, value);
    markDirty();
  }

  function resetParam(path, slots) {
    if (!isProjectScope()) return;
    for (const slot of slots) deletePath(getActiveOverridesBucket(slot), path);
    markDirty();
    renderInspector();
    if (state.activeLib === 'screen-moire') rebuildMoirePreview();
    if (state.activeLib === 'bg-presets') rebuildBgPreview();
  }

  function isParamOverridden(path, subSlot = null) {
    if (!isProjectScope()) return false;
    const bucket = getActiveOverridesBucket(subSlot);
    return getPath(bucket, path) !== undefined;
  }

  function getCurveBezier(preset, mode = 'bell') {
    if (Array.isArray(preset.bezier) && preset.bezier.length === 4) return preset.bezier;
    return window.FastPushBlur.curves.defaultBezierForMode(mode, preset.influence);
  }

  function setCurveBezier(preset, mode, bezier) {
    const current = getCurveBezier(preset, mode);
    const next = bezier.map((value, i) => value === current[i] ? value : Number(value.toFixed(3)));
    if (next.every((value, i) => value === current[i])) return false;
    const target = getParamDestination(mode === 'bell' ? null : mode);
    target.bezier = next;
    target.influence = Number((mode === 'in' ? 1 - next[2] : next[0]).toFixed(3));
    markDirty();
    return true;
  }

  function currentCurveSlots() {
    return isSwitchMode() ? ['out', 'in'] : [null];
  }

  function refreshResetControls() {
    const project = isProjectScope() && state.activeLib !== 'directional-slide';
    const canResetAll = project && countLibOverrides(state.activeLib) > 0;
    dom.btnResetAll.style.display = canResetAll ? 'inline-flex' : 'none';
    dom.inspectorFooter.hidden = project && !canResetAll;
    dom.btnResetCurve.hidden = !project || state.activeLib !== 'fast-push-blur' || !currentCurveSlots().some(
      (slot) => isParamOverridden('bezier', slot) || isParamOverridden('influence', slot)
    );
  }

  function getGraphPreset(mode) {
    const key = mode === 'out' ? 'VOX_SWITCH_OUT' : mode === 'in' ? 'VOX_SWITCH_IN' : currentPresetKey();
    return getEffectivePreset('fast-push-blur', key);
  }

  // =========================================================================
  // SERVER SYNC
  // =========================================================================
  function getSelectedProjectObj() {
    return state.projects.find((p) => p.name === state.selectedProject) || state.projects[0] || null;
  }

  async function connectServer() {
    if (location.protocol === 'file:') {
      dom.connText.textContent = '离线模式';
      return;
    }
    try {
      const res = await fetch('/api/studio/presets', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data.ok && data.presets) {
        for (const libId of ['fast-push-blur', 'screen-moire', 'bg-presets']) {
          if (data.presets[libId] && !state.dirtyGlobal[libId]) state.presets[libId] = data.presets[libId];
        }
        state.projects = data.projects || [];
        if (state.projects.length) {
          const proj = state.projects[0];
          state.selectedProject = proj.name;
          if (proj.sceneConfig && !state.dirtyProject) {
            state.projectConfig = deepClone(proj.sceneConfig);
            state.projectConfigLoaded = true;
          }
          syncSelectedKeysToProject();
          dom.scopeProjectBtn.textContent = `当前项目 · ${proj.name}`;
        } else if (!state.dirtyProject) {
          await readFallbackSceneConfig();
        }
        state.online = true;
        dom.connBadge.classList.add('online');
        dom.connText.textContent = state.projects.length ? '已连接代码' : '预览已连接';
        dom.connBadge.title = state.projects.length ? '' : '当前服务未识别工程目录，重启服务后可保存到项目';
        renderAll();
        queueSceneSync();
      }
    } catch (_) {
      dom.connText.textContent = '未连接服务';
    }
  }

  function syncSelectedKeysToProject() {
    for (const libId of ['fast-push-blur', 'screen-moire', 'bg-presets']) {
      const pName = state.projectConfig[libId]?.preset;
      if (pName && state.presets[libId]?.[pName]) {
        if (!(libId === 'fast-push-blur' && state.selectedKey[libId] === SWITCH_VIRTUAL_KEY)) {
          state.selectedKey[libId] = pName;
        }
      }
    }
  }

  async function saveAndApply() {
    if (!state.online) {
      showToast('请通过 studio/server.mjs 打开以直写源码');
      return;
    }

    if (isProjectScope()) {
      const proj = getSelectedProjectObj();
      if (!proj) return showToast('当前服务未识别工程目录，重启 Motion Studio 服务后可保存到项目');
      const config = deepClone(state.projectConfig);
      try {
        const res = await fetch('/api/studio/save-project-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ project: proj.name, config }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || '保存失败');
        proj.sceneConfig = config;
        state.dirtyProject = JSON.stringify(state.projectConfig) !== JSON.stringify(config);
        updateSaveButton();
        showToast(`已保存到 ${proj.name}/scene/config.js（仅影响本项目）`);
        queueSceneSync();
      } catch (err) {
        showToast(`保存失败：${err.message}`);
      }
      return;
    }

    const lib = state.activeLib;
    const payload = deepClone(state.presets[lib]);
    if (lib === 'fast-push-blur') Object.assign(window.FastPushBlur.PRESETS, deepClone(payload));
    if (lib === 'screen-moire') Object.assign(window.ScreenMoire.PRESETS, deepClone(payload));
    if (lib === 'bg-presets') Object.assign(window.BgPresets.PRESETS, deepClone(payload));

    try {
      const res = await fetch('/api/studio/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lib, presets: payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '保存失败');
      state.dirtyGlobal[lib] = JSON.stringify(state.presets[lib]) !== JSON.stringify(payload);
      updateSaveButton();
      showToast(`已写入公共库 ${data.file.split('/').pop()}（所有继承项目同步生效）`);
      queueSceneSync();
    } catch (err) {
      showToast(`保存失败：${err.message}`);
    }
  }

  async function bindToProject() {
    const proj = getSelectedProjectObj();
    if (!state.online || !proj || isSwitchMode()) return;
    const lib = state.activeLib;
    const key = currentPresetKey();
    if (!isProjectScope() && state.dirtyGlobal[lib]) await saveAndApply();
    const entry = ensureProjectEntry(lib);
    entry.preset = key;
    try {
      const res = await fetch('/api/studio/save-project-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: proj.name, config: state.projectConfig }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error);
      proj.activePresets[lib] = key;
      renderPresetPicker();
      renderManifestBar();
      showToast(`已将 ${proj.name} 切换为预设 ${SHORT_LABELS[key] || key}`);
      queueSceneSync();
    } catch (err) {
      showToast(`绑定失败：${err.message}`);
    }
  }

  async function readFallbackSceneConfig() {
    try {
      const url = new URL('./config.js', new URL(DEFAULT_SCENE_URL, location.href));
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) return;
      const source = await response.text();
      const match = source.match(/\/\* @SCENE_CONFIG_START \*\/\s*window\.SCENE_CONFIG\s*=\s*([\s\S]*?);\s*\/\* @SCENE_CONFIG_END \*\//);
      if (match && !state.dirtyProject) {
        state.projectConfig = JSON.parse(match[1]);
        state.projectConfigLoaded = true;
        syncSelectedKeysToProject();
      }
    } catch (_) {
      // The preview can still read its own saved config when no API is available.
    }
  }

  const sceneWindows = new Map();
  let sceneFrameTarget;
  let sceneSyncTimer;

  function scenePreviewUrl() {
    const url = new URL(getSelectedProjectObj()?.url || DEFAULT_SCENE_URL, location.href);
    url.searchParams.set('studio_preview', '1');
    url.searchParams.set('studio_ts', String(Date.now()));
    return url;
  }

  function queueSceneSync() {
    if (sceneSyncTimer || !sceneWindows.size) return;
    sceneSyncTimer = setTimeout(() => {
      sceneSyncTimer = null;
      const message = {
        type: 'motion-studio:scene-draft',
        config: state.projectConfigLoaded || state.dirtyProject ? state.projectConfig : undefined,
        presets: state.presets,
      };
      for (const [target, { origin, ready }] of sceneWindows) {
        if (target.closed) {
          sceneWindows.delete(target);
          continue;
        }
        if (ready) target.postMessage(message, origin === 'null' ? '*' : origin);
      }
    }, 32);
  }

  function reloadSceneIframe() {
    const url = scenePreviewUrl();
    if (sceneFrameTarget) sceneWindows.delete(sceneFrameTarget);
    dom.liveSceneIframe.src = url.href;
    sceneFrameTarget = dom.liveSceneIframe.contentWindow;
    sceneWindows.set(sceneFrameTarget, { origin: url.origin, ready: false });
  }

  function toggleScenePreview(open) {
    dom.scenePreview.hidden = !open;
    dom.btnLiveScene.setAttribute('aria-pressed', String(open));
    if (open) {
      reloadSceneIframe();
    } else {
      sceneWindows.delete(sceneFrameTarget);
      sceneFrameTarget = null;
      dom.liveSceneIframe.removeAttribute('src');
    }
  }

  window.addEventListener('message', (event) => {
    if (event.data?.type !== 'motion-studio:scene-ready') return;
    const receiver = sceneWindows.get(event.source);
    if (receiver?.origin !== event.origin) return;
    receiver.ready = true;
    queueSceneSync();
  });

  // =========================================================================
  // LINKED LIBRARIES MANIFEST BAR (Project Scope)
  // =========================================================================
  function renderManifestBar() {
    const proj = getSelectedProjectObj();
    if (state.activeLib === 'directional-slide' || !isProjectScope() || !proj || !proj.linkedLibs || !proj.linkedLibs.length) {
      dom.manifestBar.classList.remove('visible');
      return;
    }

    dom.manifestBar.classList.add('visible');
    dom.manifestBar.innerHTML = `<span class="manifest-title">${proj.name}/scene/index.html 已链接 ${proj.linkedLibs.length} 个库：</span>`;

    // Show editable libraries first, then passive helper libraries
    const sorted = proj.linkedLibs.slice().sort((a, b) => Number(b.editable) - Number(a.editable));

    for (const lib of sorted) {
      const canOpen = lib.editable || lib.id === 'directional-slide';
      const chip = document.createElement(canOpen ? 'button' : 'span');
      const ovCount = lib.editable ? countLibOverrides(lib.id) : 0;
      chip.className = 'manifest-chip'
        + (canOpen ? ' editable' : '')
        + (lib.id === state.activeLib ? ' active' : '')
        + (ovCount > 0 ? ' overridden' : '');

      const shortName = lib.label.split(' · ')[0];
      let tagHtml = '';
      if (lib.editable) {
        tagHtml = ovCount > 0
          ? `<span class="chip-tag">已改 ${ovCount} 项</span>`
          : `<span class="chip-tag">跟随库</span>`;
      }
      chip.innerHTML = `<span>${shortName}</span>${tagHtml}`;

      if (canOpen) {
        chip.addEventListener('click', () => switchLibrary(lib.id));
      }
      dom.manifestBar.appendChild(chip);
    }
  }

  // =========================================================================
  // SCOPE SWITCHING & PRESET PILLS
  // =========================================================================
  function setScope(nextScope) {
    state.scope = nextScope;
    dom.scopeBtns.forEach((b) => b.classList.toggle('active', b.dataset.scope === nextScope));
    if (nextScope === 'project') syncSelectedKeysToProject();
    updateSaveButton();
    renderAll();
    if (state.activeLib === 'screen-moire') rebuildMoirePreview();
    if (state.activeLib === 'bg-presets') rebuildBgPreview();
  }

  function renderPresetPicker() {
    const lib = state.activeLib;
    if (lib === 'directional-slide') return;
    const map = state.presets[lib];
    const activeKey = currentPresetKey();
    const projectPresetKey = state.projectConfig[lib]?.preset;
    const global = !isProjectScope();
    const fixedModes = lib === 'fast-push-blur';
    const options = fixedModes
      ? [new Option('单主体', SINGLE_PUSH_KEY), new Option('推镜切主体', SWITCH_VIRTUAL_KEY)]
      : Object.keys(map).map((key) => new Option(
          (SHORT_LABELS[key] || map[key].label || key) + (global && key === projectPresetKey ? ' · 项目默认' : ''),
          key
        ));
    dom.presetSelect.replaceChildren(...options);
    dom.presetSelect.value = fixedModes && !isSwitchMode() ? SINGLE_PUSH_KEY : activeKey;
    dom.btnNewPreset.hidden = !global || fixedModes;
    dom.btnBindProject.style.display = global && !isSwitchMode() ? 'inline-flex' : 'none';
    dom.btnDeletePreset.style.display = global && !fixedModes && !BUILTIN_KEYS[lib].has(activeKey) && options.length > 1
      ? 'inline-flex' : 'none';
    refreshResetControls();
  }

  // =========================================================================
  // CALM INSPECTOR WITH OVERRIDE DOTS & PER-PARAM RESET
  // =========================================================================
  function sliderRow({ label, value, min, max, step, suffix = '', decimals = 2, path = null, subSlot = null, paired = false, onChange }) {
    const slots = paired ? ['out', 'in'] : [subSlot];
    const overridden = path && slots.some((slot) => isParamOverridden(path, slot));
    const row = document.createElement('div');
    row.className = 'param-row';
    row.innerHTML = `
      <div class="param-top">
        <span class="param-label">${label}</span>
        <span class="param-val-group">
          ${overridden ? '<span class="override-dot" title="仅当前项目已自定义"></span>' : ''}
          <span class="param-val ${overridden ? 'is-overridden' : ''}">${Number(value).toFixed(decimals)}${suffix}</span>
          ${overridden ? '<button class="param-reset" title="恢复跟随公共库默认值">重置</button>' : ''}
        </span>
      </div>
      <input class="param-slider" type="range" min="${min}" max="${max}" step="${step}" value="${value}" />
    `;
    const valEl = row.querySelector('.param-val');
    const inp = row.querySelector('.param-slider');
    inp.setAttribute('aria-label', label);
    const resetBtn = row.querySelector('.param-reset');

    if (resetBtn && path) {
      resetBtn.addEventListener('click', () => resetParam(path, slots));
    }

    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      valEl.textContent = `${v.toFixed(decimals)}${suffix}`;
      onChange(v);
      if (isProjectScope() && path && !overridden) {
        // Keep focus on the slider when adding its reset action.
        const grp = row.querySelector('.param-val-group');
        if (!grp.querySelector('.override-dot')) {
          const dot = document.createElement('span');
          dot.className = 'override-dot';
          dot.title = '仅当前项目已自定义';
          grp.prepend(dot);
          valEl.classList.add('is-overridden');
          const rb = document.createElement('button');
          rb.className = 'param-reset';
          rb.textContent = '重置';
          rb.title = '恢复跟随公共库默认值';
          rb.addEventListener('click', () => resetParam(path, slots));
          grp.appendChild(rb);
        }
      }
    });
    return row;
  }

  function makeSection(title) {
    const sec = document.createElement('div');
    sec.className = 'param-section';
    const heading = document.createElement('h3');
    heading.className = 'section-heading';
    heading.textContent = title;
    sec.appendChild(heading);
    return sec;
  }

  function getPushAmount(...presets) {
    return window.FastPushBlur.resolvePushAmount(...presets.map((preset) => preset.pushAmount));
  }

  function writePushSetting(path, value, slots) {
    for (const slot of slots) setPath(getParamDestination(slot), path, value);
    markDirty();
  }

  function makePushAmountRow(slots, amount) {
    const percent = Math.round(amount * 100);
    return sliderRow({
      label: '推镜幅度', path: 'pushAmount', paired: slots.length > 1,
      value: percent, min: 0, max: Math.max(200, percent), step: 1, suffix: '%', decimals: 0,
      onChange: (value) => writePushSetting('pushAmount', value / 100, slots),
    });
  }

  function makeStepFpsRow(slots, fps, inFps = fps) {
    const row = document.createElement('div');
    row.className = 'param-top';
    const label = document.createElement('label');
    label.htmlFor = 'step-fps';
    label.className = 'param-label';
    label.textContent = '抽帧';
    const select = document.createElement('select');
    select.id = 'step-fps';
    select.className = 'param-select param-select-inline';
    const rates = [...new Set([24, 12, Number(fps), Number(inFps)].filter((rate) => rate > 0))];
    select.append(new Option('关闭', ''), ...rates.map((rate) => new Option(rate + ' fps', rate)));
    if ((fps || null) !== (inFps || null)) {
      select.add(new Option('沿用两段设置', 'existing', true, true));
      select.lastElementChild.disabled = true;
    } else {
      select.value = fps || '';
    }
    select.addEventListener('change', () => {
      writePushSetting('stepFps', Number(select.value) || null, slots);
      renderInspector();
      $('#step-fps').focus();
    });
    row.append(label, select);
    if (slots.some((slot) => isParamOverridden('stepFps', slot))) {
      const reset = document.createElement('button');
      reset.className = 'param-reset';
      reset.textContent = '重置';
      reset.setAttribute('aria-label', '重置抽帧');
      reset.addEventListener('click', () => resetParam('stepFps', slots));
      row.appendChild(reset);
    }
    return row;
  }

  function renderInspector() {
    const lib = state.activeLib;
    if (lib === 'directional-slide') return;
    dom.inspectorBody.innerHTML = '';

    if (lib === 'fast-push-blur') {
      if (isSwitchMode()) {
        const outP = getEffectivePreset('fast-push-blur', 'VOX_SWITCH_OUT');
        const inP = getEffectivePreset('fast-push-blur', 'VOX_SWITCH_IN');

        const timing = makeSection('推镜');
        timing.appendChild(makePushAmountRow(['out', 'in'], getPushAmount(outP, inP)));
        timing.appendChild(sliderRow({
          label: 'A 离场时长', path: 'duration', subSlot: 'out',
          value: outP.duration, min: 0.12, max: 0.60, step: 0.01, suffix: 's', decimals: 2,
          onChange: (v) => { writeParam('duration', Number(v.toFixed(2)), 'out'); },
        }));
        timing.appendChild(sliderRow({
          label: 'B 入场时长', path: 'duration', subSlot: 'in',
          value: inP.duration, min: 0.12, max: 0.65, step: 0.01, suffix: 's', decimals: 2,
          onChange: (v) => { writeParam('duration', Number(v.toFixed(2)), 'in'); },
        }));
        timing.appendChild(makeStepFpsRow(['out', 'in'], outP.stepFps, inP.stepFps));
        dom.inspectorBody.appendChild(timing);

        const optics = makeSection('模糊与高光');
        optics.appendChild(sliderRow({
          label: '峰值模糊', path: 'peakBlurPx', paired: true,
          value: outP.peakBlurPx, min: 0, max: 32, step: 0.5, suffix: 'px', decimals: 1,
          onChange: (v) => { writeParam('peakBlurPx', v, 'out'); writeParam('peakBlurPx', v, 'in'); },
        }));
        optics.appendChild(sliderRow({
          label: '高光柔化', path: 'bloomStrength', paired: true,
          value: outP.bloomStrength ?? 0.032, min: 0, max: 0.12, step: 0.002, decimals: 3,
          onChange: (v) => { writeParam('bloomStrength', v, 'out'); writeParam('bloomStrength', v, 'in'); },
        }));
        dom.inspectorBody.appendChild(optics);
        return;
      }

      const p = getEffectivePreset('fast-push-blur', currentPresetKey());

      const s1 = makeSection('推镜');
      s1.appendChild(makePushAmountRow([null], getPushAmount(p)));
      s1.appendChild(sliderRow({
        label: '持续时长', path: 'duration',
        value: p.duration, min: 0.15, max: 1.00, step: 0.01, suffix: 's', decimals: 2,
        onChange: (v) => writeParam('duration', Number(v.toFixed(2))),
      }));
      s1.appendChild(sliderRow({
        label: '峰值模糊', path: 'peakBlurPx',
        value: p.peakBlurPx, min: 0, max: 32, step: 0.5, suffix: 'px', decimals: 1,
        onChange: (v) => writeParam('peakBlurPx', v),
      }));
      s1.appendChild(sliderRow({
        label: '高光柔化', path: 'bloomStrength',
        value: p.bloomStrength ?? 0.032, min: 0, max: 0.12, step: 0.002, decimals: 3,
        onChange: (v) => writeParam('bloomStrength', v),
      }));
      s1.appendChild(makeStepFpsRow([null], p.stepFps));
      dom.inspectorBody.appendChild(s1);
      return;
    }

    if (lib === 'screen-moire') {
      const p = getEffectivePreset('screen-moire', currentPresetKey());

      const s1 = makeSection('光学参数');
      [
        { k: 'moire', label: '摩尔纹深度', min: 0.05, max: 0.60, step: 0.01, d: 2 },
        { k: 'px', label: '像素节距 (px)', min: 1.5, max: 4.0, step: 0.05, d: 2 },
        { k: 'mtf', label: '光学 MTF 柔化', min: 0.40, max: 1.20, step: 0.01, d: 2 },
        { k: 'scan', label: '水平扫描线', min: 0.00, max: 0.35, step: 0.01, d: 2 },
        { k: 'sharpen', label: '传感器微锐化', min: 0.00, max: 0.30, step: 0.01, d: 2 },
      ].forEach((f) => {
        s1.appendChild(sliderRow({
          label: f.label, path: f.k, value: p[f.k], min: f.min, max: f.max, step: f.step, decimals: f.d,
          onChange: (v) => { writeParam(f.k, Number(v.toFixed(f.d))); rebuildMoirePreview(); },
        }));
      });
      dom.inspectorBody.appendChild(s1);

      return;
    }

    if (lib === 'bg-presets') {
      const p = getEffectivePreset('bg-presets', currentPresetKey());
      p.grid = p.grid || { preset: 'STUDIO_WARM', cellSize: 100, bleed: 240, textureOpacity: 0.24, dustOpacity: 0.032 };
      p.grain = p.grain || { enabled: true, opacity: 0.042, seed: 42026 };
      p.tree = p.tree || { enabled: true, preset: 'SUNLIT_PALM', opacity: 0.26, bleed: 180, sway: 1, swaySpeed: 1 };


      const s1 = makeSection('桌面与纸感');
      s1.appendChild(sliderRow({
        label: '网格间距', path: 'grid.cellSize',
        value: p.grid.cellSize ?? 100, min: 50, max: 180, step: 4, suffix: 'px', decimals: 0,
        onChange: (v) => { writeParam('grid.cellSize', v); rebuildBgPreview(); },
      }));
      s1.appendChild(sliderRow({
        label: '棉纸纤维材质', path: 'grid.textureOpacity',
        value: p.grid.textureOpacity ?? 0, min: 0, max: 0.60, step: 0.01, decimals: 2,
        onChange: (v) => {
          writeParam('grid.textureOpacity', v);
          if (v > 0 && !p.grid.textureUrl) writeParam('grid.textureUrl', '../assets/paper-texture.jpg');
          rebuildBgPreview();
        },
      }));
      s1.appendChild(sliderRow({
        label: '胶片微尘', path: 'grid.dustOpacity',
        value: p.grid.dustOpacity ?? 0, min: 0, max: 0.14, step: 0.002, decimals: 3,
        onChange: (v) => {
          writeParam('grid.dustOpacity', v);
          if (v > 0 && !p.grid.dustUrl) writeParam('grid.dustUrl', '../assets/film-dust.jpg');
          rebuildBgPreview();
        },
      }));
      s1.appendChild(sliderRow({
        label: '纸面颗粒', path: 'grain.opacity',
        value: p.grain.opacity ?? 0.042, min: 0, max: 0.12, step: 0.002, decimals: 3,
        onChange: (v) => { writeParam('grain.enabled', v > 0); writeParam('grain.opacity', v); rebuildBgPreview(); },
      }));
      dom.inspectorBody.appendChild(s1);

      const s2 = makeSection('日光树影');
      const chk = document.createElement('label');
      chk.className = 'param-toggle';
      chk.innerHTML = `<span>启用阳光树影</span><input type="checkbox" ${p.tree.enabled ? 'checked' : ''} />`;
      chk.querySelector('input').addEventListener('change', (e) => {
        writeParam('tree.enabled', e.target.checked);
        if (e.target.checked && !p.tree.preset) writeParam('tree.preset', 'SUNLIT_PALM');
        rebuildBgPreview();
      });
      s2.appendChild(chk);
      s2.appendChild(sliderRow({
        label: '树影浓度', path: 'tree.opacity',
        value: p.tree.opacity ?? 0.26, min: 0, max: 0.55, step: 0.01, decimals: 2,
        onChange: (v) => { writeParam('tree.opacity', v); rebuildBgPreview(); },
      }));
      s2.appendChild(sliderRow({
        label: '微风摇曳幅度', path: 'tree.sway',
        value: p.tree.sway ?? 1.0, min: 0, max: 2.2, step: 0.05, suffix: '×', decimals: 2,
        onChange: (v) => { writeParam('tree.sway', v); rebuildBgPreview(); },
      }));
      dom.inspectorBody.appendChild(s2);
    }
  }

  // =========================================================================
  // LIBRARY SWITCHING & PREVIEWS
  // =========================================================================
  let directionalReady = false;

  function syncDirectionalActivity() {
    if (!directionalReady) return;
    const origin = location.protocol === 'file:' ? '*' : location.origin;
    dom.directionalFrame.contentWindow?.postMessage({
      type: 'motion-studio:directional-active',
      active: state.activeLib === 'directional-slide',
    }, origin);
  }

  function switchLibrary(libId) {
    state.activeLib = libId;
    dom.libTabs.forEach((t) => {
      const act = t.dataset.lib === libId;
      t.classList.toggle('active', act);
      t.setAttribute('aria-pressed', String(act));
    });

    const isDirectional = libId === 'directional-slide';
    dom.workspace.hidden = isDirectional;
    dom.directionalWorkspace.hidden = !isDirectional;
    dom.scopeSwitch.hidden = isDirectional;
    dom.btnSaveApply.hidden = isDirectional;
    if (isDirectional && !dom.directionalFrame.hasAttribute('src')) {
      dom.directionalFrame.src = dom.directionalFrame.dataset.src;
    }
    syncDirectionalActivity();
    if (isDirectional) {
      renderManifestBar();
      return;
    }

    const isFP = libId === 'fast-push-blur';
    const isMoire = libId === 'screen-moire';
    const isBg = libId === 'bg-presets';

    dom.stageFastPush.style.display = isFP ? 'block' : 'none';
    dom.stageScreenMoire.style.display = isMoire ? 'block' : 'none';
    dom.stageBgPresets.style.display = isBg ? 'block' : 'none';
    dom.moireTransport.hidden = !isMoire;
    dom.transportBar.style.display = isFP ? 'flex' : 'none';
    dom.graphCard.style.display = isFP ? 'flex' : 'none';

    renderManifestBar();
    renderPresetPicker();
    renderInspector();
    updateSaveButton();

    if (isMoire) requestAnimationFrame(() => rebuildMoirePreview());
    else if (isBg) requestAnimationFrame(() => rebuildBgPreview());
  }

  function rebuildMoirePreview() {
    if (state.activeLib !== 'screen-moire') return;
    if (state.moireInstance) { state.moireInstance.destroy(); state.moireInstance = null; }
    const p = getEffectivePreset('screen-moire', currentPresetKey());
    const w = Math.max(320, Math.round(dom.moireStage.clientWidth));
    const h = Math.max(200, Math.round(dom.moireStage.clientHeight));
    state.moireInstance = window.ScreenMoire.attach(
      null,
      Object.assign({}, p, { stage: '#moire-stage', fullScreen: true, width: w, height: h, anchorX: w * 0.5, anchorY: h * 0.5 })
    );
  }

  function tickMoirePreview(dt) {
    if (state.activeLib !== 'screen-moire') return;
    if (state.moireAutoLoop) {
      state.bgTime += dt;
      const wave = 0.5 - 0.5 * Math.cos(state.bgTime * 1.15);
      state.moireScale = lerp(0.96, 1.98, wave);
    }
    const w = dom.moireStage.clientWidth || 680;
    const h = dom.moireStage.clientHeight || 400;
    const fx = w * 0.44;
    const fy = h * 0.50;
    const s = state.moireScale;
    dom.moireCamera.style.transform = `translate(${(w * 0.5).toFixed(1)}px, ${(h * 0.5).toFixed(1)}px) scale(${s.toFixed(4)}) translate(${(-fx).toFixed(1)}px, ${(-fy).toFixed(1)}px)`;
    const zoom = s.toFixed(2);
    if (dom.moireZoomValue.value !== zoom + '×') dom.moireZoomValue.value = zoom + '×';
    if (state.moireAutoLoop && dom.moireZoom.value !== zoom) dom.moireZoom.value = zoom;
    if (state.moireInstance) {
      state.moireInstance.update(state.bgTime, { fx, fy, scale: s, rot: 0, blur: state.moireBlur });
    }
  }

  function rebuildBgPreview() {
    if (state.activeLib !== 'bg-presets') return;
    if (state.bgInstance) { state.bgInstance.destroy(); state.bgInstance = null; }
    const key = currentPresetKey();
    const eff = getEffectivePreset('bg-presets', key);
    const tempKey = '__STUDIO_LIVE_BG__';
    window.BgPresets.PRESETS[tempKey] = eff;
    state.bgInstance = window.BgPresets.mount(tempKey, {
      camera: '#bg-preview-camera',
      stage: '#bg-preview-stage',
    });
  }

  // =========================================================================
  // FAST PUSH BLUR LOOPING PLAYBACK (PEAK-SYNCHRONIZED MATCH-SCALE SWITCH!)
  // =========================================================================
  const PUSH_SCALE = Object.freeze({ singleStart: 0.92, singleEnd: 1.54, pairStart: 0.90, pairEnd: 1.56 });

  function getTimelineInfo() {
    if (isSwitchMode()) {
      const outP = getEffectivePreset('fast-push-blur', 'VOX_SWITCH_OUT');
      const inP = getEffectivePreset('fast-push-blur', 'VOX_SWITCH_IN');
      const holdA = 0.42;
      const outDur = outP.duration || 0.25;
      const inDur = inP.duration || 0.30;
      const holdB = 0.65;
      const startScale = PUSH_SCALE.pairStart;
      const scaleChange = (PUSH_SCALE.pairEnd - startScale) * getPushAmount(outP, inP);
      return { kind: 'switch', holdA, outDur, inDur, tPeak: holdA + outDur, total: holdA + outDur + inDur + holdB, outP, inP, startScale, scaleChange };
    }
    const p = getEffectivePreset('fast-push-blur', currentPresetKey());
    const holdA = 0.38;
    const dur = p.duration || 0.50;
    const holdB = 0.65;
    const startScale = PUSH_SCALE.singleStart;
    const scaleChange = (PUSH_SCALE.singleEnd - startScale) * getPushAmount(p);
    return { kind: 'single', holdA, dur, total: holdA + dur + holdB, p, startScale, scaleChange };
  }

  function evalFastPushFrame(t, info) {
    const stageH = dom.stageFastPush.clientHeight || 380;
    const blurScale = Math.max(0.55, stageH / 760);

    if (info.kind === 'single') {
      const ev = window.FastPushBlur.evaluateFastPush(t, info.holdA, Object.assign({}, info.p, {
        bezier: getCurveBezier(info.p),
        referenceHeight: 1920,
        stageHeight: 1920 * blurScale,
      }));
      const scale = info.startScale + info.scaleChange * ev.zoomProgress;
      return {
        subject: 'A',
        scale,
        rot: lerp(0, 0.5, ev.zoomProgress),
        filterCss: ev.filterCss,
        blurPx: ev.blurPx,
        phaseText: ev.active ? '单主体急推 · 两边低中间高' : (t < info.holdA ? '主体 A · 起幅' : '主体 A · 落幅'),
        activeU: ev.active ? ev.u : null,
        activeHalf: null,
        cutRatio: null,
      };
    }

    const swap = state.cycleCount % 2 === 1;
    const sub1 = swap ? 'B' : 'A';
    const sub2 = swap ? 'A' : 'B';

    const { startScale, scaleChange } = info;
    const endScale = startScale + scaleChange;
    const split = info.outDur / Math.max(1e-4, info.outDur + info.inDur);
    const midScale = lerp(startScale, endScale, split);
    const midRot = lerp(0, 0.6, split);
    const activeEnd = info.tPeak + info.inDur;
    const resetStart = info.total - 0.28;

    if (t < info.tPeak) {
      const ev = window.FastPushBlur.evaluateFastPush(t, info.holdA, Object.assign({}, info.outP, {
        mode: 'out',
        bezier: getCurveBezier(info.outP, 'out'),
        referenceHeight: 1920,
        stageHeight: 1920 * blurScale,
      }));
      const scale = lerp(startScale, midScale, ev.zoomProgress);
      const rot = lerp(0, midRot, ev.zoomProgress);
      return {
        subject: sub1,
        scale,
        rot,
        filterCss: ev.filterCss,
        blurPx: ev.blurPx,
        phaseText: ev.active ? `主体 ${sub1} 加速推向最高点（左低右高）` : `主体 ${sub1} · 起幅`,
        activeU: ev.active ? ev.u : null,
        activeHalf: ev.active ? 'out' : null,
        cutRatio: info.tPeak / info.total,
      };
    } else {
      const ev = window.FastPushBlur.evaluateFastPush(t, info.tPeak, Object.assign({}, info.inP, {
        mode: 'in',
        bezier: getCurveBezier(info.inP, 'in'),
        referenceHeight: 1920,
        stageHeight: 1920 * blurScale,
      }));
      let scale = lerp(midScale, endScale, ev.zoomProgress);
      let rot = lerp(midRot, 0.6, ev.zoomProgress);
      if (t > resetStart && t > activeEnd) {
        const ru = clamp((t - resetStart) / Math.max(0.05, info.total - resetStart), 0, 1);
        const smooth = ru * ru * (3 - 2 * ru);
        scale = lerp(endScale, startScale, smooth);
        rot = lerp(0.6, 0, smooth);
      }
      return {
        subject: sub2,
        scale,
        rot,
        filterCss: ev.filterCss,
        blurPx: ev.blurPx,
        phaseText: ev.active ? `最高点等大接力主体 ${sub2} · 减速合焦（左高右低）` : `主体 ${sub2} · 落幅定格`,
        activeU: ev.active ? ev.u : null,
        activeHalf: ev.active ? 'in' : null,
        cutRatio: info.tPeak / info.total,
      };
    }
  }

  function renderFastPushFrame(info) {
    const res = evalFastPushFrame(state.playTime, info);

    dom.fpSubA.style.display = res.subject === 'A' ? 'flex' : 'none';
    dom.fpSubB.style.display = res.subject === 'B' ? 'flex' : 'none';
    dom.fpCamera.style.transform = `scale(${res.scale.toFixed(4)}) rotate(${res.rot.toFixed(2)}deg)`;
    dom.fpCamera.style.filter = res.filterCss;

    dom.hudPhase.textContent = res.phaseText;
    dom.hudMetrics.textContent = `${res.scale.toFixed(2)}× · ${res.blurPx.toFixed(1)}px`;

    dom.scrub.value = String(Math.round((state.playTime / info.total) * 1000));
    dom.timecode.textContent = `${state.playTime.toFixed(2)}s`;

    if (res.cutRatio !== null) {
      dom.cutMarker.style.display = 'block';
      dom.cutMarker.style.left = `${(res.cutRatio * 100).toFixed(2)}%`;
    } else {
      dom.cutMarker.style.display = 'none';
    }

    drawCurveGraph(info, res);
  }

  const curveEditor = window.MotionCurveEditor.create({
    canvas: dom.curveCanvas,
    onChange(mode, bezier) {
      if (setCurveBezier(getGraphPreset(mode), mode, bezier)) renderFastPushFrame(getTimelineInfo());
    },
    onSeek(time) {
      state.playing = false;
      state.playTime = time;
      dom.btnPlay.textContent = '▶';
      renderFastPushFrame(getTimelineInfo());
    },
  });

  function setGraphMode(mode) {
    state.graphMode = mode;
    dom.graphModeBtns.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.graphMode === mode)));
    dom.curveCanvas.setAttribute('aria-description', mode === 'value'
      ? '拖控制点编辑贝塞尔。点击定位。方括号选择手柄，方向键微调。'
      : '横向调影响度，纵向调速度。点击定位。方括号选择手柄，方向键微调。');
    dom.curveCanvas.setAttribute('aria-label', mode === 'value' ? '值曲线编辑区' : '速度曲线编辑区');
  }

  function drawCurveGraph(info, frame) {
    function segment(id, label, preset, start, duration, distance) {
      const bezier = getCurveBezier(preset, id);
      return {
        id, label, start, duration, distance, bezier,
        sampler: window.FastPushBlur.curves.forConfig({ mode: id, bezier }),
      };
    }
    const paired = info.kind === 'switch';
    const scaleChange = 100 * info.scaleChange;
    const share = paired ? info.outDur / (info.outDur + info.inDur) : 1;
    const segments = paired ? [
      segment('out', 'A 离场', info.outP, info.holdA, info.outDur, scaleChange * share),
      segment('in', 'B 入场', info.inP, info.tPeak, info.inDur, scaleChange * (1 - share)),
    ] : [segment('bell', '推镜', info.p, info.holdA, info.dur, scaleChange)];
    const active = frame.activeHalf === 'in' ? segments[1] : segments[0];
    curveEditor.draw({
      key: [state.scope, state.selectedProject, currentPresetKey()].join(':'),
      mode: state.graphMode,
      unit: '%/s',
      origin: info.holdA,
      cut: paired ? info.tPeak : undefined,
      time: state.playTime,
      sampleTime: frame.activeU === null ? state.playTime : active.start + frame.activeU * active.duration,
      segments,
    });
  }

  // =========================================================================
  // NEW PRESET MODAL & RESET ALL
  // =========================================================================
  function openNewPresetModal() {
    const baseKey = isSwitchMode() ? 'VOX_FAST_PUSH_12F' : currentPresetKey();
    const base = state.presets[state.activeLib][baseKey];
    dom.newPresetKey.value = `${baseKey}_CUSTOM`;
    dom.newPresetLabel.value = `${SHORT_LABELS[baseKey] || base.label || baseKey} · 自定义`;
    dom.modalNew.classList.add('open');
    dom.newPresetKey.focus();
    dom.newPresetKey.select();
  }

  dom.btnModalCancel.addEventListener('click', () => dom.modalNew.classList.remove('open'));
  dom.modalNew.addEventListener('click', (e) => { if (e.target === dom.modalNew) dom.modalNew.classList.remove('open'); });
  dom.btnModalConfirm.addEventListener('click', () => {
    const rawKey = dom.newPresetKey.value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!rawKey) return showToast('请输入英文预设标识 Key');
    const lib = state.activeLib;
    if (state.presets[lib][rawKey]) return showToast(`预设 ${rawKey} 已存在`);
    const baseKey = isSwitchMode() ? 'VOX_FAST_PUSH_12F' : currentPresetKey();
    const copy = deepClone(state.presets[lib][baseKey]);
    copy.label = dom.newPresetLabel.value.trim() || rawKey;
    state.presets[lib][rawKey] = copy;
    state.selectedKey[lib] = rawKey;
    dom.modalNew.classList.remove('open');
    markDirty();
    renderPresetPicker();
    renderInspector();
    showToast(`已新建 ${rawKey}，点击右上角「保存到公共库」生效`);
  });

  dom.btnResetAll.addEventListener('click', () => {
    if (!isProjectScope()) return;
    const entry = ensureProjectEntry(state.activeLib);
    entry.overrides = {};
    if (state.activeLib === 'fast-push-blur') {
      entry.switchOut.overrides = {};
      entry.switchIn.overrides = {};
    }
    markDirty();
    renderPresetPicker();
    renderInspector();
    if (state.activeLib === 'screen-moire') rebuildMoirePreview();
    if (state.activeLib === 'bg-presets') rebuildBgPreview();
    showToast('已恢复全部参数跟随公共库默认值');
  });

  // =========================================================================
  // ANIMATION LOOP & EVENTS
  // =========================================================================
  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (state.activeLib === 'fast-push-blur') {
      const info = getTimelineInfo();
      if (state.playing) {
        state.playTime += dt * state.rate;
        if (state.playTime >= info.total) {
          state.playTime %= info.total;
          state.cycleCount++;
        }
      }
      renderFastPushFrame(info);
    } else if (state.activeLib === 'screen-moire') {
      tickMoirePreview(dt);
    } else if (state.activeLib === 'bg-presets') {
      state.bgTime += dt;
      if (state.bgInstance) state.bgInstance.renderAt(state.bgTime);
    }
    requestAnimationFrame(loop);
  }

  dom.scopeBtns.forEach((b) => b.addEventListener('click', () => setScope(b.dataset.scope)));
  dom.libTabs.forEach((t) => t.addEventListener('click', () => switchLibrary(t.dataset.lib)));
  dom.directionalFrame.addEventListener('load', () => {
    if (!dom.directionalFrame.hasAttribute('src')) return;
    directionalReady = true;
    syncDirectionalActivity();
  });
  dom.playbackRate.addEventListener('change', () => { state.rate = Number(dom.playbackRate.value); });
  dom.moireAuto.addEventListener('change', () => { state.moireAutoLoop = dom.moireAuto.checked; });
  dom.moireZoom.addEventListener('input', () => {
    state.moireAutoLoop = false;
    dom.moireAuto.checked = false;
    state.moireScale = Number(dom.moireZoom.value);
  });

  dom.btnNewPreset.addEventListener('click', openNewPresetModal);
  dom.presetSelect.addEventListener('change', () => {
    const lib = state.activeLib;
    let key = dom.presetSelect.value;
    if (lib === 'fast-push-blur' && isProjectScope() && key === SINGLE_PUSH_KEY) {
      const projectPreset = state.projectConfig[lib]?.preset;
      if (projectPreset && state.presets[lib][projectPreset]) key = projectPreset;
    }
    state.selectedKey[lib] = key;
    state.playTime = 0;
    if (isProjectScope() && key !== SWITCH_VIRTUAL_KEY) {
      const entry = ensureProjectEntry(lib);
      if (entry.preset !== key) {
        entry.preset = key;
        markDirty();
      }
    }
    renderPresetPicker();
    renderInspector();
    if (lib === 'screen-moire') rebuildMoirePreview();
    if (lib === 'bg-presets') rebuildBgPreview();
  });

  dom.btnResetCurve.addEventListener('click', () => {
    if (!isProjectScope()) return;
    for (const slot of currentCurveSlots()) {
      const overrides = getActiveOverridesBucket(slot);
      deletePath(overrides, 'bezier');
      deletePath(overrides, 'influence');
    }
    markDirty();
    renderFastPushFrame(getTimelineInfo());
  });

  dom.btnPlay.addEventListener('click', () => {
    state.playing = !state.playing;
    dom.btnPlay.textContent = state.playing ? '⏸' : '▶';
  });

  dom.scrub.addEventListener('input', () => {
    const info = getTimelineInfo();
    state.playing = false;
    dom.btnPlay.textContent = '▶';
    state.playTime = (Number(dom.scrub.value) / 1000) * info.total;
  });

  dom.graphModeBtns.forEach((button) => button.addEventListener('click', () => setGraphMode(button.dataset.graphMode)));
  dom.btnSaveApply.addEventListener('click', saveAndApply);
  dom.btnBindProject.addEventListener('click', bindToProject);

  dom.btnDeletePreset.addEventListener('click', () => {
    const lib = state.activeLib;
    const key = currentPresetKey();
    if (isProjectScope() || isSwitchMode() || BUILTIN_KEYS[lib].has(key)) return;
    delete state.presets[lib][key];
    state.selectedKey[lib] = Object.keys(state.presets[lib])[0];
    markDirty();
    renderPresetPicker();
    renderInspector();
    showToast(`已删除预设 ${key}`);
  });

  dom.btnLiveScene.addEventListener('click', () => toggleScenePreview(dom.scenePreview.hidden));
  dom.btnReloadIframe.addEventListener('click', reloadSceneIframe);
  dom.btnOpenTab.addEventListener('click', () => {
    const url = scenePreviewUrl();
    const tab = window.open(url.href, '_blank');
    if (tab) sceneWindows.set(tab, { origin: url.origin, ready: false });
  });
  dom.btnCloseScene.addEventListener('click', () => {
    toggleScenePreview(false);
    dom.btnLiveScene.focus();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.scenePreview.hidden) {
      toggleScenePreview(false);
      return;
    }
    if (state.activeLib === 'directional-slide') return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveAndApply();
    } else if (e.code === 'Space' && !['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      state.playing = !state.playing;
      dom.btnPlay.textContent = state.playing ? '⏸' : '▶';
    }
  });

  window.addEventListener('resize', () => {
    if (state.activeLib === 'screen-moire') rebuildMoirePreview();
  });

  function renderAll() {
    renderManifestBar();
    renderPresetPicker();
    renderInspector();
    updateSaveButton();
  }

  setGraphMode(state.graphMode);
  renderAll();
  connectServer();
  requestAnimationFrame(loop);
})();
