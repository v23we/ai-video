import { clamp, readManifest, resolveClips } from './project-format.mjs';

export const builtIns = [
  { id: '02-recreation-film', title: '复刻', width: 1080, height: 1920, editable: true },
  { id: '01-split-desktop', title: '分身乏术', width: 1440, height: 1080 },
  { id: '03-world-without-ai', title: '没有 AI 的世界线', width: 1080, height: 1920 }
];

const labels = {
  tilt: '开场运镜', tweetIn: '帖子组件入场', cursorIn: '光标入场', swipe: '光标滑动', pull: '拉远镜头',
  toPlay: '移向播放按钮', play: '原片占位播放', ret: '光标返回', dimIn: '背景压暗', dimOut: '背景恢复',
  lift: '提起视频卡片', drag: '拖拽视频', aiIn: 'AI 窗口入场', pan: '转场摇镜', type: '输入提示词',
  slam: '卡片下砸', out: '原片卡片出场', send: '发送运镜', fly: '卡片飞入', pullOut: '拉远镜头',
  winOut: '窗口出场', m1out: '特写一出场', m2out: '特写二出场', cmtCam: '评论区运镜',
  type3: '输入评论', cmtGone: '评论出场', backCam: '镜头回退', reply3: '逐字生成回复',
  expand: '展开视频', playV: '复刻占位播放', credIn: '片尾入场', end: '结束'
};

function ranges(cuts, duration) {
  return cuts.map((cut, i) => ({ ...cut, end: cuts[i + 1]?.start ?? duration }))
    .filter(cut => cut.end > cut.start);
}

export function builtInUrl(project, edits) {
  const url = new URL(`../${project.id}/index.html?capture`, location.href);
  if (project.editable && (Object.keys(edits.events).length || Object.keys(edits.enter).length)) {
    url.hash = new URLSearchParams({ 'motion-tune': JSON.stringify({ events: edits.events, enter: edits.enter }) }).toString();
  }
  return url.href;
}

export async function readBuiltIn(project, view) {
  const animation = await view.animationReady ?? view.animation;
  if (!animation || !Number.isFinite(animation.duration)) throw new Error('工程没有返回预览数据。');
  const duration = animation.duration;
  const fps = view.M?.FPS ?? 30;
  let shots;
  let bars;
  let clips;
  if (project.id === '02-recreation-film') {
    shots = ranges(view.STORY.SHOTS.map(s => ({ id: s.id, start: s.from / fps })), duration);
    bars = [];
    clips = view.TUNE.timeline.map(item => {
      const x = view.STORY.TL[item.id];
      const kind = item.kind ?? (/(?:^out$|out$|Gone$)/i.test(item.id) ? 'exit' : /In$/.test(item.id) ? 'enter' : 'move');
      return {
        id: item.id, label: labels[item.id] ?? item.id, kind,
        track: kind === 'event' ? '触发点' : kind === 'exit' ? '出场' : kind === 'enter' || kind === 'group' ? '入场' :
          item.curve === 'cam' || kind === 'spike' ? '运镜' : kind === 'stream' || kind === 'type' ? '文字' : '动作',
        startFrame: x.f0, durationFrames: x.dur, baseFrame: x.base, ref: item.ref, at: item.at,
        offset: item.offset ?? 0, timing: 'relative', canDuration: item.id !== 'tweetIn' && Object.hasOwn(item, 'dur'),
        properties: item.id === 'tweetIn' ? [{ id: 'stagger', label: '组件错峰倍率', min: 0.25, max: 4, step: 0.05 }] : [],
        params: item.id === 'tweetIn' ? { stagger: item.stagger ?? 1 } : {},
        curveName: item.curve, canCurve: Boolean(x.curve),
        bezier: x.curve?.bezier && Array.from(x.curve.bezier),
        samples: x.curve && Array.from({ length: 81 }, (_, i) => x.curve(i / 80)),
        keyframes: x.keys ?? x.times
      };
    });
  } else if (project.id === '01-split-desktop') {
    shots = ranges(view.DeskShots.list.map((s, i) => ({ id: `S${i + 1}`, label: `S${i + 1} · ${s.kind}`, start: s.t })), duration);
    bars = view.TL.bars.map(b => ({ start: b.t, label: `B${b.bar}` }));
    clips = view.DeskScript.events.map((e, i) => ({
      id: `${e.type}-${i + 1}`, label: [e.type, e.copy ?? e.id].filter(Boolean).join(' · '),
      kind: e.type, track: e.type, startFrame: e.t * fps, durationFrames: Math.max(0, (e.t1 ?? e.t) - e.t) * fps
    }));
  } else {
    shots = Array.from(animation.shots);
    bars = view.filmTimeline.bars.map((b, i) => ({ start: b.start, label: `B${i}` }));
    clips = Object.entries(view.filmTimeline.events).filter(([, t]) => Number.isFinite(t)).map(([id, t]) => ({
      id, label: id, kind: 'event', track: '触发点', startFrame: t * fps, durationFrames: 0
    }));
  }
  return {
    ...project, fps, duration, shots, bars, clips, tune: view.TUNE,
    seek: t => animation.seek(clamp(t, 0, Math.max(0, duration - 1e-8))),
    fastPreview: () => { if (project.id === '01-split-desktop') return view.renderAt && (t => {
      view.NO_BLUR = true;
      view.renderAt(clamp(t, 0, duration - 1e-8));
    }); }
  };
}

const importHeaders = { 'X-Motion-Import': '1' };
const escapePath = p => p.split('/').map(encodeURIComponent).join('/');

export async function stageFolder(files) {
  const entries = Array.from(files, file => [file.webkitRelativePath.split('/').slice(1).join('/'), file]);
  const usable = entries.filter(([name]) => name && !name.split('/').some(p => p.startsWith('.') || ['node_modules', '__pycache__'].includes(p)));
  const manifest = usable.find(([name]) => name === 'motion.project.json');
  if (!manifest) throw new Error('所选文件夹的根目录需要 motion.project.json。');
  const project = readManifest(JSON.parse(await manifest[1].text()));
  if (builtIns.some(item => item.id === project.id)) throw new Error('项目 ID 已被仓库示例使用。');
  if (!usable.some(([name]) => name === project.entry)) throw new Error(`文件夹缺少入口 ${project.entry}。`);
  if (usable.length > 3000 || usable.reduce((sum, [, file]) => sum + file.size, 0) > 256 * 1024 ** 2) {
    throw new Error('每个导入项目最多 3000 个文件、256 MB。');
  }
  const response = await fetch('/api/import', { method: 'POST', headers: importHeaders });
  if (!response.ok) throw new Error(await response.text() || '无法创建导入会话，请通过本地工作台打开。');
  const { id } = await response.json();
  const pending = usable.map(([name, file]) => ({ url: `/api/import/${id}/${escapePath(name)}`, file }));
  let failed;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (pending.length && !failed) {
      const { url, file } = pending.pop();
      try {
        const result = await fetch(url, { method: 'PUT', headers: importHeaders, body: file });
        if (!result.ok) throw new Error(`无法载入 ${file.name}（${result.status}）。`);
      } catch (error) { failed = error; }
    }
  }));
  if (failed) {
    await dropStage(id).catch(() => {});
    throw failed;
  }
  return { ...project, importId: id, url: `/imports/${id}/${escapePath(project.entry)}` };
}

export const dropStage = id => fetch(`/api/import/${id}`, { method: 'DELETE', headers: importHeaders });

export function createChannel(view) {
  const waiting = new Map();
  function reply(event) {
    if (event.source !== view || event.origin !== 'null' || event.data?.type !== 'motion-workbench-reply/v1') return;
    waiting.get(event.data.id)?.(event.data.error);
  }
  addEventListener('message', reply);
  return {
    send(action, value) {
      return new Promise((resolve, reject) => {
        const id = crypto.randomUUID();
        const timer = setTimeout(() => waiting.get(id)?.('动画未响应。请检查入口是否调用 MotionWorkbench.connect。'), 5000);
        waiting.set(id, error => {
          clearTimeout(timer);
          waiting.delete(id);
          error ? reject(new Error(error)) : resolve();
        });
        view.postMessage({ type: 'motion-workbench/v1', id, action, value }, '*');
      });
    },
    close() {
      removeEventListener('message', reply);
      for (const finish of waiting.values()) finish('项目已切换。');
    }
  };
}

export function importedData(project, channel, edits) {
  const clips = resolveClips(project, edits);
  return {
    ...project, clips, bars: project.markers.map(m => ({ label: m.label, start: m.startFrame / project.fps })).sort((a, b) => a.start - b.start),
    shots: project.shots.map(s => ({ ...s, start: s.startFrame / project.fps, end: (s.startFrame + s.durationFrames) / project.fps })).sort((a, b) => a.start - b.start),
    configure: () => channel.send('configure', { fps: project.fps, durationFrames: Math.round(project.duration * project.fps), clips }),
    seek: t => channel.send('seek', t)
  };
}
