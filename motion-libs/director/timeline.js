/* Compile semantic time anchors against a parsed BeatSheet. All times are seconds. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MotionTimeline = factory();
})(globalThis, function () {
  'use strict';

  const lockTolerance = 1e-6;
  const boundaryTolerance = 1e-9;
  const semanticPoints = ['arrival', 'peak', 'release', 'state'];
  const isName = value => typeof value === 'string' && value.trim().length > 0;
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

  function fail(code, label, message) {
    const error = new Error(`${label}：${message}`);
    error.code = code;
    throw error;
  }

  function readAnchor(at, label) {
    if (Number.isFinite(at) || isName(at)) return { kind: 'absolute', value: at };
    if (!isObject(at)) fail('INVALID_ANCHOR', label, 'at 需要秒数、音乐卡点或相对动作引用。');

    const offset = at.offset === undefined ? 0 : at.offset;
    if (!Number.isFinite(offset)) fail('INVALID_ANCHOR', label, 'offset 需要是有限秒数。');
    if (isName(at.beat) && at.ref === undefined && at.point === undefined) {
      return { kind: 'beat', value: at.beat, offset };
    }
    if (!isName(at.ref) || at.beat !== undefined) {
      fail('INVALID_ANCHOR', label, '相对时间只能指定 ref 或 beat 之一。');
    }
    const point = at.point === undefined ? 'start' : at.point;
    if (!['start', 'end', ...semanticPoints].includes(point)) {
      fail('INVALID_ANCHOR', label, '无法识别动作时间点 ' + point);
    }
    return { kind: 'ref', value: at.ref, point, offset };
  }

  function readPoints(node, label, duration) {
    const points = new Map([['start', 0], ['end', duration]]);
    if (node.milestones === undefined) return points;
    if (!isObject(node.milestones)) fail('INVALID_MILESTONE', label, 'milestones 需要是对象。');
    for (const [point, value] of Object.entries(node.milestones)) {
      if (!semanticPoints.includes(point)) fail('INVALID_MILESTONE', label, '无法识别里程点 ' + point);
      let time = value;
      if (isObject(value)) {
        const { progress } = value;
        if (!Number.isFinite(progress) || progress < 0 || progress > 1) {
          fail('INVALID_MILESTONE', label, point + ' 的 progress 需要在 0 到 1 之间。');
        }
        time = progress * duration;
      }
      if (!Number.isFinite(time) || time < 0 || time > duration) {
        fail('INVALID_MILESTONE', label, point + ' 需要落在动作时长内。');
      }
      points.set(point, time);
    }
    return points;
  }

  function compile(nodes, beats) {
    if (!Array.isArray(nodes)) throw new TypeError('动作列表需要是数组。');
    if (!Number.isFinite(beats?.duration) || beats.duration <= 0 || typeof beats.timeOf !== 'function') {
      throw new TypeError('需要已解析的 BeatSheet。');
    }
    const byId = new Map();
    const entries = nodes.map((node, index) => {
      const fallbackLabel = '动作 #' + (index + 1);
      if (!isObject(node)) fail('INVALID_NODE', fallbackLabel, '动作需要是对象。');
      const { id, duration = 0, lockBeat } = node;
      if (id !== undefined && !isName(id)) fail('INVALID_NODE', fallbackLabel, 'id 需要是非空字符串。');
      const label = id ?? fallbackLabel;
      if (byId.has(id)) fail('DUPLICATE_ID', label, '动作 id 重复。');
      if (!Number.isFinite(duration) || duration < 0) fail('INVALID_NODE', label, 'duration 需要是非负秒数。');
      if (lockBeat !== undefined && !isName(lockBeat)) fail('INVALID_ANCHOR', label, 'lockBeat 需要是卡点 id。');
      const entry = { node, label, duration, anchor: readAnchor(node.at, label), points: readPoints(node, label, duration) };
      if (id !== undefined) byId.set(id, entry);
      return entry;
    });

    function resolveBeat(value, label) {
      try { return beats.timeOf(value); }
      catch (error) { return fail('UNKNOWN_TIME', label, error.message); }
    }

    function bound(time, label, point) {
      if (!Number.isFinite(time) || time < -boundaryTolerance || time > beats.duration + boundaryTolerance) {
        fail('OUT_OF_RANGE', label, `${point} ${time}s 超出片长 0–${beats.duration}s。`);
      }
      return Math.min(beats.duration, Math.max(0, time));
    }

    function resolveEntry(entry) {
      const { node, label, anchor, dependency, duration } = entry;
      let time;
      if (dependency) {
        const point = dependency.points.get(anchor.point);
        if (point === undefined) {
          fail('UNKNOWN_MILESTONE', label, `动作 ${dependency.label} 缺少时间点 ${anchor.point}。`);
        }
        time = dependency.time + point + anchor.offset;
      } else {
        time = resolveBeat(anchor.value, label) + (anchor.offset ?? 0);
      }
      if (node.lockBeat !== undefined) {
        const locked = resolveBeat(node.lockBeat, label);
        if (Math.abs(time - locked) > lockTolerance) {
          fail('BEAT_CONFLICT', label, `计算时间 ${time.toFixed(6)}s 与锁定卡点 ${node.lockBeat} 的 ${locked.toFixed(6)}s 冲突。`);
        }
        time = locked;
      }
      entry.time = bound(time, label, '开始');
      entry.endTime = bound(entry.time + duration, label, '结束');
    }

    for (const entry of entries) {
      if (entry.anchor.kind !== 'ref') continue;
      entry.dependency = byId.get(entry.anchor.value);
      if (!entry.dependency) fail('UNKNOWN_REF', entry.label, '找不到引用动作 ' + entry.anchor.value);
    }
    for (const entry of entries) {
      if (entry.time !== undefined) continue;
      const path = [];
      const visited = new Map();
      let item = entry;
      while (item && item.time === undefined) {
        if (visited.has(item)) {
          const cycle = [...path.slice(visited.get(item)), item].map(member => member.label).join(' → ');
          fail('DEPENDENCY_CYCLE', entry.label, '动作依赖形成循环 ' + cycle);
        }
        visited.set(item, path.length);
        path.push(item);
        item = item.dependency;
      }
      while (path.length) resolveEntry(path.pop());
    }

    return entries.map(({ node, time, endTime }) => ({ ...node, time, endTime })).sort((a, b) => a.time - b.time);
  }

  // A lock confirms the semantic anchor and snaps it to the exact beat within lockTolerance.
  // Explicit milestone offsets or progress are measured from the node's start.
  return { compile, lockTolerance };
});
