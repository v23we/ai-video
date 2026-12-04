(function (root) {
  'use strict';

  const camera = typeof module === 'object' && module.exports ? require('./camera-model.js') : root.FloraCameraModel;
  const round = (value) => Math.round(value * 1000) / 1000;
  const arc = (value) => ({ label: '路径弧度', value, min: -0.3, max: 0.3, step: 0.01, unit: '' });
  const easing = { label: '速度曲线', value: 'original', options: [
    ['original', '原曲线'], ['linear', '匀速'], ['out', '快进慢停'], ['in', '慢起加速'], ['smooth', '平滑起落'],
  ] };
  const pathFields = (value) => ({ arc: arc(value), ease: easing });
  const clips = [
    { id: 'text-to-poster', label: '文案 → 海报', track: '连接线', start: 3.50, duration: 0.88,
      window: [3.08, 5.18], target: '#port-text1-out', fields: pathFields(-0.10),
      wire: { group: 'a', from: [913, 501], to: [1904, 418], click: 5.36, latestClick: 5.88 } },
    { id: 'prompt-to-luck', label: '提示词 → Luck', track: '连接线', start: 13.42, duration: 0.94,
      window: [13.05, 14.90], target: '#port-text2-out', fields: pathFields(-0.12),
      wire: { group: 'b', from: [1009, 411], to: [1535, 399], click: 15.02, latestClick: 15.42 } },
    { id: 'luck-to-editor', label: 'Luck → 新建编辑器', track: '连接线', start: 18.02, duration: 0.32,
      window: [17.85, 19.02], target: '#add-block-menu', fields: pathFields(-0.15),
      wire: { group: 'b', from: [3866, 400], to: [4120, 66], click: 19.06, latestClick: 19.48 } },
    { id: 'poster-to-editor', label: '海报 → 编辑器', track: '连接线', start: 21.60, duration: 0.56,
      window: [20.85, 22.90], target: '#node-hero2', fields: pathFields(0.14),
      wire: { group: 'b', from: [3910, -682], to: [4480, -32], click: 23.71, latestClick: 24.04 } },
    { id: 'inspector-scroll', label: '属性面板滚动', track: '图层', start: 24.72, duration: 0.46,
      window: [24.42, 25.60], target: '#inspector-scroll', fields: {
        scrollDistance: { label: '滚动距离（像素）', value: 356, min: 0, max: 400, step: 1 },
      } },
    { id: 'resize-poster', label: '拉角缩小图层', track: '图层', start: 26.86, duration: 0.98,
      window: [25.60, 27.86], target: '#le-select-box', fields: { ease: easing } },
    { id: 'move-luck', label: '拖动 Luck 图层', track: '图层', start: 28.20, duration: 0.74,
      window: [27.86, 29.60], target: '#le-luck-layer', fields: {
        landingAmount: { label: '松手回弹', value: 0.065, min: 0, max: 0.16, step: 0.005, unit: '' },
        documentLag: { label: '跟随滞后（秒）', value: 0.046, min: 0, max: 0.14, step: 0.002, unit: 's' },
        tiltGain: { label: '光标摇曳', value: 0.015, min: 0, max: 0.06, step: 0.001, unit: '' },
        documentSway: { label: '图层摇晃', value: 0.55, min: 0, max: 1, step: 0.05, unit: '' },
      } },
  ];
  const byId = new Map(clips.map((clip) => [clip.id, clip]));
  const duration = 37.371;
  const gap = 0.02;
  const minDuration = 0.08;
  const clickDelay = 0.12;
  const maxWaypoints = 12;
  const prefix = 'window.FLORA_ADJUSTMENTS = ';
  const smooth = [0.65, 0, 0.35, 1];
  const isRecord = (object) => object !== null && typeof object === 'object' && !Array.isArray(object);

  function defaults(clip) {
    return {
      start: clip.start, duration: clip.duration,
      ...Object.fromEntries(Object.entries(clip.fields).map(([key, field]) => [key, field.value])),
      ...(clip.wire && { click: clip.wire.click, waypoints: [] }),
    };
  }

  function settingsFor(clip, adjustments) {
    return { ...defaults(clip), ...adjustments[clip.id] };
  }

  function limits(clip) {
    const [left, right] = clip.window;
    return { left: round(left + gap), right: round(right - gap) };
  }

  function wireTiming(clip, adjustments) {
    const { start, duration, click } = settingsFor(clip, adjustments);
    const end = round(start + duration);
    const firstClick = round(end + clickDelay);
    return { start, end, click: Math.max(click, firstClick), firstClick };
  }

  function normalizeWaypoints(points) {
    if (!Array.isArray(points) || points.length > maxWaypoints || points.some((point) => !isRecord(point) ||
      typeof point.at !== 'number' || !(point.at >= 0.015 && point.at <= 0.985) ||
      typeof point.x !== 'number' || point.x < -4000 || point.x > 10000 || !Number.isFinite(point.x) ||
      typeof point.y !== 'number' || point.y < -4800 || point.y > 4800 || !Number.isFinite(point.y))) {
      throw new Error('光标经过点超出范围。');
    }
    const normalized = points.map(({ at, x, y }) => ({ at: round(at), x: round(x), y: round(y) }))
      .sort((a, b) => a.at - b.at);
    if (normalized.some((point, i) => i > 0 && point.at - normalized[i - 1].at < 0.014999)) {
      throw new Error('两个光标经过点的时间太接近。');
    }
    return normalized;
  }

  function normalize(adjustments) {
    if (!isRecord(adjustments)) throw new Error('需要一组 Flora 动作参数。');
    const clean = {};
    for (const [id, patch] of Object.entries(adjustments)) {
      if (id === 'camera') {
        const keys = camera.normalize(patch);
        if (Object.keys(keys).length) clean.camera = keys;
        continue;
      }
      const clip = byId.get(id);
      if (!clip || !isRecord(patch)) throw new Error('无效的动作：' + id);
      const original = defaults(clip);
      const current = {};
      for (const [key, value] of Object.entries(patch)) {
        if (!Object.hasOwn(original, key)) throw new Error(clip.label + '不支持参数 ' + key);
        if (key === 'waypoints') {
          const points = normalizeWaypoints(value);
          if (points.length) current.waypoints = points;
          continue;
        }
        if (key === 'click' && (!Number.isFinite(value) || value < limits(clip).left || value > clip.wire.latestClick)) {
          throw new Error(clip.label + '的单击时间超出范围。');
        }
        const field = clip.fields[key];
        const valid = field?.options
          ? field.options.some(([option]) => option === value)
          : typeof value === 'number' && Number.isFinite(value) &&
            (!field || (value >= field.min - 1e-8 && value <= field.max + 1e-8));
        if (!valid) throw new Error(clip.label + '的参数超出范围。');
        const next = typeof value === 'number' ? round(value) : value;
        if (next !== original[key]) current[key] = next;
      }
      const { start, duration } = { ...original, ...current };
      const { left, right } = limits(clip);
      if (start < left || duration < minDuration || round(start + duration) > right) {
        throw new Error(clip.label + '的起止时间超出这个镜头。');
      }
      if (Object.keys(current).length) clean[id] = current;
    }
    const result = Object.fromEntries(clips.filter(({ id }) => clean[id]).map(({ id }) => [
      id, Object.fromEntries(Object.entries(clean[id]).sort(([a], [b]) => a.localeCompare(b))),
    ]));
    if (clean.camera) result.camera = clean.camera;
    return result;
  }

  function parse(text) {
    const body = text.split(/\r?\n/).filter((line) => !line.trimStart().startsWith('//')).join('\n').trim();
    if (!body.startsWith(prefix) || !body.endsWith(';')) throw new Error('请使用 Flora 的 adjustments.js。');
    return normalize(JSON.parse(body.slice(prefix.length, -1)));
  }

  function serialize(adjustments) {
    return '// Flora 项目调整。手动面板和 Codex 共用此文件。\n' +
      prefix + JSON.stringify(normalize(adjustments), null, 2) + ';\n';
  }

  function retime(adjustments, inverse = false) {
    const ranges = clips.flatMap((clip) => {
      if (clip.wire) return [];
      const { start, duration } = settingsFor(clip, adjustments);
      if (start === clip.start && duration === clip.duration) return [];
      return [{
        out: [clip.window[0], start, round(start + duration), clip.window[1]],
        source: [clip.window[0], clip.start, round(clip.start + clip.duration), clip.window[1]],
      }];
    });
    return (time) => {
      const range = ranges.find(({ out }) => time > out[0] && time < out[3]);
      if (!range) return time;
      const from = inverse ? range.source : range.out;
      const to = inverse ? range.out : range.source;
      const i = time < from[1] ? 0 : time < from[2] ? 1 : 2;
      return to[i] + (to[i + 1] - to[i]) * (time - from[i]) / (from[i + 1] - from[i]);
    };
  }

  function compileDrag(compile, settings, id, adjustments) {
    const patch = adjustments[id];
    if (patch?.arc === undefined && !patch?.ease) return compile(settings);
    const actions = settings.actions.map((action) => {
      if (action.type !== 'drag') return action;
      const ease = patch.ease === 'smooth' ? smooth : patch.ease || action.ease;
      return { ...action, arc: patch.arc ?? action.arc, ease };
    });
    return compile({ ...settings, actions });
  }

  function compileWire(compile, cursor, origin, clip, adjustments) {
    const timing = wireTiming(clip, adjustments);
    const { arc, ease, waypoints } = settingsFor(clip, adjustments);
    const baseEnd = clip.start + clip.duration;
    const offset = timing.click - clip.wire.click;
    const map = (time) => {
      if (time <= clip.start) return origin + (time - origin) * (timing.start - origin) / (clip.start - origin);
      if (time <= baseEnd) return timing.start + (time - clip.start) * (timing.end - timing.start) / clip.duration;
      if (time < clip.wire.click) return timing.end + (time - baseEnd) * (timing.click - timing.end) / (clip.wire.click - baseEnd);
      return time + offset;
    };
    const actions = cursor.actions.map((action) => {
      const at = origin + action.at;
      const start = map(at);
      const next = { ...action, at: start - origin };
      if (action.duration) next.duration = map(at + action.duration) - start;
      if (action.type === 'drag') {
        next.arc = arc;
        next.ease = ease === 'original' ? action.ease : ease === 'smooth' ? smooth : ease;
        if (waypoints.length) next.waypoints = waypoints.map(({ at, x, y }) => ({ at, to: [x, y] }));
      }
      return next;
    });
    return { ...timing, sample: compile({ ...cursor, actions, duration: cursor.duration + Math.max(0, offset) }) };
  }

  function swayOptions(options, adjustments) {
    const { start, duration, ...physics } = adjustments['move-luck'] || {};
    return { ...options, ...physics };
  }

  const api = { clips, byId, duration, minDuration, maxWaypoints, round, limits, settingsFor, normalize, parse, serialize,
    retime, compileDrag, compileWire, wireTiming, swayOptions, camera };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FloraAdjustmentModel = api;
})(globalThis);
