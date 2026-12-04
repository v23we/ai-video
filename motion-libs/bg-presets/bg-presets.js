/**
 * BgPresets — Self-Contained Studio Background Theme & Preset Registry
 *
 * Combines StudioGridBg (grid + paper + film dust + grain) and TreeShadow (sunlit foliage + sway)
 * into single-line reusable background presets across all AI video projects.
 *
 * Requires:
 *   - studio-grid-bg/studio-grid-bg.js
 *   - tree-shadow/tree-shadow.js
 *
 * Usage:
 *   const bg = BgPresets.mount('SUNLIT_GRID_DESK', { camera: '#camera', stage: '#stage' });
 *   // Inside renderAt(t):
 *   bg.renderAt(t);
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.BgPresets = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  // Auto-resolve shared asset URLs relative to bg-presets.js itself (works from any project depth!)
  let scriptBase = '';
  try {
    if (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) {
      scriptBase = new URL('.', document.currentScript.src).href;
    }
  } catch (_) {}

  function resolveAsset(relPath) {
    if (!relPath) return null;
    if (/^(https?:|file:|data:|\/)/i.test(relPath)) return relPath;
    if (scriptBase) {
      try { return new URL(relPath, scriptBase).href; } catch (_) {}
    }
    return relPath;
  }

  /* @STUDIO_PRESETS_START */
  const PRESETS = {
    "SUNLIT_GRID_DESK": {
      "label": "日光极简网格桌面",
      "stageBg": "#EDEDEB",
      "grid": {
        "preset": "STUDIO_WARM",
        "cellSize": 100,
        "bleed": 240,
        "textureUrl": "../assets/paper-texture.jpg",
        "textureOpacity": 0.24,
        "textureBlend": "multiply",
        "dustUrl": "../assets/film-dust.jpg",
        "dustOpacity": 0.032
      },
      "grain": {
        "enabled": true,
        "opacity": 0.042,
        "seed": 42026
      },
      "tree": {
        "enabled": true,
        "preset": "SUNLIT_PALM",
        "opacity": 0.26,
        "bleed": 180,
        "sway": 1,
        "swaySpeed": 1
      }
    },
    "PURE_WHITE_GRID": {
      "label": "纯白极简网格",
      "stageBg": "#FFFFFF",
      "grid": {
        "preset": "PURE_WHITE",
        "cellSize": 100,
        "bleed": 240,
        "dustUrl": null,
        "dustOpacity": 0
      },
      "grain": {
        "enabled": true,
        "opacity": 0.025,
        "seed": 42026
      },
      "tree": {
        "enabled": true,
        "preset": "SUBTLE_WINDOW",
        "opacity": 0.12,
        "bleed": 180,
        "sway": 0.8,
        "swaySpeed": 0.9
      }
    },
    "DARK_BLUEPRINT_DESK": {
      "label": "暗黑工程网格桌面",
      "stageBg": "#141518",
      "grid": {
        "preset": "DARK_STUDIO",
        "cellSize": 100,
        "bleed": 240,
        "dustUrl": null,
        "dustOpacity": 0
      },
      "grain": {
        "enabled": true,
        "opacity": 0.045,
        "seed": 42026
      },
      "tree": {
        "enabled": false
      }
    }
  };
  /* @STUDIO_PRESETS_END */

  function register(name, config) {
    PRESETS[name] = config;
  }

  function list() {
    return Object.keys(PRESETS).map((id) => ({
      id,
      label: PRESETS[id].label || id,
    }));
  }

  /**
   * Mount a saved background preset onto { camera, stage } with optional field overrides.
   * Supported flat shorthand overrides:
   *   width, height, cellSize, bleed, dustOpacity, grainOpacity, treeOpacity, treeSway, treeEnabled
   */
  function mount(presetName, options) {
    const opts = options || {};
    const spec = PRESETS[presetName] || PRESETS.SUNLIT_GRID_DESK;
    const StudioGridBg = root.StudioGridBg;
    const TreeShadow = root.TreeShadow;

    if (!StudioGridBg) {
      throw new Error('[BgPresets] Missing dependency: load studio-grid-bg.js before bg-presets.js');
    }

    const cameraTarget = opts.camera || '#camera';
    const stageTarget = opts.stage || '#stage';
    const stageEl = typeof stageTarget === 'string' ? document.querySelector(stageTarget) : stageTarget;
    if (stageEl && (opts.stageBg || spec.stageBg)) {
      stageEl.style.background = opts.stageBg || spec.stageBg;
    }

    // Merge grid config + flat shorthand overrides
    const gridCfg = Object.assign({}, spec.grid || {}, opts.grid || {});
    if (typeof opts.width === 'number') gridCfg.width = opts.width;
    if (typeof opts.height === 'number') gridCfg.height = opts.height;
    if (typeof opts.cellSize === 'number') gridCfg.cellSize = opts.cellSize;
    if (typeof opts.bleed === 'number') gridCfg.bleed = opts.bleed;
    if (typeof opts.dustOpacity === 'number') gridCfg.dustOpacity = opts.dustOpacity;
    if (opts.dustUrl !== undefined) gridCfg.dustUrl = opts.dustUrl;
    if (gridCfg.dustUrl) gridCfg.dustUrl = resolveAsset(gridCfg.dustUrl);
    if (typeof opts.textureOpacity === 'number') gridCfg.textureOpacity = opts.textureOpacity;
    if (opts.textureUrl !== undefined) gridCfg.textureUrl = opts.textureUrl;
    if (gridCfg.textureUrl) gridCfg.textureUrl = resolveAsset(gridCfg.textureUrl);

    const grid = StudioGridBg.mount(cameraTarget, gridCfg);

    // Optional grain canvas on #stage
    let grain = null;
    const grainCfg = Object.assign({}, spec.grain || {}, opts.grain || {});
    if (typeof opts.width === 'number') grainCfg.width = opts.width;
    if (typeof opts.height === 'number') grainCfg.height = opts.height;
    if (typeof opts.grainOpacity === 'number') grainCfg.opacity = opts.grainOpacity;
    if (grainCfg.enabled !== false && stageEl) {
      grain = StudioGridBg.mountGrain(stageEl, grainCfg);
    }

    // Optional sunlit tree shadow inside #camera
    let tree = null;
    const treeCfg = Object.assign({}, spec.tree || {}, opts.tree || {});
    if (typeof opts.width === 'number') treeCfg.width = opts.width;
    if (typeof opts.height === 'number') treeCfg.height = opts.height;
    if (typeof opts.treeOpacity === 'number') treeCfg.opacity = opts.treeOpacity;
    if (typeof opts.treeSway === 'number') treeCfg.sway = opts.treeSway;
    if (typeof opts.treeEnabled === 'boolean') treeCfg.enabled = opts.treeEnabled;

    if (treeCfg.enabled !== false && TreeShadow) {
      tree = TreeShadow.mount(cameraTarget, treeCfg);
    }

    return {
      preset: presetName,
      grid,
      grain,
      tree,
      renderAt(t) {
        if (tree) tree.renderAt(t);
      },
      destroy() {
        if (grid) grid.destroy();
        if (grain) grain.destroy();
        if (tree) tree.destroy();
      },
    };
  }

  return {
    PRESETS,
    list,
    register,
    mount,
  };
});
