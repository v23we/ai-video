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
    },
    "WIDE_TILT": {
      "label": "全景微倾",
      "scenario": "适用景别：全景 / 开场。轻微俯仰与偏转（4° / -6°），适合开场与全局交代，稳重不晕",
      "mode": "dolly", "duration": 2.6, "zoomFrom": 1.015, "zoomTo": 1.065,
      "drift": 0.006, "tiltX": 4, "tiltY": -6, "fov": 58, "tiltGlide": 0.15,
      "bezier": [0.42, 0, 0.58, 1]
    },
    "MEDIUM_TILT": {
      "label": "中景侧拍",
      "scenario": "适用景别：中景。中等单反斜拍立体透视（9° / -12°），适合主界面与核心流程演示",
      "mode": "dolly", "duration": 2.5, "zoomFrom": 1.06, "zoomTo": 1.14,
      "drift": 0.007, "tiltX": 9, "tiltY": -12, "fov": 58, "tiltGlide": 0.16,
      "bezier": [0.42, 0, 0.58, 1]
    },
    "CLOSE_TILT_LEFT": {
      "label": "近景左斜特写",
      "scenario": "适用景别：近景 / 特写。强左斜拍特写（14° / -16°），突出局部控件与操作细节",
      "mode": "dolly", "duration": 2.4, "zoomFrom": 1.16, "zoomTo": 1.26,
      "drift": 0.005, "tiltX": 14, "tiltY": -16, "fov": 58, "tiltGlide": 0.18,
      "bezier": [0.42, 0, 0.58, 1]
    },
    "CLOSE_TILT_RIGHT": {
      "label": "近景右斜特写",
      "scenario": "适用景别：近景 / 特写。反向强右斜拍特写（14° / +16°），方便相邻镜头正负交替切换视角",
      "mode": "dolly", "duration": 2.4, "zoomFrom": 1.16, "zoomTo": 1.26,
      "drift": 0.005, "tiltX": 14, "tiltY": 16, "fov": 58, "tiltGlide": 0.18,
      "bezier": [0.42, 0, 0.58, 1]
    }
  };
  /* @STUDIO_PRESETS_END */

  const center = [0.5, 0.5];
  const defaultCurve = [0.42, 0, 0.58, 1];
  const DEFAULT_FOV = 58;

  function resolvePreset(preset) {
    if (typeof preset === 'string' && Object.hasOwn(PRESETS, preset)) return PRESETS[preset];
    if (preset && typeof preset === 'object') return preset;
    throw new Error('未知摄影机预设：' + preset);
  }

  function perspectiveDistance(fov = DEFAULT_FOV, width = 1920, height = 1080) {
    if (!(fov > 0)) return 0;
    const clampedFov = clamp(fov, 1, 120);
    return Math.hypot(width, height) / (2 * Math.tan((clampedFov * Math.PI) / 360));
  }

  function tiltSafeScale(tiltX, tiltY, perspPx, width, height) {
    if (!(perspPx > 0) || (Math.abs(tiltX) < 1e-4 && Math.abs(tiltY) < 1e-4)) return 1;
    const hw = width / 2;
    const hh = height / 2;
    const rx = (tiltX * Math.PI) / 180;
    const ry = (tiltY * Math.PI) / 180;
    const ca = Math.cos(rx), sa = Math.sin(rx);
    const cb = Math.cos(ry), sb = Math.sin(ry);
    const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => {
      const X = x * cb;
      const Y = y * ca + x * sa * sb;
      const Z = y * sa - x * ca * sb;
      const w = Math.max(0.12, 1 - Z / perspPx);
      return [X / w, Y / w];
    });
    let required = 1;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = corners[i];
      const [bx, by] = corners[(i + 1) % 4];
      let nx = by - ay;
      let ny = -(bx - ax);
      let c = nx * ax + ny * ay;
      if (c < 0) { nx = -nx; ny = -ny; c = -c; }
      if (c > 1e-6) {
        const need = Math.abs(nx) * hw + Math.abs(ny) * hh;
        required = Math.max(required, need / c);
      }
    }
    return required * 1.006;
  }

  function dofAngleFromTilt(tiltX = 0, tiltY = 0, fallback = 0) {
    if (Math.abs(tiltX) < 0.01 && Math.abs(tiltY) < 0.01) return fallback;
    const rx = (tiltX * Math.PI) / 180;
    const ry = (tiltY * Math.PI) / 180;
    const gx = -Math.cos(rx) * Math.sin(ry);
    const gy = Math.sin(rx);
    let deg = (Math.atan2(-gx, gy) * 180) / Math.PI;
    if (deg > 90) deg -= 180;
    if (deg < -90) deg += 180;
    return deg;
  }

  function evaluate(t, preset, { from = center, to = center, tiltFrom, tiltTo, cursorAt } = {}) {
    const p = resolvePreset(preset);
    const duration = p.duration || 2.5;
    const phase = clamp(t / duration);
    if (p.mode === 'shake') {
      if (t <= 0 || phase === 1) return { shakeX: 0, shakeY: 0 };
      const progress = clamp(cubicBezier(p.bezier || defaultCurve)(phase).progress);
      const amplitude = p.strength * (1 - progress) ** p.decay * Math.min(1, t * p.frequency * 4);
      const angle = 2 * Math.PI * p.frequency * t;
      return { shakeX: amplitude * Math.sin(angle), shakeY: amplitude * 0.55 * Math.sin(angle * 1.37) };
    }
    const u = clamp(cubicBezier(p.bezier || defaultCurve)(phase).progress);
    const endTiltX = tiltTo?.[0] ?? p.tiltX ?? 0;
    const endTiltY = tiltTo?.[1] ?? p.tiltY ?? 0;
    const glide = clamp(p.tiltGlide ?? 0, 0, 1);
    const startTiltX = tiltFrom?.[0] ?? p.tiltXFrom ?? (endTiltX * (1 - glide));
    const startTiltY = tiltFrom?.[1] ?? p.tiltYFrom ?? (endTiltY * (1 - glide));
    const tiltFields = {
      tiltX: lerp(startTiltX, endTiltX, u),
      tiltY: lerp(startTiltY, endTiltY, u),
      fov: p.fov ?? DEFAULT_FOV,
      ...(p.perspective !== undefined ? { perspective: p.perspective } : {}),
    };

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
      return { x: x / total, y: y / total, scale: p.zoomTo ?? 1.18, maxPan: p.maxPan ?? 0.075, ...tiltFields };
    }
    const x = lerp(from[0], to[0], u);
    const y = lerp(from[1], to[1], u);
    if (p.mode === 'pan') return { x, y, scale: p.zoomTo ?? 1.2, maxPan: p.maxPan ?? 0.09, ...tiltFields };
    const drift = p.drift ?? 0;
    const zoomFrom = p.zoomFrom ?? 1;
    const zoomTo = p.zoomTo ?? zoomFrom;
    return {
      x: x + drift * Math.sin(Math.PI * 2 * u),
      y: y + drift * 0.6 * Math.sin(Math.PI * u),
      scale: lerp(zoomFrom, zoomTo, u),
      maxPan: p.maxPan ?? 0.12,
      ...tiltFields,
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
    const tiltX = frame.tiltX || 0;
    const tiltY = frame.tiltY || 0;
    const fov = frame.fov ?? DEFAULT_FOV;
    const perspPx = frame.perspective > 0
      ? frame.perspective
      : fov > 0 ? perspectiveDistance(fov, width, height) : 0;
    const tilted = perspPx > 0 && (Math.abs(tiltX) >= 1e-4 || Math.abs(tiltY) >= 1e-4);
    layer.style.transformOrigin = 'center';
    if (!tilted) {
      layer.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      return { scale, tiltScale: 1, effectiveScale: scale, perspective: 0, tiltX: 0, tiltY: 0 };
    }
    const tiltScale = tiltSafeScale(tiltX, tiltY, perspPx, width, height);
    layer.style.transform =
      `scale(${tiltScale}) perspective(${perspPx}px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) translate(${x}px, ${y}px) scale(${scale})`;
    return { scale, tiltScale, effectiveScale: scale * tiltScale, perspective: perspPx, tiltX, tiltY };
  }

  return { PRESETS, DEFAULT_FOV, resolvePreset, perspectiveDistance, tiltSafeScale, dofAngleFromTilt, evaluate, apply };
});
