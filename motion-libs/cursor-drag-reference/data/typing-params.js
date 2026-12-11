(function (root) {
  'use strict';

  const params = {
    wiggle: {
      beforeGlide: { amplitude: 11, frequency: 1.3, tilt: 4 },
      // Seconds before the glide ends. Set to 0 to start Wiggle at the end of the glide.
      glideOverlap: .28,
      duringTyping: { amplitude: 10, frequency: .8, tilt: 3 },
    },
  };

  if (typeof module === 'object' && module.exports) module.exports = params;
  else root.CursorTypingParams = params;
})(globalThis);
