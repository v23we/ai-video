(function (root) {
  if (typeof module === 'object' && module.exports) {
    const presets = require('../data/action-presets.json');
    module.exports = require('../../Cursor-Motion-Library/lib/parametric.js')(
      require('../../Cursor-Motion-Library/lib/motion.js'),
      { ...presets, clips: [...presets.clips, ...require('../../Cursor-Motion-Library/data/local-presets.json')] },
    );
  } else {
    root.CursorDragReferenceActionsEngine = root.createCursorActionEngine(
      root.CursorMotion, root.CursorDragReferenceActions.presets,
    );
  }
})(globalThis);
