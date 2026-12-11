(function (root) {
  const options = { nameBadge: false, handDrag: true };
  if (typeof module === 'object' && module.exports) {
    module.exports = require('./parametric.js')(
      require('./motion.js'), require('../data/independent-presets.js'), options,
    );
  } else {
    root.IndependentCursorActions = root.createCursorActionEngine(
      root.CursorMotion, root.IndependentCursorPresets, options,
    );
  }
})(globalThis);
