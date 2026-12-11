/* Actor motion evaluated from local time so previews, seeks, and exports agree. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../motion-core/motion-core.js'));
  else root.MotionBehavior = factory(root.MotionCore);
})(globalThis, function (core) {
  'use strict';
  const { clamp, lerp, remap, easeOutCubic, easeInOutCubic, spring, bell } = core;
  const number = (defaultValue, min, max, scale) => ({ default: defaultValue, min, max, scale });
  const duration = value => number(value, 0.12, 120, 'durationScale');
  const amount = (value, max) => number(value, 0, max, 'amplitudeScale');
  const overshoot = (value, max) => number(value, 0, max, 'overshootScale');

  function neutral() {
    return { translate: [0, 0], rotate: 0, scale: 1, scaleX: 1, scaleY: 1, opacity: 1, emphasis: 0 };
  }

  function pulse(t, start, peak, end) {
    return t <= peak ? easeOutCubic(remap(t, start, peak)) : 1 - easeOutCubic(remap(t, peak, end));
  }

  function xy(value, fallback, label) {
    if (value === undefined) return fallback;
    if (!Array.isArray(value) || value.length !== 2 || !value.every(v => Number.isFinite(v) && Math.abs(v) <= 300)) {
      throw new Error(label + ' 需要两个范围在 -300 到 300 之间的目标相对百分比。');
    }
    return [...value];
  }

  function offset(point, progress = 1) {
    return point.map(value => value * progress);
  }

  function characters(value, label) {
    if (value === undefined) return [];
    if (typeof value !== 'string' || value.length > 2000) throw new Error(label + ' 需要最多 2000 字的文本。');
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value), part => part.segment);
  }

  const definitions = {
    CLICK_FEEDBACK: {
      label: '点击反馈', scenario: '为按钮、入口和选择状态添加按压、回弹和确认反馈。',
      avoid: '无点击动作的旁白段落。', pairsWith: ['SOFT_CLICK', 'IMPACT_SHAKE'],
      params: {
        duration: duration(0.42), depth: amount(0.065, 0.24), rebound: overshoot(0.014, 0.08),
        highlight: amount(0.38, 1),
      },
      build(p) {
        const press = 0.22, respond = 0.36;
        return {
          points: { arrival: 0, peak: press / 2, release: press, state: respond },
          frame(u) {
            const squash = u < press
              ? easeInOutCubic(remap(u, 0, press)) : 1 - easeOutCubic(remap(u, press, 0.55));
            const recovery = bell(u, press, 0.78);
            return { scale: 1 - p.depth * squash + p.rebound * recovery,
              emphasis: p.highlight * pulse(u, press, respond, 1) };
          },
        };
      },
    },
    ELASTIC_DRAG: {
      label: '弹性抓取与放下', scenario: '以独立演员表现接近、抓取、负重跟随、释放和落位。',
      avoid: '要求像素级直线平移的表格浏览。', pairsWith: ['DESKTOP_SWAY', 'CURSOR_FOLLOW'],
      params: {
        duration: duration(1.45), lift: amount(4, 15), tilt: amount(7, 22), rebound: overshoot(3, 14),
      },
      build(p, input) {
        const to = xy(input.to, [28, -6], 'ELASTIC_DRAG input.to');
        const grab = 0.22, carry = 0.34, release = 0.76;
        return {
          hold: true,
          points: { arrival: grab, peak: (carry + release) / 2, release, state: 1 },
          frame(u) {
            const lift = pulse(u, grab, carry, 0.94);
            const travel = easeInOutCubic(remap(u, carry, release));
            const weight = bell(u, carry, release);
            const landing = bell(u, release, 1) * p.rebound;
            return { translate: [to[0] * travel, to[1] * travel - p.lift * lift + landing],
              scale: 1 + 0.012 * lift, rotate: -p.tilt * weight, zIndex: u >= grab && u < release ? 2 : undefined };
          },
        };
      },
    },
    WINDOW_OPEN: {
      label: '窗口展开', scenario: '图标触发后，窗口展开并带入内容。',
      avoid: '需要即时切换且相机已经大幅移动的镜头。', pairsWith: ['SLOW_PUSH', 'SUBTLE_FILM'],
      params: { duration: duration(0.62), inset: amount(12, 35), rebound: overshoot(0.018, 0.1) },
      build(p) {
        return {
          points: { peak: 0.16, state: 0.62 },
          frame(u) {
            const opening = easeOutCubic(remap(u, 0.16, 0.82));
            return { translate: [0, (1 - opening) * p.inset],
              scale: 1 - (1 - opening) * p.inset / 100 + p.rebound * bell(u, 0.58, 1),
              opacity: easeOutCubic(remap(u, 0.14, 0.72)) };
          },
        };
      },
    },
    CARD_CAROUSEL: {
      label: '卡片换层', scenario: '让两张卡片以方向、转角和遮挡完成交接。',
      avoid: '大段正文需要连续阅读的画面。', pairsWith: ['SNAPPY_PURE_MOMENTUM', 'FOCUS_PAN'],
      params: { duration: duration(0.72), distance: amount(38, 120), tilt: amount(7, 24) },
      build(p, input) {
        const role = input.role ?? 'incoming';
        if (!['incoming', 'outgoing'].includes(role)) throw new Error('CARD_CAROUSEL input.role 需要 incoming 或 outgoing。');
        const direction = input.direction ?? 1;
        if (![1, -1].includes(direction)) throw new Error('CARD_CAROUSEL input.direction 需要 1 或 -1。');
        const outgoing = role === 'outgoing';
        return {
          hold: outgoing,
          points: { arrival: 1, peak: 0.5, state: 0.5 },
          frame(u) {
            const progress = easeInOutCubic(u);
            const offset = outgoing ? -progress : 1 - progress;
            return { translate: [offset * p.distance * direction, 0], rotate: p.tilt * offset * direction,
              opacity: outgoing ? 1 - progress : progress,
              zIndex: (u < 0.5) === outgoing ? 2 : 1 };
          },
        };
      },
    },
    MENU_SELECT: {
      label: '悬停与菜单选择', scenario: '用悬停高亮、按压选择和收束提示菜单状态。',
      avoid: '连续多次点击且菜单需要保持完全静止的场景。', pairsWith: ['SOFT_CLICK', 'CURSOR_FOLLOW'],
      params: { duration: duration(0.58), depth: amount(0.04, 0.16), highlight: amount(0.5, 1) },
      build(p) {
        const press = 0.43, chosen = 0.58;
        return {
          points: { arrival: 0.16, peak: (0.3 + press) / 2, release: chosen, state: chosen },
          frame(u) {
            const squash = u < press
              ? easeInOutCubic(remap(u, 0.3, press)) : 1 - easeOutCubic(remap(u, press, 0.72));
            return { scale: 1 - p.depth * squash,
              emphasis: p.highlight * pulse(u, 0.06, chosen, 1) };
          },
        };
      },
    },
    AI_GENERATE: {
      label: '输入、等待与流式输出', scenario: '按字数安排输入、等待、逐字生成和滚动进度。',
      avoid: '观众必须长时间阅读完整结果且没有保留展示时长的镜头。', pairsWith: ['FOCUS_PAN', 'SUBTLE_FILM'],
      params: { duration: duration(4), charsPerSecond: number(24, 2, 90), pause: number(0.44, 0.05, 5) },
      build(p, input, durationWasSet) {
        const prompt = characters(input.prompt, 'AI_GENERATE input.prompt');
        const output = characters(input.text, 'AI_GENERATE input.text');
        if (!output.length) throw new Error('AI_GENERATE 需要非空的 input.text。');
        const typingSeconds = prompt.length / p.charsPerSecond;
        const streamSeconds = output.length / p.charsPerSecond;
        const naturalSeconds = typingSeconds + p.pause + streamSeconds;
        const duration = durationWasSet ? p.duration : clamp(naturalSeconds * p.duration / 4, 0.12, 120);
        const asked = typingSeconds / naturalSeconds, answered = (typingSeconds + p.pause) / naturalSeconds;
        return {
          duration,
          hold: true,
          points: { arrival: asked, state: answered },
          frame(u) {
            const inputProgress = asked > 0 ? remap(u, 0, asked) : 1;
            const progress = remap(u, answered, 1);
            const phase = u < asked ? 'input' : u < answered ? 'waiting' : 'streaming';
            return {
              phase, progress, scroll: progress,
              prompt: prompt.slice(0, Math.floor(prompt.length * inputProgress)).join(''),
              text: output.slice(0, Math.floor(output.length * progress)).join(''),
              emphasis: phase === 'waiting' ? 0.16 + 0.08 * Math.sin(u * Math.PI * 12) : 0,
            };
          },
        };
      },
    },
    DATA_TALLY: {
      label: '指标递增与停留', scenario: '在指标卡中同步更新数值和进度，并在落点停留。',
      avoid: '需要还原逐条时间序列或完整比例关系的数据图表。', pairsWith: ['SLOW_PUSH', 'SUBTLE_FILM'],
      params: { duration: duration(0.95), precision: number(0, 0, 6) },
      build(p, input) {
        const { from = 0, to, unit = '' } = input;
        if (!Number.isFinite(from) || !Number.isFinite(to) || typeof unit !== 'string') {
          throw new Error('DATA_TALLY 需要有限数值 input.to，可选 input.from 和文字 input.unit。');
        }
        if (!Number.isInteger(p.precision)) throw new Error('DATA_TALLY.precision 需要整数。');
        return {
          hold: true,
          points: { peak: 0.5, state: 1 },
          frame(u) {
            const progress = easeInOutCubic(u);
            return { progress, text: (from * (1 - progress) + to * progress).toFixed(p.precision) + unit };
          },
        };
      },
    },
    LIST_REORDER: {
      label: '列表重排', scenario: '让被抓取的行落位，并给其他行单独安排让位。',
      avoid: '需要保持模板行高完全固定的静态报表。', pairsWith: ['DESKTOP_SWAY', 'CURSOR_FOLLOW'],
      params: { duration: duration(0.7), lift: amount(0.035, 0.12) },
      build(p, input) {
        const role = input.role ?? 'dragged';
        if (!['dragged', 'neighbor'].includes(role)) throw new Error('LIST_REORDER input.role 需要 dragged 或 neighbor。');
        const dragging = role === 'dragged';
        const to = xy(input.to, [0, dragging ? 100 : -100], 'LIST_REORDER input.to');
        const start = dragging ? 0.13 : 0.31;
        return {
          hold: true,
          points: { arrival: 0.86, peak: (start + 0.86) / 2, release: 0.86, state: 1 },
          frame(u) {
            return { translate: offset(to, easeInOutCubic(remap(u, start, 0.86))),
              scale: dragging ? 1 + p.lift * bell(u, 0, 1) : 1,
              zIndex: dragging && u < 0.86 ? 2 : undefined };
          },
        };
      },
    },
    FILE_TRANSFER: {
      label: '文件移动与进度反馈', scenario: '让文件移到目标，再显示传输进度与完成确认。',
      avoid: '没有传输或导入动作的画面。', pairsWith: ['ELASTIC_DRAG', 'SOFT_CLICK'],
      params: { duration: duration(1.9), highlight: amount(0.5, 1) },
      build(p, input) {
        const to = xy(input.to, [38, 0], 'FILE_TRANSFER input.to');
        const arrival = 0.34, complete = 0.83;
        return {
          hold: true,
          points: { arrival, peak: arrival / 2, release: arrival, state: complete },
          frame(u) {
            return { translate: offset(to, easeInOutCubic(remap(u, 0, arrival))),
              progress: remap(u, arrival, complete), emphasis: p.highlight * pulse(u, complete, 0.89, 1) };
          },
        };
      },
    },
    ELEMENT_MORPH: {
      label: '尺寸与形态切换', scenario: '在圆角、宽高和表面状态之间连续变形。',
      avoid: '不能拉伸的标志、字号很小的文字或已精确定位的交互控件。', pairsWith: ['RACK_FOCUS', 'SLOW_PUSH'],
      params: {
        duration: duration(0.64), width: number(1.12, 0.2, 2), height: number(0.84, 0.2, 2),
        radiusFrom: number(4, 0, 50), radiusTo: number(18, 0, 50), rebound: overshoot(0.12, 0.5),
      },
      build(p) {
        return {
          hold: true,
          points: { peak: 0.5, state: 1 },
          frame(u) {
            const settle = spring(remap(u, 0.72, 1), 0.72, 2.1) - 1;
            const progress = easeInOutCubic(u) - p.rebound * settle * bell(u, 0.72, 1);
            return { scaleX: lerp(1, p.width, progress), scaleY: lerp(1, p.height, progress),
              radius: lerp(p.radiusFrom, p.radiusTo, clamp(progress)) };
          },
        };
      },
    },
  };

  const PRESETS = Object.freeze(Object.fromEntries(Object.entries(definitions).map(([id, { build, ...metadata }]) => [
    id, Object.freeze({ id, ...metadata }),
  ])));

  function compile({ preset, target, params = {}, input = {} } = {}, motion = {}) {
    if (!Object.hasOwn(definitions, preset)) throw new Error('未知复合行为：' + preset);
    if (target !== undefined && (typeof target !== 'string' || !target.trim())) throw new Error(preset + ' 的 target 需要命名演员。');
    const definition = definitions[preset];
    if (!params || typeof params !== 'object' || Array.isArray(params) ||
        !input || typeof input !== 'object' || Array.isArray(input)) throw new Error(preset + ' 的 params 和 input 需要对象。');
    for (const key of Object.keys(params)) {
      if (!Object.hasOwn(definition.params, key)) throw new Error(preset + ' 不支持参数 ' + key);
    }
    const values = Object.fromEntries(Object.entries(definition.params).map(([key, spec]) => {
      const scale = motion[spec.scale] ?? 1;
      const fallback = clamp(spec.default * scale, spec.min, spec.max);
      const value = params[key] ?? fallback;
      if (!Number.isFinite(value) || value < spec.min || value > spec.max) {
        throw new Error(`${preset}.${key} 范围应为 ${spec.min}～${spec.max}。`);
      }
      return [key, value];
    }));
    const behavior = definition.build(values, input, params.duration !== undefined);
    const duration = behavior.duration ?? values.duration;
    const milestones = Object.fromEntries(Object.entries(behavior.points).map(([point, ratio]) => [point, ratio * duration]));
    return {
      preset, target, duration, milestones, hold: Boolean(behavior.hold),
      sample(t) {
        if (!Number.isFinite(t)) throw new Error('行为采样时间必须是有限秒数。');
        if (t < 0 || t > duration) return neutral();
        return { ...neutral(), ...behavior.frame(t / duration) };
      },
    };
  }

  return { PRESETS, compile, neutral };
});
