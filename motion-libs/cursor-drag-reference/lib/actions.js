(function (root, extend) {
  if (typeof module === 'object' && module.exports) {
    const presets = require('../data/action-presets.json');
    const engine = require('../../Cursor-Motion-Library/lib/parametric.js')(
      require('../../Cursor-Motion-Library/lib/motion.js'),
      { ...presets, clips: [...presets.clips, ...require('../../Cursor-Motion-Library/data/local-presets.json')] },
    );
    module.exports = extend(engine, require('./thinking-badge.js'), require('../data/typing-params.js'));
  } else {
    const engine = root.createCursorActionEngine(root.CursorMotion, root.CursorDragReferenceActions.presets);
    root.CursorDragReferenceActionsEngine = extend(engine, root.CursorThinkingBadge, root.CursorTypingParams);
  }
})(globalThis, function (engine, thinking, params) {
  // Older pages can still load the base actions on their own.
  if (!thinking) return engine;
  const presets = [
    { id: 'thinking-pop', title: 'Thinking · 无框弹出', initialBadge: false },
    { id: 'thinking-glass', title: 'Thinking · 姓名框切换', initialBadge: true },
  ].map(item => ({
    ...item, from: [620, 510], duration: 3.6, wiggle: params.wiggle.duringTyping, color: '#367fee',
  }));

  function getActionPreset(id) {
    const preset = presets.find(item => item.id === id);
    return preset ? structuredClone(preset) : engine.getActionPreset(id);
  }

  function createAction(action, options = {}) {
    const preset = typeof action === 'string' ? getActionPreset(action) : action;
    const motion = engine.createAction(preset, options);
    if (preset.initialBadge === undefined) return motion;
    const badge = thinking.create({ initialBadge: preset.initialBadge, pop: options.pop ?? preset.pop });
    const click = engine.createAction('click');
    const clickStart = .1;
    const thinkingAt = clickStart + click.duration;
    // Preserve the entrance and exit at normal speed, even on longer holds.
    const span = Math.max(motion.duration, thinkingAt + badge.enterDuration + params.thinkingHold + badge.exitDuration + .3);
    return {
      duration: motion.duration,
      at(time) {
        const [pointer] = motion.at(time);
        const local = (Number.isFinite(time) ? time : 0) * span / motion.duration;
        pointer.scale = click.at(local - clickStart)[0].scale;
        const thinkingBadge = badge.at(local, thinkingAt, span - .3 - badge.exitDuration);
        return [{ ...pointer, thinkingBadge }];
      },
    };
  }

  return {
    ...engine, getActionPreset, createAction, createThinkingBadge: thinking.create,
    actionPresets: [...engine.actionPresets, ...presets.map(({ id, title }) => ({ id, title }))],
  };
});
