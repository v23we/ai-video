(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('../data/source-tracks.js'),
      require('../data/action-index.json'),
    );
  } else {
    const { index } = root.CursorDragReferenceActions;
    root.CursorDragReferenceMotion = factory(root.CursorDragReferenceData, index);
  }
})(globalThis, function (data, index) {
  'use strict';

  const { fps, width, height, firstSourceFrame, frameCount, tracks } = data;
  const pointerSize = 96;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (n, a, b) => Math.min(Math.max(n, a), b);
  const wrapAngle = angle => ((angle + 180) % 360 + 360) % 360 - 180;

  function interpolate(a, b, amount, rotate) {
    return a.map((value, i) => {
      if (rotate && i === 2) return wrapAngle(value + wrapAngle(b[i] - value) * amount);
      return mix(value, b[i], amount);
    });
  }

  function sampleTrack(samples, frame, rotate = false, cuts = []) {
    const current = Math.min(Math.floor(frame + 1e-8), samples.length - 1);
    const a = samples[current];
    const b = samples[current + 1];
    if (!a || !b || cuts.includes(current + 1)) return a;
    return interpolate(a, b, Math.max(frame - current, 0), rotate);
  }

  function stateFor(track, pointer, badge) {
    const [x, y, angle, scale] = pointer ?? [];
    const box = badge && { x: badge[0], y: badge[1], width: 140 * pointerSize / 100, height: 72 * pointerSize / 100 };
    return {
      id: track.id, color: track.color, x, y, angle, scale, size: pointerSize,
      visible: Boolean(pointer), badge: box,
    };
  }

  function referenceAt(seconds) {
    const frame = clamp(Number.isFinite(seconds) ? seconds * fps : 0, 0, frameCount - 1);
    return tracks.map(track => stateFor(
      track,
      sampleTrack(track.samples, frame, true, track.cuts),
      sampleTrack(track.badges, frame),
    ));
  }

  const info = Object.freeze({
    fps, width, height, firstSourceFrame, frameCount, duration: frameCount / fps,
    variants: Object.freeze(tracks.map(track => track.id)),
  });
  return { info, actionIndex: index, referenceAt };
});
