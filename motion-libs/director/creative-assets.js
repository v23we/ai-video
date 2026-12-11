/* Named art direction and shot assembly built on the standard scene tracks. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./behavior.js'));
  else root.MotionCreativeAssets = factory(root.MotionBehavior);
})(globalThis, function (behavior) {
  'use strict';

  const STYLES = Object.freeze({
    INDUSTRIAL_MINIMAL: {
      id: 'INDUSTRIAL_MINIMAL', label: '工业极简',
      scenario: '用低饱和暖灰、橙色强调与机械阻尼展示生产工具或工艺。',
      avoid: ['大幅连续旋转', '高密度粒子', '拖拽释放后的多段回弹'],
      vars: {
        '--motion-stage': '#cec6b8', '--motion-text': '#211f1c', '--motion-muted': '#51463c',
        '--motion-accent': '#97401a', '--motion-grid': '#2c24141e', '--motion-panel': '#fffcf2dc',
        '--motion-border': '#56473660', '--motion-glow': '#cc541c', '--motion-bg-near': '#f2e9d8',
        '--motion-bg-mid': '#e3d6c2', '--motion-bg-far': '#c4b29b',
        '--motion-font': '"Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif',
        '--motion-letter-spacing': '-0.035em', '--motion-grid-size': '3.5cqw', '--motion-menu-active': '#d899632a',
      },
      motion: { durationScale: 0.93, amplitudeScale: 0.82, overshootScale: 0.58 },
      look: { preset: 'SUBTLE_FILM', overrides: { vignette: 0.12, bloom: 0.12, grain: 0.045 } },
      camera: { zoomGain: 0.86, driftGain: 0.64 },
      transitions: ['SNAPPY_PURE_MOMENTUM'],
      sound: '优先短促机械键声和低频脉冲。停顿用来交代结果。',
      rhythm: '功能反馈贴重拍，已完成的操作留一个稳定观察段。',
    },
    DARK_EDITORIAL: {
      id: 'DARK_EDITORIAL', label: '深色编辑感',
      scenario: '用冷绿灰、光学反差和留白表现产品细节、界面焦点或品牌收尾。',
      avoid: ['大面积高饱和色', '明灭过快的高光', '无叙事动机的急推'],
      vars: {
        '--motion-stage': '#14262b', '--motion-text': '#f5f5ef', '--motion-muted': '#cbdcd8',
        '--motion-accent': '#b5e9d6', '--motion-grid': '#b9dfd51b', '--motion-panel': '#142c33dc',
        '--motion-border': '#c1f0db5c', '--motion-glow': '#adffcf', '--motion-bg-near': '#56847a',
        '--motion-bg-mid': '#1e3e45', '--motion-bg-far': '#112529',
        '--motion-font': '"Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif',
        '--motion-letter-spacing': '-0.042em', '--motion-grid-size': '4cqw', '--motion-menu-active': '#507e6b58',
      },
      motion: { durationScale: 1.12, amplitudeScale: 0.92, overshootScale: 0.68 },
      look: { preset: 'SUBTLE_FILM', overrides: { vignette: 0.26, bloom: 0.26, grain: 0.07 } },
      camera: { zoomGain: 1, driftGain: 0.82 },
      transitions: ['VOX_MATCH_SWITCH', 'DISNEY_PREP_REBOUND'],
      sound: '选留有空间感的音色，匹配低频起势与较稀疏的落点声。',
      rhythm: '让镜头先交代焦点，再在卡点切换。细节展示允许低幅度持续运动。',
    },
  });

  const RECIPES = Object.freeze({
    PRODUCT_REVEAL: {
      id: 'PRODUCT_REVEAL', label: '产品揭幕', duration: 2.4,
      scenario: '先建立全景，再缓推到主体并展开产品窗。',
      avoid: '主体早已完成铺陈，当前镜头只需要紧凑反馈。',
      camera: { preset: 'SLOW_PUSH', from: [0.5, 0.5], to: [0.51, 0.54],
        overrides: { zoomFrom: 1.02, zoomTo: 1.09, drift: 0.007 } },
      behavior: { preset: 'WINDOW_OPEN', target: 'card', phase: 0 },
    },
    UI_FEATURE_DEMO: {
      id: 'UI_FEATURE_DEMO', label: '界面功能展示', duration: 2.6,
      scenario: '先交代界面，通过独立光标轨道引导观众，再打出明确的点击反馈。',
      avoid: '镜头没有指针或可识别的交互目标。',
      camera: { preset: 'CURSOR_FOLLOW',
        overrides: { zoomTo: 1.15, lag: 0.18, maxPan: 0.06 } },
      behavior: { preset: 'CLICK_FEEDBACK', target: 'card', phase: 0.44 },
      responseFocus: 0.32,
    },
    DETAIL_CLOSEUP: {
      id: 'DETAIL_CLOSEUP', label: '局部特写', duration: 1.8,
      scenario: '缓慢靠近关键局部，软化背景并保留稳定观察时间。',
      avoid: '重要信息分布在画幅多个角落的总览镜头。',
      camera: { preset: 'SLOW_PUSH', from: [0.5, 0.5], to: [0.55, 0.52],
        overrides: { zoomFrom: 1.06, zoomTo: 1.16, maxPan: 0.06, drift: 0.003 } },
      focus: 0.74,
    },
    SUBJECT_COMPARISON: {
      id: 'SUBJECT_COMPARISON', label: '多主体对比', duration: 2.6,
      scenario: '用同一镜头从左到右依次查看两个主体，保持两端的可读性。',
      avoid: '画面只有一个主体，或两侧必须使用不同景深的独立镜头。',
      requirements: '在同一场景摆放两个同时可见的主体。上下对比时通过 camera.from 和 camera.to 给出焦点坐标。',
      camera: { preset: 'FOCUS_PAN', from: [0.36, 0.53], to: [0.64, 0.53],
        overrides: { zoomTo: 1.11, maxPan: 0.06 } },
      focus: 0,
    },
    DATA_VISUALIZATION: {
      id: 'DATA_VISUALIZATION', label: '指标可视化', duration: 2.5,
      scenario: '先交代指标语境，再同步展示数字与进度的变化，最后停留在结果。',
      avoid: '需要独立坐标轴、统计图形或多条时间序列同时运动的图表。',
      requirements: '在标准模板中使用 card 作为指标卡。通过 input.to 提供数值，可附 input.from 和 input.unit。其他图表布局由项目场景提供。',
      camera: { preset: 'SLOW_PUSH', from: [0.5, 0.5], to: [0.55, 0.54],
        overrides: { zoomFrom: 1.02, zoomTo: 1.07, maxPan: 0.05, drift: 0.003 } },
      behavior: { preset: 'DATA_TALLY', target: 'card', phase: 0.19 },
      focus: 0.12,
    },
    INFORMATION_REVEAL: {
      id: 'INFORMATION_REVEAL', label: '信息揭示', duration: 2.25,
      scenario: '在标题出现后带出结果卡片，给观众留出阅读时间。',
      avoid: '需要在短时间内说明多个独立操作的段落。',
      camera: { preset: 'FOCUS_PAN', from: [0.46, 0.48], to: [0.54, 0.52],
        overrides: { zoomTo: 1.09, maxPan: 0.035 } },
      behavior: { preset: 'WINDOW_OPEN', target: 'card', phase: 0 },
    },
    CURSOR_GUIDE: {
      id: 'CURSOR_GUIDE', label: '光标引导', duration: 2.15,
      scenario: '镜头有限跟随光标，并在光标抵达后让目标控件短暂高亮。',
      avoid: '光标不可见、轨迹跨越多个无关控件或观众需要一直阅读固定位置的正文。',
      requirements: '提供独立光标轨迹。建议将 behaviorAt 绑定到这段光标动作的 arrival，并指定目标演员。',
      camera: { preset: 'CURSOR_FOLLOW', overrides: { zoomTo: 1.1, lag: 0.18, maxPan: 0.045 } },
      behavior: { preset: 'MENU_SELECT', target: 'menu', phase: 0.48, params: { depth: 0, highlight: 0.4 } },
    },
    MATCH_CUT: {
      id: 'MATCH_CUT', label: '构图匹配剪辑', duration: 1.65,
      scenario: '在指定卡点硬切到构图匹配的入镜画面，并用稳定镜头让变化易读。',
      avoid: '前后主题缺少可对应的轮廓、位置或方向。',
      requirements: '用 screen 或同一时间的剧本事件切换画面。前一镜结束帧与本镜开始帧须在项目构图中对齐主体位置、尺寸和朝向。',
      camera: { preset: 'SLOW_PUSH', from: [0.5, 0.5], to: [0.5, 0.5],
        overrides: { zoomFrom: 1.04, zoomTo: 1.04, drift: 0 } },
      focus: 0,
    },
    EMOTIONAL_CLIMAX: {
      id: 'EMOTIONAL_CLIMAX', label: '情绪高潮', duration: 2.3,
      scenario: '用稳定推进集中注意力，在主重音叠加一次短震和对焦，随后让观众看清结果。',
      avoid: '连续无重音变化的叙事段落，或屏幕细节需要完整可读的操作特写。',
      requirements: '把 impactAt 绑定到主重音。配乐与画面落点由项目提供，背景对焦需要启用可对焦的 look，例如 RACK_FOCUS。',
      camera: { preset: 'SLOW_PUSH', from: [0.5, 0.49], to: [0.54, 0.52],
        overrides: { zoomFrom: 1.025, zoomTo: 1.14, maxPan: 0.07, drift: 0.003 } },
      impact: { phase: 0.52, shake: 'IMPACT_SHAKE', focus: 0.65 },
    },
    BRAND_OUTRO: {
      id: 'BRAND_OUTRO', label: '品牌收尾', duration: 2,
      scenario: '镜头缓拉、居中停稳，留出末版品牌和文案的阅读时间。',
      avoid: '临近转场时仍需要继续追随运动主体的镜头。',
      camera: { preset: 'SLOW_PULL', from: [0.53, 0.52], to: [0.5, 0.5],
        overrides: { zoomFrom: 1.11, zoomTo: 1.02, drift: 0.004 } },
      focus: 0,
    },
  });

  function resolveStyle(id) {
    if (id == null) return null;
    if (typeof id === 'object' && Object.hasOwn(STYLES, id.id)) return STYLES[id.id];
    if (!Object.hasOwn(STYLES, id)) throw new Error('未知影片风格：' + id);
    return STYLES[id];
  }

  function applyStyle(stage, id) {
    const style = resolveStyle(id);
    if (style) for (const [key, value] of Object.entries(style.vars)) stage.style.setProperty(key, value);
    return style;
  }

  function expandShot(item, style) {
    const { recipe, id, at, lockBeat, screen, caption, target, camera, params, input, behaviorAt, impactAt } = item;
    if (!Object.hasOwn(RECIPES, recipe)) throw new Error('未知镜头配方：' + recipe);
    if (typeof id !== 'string' || !id.trim()) throw new Error('镜头配方需要稳定的 id。');
    if (at == null) throw new Error(id + ' 需要镜头起点 at。');
    const spec = RECIPES[recipe];
    const duration = item.duration ?? spec.duration;
    if (!Number.isFinite(duration) || duration <= 0) throw new Error(id + ' 需要有效的正数时长。');
    const cameraOverride = typeof camera === 'string' ? { preset: camera } : camera;
    const changedPreset = cameraOverride?.preset && cameraOverride.preset !== spec.camera.preset;
    const base = changedPreset ? {} : spec.camera;
    const settings = { duration, ...base.overrides };
    const selectedStyle = resolveStyle(style);
    if (selectedStyle) {
      for (const key of ['zoomFrom', 'zoomTo']) {
        if (settings[key] !== undefined) settings[key] = 1 + (settings[key] - 1) * selectedStyle.camera.zoomGain;
      }
      if (settings.drift !== undefined) settings.drift *= selectedStyle.camera.driftGain;
    }
    const shot = { ...base, ...cameraOverride, id, at, duration, ...(lockBeat ? { lockBeat } : {}),
      overrides: { ...settings, ...cameraOverride?.overrides } };
    const start = offset => ({ ref: id, point: 'start', offset });
    const events = [];
    if (screen !== undefined || caption !== undefined || spec.focus !== undefined) {
      events.push({ id: id + '.scene', at: start(0), ...(screen !== undefined ? { screen } : {}),
        ...(caption !== undefined ? { caption } : {}), ...(spec.focus !== undefined ? { focus: spec.focus } : {}) });
    }
    if (spec.impact) {
      const { phase, shake, focus } = spec.impact;
      events.push({ id: id + '.impact', at: impactAt ?? start(duration * phase), shake, focus });
    }
    const behaviors = [];
    if (spec.behavior) {
      const actor = spec.behavior;
      const defaultDuration = behavior.PRESETS[actor.preset].params.duration.default;
      const available = duration * (1 - actor.phase);
      const styledDuration = defaultDuration * (selectedStyle?.motion.durationScale ?? 1);
      const paramsForBehavior = { ...actor.params, ...params, duration: params?.duration ?? Math.min(styledDuration, available) };
      const behaviorId = id + '.behavior';
      behaviors.push({ id: behaviorId, at: behaviorAt ?? start(duration * actor.phase),
        preset: actor.preset, target: target ?? actor.target, params: paramsForBehavior, ...(input ? { input } : {}) });
      if (spec.responseFocus !== undefined) {
        events.push({ id: id + '.response', at: { ref: behaviorId, point: 'state' }, focus: spec.responseFocus });
      }
    }
    return { shots: [shot], events, behaviors };
  }

  return { STYLES, RECIPES, resolveStyle, applyStyle, expandShot };
});
