(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./lib/independent.js'));
  } else {
    const dragActions = root.CursorDragReferenceActionsEngine;
    root.CursorTestSequence = factory(dragActions ?? root.IndependentCursorActions, {
      dragStage: Boolean(dragActions),
    });
  }
})(globalThis, function (actions, options) {
  'use strict';

  const { dragStage = false } = options ?? {};
  const glideBadgeDelay = .12;
  const center = [720, 540];
  const corners = [
    { name: '左上角', point: dragStage ? [330, 245] : [210, 156] },
    { name: '右上角', point: dragStage ? [1110, 245] : [1230, 156] },
    { name: '右下角', point: dragStage ? [1110, 835] : [1230, 924] },
    { name: '左下角', point: dragStage ? [330, 835] : [210, 924] },
  ];
  const wrap = angle => ((angle + 180) % 360 + 360) % 360 - 180;
  // The unrotated arrow tip faces northwest.
  const inwardAngle = ([x, y]) => wrap(Math.atan2(center[1] - y, center[0] - x) * 180 / Math.PI + 125);
  const pose = (point, angle) => ({ x: point[0], y: point[1], kind: 'arrow', angle, size: 96, scale: 1 });

  function sampleOverlay(effect, time) {
    const [delta] = effect.sample(time);
    const tail = Math.min(1, (effect.duration - time) / (effect.duration * .2));
    const envelope = tail * tail * (3 - 2 * tail);
    return { x: delta.x * envelope, y: delta.y * envelope, angle: delta.angle * envelope };
  }

  function glide(seconds, from, to, fromAngle, toAngle) {
    const preset = actions.getActionPreset('glide');
    if (fromAngle !== toAngle) preset.events[0].span = .9;
    const action = actions.createAction(preset, { from, to, duration: seconds, strength: 0 });
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const distanceSquared = dx * dx + dy * dy;
    const rotation = wrap(toAngle - fromAngle);
    return time => {
      const state = action.at(time)[0];
      const projected = distanceSquared ? ((state.x - from[0]) * dx + (state.y - from[1]) * dy) / distanceSquared : time / seconds;
      const progress = Math.max(0, Math.min(1, projected));
      return { ...state, angle: fromAngle + rotation * progress };
    };
  }

  function click(seconds, point, angle) {
    const action = actions.createAction('click', { origin: point, duration: seconds });
    return time => ({ ...action.at(time)[0], angle });
  }

  const clickDuration = actions.getActionPreset('click').duration;
  const definitions = corners.flatMap(({ name, point }) => {
    const angle = inwardAngle(point);
    return [
      { label: '滑向' + name + '并朝向中心', duration: 2.2, destination: [point, angle],
        compile: (seconds, from, heading) => glide(seconds, from, point, heading, angle) },
      { label: '单击', duration: clickDuration,
        compile: (seconds, from, heading) => click(seconds, from, heading) },
    ];
  });
  definitions.push(
    { label: '返回中心并恢复默认朝向', duration: 2.6, destination: [center, 0],
      compile: (seconds, from, heading) => glide(seconds, from, center, heading, 0) },
    { label: '停驻', duration: .4, compile: (_seconds, from, heading) => () => pose(from, heading) },
  );

  const defaults = Object.freeze(definitions.map(item => item.duration));
  const defaultOrder = Object.freeze(definitions.map((_, index) => index));
  function create(durations = defaults, overlays = {}, order = defaultOrder) {
    if (!order.length || durations.length !== order.length ||
        order.some((id, i) => !definitions[id] || !Number.isFinite(durations[i]) || durations[i] < .05 || durations[i] > 30)) {
      throw new RangeError('Each event needs a duration between 0.05 and 30 seconds.');
    }
    let duration = 0;
    let point = center;
    let angle = 0;
    const events = order.map((id, index) => {
      const { label, compile, destination } = definitions[id];
      const seconds = durations[index];
      const at = duration;
      duration = Number((at + seconds).toFixed(8));
      const sample = compile(seconds, point, angle);
      if (destination) [point, angle] = destination;
      return { at, duration: seconds, label, sample, gliding: Boolean(destination) };
    });
    const hasBadge = Boolean(events.some(event => event.sample(0).badge));
    const effects = Object.entries(overlays).map(([id, { at, duration, wiggle }]) => {
      if (!Number.isFinite(at) || at < 0 || !Number.isFinite(duration) || duration < .05 || duration > 30) {
        throw new RangeError('An overlay needs a nonnegative start and a duration between 0.05 and 30 seconds.');
      }
      const settings = { ...actions.getActionPreset('wiggle').wiggle, ...wiggle };
      const action = actions.createAction('wiggle', { origin: [0, 0], duration, wiggle: settings });
      return { id, at, duration, wiggle: settings, sample: action.at };
    });
    duration = Math.max(duration, ...effects.map(effect => Number((effect.at + effect.duration).toFixed(8))));
    return {
      duration,
      events: events.map(({ at, duration, label }) => ({ at, duration, label })),
      effects: Object.fromEntries(effects.map(({ id, at, duration, wiggle }) => [id, { at, duration, wiggle }])),
      at(seconds) {
        const t = Math.max(0, Math.min(duration, seconds));
        const event = events.findLast(item => item.at <= t);
        const local = Math.min(event.duration, t - event.at);
        const state = event.sample(local);
        if (dragStage && event.gliding) {
          const lag = Math.min(glideBadgeDelay, event.duration - local);
          const delayed = event.sample(Math.max(0, local - lag));
          state.badgeLagX = delayed.x - state.x;
          state.badgeLagY = delayed.y - state.y;
        }
        if (hasBadge && state.badge === undefined) {
          // Give the stationary pose a badge anchor before applying overlays.
          state.badge = { x: state.x + 34 * state.size / 100, y: state.y + 25 * state.size / 100 };
        }
        for (const effect of effects) {
          if (t < effect.at || t >= effect.at + effect.duration) continue;
          const elapsed = t - effect.at;
          const delta = sampleOverlay(effect, elapsed);
          if (state.badge) {
            const follow = sampleOverlay(effect, actions.wiggleBadgeTime(elapsed, effect.duration));
            state.badgeLagX = (state.badgeLagX ?? 0) + follow.x - delta.x;
            state.badgeLagY = (state.badgeLagY ?? 0) + follow.y - delta.y;
            state.badgeAngle = (state.badgeAngle ?? state.angle) + follow.angle;
            state.badge = { ...state.badge, x: state.badge.x + follow.x, y: state.badge.y + follow.y };
          }
          state.x += delta.x;
          state.y += delta.y;
          state.angle += delta.angle;
        }
        return { ...state, label: event.label };
      },
    };
  }

  return { ...create(), create, defaults, defaultOrder };
});
