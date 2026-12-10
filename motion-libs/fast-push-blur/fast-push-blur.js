/**
 * FastPushBlur — Reusable Fast-Push Zoom & Optical Gaussian Blur Library
 *
 * Strictly velocity-coupled optical Gaussian blur driven by true AE-style Speed Graphs:
 *   1. Single-subject Fast Push-in (`mode: 'bell'`, default — 两边低、中间高):
 *      - Cubic Bézier `bezier: [x1, y1, x2, y2]` (default `[0.72, 0, 0.28, 1]`)
 *      - Speed & blur graph: 0px -> peakBlurPx (mid-peak) -> 0px
 *   2. Subject-switch Push Transition (推镜切换主体):
 *      - Subject A outgoing (`mode: 'out'` — 左低右高, default `[0.72, 0, 0.86, 0.5]`):
 *        accelerates from 0 velocity / 0px blur into peak velocity / peakBlurPx right at cut `tCut`.
 *      - Subject B incoming (`mode: 'in'` — 左高右低, default `[0.14, 0.5, 0.28, 1]`):
 *        enters at peak velocity / peakBlurPx right at `tCut` and smoothly brakes & rack-focuses to 0px.
 *      - One-call helper: `interpolateTransition(t, tCut, outSpec, inSpec, options)`.
 *
 * Editable visually via `motion-libs/studio/` (AE Speed/Value Graph Editor).
 * Zero external dependencies; works via browser <script>, CommonJS require(), or ESM wrapper.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FastPushBlur = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function resolvePushAmount(...values) {
    return values.find((value) => Number.isFinite(value) && value >= 0) ?? 1;
  }

  // Generalized Cubic Bézier (P0=(0,0), P1=(x1,y1), P2=(x2,y2), P3=(1,1))
  // Computes exact progress p(u) and normalized instantaneous speed v(u) / vMax in [0, 1].
  function createBezierCurve(x1, y1, x2, y2) {
    const cx1 = clamp(x1, 0.01, 0.99);
    const cy1 = clamp(y1, -0.5, 1.5);
    const cx2 = clamp(x2, 0.01, 0.99);
    const cy2 = clamp(y2, -0.5, 1.5);

    const ax = 1 - 3 * cx2 + 3 * cx1;
    const bx = 3 * cx2 - 6 * cx1;
    const cx = 3 * cx1;

    const ay = 1 - 3 * cy2 + 3 * cy1;
    const by = 3 * cy2 - 6 * cy1;
    const cy = 3 * cy1;

    function fx(s) { return ((ax * s + bx) * s + cx) * s; }
    function dfx(s) { return (3 * ax * s + 2 * bx) * s + cx; }
    function fy(s) { return ((ay * s + by) * s + cy) * s; }
    function dfy(s) { return (3 * ay * s + 2 * by) * s + cy; }

    let vMax = 1e-6;
    for (let i = 0; i <= 128; i++) {
      const s = i / 128;
      const v = Math.abs(dfy(s) / Math.max(1e-5, dfx(s)));
      if (v > vMax) vMax = v;
    }

    function solveS(u) {
      if (u <= 0) return 0;
      if (u >= 1) return 1;
      let s = u;
      for (let i = 0; i < 10; i++) {
        const err = fx(s) - u;
        if (Math.abs(err) < 1e-7) break;
        const d = dfx(s);
        if (Math.abs(d) < 1e-6) break;
        s = clamp(s - err / d, 0, 1);
      }
      if (Math.abs(fx(s) - u) > 1e-5) {
        let lo = 0;
        let hi = 1;
        for (let i = 0; i < 20; i++) {
          s = 0.5 * (lo + hi);
          if (fx(s) < u) lo = s;
          else hi = s;
        }
      }
      return s;
    }

    return function sample(u) {
      const uc = clamp(u, 0, 1);
      const s = solveS(uc);
      const progress = fy(s);
      const slope = dfy(s) / Math.max(1e-5, dfx(s));
      const speedNorm = clamp(Math.abs(slope) / vMax, 0, 1);
      return { progress, slope, speedNorm };
    };
  }

  function defaultBezierForMode(mode, influence) {
    const inf = clamp(typeof influence === 'number' ? influence : 0.72, 0.35, 0.94);
    if (mode === 'out') return [inf, 0, (1 + inf) * 0.5, 0.5];
    if (mode === 'in') return [(1 - inf) * 0.5, 0.5, 1 - inf, 1];
    return [inf, 0, 1 - inf, 1];
  }

  const bezierCache = new Map();
  function getCurveForConfig(cfg) {
    const mode = cfg.mode === 'out' || cfg.mode === 'in' ? cfg.mode : 'bell';
    const b = Array.isArray(cfg.bezier) && cfg.bezier.length === 4
      ? cfg.bezier
      : defaultBezierForMode(mode, cfg.influence);
    const key = b.join(',');
    let fn = bezierCache.get(key);
    if (!fn) {
      fn = createBezierCurve(b[0], b[1], b[2], b[3]);
      if (bezierCache.size >= 512) bezierCache.delete(bezierCache.keys().next().value);
      bezierCache.set(key, fn);
    }
    return fn;
  }

  function createSpeedCurves(influence) {
    const x1 = clamp(typeof influence === 'number' ? influence : 0.72, 0.35, 0.94);
    return Object.freeze({
      influence: x1,
      bell: createBezierCurve(...defaultBezierForMode('bell', x1)),
      out: createBezierCurve(...defaultBezierForMode('out', x1)),
      in: createBezierCurve(...defaultBezierForMode('in', x1)),
    });
  }

  const DEFAULT_CURVES = createSpeedCurves(0.72);

  /* @STUDIO_PRESETS_START */
  const PRESETS = {
    "VOX_FAST_PUSH_12F": {
      "label": "单主体急推 · 标准 12f (两边低中间高)",
      "mode": "bell",
      "bezier": [
        0.72,
        0,
        0.28,
        1
      ],
      "influence": 0.72,
      "refFps": 23.976023976023978,
      "refFrames": 12,
      "duration": 0.5,
      "peakBlurPx": 15,
      "referenceHeight": 1920,
      "stageHeight": 1920,
      "bloomStrength": 0.032,
      "stepFps": null
    },
    "VOX_FAST_PUSH_10F": {
      "label": "单主体急推 · 紧凑 10f (两边低中间高)",
      "mode": "bell",
      "bezier": [
        0.76,
        0,
        0.24,
        1
      ],
      "influence": 0.76,
      "refFps": 23.976023976023978,
      "refFrames": 10,
      "duration": 0.417,
      "peakBlurPx": 15,
      "referenceHeight": 1920,
      "stageHeight": 1920,
      "bloomStrength": 0.032,
      "stepFps": null
    },
    "VOX_SWITCH_OUT": {
      "label": "推镜切主体 · 第一主体离场 (左低右高)",
      "mode": "out",
      "bezier": [
        0.72,
        0,
        0.86,
        0.5
      ],
      "influence": 0.72,
      "refFps": 23.976023976023978,
      "refFrames": 6,
      "duration": 0.25,
      "peakBlurPx": 15,
      "referenceHeight": 1920,
      "stageHeight": 1920,
      "bloomStrength": 0.032,
      "stepFps": null
    },
    "VOX_SWITCH_IN": {
      "label": "推镜切主体 · 第二主体入场 (左高右低)",
      "mode": "in",
      "bezier": [
        0.14,
        0.5,
        0.28,
        1
      ],
      "influence": 0.72,
      "refFps": 23.976023976023978,
      "refFrames": 7,
      "duration": 0.3,
      "peakBlurPx": 15,
      "referenceHeight": 1920,
      "stageHeight": 1920,
      "bloomStrength": 0.032,
      "stepFps": null
    },
    "VOX_MATCH_SWITCH": {
      "label": "双主体等大接力",
      "scenario": "在两组相近尺度的主体之间做模糊推镜硬切",
      "transition": { "outPreset": "VOX_SWITCH_OUT", "inPreset": "VOX_SWITCH_IN" },
      "pushAmount": 1
    },
    "VOX_POSTERIZED_12FPS": {
      "label": "抽帧急推 · 12fps 手绘节奏 (两边低中间高)",
      "mode": "bell",
      "bezier": [
        0.72,
        0,
        0.28,
        1
      ],
      "influence": 0.72,
      "refFps": 23.976023976023978,
      "refFrames": 12,
      "duration": 0.5,
      "peakBlurPx": 15,
      "referenceHeight": 1920,
      "stageHeight": 1920,
      "bloomStrength": 0.032,
      "stepFps": 12
    }
  };
  /* @STUDIO_PRESETS_END */

  function resolveConfig(options) {
    const base = (options && options.preset && PRESETS[options.preset]) || PRESETS.VOX_FAST_PUSH_12F;
    const cfg = Object.assign({}, base, options || {});
    if (options && typeof options.frames === 'number') {
      const fps = options.fps || cfg.refFps || 60;
      cfg.duration = options.frames / fps;
    }
    return cfg;
  }

  function buildFilterCss(blurPx, bloom) {
    if (blurPx <= 0.08) return 'none';
    return bloom > 1.002
      ? `blur(${blurPx.toFixed(2)}px) brightness(${bloom.toFixed(4)})`
      : `blur(${blurPx.toFixed(2)}px)`;
  }

  function evaluateFastPush(t, tStart, options) {
    const cfg = resolveConfig(options);
    const mode = cfg.mode === 'out' || cfg.mode === 'in' ? cfg.mode : 'bell';
    const dur = Math.max(1e-4, cfg.duration);
    let dt = t - tStart;

    // Boundary behavior preserves exact peak blur across the cut frame for 'out' (dt===dur) and 'in' (dt===0)
    if (mode === 'in') {
      if (dt < 0) {
        return { active: false, mode, u: 0, zoomProgress: 0, speedNorm: 0, blurPx: 0, bloom: 1, filterCss: 'none' };
      }
      if (dt >= dur) {
        return { active: false, mode, u: 1, zoomProgress: 1, speedNorm: 0, blurPx: 0, bloom: 1, filterCss: 'none' };
      }
    } else if (mode === 'out') {
      if (dt <= 0) {
        return { active: false, mode, u: 0, zoomProgress: 0, speedNorm: 0, blurPx: 0, bloom: 1, filterCss: 'none' };
      }
      if (dt > dur) {
        return { active: false, mode, u: 1, zoomProgress: 1, speedNorm: 0, blurPx: 0, bloom: 1, filterCss: 'none' };
      }
    } else {
      if (dt <= 0) {
        return { active: false, mode, u: 0, zoomProgress: 0, speedNorm: 0, blurPx: 0, bloom: 1, filterCss: 'none' };
      }
      if (dt >= dur) {
        return { active: false, mode, u: 1, zoomProgress: 1, speedNorm: 0, blurPx: 0, bloom: 1, filterCss: 'none' };
      }
    }

    if (cfg.stepFps && cfg.stepFps > 0) {
      const frame = Math.floor(dt * cfg.stepFps + 1e-9);
      const lastFrame = Math.ceil(dur * cfg.stepFps - 1e-9) - 1;
      // Hold the matched scale on the last sampled frame before a subject cut.
      dt = mode === 'out' && lastFrame > 0 && frame >= lastFrame ? dur : frame / cfg.stepFps;
    }

    const u = clamp(dt / dur, 0, 1);
    const sampler = getCurveForConfig(cfg);
    const sampled = sampler(u);

    const zoomProgress = sampled.progress;
    const speedNorm = sampled.speedNorm;

    const scaleFactor = (cfg.stageHeight || 1920) / (cfg.referenceHeight || 1920);
    const blurPx = speedNorm * cfg.peakBlurPx * scaleFactor;
    const bloom = 1 + speedNorm * (cfg.bloomStrength || 0);
    const filterCss = buildFilterCss(blurPx, bloom);

    return { active: true, mode, u, zoomProgress, speedNorm, blurPx, bloom, filterCss };
  }

  function interpolateCamera(t, tStart, fromCam, toCam, options) {
    const cfg = resolveConfig(options);
    const state = evaluateFastPush(t, tStart, cfg);
    const p = state.zoomProgress;

    let fx = lerp(fromCam.fx, toCam.fx, p);
    let fy = lerp(fromCam.fy, toCam.fy, p);
    const endScale = lerp(fromCam.scale, toCam.scale, resolvePushAmount(cfg.pushAmount));
    let scale = lerp(fromCam.scale, endScale, p);
    let rot = lerp(fromCam.rot || 0, toCam.rot || 0, p);

    if (cfg.settle && t > tStart + cfg.duration) {
      const sDur = Math.max(1e-4, (cfg.settleEnd || (tStart + cfg.duration + 1.0)) - (tStart + cfg.duration));
      const sU = clamp((t - (tStart + cfg.duration)) / sDur, 0, 1);
      fx += (cfg.settle.fx || 0) * sU;
      fy += (cfg.settle.fy || 0) * sU;
      scale += (cfg.settle.scale || 0) * sU;
      rot += (cfg.settle.rot || 0) * sU;
    }

    return {
      fx,
      fy,
      scale,
      rot,
      blur: state.blurPx,
      bloom: state.bloom,
      filterCss: state.filterCss,
      active: state.active,
      mode: state.mode,
      speedNorm: state.speedNorm,
      u: state.u,
    };
  }

  /**
   * One-call Subject-Switch Push Transition helper (推镜切换主体):
   *   - Defaults to PRESETS.VOX_SWITCH_OUT (左低右高) before tCut and PRESETS.VOX_SWITCH_IN (左高右低) from tCut.
   *   - Seamless Match-Scale support: if `outSpec.to` or `inSpec.from` is omitted, automatically computes
   *     the exact velocity-continuous midpoint scale `midScale = lerp(startScale, endScale, outDur / (outDur + inDur))`
   *     so Subject B enters at Subject A's EXACT scale right at the peak cut (zero size jump!).
   */
  function interpolateTransition(t, tCut, outSpec, inSpec, options) {
    const outPresetName = (outSpec && outSpec.preset) || 'VOX_SWITCH_OUT';
    const inPresetName = (inSpec && inSpec.preset) || 'VOX_SWITCH_IN';
    const outBase = PRESETS[outPresetName] || PRESETS.VOX_SWITCH_OUT;
    const inBase = PRESETS[inPresetName] || PRESETS.VOX_SWITCH_IN;

    const outDur = (outSpec && typeof outSpec.duration === 'number')
      ? outSpec.duration
      : (outSpec && outSpec.options && typeof outSpec.options.duration === 'number' ? outSpec.options.duration : outBase.duration);
    const inDur = (inSpec && typeof inSpec.duration === 'number')
      ? inSpec.duration
      : (inSpec && inSpec.options && typeof inSpec.options.duration === 'number' ? inSpec.options.duration : inBase.duration);
    const split = outDur / Math.max(1e-4, outDur + inDur);

    const amount = resolvePushAmount(
      outSpec.options?.pushAmount, inSpec.options?.pushAmount, options?.pushAmount,
      outBase.pushAmount, inBase.pushAmount
    );
    const outFrom = outSpec.from;
    const reframe = (camera) => ({ ...camera, scale: lerp(outFrom.scale, camera.scale, amount) });
    const inTo = reframe(inSpec.to);
    const matchedScale = lerp(outFrom.scale, inTo.scale, split);

    const outTo = outSpec.to ? reframe(outSpec.to) : {
      fx: outFrom.fx,
      fy: outFrom.fy,
      scale: matchedScale,
      rot: lerp(outFrom.rot || 0, inTo.rot || 0, split),
    };
    const inFrom = inSpec.from ? reframe(inSpec.from) : {
      fx: inTo.fx,
      fy: inTo.fy,
      scale: outTo.scale,
      rot: outTo.rot || 0,
    };

    if (t < tCut) {
      const outStart = tCut - outDur;
      const outCfg = Object.assign({}, outBase, options || {}, outSpec && outSpec.options ? outSpec.options : {}, {
        mode: 'out',
        duration: outDur,
        pushAmount: 1,
      });
      const cam = interpolateCamera(t, outStart, outFrom, outTo, outCfg);
      cam.phase = t < outStart ? 'before' : 'out';
      return cam;
    }

    const inCfg = Object.assign({}, inBase, options || {}, inSpec && inSpec.options ? inSpec.options : {}, {
      mode: 'in',
      duration: inDur,
      pushAmount: 1,
      settle: inSpec && inSpec.settle ? inSpec.settle : (options && options.settle),
      settleEnd: inSpec && inSpec.settleEnd ? inSpec.settleEnd : (options && options.settleEnd),
    });
    const cam = interpolateCamera(t, tCut, inFrom, inTo, inCfg);
    cam.phase = t < tCut + inDur ? 'in' : 'after';
    return cam;
  }

  function transitionPhases(preset) {
    const spec = typeof preset === 'string' ? PRESETS[preset] : preset;
    if (!spec?.transition) throw new Error('Expected a paired push preset.');
    const { outPreset, inPreset, out, in: incoming } = spec.transition;
    return {
      out: { ...(PRESETS[outPreset] || PRESETS.VOX_SWITCH_OUT), ...out },
      in: { ...(PRESETS[inPreset] || PRESETS.VOX_SWITCH_IN), ...incoming },
    };
  }

  function interpolatePresetTransition(t, tCut, preset, from, to, options) {
    const spec = typeof preset === 'string' ? PRESETS[preset] : preset;
    const phases = transitionPhases(spec);
    const pushAmount = options?.pushAmount ?? spec.pushAmount;
    return interpolateTransition(t, tCut,
      { from, options: { ...phases.out, ...options, pushAmount } },
      { to, options: { ...phases.in, ...options, pushAmount } });
  }

  function createFastPush(defaultOptions) {
    const baseCfg = resolveConfig(defaultOptions);
    return {
      config: Object.freeze(Object.assign({}, baseCfg)),
      evaluate(t, tStart, overrides) {
        return evaluateFastPush(t, tStart, overrides ? Object.assign({}, baseCfg, overrides) : baseCfg);
      },
      interpolateCamera(t, tStart, fromCam, toCam, overrides) {
        return interpolateCamera(t, tStart, fromCam, toCam, overrides ? Object.assign({}, baseCfg, overrides) : baseCfg);
      },
      interpolateTransition(t, tCut, outSpec, inSpec, overrides) {
        // Don't clobber VOX_SWITCH_OUT / VOX_SWITCH_IN curve & duration with bell baseCfg
        const shared = {
          referenceHeight: baseCfg.referenceHeight,
          stageHeight: baseCfg.stageHeight,
        };
        return interpolateTransition(t, tCut, outSpec, inSpec, overrides ? Object.assign(shared, overrides) : shared);
      },
    };
  }

  return {
    PRESETS,
    evaluateFastPush,
    interpolateCamera,
    interpolateTransition,
    transitionPhases,
    interpolatePresetTransition,
    createFastPush,
    resolvePushAmount,
    curves: Object.freeze({
      createBezierCurve,
      createSpeedCurves,
      defaultBezierForMode,
      forConfig: getCurveForConfig,
      bell: DEFAULT_CURVES.bell,
      out: DEFAULT_CURVES.out,
      in: DEFAULT_CURVES.in,
      zoom12f: (u) => DEFAULT_CURVES.bell(u).progress,
      blur12f: (u) => DEFAULT_CURVES.bell(u).speedNorm,
      zoom10f: (u) => DEFAULT_CURVES.bell(u).progress,
      blur10f: (u) => DEFAULT_CURVES.bell(u).speedNorm,
    }),
  };
});
