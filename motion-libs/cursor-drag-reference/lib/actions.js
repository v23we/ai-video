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

  const grabDefaults = { open:.16, close:.18, release:.2, returnArrow:.16, curl:1, tilt:.45, zoom:1 };
  const lead = .58, tail = .42;
  const objectPresets = ['drag-short','drag-long','press-nudge'].map(id => {
    const base = engine.getActionPreset(id);
    return { ...base, id:'object-'+id, title:'物体 · '+base.title, source:id,
      duration: Number((lead+base.duration+tail).toFixed(4)) };
  });
  const still = { from:[690,520], events:[], duration:1.6 };
  presets.push({ ...presets[0], id:'thinking', title:'Thinking · 跟随姓名框', initialBadge:'auto' },
    { ...still,id:'badge',title:'Badge · 文字框' },
    { ...still,id:'selection',title:'Selection Box · 选中框' },
    { ...still,id:'grab',title:'Grab · 抓取' }, { ...still,id:'ungrab',title:'Grab · 松手' });
  presets.unshift(...objectPresets);

  function ramp(t, start, duration) {
    const u = Math.max(0,Math.min(1,(t-start)/Math.max(.001,duration)));
    return u*u*(3-2*u);
  }
  function createInteraction(preset, options) {
    const grab = { ...grabDefaults,...options.grab };
    const selection = options.selection ?? {};
    const duration = options.duration ?? preset.duration;
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid duration');
    const drag = Boolean(preset.source);
    const base = drag ? { ...preset, id:preset.source, duration:engine.getActionPreset(preset.source).duration } : preset;
    // Only pad the original motion. Never replace its curves or integrate a second trajectory.
    const rate = preset.duration/duration;
    const motion = engine.createAction(base,{ ...options,duration:base.duration,
      badgeDelay: options.badgeDelay == null ? undefined : options.badgeDelay*rate });
    const event = base.events.find(e => e.type === 'drag');
    const start = drag ? lead + event.at*base.duration : .45;
    const end = drag ? start + event.span*base.duration : 1.08;
    const open = Math.min(grab.open,.24);
    const close = Math.min(grab.close,start-open-.12);
    const release = Math.min(grab.release,preset.duration-end-.22);
    const back = Math.min(grab.returnArrow,preset.duration-end-release-.03);
    const fade = Math.min(selection.fade ?? .12, start-close-open-.04, preset.duration-end-release);
    return {
      duration, grabAt:start/rate, releaseAt:end/rate, motionAt:drag ? lead/rate : 0,
      at(seconds) {
        const t = Math.max(0, Math.min(preset.duration, (Number.isFinite(seconds) ? seconds : 0)*rate));
        const [pointer] = motion.at(t - (drag ? lead : 0));
        const selectionOnly = preset.id === 'selection';
        const grabbing = preset.id === 'grab';
        const releasing = preset.id === 'ungrab';
        const handMix = drag ? ramp(t,.03,open)*(1-ramp(t,end+release+.02,back)) : selectionOnly ? 0 : 1;
        const grip = drag ? ramp(t,start-close,close)*(1-ramp(t,end,release))
          : grabbing ? ramp(t,.42,grab.close) : releasing ? 1-ramp(t,.42,grab.release) : 0;
        const alpha = ramp(t,drag ? .04+open : .22,fade) *
          (selection.keep ? 1 : 1-ramp(t,drag ? end+release : 1.22,fade));
        const state = { ...pointer, handMix, grip:grip*grab.curl,
          kind:handMix < .5 ? 'arrow' : grip > .5 ? 'closed-hand' : 'open-hand' };
        if (drag || selectionOnly) {
          state.object = { x:pointer.x,y:pointer.y,angle:pointer.angle*grab.tilt*grip,scale:grab.zoom,
            selection:alpha };
        }
        if (selectionOnly) { state.visible=false; state.badge=null; }
        return [state];
      },
    };
  }

  function getActionPreset(id) {
    const preset = presets.find(item => item.id === id);
    return preset ? structuredClone(preset) : engine.getActionPreset(id);
  }

  function createAction(action, options = {}) {
    const clip = compileAction(action, options);
    const style = options.badgeStyle;
    if (!style) return clip;
    return { ...clip, at(time) {
      const [state] = clip.at(time);
      if (state.badge && style.delay >= 0) {
        const [follow] = clip.at(Math.max(0,time-style.delay/1000));
        state.badge = { x:follow.x+34*state.size/100, y:follow.y+25*state.size/100 };
        state.badgeAngle = follow.angle;
      }
      return [{ ...state, label:style.label, badgeStyle:style }];
    }};
  }

  function compileAction(action, options) {
    const preset = typeof action === 'string' ? getActionPreset(action) : action;
    if (preset.source || ['grab','ungrab','selection'].includes(preset.id)) return createInteraction(preset,options);
    const motion = engine.createAction(preset, options);
    if (preset.initialBadge === undefined) return motion;
    const initialBadge = preset.initialBadge === 'auto'
      ? options.badgeStyle?.visible !== false && options.badgeStyle?.label !== ''
      : preset.initialBadge;
    const badge = thinking.create({ initialBadge, pop: options.pop ?? preset.pop });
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
    ...engine, grabDefaults, getActionPreset, createAction,
    createObjectDrag: (id='drag-long', options) => createAction('object-'+id,options),
    createThinkingBadge: thinking.create,
    actionPresets: [...engine.actionPresets, ...presets.map(({ id, title }) => ({ id, title }))],
  };
});
