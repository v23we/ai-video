(function (root) {
  if (typeof module === 'object' && module.exports) {
    module.exports = {
      ...require('./lib/motion.js'),
      ...require('./lib/actions.js'),
      ...require('./lib/badge.js'),
      ...require('./lib/selection.js'),
      ...require('./lib/hand.js'),
      createCursor: require('./lib/shapes.js').createCursor,
    };
  } else {
    root.CursorDragReference = {
      ...root.CursorDragReferenceMotion,
      ...root.CursorDragReferenceActionsEngine,
      ...root.CursorBadge, ...root.CursorSelection, ...root.CursorHand,
      createCursor: root.CursorDragReferenceShapes.createCursor,
    };
  }
})(globalThis);
