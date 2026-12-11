(function (root, createEngine) {
  if (typeof module === 'object' && module.exports) module.exports = createEngine;
  else root.createCursorActionEngine = createEngine;
})(globalThis, function (cursorMotion, presets, options) {
  'use strict';

  const { nameBadge = true, handDrag = false } = options ?? {};
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const isPoint = point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);
  const actionPresets = presets.clips.map(({ id, title }) => ({ id, title }));

  function getActionPreset(id) {
    const preset = presets.clips.find(clip => clip.id === id);
    if (!preset) throw new RangeError('Unknown cursor action: ' + id);
    return structuredClone(preset);
  }

  function createWiggle({ from, duration, size, color, amplitude, frequency, tilt }) {
    if (!Number.isFinite(amplitude) || amplitude < 0 || amplitude > 160 ||
        !Number.isFinite(frequency) || frequency < .1 || frequency > 4 ||
        !Number.isFinite(tilt) || tilt < 0 || tilt > 45) {
      throw new RangeError('Wiggle requires amplitude 0–160 px, frequency 0.1–4 Hz and tilt 0–45 degrees.');
    }
    const ramp = Math.min(.38, duration / 2);
    return {
      duration,
      at(time) {
        const t = clamp(Number.isFinite(time) ? time : 0, 0, duration);
        const edge = Math.min(t, duration - t) / ramp;
        const u = Math.min(1, edge);
        const envelope = u * u * (3 - 2 * u);
        const phase = 2 * Math.PI * frequency * t;
        const sway = Math.sin(phase);
        return [{
          x: from[0] + .28 * amplitude * sway * envelope,
          y: from[1] - amplitude * (1 - Math.cos(phase)) / 2 * envelope,
          angle: tilt * sway * envelope, scale: 1, size, color, kind: 'arrow', visible: true, held: false,
        }];
      },
    };
  }

  function badgeAt({ x, y }, unit) {
    return { x: x + 34 * unit, y: y + 25 * unit, width: 140 * unit, height: 72 * unit };
  }

  function wiggleBadgeTime(time, duration) {
    const t = clamp(Number.isFinite(time) ? time : 0, 0, duration);
    const delay = Math.min(.14, duration / 4);
    const u = Math.min(1, (duration - t) / (2 * delay));
    return Math.max(0, t - delay * u * u * (3 - 2 * u));
  }

  function createAction(action, options = {}) {
    const preset = typeof action === 'string' ? getActionPreset(action) : structuredClone(action);
    const {
      duration = preset.duration, strength = preset.strength ?? 1, size = preset.size ?? 96,
      color = preset.color ?? '#3985ea',
    } = options;
    const baseDuration = preset.duration;
    const badgeDelay = options.badgeDelay ?? (preset.badgeDelay ?? .045) * duration / baseDuration;
    if (![duration, baseDuration, size].every(v => Number.isFinite(v) && v > 0) ||
        !Number.isFinite(strength) || strength < 0 || strength > 2 ||
        !Number.isFinite(badgeDelay) || badgeDelay < 0) {
      throw new RangeError('Use positive durations and size, strength of 0–2, and a nonnegative badge delay.');
    }
    const from = options.from ?? options.origin ?? preset.from;
    const target = preset.to ?? preset.from;
    if (!isPoint(from) || !isPoint(preset.from) || !isPoint(target)) {
      throw new TypeError('from and to must be finite [x, y] points.');
    }
    if (preset.wiggle) {
      const action = createWiggle({ ...preset.wiggle, ...options.wiggle, from, duration, size, color });
      if (!nameBadge) return action;
      return {
        duration,
        at(time) {
          const [state] = action.at(time);
          const [follow] = action.at(wiggleBadgeTime(time, duration));
          return [{ ...state, badgeAngle: follow.angle, badge: badgeAt(follow, size / 100) }];
        },
      };
    }
    const to = options.to ?? [from[0] + target[0] - preset.from[0], from[1] + target[1] - preset.from[1]];
    if (!isPoint(to)) throw new TypeError('from and to must be finite [x, y] points.');
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const press = preset.press ?? .054;
    // A release-only clip starts at the lowest point of the same press spring.
    const warmup = preset.events.some(event => event.type === 'release') ? press : 0;
    const events = preset.events.map(({ type, at, span, to: destination, ...details }) => {
      if (type === 'release') return { ...details, type: 'click', at: 0, press };
      const compiled = { ...details, type, at: warmup + at * baseDuration };
      if (handDrag && type === 'drag') compiled.kind ??= 'closed-hand';
      if (preset.strengthControl === 'drag' && type === 'drag') {
        compiled.arc = (details.arc ?? 0) * strength;
        compiled.anticipationAmount = (details.anticipationAmount ?? 0) * strength;
      }
      if (span != null) compiled.duration = span * baseDuration;
      if (destination) {
        const [along, across] = destination;
        compiled.to = [from[0] + along * dx - across * dy, from[1] + along * dy + across * dx];
      }
      return compiled;
    });
    const sample = cursorMotion.compile({
      profile: 'recreation', start: from, duration: warmup + baseDuration, size, color, actions: events,
      kind: handDrag && events.some(event => event.type === 'drag') ? 'open-hand' : 'arrow',
      physics: {
        press, depth: preset.depth ?? .16,
        release: preset.recovery ?? .22, pressHz: 5.1, pressDamping: .38,
        tilt: .023 * (preset.strengthControl ? strength : 1), verticalTilt: .35, maxAngle: 26, arc: 0,
      },
    });
    const unit = size / 100;
    const speed = baseDuration / duration;
    return {
      duration,
      at(time) {
        const t = clamp(Number.isFinite(time) ? time : 0, 0, duration);
        const state = sample(warmup + t * speed);
        if (!nameBadge) return [state];
        const follow = sample(warmup + Math.max(0, t - badgeDelay) * speed);
        return [{
          ...state, id: 'blue',
          badge: badgeAt(follow, unit),
        }];
      },
    };
  }

  function createDrag({ variant = 'blue', ...options } = {}) {
    if (variant !== 'blue') throw new RangeError('Unknown cursor variant: ' + variant);
    const action = createAction('drag-long', options);
    return { duration: action.duration, at: time => action.at(time)[0] };
  }

  return { actionPresets, getActionPreset, createAction, createDrag, wiggleBadgeTime };
});
