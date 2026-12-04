(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const { compile, sampleTrack } = CursorMotion;
  const { styles, createCursor, namespace } = CursorGlyphs;
  const presetGroup = '可复用动作';
  const presets = CursorActionPresets.map(clip => ({
    ...clip, group: presetGroup, sample: compile(clip),
    markers: clip.actions.map(a => ({
      at: a.at, end: a.duration ? a.at + a.duration : undefined, label: a.label, sourceId: a.type
    }))
  }));
  const originals = CursorSourceTracks.clips;
  const clips = [...presets, ...originals];
  const stage = $('stage'), overlay = $('stage-overlay'), liveCursors = new Map();
  const select = $('clip-select'), seek = $('seek');
  const scrubFPS = 60;
  const groups = Map.groupBy ? Map.groupBy(clips, c => c.group) : clips.reduce((map, c) => {
    if (!map.has(c.group)) map.set(c.group, []);
    map.get(c.group).push(c);
    return map;
  }, new Map());
  for (const [name, list] of groups) {
    const optgroup = document.createElement('optgroup');
    optgroup.label = name;
    for (const clip of list) optgroup.append(new Option(clip.title, clip.id));
    select.append(optgroup);
  }

  let clip, duration, time = 0, rangeStart = 0, rangeEnd = 0;
  let activeMarker, transform, markerButtons = [];
  let playing = false, playlist = false, raf, last, activeTab = 'motion';
  const bound = (n, min, max) => Math.min(max, Math.max(min, n));
  const format = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

  function fitTrack(track, start, end) {
    if (!track.frames) return { x: 0, y: 0, scale: 1 };
    let [x0, y0, x1, y1] = track.bounds ?? [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = Math.max(0, Math.floor(start * track.fps)); i <= Math.ceil(end * track.fps); i++) {
      for (const state of track.frames[i] ?? []) {
        x0 = Math.min(x0, state[2]); x1 = Math.max(x1, state[2]);
        y0 = Math.min(y0, state[3]); y1 = Math.max(y1, state[3]);
      }
    }
    if (!Number.isFinite(x0)) return { x: 0, y: 0, scale: 1 };
    const scale = Math.min(640 / Math.max(110, x1 - x0), 315 / Math.max(90, y1 - y0));
    return { x: 400 - (x0 + x1) * scale / 2, y: 214 - (y0 + y1) * scale / 2, scale };
  }

  function updateStage() {
    if (activeTab !== 'motion' || !clip) return;
    const overlayIndex = clip.overlays ? Math.min(clip.overlays.length - 1, Math.floor(time * clip.fps)) : -1;
    const artwork = clip.overlays?.[overlayIndex] ?? '';
    if (overlay.innerHTML !== artwork) overlay.innerHTML = artwork;
    overlay.setAttribute('transform', `translate(${transform.x} ${transform.y}) scale(${transform.scale})`);
    const states = clip.sample ? [clip.sample(time)] : sampleTrack(clip, time);
    const visible = new Set();
    for (const state of states) {
      const id = state.id ?? 'preview';
      visible.add(id);
      if (!liveCursors.has(id)) liveCursors.set(id, createCursor(stage));
      const { x, y, scale: zoom } = transform;
      liveCursors.get(id).update({ ...state, x: x + state.x * zoom, y: y + state.y * zoom,
        size: clip.frames ? bound(state.size * zoom, 37, 83) : state.size }, time);
    }
    for (const [id, cursor] of liveCursors) {
      if (visible.has(id)) continue;
      cursor.remove();
      liveCursors.delete(id);
    }
  }

  function render() {
    seek.value = time;
    $('clock').value = `${format(time)} / ${format(duration)}`;
    const current = clip.markers.findLastIndex(m => m.at <= time + 0.001);
    $('cue').textContent = current < 0 ? ' ' : clip.markers[current].label;
    if (current !== activeMarker) {
      markerButtons[activeMarker]?.classList.remove('active');
      markerButtons[current]?.classList.add('active');
      activeMarker = current;
    }
    updateStage();
  }

  function transport() {
    $('play').textContent = playing ? '暂停' : '播放';
    $('play-all').setAttribute('aria-pressed', playlist);
    $('play-all').textContent = playlist ? '停止连播' : '连播全部';
  }
  function stop() {
    playing = false;
    playlist = false;
    cancelAnimationFrame(raf);
    transport();
  }

  function choose(next) {
    clip = next; duration = clip.duration; time = 0;
    rangeStart = 0; rangeEnd = duration;
    transform = fitTrack(clip, 0, duration);
    select.value = clip.id; seek.max = duration;
    $('clip-group').textContent = clip.group;
    $('clip-title').textContent = clip.title;
    $('marker-count').textContent = `${clip.markers.length} 项`;
    const ruler = $('range-marks'), list = $('markers');
    ruler.replaceChildren(); list.replaceChildren();
    activeMarker = -1;
    markerButtons = clip.markers.map((m, i) => {
      const tick = document.createElement('span');
      tick.className = 'tick'; tick.style.left = `${m.at / duration * 100}%`;
      ruler.append(tick);
      const button = document.createElement('button'), code = document.createElement('time'), text = document.createElement('span');
      button.className = 'marker'; button.type = 'button';
      code.textContent = format(m.at); text.textContent = m.label;
      button.title = m.sourceId;
      button.append(code, text); list.append(button);
      button.onclick = () => {
        stop();
        rangeStart = bound(m.at, 0, duration);
        rangeEnd = bound(m.end ?? Math.max(clip.markers[i + 1]?.at ?? 0, m.at + 1), rangeStart, duration);
        time = rangeStart;
        transform = fitTrack(clip, rangeStart, rangeEnd);
        render();
      };
      return button;
    });
    render();
  }

  function tick(now) {
    if (!playing) return;
    const delta = Math.min(0.12, (now - last) / 1000) * Number($('speed').value);
    time += delta; last = now;
    if (time >= rangeEnd) {
      if (playlist) {
        const index = clips.indexOf(clip) + 1;
        if (index >= clips.length && !$('loop').checked) { time = rangeEnd; render(); stop(); return; }
        choose(clips[index % clips.length]);
      } else if ($('loop').checked && rangeEnd > rangeStart + 1e-6) {
        time = rangeStart + (time - rangeStart) % (rangeEnd - rangeStart);
      } else { time = rangeEnd; render(); stop(); return; }
    }
    render();
    raf = requestAnimationFrame(tick);
  }
  function play(all = false) {
    if (rangeEnd <= rangeStart) { rangeStart = 0; rangeEnd = duration; }
    if (time < rangeStart || time >= rangeEnd - 1e-6) time = rangeStart;
    playing = true; playlist = all; last = performance.now();
    transport();
    raf = requestAnimationFrame(tick);
  }
  $('play').onclick = () => playing ? stop() : play();
  $('play-all').onclick = () => {
    const was = playlist;
    stop();
    if (!was) { choose(clips[0]); play(true); }
  };
  $('restart').onclick = () => { stop(); time = rangeStart; render(); play(); };
  select.onchange = () => { stop(); choose(clips.find(c => c.id === select.value)); };
  seek.oninput = () => {
    stop(); time = Number(seek.value);
    rangeStart = 0; rangeEnd = duration;
    transform = fitTrack(clip, 0, duration);
    render();
  };
  $('download').onclick = () => {
    const raw = (clip.frames ? originals : CursorActionPresets).find(c => c.id === clip.id);
    const data = clip.frames ? { format: CursorSourceTracks.format, columns: CursorSourceTracks.columns, clip: raw }
      : { format: 'cursor-motion-actions/v1', clip: raw };
    const a = document.createElement('a'), url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' })
    );
    a.href = url; a.download = `${clip.id}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 800);
  };
  addEventListener('keydown', e => {
    if (activeTab !== 'motion' || e.target.matches('input, select, button')) return;
    if (e.code === 'Space') { e.preventDefault(); $('play').click(); }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault(); stop();
      const delta = (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1);
      const frame = Math.round(time * scrubFPS) + delta;
      time = bound(frame / scrubFPS, 0, duration); render();
    }
  });

  const animatedSwatches = [];
  function setupGallery() {
    const host = $('gallery');
    const categories = [...new Set(styles.map(s => s.category))];
    for (const category of categories) {
      const section = document.createElement('section'), h = document.createElement('h3'), row = document.createElement('div');
      section.className = 'gallery-set'; row.className = 'swatches';
      h.textContent = category; section.append(h, row); host.append(section);
      for (const s of styles.filter(item => item.category === category)) {
        const figure = document.createElement('div'), label = document.createElement('span'), id = document.createElement('small');
        const svg = document.createElementNS(namespace, 'svg');
        svg.setAttribute('viewBox', '0 0 72 72');
        svg.setAttribute('aria-hidden', 'true');
        const glyph = createCursor(svg);
        figure.className = 'swatch';
        label.textContent = s.label; id.textContent = s.id;
        figure.append(svg, label, id); row.append(figure);
        function draw(time = 0) {
          glyph.update({ x: 12 + s.hot[0], y: 12 + s.hot[1], size: 48, kind: s.id }, time);
        }
        draw();
        if (s.id === 'busy-wheel' || s.id === 'wait-ring') animatedSwatches.push(draw);
      }
    }
  }
  let galleryFrame;
  function galleryTick(now) {
    if (activeTab !== 'gallery') return;
    for (const draw of animatedSwatches) draw(now / 1000);
    galleryFrame = requestAnimationFrame(galleryTick);
  }
  function showTab(tab) {
    activeTab = tab;
    const gallery = tab === 'gallery';
    $('motion-tab').setAttribute('aria-pressed', !gallery);
    $('gallery-tab').setAttribute('aria-pressed', gallery);
    $('motion-panel').hidden = gallery;
    $('gallery-panel').hidden = !gallery;
    if (gallery) {
      stop();
      if (!$('gallery').childElementCount) setupGallery();
      cancelAnimationFrame(galleryFrame);
      galleryFrame = requestAnimationFrame(galleryTick);
    } else { cancelAnimationFrame(galleryFrame); render(); }
  }
  $('motion-tab').onclick = () => showTab('motion');
  $('gallery-tab').onclick = () => showTab('gallery');
  choose(clips.find(c => c.id === 'world-draw'));
})();
