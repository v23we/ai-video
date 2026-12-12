import { tune } from '../Tune/index.js';

export function curveFor(spec = 'pan') {
  if (spec === 'linear') return u => u;
  const curve = typeof spec === 'string' ? tune.curves[spec] : spec;
  if (Array.isArray(curve) && curve.length === 4 && curve.every(Number.isFinite) &&
      [curve[0], curve[2]].every(v => v >= 0 && v <= 1)) {
    const ease = MotionCore.cubicBezier(curve);
    return u => ease(u).progress;
  }
  if (curve?.frequency > 0 && curve.damping > 0) {
    return u => MotionCore.spring(u, curve.damping, curve.frequency);
  }
  throw Error('无效缓动曲线 ' + JSON.stringify(spec));
}

function merge(base, patch) {
  const result = { ...base };
  for (const [key, value] of Object.entries(patch ?? {})) {
    result[key] = value && typeof value === 'object' && !Array.isArray(value)
      ? merge(result[key], value) : value;
  }
  return result;
}

// Keep action timing in the source library. Only Typing needs an external time scale.
export function cursorClip(event) {
  const { action, duration } = event;
  const options = merge(tune.cursor[action], event.options);
  if (duration !== undefined) options.duration = duration;
  const typing = action === 'typing';
  const clip = typing
    ? CursorTyping.create(CursorDragReferenceActionsEngine, event.text ?? '', options)
    : CursorDragReference.createAction(action, options);
  const span = options.duration ?? clip.duration;
  if (!(span > 0)) throw Error('指针动作时长必须为正数');
  const at = seconds => {
    const frame = clip.at(seconds * (clip.duration / span));
    const pose = typing ? { ...frame.pointer, thinkingBadge: frame.badge } : frame[0];
    return { ...pose, glass: options.glass, cursorShadow: options.cursorShadow ?? { shadowEnabled: false },
      handStyle: options.handStyle, selectionStyle: options.selection,
      typed: typing ? frame.text : undefined, caret: frame.caretVisible, glow: options.glow };
  };
  return { duration: span, at, release: clip.releaseAt };
}
