/* Background focus, edge/tilt-plane depth-of-field, highlight glow and a stage-space film finish. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../motion-core/motion-core.js'));
  else root.FilmOptics = factory(root.MotionCore);
})(globalThis, function (core) {
  'use strict';
  const { clamp, lerp, cubicBezier, mulberry32 } = core;

  /* @STUDIO_PRESETS_START */
  const PRESETS = {
    "RACK_FOCUS": {
      "label": "主体对焦 · 背景柔化",
      "scenario": "推近主体时把背景过渡到柔焦，保持前景文字清晰",
      "duration": 2.4, "focusDuration": 0.65, "blurPx": 9, "vignette": 0,
      "bloom": 0, "bloomRadius": 12, "grain": 0, "bezier": [0.42, 0, 0.58, 1]
    },
    "SUBTLE_FILM": {
      "label": "低强度电影质感",
      "scenario": "为多段镜头统一轻暗角、柔和高光与细颗粒",
      "duration": 2.4, "focusDuration": 0.65, "blurPx": 0, "vignette": 0.25,
      "bloom": 0.25, "bloomRadius": 14, "grain": 0.085, "bezier": [0.42, 0, 0.58, 1]
    },
    "WIDE_SUBTLE_DOF": {
      "label": "全景轻景深",
      "scenario": "适用景别：全景 / 开场。极轻周围渐变虚化，保留画面整体清晰度，可跟随全景微倾角度",
      "duration": 2.4, "focusDuration": 0.65, "blurPx": 0,
      "edgeDof": "tilt-plane", "dofStrength": 0.25, "focusBand": 0.46, "focusRadius": 0.44,
      "feather": 0.42, "focusX": 0.5, "focusY": 0.5, "dofAngle": -38, "followTilt": true,
      "vignette": 0.12, "bloom": 0.15, "bloomRadius": 12, "grain": 0.045, "bezier": [0.42, 0, 0.58, 1]
    },
    "MACRO_TILT_DOF": {
      "label": "近景斜面移轴",
      "scenario": "适用景别：近景 / 斜拍特写。配合近景 3D 斜拍使用，焦点带锐利、上下斜对角奶油虚化",
      "duration": 2.4, "focusDuration": 0.65, "blurPx": 0,
      "edgeDof": "tilt-plane", "dofStrength": 0.95, "focusBand": 0.22, "focusRadius": 0.26,
      "feather": 0.38, "focusX": 0.5, "focusY": 0.5, "dofAngle": -48, "followTilt": true,
      "vignette": 0.2, "bloom": 0.24, "bloomRadius": 14, "grain": 0.065, "bezier": [0.42, 0, 0.58, 1]
    },
    "CENTER_MACRO_DOF": {
      "label": "中心聚焦微距",
      "scenario": "适用景别：特写 / 中心主体。中心焦点 100% 清晰锐利，四周自然渐变虚化并叠加轻微暗角",
      "duration": 2.4, "focusDuration": 0.65, "blurPx": 0,
      "edgeDof": "radial", "dofStrength": 0.85, "focusBand": 0.24, "focusRadius": 0.26,
      "feather": 0.4, "focusX": 0.5, "focusY": 0.5, "dofAngle": 0, "followTilt": false,
      "vignette": 0.28, "bloom": 0.22, "bloomRadius": 14, "grain": 0.06, "bezier": [0.42, 0, 0.58, 1]
    }
  };
  /* @STUDIO_PRESETS_END */

  // Incremental quadrature weights so 6 stacked backdrop-filter layers sum smoothly to 1.0x total Gaussian sigma
  const DOF_STAGE_WEIGHTS = [0.127, 0.253, 0.351, 0.436, 0.514, 0.585];

  function resolvePreset(preset) {
    if (typeof preset === 'string' && Object.hasOwn(PRESETS, preset)) return PRESETS[preset];
    if (preset && typeof preset === 'object') return preset;
    throw new Error('未知光学预设：' + preset);
  }

  function focusAt(t, preset, from = 0, to = 1) {
    const p = resolvePreset(preset);
    const bezier = p.bezier || [0.42, 0, 0.58, 1];
    const dur = Math.max(0.001, p.focusDuration ?? 0.65);
    return lerp(from, to, clamp(cubicBezier(bezier)(clamp(t / dur)).progress));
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

  function resolveEdgeMode(rawMode, strength, hasTilt, hasRuntimeStrength) {
    if (!(strength > 0) || rawMode === false) return 'off';
    if (rawMode === 'tilt-plane' || rawMode === 'radial') return rawMode;
    if (rawMode === true) return 'tilt-plane';
    if (rawMode === 'off') return hasRuntimeStrength ? (hasTilt ? 'tilt-plane' : 'radial') : 'off';
    return hasTilt ? 'tilt-plane' : 'radial';
  }

  function mount(preset, { stage, background, highlights, captions } = {}) {
    let p = resolvePreset(preset);
    const doc = stage.ownerDocument;
    const backgroundFilter = background?.style.filter || '';
    const highlightFilter = highlights?.style.filter || '';
    const captionNodes = (Array.isArray(captions) ? captions : captions ? [captions] : [])
      .map(item => (typeof item === 'string' ? stage.querySelector(item) : item))
      .filter(Boolean);
    const savedCaptionZ = captionNodes.map(node => node.style.zIndex);
    for (const node of captionNodes) {
      if (!node.style.zIndex) node.style.zIndex = '21';
    }

    const overlay = doc.createElement('div');
    const dofContainer = doc.createElement('div');
    const dofLayers = DOF_STAGE_WEIGHTS.map(() => {
      const layer = doc.createElement('div');
      Object.assign(layer.style, {
        position: 'absolute',
        inset: '0',
        pointerEvents: 'none',
      });
      dofContainer.append(layer);
      return layer;
    });
    const vignette = doc.createElement('div');
    const grain = doc.createElement('div');
    const tile = doc.createElement('canvas');
    tile.width = tile.height = 128;
    const ctx = tile.getContext('2d');

    overlay.style.display = 'contents';
    Object.assign(dofContainer.style, {
      position: 'absolute',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '18',
      display: 'none',
    });
    for (const layer of [vignette, grain]) {
      Object.assign(layer.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '20' });
    }
    grain.style.mixBlendMode = 'soft-light';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.append(dofContainer, vignette, grain);
    stage.append(overlay);

    const frames = [];
    function grainFrame(index) {
      if (frames[index]) return frames[index];
      const random = mulberry32(1239 + index);
      const pixels = ctx.createImageData(tile.width, tile.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const level = Math.floor(random() * 256);
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = level;
        pixels.data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      return (frames[index] = `url("${tile.toDataURL()}")`);
    }

    let lastDofKey = '';
    function updateEdgeDof(opts, W, H) {
      const rx = opts.tiltX ?? opts.camera?.tiltX ?? 0;
      const ry = opts.tiltY ?? opts.camera?.tiltY ?? 0;
      const hasTilt = Math.abs(rx) >= 0.01 || Math.abs(ry) >= 0.01;
      const hasRuntimeStrength = opts.dofStrength !== undefined && opts.edgeDof === undefined;
      const strength = Math.max(0, opts.dofStrength ?? p.dofStrength ?? 0);
      const rawMode = opts.edgeDof ?? p.edgeDof;
      const mode = resolveEdgeMode(rawMode, strength, hasTilt, hasRuntimeStrength);
      const shortSide = Math.max(1, Math.min(W, H));
      const maxBlurPx = mode === 'off' ? 0 : strength * 18 * (shortSide / 540);
      const manualAngle = opts.dofAngle ?? p.dofAngle ?? 0;
      const followTilt = opts.followTilt ?? p.followTilt ?? true;
      const autoAligned = mode === 'tilt-plane' && Boolean(followTilt) && hasTilt;
      const resolvedAngle = autoAligned ? dofAngleFromTilt(rx, ry, manualAngle) : manualAngle;

      if (mode === 'off' || maxBlurPx < 0.12) {
        if (lastDofKey !== 'off') {
          dofContainer.style.display = 'none';
          lastDofKey = 'off';
        }
        return { edgeDof: 'off', dofStrength: 0, maxEdgeBlurPx: 0, dofAngle: resolvedAngle, autoAligned: false };
      }

      const focusX = clamp(opts.focusX ?? p.focusX ?? 0.5, 0, 1);
      const focusY = clamp(opts.focusY ?? p.focusY ?? 0.5, 0, 1);
      const clearNorm = clamp(
        mode === 'radial'
          ? (opts.focusRadius ?? opts.focusBand ?? p.focusRadius ?? p.focusBand ?? 0.26)
          : (opts.focusBand ?? opts.focusRadius ?? p.focusBand ?? p.focusRadius ?? 0.24),
        0,
        0.95
      );
      const featherNorm = clamp(opts.feather ?? p.feather ?? 0.38, 0.03, 1.2);

      const key = [
        mode, W, H, maxBlurPx.toFixed(2), focusX.toFixed(3), focusY.toFixed(3),
        clearNorm.toFixed(3), featherNorm.toFixed(3), resolvedAngle.toFixed(2),
      ].join('|');

      if (key !== lastDofKey) {
        lastDofKey = key;
        dofContainer.style.display = 'block';
        const count = dofLayers.length;
        const fx = focusX * W;
        const fy = focusY * H;

        if (mode === 'tilt-plane') {
          const rad = (resolvedAngle * Math.PI) / 180;
          const nx = -Math.sin(rad);
          const ny = Math.cos(rad);
          const cssDeg = (180 + resolvedAngle).toFixed(2);
          const gradLen = Math.abs(W * nx) + Math.abs(H * ny);
          const sFocus = gradLen * 0.5 + (fx - W * 0.5) * nx + (fy - H * 0.5) * ny;
          const halfClearPx = clearNorm * 0.5 * shortSide;
          const featherPx = Math.max(6, featherNorm * shortSide);

          for (let i = 0; i < count; i++) {
            const layer = dofLayers[i];
            const blurR = (maxBlurPx * DOF_STAGE_WEIGHTS[i]).toFixed(2);
            const t0 = i / count;
            const t1 = Math.min(1, (i + 1.65) / count);
            const inA = (sFocus - halfClearPx - t0 * featherPx).toFixed(1);
            const outA = (sFocus - halfClearPx - t1 * featherPx).toFixed(1);
            const midA = (0.5 * (Number(inA) + Number(outA))).toFixed(1);
            const inB = (sFocus + halfClearPx + t0 * featherPx).toFixed(1);
            const outB = (sFocus + halfClearPx + t1 * featherPx).toFixed(1);
            const midB = (0.5 * (Number(inB) + Number(outB))).toFixed(1);
            const mask = `linear-gradient(${cssDeg}deg, #000 ${outA}px, rgba(0,0,0,0.5) ${midA}px, transparent ${inA}px, transparent ${inB}px, rgba(0,0,0,0.5) ${midB}px, #000 ${outB}px)`;
            layer.style.backdropFilter = `blur(${blurR}px)`;
            layer.style.webkitBackdropFilter = `blur(${blurR}px)`;
            layer.style.maskImage = mask;
            layer.style.webkitMaskImage = mask;
          }
        } else {
          const refR = Math.hypot(W, H) * 0.42;
          const clearPx = clearNorm * refR;
          const featherPx = Math.max(8, featherNorm * refR);
          const cx = fx.toFixed(1);
          const cy = fy.toFixed(1);

          for (let i = 0; i < count; i++) {
            const layer = dofLayers[i];
            const blurR = (maxBlurPx * DOF_STAGE_WEIGHTS[i]).toFixed(2);
            const t0 = i / count;
            const t1 = Math.min(1, (i + 1.65) / count);
            const rIn = (clearPx + t0 * featherPx).toFixed(1);
            const rOut = (clearPx + t1 * featherPx).toFixed(1);
            const rMid = (0.5 * (Number(rIn) + Number(rOut))).toFixed(1);
            const mask = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${rIn}px, rgba(0,0,0,0.5) ${rMid}px, #000 ${rOut}px)`;
            layer.style.backdropFilter = `blur(${blurR}px)`;
            layer.style.webkitBackdropFilter = `blur(${blurR}px)`;
            layer.style.maskImage = mask;
            layer.style.webkitMaskImage = mask;
          }
        }
      }

      return { edgeDof: mode, dofStrength: strength, maxEdgeBlurPx: maxBlurPx, dofAngle: resolvedAngle, autoAligned };
    }

    return {
      setPreset(next) {
        p = resolvePreset(next);
        lastDofKey = '';
      },
      renderAt(t, opts = {}) {
        const focus = opts.focus ?? 0;
        const blur = (p.blurPx || 0) * clamp(focus);
        if (background) background.style.filter = blur ? `blur(${blur}px)` : backgroundFilter;
        if (highlights) highlights.style.filter = p.bloom
          ? `drop-shadow(0 0 ${p.bloomRadius || 12}px rgba(235,245,255,${clamp(p.bloom)}))`
          : highlightFilter;
        const W = stage.clientWidth || 720;
        const H = stage.clientHeight || 440;
        const dofState = updateEdgeDof(opts, W, H);
        const vigX = ((clamp(opts.focusX ?? p.focusX ?? 0.5, 0, 1)) * 100).toFixed(1);
        const vigY = ((clamp(opts.focusY ?? p.focusY ?? 0.5, 0, 1)) * 100).toFixed(1);
        const vigCenter = dofState.edgeDof === 'radial' ? `${vigX}% ${vigY}%` : 'center';
        vignette.style.background =
          `radial-gradient(ellipse at ${vigCenter}, transparent 38%, rgba(0,0,0,${clamp(p.vignette || 0)}) 100%)`;
        const grainAmt = clamp(p.grain || 0);
        grain.style.opacity = grainAmt;
        if (grainAmt) grain.style.backgroundImage = grainFrame(Math.floor(Math.max(0, t) * 12) % 8);
        return { blur, ...dofState };
      },
      destroy() {
        overlay.remove();
        if (background) background.style.filter = backgroundFilter;
        if (highlights) highlights.style.filter = highlightFilter;
        captionNodes.forEach((node, i) => { node.style.zIndex = savedCaptionZ[i]; });
      },
    };
  }

  return { PRESETS, resolvePreset, focusAt, dofAngleFromTilt, mount };
});
