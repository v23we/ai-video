/* Background focus, selected highlight glow and a stage-space film finish. */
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
    }
  };
  /* @STUDIO_PRESETS_END */

  function resolvePreset(preset) {
    if (typeof preset === 'string' && Object.hasOwn(PRESETS, preset)) return PRESETS[preset];
    if (preset && typeof preset === 'object') return preset;
    throw new Error('未知光学预设：' + preset);
  }

  function focusAt(t, preset, from = 0, to = 1) {
    const p = resolvePreset(preset);
    return lerp(from, to, clamp(cubicBezier(p.bezier)(clamp(t / p.focusDuration)).progress));
  }

  function mount(preset, { stage, background, highlights } = {}) {
    let p = resolvePreset(preset);
    const backgroundFilter = background?.style.filter || '';
    const highlightFilter = highlights?.style.filter || '';
    const overlay = stage.ownerDocument.createElement('div');
    const vignette = stage.ownerDocument.createElement('div');
    const grain = stage.ownerDocument.createElement('div');
    const tile = stage.ownerDocument.createElement('canvas');
    tile.width = tile.height = 128;
    const ctx = tile.getContext('2d');
    overlay.style.display = 'contents';
    for (const layer of [vignette, grain]) {
      Object.assign(layer.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '20' });
    }
    grain.style.mixBlendMode = 'soft-light';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.append(vignette, grain);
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

    return {
      setPreset(next) { p = resolvePreset(next); },
      renderAt(t, { focus = 0 } = {}) {
        const blur = p.blurPx * clamp(focus);
        if (background) background.style.filter = blur ? `blur(${blur}px)` : backgroundFilter;
        if (highlights) highlights.style.filter = p.bloom
          ? `drop-shadow(0 0 ${p.bloomRadius}px rgba(235,245,255,${clamp(p.bloom)}))`
          : highlightFilter;
        vignette.style.background = `radial-gradient(ellipse at center, transparent 38%, rgba(0,0,0,${clamp(p.vignette)}) 100%)`;
        grain.style.opacity = clamp(p.grain);
        if (p.grain) grain.style.backgroundImage = grainFrame(Math.floor(Math.max(0, t) * 12) % 8);
      },
      destroy() {
        overlay.remove();
        if (background) background.style.filter = backgroundFilter;
        if (highlights) highlights.style.filter = highlightFilter;
      },
    };
  }

  return { PRESETS, resolvePreset, focusAt, mount };
});
