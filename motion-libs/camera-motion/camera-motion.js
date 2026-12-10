/* Sample the camera from scene time. Scene actors keep their own coordinates. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../motion-core/motion-core.js'));
  else root.CameraMotion = factory(root.MotionCore);
})(globalThis, function (core) {
  'use strict';
  const { clamp, lerp, cubicBezier } = core;

  /* @STUDIO_PRESETS_START */
  const PRESETS = {
    "SLOW_PUSH": {
      "label": "微漂缓推",
      "scenario": "静止展示产品时轻轻走近主体",
      "mode": "dolly", "duration": 2.5, "zoomFrom": 1.025, "zoomTo": 1.085,
      "drift": 0.008, "bezier": [0.42, 0, 0.58, 1]
    },
    "SLOW_PULL": {
      "label": "呼吸缓拉",
      "scenario": "展示完细节后缓缓交代周围环境",
      "mode": "dolly", "duration": 2.5, "zoomFrom": 1.085, "zoomTo": 1.025,
      "drift": 0.008, "bezier": [0.42, 0, 0.58, 1]
    },
    "CURSOR_FOLLOW": {
      "label": "阻尼跟拍",
      "scenario": "用有限幅度跟随鼠标演示菜单操作",
      "mode": "follow", "duration": 2.5, "zoomTo": 1.18,
      "lag": 0.16, "maxPan": 0.075
    },
    "FOCUS_PAN": {
      "label": "双主体焦点平摇",
      "scenario": "在同屏菜单与卡片之间平滑转移视线",
      "mode": "pan", "duration": 2, "zoomTo": 1.2, "maxPan": 0.09,
      "bezier": [0.42, 0, 0.58, 1]
    },
    "IMPACT_SHAKE": {
      "label": "重击全屏微震",
      "scenario": "在点击、落点或撞击标记上叠加短促震感",
      "mode": "shake", "duration": 0.26, "strength": 0.009, "frequency": 17, "decay": 2.8,
      "bezier": [0.25, 0.1, 0.65, 1]
    }
  };
  /* @STUDIO_PRESETS_END */

  const center = [0.5, 0.5];
  const defaultCurve = [0.42, 0, 0.58, 1];

  function resolvePreset(preset) {
    if (typeof preset === 'string' && Object.hasOwn(PRESETS, preset)) return PRESETS[preset];
    if (preset && typeof preset === 'object') return preset;
    throw new Error('未知摄影机预设：' + preset);
  }

  function evaluate(t, preset, { from = center, to = center, cursorAt } = {}) {
    const p = resolvePreset(preset);
    const phase = clamp(t / p.duration);
    if (p.mode === 'shake') {
      if (t <= 0 || phase === 1) return { shakeX: 0, shakeY: 0 };
      const progress = clamp(cubicBezier(p.bezier || defaultCurve)(phase).progress);
      const amplitude = p.strength * (1 - progress) ** p.decay * Math.min(1, t * p.frequency * 4);
      const angle = 2 * Math.PI * p.frequency * t;
      return { shakeX: amplitude * Math.sin(angle), shakeY: amplitude * 0.55 * Math.sin(angle * 1.37) };
    }
    if (p.mode === 'follow') {
      let x = 0, y = 0, total = 0;
      // Finite history keeps seeks and out-of-order frame captures repeatable.
      for (let i = 0; i < 12; i++) {
        const weight = Math.exp(-i / 3);
        const point = cursorAt?.(Math.max(0, t - p.lag * i / 3)) || center;
        x += point[0] * weight;
        y += point[1] * weight;
        total += weight;
      }
      return { x: x / total, y: y / total, scale: p.zoomTo, maxPan: p.maxPan };
    }
    const u = clamp(cubicBezier(p.bezier || defaultCurve)(phase).progress);
    const x = lerp(from[0], to[0], u);
    const y = lerp(from[1], to[1], u);
    if (p.mode === 'pan') return { x, y, scale: p.zoomTo, maxPan: p.maxPan };
    return {
      x: x + p.drift * Math.sin(Math.PI * 2 * u),
      y: y + p.drift * 0.6 * Math.sin(Math.PI * u),
      scale: lerp(p.zoomFrom, p.zoomTo, u), maxPan: 0.12,
    };
  }

  function apply(layer, frame, { width, height }) {
    const shortSide = Math.min(width, height);
    const shakeX = (frame.shakeX || 0) * shortSide;
    const shakeY = (frame.shakeY || 0) * shortSide;
    const scale = Math.max(frame.scale ?? 1, 1 + 2 * Math.abs(shakeX) / width, 1 + 2 * Math.abs(shakeY) / height);
    const maxPan = frame.maxPan ?? 0.12;
    function shift(focus, size, shake) {
      const coverage = (scale - 1) * size / 2;
      const offset = clamp((0.5 - (focus ?? 0.5)) * size * scale, -maxPan * size, maxPan * size);
      return clamp(offset, -coverage + Math.abs(shake), coverage - Math.abs(shake)) + shake;
    }
    const x = shift(frame.x, width, shakeX);
    const y = shift(frame.y, height, shakeY);
    layer.style.transformOrigin = 'center';
    layer.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  return { PRESETS, resolvePreset, evaluate, apply };
});
