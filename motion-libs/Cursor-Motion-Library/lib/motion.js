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
  const STUDIO_PHYSICS = Object.freeze({
    anticipationAmount: 0.065, anticipationPortion: 0.18, arc: -0.18,
    hz: 3.2, dampingOut: 0.42, dampingReturn: 0.66, tilt: 0.038, maxAngle: 32,
    press: 0.085, clickDepth: 0.23, grabDepth: 0.16, releaseDepth: 0.07,
    release: 0.31, pressHz: 4.8, pressDamping: 0.39, squashRatio: 0.65,
    landingAmount: 0.15, landingPeriod: 0.20, landingTime: 0.46,
  });
  const ANCHORS = Object.freeze({ top: [0.5, 0], center: [0.5, 0.5],
    'top-left': [0, 0], 'top-right': [1, 0], 'bottom-left': [0, 1], 'bottom-right': [1, 1] });
  const FOLLOWERS = Object.freeze({
    upper: Object.freeze({ enabled: true, delay: 0.038, rotation: 0.45, anchor: 'center', landing: 0.35, offset: [11, -42] }),
    lower: Object.freeze({ enabled: true, delay: 0.075, rotation: 0.72, anchor: 'top-left', landing: 1, offset: [0, 0] }),
  });
  /* @STUDIO_PRESETS_START */
  const PRESETS = {
    "ELASTIC_DRAG": { "label": "俏皮弹性拖拽", "scenario": "在功能介绍里抓取并放下卡片或文档", "action": "drag", "duration": 2.5, "bezier": [0.57, 0, 0.24, 1], "pressBezier": [0.3, 0, 0.68, 1] },
    "DESKTOP_SWAY": { "label": "桌面拖拽与轻摆", "scenario": "模拟桌面上把文件拖到另一处并松手", "action": "drag", "duration": 2.6, "bezier": [0.46, 0, 0.37, 1], "pressBezier": [0.3, 0, 0.68, 1], "physics": { "hz": 2.4, "dampingOut": 0.36, "dampingReturn": 0.58, "tilt": 0.024, "maxAngle": 38, "anticipationAmount": 0.027, "anticipationPortion": 0.2, "grabDepth": 0.19, "releaseDepth": 0.08, "press": 0.05, "release": 0.17, "landingAmount": 0.09, "landingPeriod": 0.26, "landingTime": 0.42 }, "followers": { "lower": { "delay": 0.046, "rotation": 0.7 } } },
    "SOFT_CLICK": { "label": "柔和按键回弹", "scenario": "点击按钮、导航入口或完成状态", "action": "click", "duration": 2.2, "bezier": [0.42, 0, 0.24, 1], "pressBezier": [0.3, 0, 0.68, 1], "physics": { "arc": -0.14 }, "followers": { "lower": { "enabled": false } } },
    "CURVED_MOVE": { "label": "弧形滑入", "scenario": "把观众视线引向菜单、控件或焦点", "action": "move", "duration": 2, "bezier": [0.52, 0, 0.26, 1], "pressBezier": [0.3, 0, 0.68, 1], "followers": { "lower": { "enabled": false } } },
    "LIGHT_EXIT": { "label": "轻巧甩尾退场", "scenario": "操作完成后让光标从画面边缘离开", "action": "exit", "duration": 2, "bezier": [0.48, 0, 0.86, 0.52], "pressBezier": [0.3, 0, 0.68, 1], "physics": { "tilt": 0.024, "arc": 0.16 }, "followers": { "lower": { "enabled": false } } }
  };
  /* @STUDIO_PRESETS_END */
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
    const depth = clamp(action.depth ?? (action.type === 'click' ? profile.clickDepth : profile.grabDepth) ?? profile.depth, 0, 0.8);
    const down = Math.max(0.001, action.press ?? profile.press);
    if (elapsed < down) return 1 - depth * (action.pressCurve ? action.pressCurve(elapsed / down) : elapsed / down);
    const release = action.type === 'click' ? down : Math.max(down, action.duration);
    if (elapsed < release) return 1 - depth;
    let recovery = rebound(profile, elapsed - release, depth);
    if (profile.releaseDepth && action.type !== 'click') {
      const u = clamp((elapsed - release) / Math.min(0.13, profile.release));
      recovery -= profile.releaseDepth * Math.sin(Math.PI * u) ** 2;
    }
    if (profile.clickDepth != null || profile.grabDepth != null) {
      // Fade the spring tail into its rest pose before the recovery window closes.
      const tail = clamp((elapsed - release) / profile.release);
      recovery = lerp(recovery, 1, clamp((tail - 0.7) / 0.3) ** 2);
    }
    return recovery;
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

  function positionOn(segment, time) {
    const u = clamp((time - segment.at) / segment.duration);
    const { prep, anticipation, from: [x, y], to: [tx, ty] } = segment;
    const p = prep && u < prep
      ? -anticipation * Math.sin(Math.PI * u / (2 * prep)) ** 2
      : lerp(prep ? -anticipation : 0, 1, segment.ease((u - prep) / (1 - prep)));
    if (segment.path) {
      if (p >= 0) return segment.path(p);
      const [wx, wy] = segment.waypoints[0].to;
      return [x + (wx - x) * p, y + (wy - y) * p];
    }
    if (segment.bend) {
      const [cx, cy] = segment.bend;
      return [lerp(lerp(x, cx, p), lerp(cx, tx, p), p), lerp(lerp(y, cy, p), lerp(cy, ty, p), p)];
    }
    const k = Math.sin(Math.PI * clamp(p)) * segment.arc;
    return [lerp(x, tx, p) - (ty - y) * k, lerp(y, ty, p) + (tx - x) * k];
  }

  function pivotAt(moves, initial, time) {
    const segment = moves.findLast(m => m.at <= time);
    return segment ? positionOn(segment, time) : initial;
  }

  function springTrack(duration, rate, hz, outDamping, returnDamping, targetAt, limit = Infinity) {
    const dt = 1 / rate, w = 2 * Math.PI * hz;
    const angles = new Float64Array(Math.ceil(duration * rate) + 1);
    let angle = 0, velocity = 0;
    for (let i = 1; i < angles.length; i++) {
      const target = targetAt(i * dt, dt);
      const casting = Math.abs(target) > Math.abs(angle) && (angle === 0 || Math.sign(target) === Math.sign(angle));
      const damping = casting ? outDamping : returnDamping;
      velocity += (w * w * (target - angle) - 2 * damping * w * velocity) * dt;
      const next = angle + velocity * dt;
      angle = clamp(next, -limit, limit);
      if (next !== angle) velocity = 0;
      angles[i] = angle;
    }
    return time => {
      const frame = clamp(time, 0, duration) * rate;
      const i = Math.floor(frame);
      return lerp(angles[i], angles[i + 1] ?? angles[i], frame - i);
    };
  }

  function landingWave(profile, time) {
    const u = time / profile.landingTime;
    return u >= 0 && u < 1 && profile.landingPeriod > 0
      ? -profile.landingAmount * Math.sin(2 * Math.PI * time / profile.landingPeriod) * (1 - u) ** 2 : 0;
  }

  function sampleFollower(name, options, time, positionAt, angleAt, drags, releases, profile) {
    const cfg = { ...FOLLOWERS[name], ...options };
    if (!cfg.enabled) return null;
    const delayed = time - Math.max(0, cfg.delay);
    const drag = drags.findLast(move => move.at <= delayed);
    const moving = drag && delayed < drag.at + drag.duration;
    const followsCursor = name === 'upper' || !drags.length;
    const point = followsCursor ? positionAt(delayed) : drag ? positionOn(drag, delayed) : drags[0].from;
    const release = releases.findLast(at => at <= delayed);
    const wave = landingWave(profile, delayed - (release ?? -Infinity)) * cfg.landing;
    const angle = followsCursor ? angleAt(delayed) : drag ? drag.followAngle(delayed - drag.at) : 0;
    const anchor = Array.isArray(cfg.anchor) ? cfg.anchor : ANCHORS[cfg.anchor] ?? ANCHORS.center;
    return { x: point[0] + cfg.offset[0], y: point[1] + cfg.offset[1], angle: angle * cfg.rotation,
      anchor, scaleX: 1 - wave * 0.42, scaleY: 1 + wave, held: Boolean(moving) };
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
      const moving = ['move', 'drag', 'exit'].includes(action.type);
      const ranged = moving || action.type === 'hold';
      if (ranged && (!Number.isFinite(action.duration) || action.duration <= 0 || action.at + action.duration > clip.duration + 1e-8)) {
        throw new Error('A move, hold or drag needs a positive duration inside the clip.');
      }
      if (moving) {
        if (!Array.isArray(action.to) || action.to.length !== 2 || !action.to.every(Number.isFinite)) throw new Error('Expected a numeric target [x, y].');
        if (moves.length && action.at < moves.at(-1).at + moves.at(-1).duration - 1e-8) throw new Error('Position segments overlap.');
        const from = pivotAt(moves, initial, action.at);
        const ease = easeOf(action.ease);
        const path = action.waypoints?.length ? pathThrough(from, action.to, action.waypoints, ease) : undefined;
        const anticipation = clamp(action.anticipationAmount ?? profile.anticipationAmount ?? 0, 0, 0.5);
        const prep = anticipation ? clamp(action.anticipationPortion ?? profile.anticipationPortion ?? 0, 0, 0.65) : 0;
        moves.push({ ...action, from, ease, path, anticipation, prep, arc: action.arc ?? profile.arc ?? 0 });
      }
      if (['click', 'hold', 'drag'].includes(action.type)) {
        const pressEase = action.pressEase ?? (action.type === 'click' || action.type === 'hold' ? action.ease : undefined);
        presses.push({ ...action, pressCurve: pressEase ? easeOf(pressEase) : null });
      }
      if (action.type === 'hold' || action.type === 'drag') holds.push(action);
      if (action.type === 'style') styles.push(action);
      if (action.type === 'visibility') visibility.push(action);
    }
    const positionAt = time => pivotAt(moves, initial, time);
    const rate = 120, maxAngle = Math.abs(profile.maxAngle);
    const dampingOut = profile.dampingOut ?? profile.damping;
    const dampingReturn = profile.dampingReturn ?? profile.damping;
    const limit = profile.dampingOut != null || profile.dampingReturn != null ? maxAngle : Infinity;
    const tiltTarget = (dx, dy, dt) => clamp(-(dx + (profile.verticalTilt ?? 0) * dy) / dt * profile.tilt, -maxAngle, maxAngle);
    function track(duration, getPoint, previous, gainAt) {
      return springTrack(duration, rate, profile.hz, dampingOut, dampingReturn, (t, dt) => {
        const next = getPoint(t);
        const target = tiltTarget(next[0] - previous[0], next[1] - previous[1], dt) * gainAt(t);
        previous = next;
        return clamp(target, -maxAngle, maxAngle);
      }, limit);
    }
    const angleAt = track(clip.duration, positionAt, initial, t => moves.findLast(move => move.at <= t)?.sway ?? 1);
    const drags = moves.filter(move => move.type === 'drag');
    if (clip.followers?.lower) for (const drag of drags) {
      drag.followAngle = track(Math.min(clip.duration - drag.at, drag.duration + 2),
        t => positionOn(drag, drag.at + t), drag.from, () => drag.sway ?? 1);
    }
    const releaseAt = a => a.at + (a.type === 'click' ? Math.max(0.001, a.press ?? profile.press)
      : Math.max(a.press ?? profile.press, a.duration));
    const releases = presses.map(releaseAt).sort((a, b) => a - b);
    const dragReleases = drags.map(releaseAt).sort((a, b) => a - b);
    return time => {
      const t = clamp(time, 0, clip.duration);
      const [x, y] = positionAt(t);
      const angle = angleAt(t);
      let scale = 1;
      for (const press of presses) {
        if (t < press.at) break;
        const response = amount(profile, press, t);
        if (Math.abs(response - 1) > Math.abs(scale - 1)) scale = response;
      }
      const hold = holds.findLast(a => t >= a.at && t + 1e-9 < a.at + a.duration);
      const style = styles.findLast(a => t >= a.at);
      const visible = visibility.findLast(a => t >= a.at);
      const state = { x, y, angle, scale, kind: hold?.kind ?? style?.kind ?? clip.kind ?? 'arrow',
        visible: visible?.visible ?? clip.visible ?? true, held: Boolean(hold), size: clip.size ?? 64, color: style?.color ?? clip.color };
      if (profile.squashRatio) {
        const release = releases.findLast(at => at <= t);
        const wave = landingWave(profile, t - (release ?? -Infinity)) * 0.28;
        state.scaleX = scale - wave * 0.42;
        state.scaleY = lerp(scale, 2 - scale, profile.squashRatio) + wave;
      }
      if (clip.followers) state.followers = Object.fromEntries(['upper', 'lower'].map(name => [name,
        clip.followers[name] ? sampleFollower(name, clip.followers[name], t, positionAt, angleAt, drags,
          name === 'upper' || !drags.length ? releases : dragReleases, profile) : null]));
      return state;
    };
  }

  function resolvePreset(preset, overrides = {}) {
    const base = typeof preset === 'string' ? PRESETS[preset] : preset;
    if (!base) throw new Error('Unknown cursor preset: ' + preset);
    const spec = { ...base, ...overrides };
    spec.physics = { ...STUDIO_PHYSICS, verticalTilt: 0.45, mode: 'spring', ...base.physics, ...overrides.physics };
    spec.followers = Object.fromEntries(Object.entries(FOLLOWERS).map(([name, defaults]) => [name,
      { ...defaults, ...base.followers?.[name], ...overrides.followers?.[name] }]));
    return spec;
  }

  function createClip(preset, overrides) {
    const spec = resolvePreset(preset, overrides);
    const { action, duration, bezier: ease, pressBezier: pressEase, physics, followers } = spec;
    const approach = { type: 'move', at: duration * 0.07, duration: duration * 0.22, to: [171, 246], ease, arc: -0.12 };
    const clips = {
      drag: [[63, 315], [approach, { type: 'drag', at: duration * 0.31, duration: duration * 0.39, to: [458, 163], kind: 'closed-hand', ease, pressEase }]],
      click: [[99, 310], [{ type: 'move', at: duration * 0.11, duration: duration * 0.31, to: [392, 214], ease }, { type: 'click', at: duration * 0.49, pressEase }]],
      move: [[80, 285], [{ type: 'move', at: duration * 0.13, duration: duration * 0.54, to: [541, 176], ease }]],
      exit: [[255, 171], [{ type: 'exit', at: duration * 0.18, duration: duration * 0.56, to: [755, 335], ease }]],
    };
    const [start, actions] = clips[action] ?? clips.move;
    return { duration, start, actions, size: 40, physics, followers, ...spec.clip };
  }

  function compilePreset(preset, overrides) {
    return compile(createClip(preset, overrides));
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
  const api = { PRESETS, resolvePreset, createClip, compilePreset, compile, sampleTrack, profiles, bezier, springTrack };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorMotion = api;
})(globalThis);
