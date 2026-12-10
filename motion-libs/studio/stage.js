/* The loop clock lives in app.js. A stage samples the same APIs as a video project. */
(function (root) {
  'use strict';
  const { CURSOR, PUSH, SLIDE, PLAYER, BG, MOIRE, CAMERA, FILM } = StudioModules;
  const { clamp, lerp, cubicBezier } = MotionCore;
  const WIDTH = 720;
  const HEIGHT = 440;
  const singleStart = 0.48;
  const cut = 1.45;
  const pairDuration = 2.85;
  const rectA = { left: 177, top: 115, width: 366, height: 210 };
  const rectB = { left: 192, top: 121, width: 336, height: 198 };
  const initialCamera = { fx: WIDTH / 2, fy: HEIGHT / 2, scale: 0.92, rot: 0 };
  const finalCamera = { ...initialCamera, scale: 1.59, rot: 0.55 };

  function graph(path, label, start, duration, distance, bezier, sampler = cubicBezier(bezier)) {
    return { id: path, label, start, duration, distance: Math.max(0.0001, Math.abs(distance)), bezier, sampler };
  }

  function layer(host, className = '') {
    const el = document.createElement('div');
    el.className = 'stage-layer ' + className;
    host.append(el);
    return el;
  }

  function createCursor(host) {
    const svg = document.createElementNS(CursorGlyphs.namespace, 'svg');
    svg.setAttribute('viewBox', '0 0 720 440');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('motion-svg');
    svg.innerHTML = `
      <g fill="none" stroke="#66775a55" stroke-width="1">
        <path d="M24 44v-20h20 M676 24h20v20 M24 396v20h20 M676 416h20v-20"/>
        <path d="M158 246h26m-13-13v26 M445 163h26m-13-13v26"/>
      </g>
      <g id="cursor-click-target">
        <rect x="329" y="186" width="126" height="58" rx="12" fill="#f9faee" stroke="#829270"/>
        <text x="392" y="221" text-anchor="middle" fill="#293320" font-size="15" font-family="Segoe UI, sans-serif">继续</text>
      </g>
      <path id="cursor-trace" fill="none" stroke="#647d40" stroke-width="1.65" stroke-dasharray="4 6"/>
      <g id="cursor-lower">
        <rect width="188" height="104" rx="12" fill="#fffff5" stroke="#899779" />
        <rect x="13" y="13" width="77" height="58" rx="5" fill="#303e2d"/>
        <path d="M22 60l16-23 12 11 14-23 17 35z" fill="#d5ee87"/>
        <path d="M103 28h61m-61 12h47m-47 12h53" stroke="#8a987a" stroke-width="3" stroke-linecap="round"/>
        <text x="14" y="91" fill="#495743" font-family="monospace" font-size="10">FEATURE CARD</text>
      </g>
      <g id="cursor-upper">
        <rect width="98" height="26" rx="13" fill="#293925"/>
        <circle cx="14" cy="13" r="3" fill="#d5ee87"/>
        <text x="25" y="17" fill="#f4f8ed" font-family="Segoe UI, sans-serif" font-size="11">Motion Studio</text>
      </g>
      <g id="cursor-ghosts"></g>
      <g id="cursor-bones" fill="#f8faef" stroke="#7c5735" stroke-width="1.5">
        <line id="cursor-upper-link"/><circle id="cursor-upper-anchor" r="4"/>
        <line id="cursor-lower-link"/><circle id="cursor-lower-anchor" r="4"/>
        <circle id="cursor-tip" r="3" />
      </g>
    `;
    host.classList.add('cursor-stage');
    host.append(svg);
    const glyph = CursorGlyphs.createCursor(svg);
    const ghostGroup = svg.querySelector('#cursor-ghosts');
    const ghostOffsets = [-0.17, -0.12, -0.07, 0.07, 0.13];
    const ghosts = ghostOffsets.map((offset, i) => {
      const sprite = CursorGlyphs.createCursor(ghostGroup);
      sprite.element.setAttribute('opacity', [0.09, 0.16, 0.27, 0.18, 0.09][i]);
      return { sprite, offset };
    });
    const trace = svg.querySelector('#cursor-trace');
    const bones = svg.querySelector('#cursor-bones');
    const tip = svg.querySelector('#cursor-tip');
    const clickTarget = svg.querySelector('#cursor-click-target');
    const followers = [['upper', 98, 26], ['lower', 188, 104]].map(([name, w, h]) => ({
      name, w, h, el: svg.querySelector('#cursor-' + name),
      line: svg.querySelector('#cursor-' + name + '-link'),
      anchor: svg.querySelector('#cursor-' + name + '-anchor'),
    }));
    let sample, spec, clip, tracks;

    return {
      set(p) {
        spec = p;
        clip = CursorMotion.createClip(p);
        sample = CursorMotion.compile(clip);
        const moves = clip.actions.filter(a => ['move', 'drag', 'exit'].includes(a.type));
        const move = moves.at(-1);
        const from = moves.length > 1 ? moves.at(-2).to : clip.start;
        const physics = clip.physics;
        const prep = physics.anticipationAmount ? physics.anticipationPortion : 0;
        tracks = [{ id: 'movement', title: '主位移', segments: [
          graph('bezier', '主位移', move.at + prep * move.duration, move.duration * (1 - prep),
            Math.hypot(move.to[0] - from[0], move.to[1] - from[1]) * (prep ? 1 + physics.anticipationAmount : 1), spec.bezier),
        ], unit: 'px/s' }];
        const press = clip.actions.find(a => ['click', 'drag'].includes(a.type));
        if (press) {
          const depth = press.type === 'click' ? physics.clickDepth : physics.grabDepth;
          tracks.push({ id: 'press', title: '按下', unit: '%/s', segments: [
            graph('pressBezier', '按下', press.at, physics.press, depth * 100, spec.pressBezier),
          ] });
        }
        const points = Array.from({ length: 97 }, (_, i) => sample(i * clip.duration / 96));
        trace.setAttribute('d', points.map((v, i) => (i ? 'L' : 'M') + v.x.toFixed(2) + ' ' + v.y.toFixed(2)).join(' '));
        clickTarget.style.display = spec.action === 'click' ? '' : 'none';
        return { duration: clip.duration, tracks };
      },
      render(t, assist) {
        const cursor = sample(t);
        trace.style.display = assist.path ? '' : 'none';
        ghostGroup.style.display = assist.onion ? '' : 'none';
        bones.style.display = assist.bones ? '' : 'none';
        glyph.update(cursor, t);
        if (assist.onion) for (const { sprite, offset } of ghosts) {
          const at = t + offset;
          const ghost = sample(at);
          sprite.update({ ...ghost, visible: ghost.visible && at >= 0 && at <= clip.duration &&
            Math.hypot(ghost.x - cursor.x, ghost.y - cursor.y) > 2 }, at);
        }
        for (const { name, w, h, el, line, anchor } of followers) {
          const follow = cursor.followers[name];
          for (const node of [el, line, anchor]) node.style.display = follow ? '' : 'none';
          if (follow) {
            const [ax, ay] = follow.anchor;
            el.setAttribute('transform', `translate(${follow.x} ${follow.y}) rotate(${follow.angle}) scale(${follow.scaleX} ${follow.scaleY}) translate(${-w * ax} ${-h * ay})`);
            if (assist.bones) {
              line.setAttribute('x1', cursor.x);
              line.setAttribute('y1', cursor.y);
              line.setAttribute('x2', follow.x);
              line.setAttribute('y2', follow.y);
              anchor.setAttribute('cx', follow.x);
              anchor.setAttribute('cy', follow.y);
            }
          }
        }
        if (assist.bones) {
          tip.setAttribute('cx', cursor.x);
          tip.setAttribute('cy', cursor.y);
        }
        return { status: `${cursor.x.toFixed(0)}, ${cursor.y.toFixed(0)} px · ${cursor.angle.toFixed(1)}°` };
      },
    };
  }

  function createTransition(host) {
    host.classList.add('transition-stage');
    const camera = layer(host);
    camera.innerHTML = `
      <article class="subject subject-a"><div class="subject-head"><span>WORKSPACE</span><span>A</span></div>
        <div class="subject-core"><div class="subject-mark"></div><div><strong>素材面板</strong><small>SOURCE PANEL</small></div></div><div class="subject-meter"></div>
      </article>
      <article class="subject subject-b"><div class="subject-head"><span>WORKSPACE</span><span>B</span></div>
        <div class="subject-core"><div class="subject-mark"></div><div><strong>成品预览</strong><small>OUTPUT PANEL</small></div></div><div class="subject-meter"></div>
      </article>
    `;
    const a = camera.querySelector('.subject-a');
    const b = camera.querySelector('.subject-b');
    for (const [el, rect] of [[a, rectA], [b, rectB]]) {
      for (const [key, value] of Object.entries(rect)) el.style[key] = value + 'px';
    }
    let mode, spec, pair, tracks, duration;
    function layerFrame(el, frame) {
      el.hidden = !frame.visible;
      el.style.transform = frame.transformCss;
      el.style.opacity = frame.opacity;
    }

    function setSlide(p) {
      spec = { ...p, rectA, rectB };
      const sample = DirectionalSlide.evaluateTransition(cut, cut, spec);
      const w = sample.window;
      const s = sample.positions;
      const make = (id, label, start, end, distance) => graph(id, label, start, end - start, distance, p[id],
        DirectionalSlide.curves.forBezier(p[id]));
      tracks = [];
      if (w.outLaunchStart > w.outStart) tracks.push(make('antBezier', 'A 前摇', w.outStart, w.outLaunchStart, s.outApexPos - s.outStartOffset));
      tracks.push(make('outBezier', 'A 位移', w.outLaunchStart, w.outEnd, s.outEndPos - s.outApexPos));
      tracks.push(make('inBezier', 'B 位移', w.inStart, w.inReboundStart, s.inOvershootPos - s.inStartPos));
      if (w.inEnd > w.inReboundStart) tracks.push(make('reboundBezier', 'B 后摇', w.inReboundStart, w.inEnd, s.inEndPos - s.inOvershootPos));
      tracks = tracks.map(segment => ({ id: segment.id, title: segment.label, unit: 'px/s', segments: [segment] }));
      duration = pairDuration;
    }

    function setPush(p) {
      spec = p;
      pair = p.transition && FastPushBlur.transitionPhases(p);
      const change = 100 * (finalCamera.scale - initialCamera.scale) * p.pushAmount;
      const make = (id, label, preset, start, distance, mode) => graph(id, label, start, preset.duration, distance,
        preset.bezier, FastPushBlur.curves.forConfig({ ...preset, mode }));
      if (pair) {
        const split = pair.out.duration / (pair.out.duration + pair.in.duration);
        tracks = [{ id: 'transition', title: '双主体推镜', unit: '%/s', cut, segments: [
          make('transition.out.bezier', 'A 离场', pair.out, cut - pair.out.duration, change * split, 'out'),
          make('transition.in.bezier', 'B 入场', pair.in, cut, change * (1 - split), 'in'),
        ] }];
        duration = pairDuration;
      } else {
        tracks = [{ id: 'push', title: '镜头缩放', unit: '%/s', segments: [
          make('bezier', '推镜', p, singleStart, change, p.mode),
        ] }];
        duration = Math.max(1.5, singleStart + p.duration + 0.64);
      }
    }

    return {
      set(p, _media, id) {
        mode = id;
        if (mode === SLIDE) setSlide(p);
        else setPush(p);
        return { duration, tracks };
      },
      render(t) {
        if (mode === SLIDE) {
          const frame = DirectionalSlide.evaluateTransition(t, cut, spec);
          camera.style.transform = 'none';
          camera.style.filter = 'none';
          layerFrame(a, frame.out);
          layerFrame(b, frame.in);
          const dir = frame.dirInfo.arrow;
          const phase = { before: '主体 A', 'out-ant': 'A 前摇', out: 'A 离场', overlap: '交接', in: 'B 入场', 'in-rebound': 'B 后摇', after: '主体 B' };
          return { status: dir + ' ' + phase[frame.phase], sampleTime: frame.sampledTime };
        }
        const cfg = { stageHeight: HEIGHT, referenceHeight: spec.referenceHeight || 1920 };
        const cam = pair
          ? FastPushBlur.interpolatePresetTransition(t, cut, spec, initialCamera, finalCamera, cfg)
          : FastPushBlur.interpolateCamera(t, singleStart, initialCamera, finalCamera, { ...spec, ...cfg });
        const incoming = Boolean(pair && t >= cut);
        layerFrame(a, { visible: !incoming, transformCss: 'none', opacity: 1 });
        layerFrame(b, { visible: incoming, transformCss: 'none', opacity: 1 });
        camera.style.transform = `scale(${cam.scale}) rotate(${cam.rot}deg)`;
        camera.style.filter = cam.filterCss;
        const phase = incoming ? pair.in : pair?.out ?? spec;
        const start = pair ? incoming ? cut : cut - phase.duration : singleStart;
        return { status: `${incoming ? 'B' : 'A'} · ${cam.scale.toFixed(2)}× · ${cam.blur.toFixed(1)}px`,
          sampleTime: cam.active ? start + cam.u * phase.duration : t };
      },
    };
  }

  function createAppearance(host, id) {
    const camera = layer(host);
    let instance, duration, curve, current;
    const stageName = { [PLAYER]: 'player-stage', [MOIRE]: 'optics-stage' };
    if (stageName[id]) host.classList.add(stageName[id]);
    if (id === MOIRE) {
      camera.innerHTML = '<div class="optics-screen"><strong>屏幕光学样片</strong><span>RGB&nbsp; Subpixel Array</span><span>Text&nbsp; /&nbsp; Contrast&nbsp; /&nbsp; Scanlines</span><span>11110000&nbsp; 01010101&nbsp; 00001111</span></div>';
    }

    return {
      set(p, media) {
        current = p;
        duration = p.duration;
        curve = cubicBezier(p.transitionBezier);
        if (id === PLAYER) {
          instance?.destroy();
          const zoom = Math.min(622 / p.width, 369 / p.height);
          const source = media ? { imageSrc: media.kind === 'image' ? media.url : '', videoSrc: media.kind === 'video' ? media.url : '', mediaAsset: '' } : {};
          instance = PlayerPresets.mount('MAC_NEON_CINEMA', camera, {
            ...p, ...source, left: (WIDTH - p.width) / 2, top: (HEIGHT - p.height) / 2,
          });
          instance.el.style.transform = 'scale(' + zoom + ')';
        } else if (id === BG) {
          instance?.destroy();
          instance = BgPresets.mount('SUNLIT_GRID_DESK', {
            ...p, stage: host, camera, width: WIDTH, height: HEIGHT,
            grid: {
              ...p.grid,
              textureUrl: p.grid.textureUrl || (p.grid.textureOpacity > 0 ? '../assets/paper-texture.jpg' : null),
              dustUrl: p.grid.dustUrl || (p.grid.dustOpacity > 0 ? '../assets/film-dust.jpg' : null),
            },
          });
        } else {
          const options = { ...p, stage: host, width: WIDTH, height: HEIGHT, anchorX: WIDTH / 2, anchorY: HEIGHT / 2 };
          if (!instance) instance = ScreenMoire.attach(null, options);
          else instance.setOptics(options);
        }
        const title = { [PLAYER]: '播放进度', [BG]: '树影相位', [MOIRE]: '拍屏推拉' }[id];
        const travel = id === MOIRE ? Math.abs(p.zoomHigh - p.zoomLow) * 100 : 100;
        return { duration, tracks: [{ id: 'appearance', title, unit: '%/s', pingPong: id !== PLAYER, segments: [
          graph('transitionBezier', title, 0, id === PLAYER ? duration : duration * 0.5, travel, p.transitionBezier, curve),
        ] }] };
      },
      render(t) {
        const phase = clamp(t / duration);
        const elapsed = id === PLAYER ? phase : 1 - Math.abs(2 * phase - 1);
        const progress = clamp(curve(elapsed).progress);
        let status;
        if (id === PLAYER) {
          const end = Number.isFinite(instance.videoEl?.duration) ? Math.min(duration, instance.videoEl.duration) : duration;
          const at = progress * end;
          const timeText = '0:' + String(Math.floor(at)).padStart(2, '0');
          instance.renderAt(t, { progress, timeText, mediaTime: at });
          status = current.width + ' × ' + current.height + ' px';
        } else if (id === BG) {
          instance.renderAt(progress * duration);
          status = current.stageBg.toUpperCase();
        } else {
          const scale = lerp(current.zoomLow, current.zoomHigh, progress);
          camera.style.transform = 'scale(' + scale + ')';
          instance.update(t, { scale });
          status = instance.el ? scale.toFixed(2) + '× · WebGL2' : '当前环境未启用 WebGL2';
        }
        return { status };
      },
      destroy() { instance?.destroy(); },
    };
  }

  function createCameraSample(host, id) {
    host.classList.add('camera-stage');
    const camera = layer(host);
    const background = layer(camera, 'camera-background');
    background.innerHTML = '<div class="camera-grid"></div><div class="camera-horizon"></div>';
    const foreground = layer(camera, 'camera-foreground');
    foreground.innerHTML = `
      <div class="camera-menu"><strong>项目</strong><span>总览</span><span>素材</span><span>导出</span></div>
      <div class="camera-card"><span class="camera-light"></span><strong>成片预览</strong><span>画面与摄影机</span></div>
      <div class="camera-pointer" aria-hidden="true">➤</div>`;
    const pointer = foreground.querySelector('.camera-pointer');
    const optics = id === FILM ? FilmOptics.mount(FilmOptics.PRESETS.RACK_FOCUS, {
      stage: host, background, highlights: foreground.querySelector('.camera-light'),
    }) : null;
    const size = { width: WIDTH, height: HEIGHT };
    const from = [0.32, 0.53], to = [0.70, 0.48];
    let p, duration, actionTime, curve;
    let start = 0;
    function cursorAt(t) {
      const u = clamp(curve(clamp(t / actionTime)).progress);
      return [lerp(from[0], to[0], u), lerp(from[1], to[1], u)];
    }
    return {
      set(value) {
        p = value;
        duration = id === FILM ? p.duration : p.loopDuration;
        start = p.mode === 'shake' ? 0.25 : 0;
        actionTime = id === FILM ? Math.min(p.focusDuration, duration / 2) : Math.min(p.duration, duration - start);
        curve = cubicBezier(p.bezier);
        optics?.setPreset(p);
        const title = id === FILM ? '对焦过渡' : p.mode === 'follow' ? '光标轨迹' : '镜头进度';
        return { duration, tracks: [{ id: 'cinema', title, unit: '%/s', pingPong: id === FILM, segments: [
          graph('bezier', title, id === FILM ? 0 : start, actionTime, 100, p.bezier, curve),
        ] }] };
      },
      render(t) {
        const local = t - start;
        const point = id === CAMERA && p.mode === 'shake' ? to : cursorAt(local);
        pointer.style.left = point[0] * WIDTH + 'px';
        pointer.style.top = point[1] * HEIGHT + 'px';
        if (optics) {
          const focus = FilmOptics.focusAt(Math.min(t, duration - t), { ...p, focusDuration: actionTime });
          optics.renderAt(t, { focus });
          return { status: '背景虚化 ' + (focus * p.blurPx).toFixed(1) + ' px' };
        }
        const options = { from, to, cursorAt };
        const frame = CameraMotion.evaluate(local, p.mode === 'follow' || p.mode === 'shake' ? p : { ...p, duration: actionTime }, options);
        if (p.mode === 'shake') frame.scale = 1.04;
        CameraMotion.apply(camera, frame, size);
        return { status: p.mode === 'shake'
          ? '震幅 ' + (Math.hypot(frame.shakeX, frame.shakeY) * HEIGHT).toFixed(1) + ' px'
          : frame.scale.toFixed(3) + '×' };
      },
      destroy() { optics?.destroy(); },
    };
  }

  function create(host, type) {
    host.replaceChildren();
    host.className = 'stage';
    host.style.removeProperty('background');
    if (type === CURSOR) return createCursor(host);
    if (type === PUSH || type === SLIDE) return createTransition(host);
    if (type === CAMERA || type === FILM) return createCameraSample(host, type);
    return createAppearance(host, type);
  }

  root.StudioStage = { create, WIDTH, HEIGHT };
})(globalThis);
