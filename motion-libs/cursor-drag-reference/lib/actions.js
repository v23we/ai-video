(function (root) {
  if (typeof module === 'object' && module.exports) {
    module.exports = require('../../Cursor-Motion-Library/lib/parametric.js')(
      require('../../Cursor-Motion-Library/lib/motion.js'),
      require('../data/action-presets.json'),
    );
  } else {
    root.CursorDragReferenceActionsEngine = root.createCursorActionEngine(
      root.CursorMotion, root.CursorDragReferenceActions.presets,
    );
  }
})(globalThis);
