// Timeline choreography & camera script for Gemini 4 Neon 15s Promo (9:16)
// Powered by shared libraries: MotionCore + FastPushBlur
(function (global) {
  const DURATION = 15.0;
  const FPS = 60;

  const {
    clamp, lerp, remap,
    easeOutCubic, easeInCubic, easeInOutCubic, easeOutQuint, easeOutExpo, easeOutBack,
    spring, bell, neonFlicker, mulberry32,
  } = global.MotionCore;

  // Reusable FastPushBlur controller (inherits motion-libs preset + optional local overrides from ./config.js)
  // Used STRICTLY for fast push-in shots (快速推镜) and match-scale subject switches.
  let fastPushFx;
  let swOutCfg;
  let swInCfg;

  function setFastPushConfig(config = {}) {
    fastPushFx = global.FastPushBlur?.createFastPush({
      preset: config.preset || 'VOX_FAST_PUSH_12F',
      ...config.overrides,
    });
    swOutCfg = config.switchOut || { preset: 'VOX_SWITCH_OUT', overrides: {} };
    swInCfg = config.switchIn || { preset: 'VOX_SWITCH_IN', overrides: {} };
  }

  setFastPushConfig(global.SCENE_CONFIG?.['fast-push-blur']);

  function fastPushBlur(t, tStart, peakBlur = 15.0) {
    if (!fastPushFx) return 0;
    return fastPushFx.evaluate(t, tStart, { peakBlurPx: peakBlur }).blurPx;
  }

  function getSecondPushCamera(t) {
    return fastPushFx.interpolateCamera(
      t,
      7.35,
      { fx: 540, fy: 900, scale: 0.95, rot: 0 },
      { fx: 682, fy: 902, scale: 1.54, rot: -0.45 },
      { settle: { fx: 6, fy: 0, scale: 0.06, rot: 0.25 }, settleEnd: 9.08 }
    );
  }

  function getSwitchPushCamera(t) {
    return fastPushFx.interpolateTransition(
      t,
      12.56,
      {
        preset: swOutCfg.preset || 'VOX_SWITCH_OUT',
        options: swOutCfg.overrides || {},
        from: { fx: 710, fy: 1322, scale: 1.30, rot: 0.1 },
      },
      {
        preset: swInCfg.preset || 'VOX_SWITCH_IN',
        options: swInCfg.overrides || {},
        to: { fx: 540, fy: 685, scale: 1.64, rot: 0 },
        settle: { fx: 0, fy: 0, scale: 0.04, rot: 0 },
        settleEnd: 13.80,
      }
    );
  }

  // Master 15s Cinematography Controller
  // Maps stage focal point (fx, fy) to screen safe-center anchor (540, 910) with scale, tilt & Gaussian blur.
  // Combines smooth push-in (推镜), smooth pull-out (拉镜), crisp hard-cut close-ups (切镜近景),
  // and fast push-in to close-up powered exclusively by FastPushBlur (快速推镜专用高斯模糊库).
  function getCameraState(t) {
    // -----------------------------------------------------------------
    // ACT 1 (0.00 -> 2.95s): Close-up Neon Ignition -> Smooth Pull-out (拉镜) -> Push Transition
    // -----------------------------------------------------------------
    if (t < 0.90) {
      const u = easeOutCubic(remap(t, 0.00, 0.90));
      return {
        fx: 540,
        fy: lerp(675, 662, u),
        scale: lerp(1.42, 1.58, u),
        rot: lerp(-0.55, 0, u),
        blur: 0,
        filterCss: 'none',
      };
    }
    if (t < 2.38) {
      const u = easeInOutCubic(remap(t, 0.90, 2.38));
      return {
        fx: 540,
        fy: lerp(662, 895, u),
        scale: lerp(1.58, 0.95, u),
        rot: 0,
        blur: 0,
        filterCss: 'none',
      };
    }
    if (t < 2.95) {
      const u = easeInOutCubic(remap(t, 2.38, 2.95));
      return {
        fx: 540,
        fy: lerp(895, 760, u),
        scale: lerp(0.95, 1.02, u),
        rot: 0,
        blur: 0,
        filterCss: 'none',
      };
    }

    // -----------------------------------------------------------------
    // ACT 2 (2.95 -> 6.24s): Wide IDE -> Hard Cut Close-up (.agents/skills)
    //        -> Smooth Pull-out -> Fast Push-in #1 (FastPushBlur 0.50s / 30f@60fps)
    // -----------------------------------------------------------------
    if (t < 3.38) {
      const u = easeOutCubic(remap(t, 2.95, 3.38));
      return {
        fx: 540,
        fy: 760,
        scale: lerp(1.02, 0.98, u),
        rot: 0,
        blur: 0,
        filterCss: 'none',
      };
    }
    if (t < 4.12) {
      // ★ Hard Cut Close-up #1 (切镜近景): .agents/skills dashed box + "✦ 按需挂载"
      const u = remap(t, 3.38, 4.12);
      return {
        fx: lerp(322, 336, u),
        fy: lerp(522, 526, u),
        scale: lerp(1.84, 1.94, easeOutCubic(u)),
        rot: lerp(-0.5, 0.25, u),
        blur: 0,
        filterCss: 'none',
      };
    }
    if (t < 4.54) {
      // Smooth Pull-out (拉镜) as glossy 3D blue folders arc in & dock
      const u = easeInOutCubic(remap(t, 4.12, 4.54));
      return {
        fx: lerp(336, 540, u),
        fy: lerp(526, 880, u),
        scale: lerp(1.94, 0.98, u),
        rot: lerp(0.25, 0, u),
        blur: 0,
        filterCss: 'none',
      };
    }
    if (t < 4.76) {
      // Brief wide anticipation beat as Bezier tether zips out
      const u = remap(t, 4.54, 4.76);
      return {
        fx: 540,
        fy: lerp(880, 895, u),
        scale: lerp(0.98, 0.96, u),
        rot: 0,
        blur: 0,
        filterCss: 'none',
      };
    }
    if (t < 6.24) {
      // ★ Fast Push-in to Close-up #1 (快速推镜到近景 · 复用 FastPushBlur 曲线与模糊)
      // Focuses on docked blue folders + pulsing Bezier tether + 18% Context Gauge
      return fastPushFx.interpolateCamera(
        t,
        4.76,
        { fx: 540, fy: 895, scale: 0.96, rot: 0 },
        { fx: 636, fy: 1214, scale: 1.44, rot: 0.35 },
        { settle: { fx: 8, fy: 10, scale: 0.05, rot: -0.2 }, settleEnd: 6.24 }
      );
    }

    // -----------------------------------------------------------------
    // ACT 3 (6.24 -> 9.58s): Wide Pull-out Reveal -> Fast Push-in #2
    //        (FastPushBlur 0.50s / 30f@60fps) -> Smooth Pull-out for 3D Flip
    // -----------------------------------------------------------------
    if (t < 7.35) {
      // Wide Pull-out Reveal (拉镜) establishing all 3 parallel workspaces
      const u = easeOutCubic(remap(t, 6.24, 7.35));
      return {
        fx: 540,
        fy: lerp(875, 900, u),
        scale: lerp(1.16, 0.95, u),
        rot: 0,
        blur: 0,
        filterCss: 'none',
      };
    }
    if (t < 9.08) {
      // ★ Fast Push-in to Close-up #2 (快速推镜到近景 · 复用 FastPushBlur 曲线与模糊)
      // Focuses on Row 1 live App.tsx code + blue folder + glowing coral progress gauge
      return getSecondPushCamera(t);
    }
    if (t < 9.58) {
      // Smooth Pull-out (拉镜) back to full wide framing right before 3-row 3D flip
      const u = easeInOutCubic(remap(t, 9.08, 9.58));
      return {
        fx: lerp(688, 540, u),
        fy: lerp(902, 900, u),
        scale: lerp(getSecondPushCamera(9.08).scale, 0.95, u),
        rot: lerp(-0.20, 0, u),
        blur: 0,
        filterCss: 'none',
      };
    }

    // -----------------------------------------------------------------
    // ACT 4 (9.58 -> 12.56s): Wide 3D Flip -> Dual Hard Cut Close-ups (切镜近景)
    // -----------------------------------------------------------------
    if (t < 10.88) {
      // Gentle heroic Push-in (缓推) during staggered 3D card flips & 3 ascending chimes
      const u = easeInOutCubic(remap(t, 9.58, 10.88));
      return {
        fx: 540,
        fy: 900,
        scale: lerp(0.95, 1.03, u),
        rot: 0,
        blur: 0,
        filterCss: 'none',
      };
    }
    if (t < 11.72) {
      // ★ Hard Cut Close-up #2 (切镜近景): iPhone Finance App + animated Donut Chart
      const u = remap(t, 10.88, 11.72);
      return {
        fx: lerp(416, 424, u),
        fy: 902,
        scale: lerp(1.50, 1.59, easeOutCubic(u)),
        rot: lerp(-0.4, 0.25, u),
        blur: 0,
        filterCss: 'none',
      };
    }
    const swOutBase = global.FastPushBlur && global.FastPushBlur.PRESETS[swOutCfg.preset || 'VOX_SWITCH_OUT'];
    const switchOutDur = (swOutCfg.overrides && typeof swOutCfg.overrides.duration === 'number')
      ? swOutCfg.overrides.duration
      : ((swOutBase && swOutBase.duration) || 0.25);
    if (t < 12.56 - switchOutDur) {
      // ★ Hard Cut Close-up #3 (切镜近景): Paper Reasoning Curve + Checkmark Gauge & Ripples
      const u = remap(t, 11.72, 12.56 - switchOutDur);
      return {
        fx: lerp(706, 710, u),
        fy: 1322,
        scale: lerp(1.24, 1.30, easeOutCubic(u)),
        rot: lerp(0.35, 0.1, u),
        blur: 0,
        filterCss: 'none',
      };
    }

    // -----------------------------------------------------------------
    // ACT 4 -> ACT 5 MATCH-SCALE SUBJECT-SWITCH PUSH (切点 tCut = 12.56s)
    //   · 第一主体 (Act 4): VOX_SWITCH_OUT (左低右高) + 可选 ./config.js 局部覆写
    //   · 最高点等大接力 -> 第二主体 (Act 5): VOX_SWITCH_IN (左高右低) + 可选局部覆写
    //   -> Grand Finale Pull-out (13.80 -> 15.00s)
    // -----------------------------------------------------------------
    if (t < 13.80) {
      return getSwitchPushCamera(t);
    }
    // Grand Finale Pull-out (宏大拉镜) revealing full monolith + tagline + 3 checkmark pills
    const u = easeInOutCubic(remap(t, 13.80, 14.58));
    const settle = easeOutCubic(remap(t, 14.58, 15.00));
    return {
      fx: 540,
      fy: lerp(685, 910, u),
      scale: lerp(getSwitchPushCamera(13.80).scale, 0.98, u) + lerp(0, 0.02, settle),
      rot: 0,
      blur: 0,
      filterCss: 'none',
    };
  }

  const CAPTIONS = [
    { start: 0.35, end: 2.75, text: '新一代全能智能体，唤醒桌面创造力' },
    { start: 3.10, end: 6.15, text: '按需挂载 Skills · 1M 上下文轻盈运转' },
    { start: 6.65, end: 9.50, text: '视频 · 应用 · 论文，多维并行生成' },
    { start: 9.85, end: 12.55, text: '全模态直出 · 每一件都是成品' },
    { start: 13.10, end: 15.05, text: '✦ Gemini 4 Neon · 现已开启' },
  ];

  const PHASE_LABELS = [
    { start: 0.0,  end: 2.85, label: 'GEMINI 4 NEON · 01 启程' },
    { start: 2.85, end: 6.25, label: 'GEMINI 4 NEON · 02 技能协同' },
    { start: 6.25, end: 9.60, label: 'GEMINI 4 NEON · 03 多维并行' },
    { start: 9.60, end: 12.65, label: 'GEMINI 4 NEON · 04 全模态直出' },
    { start: 12.65, end: 15.1, label: 'GEMINI 4 NEON · 智商与创造力' },
  ];

  function getActiveCaption(t) {
    for (const cap of CAPTIONS) {
      if (t >= cap.start && t <= cap.end) {
        const fadeIn = easeOutCubic(remap(t, cap.start, cap.start + 0.32));
        const fadeOut = cap.end >= 15.0 ? 1 : 1 - easeInCubic(remap(t, cap.end - 0.24, cap.end));
        const yOffset = lerp(22, 0, easeOutCubic(remap(t, cap.start, cap.start + 0.36)))
                      + lerp(0, -14, cap.end >= 15.0 ? 0 : easeInCubic(remap(t, cap.end - 0.24, cap.end)));
        const blur = lerp(6, 0, fadeIn) + lerp(0, 4, 1 - fadeOut);
        return { text: cap.text, opacity: fadeIn * fadeOut, yOffset, blur };
      }
    }
    return { text: '', opacity: 0, yOffset: 20, blur: 6 };
  }

  function getActivePhaseLabel(t) {
    for (const p of PHASE_LABELS) {
      if (t >= p.start && t < p.end) return p.label;
    }
    return PHASE_LABELS[PHASE_LABELS.length - 1].label;
  }

  global.Motion = {
    DURATION,
    FPS,
    clamp,
    lerp,
    remap,
    easeOutCubic,
    easeInCubic,
    easeInOutCubic,
    easeOutQuint,
    easeOutExpo,
    easeOutBack,
    spring,
    bell,
    fastPushBlur,
    getCameraState,
    setFastPushConfig,
    neonFlicker,
    mulberry32,
    getActiveCaption,
    getActivePhaseLabel,
  };
})(window);
