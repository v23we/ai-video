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
  const lastAt = (track, t) => track.findLast(item => item.time <= t);
  const presetFor = (library, item) => ({ ...library.resolvePreset(item.preset), ...item.overrides });
  const params = new URLSearchParams(location.search);
  const capture = params.get('capture') === '1';
  const stage = $('stage');

  try {
    const project = await json(dataUrl('../project.json'));
    const beatsUrl = dataUrl(project.beats, dataUrl('../project.json'));
    const [rawBeats, content, script] = await Promise.all([
      json(beatsUrl), json(dataUrl('./content.json')), json(dataUrl('./script.json')),
    ]);
    const beats = BeatSheet.parse(rawBeats);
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

    const compileTrack = (items = []) => items.map(item => ({ ...item, time: beats.timeOf(item.at) }))
      .sort((a, b) => a.time - b.time);
    const events = compileTrack(script.events);
    const screens = events.filter(item => item.screen !== undefined);
    const captions = events.filter(item => item.caption !== undefined);
    if (screens[0]?.time !== 0) throw new Error('剧本需要从 0 秒指定首屏 screen。');
    for (const item of screens) {
      if (!Object.hasOwn(content.screens, item.screen)) throw new Error('找不到画面：' + item.screen);
    }
    for (const item of captions) {
      if (item.caption !== null && !Object.hasOwn(content.captions, item.caption)) {
        throw new Error('找不到字幕：' + item.caption);
      }
    }
    const images = new Map();
    await Promise.all(Object.values(content.screens).map(async screen => {
      if (!screen.image) return;
      const image = new Image();
      image.src = dataUrl(screen.image).href;
      await image.decode();
      images.set(screen.image, image.src);
    }));
    await document.fonts.ready;

    const shots = compileTrack(script.shots).map(item => ({ ...item, settings: presetFor(CameraMotion, item) }));
    if (shots.some(shot => shot.settings.mode === 'shake')) throw new Error('微震请写到 events.shake。');
    const impacts = events.filter(item => item.shake).map(item => {
      const settings = CameraMotion.resolvePreset(item.shake);
      if (settings.mode !== 'shake') throw new Error('events.shake 需要微震预设。');
      return { time: item.time, settings };
    });
    const look = presetFor(FilmOptics, script.look || { preset: 'SUBTLE_FILM' });
    const optics = FilmOptics.mount(look, { stage, background: $('background'), highlights: $('highlight') });
    const focusEvents = [];
    for (const item of events.filter(event => event.focus !== undefined)) {
      if (!Number.isFinite(item.focus) || item.focus < 0 || item.focus > 1) throw new Error('focus 需要 0–1 的值。');
      const previous = focusEvents.at(-1);
      const from = previous ? FilmOptics.focusAt(item.time - previous.time, look, previous.from, previous.focus) : 0;
      focusEvents.push({ ...item, from });
    }

    let cursorTrack, glyph, show, hide;
    if (script.cursor) {
      const { start, actions, preset } = script.cursor;
      const base = CursorMotion.resolvePreset(preset);
      glyph = CursorGlyphs.createCursor($('cursor'));
      show = beats.timeOf(script.cursor.show ?? 0);
      hide = beats.timeOf(script.cursor.hide ?? beats.duration);
      const cursorUnits = point => point.map(value => value * 1000);
      cursorTrack = CursorMotion.compilePreset(preset, { clip: {
        duration: beats.duration, start: cursorUnits(start),
        actions: actions.map(item => ({
          ...item, at: beats.timeOf(item.at), ease: item.ease || base.bezier, pressEase: item.pressEase || base.pressBezier,
          ...(item.to ? { to: cursorUnits(item.to) } : {}),
        })),
      } });
    }
    function cursorAt(t) {
      if (!cursorTrack) return [0.5, 0.5];
      const { x, y } = cursorTrack(t);
      return [x / 1000, y / 1000];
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
      $('performance').style.opacity = entry;
      $('performance').style.transform = `translateY(${(1 - entry) * 3}%)`;
      const caption = lastAt(captions, t)?.caption;
      $('caption').textContent = content.captions[caption] ?? '';

      const size = { width: stage.clientWidth, height: stage.clientHeight };
      if (glyph) {
        const state = cursorTrack(t);
        $('cursor').style.visibility = t >= show && t < hide ? 'visible' : 'hidden';
        glyph.update({ ...state, x: state.x * size.width / 1000, y: state.y * size.height / 1000,
          size: Math.max(16, Math.min(size.width, size.height) * 0.045) }, t);
      }
      const shot = lastAt(shots, t);
      const frame = shot ? CameraMotion.evaluate(t - shot.time, shot.settings, {
        from: shot.from, to: shot.to, cursorAt: local => cursorAt(shot.time + local),
      }) : {};
      const impact = lastAt(impacts, t);
      if (impact) Object.assign(frame, CameraMotion.evaluate(t - impact.time, impact.settings));
      CameraMotion.apply($('camera'), frame, size);
      const focus = lastAt(focusEvents, t);
      optics.renderAt(t, { focus: focus ? FilmOptics.focusAt(t - focus.time, look, focus.from, focus.focus) : 0 });
    }

    window.renderAt = renderAt;
    if (!capture) {
      addEventListener('resize', () => { resize(); renderAt(renderedTime); });
      PreviewPlayer.mount({
        duration: beats.duration, fps: project.fps, stage, autoplay: false, renderAt, markers: beats.markers,
        soundtrack: beats.soundtrack && { src: dataUrl(beats.soundtrack.file, beatsUrl).href, volume: beats.soundtrack.volume },
      });
    }
    renderAt(0);
    window.animationReady = true;
  } catch (error) {
    $('load-error').textContent = error.message;
    $('load-error').hidden = false;
    window.animationError = error.message;
    console.error(error);
  }
})();
