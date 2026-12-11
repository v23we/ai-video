/* One project compiler for preview, local edits and export. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(
    require('./timeline.js'), require('./behavior.js'), require('./creative-assets.js'),
    require('../camera-motion/camera-motion.js'), require('../film-optics/film-optics.js'),
    require('../Cursor-Motion-Library/lib/motion.js'),
  );
  else root.MotionProject = factory(root.MotionTimeline, root.MotionBehavior, root.MotionCreativeAssets,
    root.CameraMotion, root.FilmOptics, root.CursorMotion);
})(globalThis, function (Timeline, Behavior, Creative, Camera, Optics, Cursor) {
  'use strict';
  const lastAt = (track, t) => track.findLast(item => item.time <= t);
  const targets = ['card', 'menu', 'performance', 'caption'];
  const moving = ['move', 'drag', 'exit'];

  function remapBehavior(behavior, knots) {
    if (knots === undefined) return behavior;
    if (!Array.isArray(knots) || knots.length < 2 || knots.some((point, index) =>
      !Array.isArray(point) || point.length !== 2 || point.some(value => !Number.isFinite(value) || value < 0 || value > 1) ||
      index > 0 && (point[0] <= knots[index - 1][0] || point[1] < knots[index - 1][1])) ||
      knots[0][0] !== 0 || knots[0][1] !== 0 || knots.at(-1)[0] !== 1 || knots.at(-1)[1] !== 1) {
      throw new Error('行为 timeWarp 需要从 [0,0] 到 [1,1] 的递增输入与非递减输出。');
    }
    function interpolate(value, input, output) {
      const right = knots.findIndex(point => point[input] >= value);
      if (right <= 0) return knots[0][output];
      const a = knots[right - 1], b = knots[right];
      return a[output] + (b[output] - a[output]) * (value - a[input]) / (b[input] - a[input]);
    }
    const { duration } = behavior;
    return { ...behavior,
      milestones: Object.fromEntries(Object.entries(behavior.milestones).map(([name, offset]) =>
        [name, duration * interpolate(offset / duration, 1, 0)])),
      sample(t) {
        return behavior.sample(t >= 0 && t <= duration ? duration * interpolate(t / duration, 0, 1) : t);
      },
    };
  }

  function cursorNode(action, base) {
    const milestones = {};
    let duration = action.duration ?? 0;
    if (moving.includes(action.type)) milestones.arrival = duration;
    if (['click', 'hold', 'drag'].includes(action.type)) {
      const press = action.press ?? base.physics.press;
      milestones.release = action.type === 'click' ? Math.max(0.001, press) : Math.max(press, duration);
      duration = Math.max(duration, milestones.release);
    }
    if (['style', 'visibility'].includes(action.type)) milestones.state = 0;
    return { ...action, actionDuration: action.duration, duration, milestones: { ...milestones, ...action.milestones }, track: 'cursor' };
  }

  function compile({ project, beats, content, script }) {
    const style = script.style ? Creative.resolveStyle(script.style) : null;
    const tracks = { events: [...(script.events || [])], shots: [...(script.shots || [])], behaviors: [...(script.behaviors || [])] };
    for (const recipe of script.recipes || []) {
      const expanded = Creative.expandShot(recipe, style);
      for (const track of Object.keys(tracks)) tracks[track].push(...expanded[track]);
    }
    const cursorSpec = script.cursor;
    const cursorBase = cursorSpec ? Cursor.resolvePreset(cursorSpec.preset) : null;
    const nodes = [
      ...tracks.events.map(item => ({
        ...item, track: 'events', duration: item.duration ?? item.enter,
        milestones: { state: 0, ...item.milestones },
      })),
      ...tracks.shots.map(item => ({ ...item, track: 'shots' })),
      ...tracks.behaviors.map(item => {
        if (!targets.includes(item.target) && !/^menu\.(0|[1-9]\d*)$/.test(item.target)) {
          throw new Error('未知的表演对象：' + item.target);
        }
        const behavior = remapBehavior(Behavior.compile(item, style?.motion), item.timeWarp);
        return { ...item, track: 'behaviors', behavior, duration: behavior.duration, milestones: behavior.milestones };
      }),
      ...(cursorSpec ? [
        ...cursorSpec.actions.map(action => cursorNode(action, cursorBase)),
        { track: 'cursorShow', at: cursorSpec.show ?? 0 },
        { track: 'cursorHide', at: cursorSpec.hide ?? beats.duration },
      ] : []),
    ];
    const timeline = Timeline.compile(nodes, beats);
    const of = track => timeline.filter(node => node.track === track);
    const events = of('events');
    const screens = events.filter(item => item.screen !== undefined);
    const captions = events.filter(item => item.caption !== undefined);
    if (screens[0]?.time !== 0) throw new Error('剧本需要从 0 秒指定首屏 screen。');
    for (const cue of screens) {
      if (!Object.hasOwn(content.screens, cue.screen)) throw new Error('找不到画面：' + cue.screen);
    }
    for (const cue of captions) {
      if (cue.caption !== null && !Object.hasOwn(content.captions, cue.caption)) throw new Error('找不到字幕：' + cue.caption);
    }
    const shots = of('shots').map(item => {
      const settings = { ...Camera.resolvePreset(item.preset), ...(item.duration ? { duration: item.duration } : {}), ...item.overrides };
      if (settings.mode === 'shake') throw new Error('微震请写到 events.shake。');
      return { ...item, settings };
    });
    const windows = shots.map((shot, index) => {
      const to = shots[index + 1]?.time ?? beats.duration;
      if (to <= shot.time) throw new Error('摄影机镜头起点重复或没有可渲染区间：' + (shot.id || shot.time));
      return { id: shot.id ?? null, from: shot.time, to };
    });
    if (!shots.length || shots[0].time > 0) windows.unshift({ id: null, from: 0, to: shots[0]?.time ?? beats.duration });
    const lookSpec = script.look || style?.look || { preset: 'SUBTLE_FILM' };
    const look = { ...Optics.resolvePreset(lookSpec.preset), ...lookSpec.overrides };
    const impacts = events.filter(item => item.shake).map(item => {
      const settings = Camera.resolvePreset(item.shake);
      if (settings.mode !== 'shake') throw new Error('events.shake 需要微震预设。');
      return { time: item.time, settings };
    });
    const focusEvents = [];
    for (const item of events.filter(event => event.focus !== undefined)) {
      if (!Number.isFinite(item.focus) || item.focus < 0 || item.focus > 1) throw new Error('focus 需要 0–1 的值。');
      const previous = focusEvents.at(-1);
      const from = previous ? Optics.focusAt(item.time - previous.time, look, previous.from, previous.focus) : 0;
      focusEvents.push({ time: item.time, focus: item.focus, from });
    }
    let cursor = null;
    if (cursorSpec) {
      const show = of('cursorShow')[0].time;
      const hide = of('cursorHide')[0].time;
      if (hide <= show) throw new Error('光标 hide 必须在 show 之后。');
      const units = point => point.map(value => value * 1000);
      const cursorNodes = of('cursor');
      const actions = cursorNodes.map(({ time, endTime, track, at, milestones, lockBeat, actionDuration, ...item }) => ({
        ...item, at: time, duration: actionDuration, ease: item.ease || cursorBase.bezier, pressEase: item.pressEase || cursorBase.pressBezier,
        ...(item.to ? { to: units(item.to) } : {}),
        ...(item.waypoints ? { waypoints: item.waypoints.map(point => ({ ...point, to: units(point.to) })) } : {}),
      }));
      // The cursor library's sampled clip is bounded. Localize it to the time it is used in the project.
      const origin = Math.min(show, actions[0]?.at ?? show, ...shots.filter(item => item.settings.mode === 'follow').map(item => item.time));
      const activeUntil = Math.max(hide, ...cursorNodes.map(item => item.endTime));
      const sampler = Cursor.compilePreset(cursorSpec.preset, { clip: {
        duration: activeUntil - origin, start: units(cursorSpec.start),
        actions: actions.map(item => ({ ...item, at: item.at - origin })),
      } });
      cursor = { show, hide, origin, start: cursorSpec.start, base: cursorBase, actions, sample: t => sampler(t - origin) };
    }
    const behaviors = of('behaviors');
    const byTarget = new Map(targets.map(target => [target, []]));
    for (const item of behaviors) {
      if (!byTarget.has(item.target)) byTarget.set(item.target, []);
      const track = byTarget.get(item.target);
      if (track.length && item.time < track.at(-1).endTime - 1e-8) {
        throw new Error('同一对象的行为重叠：' + (item.id || item.target));
      }
      track.push(item);
    }
    return { project, beats, content, timeline, windows, shots, screens, captions, look, style, impacts, focusEvents, cursor, byTarget };
  }

  function windowFor(compiled, id) {
    const window = compiled.windows.find(item => item.id === id && id);
    if (!window) throw new Error('找不到有 ID 的镜头：' + id);
    return window;
  }

  function activeBehavior(item, t, screenStart) {
    return Boolean(item && (t < item.endTime || item.behavior.hold && item.time >= screenStart));
  }

  function windowState(compiled, window) {
    const { from, to } = window;
    const { project, beats, content, style, look, cursor } = compiled;
    function inWindow(track) {
      const active = lastAt(track, from);
      return [...(active ? [active] : []), ...track.filter(item => item.time > from && item.time < to)];
    }
    const camera = lastAt(compiled.shots, from);
    const cursorUsed = cursor && (cursor.show < to && cursor.hide > from || camera?.settings.mode === 'follow');
    return {
      range: [from, to], fps: project.fps, aspect: project.aspect, music: beats.soundtrack, brand: content.brand, style, look,
      camera: camera && { time: camera.time, from: camera.from, to: camera.to, tiltFrom: camera.tiltFrom, tiltTo: camera.tiltTo, settings: camera.settings },
      screens: inWindow(compiled.screens).map(item => ({ time: item.time, enter: item.enter, screen: content.screens[item.screen] })),
      captions: inWindow(compiled.captions).map(item => ({ time: item.time, caption: content.captions[item.caption] ?? '' })),
      focus: inWindow(compiled.focusEvents),
      impacts: inWindow(compiled.impacts).filter(item => item.time + item.settings.duration > from),
      behaviors: Array.from(compiled.byTarget.values()).flatMap(track => inWindow(track)
        .filter(item => item.time > from || activeBehavior(item, from, lastAt(compiled.screens, from).time))).map(item => ({
        time: item.time, preset: item.preset, target: item.target, params: item.params, input: item.input,
        duration: item.duration, milestones: item.milestones, timeWarp: item.timeWarp,
      })),
      cursor: cursorUsed ? {
        show: Math.max(from, cursor.show), hide: Math.min(to, cursor.hide), origin: cursor.origin, start: cursor.start, base: cursor.base,
        actions: cursor.actions.filter(item => item.at < to).map(({ id, ...action }) => action),
      } : null,
    };
  }

  function stable(value) {
    if (Array.isArray(value)) return value.map(stable);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => [key, stable(value[key])]));
    }
    return value;
  }
  const signature = (compiled, window) => JSON.stringify(stable(windowState(compiled, window)));

  async function fingerprint(compiled, id) {
    const bytes = new TextEncoder().encode(signature(compiled, windowFor(compiled, id)));
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, '0')).join('');
  }

  async function checkLocks(compiled, locks) {
    if (!locks || locks.version !== 1 || !locks.shots || Array.isArray(locks.shots) || typeof locks.shots !== 'object') {
      throw new Error('镜头锁定文件需要 version: 1 和 shots 对象。');
    }
    for (const [id, hash] of Object.entries(locks.shots)) {
      if (!/^[a-f0-9]{64}$/.test(hash) || await fingerprint(compiled, id) !== hash) {
        throw new Error('锁定镜头发生变化：' + id);
      }
    }
  }

  function changedWindows(before, after) {
    const count = Math.max(before.windows.length, after.windows.length);
    return Array.from({ length: count }, (_, index) => {
      const a = before.windows[index], b = after.windows[index];
      if (a && b && a.id === b.id && signature(before, a) === signature(after, b)) return null;
      return { before: a ?? null, after: b ?? null };
    }).filter(Boolean);
  }
  return { compile, lastAt, activeBehavior, windowFor, fingerprint, checkLocks, changedWindows };
});
