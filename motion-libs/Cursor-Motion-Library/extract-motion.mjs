/* Run with the upstream repository as the first argument to refresh the numeric samples. */
import vm from 'node:vm';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = resolve(process.argv[2] ?? fileURLToPath(new URL('../../Shouzhuo-Video-Projects', import.meta.url)));
const read = name => readFileSync(resolve(source, name), 'utf8');
const fps = 60;
const round = (n, digits = 3) => Number(n.toFixed(digits));
function run(view, code, filename) { return vm.runInContext(code, view, { filename }); }
function context(extra = {}) {
  const view = vm.createContext(extra);
  view.window = view;
  return view;
}
function load(view, dir, files) {
  for (const file of files) run(view, read(`${dir}/${file}.js`), `${dir}/${file}.js`);
  return view;
}
function marker(at, label, sourceId, end) {
  return { at: round(at), label, sourceId, ...(Number.isFinite(end) && end > at ? { end: round(end) } : {}) };
}
function sample(clip, get) {
  const frames = [];
  for (let i = 0; i <= Math.ceil(clip.duration * fps); i++) {
    const t = Math.min(i / fps, clip.duration - 1e-7);
    frames.push(get(t).map(s => {
      const vals = [s.x, s.y, s.angle ?? 0, s.scale ?? 1, s.size ?? 48];
      if (!vals.every(Number.isFinite)) throw new Error(`${clip.id} frame ${i}: invalid pointer ${s.id}`);
      return [s.id, s.kind, ...vals.map(n => round(n)),
        ...(s.variant !== undefined ? [s.color ?? null, round(s.phase ?? 0), s.variant] : s.color ? [s.color] : [])];
    }));
  }
  return { ...clip, fps, frames };
}

const desktopDir = '01-split-desktop';
const desk = load(context(), desktopDir, ['config', 'timeline', 'script', 'motion']);
const desktopLabels = {
  cursor: '指针可见性切换', open: '点击通知并打开窗口', tug: '从通知区拖出窗口', dup: '点击生成分身',
  drag: '抓取并拖动图标', dragin: '拖入新窗口并松手', hover: '滑向目标并悬停', move: '移动光标',
  park: '移到一旁停驻', nudge: '按住标题栏挪动窗口', lunge: '把图标拽回桌面', browse: '浏览菜单选项',
  popup: '点击弹出菜单', carry: '连续搬运图标', marquee: '拖动框选', wipe: '拖动横向清场'
};
const deskMarkers = desk.DeskScript.events.filter(e => desktopLabels[e.type]).map(e =>
  marker(e.t, desktopLabels[e.type] + (e.win ? ' · ' + e.win : e.copy ? ' · ' + e.copy : ''),
    e.type, e.t1 ?? e.steps?.at(-1)?.[1]));
const desktop = sample({
  id: 'split-desktop', group: '分身乏术', title: '全片光标轨', duration: desk.DeskMotion.duration,
  markers: deskMarkers, reference: '01-split-desktop/script.js · motion.js'
}, t => {
  const s = desk.DeskMotion.at(t).cursor;
  return s.visible ? [{ id: 'desktop', kind: s.mode === 'grab' ? 'closed-hand' : 'arrow',
    x: s.pos[0], y: s.pos[1], angle: s.angle, scale: s.scale, size: 54 }] : [];
});

const recreationDir = '02-recreation-film';
const film = load(context(), recreationDir, ['config', 'media', 'motion', 'tune', 'timeline', 'story', 'rig']);
const recreationLabels = {
  cursorIn: '箭头入场', swipe: '光标横扫', toPlay: '移向播放键', click: '点击播放键', away: '光标移开',
  ret: '光标回到视频', grab: '抓取卡片', lift: '提起卡片', h2in: '第二指针入场', tab: '标签出现',
  grip: '抓住窗口标签', drag: '下拉窗口', arrowIn: '箭头重新入场', click2: '点击输入区', drift: '滑向停驻点',
  type: '协作输入', slam: '抓取手跟随卡片砸入', out: '抓取手退场', send: '滑向发送键', sendIn: '发送键刹停',
  click3: '按下发送键', hover: '悬停发送键', rest: '发送后离开', c1: '协作光标入场', c2: '协作光标入场',
  c3: '协作光标入场', c4: '协作光标入场', c5: '协作光标入场', c6: '协作光标入场', c7: '协作光标入场',
  c8: '协作光标入场', c9: '协作光标入场', grabIn: '接近窗口', grabWin: '抓住窗口', winOut: '拖走窗口',
  m1: '特写一 / 协作指针', m2: '特写二 / 协作指针', m3: '特写三 / 协作指针',
  uIn: '评论光标入场', uClick: '点开评论区', cmtSend: '移向评论发送键', cmtClick: '点击发送评论',
  uAway: '评论光标离场', toVideo: '移向视频卡片', openV: '点击视频卡片',
  h3in: '片尾指针进场', grip2: '抓取片尾标签', drag2: '拖出片尾页', credIn: '片尾协作指针'
};
const F = film.STORY.F;
function filmState(s) {
  return {
    id: s.id, kind: s.kind === 'hand' ? 'closed-hand' : s.kind === 'mp' ? 'color-arrow' : 'arrow',
    x: s.pos[0], y: s.pos[1], angle: s.tilt, scale: s.sc, size: (s.size ?? film.RIG.CURSOR) * 0.83,
    color: s.color
  };
}
const recreation = sample({
  id: 'recreation-film', group: '复刻', title: '全片光标轨 · 含协作和片尾', duration: F.end / film.M.FPS,
  markers: Object.entries(recreationLabels).map(([id, label]) => {
    const e = film.STORY.TL[id];
    return marker(e.f0 / film.M.FPS, label, id, e.f1 / film.M.FPS);
  }).sort((a, b) => a.at - b.at), reference: '02-recreation-film/tune.js · story.js · rig.js'
}, t => {
  const f = t * film.M.FPS;
  if (f < F.burst0) return film.RIG.cursors(f).map(filmState);
  const outro = film.RIG.outroCursor(f);
  const cursors = [];
  if (f >= F.credIn) {
    const credits = film.RIG.credits(f);
    for (const c of credits.curs) {
      cursors.push(filmState({ ...c, id: 'credits-' + c.id, kind: 'mp', size: credits.size,
        pos: [c.pos[0], c.pos[1] + credits.dy] }));
    }
  }
  if (outro) cursors.push(filmState({ ...outro, id: 'outro' }));
  return cursors;
});

const worldDir = '03-world-without-ai';
const world = load(context(), worldDir, ['timeline', 'shots']);
const list = world.FILM.layout(world.filmTimeline);
const bars = world.filmTimeline.bars;
function beat(bar, x) {
  while (x >= bars[bar].meter) x -= bars[bar++].meter;
  return bars[bar].start + (x * bars[bar].dur) / bars[bar].meter;
}
const forms = [[world.filmTimeline.events.sixteenths_arrive, true], [beat(13, 12), false],
  [beat(17, 0), true], [beat(17, 12), false], [beat(21, 0), true], [beat(21, 2), false],
  [beat(22, 0), true], [beat(22, 2), false]];
const breakSource = read(`${worldDir}/screens/break.js`);
const melodyKeys = name => {
  const match = breakSource.match(new RegExp(`\\b${name} = (\\[[^\\]]+\\])`));
  return match ? Array.from(run(context(), match[1], name)) : [];
};
const melody = [...melodyKeys('PH1').map(v => beat(13, v)), ...melodyKeys('PH2').map(v => beat(17, v))];
function screen(name) {
  // The original geometry uses a constant origin offset per act. Set that offset to zero
  // when removing the source UI. All relative points and timings stay from the source.
  function element(tag = 'g') {
    return {
      tag, attrs: {}, children: [], style: {},
      setAttribute(name, value) { this.attrs[name] = value; },
      appendChild(child) { this.children.push(child); },
      insertAdjacentHTML() {},
      set innerHTML(value) { if (!value) this.children = []; },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 })
    };
  }
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  const view = context({ document: {
    fonts: { ready: Promise.resolve() }, getElementById: get, querySelector: () => element(),
    querySelectorAll: () => [], createElementNS: (_, tag) => element(tag), body: element()
  } });
  load(view, worldDir, ['screens/kit']);
  view.KIT.makeCursor = () => ({ set() {} });
  const code = read(`${worldDir}/screens/${name}.js`);
  const body = name === 'pen' ? code.split('\ndrawBase();')[0] : code.split('\nfunction renderAt(')[0];
  run(view, body + '\nwindow.readPerformance = perf;', name);
  if (name === 'pen') {
    const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    const markup = node => `<${node.tag}${Object.entries(node.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${node.children.map(markup).join('')}</${node.tag}>`;
    view.penOverlay = t => {
      view.renderAt('draw', t);
      return get('live').children.map(markup).join('');
    };
  }
  return view;
}
const worlds = Object.fromEntries(['pen', 'curve', 'grade'].map(name => [name, screen(name)]));
const sceneNames = {
  draw: ['pen', '钢笔落点与拖出手柄'], ease: ['curve', '拖动贝塞尔曲线后松手'],
  wheel: ['grade', '拖动调色轮'], u: ['pen', '钢笔拖出 U 字曲线'],
  ease2: ['curve', '停顿后继续拉曲线'], num: ['grade', '横向拖动数值'],
  tweak: ['pen', '拽动手柄并停顿'], graph2: ['curve', '第二次拖动图表'],
  grade: ['grade', '拖动对比度数值'], close: ['pen', '钢笔闭合 N 路径'],
  graph: ['curve', '抓取并拖动图表'], closeu: ['pen', '钢笔闭合 U 路径'],
  spring: ['curve', '拖动弹簧滑块'], diamond: ['curve', '点选菱形关键帧']
};
const worldKind = { grab: 'closed-hand', pen_close: 'pen-close', resize: 'frame-right-both' };

const cursorScenes = world.FILM.SCENES.filter(s => sceneNames[s.act]);
function worldClip(scene, toolOnly = false) {
  const [screenName, title] = sceneNames[scene.act];
  const v = worlds[screenName], p = v.readPerformance(scene.act);
  const shots = list.filter(shot => shot.scene.id === scene.id);
  const first = shots[0];
  const local = t => world.FILM.actTime(t, first);
  function filmTime(target) {
    if (target < local(scene.start) || target > local(scene.end)) return null;
    let a = scene.start, b = scene.end;
    for (let i = 0; i < 24; i++) {
      const t = (a + b) / 2;
      if (local(t) < target) a = t; else b = t;
    }
    return (a + b) / 2 - scene.start;
  }
  const markers = [marker(0, title, scene.act)];
  for (const [time, kind] of p.kinds ?? []) {
    const at = filmTime(time);
    if (at === null || at < 0.01) continue;
    markers.push(marker(at, ({
      arrow: '松手 / 切回箭头', grab: '按住 / 切换抓手', pen: '切回钢笔',
      pen_close: '出现闭合提示', resize: '切换横向调整指针'
    })[kind] ?? kind, kind));
  }
  for (const time of p.clicks ?? []) {
    const at = filmTime(time);
    if (at !== null) markers.push(marker(at, '按压 / 点击', 'click'));
  }
  if (scene.opts.chars && !toolOnly) for (const [time, on] of forms) {
    if (time >= scene.start && time < scene.end) markers.push(marker(time - scene.start,
      on ? '字符光标逐格出现' : '切回工具指针', on ? 'code-arrow' : 'cursor'));
  }
  return sample({
    id: 'world-' + scene.act + (toolOnly ? '-tool' : ''),
    group: toolOnly ? '没有 AI 的世界线 · 工具原轨' : '没有 AI 的世界线', title: scene.id + ' · ' + title,
    duration: scene.end - scene.start, markers: markers.sort((a, b) => a.at - b.at),
    sourceStart: scene.start, reference: `${worldDir}/screens/${screenName}.js · shots.js`
  }, offset => {
    const t = scene.start + offset;
    const s = v.KIT.cursorAt(local(t), p);
    const form = scene.opts.chars && !toolOnly && forms.findLast(([at]) => at <= t + 1e-4);
    const code = form && form[1];
    return [{ id: scene.act, kind: code ? 'code-arrow' : worldKind[s.kind] ?? s.kind,
      x: s.x, y: s.y, angle: code ? 0 : s.tilt, scale: code ? 1 : s.scale, size: 42,
      ...(code ? { phase: Math.max(0, t - form[0]), variant: melody.filter(at => at <= t + 1e-4).length } : {}) }];
  });
}
const worldClips = ['draw', 'graph', 'num'].map(act => worldClip(cursorScenes.find(scene => scene.act === act)));
const pen = worldClips[0];
const penShot = list.find(shot => shot.scene.act === 'draw');
pen.bounds = [408, 264, 648, 602];
pen.overlays = pen.frames.map((_, i) =>
  worlds.pen.penOverlay(world.FILM.actTime(pen.sourceStart + Math.min(i / pen.fps, pen.duration), penShot))
);
pen.markers.push({ at: 3.98, end: 5.8, label: '拖出贝塞尔控制柄', sourceId: 'pen-handle' });
pen.markers.sort((a, b) => a.at - b.at);

function excerpt(clip, id, title, start, end) {
  const from = Math.round(start * clip.fps), to = Math.round(end * clip.fps);
  const sourceStart = from / clip.fps;
  const duration = (to - from) / clip.fps;
  const markers = clip.markers.filter(m => m.at >= sourceStart && m.at < to / clip.fps).map(m => ({
    ...m, at: round(m.at - sourceStart),
    ...(m.end === undefined ? {} : { end: round(Math.min(duration, m.end - sourceStart)) })
  }));
  return { ...clip, id, title, duration, sourceStart, markers, frames: clip.frames.slice(from, to + 1) };
}
const selected = [
  excerpt(desktop, 'desktop-nudge', '按住标题栏，两段挪动', 37.8, 40),
  excerpt(desktop, 'desktop-marquee', '拖动框选', 84.5, 86.1),
  excerpt(recreation, 'recreation-handoff', '双光标交接，抓取后甩入', 14.8, 21.9),
  excerpt(recreation, 'recreation-collaboration', '彩色协作光标陆续入场', 23, 28.05)
];

const data = { format: 'cursor-motion-tracks/v1',
  columns: ['id', 'kind', 'x', 'y', 'angle', 'scale', 'size', 'color?', 'phase?', 'variant?'],
  clips: [...selected, ...worldClips] };
writeFileSync(new URL('./data/source-tracks.js', import.meta.url),
  '/* Numeric source-motion samples; generated by extract-motion.mjs. */\n' +
  'globalThis.CursorSourceTracks = ' + JSON.stringify(data) + ';\n');
writeFileSync(new URL('./data/action-index.json', import.meta.url), JSON.stringify({
  format: 'cursor-motion-index/v1', clips: data.clips.map(({ frames, overlays, ...clip }) => clip)
}, null, 2) + '\n');
console.log(`Captured ${data.clips.length} source tracks and ${data.clips.reduce((s,c) => s + c.frames.length, 0)} frame samples.`);
