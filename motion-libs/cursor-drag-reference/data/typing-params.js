(function (root) {
  'use strict';

  const params = {
    pauseAtInput: .5,
    thinkingHold: 1,
    glow: { radius: 12, inner: 70, outer: 32 },
    badge: {
      initialBadge: true,
      pop: { enterDuration: .5, exitDuration: .28, spring: 196, damping: .62, textDelay: .16 },
      switchDuration: .5,
      glass: { blur: 7, grain: 36, haze: 16 },
      shinePeriod: 1.45,
    },
    wiggle: {
      beforeGlide: { amplitude: 11, frequency: 1.3, tilt: 4 },
      duringTyping: { amplitude: 10, frequency: .8, tilt: 3 },
    },
  };

  if (typeof module === 'object' && module.exports) module.exports = params;
  else root.CursorTypingParams = params;
})(globalThis);
