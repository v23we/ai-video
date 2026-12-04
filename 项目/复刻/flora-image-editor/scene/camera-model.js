(function (root) {
  'use strict';

  const frame = { width: 1920, height: 1080 };
  const cut = 9.18;
  const end = 31.598;
  const fps = 60;
  const precision = (n) => Math.round(n * 1e6) / 1e6;
  const channels = { position: ['x', 'y'], scale: ['zoom'] };
  const groupLabels = { a: '文案与海报', b: 'Luck 与图层' };
  const bounds = { x: [-4000, 10000], y: [-4800, 4800], zoom: [0.35, 4] };
  const eases = {
    linear: { label: '匀速', fn: (t) => t },
    smooth: { label: '平滑起落', fn: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 },
    in: { label: '慢起加速', fn: (t) => t * t * t },
    out: { label: '快进慢停', fn: (t) => 1 - Math.pow(1 - t, 3) },
    strong: { label: '强缓入缓出', fn: (t) => t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2 },
    strongOut: { label: '快速启动缓停', fn: (t) => 1 - Math.pow(1 - t, 4) },
  };

  // The incoming easing belongs to the destination keyframe.
  const tracks = {
    a: [
      ['a-start', '开场文案', 0.00, 478, 558, 1.44],
      ['a-prompt-out', '文案起推', 1.72, 478, 558, 1.44],
      ['a-prompt-close', '文案特写', 1.98, 432, 232, 1.56, 'out'],
      ['a-prompt-hold', '停留在文案', 2.76, 452, 268, 1.54],
      ['a-link', '准备连线', 3.12, 485, 326, 1.54],
      ['a-poster-out', '离开文案', 3.44, 648, 438, 1.48],
      ['a-poster', '到达海报', 4.55, 2612, 314, 1.00, 'strong'],
      ['a-poster-hold', '停留在海报', 8.65, 2612, 314, 1.00],
      ['a-detail', '海报细节', 8.95, 2855, 415, 1.285, 'out'],
      ['a-cut', '切镜前', cut, 2855, 415, 1.310, 'linear'],
    ],
    b: [
      ['b-start', '切到 Luck 文案', cut, 460, 220, 1.38],
      ['b-submit-out', '准备提交', 11.30, 460, 220, 1.38],
      ['b-submit', '提交特写', 11.58, 975, 705, 2.35, 'strongOut'],
      ['b-submit-hold', '停留在提交区', 11.96, 975, 705, 2.35],
      ['b-prompt', '回到提示词', 12.22, 448, 178, 1.72],
      ['b-prompt-hold', '停留在提示词', 12.74, 448, 178, 1.72],
      ['b-link', '准备连到 Luck', 13.15, 518, 392, 1.30, 'strongOut'],
      ['b-luck-out', '离开提示词', 13.45, 548, 392, 1.30],
      ['b-luck', '到达 Luck 卡片', 14.55, 2040, 365, 1.34, 'strong'],
      ['b-tools-out', '靠近工具', 15.32, 2155, 345, 1.36],
      ['b-tools', '分层工具特写', 15.62, 2275, 382, 1.76, 'strongOut'],
      ['b-tools-hold', '停留在分层工具', 16.38, 2275, 382, 1.76],
      ['b-split', '回到 Luck 卡片', 16.56, 2110, 400, 1.46, 'out'],
      ['b-split-hold', '等待图层分离', 16.82, 2110, 400, 1.46],
      ['b-split-wide', '展示分离图层', 17.38, 3050, 400, 0.85, 'strongOut'],
      ['b-editor-out', '准备新建编辑器', 17.90, 3150, 400, 0.85],
      ['b-add', '新建菜单特写', 18.42, 4318, -32, 1.94, 'strong'],
      ['b-add-hold', '停留在新建菜单', 19.16, 4318, -32, 1.94],
      ['b-editor', '到达编辑器', 19.34, 5170, -32, 1.28, 'strongOut'],
      ['b-editor-hold', '停留在编辑器', 19.80, 5170, -32, 1.26],
      ['b-overview', '拉远看编辑器', 20.65, 5170, -70, 0.72],
      ['b-poster', '看到右侧海报', 21.35, 4320, -295, 0.86],
      ['b-poster-link', '海报连到编辑器', 22.30, 4410, -275, 0.86],
      ['b-wide', '展示连线结果', 23.20, 4980, -82, 0.62],
      ['b-wide-hold', '停留在全景', 23.72, 4980, -82, 0.62],
      ['b-edit', '推进到图层操作', 24.35, 5602, -99, 1.07, 'strong'],
      ['b-edit-hold', '图层操作结束', 29.72, 5602, -99, 1.07],
      ['b-reveal', '展示完成画面', 30.22, 5170, -32, 1.665, 'strong'],
      ['b-end', '切到片尾前', 31.60, 5170, -32, 1.725, 'linear'],
    ],
  };
  const byId = new Map();
  for (const [group, rows] of Object.entries(tracks)) {
    tracks[group] = rows.map(([id, label, time, x, y, zoom, ease = 'smooth'], index) => {
      const key = { id, label, time, x, y, zoom, ease, group, index };
      byId.set(id, key);
      return key;
    });
  }

  const fields = ['time', 'x', 'y', 'zoom', 'ease'];
  const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const groupAt = (time) => time < cut ? 'a' : 'b';
  const cutTimes = (group) => group === 'a' ? [0, cut] : [cut, end];
  const customKey = /^([ab])-(p|s)-[a-z0-9-]{4,48}$/;

  function keysFor(group, overrides = {}) {
    const keys = { position: [], scale: [] };
    for (const key of tracks[group]) {
      const entry = overrides[key.id];
      for (const channel of Object.keys(channels)) {
        if (entry?.[channel] === false) continue;
        const base = { ...key, ...entry, channel, fixed: key.index === 0 || key.index === tracks[group].length - 1 };
        keys[channel].push({ ...base, ...entry?.[channel] });
      }
    }
    for (const [id, entry] of Object.entries(overrides)) {
      const match = id.match(customKey);
      if (match?.[1] !== group) continue;
      const channel = match[2] === 'p' ? 'position' : 'scale';
      keys[channel].push({ id, label: '自定关键帧', group, channel, ...entry[channel] });
    }
    for (const lane of Object.values(keys)) lane.sort((a, b) => a.time - b.time);
    return keys;
  }

  function validate(field, value) {
    if (field === 'bezier') {
      return Array.isArray(value) && value.length === 4 && value.every((n) => Number.isFinite(n) && n >= 0 && n <= 1);
    }
    if (field === 'curve') {
      return Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) &&
        value[0] >= 0 && value[1] <= 1 && value[1] - value[0] > 1e-10;
    }
    if (field === 'ease') return typeof value === 'string' && Object.hasOwn(eases, value);
    const range = bounds[field];
    return typeof value === 'number' && Number.isFinite(value) &&
      (field === 'time' || (range && value >= range[0] && value <= range[1]));
  }

  function cleanChannel(patch, channel, base) {
    const allowed = ['time', 'ease', ...channels[channel], 'bezier', 'curve'];
    if (!record(patch) || Object.keys(patch).some((field) => !allowed.includes(field) || !validate(field, patch[field]))) {
      throw new Error('关键帧参数超出范围。');
    }
    if (!base && (!Number.isFinite(patch.time) || channels[channel].some((field) => !Number.isFinite(patch[field])))) {
      throw new Error('新关键帧需要时间和画面数值。');
    }
    const clean = {};
    for (const field of allowed) {
      if (!Object.hasOwn(patch, field)) continue;
      const value = patch[field];
      if (field === 'curve') {
        if (value[0] !== 0 || value[1] !== 1) clean.curve = [...value];
      } else if (field === 'bezier') {
        clean.bezier = value.map(precision);
      } else {
        const next = field === 'ease' ? value : precision(value);
        if (next !== base?.[field]) clean[field] = next;
      }
    }
    return clean;
  }

  function normalize(overrides) {
    if (!record(overrides)) throw new Error('需要一组摄影机关键帧。');
    const clean = {};
    for (const id of Object.keys(overrides).sort()) {
      const value = overrides[id];
      const key = byId.get(id);
      if (!record(value)) throw new Error('无效的摄影机关键帧。');
      if (!key) {
        const match = id.match(customKey);
        const channel = match?.[2] === 'p' ? 'position' : 'scale';
        if (!match || Object.keys(value).length !== 1 || !Object.hasOwn(value, channel)) throw new Error('找不到摄影机关键帧 ' + id);
        clean[id] = { [channel]: cleanChannel(value[channel], channel) };
        continue;
      }

      const entry = {};
      for (const field of Object.keys(value)) {
        if (!fields.includes(field) && !Object.hasOwn(channels, field)) throw new Error('无效的摄影机参数。');
      }
      for (const field of fields) {
        if (!Object.hasOwn(value, field)) continue;
        if (!validate(field, value[field])) throw new Error(key.label + '的参数超出范围。');
        const next = field === 'ease' ? value[field] : precision(value[field]);
        if (next !== key[field]) entry[field] = next;
      }
      for (const channel of Object.keys(channels)) {
        if (!Object.hasOwn(value, channel)) continue;
        if (value[channel] === false) { entry[channel] = false; continue; }
        const patch = cleanChannel(value[channel], channel, { ...key, ...entry });
        if (Object.keys(patch).length) entry[channel] = patch;
      }
      if (Object.keys(entry).length) clean[id] = entry;
    }

    for (const group of Object.keys(tracks)) {
      const boundary = tracks[group];
      const first = boundary[0];
      const last = boundary.at(-1);
      for (const lane of Object.values(keysFor(group, clean))) {
        if (lane[0]?.id !== first.id || lane[0].time !== first.time ||
          lane.at(-1)?.id !== last.id || lane.at(-1).time !== last.time) {
          throw new Error('场景边界的关键帧时间固定。');
        }
        const [, endTime] = cutTimes(group);
        if (lane.slice(1, -1).some((key, index) => key.time <= lane[index].time || key.time >= endTime)) {
          throw new Error('这个时间已有关键帧，或超出了场景范围。');
        }
      }
    }
    return clean;
  }

  function bezierValue(x, [x1, y1, x2, y2]) {
    if (x <= 0 || x >= 1) return x;
    const point = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
      const t = (lo + hi) / 2;
      if (point(t, x1, x2) < x) lo = t;
      else hi = t;
    }
    return point((lo + hi) / 2, y1, y2);
  }

  function progress(key, u) {
    const ease = key.bezier ? (x) => bezierValue(x, key.bezier) : eases[key.ease || 'smooth'].fn;
    const [lo, hi] = key.curve || [0, 1];
    const e0 = ease(lo);
    const e1 = ease(hi);
    return e1 === e0 ? u : (ease(lo + (hi - lo) * u) - e0) / (e1 - e0);
  }

  function sampleLane(time, keys, names) {
    const index = keys.findIndex((key) => key.time >= time);
    const next = keys[index] || keys.at(-1);
    if (index <= 0 || time === next.time) return Object.fromEntries(names.map((name) => [name, next[name]]));
    const before = keys[index - 1];
    const u = (time - before.time) / (next.time - before.time);
    const weight = progress(next, u);
    return Object.fromEntries(names.map((name) => [name, before[name] + (next[name] - before[name]) * weight]));
  }

  function sample(time, lanes) {
    const { x: cx, y: cy } = sampleLane(time, lanes.position, channels.position);
    const { zoom } = sampleLane(time, lanes.scale, channels.scale);
    return { cx, cy, zoom };
  }

  function compile(overrides) {
    const a = keysFor('a', overrides);
    const b = keysFor('b', overrides);
    return (time) => sample(time, time < cut ? a : b);
  }

  function edit(overrides, key, patch) {
    const entry = overrides[key.id] || {};
    const next = { ...entry[key.channel], ...patch };
    if (Object.hasOwn(patch, 'ease') && !Object.hasOwn(patch, 'bezier')) delete next.bezier;
    if ((Object.hasOwn(patch, 'ease') || Object.hasOwn(patch, 'bezier')) && !Object.hasOwn(patch, 'curve')) delete next.curve;
    return { ...overrides, [key.id]: { ...entry, [key.channel]: next } };
  }

  function insert(overrides, group, channel, time, id) {
    const lane = keysFor(group, overrides)[channel];
    const index = lane.findIndex((key) => key.time > time);
    const next = lane[index];
    const before = lane[index - 1];
    if (!next || !before) throw new Error('请在场景内打关键帧。');
    const [lo, hi] = next.curve || [0, 1];
    const mid = lo + (hi - lo) * ((time - before.time) / (next.time - before.time));
    const value = sampleLane(time, lane, channels[channel]);
    return {
      ...edit(overrides, next, { curve: [mid, hi] }),
      [id]: { [channel]: { time, ...value, ease: next.ease || 'smooth',
        ...(next.bezier && { bezier: next.bezier }), curve: [lo, mid] } },
    };
  }

  function remove(overrides, key) {
    const { id, group, channel } = key;
    const lane = keysFor(group, overrides)[channel];
    const after = lane[lane.findIndex((entry) => entry.id === id) + 1];
    const next = { ...overrides };
    if (byId.has(id)) next[id] = { ...next[id], [channel]: false };
    else delete next[id];
    if (key.curve && after?.curve && key.ease === (after.ease || 'smooth') &&
      JSON.stringify(key.bezier) === JSON.stringify(after.bezier) &&
      Math.abs(key.curve[1] - after.curve[0]) < 1e-9) {
      return edit(next, after, { curve: [key.curve[0], after.curve[1]] });
    }
    return next;
  }

  function shotRange(group, lanes, toTimeline) {
    const keys = Object.values(lanes).flat().filter((key) => !key.fixed);
    if (!keys.length) return null;
    const times = keys.map((key) => toTimeline(key.time));
    const start = Math.min(...times);
    const end = Math.max(...times);
    const [inPoint, outPoint] = cutTimes(group).map(toTimeline);
    return { start, end,
      minFrames: Math.min(0, Math.ceil((inPoint - start) * fps + 1 - 1e-6)),
      maxFrames: Math.max(0, Math.floor((outPoint - end) * fps - 1 + 1e-6)) };
  }

  function moveShot(overrides, lanes, frames, toTimeline, toSource) {
    const next = { ...overrides };
    const delta = frames / fps;
    for (const lane of Object.values(lanes)) {
      for (const key of lane) {
        if (key.fixed || overrides[key.id]?.[key.channel] === false || (!byId.has(key.id) && !overrides[key.id])) continue;
        const time = toSource(toTimeline(key.time) + delta);
        const entry = next[key.id] || {};
        next[key.id] = { ...entry, [key.channel]: { ...entry[key.channel], time } };
      }
    }
    return next;
  }

  const api = { frame, fps, cut, end, groupLabels, bounds, eases, tracks,
    groupAt, cutTimes, keysFor, normalize, sample, compile, edit, insert, remove, progress, shotRange, moveShot };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FloraCameraModel = api;
})(globalThis);
