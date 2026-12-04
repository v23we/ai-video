// FLORA Image Editor Showcase — Deterministic 37.371s Motion & Camera Engine
// Powered by Cursor-Motion-Library (AppleCursorTheme + CursorGlyphs + CursorMotion + CursorSway)
// Exposes window.renderAt(t) and window.animationReady for both live preview and headless capture.
(function () {
  'use strict';

  const adjustmentModel = window.FloraAdjustmentModel;
  const cameraModel = adjustmentModel.camera;
  const originalCamera = cameraModel.compile();
  const inspectorScroll = adjustmentModel.byId.get('inspector-scroll');
  const DURATION = adjustmentModel.duration;
  const STAGE_W = 1920;
  const STAGE_H = 1080;

  // =========================================================
  // MATH & EASING UTILITIES (Deterministic)
  // =========================================================
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const remap = (t, t0, t1) => (t1 <= t0 ? (t >= t1 ? 1 : 0) : clamp((t - t0) / (t1 - t0), 0, 1));
  const easeOutCubic = (x) => { const t = clamp(x); return 1 - Math.pow(1 - t, 3); };
  const easeInCubic = (x) => { const t = clamp(x); return t * t * t; };
  const easeInOutCubic = (x) => { const t = clamp(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const easeOutQuart = (x) => { const t = clamp(x); return 1 - Math.pow(1 - t, 4); };

  function clickDip(t, tClick, dur = 0.16) {
    const u = remap(t, tClick, tClick + dur);
    if (u <= 0 || u >= 1) return 1;
    return 1 - 0.10 * Math.sin(u * Math.PI);
  }

  // =========================================================
  // DOM REFERENCES & STATIC INITIALIZATION
  // =========================================================
  const $ = (id) => document.getElementById(id);
  const elStage = $('stage');
  const elDotCanvas = $('dot-canvas');
  const dotCtx = elDotCanvas.getContext('2d');
  const elWorld = $('world');
  const elWiresGroup = $('wires-group');
  const elWorldA = $('world-a');
  const elWorldB = $('world-b');

  // World A elements
  const elText1Label = $('text1-label');
  const elText1PromptView = $('text1-prompt-view');
  const elText1PromptTyping = $('text1-prompt-typing');
  const elBtnSubmit1 = $('btn-submit-1');
  const elText1ResultView = $('text1-result-view');
  const elPortText1Out = $('port-text1-out');
  const elNodeHero1 = $('node-hero1');
  const elHero1Toolbar = $('hero1-toolbar');
  const elHero1ToolsBtn = $('hero1-tools-btn');
  const elToolsMenu1 = $('tools-menu-1');
  const elTd1Inpaint = $('td1-inpaint');
  const elHero1ImgObj = $('hero1-img-obj');
  const elHero1ImgClean = $('hero1-img-clean');
  const elInpaintCanvas = $('inpaint-canvas');
  const inpaintCtx = elInpaintCanvas.getContext('2d');
  const elHero1Dim = $('hero1-dim');
  const elHero1Shimmer = $('hero1-shimmer');
  const elHero1InpaintBar = $('hero1-inpaint-bar');
  const elHero1InpaintText = $('hero1-inpaint-text');
  const elBtnSubmitInpaint = $('btn-submit-inpaint');

  // World B elements
  const elText2PromptView = $('text2-prompt-view');
  const elText2Typing = $('text2-typing');
  const elBtnSubmit2 = $('btn-submit-2');
  const elText2SkelView = $('text2-skeleton-view');
  const elSkel1 = $('skel-1');
  const elSkel2 = $('skel-2');
  const elText2ResultView = $('text2-result-view');
  const elPortText2Out = $('port-text2-out');

  const elNodeLuckBg = $('node-luck-bg');
  const elLuckBgLabelText = $('luck-bg-label-text');
  const elLuckToolbar = $('luck-toolbar');
  const elToolsMenu2 = $('tools-menu-2');
  const elTd2Split = $('td2-split');
  const elSplitNum2 = $('split-num-2');
  const elLuckSkyFill = $('luck-sky-fill');
  const elLuckBgArt = $('luck-bg-art');

  const elNodeLuckFg = $('node-luck-fg');
  const elLuckFgArt = $('luck-fg-art');
  const elAddBlockMenu = $('add-block-menu');
  const elAbLayerEditor = $('ab-layer-editor');

  const elNodeHero2 = $('node-hero2');
  const elNodeLe = $('node-le');
  const elLeToolbar = $('le-toolbar');
  const elLeIcoLayers = $('le-ico-layers');
  const elLeIcoClose = $('le-ico-close');
  const elLeHeroImg = $('le-hero-img');
  const elLeDimOverlay = $('le-dim-overlay');
  const elLeLuckLayer = $('le-luck-layer');
  const elLeLuckArt = $('le-luck-art');
  const elLeSelectBox = $('le-select-box');

  // Inspector & End Cards
  const elInspectorWrap = $('inspector-wrap');
  const elInspectorScroll = $('inspector-scroll');
  const elInspLuckThumb = $('insp-luck-thumb');
  const elInspLayerLuck = $('insp-layer-luck');
  const elEndScreen = $('end-screen');
  const elEndCard1 = $('end-card-1');
  const elEndCard2 = $('end-card-2');

  // Cursor-Motion-Library SVG Stage + Collaborator Name Pills
  const elCursorsSvg = $('cursors-svg');
  const glyphMegha = window.CursorGlyphs.createCursor(elCursorsSvg);
  const glyphOrpheas = window.CursorGlyphs.createCursor(elCursorsSvg);
  const glyphDhairya = window.CursorGlyphs.createCursor(elCursorsSvg);
  const glyphMaxim = window.CursorGlyphs.createCursor(elCursorsSvg);

  const elPillMegha = $('pill-megha');
  const elPillOrpheas = $('pill-orpheas');
  const elPillDhairya = $('pill-dhairya');
  const elPillMaxim = $('pill-maxim');

  const COLLAB_COLORS = {
    megha: '#f27e64',
    orpheas: '#46de7e',
    dhairya: '#f79448',
    maxim: '#b8e356',
  };

  // Position toolbars/menus to match 1:1 visual composition
  elHero1Toolbar.style.left = '865px';
  elToolsMenu1.style.left = '605px';
  elToolsMenu1.style.top = '-44px';
  elToolsMenu2.style.left = '535px';
  elToolsMenu2.style.top = '-22px';
  elToolsMenu2.style.width = '505px';
  elAddBlockMenu.style.left = '4120px';
  elAddBlockMenu.style.top = '-280px';

  // Inject pixel-exact 44x15 SVG "Luck" art
  elLuckBgArt.innerHTML = window.buildLuckSVG({
    fill: '#f5e16b',
    stroke: 'rgba(42, 118, 174, 0.45)',
    strokeWidth: 0.11,
    gap: 0.08,
  });
  elLuckFgArt.innerHTML = window.buildLuckSVG({
    fill: '#f3e398',
    stroke: 'rgba(18, 18, 18, 0.35)',
    strokeWidth: 0.09,
    gap: 0.06,
  });
  elLeLuckArt.innerHTML = window.buildLuckSVG({
    fill: '#f4e498',
    stroke: 'rgba(20, 20, 20, 0.32)',
    strokeWidth: 0.08,
    gap: 0.055,
  });
  elInspLuckThumb.innerHTML = window.buildLuckSVG({
    fill: '#f3e398',
    stroke: 'none',
    strokeWidth: 0,
    gap: 0.04,
  });

  // =========================================================
  // COMPILED CURSOR-MOTION-LIBRARY CHOREOGRAPHY TRACKS
  // Uses CursorMotion.compile() (arc trajectories, 120Hz spring sway,
  // press-depth & spring/cosine rebound, Apple gesture transitions)
  // AND CursorSway.compile() (240Hz desktopDrag anticipation, document
  // lag/tilt follow-through, damped landing bounce & soft exitSway).
  // =========================================================
  const { compile: compileCursor } = window.CursorMotion;
  const { compile: compileSway, desktopDrag } = window.CursorSway;

  let adjustments = {};
  let sampleSceneTime;
  let sampleCamera;
  let currentTime = 0;
  const editableTracks = new Map();
  const wireTracks = new Map();

  try {
    adjustments = adjustmentModel.normalize(window.FLORA_ADJUSTMENTS || {});
  } catch (error) {
    console.error('Flora 动画设置无法读取，将使用原始动作。', error);
  }
  sampleSceneTime = adjustmentModel.retime(adjustments);
  sampleCamera = cameraModel.compile(adjustments.camera);

  function editableTrack(id, t0, settings) {
    const track = { t0 };
    const clip = adjustmentModel.byId.get(id);
    const update = () => {
      if (clip.wire) {
        const timing = adjustmentModel.compileWire(compileCursor, settings, t0, clip, adjustments);
        Object.assign(track, timing, {
          releaseDelta: timing.end - (clip.start + clip.duration), clickDelta: timing.click - clip.wire.click,
        });
      } else {
        track.sample = adjustmentModel.compileDrag(compileCursor, settings, id, adjustments);
      }
    };
    if (clip.wire) wireTracks.set(id, track);
    editableTracks.set(id, update);
    update();
    return track;
  }

  function effectSettings(id, source) {
    if (wireTracks.has(id)) return JSON.stringify(source[id]);
    const { start, duration, ...effect } = source[id] || {};
    return JSON.stringify(effect);
  }

  function applyAdjustments(draft) {
    const previous = adjustments;
    adjustments = adjustmentModel.normalize(draft);
    sampleSceneTime = adjustmentModel.retime(adjustments);
    if (JSON.stringify(previous.camera) !== JSON.stringify(adjustments.camera)) {
      sampleCamera = cameraModel.compile(adjustments.camera);
    }
    for (const [id, update] of editableTracks) {
      if (effectSettings(id, previous) !== effectSettings(id, adjustments)) update();
    }
    renderAt(currentTime);
  }


  // Fixed Act 8 edit-mode screen projection constants (cam = [5602, -99, 1.07])
  const EDIT_CAM = { cx: 5602, cy: -99, zoom: 1.07 };
  function worldToScreen(wx, wy, cam) {
    return [
      STAGE_W * 0.5 + (wx - cam.cx) * cam.zoom,
      STAGE_H * 0.5 + (wy - cam.cy) * cam.zoom,
    ];
  }

  // Inspector clicks are screen-fixed. The resize and drag gestures follow their world-space targets.
  function projectEditCursor(x, y, time, cam, weight = 1) {
    if (!adjustments.camera || weight === 0) return [x, y];
    const original = originalCamera(currentTime);
    if (original.cx === cam.cx && original.cy === cam.cy && original.zoom === cam.zoom) return [x, y];
    const wx = original.cx + (x - STAGE_W * 0.5) / original.zoom;
    const wy = original.cy + (y - STAGE_H * 0.5) / original.zoom;
    const [sx, sy] = worldToScreen(wx, wy, cam);
    return [lerp(x, sx, weight), lerp(y, sy, weight)];
  }

  const LE_BASE_CX = 4480 + 690;     // 5170
  const LE_BASE_CY = -360 + 327.5;   // -32.5
  const LE_HALF_W = 519;             // (890/2 + 74)
  const LE_HALF_H = 230;             // (304/2 + 78)
  const LE_CENTER_SCR = worldToScreen(LE_BASE_CX, LE_BASE_CY, EDIT_CAM);                      // [497.76, 611.16]
  const BR_HANDLE_START = worldToScreen(LE_BASE_CX + LE_HALF_W, LE_BASE_CY + LE_HALF_H, EDIT_CAM);       // [1053.09, 857.26]
  const BR_HANDLE_END = worldToScreen(LE_BASE_CX + LE_HALF_W * 0.455, LE_BASE_CY + LE_HALF_H * 0.455, EDIT_CAM); // [750.44, 723.13]
  const LUCK_GRAB_SCR = worldToScreen(LE_BASE_CX + 58, LE_BASE_CY + 26, EDIT_CAM);            // [559.82, 638.98]
  const LUCK_DROP_SCR = worldToScreen(LE_BASE_CX - 48 + 58, LE_BASE_CY + 196 + 26, EDIT_CAM); // [508.46, 848.70]
  const CLOSE_BTN_SCR = worldToScreen(4480 + 362, -360 - 85, EDIT_CAM);                       // [146.80, 169.78]

  // --- 1. Megha Act 1: Arc in -> hover pointing-hand -> spring click Submit #1 ---
  const TRACK_MEGHA_A1 = {
    t0: 1.12,
    sample: compileCursor({
      profile: 'recreation',
      duration: 0.74,
      start: [1020, 950],
      kind: 'color-arrow',
      color: COLLAB_COLORS.megha,
      size: 96,
      physics: { tilt: 0.015, maxAngle: 24, damping: 0.50, hz: 2.5 },
      actions: [
        { type: 'move', at: 0.00, duration: 0.38, to: [778, 756], ease: 'out', arc: -0.14 },
        { type: 'style', at: 0.34, kind: 'pointing-hand' },
        { type: 'click', at: 0.42 },
      ],
    }),
  };

  // --- 2. Megha Act 2–3: Port grab -> closed-hand wire drag -> Tools -> Inpaint ---
  const TRACK_MEGHA_A23 = editableTrack('text-to-poster', 3.08, {
    profile: 'desktop',
    duration: 3.84,
    start: [840, 720],
    kind: 'color-arrow',
    color: COLLAB_COLORS.megha,
    size: 102,
    physics: { tilt: 0.011, maxAngle: 24, damping: 0.42, hz: 2.4 },
    actions: [
      { type: 'move', at: 0.04, duration: 0.34, to: [913, 501], ease: 'out', arc: 0.14 },
      { type: 'style', at: 0.34, kind: 'open-hand' },
      { type: 'drag', at: 0.42, duration: 0.88, to: [1904, 418], ease: [0.66, 0, 0.32, 1], arc: -0.10, kind: 'closed-hand' },
      { type: 'style', at: 1.30, kind: 'open-hand' },
      { type: 'style', at: 1.40, kind: 'color-arrow' },
      { type: 'move', at: 1.40, duration: 0.72, to: [2722, -124], ease: [0.22, 1, 0.36, 1], arc: -0.15 },
      { type: 'style', at: 2.08, kind: 'pointing-hand' },
      { type: 'click', at: 2.28 },
      { type: 'style', at: 2.42, kind: 'color-arrow' },
      { type: 'move', at: 2.42, duration: 0.62, to: [2805, 316], ease: [0.65, 0, 0.35, 1], arc: 0.16 },
      { type: 'style', at: 2.94, kind: 'pointing-hand' },
      { type: 'click', at: 3.08 },
    ],
  });

  // --- 3. Orpheas Act 2: Graceful curved hover sweep across Text 1 heading ---
  const TRACK_ORPHEAS_A2 = {
    t0: 1.90,
    sample: compileCursor({
      profile: 'world',
      duration: 1.15,
      start: [250, 95],
      kind: 'color-arrow',
      color: COLLAB_COLORS.orpheas,
      size: 120,
      physics: { tilt: 0.015, maxAngle: 22, damping: 0.44, hz: 2.4 },
      actions: [
        { type: 'move', at: 0.00, duration: 0.32, to: [322, 162], ease: 'out', arc: 0.14 },
        { type: 'move', at: 0.34, duration: 0.38, to: [560, 196], ease: [0.65, 0, 0.35, 1], arc: -0.10 },
        { type: 'move', at: 0.72, duration: 0.38, to: [760, 270], ease: 'in', arc: 0.08 },
      ],
    }),
  };

  // --- 4. Orpheas Act 4: Macro close-up arc + spring click Submit #2 ---
  const TRACK_ORPHEAS_B1 = {
    t0: 11.42,
    sample: compileCursor({
      profile: 'recreation',
      duration: 0.72,
      start: [965, 865],
      kind: 'color-arrow',
      color: COLLAB_COLORS.orpheas,
      size: 158,
      physics: { tilt: 0.016, maxAngle: 24, damping: 0.48, hz: 2.5 },
      actions: [
        { type: 'move', at: 0.03, duration: 0.29, to: [865, 748], ease: 'out', arc: -0.15 },
        { type: 'style', at: 0.28, kind: 'pointing-hand' },
        { type: 'click', at: 0.34 },
      ],
    }),
  };

  // --- 5. Orpheas Act 4–5: Port grab -> wire drag -> Tools -> Split layers 2 ---
  const TRACK_ORPHEAS_B2 = editableTrack('prompt-to-luck', 13.05, {
    profile: 'desktop',
    duration: 3.45,
    start: [1200, 610],
    kind: 'color-arrow',
    color: COLLAB_COLORS.orpheas,
    size: 116,
    physics: { tilt: 0.012, maxAngle: 24, damping: 0.44, hz: 2.4 },
    actions: [
      { type: 'move', at: 0.00, duration: 0.33, to: [1009, 411], ease: 'out', arc: -0.14 },
      { type: 'style', at: 0.30, kind: 'open-hand' },
      { type: 'drag', at: 0.37, duration: 0.94, to: [1535, 399], ease: [0.66, 0, 0.32, 1], arc: -0.12, kind: 'closed-hand' },
      { type: 'style', at: 1.31, kind: 'open-hand' },
      { type: 'style', at: 1.46, kind: 'color-arrow' },
      { type: 'move', at: 1.48, duration: 0.49, to: [2095, 42], ease: [0.22, 1, 0.36, 1], arc: -0.15 },
      { type: 'style', at: 1.92, kind: 'pointing-hand' },
      { type: 'click', at: 1.97 },
      { type: 'style', at: 2.22, kind: 'color-arrow' },
      { type: 'move', at: 2.25, duration: 0.35, to: [2290, 380], ease: [0.65, 0, 0.35, 1], arc: 0.14 },
      { type: 'move', at: 2.61, duration: 0.36, to: [2420, 565], ease: 'out', arc: -0.12 },
      { type: 'style', at: 2.94, kind: 'pointing-hand' },
      { type: 'click', at: 3.19 },
    ],
  });

  // --- 6. Dhairya Act 6: Luck port grab -> wire drag -> Add Block -> Layer Editor ---
  const TRACK_DHAIRYA_B = editableTrack('luck-to-editor', 17.85, {
    profile: 'desktop',
    duration: 1.42,
    start: [3960, 580],
    kind: 'color-arrow',
    color: COLLAB_COLORS.dhairya,
    size: 122,
    physics: { tilt: 0.013, maxAngle: 24, damping: 0.42, hz: 2.5 },
    actions: [
      { type: 'move', at: 0.00, duration: 0.17, to: [3866, 400], ease: 'out', arc: 0.12 },
      { type: 'style', at: 0.13, kind: 'open-hand' },
      { type: 'drag', at: 0.17, duration: 0.32, to: [4120, 66], ease: 'out', arc: -0.15, kind: 'closed-hand' },
      { type: 'style', at: 0.49, kind: 'open-hand' },
      { type: 'style', at: 0.56, kind: 'pointing-hand' },
      { type: 'move', at: 0.52, duration: 0.24, to: [4180, 68], ease: 'out', arc: 0.08 },
      { type: 'click', at: 1.21 },
    ],
  });

  // --- 7. Maxim Act 7: Hero2 port grab -> dual-wire drag into Layer Editor -> enter edit mode ---
  const TRACK_MAXIM_B1 = editableTrack('poster-to-editor', 20.85, {
    profile: 'desktop',
    duration: 3.50,
    start: [4280, -760],
    kind: 'color-arrow',
    color: COLLAB_COLORS.maxim,
    size: 112,
    physics: { tilt: 0.011, maxAngle: 24, damping: 0.42, hz: 2.4 },
    actions: [
      { type: 'move', at: 0.00, duration: 0.67, to: [3910, -682], ease: 'out', arc: -0.14 },
      { type: 'style', at: 0.62, kind: 'open-hand' },
      { type: 'drag', at: 0.75, duration: 0.56, to: [4480, -32], ease: [0.66, 0, 0.32, 1], arc: 0.14, kind: 'closed-hand' },
      { type: 'style', at: 1.31, kind: 'open-hand' },
      { type: 'style', at: 1.42, kind: 'color-arrow' },
      { type: 'move', at: 1.50, duration: 0.96, to: [5340, 155], ease: [0.65, 0, 0.35, 1], arc: 0.14 },
      { type: 'style', at: 2.42, kind: 'pointing-hand' },
      { type: 'click', at: 2.86 },
      { type: 'style', at: 3.00, kind: 'color-arrow' },
      { type: 'move', at: 3.00, duration: 0.45, to: [5860, 110], ease: 'out', arc: -0.08 },
    ],
  });

  // --- 8. Maxim Act 8a (24.30 -> 27.86s, Screen Coords): Inspector select -> Corner handle resize! ---
  const TRACK_MAXIM_B2_RESIZE = editableTrack('resize-poster', 24.30, {
    profile: 'recreation',
    duration: 3.60,
    start: [1200, 665],
    kind: 'color-arrow',
    color: COLLAB_COLORS.maxim,
    size: 112,
    physics: { tilt: 0.013, maxAngle: 24, damping: 0.50, hz: 2.4 },
    actions: [
      { type: 'move', at: 0.00, duration: 0.72, to: [1410, 795], ease: [0.65, 0, 0.35, 1], arc: 0.14 },
      { type: 'style', at: 0.68, kind: 'pointing-hand' },
      { type: 'click', at: 1.14 },
      { type: 'style', at: 1.30, kind: 'color-arrow' },
      { type: 'move', at: 1.35, duration: 0.87, to: BR_HANDLE_START, ease: [0.65, 0, 0.35, 1], arc: 0.16 },
      { type: 'style', at: 2.16, kind: 'frame-bottom-right-both' },
      { type: 'drag', at: 2.56, duration: 0.98, to: BR_HANDLE_END, ease: [0.65, 0, 0.35, 1], arc: 0.0, kind: 'frame-bottom-right-both' },
    ],
  });

  // --- 9. Maxim Act 8b (27.86 -> 29.90s, Screen Coords): CursorSway Desktop Drag of Luck + Soft Exit to [×]! ---
  const SWAY_MAXIM_B2_DRAG = { t0: 27.86 };
  function updateLuckDrag() {
    SWAY_MAXIM_B2_DRAG.motion = compileSway([
      // Approach Luck grab center (27.86 -> 28.20s)
      { duration: 0.34, from: BR_HANDLE_END, to: LUCK_GRAB_SCR, bend: [665, 648], drag: false },
      // Grab & drag Luck down beneath athlete with 2.7% anticipation pullback, 0.046s lag, tilt & landing bounce! (28.20 -> 28.94s)
      { duration: 0.74, from: LUCK_GRAB_SCR, to: LUCK_DROP_SCR, bend: [462, 748], drag: true },
      // Soft exitSway (0.38x) sweep up to [×] close button (28.94 -> 29.62s)
      { duration: 0.68, from: LUCK_DROP_SCR, to: CLOSE_BTN_SCR, bend: [245, 560], drag: false, sway: desktopDrag.exitSway },
      // Settle at [×] button for click & exit (29.62 -> 29.96s)
      { duration: 0.34, from: CLOSE_BTN_SCR, to: CLOSE_BTN_SCR, drag: false, sway: 0 },
    ], LUCK_GRAB_SCR, adjustmentModel.swayOptions({
      tiltGain: 0.015,
      maxAngle: 26,
      documentSway: 0.55,
      landingAmount: 0.065,
    }, adjustments));
  }
  editableTracks.set('move-luck', updateLuckDrag);
  updateLuckDrag();

  // =========================================================
  // RENDERER FOR CURSOR-MOTION-LIBRARY GLYPH + COLLAB NAME PILL
  // =========================================================
  function updateCollabCursor(glyph, pillEl, spec, t) {
    if (!spec || spec.opacity <= 0.005) {
      glyph.update({ x: 0, y: 0, visible: false }, t);
      glyph.element.style.opacity = '0';
      pillEl.style.opacity = '0';
      return;
    }

    const op = clamp(spec.opacity, 0, 1);
    const sz = spec.size || 104;
    const sc = spec.scale ?? 1;
    const ang = spec.angle || 0;

    // Drive authentic Apple Sequoia / CursorGlyphs SVG cursor!
    glyph.update({
      x: spec.sx,
      y: spec.sy,
      kind: spec.kind || 'color-arrow',
      size: sz,
      angle: ang,
      scale: sc,
      color: spec.color,
      visible: true,
    }, t);
    glyph.element.style.opacity = op.toFixed(3);

    // Float FLORA collaborator pill cleanly beside cursor with subtle angle follow-through
    const pillScale = clamp((sz / 88) * (0.94 + 0.06 * sc), 0.78, 1.85);
    const pillAngle = clamp(ang * 0.16, -4.5, 4.5);
    pillEl.style.opacity = op.toFixed(3);
    pillEl.style.transform = `translate3d(${spec.sx.toFixed(1)}px, ${spec.sy.toFixed(1)}px, 0) rotate(${pillAngle.toFixed(2)}deg) scale(${pillScale.toFixed(3)})`;
    pillEl.style.transformOrigin = '0 0';
  }

  // =========================================================
  // INFINITE DOT-GRID RENDERER
  // =========================================================
  function renderDotGrid(cam, alpha = 1) {
    dotCtx.clearRect(0, 0, STAGE_W, STAGE_H);
    if (alpha <= 0.001) return;

    const worldStep = 46.5;
    let screenStep = worldStep * cam.zoom;
    while (screenStep < 32) screenStep *= 2;
    while (screenStep > 72) screenStep *= 0.5;

    const originX = (STAGE_W * 0.5 - cam.cx * cam.zoom);
    const originY = (STAGE_H * 0.5 - cam.cy * cam.zoom);
    const startX = ((originX % screenStep) + screenStep) % screenStep;
    const startY = ((originY % screenStep) + screenStep) % screenStep;

    const r = clamp(2.15 * Math.pow(screenStep / 46.5, 0.35), 1.6, 2.7);
    dotCtx.fillStyle = `rgba(92, 92, 92, ${(0.72 * alpha).toFixed(3)})`;
    dotCtx.beginPath();
    for (let y = startY; y < STAGE_H + screenStep; y += screenStep) {
      for (let x = startX; x < STAGE_W + screenStep; x += screenStep) {
        dotCtx.moveTo(x + r, y);
        dotCtx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    dotCtx.fill();
  }

  // =========================================================
  // SVG CUBIC BEZIER WIRES WITH TRAVELLING SPECULAR GLINT
  // =========================================================
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function renderWires(wires) {
    while (elWiresGroup.firstChild) elWiresGroup.removeChild(elWiresGroup.firstChild);
    for (let i = 0; i < wires.length; i++) {
      const w = wires[i];
      if (!w || w.opacity <= 0.005) continue;
      const dx = Math.abs(w.x2 - w.x1);
      const bend = Math.max(120, dx * (w.bendFactor || 0.48));
      const c1x = w.x1 + bend;
      const c1y = w.y1 + (w.c1yOff || 0);
      const c2x = w.x2 - bend;
      const c2y = w.y2 + (w.c2yOff || 0);
      const d = `M ${w.x1.toFixed(1)} ${w.y1.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${w.x2.toFixed(1)} ${w.y2.toFixed(1)}`;

      const basePath = document.createElementNS(SVG_NS, 'path');
      basePath.setAttribute('d', d);
      if (w.clipId) basePath.dataset.floraClip = w.clipId;
      basePath.setAttribute('fill', 'none');
      basePath.setAttribute('stroke', `rgba(175, 175, 175, ${(0.44 * w.opacity).toFixed(3)})`);
      basePath.setAttribute('stroke-width', String(w.strokeWidth || 2.6));
      basePath.setAttribute('stroke-linecap', 'round');
      elWiresGroup.appendChild(basePath);

      if (w.glint !== false) {
        const approxLen = Math.hypot(w.x2 - w.x1, w.y2 - w.y1) * 1.18;
        const segLen = Math.max(95, approxLen * 0.16);
        const phase = ((w.glintPhase || 0) % 1 + 1) % 1;
        const offset = approxLen * (1 - phase * 1.25) + segLen * 0.5;

        const glintPath = document.createElementNS(SVG_NS, 'path');
        glintPath.setAttribute('d', d);
        glintPath.setAttribute('fill', 'none');
        glintPath.setAttribute('stroke', `rgba(255, 255, 255, ${(0.88 * w.opacity).toFixed(3)})`);
        glintPath.setAttribute('stroke-width', String((w.strokeWidth || 2.6) + 0.9));
        glintPath.setAttribute('stroke-linecap', 'round');
        glintPath.setAttribute('stroke-dasharray', `${segLen.toFixed(1)} ${(approxLen * 2).toFixed(1)}`);
        glintPath.setAttribute('stroke-dashoffset', offset.toFixed(1));
        glintPath.setAttribute('filter', 'url(#wire-glow)');
        elWiresGroup.appendChild(glintPath);
      }
    }
  }

  // =========================================================
  // INPAINT GREEN BRUSH MASK RENDERER (Act 3: 6.90s -> 8.80s)
  // =========================================================
  const INPAINT_PATH = [
    [838, 416], [862, 405], [892, 422], [926, 408], [964, 422], [994, 412],
    [972, 440], [934, 428], [888, 442], [852, 426], [912, 418], [968, 418], [996, 418],
  ];

  const maskBuf = document.createElement('canvas');
  maskBuf.width = 1790;
  maskBuf.height = 850;
  const maskCtx = maskBuf.getContext('2d');

  function renderInpaintMask(progress, maskOpacity, showReticle) {
    inpaintCtx.clearRect(0, 0, 1790, 850);
    if (progress <= 0 || maskOpacity <= 0.005) return;

    const totalSegs = INPAINT_PATH.length - 1;
    const f = clamp(progress, 0, 1) * totalSegs;
    const idx = Math.min(totalSegs - 1, Math.floor(f));
    const sub = f - idx;

    maskCtx.clearRect(0, 0, 1790, 850);
    maskCtx.lineCap = 'round';
    maskCtx.lineJoin = 'round';
    maskCtx.lineWidth = 88;
    maskCtx.strokeStyle = '#6ad458';
    maskCtx.beginPath();
    maskCtx.moveTo(INPAINT_PATH[0][0], INPAINT_PATH[0][1]);
    for (let i = 1; i <= idx; i++) maskCtx.lineTo(INPAINT_PATH[i][0], INPAINT_PATH[i][1]);
    const tipX = lerp(INPAINT_PATH[idx][0], INPAINT_PATH[idx + 1][0], sub);
    const tipY = lerp(INPAINT_PATH[idx][1], INPAINT_PATH[idx + 1][1], sub);
    maskCtx.lineTo(tipX, tipY);
    maskCtx.stroke();

    inpaintCtx.save();
    inpaintCtx.globalAlpha = 0.60 * maskOpacity;
    inpaintCtx.drawImage(maskBuf, 0, 0);

    inpaintCtx.globalCompositeOperation = 'source-atop';
    inpaintCtx.globalAlpha = 0.82 * maskOpacity;
    inpaintCtx.strokeStyle = '#eaffea';
    inpaintCtx.lineWidth = 2.2;
    inpaintCtx.beginPath();
    const step = 62;
    for (let gy = 340; gy <= 520; gy += step) {
      for (let gx = 780; gx <= 1060; gx += step) {
        const s = 6.5;
        inpaintCtx.moveTo(gx - s, gy); inpaintCtx.lineTo(gx + s, gy);
        inpaintCtx.moveTo(gx, gy - s); inpaintCtx.lineTo(gx, gy + s);
      }
    }
    inpaintCtx.stroke();
    inpaintCtx.restore();

    if (showReticle > 0.01) {
      inpaintCtx.save();
      inpaintCtx.globalAlpha = showReticle * maskOpacity;
      inpaintCtx.fillStyle = 'rgba(135, 224, 118, 0.25)';
      inpaintCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      inpaintCtx.lineWidth = 3.2;
      inpaintCtx.beginPath();
      inpaintCtx.arc(tipX, tipY, 44, 0, Math.PI * 2);
      inpaintCtx.fill();
      inpaintCtx.stroke();

      inpaintCtx.lineWidth = 2.6;
      inpaintCtx.beginPath();
      inpaintCtx.moveTo(tipX - 11, tipY); inpaintCtx.lineTo(tipX + 11, tipY);
      inpaintCtx.moveTo(tipX, tipY - 11); inpaintCtx.lineTo(tipX, tipY + 11);
      inpaintCtx.stroke();
      inpaintCtx.restore();
    }
  }

  // =========================================================
  // COPY STRINGS & TYPEWRITER
  // =========================================================
  const PROMPT_1 = 'give me a prompt for a sleek, 16:9, landing page composition.';
  const INPAINT_PROMPT = 'remove text here';
  const PROMPT_2 = 'inspire me with a prompt that visualizes a pixelated "Luck" in flowing cursive.';

  function typeText(str, t, t0, t1, showCaretAfter = false) {
    const u = remap(t, t0, t1);
    const n = Math.floor(u * str.length + 0.0001);
    const txt = str.slice(0, n);
    const caretOn = (t >= t0 && (t <= t1 || showCaretAfter)) && (Math.floor(t * 2.2) % 2 === 0 || t < t1);
    return caretOn ? `${txt}<span class="caret"></span>` : txt;
  }

  // =========================================================
  // MASTER DETERMINISTIC FRAME RENDERER: window.renderAt(t)
  // =========================================================
  function renderAt(rawT) {
    currentTime = clamp(rawT, 0, DURATION);
    const t = sampleSceneTime(currentTime);

    // ---------------------------------------------------------
    // ACT 10: PURE BLACK SERIF END CARDS (31.598s -> 37.371s)
    // ---------------------------------------------------------
    if (t >= cameraModel.end) {
      elEndScreen.style.opacity = '1';
      elEndCard1.style.opacity = t < 34.401 ? '1' : '0';
      elEndCard2.style.opacity = t >= 34.401 ? '1' : '0';
      updateCollabCursor(glyphMegha, elPillMegha, null, t);
      updateCollabCursor(glyphOrpheas, elPillOrpheas, null, t);
      updateCollabCursor(glyphDhairya, elPillDhairya, null, t);
      updateCollabCursor(glyphMaxim, elPillMaxim, null, t);
      elInspectorWrap.style.opacity = '0';
      return;
    }

    elEndScreen.style.opacity = '0';
    elEndCard1.style.opacity = '0';
    elEndCard2.style.opacity = '0';

    const inWorldA = cameraModel.groupAt(t) === 'a';
    elWorldA.style.display = inWorldA ? 'block' : 'none';
    elWorldB.style.display = inWorldA ? 'none' : 'block';

    const cam = sampleCamera(currentTime);
    const { cx, cy, zoom } = cam;

    const tx = STAGE_W * 0.5 - cx * zoom;
    const ty = STAGE_H * 0.5 - cy * zoom;
    elWorld.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${zoom.toFixed(5)})`;

    let dotAlpha = 1;
    if (inWorldA && t > 8.75) dotAlpha = 1 - remap(t, 8.75, 8.95);
    if (!inWorldA && t > 29.85) dotAlpha = 1 - remap(t, 29.85, 30.15);
    renderDotGrid(cam, dotAlpha);

    const wires = [];
    let meghaSpec = null;
    let orpheasSpec = null;
    let dhairyaSpec = null;
    let maximSpec = null;

    if (inWorldA) {
      // =========================================================
      // WORLD A CHOREOGRAPHY (0.00s -> 9.18s)
      // =========================================================
      elInspectorWrap.style.opacity = '0';

      // Sample Megha tracks first so button press & wire drag stay 100% locked to CursorMotion!
      let meghaA1 = null;
      let meghaA23 = null;
      if (t >= 1.12 && t < 1.84) {
        meghaA1 = TRACK_MEGHA_A1.sample(t - TRACK_MEGHA_A1.t0);
        const [sx, sy] = worldToScreen(meghaA1.x, meghaA1.y, cam);
        meghaSpec = {
          sx, sy,
          kind: meghaA1.kind,
          angle: meghaA1.angle,
          scale: meghaA1.scale,
          size: meghaA1.size,
          color: meghaA1.color,
          opacity: remap(t, 1.12, 1.30) * (1 - remap(t, 1.72, 1.84)),
        };
      } else if (currentTime >= 3.08 && currentTime < 6.88 + TRACK_MEGHA_A23.clickDelta) {
        meghaA23 = TRACK_MEGHA_A23.sample(currentTime - TRACK_MEGHA_A23.t0);
        const [sx, sy] = worldToScreen(meghaA23.x, meghaA23.y, cam);
        meghaSpec = {
          sx, sy,
          kind: meghaA23.kind,
          angle: meghaA23.angle,
          scale: meghaA23.scale,
          size: meghaA23.size,
          color: meghaA23.color,
          opacity: remap(currentTime, 3.08, Math.min(3.28, TRACK_MEGHA_A23.start)) *
            (1 - remap(currentTime - TRACK_MEGHA_A23.clickDelta, 6.66, 6.88)),
        };
      }

      if (t >= 1.90 && t < 3.02) {
        const orp = TRACK_ORPHEAS_A2.sample(t - TRACK_ORPHEAS_A2.t0);
        const [sx, sy] = worldToScreen(orp.x, orp.y, cam);
        orpheasSpec = {
          sx, sy,
          kind: orp.kind,
          angle: orp.angle,
          scale: orp.scale,
          size: orp.size,
          color: orp.color,
          opacity: remap(t, 1.90, 2.08) * (1 - remap(t, 2.75, 3.02)),
        };
      }

      // 1. Prompt 1 typing & cross-fade to Generated Text 1
      const toResult = easeInOutCubic(remap(t, 1.74, 1.96));
      elText1PromptView.style.opacity = (1 - toResult).toFixed(3);
      elText1ResultView.style.opacity = toResult.toFixed(3);
      elText1Label.style.opacity = easeOutCubic(remap(t, 1.76, 2.02)).toFixed(3);
      elPortText1Out.style.opacity = easeOutCubic(remap(t, 1.90, 2.20)).toFixed(3);

      elText1PromptTyping.innerHTML = typeText(PROMPT_1, t, 0.12, 1.24, false);
      // Couple button press scale directly to CursorMotion spring click!
      const btn1Scale = meghaA1 ? lerp(1, meghaA1.scale, 0.55) : 1;
      elBtnSubmit1.style.transform = `scale(${btn1Scale.toFixed(3)})`;

      // 2. Athletic Hero Page card reveal
      const heroReveal = easeOutCubic(remap(currentTime - TRACK_MEGHA_A23.releaseDelta, 4.22, 4.65));
      elNodeHero1.style.opacity = heroReveal.toFixed(3);
      elHero1Toolbar.style.opacity = (heroReveal * (1 - remap(t, 8.70, 8.88))).toFixed(3);

      // 3. Bezier wire physically dragged by Megha's CursorMotion curved arc!
      const wireStartX = 913;
      const wireStartY = 501;
      const heroPortX = 1904;
      const heroPortY = 418;
      if (currentTime >= TRACK_MEGHA_A23.start && t < 8.78) {
        const isDragging = currentTime < TRACK_MEGHA_A23.end && meghaA23;
        wires.push({
          clipId: 'text-to-poster',
          x1: wireStartX,
          y1: wireStartY,
          x2: isDragging ? meghaA23.x : heroPortX,
          y2: isDragging ? meghaA23.y : heroPortY,
          opacity: 1 - remap(t, 8.68, 8.78),
          glintPhase: (currentTime - TRACK_MEGHA_A23.start) * 0.55,
          strokeWidth: 2.6,
        });
      }

      // 4. Tools Dropdown #1
      const menuTime = currentTime - TRACK_MEGHA_A23.clickDelta;
      const menuOpen = easeOutCubic(remap(menuTime, 5.40, 5.60));
      const menuClose = easeInCubic(remap(menuTime, 6.64, 6.84));
      elToolsMenu1.style.opacity = (menuOpen * (1 - menuClose)).toFixed(3);
      elToolsMenu1.style.transform = `translateY(${((1 - menuOpen) * -14).toFixed(1)}px) scale(${(0.95 + 0.05 * menuOpen).toFixed(3)})`;
      elHero1ToolsBtn.classList.toggle('active', menuTime >= 5.34 && menuTime < 6.84);
      elTd1Inpaint.classList.toggle('highlighted', menuTime >= 5.95 && menuTime < 6.84);
      elTd1Inpaint.classList.toggle('checked', menuTime >= 6.18 && menuTime < 6.84);

      // 5. Inpaint Bottom Bar & Brush Strokes & Shimmer Sweep
      const barIn = easeOutCubic(remap(menuTime, 6.72, 6.96));
      const barOut = easeInCubic(remap(t, 8.68, 8.86));
      elHero1InpaintBar.style.opacity = (barIn * (1 - barOut)).toFixed(3);
      elHero1InpaintBar.style.transform = `translateY(${((1 - barIn) * 28).toFixed(1)}px)`;

      elHero1InpaintText.innerHTML = t >= 7.42
        ? typeText(INPAINT_PROMPT, t, 7.45, 8.08, t < 8.32)
        : '';
      elBtnSubmitInpaint.style.transform = `scale(${clickDip(t, 8.20, 0.16).toFixed(3)})`;

      const paintProg = easeInOutCubic(remap(t, 6.92, 7.44));
      const maskFade = 1 - remap(t, 8.68, 8.82);
      const reticleVis = remap(t, 6.90, 7.00) * (1 - remap(t, 7.44, 7.56)) + remap(t, 7.95, 8.05) * (1 - remap(t, 8.68, 8.80)) * 0.85;
      renderInpaintMask(paintProg, maskFade, clamp(reticleVis, 0, 1));

      const dimIn = easeOutCubic(remap(t, 8.24, 8.42));
      const dimOut = easeInOutCubic(remap(t, 8.70, 8.86));
      elHero1Dim.style.opacity = (dimIn * (1 - dimOut)).toFixed(3);

      const shimU = remap(t, 8.38, 8.84);
      if (shimU > 0 && shimU < 1) {
        elHero1Shimmer.style.opacity = (Math.sin(shimU * Math.PI) * 0.96).toFixed(3);
        elHero1Shimmer.style.left = `${lerp(-920, 1480, easeInOutCubic(shimU)).toFixed(1)}px`;
      } else {
        elHero1Shimmer.style.opacity = '0';
      }

      const cleanMix = easeInOutCubic(remap(t, 8.68, 8.84));
      elHero1ImgClean.style.opacity = cleanMix.toFixed(3);
      elHero1ImgObj.style.opacity = (1 - cleanMix * 0.98).toFixed(3);

      const borderFade = 1 - remap(t, 8.72, 8.92);
      const heroFrame = $('hero1-frame');
      heroFrame.style.borderRadius = `${(36 * borderFade).toFixed(1)}px`;
      heroFrame.style.borderColor = `rgba(196, 240, 255, ${(0.88 * borderFade).toFixed(3)})`;

    } else {
      // =========================================================
      // WORLD B CHOREOGRAPHY (9.18s -> 31.598s)
      // =========================================================

      // Pre-sample World B CursorMotion & CursorSway states so wires, resize box,
      // and dragged Luck layer stay physically coupled to the library!
      let orpB1 = null;
      let orpB2 = null;
      if (t >= 11.42 && t < 12.12) {
        orpB1 = TRACK_ORPHEAS_B1.sample(t - TRACK_ORPHEAS_B1.t0);
        const [sx, sy] = worldToScreen(orpB1.x, orpB1.y, cam);
        orpheasSpec = {
          sx, sy,
          kind: orpB1.kind,
          angle: orpB1.angle,
          scale: orpB1.scale,
          size: orpB1.size,
          color: orpB1.color,
          opacity: remap(t, 11.42, 11.58) * (1 - remap(t, 11.98, 12.12)),
        };
      } else if (currentTime >= 13.05 && currentTime < 16.48 + TRACK_ORPHEAS_B2.clickDelta) {
        orpB2 = TRACK_ORPHEAS_B2.sample(currentTime - TRACK_ORPHEAS_B2.t0);
        const [sx, sy] = worldToScreen(orpB2.x, orpB2.y, cam);
        const dynSize = lerp(112, 134, remap(currentTime - TRACK_ORPHEAS_B2.clickDelta, 15.35, 15.65));
        orpheasSpec = {
          sx, sy,
          kind: orpB2.kind,
          angle: orpB2.angle,
          scale: orpB2.scale,
          size: dynSize,
          color: orpB2.color,
          opacity: remap(currentTime, 13.05, Math.min(13.22, TRACK_ORPHEAS_B2.start)) *
            (1 - remap(currentTime - TRACK_ORPHEAS_B2.clickDelta, 16.36, 16.48)),
        };
      }

      let dhairyaB = null;
      if (currentTime >= 17.85 && currentTime < 19.24 + TRACK_DHAIRYA_B.clickDelta) {
        dhairyaB = TRACK_DHAIRYA_B.sample(currentTime - TRACK_DHAIRYA_B.t0);
        const [sx, sy] = worldToScreen(dhairyaB.x, dhairyaB.y, cam);
        dhairyaSpec = {
          sx, sy,
          kind: dhairyaB.kind,
          angle: dhairyaB.angle,
          scale: dhairyaB.scale,
          size: dhairyaB.size,
          color: dhairyaB.color,
          opacity: remap(currentTime, 17.85, TRACK_DHAIRYA_B.start) *
            (1 - remap(currentTime - TRACK_DHAIRYA_B.clickDelta, 19.14, 19.24)),
        };
      }

      let maximB1 = null;
      let maximB2Resize = null;
      let maximSway = null;

      if (currentTime >= 20.85 && currentTime < 24.30) {
        maximB1 = TRACK_MAXIM_B1.sample(currentTime - TRACK_MAXIM_B1.t0);
        const [sx, sy] = worldToScreen(maximB1.x, maximB1.y, cam);
        maximSpec = {
          sx, sy,
          kind: maximB1.kind,
          angle: maximB1.angle,
          scale: maximB1.scale,
          size: maximB1.size,
          color: maximB1.color,
          opacity: remap(currentTime, 20.85, Math.min(21.08, TRACK_MAXIM_B1.start)),
        };
      } else if (t >= 24.30 && t < 27.86) {
        maximB2Resize = TRACK_MAXIM_B2_RESIZE.sample(t - TRACK_MAXIM_B2_RESIZE.t0);
        const [sx, sy] = projectEditCursor(maximB2Resize.x, maximB2Resize.y, t, cam, remap(t, 25.65, 26.46));
        maximSpec = {
          sx, sy,
          kind: maximB2Resize.kind,
          // Keep diagonal resize icon upright when gripping the corner handle
          angle: maximB2Resize.kind === 'frame-bottom-right-both' ? maximB2Resize.angle * 0.25 : maximB2Resize.angle,
          scale: maximB2Resize.scale,
          size: maximB2Resize.kind === 'frame-bottom-right-both' ? 88 : maximB2Resize.size,
          color: maximB2Resize.color,
          opacity: 1,
        };
      } else if (t >= 27.86 && t < 29.88) {
        maximSway = SWAY_MAXIM_B2_DRAG.motion.at(t - SWAY_MAXIM_B2_DRAG.t0);
        let swayKind = 'color-arrow';
        if (maximSway.grabbing) swayKind = 'closed-hand';
        else if (t < 28.20 || t < 29.06) swayKind = 'open-hand';
        else if (t >= 29.50) swayKind = 'pointing-hand';

        const closeClick = clickDip(t, 29.64, 0.16);
        const [sx, sy] = projectEditCursor(...maximSway.cursor, t, cam);
        maximSpec = {
          sx, sy,
          kind: swayKind,
          angle: maximSway.cursorAngle,
          scale: maximSway.cursorScale * closeClick,
          size: 112,
          color: COLLAB_COLORS.maxim,
          opacity: 1 - remap(t, 29.70, 29.88),
        };
      }

      // --- ACT 4: Text 2 ("Luck" prompt -> submit -> skeleton -> generated prompt) ---
      const inTyping = t < 12.02;
      const inSkel = t >= 12.02 && t < 12.76;
      const inRes = t >= 12.76;

      elText2PromptView.style.opacity = inTyping ? '1' : '0';
      elText2SkelView.style.opacity = inSkel ? '1' : '0';
      elText2ResultView.style.opacity = inRes ? easeOutCubic(remap(t, 12.76, 12.96)).toFixed(3) : '0';
      elPortText2Out.style.opacity = easeOutCubic(remap(t, 12.82, 13.08)).toFixed(3);

      if (inTyping) {
        elText2Typing.innerHTML = typeText(PROMPT_2, t, 9.24, 10.62, true);
        const btn2Scale = orpB1 ? lerp(1, orpB1.scale, 0.55) : 1;
        elBtnSubmit2.style.transform = `scale(${btn2Scale.toFixed(3)})`;
      }
      if (inSkel) {
        const pulse = 0.78 + 0.22 * Math.sin((t - 12.02) * 8.5);
        elSkel1.style.opacity = pulse.toFixed(3);
        elSkel2.style.opacity = (0.72 + 0.28 * Math.sin((t - 12.02) * 8.5 - 1.1)).toFixed(3);
      }

      // --- ACT 5: Pixelated Type Design -> Tools -> Split Layers 2 ---
      const luckRevealTime = currentTime - TRACK_ORPHEAS_B2.releaseDelta;
      const luckMenuTime = currentTime - TRACK_ORPHEAS_B2.clickDelta;
      const luckCardIn = easeOutCubic(remap(luckRevealTime, 14.32, 14.68));
      elNodeLuckBg.style.opacity = luckCardIn.toFixed(3);

      const skyIn = easeOutCubic(remap(luckRevealTime, 14.78, 15.22));
      elLuckSkyFill.style.opacity = skyIn.toFixed(3);

      const bgLuckOut = easeInOutCubic(remap(luckMenuTime, 16.44, 16.82));
      elLuckBgArt.style.opacity = (skyIn * (1 - bgLuckOut)).toFixed(3);
      elLuckBgArt.style.filter = bgLuckOut > 0.01 ? `blur(${(bgLuckOut * 3.5).toFixed(1)}px) brightness(${(1 - bgLuckOut * 0.2).toFixed(2)})` : 'none';
      elLuckBgLabelText.textContent = luckMenuTime >= 16.82 ? 'Type Background Split' : 'Pixelated Type Design';

      const lTbVis = easeOutCubic(remap(luckRevealTime, 14.68, 14.95)) * (1 - remap(luckMenuTime, 16.38, 16.48));
      elLuckToolbar.style.opacity = lTbVis.toFixed(3);

      const m2Open = easeOutCubic(remap(luckMenuTime, 15.02, 15.24));
      const m2Close = remap(luckMenuTime, 16.38, 16.46);
      elToolsMenu2.style.opacity = (m2Open * (1 - m2Close)).toFixed(3);
      elToolsMenu2.style.transform = `translateY(${((1 - m2Open) * -12).toFixed(1)}px)`;
      elTd2Split.classList.toggle('highlighted', luckMenuTime >= 15.92 && luckMenuTime < 16.46);
      elSplitNum2.classList.toggle('active', luckMenuTime >= 16.00 && luckMenuTime < 16.46);

      const splitSlide = easeOutQuart(remap(luckMenuTime, 16.82, 17.34));
      const fgLeft = lerp(1580, 2760, splitSlide);
      elNodeLuckFg.style.left = `${fgLeft.toFixed(1)}px`;
      elNodeLuckFg.style.opacity = remap(luckMenuTime, 16.82, 16.96).toFixed(3);

      // Wire 1: Text 2 port -> Orpheas CursorMotion drag -> Luck card port
      if (currentTime >= TRACK_ORPHEAS_B2.start && t < 18.80) {
        const isDragging = currentTime < TRACK_ORPHEAS_B2.end && orpB2;
        wires.push({
          clipId: 'prompt-to-luck',
          x1: 1009,
          y1: 411,
          x2: isDragging ? orpB2.x : 1535,
          y2: isDragging ? orpB2.y : 399,
          opacity: 1,
          glintPhase: (currentTime - TRACK_ORPHEAS_B2.start) * 0.5,
          strokeWidth: 2.4,
        });
      }

      // Wire 2: Split connection between Type Background Split -> Pixelated Type Design
      if (luckMenuTime >= 16.86 && t < 20.50) {
        wires.push({
          x1: 2640,
          y1: 400,
          x2: fgLeft,
          y2: 400,
          opacity: remap(luckMenuTime, 16.86, 17.10),
          glint: false,
          strokeWidth: 2.2,
          bendFactor: 0.3,
        });
      }

      // --- ACT 6: Dhairya drags wire from Luck FG port -> Add Block -> Layer Editor ---
      const luckOutX = 3866;
      const luckOutY = 400;
      const abTargetX = 4120;
      const abTargetY = 66;
      const leLeftX = 4480;
      const leMidY = -32;

      const addClickTime = currentTime - TRACK_DHAIRYA_B.clickDelta;
      const abOpen = easeOutCubic(remap(currentTime - TRACK_DHAIRYA_B.releaseDelta, 18.28, 18.46));
      const abClose = remap(addClickTime, 19.16, 19.22);
      elAddBlockMenu.style.opacity = (abOpen * (1 - abClose)).toFixed(3);
      elAddBlockMenu.style.transform = `scale(${(0.94 + 0.06 * abOpen).toFixed(3)})`;
      elAbLayerEditor.classList.toggle('highlighted', currentTime >= TRACK_DHAIRYA_B.end + 0.18);

      // Wire 3: Luck FG -> Dhairya CursorMotion drag -> Add Block -> Layer Editor
      if (currentTime >= TRACK_DHAIRYA_B.start && t < 29.85) {
        let x2, y2;
        if (currentTime < TRACK_DHAIRYA_B.end && dhairyaB) {
          x2 = dhairyaB.x;
          y2 = dhairyaB.y;
        } else if (addClickTime < 19.20) {
          x2 = abTargetX;
          y2 = abTargetY;
        } else {
          x2 = leLeftX;
          y2 = leMidY;
        }
        wires.push({
          clipId: 'luck-to-editor',
          x1: luckOutX,
          y1: luckOutY,
          x2,
          y2,
          opacity: 1 - remap(t, 29.70, 29.85),
          glintPhase: (currentTime - TRACK_DHAIRYA_B.start) * 0.48,
          strokeWidth: 2.6,
          bendFactor: 0.45,
        });
      }

      // --- ACT 6–9: Layer Editor Node & Clean Hero2 Ref Node ---
      elNodeLe.style.opacity = easeOutCubic(remap(addClickTime, 19.18, 19.34)).toFixed(3);
      elNodeHero2.style.opacity = (easeOutCubic(remap(t, 20.75, 21.15)) * (1 - remap(t, 24.10, 24.40))).toFixed(3);

      // Wire 4: Athletic Hero Page #2 port -> Maxim CursorMotion drag -> Layer Editor
      const h2PortX = 3910;
      const h2PortY = -682;
      if (currentTime >= TRACK_MAXIM_B1.start && t < 29.85) {
        const isDragging = currentTime < TRACK_MAXIM_B1.end && maximB1;
        wires.push({
          clipId: 'poster-to-editor',
          x1: h2PortX,
          y1: h2PortY,
          x2: isDragging ? maximB1.x : leLeftX,
          y2: isDragging ? maximB1.y : leMidY,
          opacity: 1 - remap(t, 29.70, 29.85),
          glintPhase: (currentTime - TRACK_MAXIM_B1.start) * 0.45 + 0.35,
          strokeWidth: 2.6,
          bendFactor: 0.44,
        });
      }

      const leTbVis = easeOutCubic(remap(t, 20.15, 20.55)) * (1 - remap(t, 29.74, 29.92));
      elLeToolbar.style.opacity = leTbVis.toFixed(3);
      const enterEditTime = currentTime < 24.65 + Math.max(0, TRACK_MAXIM_B1.clickDelta)
        ? currentTime - TRACK_MAXIM_B1.clickDelta : t;
      const editModeU = easeInOutCubic(remap(enterEditTime, 23.95, 24.42)) * (1 - easeInOutCubic(remap(t, 29.72, 29.96)));
      elLeToolbar.style.left = `${lerp(690, 560, editModeU).toFixed(1)}px`;

      const inEditMode = enterEditTime >= 24.02 && t < 29.74;
      elLeIcoLayers.style.display = inEditMode ? 'none' : 'block';
      elLeIcoClose.style.display = inEditMode ? 'block' : 'none';

      elLeHeroImg.style.opacity = easeOutCubic(remap(currentTime - TRACK_MAXIM_B1.releaseDelta, 22.18, 22.28)).toFixed(3);
      elLeDimOverlay.style.opacity = editModeU.toFixed(3);
      elLeSelectBox.style.opacity = editModeU.toFixed(3);

      const leBorderKeep = 1 - remap(t, 29.88, 30.15);
      const leCard = $('le-card');
      leCard.style.borderRadius = `${(28 * leBorderKeep).toFixed(1)}px`;
      leCard.style.borderColor = `rgba(255, 255, 255, ${(0.12 * leBorderKeep).toFixed(3)})`;

      // --- ACT 8: Editable Luck Scale (CursorMotion) + Drag Lag/Tilt/Bounce (CursorSway!) ---
      let luckScale = 1.0;
      let luckDx = 0;
      let luckDy = 0;
      let luckRot = 0;
      let luckBounce = 1.0;

      if (t >= 26.86 && t < 27.86 && maximB2Resize) {
        // Locked 1:1 to Maxim's Apple diagonal resize cursor position!
        luckScale = clamp((maximB2Resize.x - LE_CENTER_SCR[0]) / (LE_HALF_W * EDIT_CAM.zoom), 0.455, 1.0);
      } else if (t >= 27.86) {
        luckScale = 0.455;
        if (maximSway) {
          // Physically driven by CursorSway document follow-through (0.046s lag, 240Hz sway tilt & landing bounce)!
          const docPos = maximSway.document.pos;
          luckDx = (docPos[0] - LUCK_GRAB_SCR[0]) / EDIT_CAM.zoom;
          luckDy = (docPos[1] - LUCK_GRAB_SCR[1]) / EDIT_CAM.zoom;
          luckRot = maximSway.document.rot * 0.42;
          luckBounce = maximSway.document.scale;
        } else {
          // Final settled position after 29.88s (Hero Reveal)
          luckDx = -48;
          luckDy = 196;
        }
      }

      const finalScale = luckScale * luckBounce;
      elLeLuckLayer.style.transform = `translate(calc(-50% + ${luckDx.toFixed(1)}px), calc(-50% + ${luckDy.toFixed(1)}px)) rotate(${luckRot.toFixed(2)}deg) scale(${finalScale.toFixed(4)})`;

      // Keep selection box stroke & handles crisp at any scale
      const invS = 1 / finalScale;
      elLeSelectBox.style.borderWidth = `${(2.8 * invS).toFixed(2)}px`;
      const handles = elLeSelectBox.querySelectorAll('.sel-handle');
      const hSize = (15 * invS).toFixed(2);
      const hOff = (-8 * invS).toFixed(2);
      for (const h of handles) {
        h.style.width = `${hSize}px`;
        h.style.height = `${hSize}px`;
        if (h.classList.contains('tl')) { h.style.left = `${hOff}px`; h.style.top = `${hOff}px`; }
        if (h.classList.contains('tr')) { h.style.right = `${hOff}px`; h.style.top = `${hOff}px`; }
        if (h.classList.contains('bl')) { h.style.left = `${hOff}px`; h.style.bottom = `${hOff}px`; }
        if (h.classList.contains('br')) { h.style.right = `${hOff}px`; h.style.bottom = `${hOff}px`; }
      }

      // Right Inspector Panel slide-in, scroll-up, and fade-out
      elInspectorWrap.style.opacity = editModeU.toFixed(3);
      elInspectorWrap.style.transform = `translate3d(${((1 - editModeU) * 44).toFixed(1)}px, 0, 0)`;

      const inspScrollU = easeInOutCubic(remap(t, inspectorScroll.start, inspectorScroll.start + inspectorScroll.duration));
      const scrollDistance = adjustments[inspectorScroll.id]?.scrollDistance ?? inspectorScroll.fields.scrollDistance.value;
      elInspectorScroll.style.top = `${lerp(52, 52 - scrollDistance, inspScrollU).toFixed(1)}px`;
      elInspLayerLuck.classList.toggle('selected', t >= 25.20);
    }

    // Apply all 4 Cursor-Motion-Library SVG pointers + FLORA collaborator name pills
    updateCollabCursor(glyphMegha, elPillMegha, meghaSpec, t);
    updateCollabCursor(glyphOrpheas, elPillOrpheas, orpheasSpec, t);
    updateCollabCursor(glyphDhairya, elPillDhairya, dhairyaSpec, t);
    updateCollabCursor(glyphMaxim, elPillMaxim, maximSpec, t);

    renderWires(wires);
  }

  window.DURATION = DURATION;
  window.renderAt = renderAt;

  // =========================================================
  // RESPONSIVE FIT + INTERACTIVE PREVIEW PLAYER HUD
  // =========================================================
  const params = new URLSearchParams(window.location.search);
  const isCapture = params.get('capture') === '1';

  function fitStage() {
    if (isCapture) {
      elStage.style.transform = 'none';
      return;
    }
    const vw = $('viewport').clientWidth;
    const vh = $('viewport').clientHeight;
    const s = Math.min(vw / STAGE_W, vh / STAGE_H);
    elStage.style.transform = `scale(${s.toFixed(5)})`;
  }

  if (isCapture) document.body.classList.add('capture-mode');

  window.addEventListener('resize', fitStage);
  fitStage();

  async function initReady() {
    const imgs = Array.from(document.querySelectorAll('img'));
    await Promise.all(imgs.map((img) => (
      img.complete && img.naturalWidth > 0
        ? Promise.resolve()
        : new Promise((res) => { img.onload = res; img.onerror = res; })
    )));
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    renderAt(currentTime);
    window.animationReady = true;
  }
  initReady();

  if (!isCapture) {
    const btnPlay = $('hud-play');
    const btnPrev = $('hud-prev');
    const btnNext = $('hud-next');
    const scrub = $('hud-scrub');
    const lblTime = $('hud-time');
    const lblAct = $('hud-act');
    const btnMute = $('hud-mute');
    const audio = $('bg-audio');

    let playing = false;
    let curT = 0;
    let playbackOrigin = 0;
    let playbackStarted = 0;
    window.FloraScene = {
      fit: fitStage,
      getAdjustments: () => JSON.parse(JSON.stringify(adjustments)),
      getTime: () => curT,
      getWireMotion(id) {
        const track = wireTracks.get(id);
        return {
          start: track.start, end: track.end, click: track.click,
          sample: (time) => track.sample(time - track.t0),
        };
      },
      isPlaying: () => playing,
      applyAdjustments,
      togglePlay,
      seek(time) {
        playing = false;
        audio.pause();
        seek(time);
      },
    };

    function actLabel(t) {
      if (t < 1.75) return 'Act 1 · Prompt 1';
      if (t < 4.30) return 'Act 2 · Text 1 & Wire';
      if (t < 9.18) return 'Act 3 · Inpaint OBJECT';
      if (t < 13.45) return 'Act 4 · Luck Prompt';
      if (t < 17.85) return 'Act 5 · Split Layers';
      if (t < 20.85) return 'Act 6 · Add Layer Editor';
      if (t < 23.95) return 'Act 7 · Connect Poster';
      if (t < 29.75) return 'Act 8 · Resize & Sway Drag';
      if (t < 31.60) return 'Act 9 · Hero Reveal';
      return 'Act 10 · FLORA End Cards';
    }

    function syncHud() {
      scrub.value = curT;
      lblTime.textContent = `${curT.toFixed(2).padStart(5, '0')} / ${DURATION.toFixed(2)}s`;
      lblAct.textContent = actLabel(curT);
      btnPlay.textContent = playing ? '⏸ Pause' : '▶ Play';
    }

    function alignAudio() {
      const limit = Number.isFinite(audio.duration) ? audio.duration : DURATION;
      audio.currentTime = Math.min(curT, limit);
    }

    function seek(nextT) {
      curT = clamp(nextT, 0, DURATION);
      renderAt(curT);
      syncHud();
      alignAudio();
    }

    function togglePlay() {
      if (playing) {
        playing = false;
        audio.pause();
      } else if (curT < DURATION) {
        playing = true;
        playbackOrigin = curT;
        playbackStarted = performance.now();
        alignAudio();
        audio.play().catch(() => {});
      }
      syncHud();
    }

    btnPlay.addEventListener('click', togglePlay);
    audio.addEventListener('loadedmetadata', alignAudio);
    function stepFrame(delta) {
      playing = false;
      audio.pause();
      seek((Math.round(curT * cameraModel.fps) + delta) / cameraModel.fps);
    }
    btnPrev.addEventListener('click', () => stepFrame(-1));
    btnNext.addEventListener('click', () => stepFrame(1));
    scrub.addEventListener('input', () => {
      playing = false;
      audio.pause();
      seek(Math.round(Number(scrub.value) * cameraModel.fps) / cameraModel.fps);
    });
    btnMute.addEventListener('click', () => {
      audio.muted = !audio.muted;
      btnMute.textContent = audio.muted ? '🔇' : '🔊';
    });

    window.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey ||
        e.target?.closest('button, input, select, textarea, a, [contenteditable]')) return;
      if (e.code === 'Space' && !document.body.classList.contains('flora-editing')) {
        e.preventDefault();
        if (!e.repeat) togglePlay();
      }
      else if (e.code === 'ArrowLeft') { e.preventDefault(); stepFrame(e.shiftKey ? -cameraModel.fps / 2 : -1); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); stepFrame(e.shiftKey ? cameraModel.fps / 2 : 1); }
    });

    function tick(now) {
      if (playing) {
        curT = playbackOrigin + Math.max(0, (now - playbackStarted) / 1000);
        if (curT >= DURATION) {
          curT = DURATION;
          playing = false;
          audio.pause();
        }
        renderAt(curT);
        syncHud();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
})();
