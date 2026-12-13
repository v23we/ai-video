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
  // Pickups are off stage. Compress the handles, keeping the full original drag.
  const release = event.transport ? span * .77 : clip.releaseAt;
  function local(t) {
    if (!event.transport) return t * (clip.duration / span);
    const grip = span * (event.grabFraction ?? .06);
    if (t < grip) return clip.grabAt * t / grip;
    if (t < release) return MotionCore.lerp(clip.grabAt, clip.releaseAt, (t-grip)/(release-grip));
    return MotionCore.lerp(clip.releaseAt, clip.duration, (t-release)/(span-release));
  }
  const travel=event.travel&&curveFor(event.travel);
  const at = seconds => {
    const frame = clip.at(local(seconds));
    const pose = typing ? { ...frame.pointer, thinkingBadge: frame.badge } : frame[0];
    if(travel){
      // Keep the pointer under the text during the pan; retain the preset tilt and badge lag.
      const u=travel(seconds/span);
      const x=MotionCore.lerp(options.from[0],options.to[0],u);
      const y=MotionCore.lerp(options.from[1],options.to[1],u)+18*Math.sin(u*Math.PI);
      if(pose.badge)pose.badge={...pose.badge,x:pose.badge.x+x-pose.x,y:pose.badge.y+y-pose.y};
      pose.x=x;pose.y=y;
    }
    if(event.landingAngle!=null && pose.object){
      pose.object.selection=1;
      const blend=MotionCore.remap(seconds/release,.52,1);
      pose.object.angle=MotionCore.lerp(pose.object.angle,event.landingAngle,blend*blend*(3-2*blend));
    }
    if (event.pivot && pose.object) {
      const [dx,dy]=event.pivot, rad=pose.object.angle*Math.PI/180;
      const cos=Math.cos(rad)*pose.object.scale, sin=Math.sin(rad)*pose.object.scale;
      pose.object.x-=dx*cos-dy*sin;
      pose.object.y-=dx*sin+dy*cos;
    }
    return { ...pose, glass: options.glass, cursorShadow: options.cursorShadow ?? { shadowEnabled: false },
      handStyle: options.handStyle, selectionStyle: options.selection,
      typed: typing ? frame.text : undefined, caret: frame.caretVisible, glow: options.glow };
  };
  return { duration: span, at, release };
}
