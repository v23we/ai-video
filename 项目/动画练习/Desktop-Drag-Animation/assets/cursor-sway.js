(function () {
  const desktopDrag = Object.freeze({
    sampleRate: 240,
    frequencyHz: 2.4,
    damping: 0.36,
    tiltGain: 0.024,
    maxAngle: 38,
    exitSway: 0.38,
    documentSway: 0.7,
    documentLag: 0.046,
    anticipationAmount: 0.027,
    anticipationPortion: 0.2,
    pressDepth: 0.19,
    releaseDepth: 0.08,
    pressTime: 0.05,
    reboundTime: 0.17,
    reboundAmount: 0.065,
    landingAmount: 0.09,
    landingPeriod: 0.26,
    landingDecay: 6,
    landingTime: 0.42,
  });

  function compile(segments, initialDocumentPosition = segments[0]?.from, overrides = {}) {
    if (!segments.length) throw new Error('CursorSway requires at least one segment');
    const physics = { ...desktopDrag, ...overrides };
    let duration = 0;
    let documentStart = initialDocumentPosition;
    const clips = segments.map(segment => {
      const clip = { ...segment };
      clip.start = duration;
      duration += clip.duration;
      clip.end = duration;
      clip.documentStart = documentStart;
      if (clip.drag) documentStart = clip.to;
      return clip;
    });

    const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
    const mix = (a, b, t) => a + (b - a) * t;
    const smooth = t => t * t * (3 - 2 * t);
    const clipAt = t => clips.find(item => t < item.end) || clips[clips.length - 1];

    function position(clip, progress) {
      let eased = smooth(progress);
      if (clip.drag && clip.bend && progress < physics.anticipationPortion) {
        // Small pullback before the hand commits to the drag.
        eased -= physics.anticipationAmount * Math.sin(Math.PI * progress / physics.anticipationPortion) ** 2;
      }
      return clip.from.map((value, axis) => {
        const target = clip.to[axis];
        if (!clip.bend) return mix(value, target, eased);
        const control = clip.bend[axis];
        return mix(mix(value, control, eased), mix(control, target, eased), eased);
      });
    }

    // Sample the velocity-driven, underdamped spring used for sway in the source project.
    // Precomputing keeps playback and timeline scrubbing identical.
    const rate = physics.sampleRate;
    const frequency = 2 * Math.PI * physics.frequencyHz;
    const damping = physics.damping;
    const cursorAngles = [0], documentAngles = [0];
    let cursorSpeed = 0, documentSpeed = 0;
    let previousX = clips[0].from[0];
    for (let i = 1; i <= Math.ceil(duration * rate); i++) {
      const t = i / rate;
      const clip = clipAt(t);
      const [x] = position(clip, clamp((t - clip.start) / clip.duration));
      const { tiltGain, maxAngle } = physics;
      const target = clamp(-(x - previousX) * rate * tiltGain, -maxAngle, maxAngle) * (clip.sway ?? 1);
      previousX = x;
      const cursorAngle = cursorAngles[i - 1];
      const documentAngle = documentAngles[i - 1];
      cursorSpeed += (frequency ** 2 * (target - cursorAngle) - 2 * damping * frequency * cursorSpeed) / rate;
      documentSpeed += (frequency ** 2 * ((clip.drag ? target * physics.documentSway : 0) - documentAngle) - 2 * damping * frequency * documentSpeed) / rate;
      cursorAngles.push(cursorAngle + cursorSpeed / rate);
      documentAngles.push(documentAngle + documentSpeed / rate);
    }

    function sample(values, t) {
      const i = Math.floor(t * rate);
      return mix(values[i], values[i + 1] ?? values[i], t * rate - i);
    }

    const actions = [];
    for (const [i, clip] of clips.entries()) {
      if (Boolean(clip.drag) !== Boolean(clips[i - 1]?.drag)) {
        actions.push({ time: clip.start, press: Boolean(clip.drag) });
      }
    }

    function pressScale(t) {
      const action = actions.findLast(item => item.time <= t);
      if (!action) return 1;
      const elapsed = t - action.time;
      const depth = action.press ? physics.pressDepth : physics.releaseDepth;
      if (elapsed < physics.pressTime) return mix(1, 1 - depth, smooth(elapsed / physics.pressTime));
      if (elapsed < physics.pressTime + physics.reboundTime) {
        const phase = (elapsed - physics.pressTime) / physics.reboundTime;
        return mix(1 - depth, 1, smooth(phase)) + physics.reboundAmount * Math.sin(Math.PI * phase) ** 2;
      }
      return 1;
    }

    function landingScale(t) {
      const release = actions.findLast(item => !item.press && item.time <= t);
      const elapsed = release ? t - release.time : Infinity;
      if (elapsed >= physics.landingTime) return 1;
      return 1 - physics.landingAmount * Math.sin(2 * Math.PI * elapsed / physics.landingPeriod)
        * Math.exp(-elapsed * physics.landingDecay) * (1 - smooth(elapsed / physics.landingTime));
    }

    function at(time) {
      const t = Math.max(0, Math.min(duration, time));
      const clip = clipAt(t);
      const progress = clamp((t - clip.start) / clip.duration);
      const cursor = position(clip, progress);
      const dragging = Boolean(clip.drag);
      const lagged = clamp(progress - physics.documentLag / clip.duration * Math.sin(Math.PI * progress));
      const pos = dragging ? position(clip, lagged) : clip.documentStart;
      return {
        cursor,
        cursorAngle: sample(cursorAngles, t),
        cursorScale: pressScale(t),
        grabbing: dragging,
        document: {
          pos, selected: dragging,
          scale: dragging ? 1 : landingScale(t),
          rot: sample(documentAngles, t),
          pivot: dragging ? cursor : pos,
        },
        clip,
      };
    }
    return { at, clips, duration };
  }

  const api = { desktopDrag, compile };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.CursorSway = api;
})();
