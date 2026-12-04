/* Sample a cursor at any time. Compatible with classic scripts and CommonJS. */
(function (root) {
  'use strict';
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const profiles = {
    desktop: { press: 0.05, depth: 0.2, release: 0.17, mode: 'cosine', hz: 2.4, damping: 0.43, tilt: 0.021, maxAngle: 26 },
    recreation: { press: 2 / 30, depth: 0.18, release: 0.52, mode: 'spring', pressHz: 3.6, pressDamping: 0.5, hz: 2.4, damping: 0.8, tilt: 0.026, maxAngle: 28 },
    world: { press: 0.06, depth: 0.18, release: 0.2, mode: 'cosine', hz: 2.4, damping: 0.36, tilt: 0.02, maxAngle: 30 }
  };
  function bezier([x1, y1, x2, y2]) {
    const polynomial = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
    return x => {
      if (x <= 0 || x >= 1) return clamp(x);
      let a = 0, b = 1;
      for (let i = 0; i < 18; i++) {
        const m = (a + b) / 2;
        if (polynomial(m, x1, x2) < x) a = m; else b = m;
      }
      return polynomial((a + b) / 2, y1, y2);
    };
  }
  function easeOf(value) {
    if (Array.isArray(value) && value.length === 4 && value.every(Number.isFinite) &&
        value[0] === clamp(value[0]) && value[2] === clamp(value[2])) return bezier(value);
    const modes = {
      in: t => t ** 3, out: t => 1 - (1 - t) ** 3, linear: t => t,
      spring: t => t === 1 ? 1 : 1 - Math.exp(-5.8 * t) * Math.cos(9 * t)
    };
    return modes[value] ?? bezier([0.65, 0, 0.35, 1]);
  }
  function rebound(profile, elapsed, depth) {
    if (elapsed <= 0) return 1 - depth;
    const u = clamp(elapsed / profile.release);
    if (u >= 1) return 1;
    if (profile.mode === 'cosine') return 1 - depth * Math.cos(u * Math.PI / 2) + 0.025 * Math.sin(u * Math.PI);
    const z = clamp(profile.pressDamping, 0.01, 0.99);
    const w = 2 * Math.PI * profile.pressHz, q = Math.sqrt(1 - z * z);
    return 1 - depth * Math.exp(-w * z * elapsed) * (Math.cos(w * q * elapsed) + z / q * Math.sin(w * q * elapsed));
  }
  function amount(profile, action, time) {
    const elapsed = time - action.at;
    if (elapsed < 0) return 1;
    const depth = clamp(action.depth ?? profile.depth, 0, 0.8);
    const down = Math.max(0.001, action.press ?? profile.press);
    if (elapsed < down) return 1 - depth * elapsed / down;
    const release = action.type === 'click' ? down : Math.max(down, action.duration);
    return elapsed < release ? 1 - depth : rebound(profile, elapsed - release, depth);
  }

  function pathThrough(from, to, waypoints, ease) {
    const points = [{ at: 0, to: from }, ...waypoints.map(({ at, to }) => ({ at: ease(at), to })), { at: 1, to }];
    if (points.some((point, i) => !Array.isArray(point.to) || point.to.length !== 2 || !point.to.every(Number.isFinite) ||
        !Number.isFinite(point.at) || (i > 0 && point.at <= points[i - 1].at))) {
      throw new Error('Cursor waypoints require finite coordinates and increasing times.');
    }
    const slopes = points.slice(1).map((b, i) => b.to.map((value, axis) => (value - points[i].to[axis]) / (b.at - points[i].at)));
    const tangents = [slopes[0], ...slopes.slice(1).map((next, i) => next.map((s, axis) => {
      const previous = slopes[i][axis];
      return s * previous > 0 ? 2 / (1 / s + 1 / previous) : 0;
    })), slopes.at(-1)];
    return (p) => {
      if (p <= 0) return from;
      if (p >= 1) return to;
      const i = points.findIndex((point) => point.at >= p) - 1;
      const a = points[i], b = points[i + 1];
      const span = b.at - a.at, u = (p - a.at) / span;
      return a.to.map((start, axis) => {
        const end = b.to[axis];
        const value = lerp(start, end, u * u * (3 - 2 * u)) +
          span * u * (1 - u) * ((1 - u) * tangents[i][axis] - u * tangents[i + 1][axis]);
        return clamp(value, Math.min(start, end), Math.max(start, end));
      });
    };
  }

  function pivotAt(moves, initial, time) {
    const segment = moves.findLast(m => m.at <= time);
    if (!segment) return initial;
    const p = segment.ease(clamp((time - segment.at) / segment.duration));
    if (segment.path) return segment.path(p);
    const [x, y] = segment.from, [tx, ty] = segment.to;
    const k = Math.sin(Math.PI * clamp(p)) * segment.arc;
    return [lerp(x, tx, p) - (ty - y) * k, lerp(y, ty, p) + (tx - x) * k];
  }
  function compile(clip) {
    if (!Number.isFinite(clip.duration) || clip.duration <= 0 || clip.duration > 120) {
      throw new Error('duration must be greater than zero and at most 120 seconds.');
    }
    const profile = { ...(profiles[clip.profile] ?? profiles.recreation), ...clip.physics };
    const initial = clip.start ?? [400, 225];
    const moves = [], presses = [], holds = [], styles = [], visibility = [];
    const actions = [...clip.actions].sort((a, b) => a.at - b.at);
    for (const action of actions) {
      if (!Number.isFinite(action.at) || action.at < 0 || action.at > clip.duration) throw new Error('Action time is outside the clip.');
      const ranged = ['move', 'hold', 'drag'].includes(action.type);
      if (ranged && (!Number.isFinite(action.duration) || action.duration <= 0 || action.at + action.duration > clip.duration + 1e-8)) {
        throw new Error('A move, hold or drag needs a positive duration inside the clip.');
      }
      if (action.type === 'move' || action.type === 'drag') {
        if (!Array.isArray(action.to) || action.to.length !== 2 || !action.to.every(Number.isFinite)) throw new Error('Expected a numeric target [x, y].');
        if (moves.length && action.at < moves.at(-1).at + moves.at(-1).duration - 1e-8) throw new Error('Position segments overlap.');
        const from = pivotAt(moves, initial, action.at);
        const ease = easeOf(action.ease);
        const path = action.waypoints?.length ? pathThrough(from, action.to, action.waypoints, ease) : undefined;
        moves.push({ ...action, from, ease, path, arc: action.arc ?? 0 });
      }
      if (['click', 'hold', 'drag'].includes(action.type)) presses.push(action);
      if (action.type === 'hold' || action.type === 'drag') holds.push(action);
      if (action.type === 'style') styles.push(action);
      if (action.type === 'visibility') visibility.push(action);
    }
    const rate = 120, dt = 1 / rate, w = 2 * Math.PI * profile.hz;
    const angles = new Float32Array(Math.ceil(clip.duration * rate) + 1);
    let angle = 0, velocity = 0, x = initial[0];
    for (let i = 1; i < angles.length; i++) {
      const next = pivotAt(moves, initial, i * dt)[0];
      const target = clamp(-(next - x) / dt * profile.tilt, -profile.maxAngle, profile.maxAngle);
      velocity += (w * w * (target - angle) - 2 * profile.damping * w * velocity) * dt;
      angle += velocity * dt;
      angles[i] = angle; x = next;
    }
    return time => {
      const t = clamp(time, 0, clip.duration);
      const [x, y] = pivotAt(moves, initial, t);
      const i = Math.floor(t * rate);
      const angle = lerp(angles[i], angles[i + 1] ?? angles[i], t * rate - i);
      let scale = 1;
      for (const press of presses) {
        if (t < press.at) break;
        const response = amount(profile, press, t);
        if (Math.abs(response - 1) > Math.abs(scale - 1)) scale = response;
      }
      const hold = holds.findLast(a => t >= a.at && t + 1e-9 < a.at + a.duration);
      const style = styles.findLast(a => t >= a.at);
      const visible = visibility.findLast(a => t >= a.at);
      return { x, y, angle, scale, kind: hold?.kind ?? style?.kind ?? clip.kind ?? 'arrow',
        visible: visible?.visible ?? clip.visible ?? true, held: Boolean(hold), size: clip.size ?? 64, color: style?.color ?? clip.color };
    };
  }

  function unpack(row) {
    const [id, kind, x, y, angle, scale, size, color, phase, variant] = row;
    return { id, kind, x, y, angle, scale, size, color, phase, variant };
  }
  function sampleTrack(clip, time) {
    const frame = clamp(time, 0, clip.duration) * clip.fps;
    const i = Math.floor(frame), amount = frame - i;
    const a = clip.frames[i] ?? clip.frames.at(-1);
    if (amount <= 1e-7) return a.map(unpack);
    const next = new Map((clip.frames[i + 1] ?? a).map(row => [row[0], row]));
    return a.map(row => {
      const state = unpack(row), other = next.get(state.id);
      if (!other || other[1] !== state.kind) return state;
      state.x = lerp(state.x, other[2], amount);
      state.y = lerp(state.y, other[3], amount);
      state.angle = lerp(state.angle, other[4], amount);
      state.scale = lerp(state.scale, other[5], amount);
      if (Number.isFinite(state.phase) && Number.isFinite(other[8])) state.phase = lerp(state.phase, other[8], amount);
      return state;
    });
  }
  const api = { compile, sampleTrack, profiles, bezier };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorMotion = api;
})(globalThis);
