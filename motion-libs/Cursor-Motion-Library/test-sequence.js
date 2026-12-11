(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./lib/independent.js'));
  } else {
    root.CursorTestSequence = factory(root.IndependentCursorActions);
  }
})(globalThis, function (actions) {
  'use strict';

  const center = [720, 540];
  const corners = [
    { name: '左上角', point: [210, 156] },
    { name: '右上角', point: [1230, 156] },
    { name: '右下角', point: [1230, 924] },
    { name: '左下角', point: [210, 924] },
  ];
  const wrap = angle => ((angle + 180) % 360 + 360) % 360 - 180;
  // The unrotated arrow tip faces northwest.
  const inwardAngle = ([x, y]) => wrap(Math.atan2(center[1] - y, center[0] - x) * 180 / Math.PI + 125);
  const pose = (point, angle) => ({ x: point[0], y: point[1], kind: 'arrow', angle, size: 96, scale: 1 });

  function glide(seconds, from, to, fromAngle, toAngle) {
    const preset = actions.getActionPreset('glide');
    if (fromAngle !== toAngle) preset.events[0].span = .9;
    const action = actions.createAction(preset, { from, to, duration: seconds, strength: 0 });
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const distanceSquared = dx * dx + dy * dy;
    const rotation = wrap(toAngle - fromAngle);
    return time => {
      const state = action.at(time)[0];
      const projected = ((state.x - from[0]) * dx + (state.y - from[1]) * dy) / distanceSquared;
      const progress = Math.max(0, Math.min(1, projected));
      return { ...state, angle: fromAngle + rotation * progress };
    };
  }

  function click(seconds, point, angle) {
    const action = actions.createAction('click', { origin: point, duration: seconds });
    return time => ({ ...action.at(time)[0], angle });
  }

  function float(seconds, point, angle, wiggle) {
    const action = actions.createAction('wiggle', { origin: point, duration: seconds, wiggle });
    return time => {
      const state = action.at(time)[0];
      return { ...state, angle: angle + state.angle };
    };
  }

  const clickDuration = actions.getActionPreset('click').duration;
  const definitions = corners.flatMap(({ name, point }, index) => {
    const previous = corners[index - 1]?.point;
    const previousAngle = previous ? inwardAngle(previous) : 0;
    const angle = inwardAngle(point);
    return [
      { label: '滑向' + name + '并朝向中心', duration: 2.2,
        compile: seconds => glide(seconds, previous ?? center, point, previousAngle, angle) },
      { label: name + '单击', duration: clickDuration,
        compile: seconds => click(seconds, point, angle) },
      { label: name + ' wiggle', duration: .44, wiggle: { amplitude: 12, frequency: 1.5, tilt: 3 },
        compile: (seconds, wiggle) => float(seconds, point, angle, wiggle) },
    ];
  });
  const last = corners.at(-1).point;
  definitions.push(
    { label: '返回中心并恢复默认朝向', duration: 2.6,
      compile: seconds => glide(seconds, last, center, inwardAngle(last), 0) },
    { label: '中心停驻', duration: .4, compile: () => () => pose(center, 0) },
  );

  const defaults = Object.freeze(definitions.map(item => item.duration));
  function create(durations = defaults, wiggleOverrides = {}, overlays = {}) {
    if (durations.length !== definitions.length ||
        definitions.some((_, i) => !Number.isFinite(durations[i]) || durations[i] < .05 || durations[i] > 30)) {
      throw new RangeError('Each event needs a duration between 0.05 and 30 seconds.');
    }
    let duration = 0;
    const events = definitions.map(({ label, compile, wiggle }, index) => {
      const seconds = durations[index];
      const at = duration;
      duration = Number((at + seconds).toFixed(8));
      const settings = wiggle && { ...wiggle, ...wiggleOverrides[index] };
      return { at, duration: seconds, label, wiggle: settings, sample: compile(seconds, settings) };
    });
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
      events: events.map(({ at, duration, label, wiggle }) => ({ at, duration, label, wiggle })),
      effects: Object.fromEntries(effects.map(({ id, at, duration, wiggle }) => [id, { at, duration, wiggle }])),
      at(seconds) {
        const t = Math.max(0, Math.min(duration, seconds));
        const event = events.findLast(item => item.at <= t);
        const local = Math.min(event.duration, t - event.at);
        const state = event.sample(local);
        for (const effect of effects) {
          if (t < effect.at || t >= effect.at + effect.duration) continue;
          const [delta] = effect.sample(t - effect.at);
          // Positional overlays settle back into the base path at their end.
          const tail = Math.min(1, (effect.at + effect.duration - t) / (effect.duration * .2));
          const envelope = tail * tail * (3 - 2 * tail);
          state.x += delta.x * envelope;
          state.y += delta.y * envelope;
          state.angle += delta.angle * envelope;
          state.scale *= delta.scale;
        }
        return { ...state, label: event.label };
      },
    };
  }

  return { ...create(), create, defaults };
});
