/**
 * StudioGridBg — Reusable Minimalist Drafting-Grid Studio Desk & Paper Texture Library
 *
 * Mounts a camera-coupled physical studio paper surface with:
 *   - Crisp vector square grid + intersection `+` crosshairs (100% sharp at any zoom level)
 *   - Warm studio tabletop radial lighting gradient (or pure-white / dark presets)
 *   - Optional ultra-subtle analog film dust texture layer
 *   - Optional deterministic paper grain canvas & soft optical vignette on stage
 *
 * Usage:
 *   const bg = StudioGridBg.mount('#camera', { cellSize: 100, bleed: 240, dustUrl: './assets/bg-texture.jpg' });
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.StudioGridBg = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const PRESETS = Object.freeze({
    // Default: warm studio matte paper + 100px minimalist logo-design grid & crosshairs
    STUDIO_WARM: Object.freeze({
      width: 1080,
      height: 1920,
      bleed: 240,
      cellSize: 100,
      crossArm: 9.5,
      lineColor: 'rgba(30,32,38,0.072)',
      lineWidth: 1,
      crossColor: 'rgba(30,32,38,0.20)',
      crossWidth: 1.35,
      baseColor: '#E8E8E5',
      paperGradient: 'radial-gradient(ellipse 72% 58% at 50% 44%, #F0F0ED 0%, #E7E7E4 56%, #DBDBD7 100%)',
      offsetX: 40,
      offsetY: 20,
      zIndex: 1,
      textureUrl: null,
      textureOpacity: 0.24,
      textureBlend: 'multiply',
      textureZIndex: 2,
      dustUrl: null,
      dustOpacity: 0.032,
      dustZIndex: 2,
    }),
    // Stark minimalist pure-white logo grid
    PURE_WHITE: Object.freeze({
      width: 1080,
      height: 1920,
      bleed: 240,
      cellSize: 100,
      crossArm: 9.5,
      lineColor: 'rgba(20,22,26,0.065)',
      lineWidth: 1,
      crossColor: 'rgba(20,22,26,0.18)',
      crossWidth: 1.3,
      baseColor: '#FFFFFF',
      paperGradient: 'none',
      offsetX: 40,
      offsetY: 20,
      zIndex: 1,
      dustUrl: null,
      dustOpacity: 0,
      dustZIndex: 2,
    }),
    // Dark engineering blueprint grid
    DARK_STUDIO: Object.freeze({
      width: 1080,
      height: 1920,
      bleed: 240,
      cellSize: 100,
      crossArm: 9.5,
      lineColor: 'rgba(255,255,255,0.055)',
      lineWidth: 1,
      crossColor: 'rgba(255,255,255,0.22)',
      crossWidth: 1.3,
      baseColor: '#141518',
      paperGradient: 'radial-gradient(ellipse 74% 60% at 50% 42%, #1D1F25 0%, #141518 65%, #0D0E11 100%)',
      offsetX: 40,
      offsetY: 20,
      zIndex: 1,
      dustUrl: null,
      dustOpacity: 0,
      dustZIndex: 2,
    }),
  });

  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function buildGridDataUri(cfg) {
    const s = cfg.cellSize;
    const mid = s / 2;
    const a = cfg.crossArm;
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${s}' viewBox='0 0 ${s} ${s}'>` +
      `<path d='M${mid} 0V${s}M0 ${mid}H${s}' fill='none' stroke='${cfg.lineColor}' stroke-width='${cfg.lineWidth}'/>` +
      `<path d='M${mid} ${(mid - a).toFixed(2)}V${(mid + a).toFixed(2)}M${(mid - a).toFixed(2)} ${mid}H${(mid + a).toFixed(2)}' fill='none' stroke='${cfg.crossColor}' stroke-width='${cfg.crossWidth}'/>` +
      `</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  function mount(container, options) {
    const host = resolveEl(container);
    if (!host) throw new Error('[StudioGridBg] Container not found: ' + container);

    const base = (options && options.preset && PRESETS[options.preset]) || PRESETS.STUDIO_WARM;
    const cfg = Object.assign({}, base, options || {});
    const totalW = cfg.width + cfg.bleed * 2;
    const totalH = cfg.height + cfg.bleed * 2;

    const backdrop = document.createElement('div');
    backdrop.className = 'ml-studio-grid-bg';
    const gridUri = buildGridDataUri(cfg);
    const hasGrad = cfg.paperGradient && cfg.paperGradient !== 'none';

    Object.assign(backdrop.style, {
      position: 'absolute',
      left: `${-cfg.bleed}px`,
      top: `${-cfg.bleed}px`,
      width: `${totalW}px`,
      height: `${totalH}px`,
      backgroundColor: cfg.baseColor,
      backgroundImage: hasGrad ? `${gridUri}, ${cfg.paperGradient}` : gridUri,
      backgroundPosition: hasGrad
        ? `${cfg.bleed + cfg.offsetX}px ${cfg.bleed + cfg.offsetY}px, center center`
        : `${cfg.bleed + cfg.offsetX}px ${cfg.bleed + cfg.offsetY}px`,
      backgroundSize: hasGrad ? `${cfg.cellSize}px ${cfg.cellSize}px, 100% 100%` : `${cfg.cellSize}px ${cfg.cellSize}px`,
      backgroundRepeat: hasGrad ? 'repeat, no-repeat' : 'repeat',
      pointerEvents: 'none',
      zIndex: String(cfg.zIndex),
    });

    // Insert as first child so it always sits behind foreground layers
    host.insertBefore(backdrop, host.firstChild);

    let lastBgEl = backdrop;
    let textureEl = null;
    if (cfg.textureUrl && cfg.textureOpacity > 0) {
      textureEl = document.createElement('div');
      textureEl.className = 'ml-studio-texture-bg';
      Object.assign(textureEl.style, {
        position: 'absolute',
        left: `${-cfg.bleed}px`,
        top: `${-cfg.bleed}px`,
        width: `${totalW}px`,
        height: `${totalH}px`,
        backgroundImage: `url("${cfg.textureUrl}")`,
        backgroundPosition: 'center center',
        backgroundSize: 'cover',
        backgroundRepeat: 'no-repeat',
        mixBlendMode: cfg.textureBlend || 'multiply',
        opacity: String(cfg.textureOpacity),
        pointerEvents: 'none',
        zIndex: String(cfg.textureZIndex || 2),
      });
      lastBgEl.insertAdjacentElement('afterend', textureEl);
      lastBgEl = textureEl;
    }

    let dustEl = null;
    if (cfg.dustUrl && cfg.dustOpacity > 0) {
      dustEl = document.createElement('div');
      dustEl.className = 'ml-studio-dust-bg';
      Object.assign(dustEl.style, {
        position: 'absolute',
        left: `${-cfg.bleed}px`,
        top: `${-cfg.bleed}px`,
        width: `${totalW}px`,
        height: `${totalH}px`,
        background: `url("${cfg.dustUrl}") ${cfg.bleed}px ${cfg.bleed}px / ${cfg.width}px ${cfg.height}px repeat`,
        mixBlendMode: 'multiply',
        opacity: String(cfg.dustOpacity),
        pointerEvents: 'none',
        zIndex: String(cfg.dustZIndex),
      });
      lastBgEl.insertAdjacentElement('afterend', dustEl);
    }

    return {
      el: backdrop,
      textureEl,
      dustEl,
      setTextureOpacity(op) {
        if (textureEl) textureEl.style.opacity = String(op);
      },
      setDustOpacity(op) {
        if (dustEl) dustEl.style.opacity = String(op);
      },
      destroy() {
        backdrop.remove();
        if (textureEl) textureEl.remove();
        if (dustEl) dustEl.remove();
      },
    };
  }

  /**
   * Optional helper: mount deterministic paper grain canvas on the outer #stage.
   */
  function mountGrain(stageContainer, options) {
    const host = resolveEl(stageContainer);
    if (!host) return null;
    const cfg = Object.assign({
      width: 1080,
      height: 1920,
      tileSize: 180,
      opacity: 0.042,
      seed: 42026,
      zIndex: 90,
    }, options || {});

    const canvas = document.createElement('canvas');
    canvas.width = cfg.width;
    canvas.height = cfg.height;
    Object.assign(canvas.style, {
      position: 'absolute',
      inset: '0',
      width: `${cfg.width}px`,
      height: `${cfg.height}px`,
      pointerEvents: 'none',
      opacity: String(cfg.opacity),
      mixBlendMode: 'overlay',
      zIndex: String(cfg.zIndex),
    });

    const ctx = canvas.getContext('2d');
    const tile = document.createElement('canvas');
    tile.width = cfg.tileSize;
    tile.height = cfg.tileSize;
    const tctx = tile.getContext('2d');
    const img = tctx.createImageData(cfg.tileSize, cfg.tileSize);

    // Deterministic mulberry32 PRNG
    let a = cfg.seed >>> 0;
    const rand = () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rand() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    tctx.putImageData(img, 0, 0);
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, cfg.width, cfg.height);
    host.appendChild(canvas);

    return {
      el: canvas,
      destroy() { canvas.remove(); },
    };
  }

  return {
    PRESETS,
    mount,
    mountGrain,
    buildGridDataUri,
  };
});
