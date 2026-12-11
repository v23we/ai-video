/* Deterministic scene entry point shared by the preview and exporter. */
(async function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const dataUrl = (path, parent = location.href) => new URL(path, parent);
  async function json(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('无法读取 ' + url.pathname);
    return response.json();
  }
  const { lastAt, activeBehavior } = MotionProject;
  const params = new URLSearchParams(location.search);
  const capture = params.get('capture') === '1';
  const stage = $('stage');

  try {
    const project = await json(dataUrl('../project.json'));
    const beatsUrl = dataUrl(project.beats, dataUrl('../project.json'));
    const [rawBeats, content, script, locks] = await Promise.all([
      json(beatsUrl), json(dataUrl('./content.json')), json(dataUrl('./script.json')),
      project.locks ? json(dataUrl(project.locks, dataUrl('../project.json'))) : { version: 1, shots: {} },
    ]);
    const beats = BeatSheet.parse(rawBeats);
    const compiled = MotionProject.compile({ project, beats, content, script });
    await MotionProject.checkLocks(compiled, locks);
    if (compiled.style) MotionCreativeAssets.applyStyle(stage, compiled.style.id);
    const { screens, captions, shots, impacts, focusEvents, look, cursor, byTarget } = compiled;
    const selectedShot = !capture && params.get('shot');
    const { from, to } = selectedShot ? MotionProject.windowFor(compiled, selectedShot) : { from: 0, to: beats.duration };
    const aspect = params.get('aspect') || project.aspect;
    if (!Object.hasOwn(VideoFormats, aspect)) throw new Error('不支持的画幅：' + aspect);
    const format = VideoFormats[aspect];
    stage.dataset.aspect = aspect;
    function resize() {
      const fit = capture ? 1 : Math.min((innerWidth - 24) / format.width, (innerHeight - 122) / format.height);
      stage.style.width = Math.max(1, format.width * fit) + 'px';
      stage.style.height = Math.max(1, format.height * fit) + 'px';
      $('cursor').setAttribute('viewBox', `0 0 ${stage.clientWidth} ${stage.clientHeight}`);
    }
    resize();

    const images = new Map();
    await Promise.all(Object.values(content.screens).map(async screen => {
      if (!screen.image) return;
      const image = new Image();
      image.src = dataUrl(screen.image).href;
      await image.decode();
      images.set(screen.image, image.src);
    }));
    await document.fonts.ready;

    const optics = FilmOptics.mount(look, { stage, background: $('background'), highlights: $('highlight'), captions: $('caption') });
    const glyph = cursor && CursorGlyphs.createCursor($('cursor'));
    function cursorAt(t) {
      if (!cursor) return [0.5, 0.5];
      const { x, y } = cursor.sample(t);
      return [x / 1000, y / 1000];
    }

    function renderBehaviors(t, cue, entry) {
      for (const [target, track] of byTarget) {
        const item = lastAt(track, t);
        const frame = activeBehavior(item, t, cue.time) ? item.behavior.sample(Math.min(t - item.time, item.duration)) : null;
        const [x, y] = frame?.translate ?? [0, 0];
        const actor = target.startsWith('menu.') ? $('menu').children[Number(target.slice(5))] : $(target);
        if (!actor) continue;
        const entrance = target === 'performance' ? entry : 1;
        actor.style.opacity = entrance * (frame?.opacity ?? 1);
        actor.style.transform = frame || entrance !== 1
          ? `translate(${x}%, ${y + (1 - entrance) * 3}%) rotate(${frame?.rotate ?? 0}deg) scale(${(frame?.scale ?? 1) * (frame?.scaleX ?? 1)}, ${(frame?.scale ?? 1) * (frame?.scaleY ?? 1)})`
          : '';
        actor.style.zIndex = frame?.zIndex ?? '';
        actor.style.borderRadius = frame?.radius === undefined ? '' : frame.radius + '%';
        actor.style.setProperty('--actor-emphasis', frame?.emphasis ?? 0);
        if (target === 'card') {
          const detail = $('detail');
          const streaming = frame?.phase === 'streaming';
          detail.toggleAttribute('data-streaming', streaming);
          detail.textContent = frame?.phase === 'input' ? frame.prompt : frame?.phase === 'waiting' ? '正在生成…'
            : frame?.text ?? content.screens[cue.screen].detail;
          if (streaming) detail.scrollTop = (detail.scrollHeight - detail.clientHeight) * frame.scroll;
          const progress = $('behavior-progress');
          progress.hidden = frame?.progress === undefined;
          if (!progress.hidden) progress.value = frame.progress;
        }
      }
    }

    let renderedScreen, renderedTime = 0;
    $('brand').textContent = content.brand;
    function renderAt(seconds) {
      const t = MotionCore.clamp(seconds, 0, beats.duration);
      renderedTime = t;
      const cue = lastAt(screens, t);
      if (renderedScreen !== cue.screen) {
        renderedScreen = cue.screen;
        const screen = content.screens[cue.screen];
        $('title').textContent = screen.title;
        $('description').textContent = screen.description;
        $('status').textContent = screen.status;
        $('detail').textContent = screen.detail;
        $('menu').replaceChildren(...screen.menu.map(label => {
          const row = document.createElement('span');
          row.textContent = label;
          return row;
        }));
        const image = $('screen-image');
        const src = images.get(screen.image);
        if (src) image.src = src;
        else image.removeAttribute('src');
        image.hidden = !src;
      }
      const entry = cue.enter ? MotionCore.easeOutCubic(MotionCore.clamp((t - cue.time) / cue.enter)) : 1;
      const caption = lastAt(captions, t)?.caption;
      $('caption').textContent = content.captions[caption] ?? '';
      renderBehaviors(t, cue, entry);

      const size = { width: stage.clientWidth, height: stage.clientHeight };
      if (glyph) {
        const state = cursor.sample(t);
        $('cursor').style.visibility = t >= cursor.show && t < cursor.hide ? 'visible' : 'hidden';
        glyph.update({ ...state, x: state.x * size.width / 1000, y: state.y * size.height / 1000,
          size: Math.max(16, Math.min(size.width, size.height) * 0.045) }, t);
      }
      const shot = lastAt(shots, t);
      const frame = shot ? CameraMotion.evaluate(t - shot.time, shot.settings, {
        from: shot.from, to: shot.to, tiltFrom: shot.tiltFrom, tiltTo: shot.tiltTo,
        cursorAt: local => cursorAt(shot.time + local),
      }) : {};
      const impact = lastAt(impacts, t);
      if (impact) Object.assign(frame, CameraMotion.evaluate(t - impact.time, impact.settings));
      const camera = CameraMotion.apply($('camera'), frame, size);
      const focus = lastAt(focusEvents, t);
      optics.renderAt(t, { camera, focus: focus ? FilmOptics.focusAt(t - focus.time, look, focus.from, focus.focus) : 0 });
    }

    window.renderAt = renderAt;
    window.motionShots = compiled.windows;
    window.inspectMotionFrame = () => {
      const limit = stage.getBoundingClientRect();
      const issues = [];
      const controls = [
        ['brand', '品牌'], ['title', '标题'], ['description', '说明'], ['status', '状态'],
        ['detail', '卡片内容'], ['caption', '字幕'],
      ];
      for (const [id, label] of controls) {
        const node = $(id);
        if (!node.textContent.trim() || (id !== 'caption' && Number($('performance').style.opacity) < 0.25)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const bounds = node.hasAttribute('data-streaming') ? node.getBoundingClientRect() : range.getBoundingClientRect();
        const outside = frame => bounds.left < frame.left - 2 || bounds.right > frame.right + 2 ||
          bounds.top < frame.top - 2 || bounds.bottom > frame.bottom + 2;
        if (outside(limit)) issues.push(label + '超出画幅');
        const panel = node.closest('.panel');
        if (panel && outside(panel.getBoundingClientRect())) issues.push(label + '被卡片边界裁切');
      }
      return issues;
    };
    if (!capture) {
      addEventListener('resize', () => { resize(); renderAt(renderedTime); });
      PreviewPlayer.mount({
        duration: to - from, timeOffset: from, fps: project.fps, stage, autoplay: false,
        shots: compiled.windows.map(window => window.id).filter(Boolean), currentShot: selectedShot,
        renderAt: t => renderAt(Math.min(from + t, to === beats.duration ? to : to - 1e-8)),
        markers: beats.markers.filter(marker => marker.time >= from && (marker.time < to || to === beats.duration))
          .map(marker => ({ ...marker, time: marker.time - from })),
        soundtrack: beats.soundtrack && {
          src: dataUrl(beats.soundtrack.file, beatsUrl).href, volume: beats.soundtrack.volume,
        },
      });
    }
    renderAt(from);
    window.animationReady = true;
  } catch (error) {
    $('load-error').textContent = error.message;
    $('load-error').hidden = false;
    window.animationError = error.message;
    console.error(error);
  }
})();
