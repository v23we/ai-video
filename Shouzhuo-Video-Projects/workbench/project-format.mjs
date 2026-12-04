export const FORMAT = 'motion-workbench/v1';
export const EDIT_FORMAT = 'motion-workbench-edits/v1';
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const isNumber = Number.isFinite;
export const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,90}$/.test(id) && !Object.hasOwn(Object.prototype, id);
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export const isBezier = points => Array.isArray(points) && points.length === 4 &&
  points.every((n, i) => isNumber(n) && (i % 2 ? n >= -0.5 && n <= 1.8 : n >= 0 && n <= 1));

export function readManifest(raw) {
  if (!isRecord(raw) || raw.format !== FORMAT || !validId(raw.id) || typeof raw.title !== 'string' || !raw.title.trim()) {
    throw new Error('项目描述需要 format、id 和 title。');
  }
  if (typeof raw.entry !== 'string' || !/\.html?$/i.test(raw.entry) ||
      raw.entry.split('/').some(part => !part || part.startsWith('.') || /[\\?#:%]/.test(part))) {
    throw new Error('entry 必须是文件夹内的 HTML 相对路径。');
  }
  if (!integer(raw.fps, 1, 120) || !integer(raw.width, 1, 8192) || !integer(raw.height, 1, 8192) ||
      !integer(raw.durationFrames, 1, raw.fps * 1800)) {
    throw new Error('请检查 fps、width、height 和 durationFrames。');
  }
  const ids = new Set();
  function timed(items = [], marker = false) {
    if (!Array.isArray(items) || items.length > 2000) throw new Error('时间轴列表无效或超过 2000 项。');
    return items.map(item => {
      if (!isRecord(item) || !validId(item.id) || ids.has(item.id) ||
          !integer(item.startFrame, 0, raw.durationFrames) || (!marker &&
          !integer(item.durationFrames, 1, raw.durationFrames - item.startFrame))) {
        throw new Error('时间轴项的 ID、起始帧或持续帧数无效。');
      }
      ids.add(item.id);
      return {
        id: item.id, label: typeof item.label === 'string' ? item.label : item.id,
        kind: typeof item.kind === 'string' ? item.kind : 'move',
        track: typeof item.track === 'string' ? item.track : '动效',
        startFrame: item.startFrame, durationFrames: marker ? 0 : item.durationFrames
      };
    });
  }
  const basicClips = timed(raw.clips);
  const clips = basicClips.map((item, i) => {
    const original = raw.clips[i];
    if (original.bezier !== undefined && !isBezier(original.bezier)) throw new Error(`「${item.id}」的贝塞尔控制点无效。`);
    const properties = original.properties ?? [];
    const propIds = new Set();
    if (!Array.isArray(properties) || properties.length > 32) throw new Error(`「${item.id}」的属性列表无效。`);
    return {
      ...item, bezier: original.bezier, timing: 'absolute', canDuration: true,
      properties: properties.map(p => {
        if (!isRecord(p) || !validId(p.id) || propIds.has(p.id) ||
            ![p.min, p.max, p.default, p.step ?? 1].every(isNumber) ||
            p.max <= p.min || p.default < p.min || p.default > p.max || (p.step ?? 1) <= 0) {
          throw new Error(`「${item.id}」的属性范围无效。`);
        }
        propIds.add(p.id);
        return { id: p.id, label: typeof p.label === 'string' ? p.label : p.id,
          min: p.min, max: p.max, step: p.step ?? 1, default: p.default };
      })
    };
  });
  return { id: raw.id, title: raw.title.trim(), entry: raw.entry, fps: raw.fps, width: raw.width, height: raw.height,
    duration: raw.durationFrames / raw.fps, clips, shots: timed(raw.shots), markers: timed(raw.markers, true) };
}

export function readEdits(raw, id) {
  if (!isRecord(raw) || raw.format !== EDIT_FORMAT || raw.projectId !== id) {
    throw new Error('这份调整配置与当前项目不匹配。');
  }
  const events = Object.create(null);
  for (const [key, value] of Object.entries(raw.events ?? {})) {
    if (!validId(key) || !isRecord(value)) continue;
    events[key] = {};
    for (const field of ['offset', 'startFrame', 'durationFrames']) {
      if (Number.isInteger(value[field]) && Math.abs(value[field]) <= 216000) events[key][field] = value[field];
    }
    if (isBezier(value.bezier)) events[key].bezier = value.bezier;
    if (isRecord(value.params)) {
      events[key].params = Object.fromEntries(Object.entries(value.params).filter(([k, v]) => validId(k) && isNumber(v)));
    }
  }
  const enter = {};
  const ranges = { s0: [0.1, 1.5], dy: [0, 1.5], blur: [0, 1], settle: [1, 180], hz: [0.5, 8], zeta: [0.1, 1.5] };
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = raw.enter?.[key];
    if (isNumber(value)) enter[key] = key === 'settle' ? Math.round(clamp(value, min, max)) : clamp(value, min, max);
  }
  if (['50% 80%', '50% 50%', '50% 100%', '0% 0%'].includes(raw.enter?.origin)) enter.origin = raw.enter.origin;
  return {
    format: EDIT_FORMAT, projectId: id, events, enter,
    fps: integer(raw.fps, 1, 120) ? raw.fps : null,
    durationSeconds: isNumber(raw.durationSeconds) && raw.durationSeconds > 0 && raw.durationSeconds <= 1800 ? raw.durationSeconds : null
  };
}

export function resolveClips(project, edits) {
  const last = Math.round(project.duration * project.fps);
  return project.clips.map(clip => {
    const change = edits.events[clip.id] ?? {};
    const startFrame = clamp(change.startFrame ?? clip.startFrame, 0, last - 1);
    const durationFrames = clamp(change.durationFrames ?? clip.durationFrames, 1, last - startFrame);
    const params = Object.fromEntries(clip.properties.map(p => [
      p.id, clamp(change.params?.[p.id] ?? p.default, p.min, p.max)
    ]));
    return { ...clip, startFrame, durationFrames, bezier: clip.bezier && (change.bezier ?? clip.bezier), params };
  });
}
