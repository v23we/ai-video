import { cursorClip, curveFor } from '../Motion/index.js';
import { composition } from '../Composition/settings.js';

// Measure time in the actual easing / pointer path, including anticipation and holds.
// Arrival is the first entry into the last 1% of the displacement. Peak is max speed.
function measure(at, duration) {
  if (!duration) return { peak: 0, arrival: 0 };
  const start = at(0), end = at(duration);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const tolerance = distance(start, end) * 0.01;
  const steps = 512;
  let prev = start, peak = 0, max = 0, arrival;
  for (let i = 1; i <= steps; i++) {
    const now = at(i / steps * duration);
    const speed = distance(prev, now);
    if (speed > max + 1e-9) {
      max = speed;
      peak = (i - 0.5) / steps * duration;
    }
    if (arrival === undefined && tolerance && distance(now, end) <= tolerance) {
      arrival = i / steps * duration;
    }
    prev = now;
  }
  return { peak, arrival: arrival ?? duration };
}

function prepare(event) {
  if (!event.id) throw Error('事件缺少 id');
  if (event.action) {
    const clip = cursorClip(event);
    const points = measure(clip.at, clip.duration);
    if (clip.release !== undefined) points.release = clip.release;
    return { ...event, duration: clip.duration, sample: clip.at,
      milestones: { ...points, ...event.milestones } };
  }
  const ease = curveFor(event.curve);
  const duration = event.duration ?? 0;
  const progress = time => ease(MotionCore.remap(time, 0, duration));
  const points = measure(t => ({ x: progress(t), y: 0 }), duration);
  return { ...event, duration, progress, milestones: { ...points, ...event.milestones } };
}

export function compile(events, shots, config = composition) {
  const beats = BeatSheet.parse({ ...config.beats, duration: config.duration });
  const cuts = shots.map(s => ({ id: 'cut/' + s.id, at: s.at }));
  const nodes = MotionTimeline.compile([...events.map(prepare), ...cuts], beats);
  const byId = new Map(nodes.map(e => [e.id, e]));
  const views = shots.map(s => ({ ...s, time: byId.get('cut/' + s.id).time,
    moves: (s.moves ?? []).map(move => {
      const event = byId.get(move.event);
      if (!event?.progress) throw Error('缺少相机运动事件 ' + move.event);
      return { ...move, event };
    }).sort((a, b) => a.event.time - b.event.time) }));
  if (views[0]?.time !== 0) throw Error('第一个镜头必须从 0 秒开始');
  views.forEach((s, i) => {
    s.endTime = views[i + 1]?.time ?? config.duration;
    if (s.endTime <= s.time) throw Error('镜头起点必须严格递增 ' + s.id);
  });

  const tracks = nodes.filter(e => e.target);
  function stateAt(t) {
    // Rebuild from absolute time. Earlier clips hold their final state until replaced.
    const state = new Map();
    for (const e of tracks) {
      if (e.time > t) break;
      const local = Math.min(t - e.time, e.duration);
      if (e.sample) {
        const pose = e.sample(local);
        state.set(e.target, pose);
        if (e.object && pose.object) state.set(e.object, { ...state.get(e.object), ...pose.object,
          owner:e.target, grip:pose.grip??0, color: pose.color, selectionStyle: pose.selectionStyle });
      } else {
        const next = { ...state.get(e.target) };
        for (const [key, value] of Object.entries(e.to ?? {})) {
          const from = e.from?.[key];
          if (![from, value].every(Number.isFinite)) throw Error(e.id + ' 缺少数值起点或终点 ' + key);
          next[key] = MotionCore.lerp(from, value, e.progress(local));
        }
        state.set(e.target, next);
      }
    }
    return state;
  }
  return { views, byId, stateAt, shotAt: t => views.findLast(s => s.time <= t) };
}
