(function (root) {
  if (typeof module === 'object' && module.exports) {
    module.exports = {
      ...require('./lib/motion.js'),
      ...require('./lib/actions.js'),
      createCursor: require('./lib/shapes.js').createCursor,
    };
  } else {
    root.CursorDragReference = {
      ...root.CursorDragReferenceMotion,
      ...root.CursorDragReferenceActionsEngine,
      createCursor: root.CursorDragReferenceShapes.createCursor,
    };
  }
})(globalThis);
