/**
 * PlayerPresets — Reusable Studio Video/Cinema Player Component Presets
 *
 * Self-contained frontend-style player component library (auto-injects scoped CSS once).
 * Supports custom brand neon lockups, custom images, custom HTML, or raw <video> screens,
 * with deterministic renderAt(t, state) control for frame-accurate animation & capture.
 *
 * Usage:
 *   const player = PlayerPresets.mount('MAC_NEON_CINEMA', '#act1-layer', {
 *     left: 110, top: 390, width: 860, height: 650,
 *     windowTitle: 'gemini-4-neon · studio',
 *     brandTitle: 'Gemini 4 Neon',
 *     brandSubtitle: '1M CONTEXT · MULTIMODAL · AGENTIC',
 *   });
 *   // In renderAt(t):
 *   player.renderAt(t, { progress: 0.42, timeText: '0:01', flicker: 1 });
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.PlayerPresets = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  let uidCounter = 0;
  let stylesInjected = false;
  const scriptBase = typeof document === 'undefined' ? '' : document.currentScript?.src;

  /* @STUDIO_PRESETS_START */
  const PRESETS = {
    "MAC_NEON_CINEMA": {
      "label": "macOS 霓虹影院播放器",
      "width": 860,
      "height": 650,
      "titlebar": true,
      "titlebarHeight": 48,
      "playerBarHeight": 84,
      "windowTitle": "gemini-4-neon · studio",
      "brandTitle": "Gemini 4 Neon",
      "brandSubtitle": "1M CONTEXT · MULTIMODAL · AGENTIC",
      "brandFontSize": 62,
      "starSize": 64,
      "badgeText": "",
      "scrubTheme": "coral",
      "chassisStyle": "mac-dark",
      "showCityscape": true,
      "starCount": 42,
      "seed": 101
    },
    "SLEEK_FRAMELESS_4K": {
      "label": "无边框 4K 成品影院卡",
      "width": 716,
      "height": 364,
      "titlebar": false,
      "titlebarHeight": 0,
      "playerBarHeight": 68,
      "windowTitle": "",
      "brandTitle": "Gemini 4 Neon",
      "brandSubtitle": "",
      "brandFontSize": 44,
      "starSize": 46,
      "badgeText": "9:16 · 60FPS",
      "scrubTheme": "white",
      "chassisStyle": "frameless",
      "showCityscape": true,
      "starCount": 28,
      "seed": 202
    },
    "TACTILE_TITANIUM_SLAB": {
      "label": "钛金属拟物硬件播放器",
      "width": 860,
      "height": 650,
      "titlebar": true,
      "titlebarHeight": 48,
      "playerBarHeight": 86,
      "windowTitle": "gemini-4-neon · studio",
      "brandTitle": "Gemini 4 Neon",
      "brandSubtitle": "1M CONTEXT · MULTIMODAL · AGENTIC",
      "brandFontSize": 62,
      "starSize": 64,
      "badgeText": "",
      "scrubTheme": "groove",
      "chassisStyle": "titanium",
      "showCityscape": true,
      "starCount": 42,
      "seed": 101
    }
  };
  /* @STUDIO_PRESETS_END */

  function injectStyles() {
    if (stylesInjected || typeof document === 'undefined') return;
    stylesInjected = true;
    const style = document.createElement('style');
    style.id = 'ml-player-presets-style';
    style.textContent = `
      .ml-player {
        position: absolute;
        background: #1A1B1E;
        border-radius: 24px;
        border: 1px solid rgba(255, 255, 255, 0.11);
        box-shadow:
          0 34px 70px -14px rgba(0, 0, 0, 0.36),
          0 12px 24px -6px rgba(0, 0, 0, 0.20),
          inset 0 1px 0 rgba(255, 255, 255, 0.12);
        overflow: hidden;
        color: #E6E7EC;
        display: flex;
        flex-direction: column;
        transform-origin: center center;
        font-family: "PingFang SC", -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif;
      }
      .ml-player--frameless {
        background: #0D0E12;
        border: 1.5px solid rgba(255, 255, 255, 0.14);
        box-shadow:
          0 32px 62px -12px rgba(0, 0, 0, 0.36),
          0 10px 22px -6px rgba(0, 0, 0, 0.22);
      }
      .ml-player--titanium {
        background: linear-gradient(165deg, #2B2D32 0%, #191A1E 45%, #121316 100%);
        border-radius: 26px;
        border: 1.5px solid rgba(255, 255, 255, 0.18);
        box-shadow:
          0 42px 86px -14px rgba(0, 0, 0, 0.44),
          0 16px 32px -8px rgba(0, 0, 0, 0.26),
          inset 0 1.5px 1px rgba(255, 255, 255, 0.24),
          inset 0 -2px 4px rgba(0, 0, 0, 0.45);
      }
      .ml-player-titlebar {
        background: linear-gradient(180deg, #242529 0%, #1D1E22 100%);
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        display: flex;
        align-items: center;
        padding: 0 18px;
        position: relative;
        flex-shrink: 0;
      }
      .ml-player--titanium .ml-player-titlebar {
        background: linear-gradient(180deg, #32343A 0%, #222328 100%);
        border-bottom: 1px solid rgba(0, 0, 0, 0.45);
      }
      .ml-player-lights {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .ml-player-tl {
        width: 13px;
        height: 13px;
        border-radius: 50%;
      }
      .ml-player-tl--r { background: #FF5F56; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.16); }
      .ml-player-tl--y { background: #FFBD2E; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.16); }
      .ml-player-tl--g { background: #27C93F; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.16); }
      .ml-player--titanium .ml-player-tl {
        box-shadow: inset 0 2px 3px rgba(255,255,255,0.45), inset 0 -2px 3px rgba(0,0,0,0.45), 0 1px 2px rgba(0,0,0,0.6);
      }
      .ml-player-pill {
        position: absolute;
        left: 50%;
        transform: translateX(-50%);
        height: 28px;
        min-width: 260px;
        padding: 0 16px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.065);
        border: 1px solid rgba(255, 255, 255, 0.07);
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        font-size: 14px;
        font-weight: 500;
        color: #B4B7C0;
        letter-spacing: 0.01em;
      }
      .ml-player--titanium .ml-player-pill {
        background: rgba(10, 11, 14, 0.55);
        box-shadow: inset 0 1.5px 3px rgba(0,0,0,0.55), 0 1px 0 rgba(255,255,255,0.08);
      }
      .ml-player-screen {
        position: relative;
        flex: 1;
        width: 100%;
        background: linear-gradient(180deg, #07080B 0%, #0E1117 58%, #151C22 100%);
        overflow: hidden;
      }
      .ml-player--titanium .ml-player-screen::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(125deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.02) 34%, rgba(255,255,255,0) 48%);
        pointer-events: none;
        z-index: 6;
      }
      .ml-player-halo {
        position: absolute;
        left: 50%;
        top: 43%;
        width: 88%;
        height: 70%;
        transform: translate(-50%, -50%);
        background: radial-gradient(ellipse at center,
          rgba(255, 95, 48, 0.44) 0%,
          rgba(255, 134, 56, 0.18) 38%,
          rgba(255, 95, 48, 0) 72%);
        pointer-events: none;
      }
      .ml-player-sign {
        position: absolute;
        left: 50%;
        top: 43%;
        transform: translate(-50%, -50%);
        padding: 24px 40px 22px;
        border-radius: 16px;
        background: linear-gradient(180deg, rgba(20, 16, 15, 0.88) 0%, rgba(12, 11, 12, 0.94) 100%);
        border: 1.5px solid rgba(255, 124, 66, 0.34);
        box-shadow:
          0 0 38px rgba(255, 90, 44, 0.28),
          inset 0 0 22px rgba(255, 110, 52, 0.14),
          0 18px 40px rgba(0, 0, 0, 0.65);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        z-index: 3;
      }
      .ml-player-lockup {
        display: flex;
        align-items: center;
        gap: 18px;
      }
      .ml-player-wordmark {
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #FFF4DC;
        text-shadow:
          0 0 6px rgba(255, 240, 200, 0.95),
          0 0 18px rgba(255, 122, 54, 0.92),
          0 0 36px rgba(255, 76, 36, 0.78),
          0 0 66px rgba(255, 62, 24, 0.55);
        white-space: nowrap;
      }
      .ml-player-subtext {
        font-family: "SF Mono", ui-monospace, Menlo, monospace;
        font-size: 13px;
        letter-spacing: 0.28em;
        color: rgba(255, 198, 146, 0.82);
        text-shadow: 0 0 12px rgba(255, 110, 52, 0.65);
        text-transform: uppercase;
        white-space: nowrap;
      }
      .ml-player-badge {
        position: absolute;
        right: 18px;
        top: 16px;
        padding: 5px 12px;
        border-radius: 8px;
        background: rgba(15, 16, 20, 0.72);
        border: 1px solid rgba(255, 146, 76, 0.45);
        color: #FFE4B8;
        font-family: "SF Mono", ui-monospace, Menlo, monospace;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.08em;
        z-index: 5;
      }
      .ml-player-bar {
        background: #141518;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
        display: flex;
        align-items: center;
        padding: 0 30px;
        gap: 20px;
        flex-shrink: 0;
      }
      .ml-player--titanium .ml-player-bar {
        background: linear-gradient(180deg, #1E1F24 0%, #15161A 100%);
        border-top: 1px solid rgba(255, 255, 255, 0.09);
      }
      .ml-player-play {
        width: 0;
        height: 0;
        border-top: 11px solid transparent;
        border-bottom: 11px solid transparent;
        border-left: 18px solid #ECEEF2;
        flex-shrink: 0;
      }
      .ml-player--titanium .ml-player-play {
        filter: drop-shadow(0 2px 3px rgba(0,0,0,0.75)) drop-shadow(0 -1px 0 rgba(255,255,255,0.28));
      }
      .ml-player-track {
        position: relative;
        flex: 1;
        height: 7px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.14);
        overflow: visible;
      }
      .ml-player-track--groove {
        height: 11px;
        background: #0B0C0F;
        box-shadow: inset 0 2px 5px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.10);
        padding: 2px;
      }
      .ml-player-fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #FF5A36 0%, #FF9B48 100%);
        box-shadow: 0 0 12px rgba(255, 102, 54, 0.65);
        position: relative;
      }
      .ml-player-fill--white {
        background: #FFFFFF;
        box-shadow: 0 0 10px rgba(255, 255, 255, 0.6);
      }
      .ml-player-thumb {
        position: absolute;
        right: -8px;
        top: 50%;
        transform: translateY(-50%);
        width: 17px;
        height: 17px;
        border-radius: 50%;
        background: #FFFFFF;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45), 0 0 12px rgba(255, 118, 56, 0.65);
      }
      .ml-player-track--groove .ml-player-thumb {
        width: 24px;
        height: 24px;
        right: -12px;
        background: radial-gradient(circle at 35% 30%, #F4F5F8 0%, #B4B8C2 55%, #6A6E78 100%);
        border: 1px solid rgba(255,255,255,0.55);
        box-shadow: 0 4px 10px rgba(0,0,0,0.65), inset 0 1px 2px rgba(255,255,255,0.8);
      }
      .ml-player-time {
        font-family: "SF Mono", ui-monospace, Menlo, monospace;
        font-size: 18px;
        color: #9FA3AE;
        width: 58px;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
    `;
    document.head.appendChild(style);
  }

  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, String(v));
    return el;
  }

  function register(name, config) {
    PRESETS[name] = config;
  }

  function list() {
    return Object.keys(PRESETS).map((id) => ({ id, label: PRESETS[id].label || id }));
  }

  /**
   * Mount a player preset inside `container`.
   * Options: left, top, width, height, id, windowTitle, brandTitle, brandSubtitle,
   *          badgeText, imageSrc, videoSrc, contentHtml, scrubTheme, chassisStyle, zIndex
   */
  function mount(presetName, container, options) {
    injectStyles();
    const host = resolveEl(container);
    if (!host) throw new Error('[PlayerPresets] Container not found: ' + container);

    const spec = PRESETS[presetName] || PRESETS.MAC_NEON_CINEMA;
    const cfg = Object.assign({}, spec, options || {});
    const uid = ++uidCounter;

    const titlebarHeight = cfg.titlebar ? cfg.titlebarHeight || 48 : 0;
    const screenH = Math.max(120, cfg.height - titlebarHeight - cfg.playerBarHeight);
    const screenW = cfg.width;
    const mediaSrc = cfg.mediaAsset && new URL(cfg.mediaAsset, scriptBase || document.baseURI).href;
    const imageSrc = cfg.imageSrc || (cfg.mediaType === 'image' ? mediaSrc : '');
    const videoSrc = cfg.videoSrc || (cfg.mediaType === 'video' ? mediaSrc : '');

    const rootEl = document.createElement('div');
    if (cfg.id) rootEl.id = cfg.id;
    rootEl.className = `ml-player ml-player--${cfg.chassisStyle || 'mac-dark'}`;
    Object.assign(rootEl.style, {
      width: `${cfg.width}px`,
      height: `${cfg.height}px`,
    });
    if (typeof cfg.left === 'number') rootEl.style.left = `${cfg.left}px`;
    if (typeof cfg.top === 'number') rootEl.style.top = `${cfg.top}px`;
    if (typeof cfg.zIndex === 'number') rootEl.style.zIndex = String(cfg.zIndex);

    // 1. Optional macOS Titlebar
    if (cfg.titlebar) {
      const tb = document.createElement('div');
      tb.className = 'ml-player-titlebar';
      tb.style.height = `${titlebarHeight}px`;
      tb.innerHTML = `
        <div class="ml-player-lights">
          <span class="ml-player-tl ml-player-tl--r"></span>
          <span class="ml-player-tl ml-player-tl--y"></span>
          <span class="ml-player-tl ml-player-tl--g"></span>
        </div>
        ${cfg.windowTitle ? '<div class="ml-player-pill"><span style="color:#FF7B3D;">✦</span><span class="ml-player-window-title"></span></div>' : ''}
      `;
      if (cfg.windowTitle) tb.querySelector('.ml-player-window-title').textContent = cfg.windowTitle;
      rootEl.appendChild(tb);
    }

    // 2. Cinema Screen Viewport
    const screen = document.createElement('div');
    screen.className = 'ml-player-screen';
    rootEl.appendChild(screen);

    let haloEl = null;
    let signEl = null;
    let horizonGlowEl = null;
    let cityWindows = [];
    let videoEl = null;

    if (imageSrc) {
      const img = document.createElement('img');
      img.src = imageSrc;
      img.alt = '';
      Object.assign(img.style, { width: '100%', height: '100%', objectFit: 'cover', display: 'block' });
      screen.appendChild(img);
    } else if (videoSrc) {
      videoEl = document.createElement('video');
      videoEl.src = videoSrc;
      videoEl.muted = true;
      videoEl.playsInline = true;
      Object.assign(videoEl.style, { width: '100%', height: '100%', objectFit: 'cover', display: 'block' });
      screen.appendChild(videoEl);
    } else if (cfg.contentHtml) {
      screen.innerHTML = cfg.contentHtml;
    } else {
      // Built-in signature Neon Cinema Cityscape & Lockup
      haloEl = document.createElement('div');
      haloEl.className = 'ml-player-halo';
      screen.appendChild(haloEl);

      if (cfg.showCityscape) {
        const skyId = `mlSky_${uid}`;
        const mtnId = `mlMtn_${uid}`;
        const glowId = `mlGlow_${uid}`;
        const bgSvg = svgEl('svg', {
          width: screenW,
          height: screenH,
          viewBox: `0 0 ${screenW} ${screenH}`,
          style: 'position:absolute;inset:0;width:100%;height:100%;',
        });
        const sy = (frac) => (screenH * frac).toFixed(1);
        const sx = (frac) => (screenW * frac).toFixed(1);
        bgSvg.innerHTML = `
          <defs>
            <linearGradient id="${skyId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#07080B"/>
              <stop offset="65%" stop-color="#0F1319"/>
              <stop offset="100%" stop-color="#192228"/>
            </linearGradient>
            <linearGradient id="${mtnId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1B282C"/>
              <stop offset="100%" stop-color="#0D1317"/>
            </linearGradient>
            <radialGradient id="${glowId}" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#FF622E" stop-opacity="0.34"/>
              <stop offset="52%" stop-color="#FF7838" stop-opacity="0.12"/>
              <stop offset="100%" stop-color="#FF7838" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="${screenW}" height="${screenH}" fill="url(#${skyId})"/>
          <g class="ml-stars" fill="#FFE8C2"></g>
          <path d="M0 ${sy(0.768)} L${sx(0.128)} ${sy(0.660)} L${sx(0.279)} ${sy(0.722)} L${sx(0.453)} ${sy(0.629)} L${sx(0.616)} ${sy(0.703)} L${sx(0.808)} ${sy(0.622)} L${screenW} ${sy(0.710)} L${screenW} ${screenH} L0 ${screenH} Z" fill="#131C20"/>
          <path d="M0 ${sy(0.838)} L${sx(0.198)} ${sy(0.737)} L${sx(0.360)} ${sy(0.795)} L${sx(0.552)} ${sy(0.718)} L${sx(0.750)} ${sy(0.788)} L${sx(0.919)} ${sy(0.741)} L${screenW} ${sy(0.776)} L${screenW} ${screenH} L0 ${screenH} Z" fill="url(#${mtnId})"/>
          <g class="ml-city"></g>
          <ellipse class="ml-horizon-glow" cx="${sx(0.5)}" cy="${sy(0.772)}" rx="${sx(0.43)}" ry="${sy(0.24)}" fill="url(#${glowId})"/>
        `;
        screen.appendChild(bgSvg);

        // Deterministic stars
        const starsG = bgSvg.querySelector('.ml-stars');
        const starRand = mulberry32(cfg.seed);
        for (let i = 0; i < cfg.starCount; i++) {
          starsG.appendChild(svgEl('circle', {
            cx: (starRand() * screenW).toFixed(1),
            cy: (starRand() * screenH * 0.62).toFixed(1),
            r: (0.8 + starRand() * 1.5).toFixed(2),
            opacity: (0.25 + starRand() * 0.65).toFixed(2),
          }));
        }

        // Deterministic miniature city skyline
        const cityG = bgSvg.querySelector('.ml-city');
        const cityRand = mulberry32(cfg.seed + 10);
        const bldCount = Math.floor(screenW / 32);
        for (let i = 0; i < bldCount; i++) {
          const bx = i * 33 + cityRand() * 8;
          const bw = 20 + cityRand() * 22;
          const bh = 38 + cityRand() * (screenH * 0.22);
          const by = screenH - bh;
          cityG.appendChild(svgEl('rect', {
            x: bx.toFixed(1), y: by.toFixed(1), width: bw.toFixed(1), height: bh.toFixed(1),
            fill: cityRand() > 0.5 ? '#0B1014' : '#0E1519',
          }));
          const cols = Math.max(2, Math.floor((bw - 6) / 6));
          const rows = Math.max(2, Math.floor((bh - 10) / 8));
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              if (cityRand() > 0.54) {
                const rect = svgEl('rect', {
                  x: (bx + 4 + c * 5.8).toFixed(1),
                  y: (by + 6 + r * 7.8).toFixed(1),
                  width: '3.2', height: '4.2', rx: '0.6',
                  fill: cityRand() > 0.3 ? '#FFD98E' : '#FFAA5E',
                  opacity: (0.45 + cityRand() * 0.5).toFixed(2),
                });
                rect.dataset.phase = (cityRand() * Math.PI * 2).toFixed(2);
                cityG.appendChild(rect);
                cityWindows.push(rect);
              }
            }
          }
        }
        horizonGlowEl = bgSvg.querySelector('.ml-horizon-glow');
      }
    }

    if (cfg.brandTitle && (!(imageSrc || videoSrc || cfg.contentHtml) || cfg.showBrandOnMedia)) {
      signEl = document.createElement('div');
      signEl.className = 'ml-player-sign';
      if (!cfg.brandSubtitle) signEl.style.padding = '16px 32px 14px';
      signEl.innerHTML = `
          <div class="ml-player-lockup" style="gap:${cfg.brandSubtitle ? 18 : 14}px;">
            <svg width="${cfg.starSize}" height="${cfg.starSize}" viewBox="0 0 64 64" fill="none" style="filter:drop-shadow(0 0 12px rgba(255,102,48,0.95)) drop-shadow(0 0 28px rgba(255,70,30,0.75));">
              <path d="M32 4 C35.5 22 42 28.5 60 32 C42 35.5 35.5 42 32 60 C28.5 42 22 35.5 4 32 C22 28.5 28.5 22 32 4 Z" fill="none" stroke="#FFF4DC" stroke-width="4.2" stroke-linejoin="round"/>
              <path d="M32 14 C34.4 25 39 29.6 50 32 C39 34.4 34.4 39 32 50 C29.6 39 25 34.4 14 32 C25 29.6 29.6 25 32 14 Z" fill="rgba(255,134,58,0.38)"/>
            </svg>
            <span class="ml-player-wordmark" style="font-size:${cfg.brandFontSize}px;"></span>
          </div>
          ${cfg.brandSubtitle ? '<div class="ml-player-subtext"></div>' : ''}
      `;
      signEl.querySelector('.ml-player-wordmark').textContent = cfg.brandTitle;
      if (cfg.brandSubtitle) signEl.querySelector('.ml-player-subtext').textContent = cfg.brandSubtitle;
      screen.appendChild(signEl);
    }

    if (cfg.badgeText) {
      const badge = document.createElement('div');
      badge.className = 'ml-player-badge';
      badge.textContent = cfg.badgeText;
      screen.appendChild(badge);
    }

    // 3. Bottom Player Scrub Bar
    const bar = document.createElement('div');
    bar.className = 'ml-player-bar';
    bar.style.height = `${cfg.playerBarHeight}px`;
    const isGroove = cfg.scrubTheme === 'groove';
    const isWhite = cfg.scrubTheme === 'white';
    bar.innerHTML = `
      <div class="ml-player-play"></div>
      <div class="ml-player-track ${isGroove ? 'ml-player-track--groove' : ''}">
        <div class="ml-player-fill ${isWhite ? 'ml-player-fill--white' : ''}" style="width:12%;">
          <div class="ml-player-thumb"></div>
        </div>
      </div>
      <div class="ml-player-time">0:00</div>
    `;
    rootEl.appendChild(bar);

    const fillEl = bar.querySelector('.ml-player-fill');
    const timeEl = bar.querySelector('.ml-player-time');

    // Insert cleanly into container
    if (cfg.prepend) {
      host.insertBefore(rootEl, host.firstChild);
    } else {
      host.appendChild(rootEl);
    }

    function renderAt(t, state) {
      const st = state || {};
      // 1. Neon sign ignition flicker & ambient halo
      const flicker = typeof st.flicker === 'number' ? st.flicker : 1.0;
      const signScale = typeof st.signScale === 'number' ? st.signScale : 1.0;
      if (signEl) {
        signEl.style.opacity = Math.max(0, Math.min(1, flicker * 1.15)).toFixed(3);
        signEl.style.transform = `translate(-50%, -50%) scale(${signScale.toFixed(4)})`;
      }
      if (haloEl) {
        haloEl.style.opacity = (flicker * 0.95).toFixed(3);
      }
      if (horizonGlowEl) {
        horizonGlowEl.setAttribute('opacity', (flicker * 0.95).toFixed(3));
      }

      // 2. Twinkling miniature city lights
      for (let i = 0; i < cityWindows.length; i += 3) {
        const ph = Number(cityWindows[i].dataset.phase);
        cityWindows[i].setAttribute('opacity', (0.45 + 0.45 * Math.sin(t * 2.6 + ph)).toFixed(2));
      }

      // 3. Playback scrub bar & timecode
      if (typeof st.progress === 'number') {
        fillEl.style.width = `${(Math.max(0, Math.min(1, st.progress)) * 100).toFixed(1)}%`;
      }
      if (typeof st.timeText === 'string') {
        timeEl.textContent = st.timeText;
      }
      if (videoEl && Number.isFinite(videoEl.duration) && Number.isFinite(st.mediaTime)) {
        const target = Math.max(0, Math.min(videoEl.duration, st.mediaTime));
        if (Math.abs(videoEl.currentTime - target) > 1 / 90) videoEl.currentTime = target;
      }
    }

    return {
      el: rootEl,
      screenEl: screen,
      signEl,
      videoEl,
      fillEl,
      timeEl,
      renderAt,
      destroy() { rootEl.remove(); },
    };
  }

  return {
    PRESETS,
    list,
    register,
    mount,
  };
});
