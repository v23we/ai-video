/**
 * DirectionalSlide — Crisp Matched-Momentum, Anticipation & Follow-Through Transition Library
 *
 * Companion to `FastPushBlur`:
 *   - When two consecutive subjects differ significantly in width, height, or aspect ratio,
 *     avoid mismatched zoom pushes and switch to a clean directional transition (`left` | `right` | `up` | `down`)
 *     with NO motion blur and NO scale shrink.
 *
 * Disney 12-Principles Motion Grammar:
 *   1. Subject A starts at `outStartOffset` (default 0px).
 *   2. Optional A 前摇 / Anticipation (`outAnticipation: { enabled, duration: 0.12, distance: 14 }`):
 *      pulls slightly in the OPPOSITE direction (`-dir`) before launching.
 *   3. Subject A launches in the target direction (`+dir`) for a short travel (`outDistance`, default 64px)
 *      reaching `outEndPos = outStartOffset + outDistance` right at `tCut`.
 *   4. At `tCut`, Subject B enters AUTOMATICALLY welded to A's peak position (`inStartPos = outEndPos`)
 *      with its top edge pixel-aligned to A's peak top edge (`topAlignY = rectA.top - rectB.top`).
 *   5. Subject B glides in the EXACT SAME direction (`+dir`) by `inDistance` (default 64px).
 *   6. Optional B 后摇 / Follow-Through Rebound (`inFollowThrough: { enabled, duration: 0.12, distance: 14 }`):
 *      B overshoots slightly past `inEndPos` by `distance` and rebounds smoothly in the OPPOSITE
 *      direction (`-dir`) over `duration` back to `inEndPos`, creating natural counter-momentum settle.
 *
 * Zero external dependencies; works via browser <script>, CommonJS require(), or ESM wrapper.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DirectionalSlide = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const DIRECTIONS = Object.freeze({
    left:  Object.freeze({ id: 'left',  vx: -1, vy:  0, axis: 'x', label: '向左', arrow: '←', oppArrow: '→' }),
    right: Object.freeze({ id: 'right', vx:  1, vy:  0, axis: 'x', label: '向右', arrow: '→', oppArrow: '←' }),
    up:    Object.freeze({ id: 'up',    vx:  0, vy: -1, axis: 'y', label: '向上', arrow: '↑', oppArrow: '↓' }),
    down:  Object.freeze({ id: 'down',  vx:  0, vy:  1, axis: 'y', label: '向下', arrow: '↓', oppArrow: '↑' }),
  });

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(x) {
    const c = clamp(x, 0, 1);
    return c * c * (3 - 2 * c);
  }

  function getDirectionInfo(dir) {
    return DIRECTIONS[dir] || DIRECTIONS.up;
  }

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
    for (let i = 0; i <= 160; i++) {
      const s = i / 160;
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
        for (let i = 0; i < 22; i++) {
          s = 0.5 * (lo + hi);
          if (fx(s) < u) lo = s;
          else hi = s;
        }
      }
      return s;
    }

    function sample(u) {
      const uc = clamp(u, 0, 1);
      const s = solveS(uc);
      const progress = fy(s);
      const slope = dfy(s) / Math.max(1e-5, dfx(s));
      const speedNorm = clamp(Math.abs(slope) / vMax, 0, 1);
      return { progress, slope, speedNorm, vMax };
    }

    sample.vMax = vMax;
    return sample;
  }

  const bezierCache = new Map();
  function getBezier(arr, fallback) {
    const b = Array.isArray(arr) && arr.length === 4 ? arr : fallback;
    const key = b.join(',');
    let fn = bezierCache.get(key);
    if (!fn) {
      fn = createBezierCurve(b[0], b[1], b[2], b[3]);
      if (bezierCache.size >= 512) bezierCache.delete(bezierCache.keys().next().value);
      bezierCache.set(key, fn);
    }
    return fn;
  }

  // Smooth zero-velocity-at-endpoints curves for C1 continuity at anticipation & overshoot apexes
  const DEFAULT_ANT_BEZIER = [0.42, 0, 0.28, 1];
  const DEFAULT_OUT_BEZIER = [0.64, 0, 0.88, 0.48];
  const DEFAULT_IN_BEZIER = [0.16, 0.84, 0.30, 1];
  const DEFAULT_REBOUND_BEZIER = [0.42, 0, 0.28, 1];

  /* @STUDIO_PRESETS_START */
  const PRESETS = {
    "DISNEY_PREP_REBOUND": {
      "label": "前摇 + 后摇回弹（推荐）",
      "desc": "A 反方向前摇(0.12s/14px)后加速至 +64px 硬切，B 顶边无缝接力并带末端反动势后摇回弹(0.12s/14px)",
      "blendMode": "hard-cut",
      "direction": "up",
      "outStartOffset": 0,
      "alignTop": true,
      "outAnticipation": { "enabled": true, "duration": 0.12, "distance": 14 },
      "inFollowThrough": { "enabled": true, "duration": 0.12, "distance": 14 },
      "outDuration": 0.20,
      "inDuration": 0.30,
      "outDistance": 64,
      "inDistance": 64,
      "overlap": 0,
      "fadePortion": 0,
      "outBezier": [0.64, 0, 0.88, 0.48],
      "inBezier": [0.16, 0.84, 0.30, 1],
      "antBezier": [0.42, 0, 0.28, 1],
      "reboundBezier": [0.42, 0, 0.28, 1],
      "stepFps": null
    },
    "OPENAI_CRISP_SHIFT": {
      "label": "参考同款（仅 A 前摇）",
      "desc": "A 反方向前摇(0.12s/14px) + 短距离加速硬切，B 顶边精准对齐后直接丝滑缓停",
      "blendMode": "hard-cut",
      "direction": "up",
      "outStartOffset": 0,
      "alignTop": true,
      "outAnticipation": { "enabled": true, "duration": 0.12, "distance": 14 },
      "inFollowThrough": { "enabled": false, "duration": 0.12, "distance": 14 },
      "outDuration": 0.20,
      "inDuration": 0.36,
      "outDistance": 64,
      "inDistance": 64,
      "overlap": 0,
      "fadePortion": 0,
      "outBezier": [0.64, 0, 0.88, 0.48],
      "inBezier": [0.16, 0.84, 0.30, 1],
      "antBezier": [0.42, 0, 0.28, 1],
      "reboundBezier": [0.42, 0, 0.28, 1],
      "stepFps": null
    },
    "SNAPPY_PURE_MOMENTUM": {
      "label": "极简纯同向",
      "desc": "关闭 A 前摇与 B 后摇，最克制的无装饰短距离同向硬切",
      "blendMode": "hard-cut",
      "direction": "up",
      "outStartOffset": 0,
      "alignTop": true,
      "outAnticipation": { "enabled": false, "duration": 0.12, "distance": 14 },
      "inFollowThrough": { "enabled": false, "duration": 0.12, "distance": 14 },
      "outDuration": 0.22,
      "inDuration": 0.36,
      "outDistance": 64,
      "inDistance": 64,
      "overlap": 0,
      "fadePortion": 0,
      "outBezier": [0.64, 0, 0.88, 0.48],
      "inBezier": [0.16, 0.84, 0.30, 1],
      "antBezier": [0.42, 0, 0.28, 1],
      "reboundBezier": [0.42, 0, 0.28, 1],
      "stepFps": null
    },
    "POSTERIZED_12FPS_SHIFT": {
      "label": "12fps 抽帧",
      "desc": "A 前摇 + B 后摇回弹，叠加 12fps 统一节拍抽帧停格感",
      "blendMode": "hard-cut",
      "direction": "up",
      "outStartOffset": 0,
      "alignTop": true,
      "outAnticipation": { "enabled": true, "duration": 0.12, "distance": 14 },
      "inFollowThrough": { "enabled": true, "duration": 0.12, "distance": 14 },
      "outDuration": 0.22,
      "inDuration": 0.30,
      "outDistance": 64,
      "inDistance": 64,
      "overlap": 0,
      "fadePortion": 0,
      "outBezier": [0.64, 0, 0.88, 0.48],
      "inBezier": [0.16, 0.84, 0.30, 1],
      "antBezier": [0.42, 0, 0.28, 1],
      "reboundBezier": [0.42, 0, 0.28, 1],
      "stepFps": 12
    }
  };
  /* @STUDIO_PRESETS_END */

  const DEFAULT_THRESHOLDS = Object.freeze({
    maxWidthRatio: 1.18,
    maxHeightRatio: 1.18,
    maxAspectRatio: 1.15,
  });

  function readRect(rect) {
    const w = Math.max(1, Number((rect && (rect.width ?? rect.w)) || 0));
    const h = Math.max(1, Number((rect && (rect.height ?? rect.h)) || 0));
    return { width: w, height: h, aspect: w / h };
  }

  function analyzeSubjectPair(rectA, rectB, thresholds) {
    const a = readRect(rectA);
    const b = readRect(rectB);
    const th = Object.assign({}, DEFAULT_THRESHOLDS, thresholds || {});

    const widthRatio = Math.max(a.width, b.width) / Math.min(a.width, b.width);
    const heightRatio = Math.max(a.height, b.height) / Math.min(a.height, b.height);
    const aspectRatio = Math.max(a.aspect, b.aspect) / Math.min(a.aspect, b.aspect);

    const widthDiffPct = (widthRatio - 1) * 100;
    const heightDiffPct = (heightRatio - 1) * 100;
    const aspectDiffPct = (aspectRatio - 1) * 100;

    const widthMismatch = widthRatio > th.maxWidthRatio;
    const heightMismatch = heightRatio > th.maxHeightRatio;
    const aspectMismatch = aspectRatio > th.maxAspectRatio;
    const useSlide = widthMismatch || heightMismatch || aspectMismatch;

    const reasons = [];
    if (widthMismatch) reasons.push(`宽差 +${widthDiffPct.toFixed(0)}%`);
    if (heightMismatch) reasons.push(`高差 +${heightDiffPct.toFixed(0)}%`);
    if (aspectMismatch) reasons.push(`比例差 +${aspectDiffPct.toFixed(0)}%`);

    return {
      rectA: a,
      rectB: b,
      thresholds: th,
      widthRatio,
      heightRatio,
      aspectRatio,
      widthDiffPct,
      heightDiffPct,
      aspectDiffPct,
      widthMismatch,
      heightMismatch,
      aspectMismatch,
      sameShape: !useSlide,
      useSlide,
      recommended: useSlide ? 'slide' : 'push',
      reason: useSlide
        ? `${reasons.join(' · ')}，建议同向位移`
        : `宽高与比例接近，可保留推镜`,
    };
  }

  function shouldUseSlide(rectA, rectB, thresholds) {
    return analyzeSubjectPair(rectA, rectB, thresholds).useSlide;
  }

  function clonePhase(base, over) {
    return Object.assign({ enabled: false, duration: 0.12, distance: 14 }, base || {}, over || {});
  }

  function resolveConfig(options) {
    const base = (options && options.preset && PRESETS[options.preset]) || PRESETS.DISNEY_PREP_REBOUND;
    const cfg = Object.assign({}, base, options || {});
    cfg.direction = getDirectionInfo(cfg.direction).id;
    cfg.blendMode = cfg.blendMode === 'relay' ? 'relay' : 'hard-cut';
    cfg.separateAxes = Boolean(cfg.separateAxes);
    cfg.outCrossDistance = Number(cfg.outCrossDistance ?? 0);
    cfg.inCrossDistance = Number(cfg.inCrossDistance ?? 0);
    cfg.outAnticipation = clonePhase(base.outAnticipation, options && options.outAnticipation);
    cfg.inFollowThrough = clonePhase(base.inFollowThrough, options && (options.inFollowThrough || options.inRebound));
    return cfg;
  }

  function quantizeTime(t, tCut, stepFps) {
    if (!stepFps || stepFps <= 0) return t;
    return tCut + (Math.floor((t - tCut) * stepFps + 1e-9) + 0.5) / stepFps;
  }

  function buildTransformCss(tx, ty) {
    if (Math.abs(tx) <= 0.01 && Math.abs(ty) <= 0.01) return 'none';
    return `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
  }

  function makeLayerState(dir, signedPos, opacity, visible, active, subPhase, u, signedVelPxPerSec, extraTx = 0, extraTy = 0, extraVx = 0, extraVy = 0) {
    const tx = dir.vx * signedPos + extraTx;
    const ty = dir.vy * signedPos + extraTy;
    const vxPxPerSec = dir.vx * signedVelPxPerSec + extraVx;
    const vyPxPerSec = dir.vy * signedVelPxPerSec + extraVy;
    return {
      visible,
      active,
      subPhase, // 'idle' | 'anticipation' | 'move' | 'rebound' | 'done' | 'hidden'
      signedPos,
      tx,
      ty,
      opacity,
      u,
      signedVelPxPerSec,
      vxPxPerSec,
      vyPxPerSec,
      velocityPxPerSec: Math.hypot(vxPxPerSec, vyPxPerSec),
      transformCss: buildTransformCss(tx, ty),
    };
  }

  /**
   * Evaluate directional transition:
   *   A: [outStart .. outLaunchStart (前摇 -dir)] -> [outLaunchStart .. outEnd (+dir to outEndPos)]
   *   B: starts AUTOMATICALLY at inStartPos = outEndPos (top-aligned to A's peak at tCut!)
   *      [inStart .. inReboundStart (+dir to inOvershootPos)] -> [inReboundStart .. inEnd (后摇回弹 -dir to inEndPos)]
   */
  function evaluateTransition(t, tCut, options) {
    const cfg = resolveConfig(options);
    const dir = getDirectionInfo(cfg.direction);

    const outStartOffset = Number(cfg.outStartOffset ?? 0);
    const outDistance = Math.max(0, Number(cfg.outDistance ?? 64));
    const inDistance = Math.max(0, Number(cfg.inDistance ?? 64));

    const outDur = Math.max(1e-4, Number(cfg.outDuration ?? 0.20));
    const inDur = Math.max(1e-4, Number(cfg.inDuration ?? 0.30));

    const outAntOn = Boolean(cfg.outAnticipation.enabled) && Number(cfg.outAnticipation.duration) > 0 && Number(cfg.outAnticipation.distance) > 0;
    const outAntDur = outAntOn ? Math.max(0.01, Number(cfg.outAnticipation.duration)) : 0;
    const outAntDist = outAntOn ? Math.max(0, Number(cfg.outAnticipation.distance)) : 0;

    const inRebOn = Boolean(cfg.inFollowThrough.enabled) && Number(cfg.inFollowThrough.duration) > 0 && Number(cfg.inFollowThrough.distance) > 0;
    const inRebDur = inRebOn ? Math.max(0.01, Number(cfg.inFollowThrough.duration)) : 0;
    const inRebDist = inRebOn ? Math.max(0, Number(cfg.inFollowThrough.distance)) : 0;

    // Direction & proportion-aware alignment for Subject B:
    //   bAlignMode: 'auto' (default) | 'edge' (按 A 对齐) | 'none' (B 不对齐) | 'center' (B 中心对齐屏幕中心)
    const isHorizontal = dir.axis === 'x';
    const hasRects = Boolean(cfg.rectA && cfg.rectB);
    const rA = hasRects ? {
      left: Number(cfg.rectA.left ?? ((1080 - (cfg.rectA.width || 0)) / 2)),
      top: Number(cfg.rectA.top ?? ((1920 - (cfg.rectA.height || 0)) / 2)),
      width: Number(cfg.rectA.width || 0),
      height: Number(cfg.rectA.height || 0),
    } : null;
    const rB = hasRects ? {
      left: Number(cfg.rectB.left ?? ((1080 - (cfg.rectB.width || 0)) / 2)),
      top: Number(cfg.rectB.top ?? ((1920 - (cfg.rectB.height || 0)) / 2)),
      width: Number(cfg.rectB.width || 0),
      height: Number(cfg.rectB.height || 0),
    } : null;

    const rawOverlap = cfg.blendMode === 'relay' ? Math.max(0, Number(cfg.overlap ?? 0.06)) : 0;
    const overlap = Math.min(rawOverlap, outDur * 0.6, inDur * 0.6);
    const halfOv = overlap * 0.5;
    const fadePortion = cfg.blendMode === 'relay' ? clamp(cfg.fadePortion ?? 0.42, 0.08, 1) : 0;

    const outLaunchStart = tCut - outDur + halfOv;
    const outStart = outLaunchStart - outAntDur;
    const outEnd = tCut + halfOv;

    const inStart = tCut - halfOv;
    const inReboundStart = inStart + inDur;
    const inEnd = inReboundStart + inRebDur;

    const antCurve = getBezier(cfg.antBezier, DEFAULT_ANT_BEZIER);
    const outCurveBase = getBezier(cfg.outBezier, DEFAULT_OUT_BEZIER);
    const inCurveBase = getBezier(cfg.inBezier, DEFAULT_IN_BEZIER);
    const outCurveX = cfg.separateAxes ? getBezier(cfg.outBezierX || cfg.outBezier, DEFAULT_OUT_BEZIER) : outCurveBase;
    const inCurveX = cfg.separateAxes ? getBezier(cfg.inBezierX || cfg.inBezier, DEFAULT_IN_BEZIER) : inCurveBase;
    const outCurveY = cfg.separateAxes ? getBezier(cfg.outBezierY || cfg.outBezier, DEFAULT_OUT_BEZIER) : outCurveBase;
    const inCurveY = cfg.separateAxes ? getBezier(cfg.inBezierY || cfg.inBezier, DEFAULT_IN_BEZIER) : inCurveBase;
    const outPrimaryCurve = isHorizontal ? outCurveX : outCurveY;
    const inPrimaryCurve = isHorizontal ? inCurveX : inCurveY;
    const outCrossCurve = isHorizontal ? outCurveY : outCurveX;
    const inCrossCurve = isHorizontal ? inCurveY : inCurveX;
    const outCrossDist = cfg.separateAxes ? Number(cfg.outCrossDistance ?? 0) : 0;
    const inCrossDist = cfg.separateAxes ? Number(cfg.inCrossDistance ?? 0) : 0;
    const reboundCurve = getBezier(cfg.reboundBezier, DEFAULT_REBOUND_BEZIER);

    const stepFps = (cfg.stepFps && Number(cfg.stepFps) > 0) ? Number(cfg.stepFps) : null;
    const tEval = quantizeTime(t, tCut, stepFps);

    // Positions along travel axis `dir`
    const outApexPos = outStartOffset - outAntDist;
    const outEndPos = outStartOffset + outDistance;
    const outLaunchSpan = outEndPos - outApexPos;

    // B's entry/settled positions + explicit or automatic alignment mode
    const reqAlign = ['edge', 'none', 'center'].includes(cfg.bAlignMode)
      ? cfg.bAlignMode
      : (cfg.alignTop === false ? 'none' : 'auto');

    let inStartPos;
    let inEndPos;
    let alignExtraX = 0;
    let alignExtraY = 0;
    let alignMode = 'center'; // 'edge' | 'none' | 'center' | 'center-fallback'

    const calcEdgeExtra = () => {
      if (!rA || !rB) return { x: 0, y: 0 };
      if (dir.id === 'up') return { x: 0, y: rA.top - rB.top };
      if (dir.id === 'down') return { x: 0, y: (rA.top + rA.height) - (rB.top + rB.height) };
      if (dir.id === 'left') return { x: rA.left - rB.left, y: 0 };
      return { x: (rA.left + rA.width) - (rB.left + rB.width), y: 0 };
    };

    if (reqAlign === 'edge') {
      const ex = calcEdgeExtra();
      inStartPos = outEndPos;
      inEndPos = inStartPos + inDistance;
      alignExtraX = ex.x;
      alignExtraY = ex.y;
      alignMode = 'edge';
    } else if (reqAlign === 'none') {
      inStartPos = outEndPos;
      inEndPos = inStartPos + inDistance;
      alignMode = 'none';
    } else if (reqAlign === 'center') {
      inStartPos = -inDistance;
      inEndPos = 0;
      if (rB) {
        const stageW = Number(cfg.stageWidth ?? 1080);
        const stageH = Number(cfg.stageHeight ?? 1920);
        alignExtraX = stageW * 0.5 - (rB.left + rB.width * 0.5);
        alignExtraY = stageH * 0.5 - (rB.top + rB.height * 0.5);
      }
      alignMode = 'center';
    } else if (isHorizontal) {
      inStartPos = -inDistance;
      inEndPos = 0;
      alignMode = 'center';
    } else {
      let useEdgeAlign = Boolean(rA && rB);
      let candidateAlignY = 0;
      if (useEdgeAlign) {
        candidateAlignY = calcEdgeExtra().y;
        const maxHRatio = Number(cfg.maxEdgeAlignHeightRatio ?? 1.95);
        const maxEdgeDiff = Number(cfg.maxEdgeAlignEdgeDiff ?? 220);
        const hRatio = Math.max(rA.height, rB.height) / Math.max(1, Math.min(rA.height, rB.height));
        if (hRatio > maxHRatio || Math.abs(candidateAlignY) > maxEdgeDiff) {
          useEdgeAlign = false;
          alignMode = 'center-fallback';
        }
      }
      if (useEdgeAlign) {
        inStartPos = outEndPos;
        inEndPos = inStartPos + inDistance;
        alignExtraY = candidateAlignY;
        alignMode = 'edge';
      } else {
        inStartPos = -inDistance;
        inEndPos = 0;
        alignExtraY = 0;
        if (alignMode !== 'center-fallback') alignMode = 'center';
      }
    }
    const inOvershootPos = inEndPos + inRebDist;
    const inGlideSpan = inOvershootPos - inStartPos;

    // Leading-edge reference guide of A at cut point `tCut`
    let guide = null;
    if (rA) {
      if (dir.id === 'up') {
        guide = { axis: 'y', edge: 'top', label: 'A 切点顶边', pos: rA.top + dir.vy * outEndPos };
      } else if (dir.id === 'down') {
        guide = { axis: 'y', edge: 'bottom', label: 'A 切点底边', pos: rA.top + rA.height + dir.vy * outEndPos };
      } else if (dir.id === 'left') {
        guide = { axis: 'x', edge: 'left', label: 'A 切点左边', pos: rA.left + dir.vx * outEndPos };
      } else {
        guide = { axis: 'x', edge: 'right', label: 'A 切点右边', pos: rA.left + rA.width + dir.vx * outEndPos };
      }
    }

    // -----------------------------------------------------------------
    // SUBJECT A (OUTGOING: idle -> 前摇 -dir -> 主位移 +dir, optional cross-axis)
    // -----------------------------------------------------------------
    let outState;
    if (t <= outStart) {
      outState = makeLayerState(dir, outStartOffset, 1, true, false, 'idle', 0, 0);
    } else if (t >= outEnd || (cfg.blendMode === 'hard-cut' && t >= tCut)) {
      const endCrossX = isHorizontal ? 0 : outCrossDist;
      const endCrossY = isHorizontal ? outCrossDist : 0;
      outState = makeLayerState(dir, outEndPos, 0, false, false, 'hidden', 1, 0, endCrossX, endCrossY);
    } else if (tEval <= outStart) {
      outState = makeLayerState(dir, outStartOffset, 1, true, false, 'idle', 0, 0);
    } else if (outAntOn && tEval < outLaunchStart) {
      const u = clamp((tEval - outStart) / outAntDur, 0, 1);
      const s = antCurve(u);
      const pos = outStartOffset - s.progress * outAntDist;
      const vel = -(outAntDist * s.slope) / outAntDur;
      outState = makeLayerState(dir, pos, 1, true, true, 'anticipation', u, vel);
    } else {
      const u = clamp((tEval - outLaunchStart) / outDur, 0, 1);
      const s = outPrimaryCurve(u);
      const pos = lerp(outApexPos, outEndPos, s.progress);
      const vel = (outLaunchSpan * s.slope) / outDur;
      let crossTx = 0, crossTy = 0, crossVx = 0, crossVy = 0;
      if (Math.abs(outCrossDist) > 1e-4) {
        const sc = outCrossCurve(u);
        const cPos = outCrossDist * sc.progress;
        const cVel = (outCrossDist * sc.slope) / outDur;
        if (isHorizontal) { crossTy = cPos; crossVy = cVel; }
        else { crossTx = cPos; crossVx = cVel; }
      }
      const opacity = fadePortion > 0 ? 1 - smoothstep((u - (1 - fadePortion)) / fadePortion) : 1;
      outState = makeLayerState(dir, pos, opacity, opacity > 0.002, true, 'move', u, vel, crossTx, crossTy, crossVx, crossVy);
    }

    // -----------------------------------------------------------------
    // SUBJECT B (INCOMING: +dir glide -> optional -dir rebound, optional cross-axis)
    // -----------------------------------------------------------------
    let inState;
    if (t < inStart || (cfg.blendMode === 'hard-cut' && t < tCut)) {
      const startCrossX = isHorizontal ? 0 : -inCrossDist;
      const startCrossY = isHorizontal ? -inCrossDist : 0;
      inState = makeLayerState(dir, inStartPos, 0, false, false, 'hidden', 0, 0, alignExtraX + startCrossX, alignExtraY + startCrossY);
    } else if (t >= inEnd) {
      inState = makeLayerState(dir, inEndPos, 1, true, false, 'done', 1, 0, alignExtraX, alignExtraY);
    } else if (!inRebOn || tEval < inReboundStart) {
      const u = clamp((tEval - inStart) / inDur, 0, 1);
      const s = inPrimaryCurve(u);
      const pos = lerp(inStartPos, inOvershootPos, s.progress);
      const vel = (inGlideSpan * s.slope) / inDur;
      let crossTx = 0, crossTy = 0, crossVx = 0, crossVy = 0;
      if (Math.abs(inCrossDist) > 1e-4) {
        const sc = inCrossCurve(u);
        const cPos = lerp(-inCrossDist, 0, sc.progress);
        const cVel = (inCrossDist * sc.slope) / inDur;
        if (isHorizontal) { crossTy = cPos; crossVy = cVel; }
        else { crossTx = cPos; crossVx = cVel; }
      }
      const opacity = fadePortion > 0 ? smoothstep(u / fadePortion) : 1;
      inState = makeLayerState(dir, pos, opacity, opacity > 0.002, true, 'move', u, vel, alignExtraX + crossTx, alignExtraY + crossTy, crossVx, crossVy);
    } else {
      const u = clamp((tEval - inReboundStart) / inRebDur, 0, 1);
      const s = reboundCurve(u);
      const pos = lerp(inOvershootPos, inEndPos, s.progress);
      const vel = -(inRebDist * s.slope) / inRebDur;
      inState = makeLayerState(dir, pos, 1, true, true, 'rebound', u, vel, alignExtraX, alignExtraY);
    }

    let phase = 'before';
    if (t <= outStart) phase = 'before';
    else if (t >= inEnd) phase = 'after';
    else if (overlap > 0 && t >= inStart && t < outEnd) phase = 'overlap';
    else if (t < tCut) phase = outState.subPhase === 'anticipation' ? 'out-ant' : 'out';
    else phase = inState.subPhase === 'rebound' ? 'in-rebound' : 'in';

    return {
      phase,
      active: phase !== 'before' && phase !== 'after',
      direction: dir.id,
      dirInfo: dir,
      blendMode: cfg.blendMode,
      stepFps,
      sampledTime: tEval,
      separateAxes: cfg.separateAxes,
      bAlignMode: reqAlign,
      alignMode,
      edgeAligned: alignMode === 'edge',
      guide,
      window: {
        start: outStart,
        end: inEnd,
        outStart,
        outLaunchStart,
        outEnd,
        inStart,
        inReboundStart,
        inEnd,
        cut: tCut,
      },
      positions: {
        outStartOffset,
        outApexPos,
        outEndPos,
        inStartPos,
        inOvershootPos,
        inEndPos,
        alignExtraX,
        alignExtraY,
        outCutTop: rA ? (rA.top + dir.vy * outEndPos) : null,
        inEntryTop: rB ? (rB.top + alignExtraY + dir.vy * inStartPos) : null,
      },
      out: outState,
      in: inState,
      background: { tx: 0, ty: 0, transformCss: 'none' },
    };
  }

  function createDirectionalSlide(defaultOptions) {
    const baseCfg = resolveConfig(defaultOptions);
    return {
      config: Object.freeze(JSON.parse(JSON.stringify(baseCfg))),
      evaluateTransition(t, tCut, overrides) {
        return evaluateTransition(t, tCut, overrides ? Object.assign({}, baseCfg, overrides) : baseCfg);
      },
      analyzeSubjectPair,
      shouldUseSlide,
    };
  }

  function list() {
    return Object.entries(PRESETS).map(([id, cfg]) => ({
      id,
      label: cfg.label || id,
      desc: cfg.desc || '',
      blendMode: cfg.blendMode,
      direction: cfg.direction,
    }));
  }

  return {
    PRESETS,
    DIRECTIONS,
    DEFAULT_THRESHOLDS,
    list,
    analyzeSubjectPair,
    shouldUseSlide,
    evaluateTransition,
    createDirectionalSlide,
    curves: Object.freeze({ createBezierCurve, forBezier: (bezier) => getBezier(bezier, DEFAULT_OUT_BEZIER) }),
  };
});
