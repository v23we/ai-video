/**
 * TreeShadow — Pure-Vector Sunlit Palm/Foliage Shadow Library
 *
 * Replicates natural sunlit diagonal canopy shadows with buttery Gaussian penumbra
 * (zero bitmap plaster/wall grain) and deterministic afternoon breeze sway.
 * Mounts cleanly inside #camera (moves with desk) or #stage (fixed backdrop).
 *
 * Usage:
 *   const tree = TreeShadow.mount('#camera', { opacity: 0.165, sway: 1.0 });
 *   // Inside renderAt(t):
 *   tree.renderAt(t);
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TreeShadow = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  let uidCounter = 0;

  const PRESETS = Object.freeze({
    // Default: exact diagonal sunlit palm foliage shadow (14-16% natural daylight darkening)
    SUNLIT_PALM: Object.freeze({
      width: 1080,
      height: 1920,
      bleed: 180,
      opacity: 0.165,
      color: '#181B20',
      blur: 46,
      softBlur: 62,
      sway: 1.0,
      swaySpeed: 1.0,
      zIndex: 3,
      blendMode: 'multiply',
    }),
    // Softer, lighter studio window foliage hint
    SUBTLE_WINDOW: Object.freeze({
      width: 1080,
      height: 1920,
      bleed: 180,
      opacity: 0.105,
      color: '#1A1E24',
      blur: 56,
      softBlur: 74,
      sway: 0.75,
      swaySpeed: 0.85,
      zIndex: 3,
      blendMode: 'multiply',
    }),
    // Higher contrast dramatic late-afternoon golden-hour shadow
    GOLDEN_HOUR: Object.freeze({
      width: 1080,
      height: 1920,
      bleed: 180,
      opacity: 0.24,
      color: '#1B1917',
      blur: 36,
      softBlur: 52,
      sway: 1.15,
      swaySpeed: 1.05,
      zIndex: 3,
      blendMode: 'multiply',
    }),
  });

  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function mount(container, options) {
    const host = resolveEl(container);
    if (!host) throw new Error('[TreeShadow] Container not found: ' + container);

    const base = (options && options.preset && PRESETS[options.preset]) || PRESETS.SUNLIT_PALM;
    const cfg = Object.assign({}, base, options || {});
    const uid = ++uidCounter;
    const blurId = `mlTreeBlur_${uid}`;
    const softId = `mlTreeSoft_${uid}`;

    const totalW = cfg.width + cfg.bleed * 2;
    const totalH = cfg.height + cfg.bleed * 2;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ml-tree-shadow');
    svg.setAttribute('viewBox', `${-cfg.bleed} ${-cfg.bleed} ${totalW} ${totalH}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');

    Object.assign(svg.style, {
      position: 'absolute',
      left: `${-cfg.bleed}px`,
      top: `${-cfg.bleed}px`,
      width: `${totalW}px`,
      height: `${totalH}px`,
      pointerEvents: 'none',
      mixBlendMode: cfg.blendMode,
      opacity: String(cfg.opacity),
      zIndex: String(cfg.zIndex),
    });

    svg.innerHTML = `
      <defs>
        <filter id="${blurId}" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="${cfg.blur}" />
        </filter>
        <filter id="${softId}" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="${cfg.softBlur}" />
        </filter>
      </defs>
      <g class="ml-tree-upper" filter="url(#${blurId})" fill="${cfg.color}">
        <path d="M -260 -260 L 780 -260 C 670 15, 440 110, 220 175 C 90 212, -80 235, -260 245 Z" opacity="0.96"/>
        <path d="M 640 -260 L 1300 -260 L 1300 45 C 1020 110, 820 185, 675 215 C 625 225, 600 180, 640 135 C 720 65, 750 -10, 640 -260 Z" opacity="0.58"/>
        <path d="M 1140 -170 C 860 15, 550 195, 250 360 C 60 465, -120 530, -260 560 L -260 680 C -70 625, 145 530, 340 416 C 630 248, 920 80, 1240 -115 Z" opacity="0.64"/>
      </g>
      <g class="ml-tree-lower" filter="url(#${blurId})" fill="${cfg.color}">
        <path d="M 1290 220 C 1040 460, 795 725, 535 1045 C 295 1345, 70 1620, -240 1950 L -160 2080 C 125 1740, 355 1465, 575 1190 C 835 875, 1080 615, 1320 385 Z" opacity="0.58"/>
        <path d="M 1310 310 C 1100 570, 910 840, 765 1110 C 625 1370, 515 1680, 415 2160 L 1320 2160 Z" opacity="0.98"/>
      </g>
      <g class="ml-tree-deep" filter="url(#${softId})" fill="${cfg.color}">
        <path d="M -240 -240 L 480 -240 C 350 40, 145 135, -240 185 Z" opacity="0.48"/>
        <path d="M 1300 660 C 1040 1000, 810 1420, 600 2140 L 1300 2140 Z" opacity="0.42"/>
      </g>
    `;

    // Place cleanly right after grid/dust backdrop if present, otherwise prepend
    const anchor = host.querySelector('.ml-studio-dust-bg') || host.querySelector('.ml-studio-grid-bg');
    if (anchor) {
      anchor.insertAdjacentElement('afterend', svg);
    } else {
      host.insertBefore(svg, host.firstChild);
    }

    const upper = svg.querySelector('.ml-tree-upper');
    const lower = svg.querySelector('.ml-tree-lower');

    function renderAt(t) {
      if (!cfg.sway) return;
      const s = cfg.sway;
      const spd = cfg.swaySpeed;
      const ts = t * spd;

      const uX = (Math.sin(ts * 0.55) * 14 + Math.cos(ts * 0.95) * 5) * s;
      const uY = Math.cos(ts * 0.48) * 10 * s;
      const uR = Math.sin(ts * 0.42 + 0.4) * 0.65 * s;
      upper.setAttribute('transform', `translate(${uX.toFixed(2)} ${uY.toFixed(2)}) rotate(${uR.toFixed(3)} 960 0)`);

      const lX = (Math.cos(ts * 0.46 + 1.1) * 16 + Math.sin(ts * 0.88) * 6) * s;
      const lY = Math.sin(ts * 0.52 + 0.7) * 12 * s;
      const lR = Math.cos(ts * 0.38 + 0.9) * 0.70 * s;
      lower.setAttribute('transform', `translate(${lX.toFixed(2)} ${lY.toFixed(2)}) rotate(${lR.toFixed(3)} 1080 1200)`);
    }

    renderAt(0);

    return {
      el: svg,
      renderAt,
      setOpacity(op) { svg.style.opacity = String(op); },
      destroy() { svg.remove(); },
    };
  }

  return {
    PRESETS,
    mount,
  };
});
