/* Controls and reusable recipe text for the studio libraries. */
(function (root) {
  'use strict';
  const CURSOR = 'Cursor-Motion-Library';
  const PUSH = 'fast-push-blur';
  const SLIDE = 'directional-slide';
  const PLAYER = 'player-presets';
  const BG = 'bg-presets';
  const MOIRE = 'screen-moire';
  const CAMERA = 'camera-motion';
  const FILM = 'film-optics';

  const linear = [0.333, 0.333, 0.667, 0.667];
  const ease = [0.42, 0, 0.58, 1];
  const range = (path, label, min, max, step, unit = '') => ({ type: 'range', path, label, min, max, step, unit });
  const select = (path, label, choices) => ({ type: 'select', path, label, choices });
  const toggle = (path, label) => ({ type: 'checkbox', path, label });
  const input = (path, label, type = 'text') => ({ type, path, label });
  const group = (title, fields, open = true) => ({ title, fields, open });
  const fps = path => select(path, '抽帧', [[null, '连续'], [24, '24 fps'], [15, '15 fps'], [12, '12 fps'], [8, '8 fps'], [6, '6 fps']]);
  const directions = [['up', '向上'], ['down', '向下'], ['left', '向左'], ['right', '向右']];
  const actions = [['move', '普通移动'], ['click', '点击'], ['drag', '拖拽'], ['exit', '退场']];
  const anchors = [['top', '顶部'], ['center', '中心'], ['top-left', '左上角'], ['top-right', '右上角'], ['bottom-left', '左下角'], ['bottom-right', '右下角']];
  const categories = [
    ['运镜与转场', [PUSH, SLIDE, CAMERA]],
    ['互动与界面', [CURSOR, PLAYER]],
    ['背景与光学', [BG, MOIRE, FILM]],
  ];

  function follower(name, title) {
    const at = key => 'followers.' + name + '.' + key;
    return group(title, [
      toggle(at('enabled'), '挂载随动件'),
      range(at('delay'), '跟随延迟', 0, 0.26, 0.005, 's'),
      range(at('rotation'), '旋转驱动比例', -1, 1.6, 0.02, '×'),
      select(at('anchor'), '抓取支点', anchors),
      range(at('landing'), '落点回弹强度', 0, 2, 0.05, '×'),
    ], false);
  }

  function pushFields(at) {
    return [
      range(at + 'duration', '持续时长', 0.12, 1, 0.001, 's'),
      range(at + 'peakBlurPx', '峰值模糊', 0, 42, 0.5, 'px'),
      range(at + 'bloomStrength', '高光柔化', 0, 0.14, 0.002),
      fps(at + 'stepFps'),
    ];
  }

  function slidePhase(key, name) {
    return group(name, [
      toggle(key + '.enabled', '启用'),
      range(key + '.distance', '位移幅度', 0, 88, 1, 'px'),
      range(key + '.duration', '相位时长', 0.04, 0.4, 0.01, 's'),
    ]);
  }

  const modules = {
    [CURSOR]: {
      title: '光标动作', icon: '↖', defaultKey: 'ELASTIC_DRAG', registry: CursorMotion.PRESETS,
      path: 'Cursor-Motion-Library/lib/motion.js', usage: '移动、点击、抓放卡片和光标退场',
      prepare: preset => CursorMotion.resolvePreset(preset),
      controls: () => [
        group('动作与迪士尼动画法则', [
          select('action', '动作类型', actions),
          range('duration', '循环时长', 1, 3, 0.05, 's'),
          range('physics.anticipationAmount', '前摇幅度', 0, 0.3, 0.005, '×'),
          range('physics.anticipationPortion', '前摇时长占比', 0, 0.6, 0.01, '×'),
          range('physics.arc', '轨迹弧度', -0.45, 0.45, 0.01),
        ]),
        group('按压与挤压回弹', [
          range('physics.clickDepth', '点击按下', 0, 0.62, 0.01, '×'),
          range('physics.grabDepth', '抓取按住', 0, 0.62, 0.01, '×'),
          range('physics.releaseDepth', '松手挤压', 0, 0.38, 0.01, '×'),
          range('physics.press', '按下时长', 0.025, 0.2, 0.005, 's'),
          range('physics.squashRatio', '拉伸比例', 0, 1, 0.05, '×'),
          range('physics.release', '弹性恢复时长', 0.08, 0.65, 0.01, 's'),
          range('physics.pressHz', '恢复弹簧频率', 1, 10, 0.1, 'Hz'),
          range('physics.pressDamping', '恢复弹簧阻尼', 0.05, 0.95, 0.01),
        ], false),
        group('高级物理手感', [
          range('physics.dampingOut', '去程阻尼', 0.06, 1.45, 0.01),
          range('physics.dampingReturn', '返程阻尼', 0.06, 1.45, 0.01),
          range('physics.hz', '摆动弹簧频率', 0.6, 9, 0.1, 'Hz'),
          range('physics.tilt', '速度倾角增益', 0, 0.1, 0.001),
          range('physics.maxAngle', '最大摆角', 0, 75, 1, '°'),
          range('physics.landingAmount', '落点余震振幅', 0, 0.4, 0.01, '×'),
          range('physics.landingPeriod', '余震周期', 0.06, 0.55, 0.01, 's'),
          range('physics.landingTime', '衰减时长', 0.05, 0.85, 0.01, 's'),
        ], false),
        follower('upper', '上方随动件 · 标签'),
        follower('lower', '下方随动件 · 卡片'),
      ],
      feel: p => {
        const f = p.physics;
        return `${Object.fromEntries(actions)[p.action]}；前摇幅度 ${f.anticipationAmount}×、占时 ${f.anticipationPortion}×；弧度 ${f.arc}；前后阻尼 ${f.dampingOut}/${f.dampingReturn}，摆动 ${f.hz} Hz、上限 ${f.maxAngle}°；点击/抓取/松手挤压 ${f.clickDepth}/${f.grabDepth}/${f.releaseDepth}；余震 ${f.landingAmount}，周期 ${f.landingPeriod}s。随动件上/下延迟 ${p.followers.upper.delay}s/${p.followers.lower.delay}s，支点 ${Object.fromEntries(anchors)[p.followers.upper.anchor]}/${Object.fromEntries(anchors)[p.followers.lower.anchor]}。`;
      },
      invoke: (p, key, dirty) => [
        '加载光标脚本和 lib/apple-theme.js、lib/shapes.js。',
        'const cursorAt = CursorMotion.compilePreset(' + (dirty ? 'settings' : key) + ');',
        '用 cursorAt(t - actionStart) 采样 x/y、angle、scaleX/scaleY 和 followers。用 CursorGlyphs.createCursor(svg).update(state, localTime) 渲染光标；子元素以 anchor 为归一化变换支点。可在 createClip 的动作数据里替换项目坐标。',
      ],
    },
    [PUSH]: {
      title: '快速推镜模糊', icon: '⊙', defaultKey: 'VOX_MATCH_SWITCH', registry: FastPushBlur.PRESETS,
      path: 'fast-push-blur/fast-push-blur.js', usage: '单主体快速强调或双主体切换',
      prepare: p => {
        const spec = { ...p, pushAmount: p.pushAmount ?? 1 };
        if (spec.transition) spec.transition = { ...spec.transition, ...FastPushBlur.transitionPhases(spec) };
        else if (!spec.bezier) spec.bezier = FastPushBlur.curves.defaultBezierForMode(spec.mode ?? 'bell', spec.influence ?? 0.72);
        return spec;
      },
      controls: p => [
        group('运镜', [range('pushAmount', '推镜幅度', 0, 2, 0.02, '×'), ...(p.transition ? [] : pushFields(''))]),
        ...(p.transition ? [group('主体 A · 离场', pushFields('transition.out.')), group('主体 B · 入场', pushFields('transition.in.'))] : []),
      ],
      feel: p => p.transition
        ? `同尺度对切，推镜幅度 ${p.pushAmount}×；A/B 时长 ${p.transition.out.duration}s/${p.transition.in.duration}s，峰值模糊 ${p.transition.out.peakBlurPx}px/${p.transition.in.peakBlurPx}px，抽帧 ${p.transition.out.stepFps || '连续'}/${p.transition.in.stepFps || '连续'}。`
        : `推镜幅度 ${p.pushAmount}×、时长 ${p.duration}s、峰值模糊 ${p.peakBlurPx}px，${p.stepFps ? p.stepFps + ' fps 抽帧' : '连续采样'}。`,
      invoke: (p, key, dirty) => p.transition ? [
        'const cam = FastPushBlur.interpolatePresetTransition(t, tCut, ' + (dirty ? 'settings' : key) + ', fromCam, toCam);',
        '按 cam 更新镜头尺寸、旋转和 filterCss。在 tCut 从主体 A 切到 B，保持接力尺度。',
      ] : [
        'const cam = FastPushBlur.interpolateCamera(t, tStart, fromCam, toCam, ' + (dirty ? 'settings' : '{ preset: ' + key + ' }') + ');',
        '把 cam.scale、cam.rot 和 cam.filterCss 应用到镜头容器。',
      ],
    },
    [SLIDE]: {
      title: '同向位移动势', icon: '⇢', defaultKey: 'DISNEY_PREP_REBOUND', registry: DirectionalSlide.PRESETS,
      path: 'directional-slide/directional-slide.js', usage: '在两个主体间用同方向位移承接视线',
      prepare: p => p,
      controls: () => [
        group('双主体位移', [
          select('direction', '位移方向', directions),
          select('blendMode', '衔接方式', [['hard-cut', '硬切'], ['relay', '交接淡入淡出']]),
          range('outDistance', 'A 离场距离', 0, 180, 1, 'px'),
          range('inDistance', 'B 入场距离', 0, 180, 1, 'px'),
          range('outDuration', 'A 位移时长', 0.08, 0.9, 0.01, 's'),
          range('inDuration', 'B 位移时长', 0.08, 0.9, 0.01, 's'),
          select('bAlignMode', 'B 对齐方式', [['auto', '自动'], ['edge', '边缘'], ['center', '居中'], ['none', '自由']]),
          fps('stepFps'),
        ]),
        slidePhase('outAnticipation', '主体 A · 前摇'),
        slidePhase('inFollowThrough', '主体 B · 后摇'),
      ],
      feel: p => `${Object.fromEntries(directions)[p.direction]}；A/B 位移 ${p.outDistance}px/${p.inDistance}px；前摇 ${p.outAnticipation.enabled ? p.outAnticipation.distance + 'px' : '关闭'}、后摇 ${p.inFollowThrough.enabled ? p.inFollowThrough.distance + 'px' : '关闭'}；${p.stepFps ? p.stepFps + ' fps 抽帧' : '连续采样'}。`,
      invoke: (p, key, dirty) => [
        'const frame = DirectionalSlide.evaluateTransition(t, tCut, { ' + (dirty ? '...settings' : 'preset: ' + key) + ', rectA, rectB });',
        '把 frame.out 和 frame.in 的 transformCss、visible、opacity 分别应用到主体 A 与 B。主体矩形按项目坐标传入。',
      ],
    },
    [PLAYER]: {
      title: '播放器外观', icon: '▣', defaultKey: 'MAC_NEON_CINEMA', registry: PlayerPresets.PRESETS,
      path: 'player-presets/player-presets.js', usage: '展示成品视频、产品录屏或带品牌的画面',
      prepare: p => ({ transitionBezier: linear, duration: 2.5, showBrandOnMedia: false, ...p }),
      controls: () => [
        group('外壳与尺寸', [
          select('chassisStyle', '外壳风格', [['mac-dark', '深色窗口'], ['frameless', '无边框'], ['titanium', '钛金属']]),
          toggle('titlebar', '显示窗口标题栏'),
          range('width', '播放器宽度', 320, 1440, 1, 'px'),
          range('height', '播放器高度', 240, 1000, 1, 'px'),
          select('scrubTheme', '进度条样式', [['coral', '珊瑚橙'], ['white', '白色'], ['groove', '凹槽式']]),
          range('duration', '循环时长', 1, 3, 0.05, 's'),
        ]),
        group('标题与屏幕内容', [
          input('windowTitle', '窗口标题'), input('brandTitle', '品牌名称'), input('brandSubtitle', '品牌副标题'),
          toggle('showBrandOnMedia', '品牌叠加到媒体'), { type: 'media' },
        ]),
      ],
      feel: p => `${p.chassisStyle} 外壳，${p.width}×${p.height} px；${p.scrubTheme} 进度条；窗口「${p.windowTitle || '无'}」、品牌「${p.brandTitle || '无'}」。${p.mediaAsset ? '屏幕媒体 ' + p.mediaAsset + '。' : ''}`,
      invoke: (p, key, dirty) => [
        'const player = PlayerPresets.mount(' + key + ', host' + (dirty ? ', settings' : '') + ');',
        '按预设的 transitionBezier 映射 0–1 的播放进度，调用 player.renderAt(t, { progress, timeText, mediaTime })。也可用 imageSrc 或 videoSrc 替换为项目画面。',
      ],
    },
    [BG]: {
      title: '背景主题', icon: '▦', defaultKey: 'SUNLIT_GRID_DESK', registry: BgPresets.PRESETS,
      path: 'bg-presets/bg-presets.js', usage: '为产品操作、卡片或界面演示铺设底层环境',
      prepare: p => ({
        transitionBezier: ease, duration: 2.5, stageBg: '#EDEDEB', ...p,
        grid: { cellSize: 100, textureOpacity: 0, dustOpacity: 0, ...p.grid },
        grain: { enabled: true, opacity: 0.042, ...p.grain },
        tree: { enabled: false, preset: 'SUNLIT_PALM', opacity: 0.26, bleed: 180, sway: 1, swaySpeed: 1, ...p.tree },
      }),
      controls: () => [
        group('网格与纸感', [
          input('stageBg', '底色', 'color'),
          range('grid.cellSize', '网格间距', 35, 180, 1, 'px'),
          range('grid.textureOpacity', '纸面纹理', 0, 0.65, 0.01),
          range('grid.dustOpacity', '胶片微尘', 0, 0.14, 0.002),
          toggle('grain.enabled', '启用颗粒'),
          range('grain.opacity', '颗粒浓度', 0, 0.12, 0.002),
        ]),
        group('日光树影', [
          toggle('tree.enabled', '启用树影'),
          range('tree.opacity', '树影浓度', 0, 0.55, 0.01),
          range('tree.sway', '摇曳幅度', 0, 2.2, 0.05, '×'),
          range('tree.swaySpeed', '摇曳速度', 0, 3, 0.05, '×'),
          range('duration', '循环时长', 1, 3, 0.05, 's'),
        ]),
      ],
      feel: p => `${p.stageBg} 底色，网格 ${p.grid.cellSize}px、纸纹 ${p.grid.textureOpacity}、胶片微尘 ${p.grid.dustOpacity}；${p.tree.enabled ? '树影浓度 ' + p.tree.opacity + '、摇曳幅度 ' + p.tree.sway : '树影关闭'}。`,
      invoke: (p, key, dirty) => [
        '先加载 studio-grid-bg/studio-grid-bg.js 和 tree-shadow/tree-shadow.js。',
        'const bg = BgPresets.mount(' + key + ', { ' + (dirty ? '...settings, ' : '') + 'camera, stage });',
        '根据 transitionBezier 和 duration 对循环相位做往返缓动，并调用 bg.renderAt(easedPhase * duration)。',
      ],
    },
    [MOIRE]: {
      title: '屏幕摩尔纹', icon: '≋', defaultKey: 'SHOUZHUO_OPTICAL', registry: ScreenMoire.PRESETS,
      path: 'screen-moire/screen-moire.js', usage: '在有屏幕的近景与推镜中模拟光学拍屏纹理',
      prepare: p => ({ transitionBezier: ease, duration: 2.5, zoomLow: 1, zoomHigh: 1.7, ...p }),
      controls: () => [
        group('光学参数', [
          range('moire', '摩尔纹深度', 0, 0.75, 0.01),
          range('px', '像素节距', 1.5, 4, 0.05, 'px'),
          range('pitch', '子像素间距', 0.75, 1.8, 0.01),
          range('mtf', '光学柔化', 0.35, 1.35, 0.01),
          range('scan', '水平扫描线', 0, 0.4, 0.01),
          range('sharpen', '传感器微锐化', 0, 0.4, 0.01),
        ]),
        group('拍屏推拉', [
          range('zoomLow', '起始倍率', 0.8, 1.8, 0.02, '×'),
          range('zoomHigh', '目标倍率', 0.8, 2.5, 0.02, '×'),
          range('duration', '循环时长', 1, 3, 0.05, 's'),
        ]),
      ],
      feel: p => `深度 ${p.moire}，像素节距 ${p.px}px、MTF ${p.mtf}、扫描线 ${p.scan}、锐化 ${p.sharpen}；推拉 ${p.zoomLow}× → ${p.zoomHigh}×。`,
      invoke: (p, key, dirty) => [
        'const optics = ScreenMoire.attach(null, { ' + (dirty ? '...settings' : 'preset: ' + key) + ', stage, width, height });',
        '用 transitionBezier 为 zoomLow → zoomHigh 做往返缓动，缩放屏幕主体后，用相同的 scale 调用 optics.update(t, { fx, fy, scale, rot, blur })。',
      ],
    },
    [CAMERA]: {
      title: '虚拟摄影机', icon: '⌖', defaultKey: 'SLOW_PUSH', registry: CameraMotion.PRESETS,
      path: 'camera-motion/camera-motion.js', usage: '在同一镜头内独立调度摄影机',
      prepare: p => ({ bezier: ease, ...p, loopDuration: p.loopDuration ?? (p.mode === 'shake' ? 2 : p.duration) }),
      controls: p => [
        group('循环与摄影机', [
          range('loopDuration', '预览循环', 1, 3, 0.05, 's'),
          ...(p.mode === 'shake' ? [
            range('duration', '震动时长', 0.08, 0.65, 0.01, 's'),
            range('strength', '微震幅度', 0, 0.025, 0.001, '× 短边'),
            range('frequency', '振动频率', 4, 22, 0.5, 'Hz'),
            range('decay', '余震衰减', 1, 5, 0.1),
          ] : [
            ...(p.mode !== 'follow' ? [range('duration', '运镜时长', 1, 3, 0.05, 's')] : []),
            ...(p.mode === 'dolly' ? [range('zoomFrom', '起始倍率', 1, 1.25, 0.005, '×')] : []),
            range('zoomTo', p.mode === 'dolly' ? '终点倍率' : '镜头倍率', 1, 1.35, 0.005, '×'),
            ...(p.mode === 'dolly' ? [range('drift', '漂移幅度', 0, 0.04, 0.001)] : [
              range('maxPan', '平移限幅', 0, 0.18, 0.005, '× 画幅'),
              ...(p.mode === 'follow' ? [range('lag', '跟拍滞后', 0, 0.55, 0.01, 's')] : []),
            ]),
          ]),
        ]),
      ],
      feel: p => p.mode === 'shake'
        ? `微震 ${p.duration}s，幅度 ${p.strength}× 短边，频率 ${p.frequency}Hz。`
        : `镜头倍率 ${p.zoomFrom ? p.zoomFrom + ' → ' : ''}${p.zoomTo}×${p.lag === undefined ? '' : '，滞后 ' + p.lag + 's'}。`,
      invoke: (p, key, dirty) => [
        '先加载 motion-core/motion-core.js。镜头包裹演员层，画幅负责裁切。主体和光标使用自己的事件时间。',
        'const frame = CameraMotion.evaluate(t - shotStart, ' + (dirty ? 'settings' : key) +
          (p.mode === 'shake' ? ');' : ', { from, to, cursorAt });'),
        p.mode === 'shake'
          ? '从撞击标记开始采样，CameraMotion.apply(camera, { ...baseFrame, ...frame }, { width, height }); 可叠加在当前镜头上。'
          : 'from/to 为归一化坐标 [x,y]。跟拍的 cursorAt(localTime) 返回归一化光标坐标。用 CameraMotion.apply(camera, frame, { width, height }); 应用镜头。',
      ],
    },
    [FILM]: {
      title: '景深与电影质感', icon: '◉', defaultKey: 'RACK_FOCUS', registry: FilmOptics.PRESETS,
      path: 'film-optics/film-optics.js', usage: '控制背景景深与成片统一光学质感',
      prepare: p => p,
      controls: () => [
        group('背景对焦', [
          range('blurPx', '背景虚化', 0, 24, 0.5, 'px'),
          range('focusDuration', '对焦过渡', 0.1, 1.5, 0.05, 's'),
          range('duration', '循环时长', 1, 3, 0.05, 's'),
        ]),
        group('电影质感', [
          range('vignette', '暗角浓度', 0, 0.65, 0.01),
          range('bloom', '高光柔化', 0, 0.75, 0.01),
          range('bloomRadius', '高光半径', 1, 28, 1, 'px'),
          range('grain', '胶片颗粒', 0, 0.25, 0.005),
        ]),
      ],
      feel: p => `背景最多虚化 ${p.blurPx}px，对焦过渡 ${p.focusDuration}s，暗角 ${p.vignette}、高光 ${p.bloom}、颗粒 ${p.grain}。`,
      invoke: (p, key, dirty) => [
        '先加载 motion-core/motion-core.js。指定画幅 stage、独立背景层 background，以及需要散光的局部发光层 highlights。',
        'const optics = FilmOptics.mount(' + (dirty ? 'settings' : key) + ', { stage, background, highlights });',
        'optics.renderAt(t, { focus: FilmOptics.focusAt(t - focusStart, ' + (dirty ? 'settings' : key) + ', fromFocus, toFocus) }); 焦点值 0–1，主体层保持清晰。',
      ],
    },
  };

  function recipe(id, key, p, dirty) {
    const module = modules[id];
    const name = JSON.stringify(key);
    const motionSettings = [PLAYER, BG, MOIRE].includes(id);
    const lines = [
      '在目标镜头复用以下动效配方。',
      '库：' + id + '（' + module.title + '）',
      '预设：' + p.label + ' / ' + key + (dirty ? '（以本段参数覆盖为准）' : ''),
      '典型用法：' + (p.scenario || module.usage),
      '关键手感：' + module.feel(p),
      '源码：motion-libs/' + module.path,
    ];
    if (dirty || motionSettings) {
      const settings = dirty ? p : {
        transitionBezier: p.transitionBezier, duration: p.duration,
        ...(id === MOIRE ? { zoomLow: p.zoomLow, zoomHigh: p.zoomHigh } : {}),
      };
      lines.push('参数：const settings = ' + JSON.stringify(settings) + ';');
    }
    if (motionSettings) {
      lines.push('加载 motion-core/motion-core.js，使用 MotionCore.cubicBezier(settings.transitionBezier)(phase).progress 计算 easedPhase。循环 phase = (localTime % settings.duration) / settings.duration；背景与推拉用 1 - Math.abs(2 * phase - 1) 作为往返输入。');
    }
    return [...lines, ...module.invoke(p, name, dirty)].join('\n');
  }

  root.StudioModules = { CURSOR, PUSH, SLIDE, PLAYER, BG, MOIRE, CAMERA, FILM, modules, categories, recipe };
})(globalThis);
