(function () {
  'use strict';

  const model = window.FloraAdjustmentModel;
  const { clips, limits, settingsFor, minDuration, maxWaypoints, round } = model;
  const fps = model.camera.fps;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const events = { start: '按下', end: '松手', click: '单击' };
  const wires = clips.filter((clip) => clip.wire);

  function mount({ commands, timeline, cameraEditor, scene, getDraft, change, timeView, showTime, pick, exit, note }) {
    commands.innerHTML = `
      <button id="flora-wire-back" type="button">摄影机</button>
      <label class="flora-wire-selector">光标路径 <select id="flora-wire-select" aria-label="选择连线"></select></label>
      <button id="flora-wire-add" type="button" title="在播放头所在帧添加光标位置">在当前帧加点</button>
      <button id="flora-wire-delete" type="button">删经过点</button>`;
    const choose = commands.querySelector('select');
    const add = commands.querySelector('#flora-wire-add');
    const remove = commands.querySelector('#flora-wire-delete');
    for (const clip of wires) choose.add(new Option(clip.label, clip.id));

    const row = document.createElement('div');
    row.className = 'flora-track flora-wire-events';
    row.hidden = true;
    row.innerHTML = `
      <div class="flora-wire-event-fields">
        <strong>光标事件</strong>
        ${Object.entries(events).map(([key, label]) => `<label>${label}<input type="number" data-wire-time="${key}" aria-label="${label}时间（秒）" step="0.001"></label>`).join('')}
      </div>
      <div class="flora-track-line flora-wire-event-line"></div>`;
    timeline.querySelector('[data-track="连接线"]').after(row);
    const rail = row.lastElementChild;
    const markers = new Map();
    const inputs = new Map([...row.querySelectorAll('input')].map((input) => [input.dataset.wireTime, input]));

    const overlay = document.createElement('div');
    overlay.className = 'flora-wire-overlay';
    overlay.hidden = true;
    overlay.innerHTML = `
      <svg aria-hidden="true"><polyline class="flora-wire-path"></polyline></svg>
      <span class="flora-wire-anchor" data-anchor="from">起点</span>
      <span class="flora-wire-anchor" data-anchor="to">接点</span>
      <span class="flora-wire-live" aria-hidden="true"></span>
      <div class="flora-wire-waypoints"></div>`;
    cameraEditor.map.append(overlay);

    const path = overlay.querySelector('polyline');
    const cursor = overlay.querySelector('.flora-wire-live');
    const fromAnchor = overlay.querySelector('[data-anchor="from"]');
    const toAnchor = overlay.querySelector('[data-anchor="to"]');
    const pointsLayer = overlay.querySelector('.flora-wire-waypoints');
    const pointButtons = new Map();
    let active;
    let selectedPoint;
    let lastDraft;
    let lastView;
    let lastTime;
    let drag;

    function getMotion() { return scene.getWireMotion(active.id); }
    function getPoints() { return settingsFor(active, getDraft()).waypoints; }

    function seek(time) {
      scene.seek(time);
      showTime(time);
    }

    function updateEvent(key, time) {
      const motion = getMotion();
      const { left: first, right: last } = limits(active);
      if (key === 'start') {
        const start = round(clamp(time, first, motion.end - minDuration));
        if (change(active, { start, duration: round(motion.end - start) })) seek(start);
      } else if (key === 'end') {
        const end = round(clamp(time, motion.start + minDuration, last));
        if (change(active, { duration: round(end - motion.start) })) seek(end);
      } else {
        const firstClick = model.wireTiming(active, getDraft()).firstClick;
        const click = round(clamp(time, firstClick, active.wire.latestClick));
        if (change(active, { click })) seek(click);
      }
    }

    for (const [key, label] of Object.entries(events)) {
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'flora-wire-event';
      marker.dataset.event = key;
      marker.textContent = label;
      marker.addEventListener('click', (event) => {
        if (event.detail === 0) seek(getMotion()[key]);
      });
      marker.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const { start, end } = timeView();
        const original = getMotion()[key];
        const startX = event.clientX;
        const width = rail.clientWidth;
        seek(original);
        marker.setPointerCapture(event.pointerId);
        let moved = false;
        const move = (event) => {
          const delta = event.clientX - startX;
          if (!width || (!moved && Math.abs(delta) < 2)) return;
          moved = true;
          updateEvent(key, Math.abs(delta) < 1 ? original : Math.round((original + delta * (end - start) / width) * fps) / fps);
        };
        marker.addEventListener('pointermove', move);
        marker.addEventListener('lostpointercapture', () => marker.removeEventListener('pointermove', move), { once: true });
      });
      const input = inputs.get(key);
      input.addEventListener('change', () => {
        if (input.value !== '') updateEvent(key, Number(input.value));
        input.value = getMotion()[key];
      });
      rail.append(marker);
      markers.set(key, marker);
    }

    function coordsAt(time) {
      const state = getMotion().sample(time);
      return { x: state.x, y: state.y };
    }

    function viewPoints(motion) {
      const points = getPoints();
      if (points.length) return points;
      return [{ at: 0.5, ...coordsAt((motion.start + motion.end) / 2), suggested: true }];
    }

    function savePoint(at, x, y) {
      const points = getPoints().filter((point) => point.at !== at);
      const waypoint = { at, x: round(clamp(x, -4000, 10000)), y: round(clamp(y, -4800, 4800)) };
      if (change(active, { waypoints: [...points, waypoint] })) selectedPoint = at;
    }

    function createPointButton(at) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'flora-wire-point';
      button.textContent = '◆';
      button.addEventListener('click', (event) => {
        if (event.detail !== 0) return;
        selectedPoint = at;
        const { start, end } = getMotion();
        seek(start + (end - start) * at);
      });
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        button.focus({ preventScroll: true });
        const motion = getMotion();
        const point = viewPoints(motion).find((point) => point.at === at);
        if (!point) return;
        selectedPoint = at;
        seek(motion.start + (motion.end - motion.start) * at);
        const [worldX, worldY] = cameraEditor.toWorld(event.clientX, event.clientY);
        drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, offsetX: point.x - worldX, offsetY: point.y - worldY };
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener('pointermove', (event) => {
        if (drag?.pointer !== event.pointerId || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 2) return;
        const [x, y] = cameraEditor.toWorld(event.clientX, event.clientY);
        savePoint(at, x + drag.offsetX, y + drag.offsetY);
      });
      button.addEventListener('lostpointercapture', () => { drag = undefined; });
      button.addEventListener('keydown', (event) => {
        if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        const point = viewPoints(getMotion()).find((point) => point.at === at);
        if (!point) return;
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const x = point.x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0);
        const y = point.y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0);
        savePoint(at, x, y);
      });
      pointsLayer.append(button);
      return button;
    }

    function place(element, [x, y]) {
      element.style.left = x + 'px';
      element.style.top = y + 'px';
    }

    function paint(project, time) {
      if (!active) return;
      const motion = getMotion();
      const samples = Array.from({ length: 61 }, (_, i) => motion.start + (motion.end - motion.start) * i / 60)
        .concat(getPoints().map((point) => motion.start + (motion.end - motion.start) * point.at));
      samples.sort((a, b) => a - b);
      path.setAttribute('points', samples.map((time) => {
        const { x, y } = motion.sample(time);
        return project(x, y).join(',');
      }).join(' '));
      place(fromAnchor, project(...active.wire.from));
      place(toAnchor, project(...active.wire.to));
      const current = coordsAt(clamp(time, motion.start, motion.end));
      place(cursor, project(current.x, current.y));
      const points = viewPoints(motion);
      const present = new Set();
      points.forEach((point, i) => {
        const { at, x, y } = point;
        present.add(at);
        const button = pointButtons.get(at) || createPointButton(at);
        pointButtons.set(at, button);
        button.title = '经过点 ' + (i + 1) + ' · X ' + Math.round(x) + ' Y ' + Math.round(y);
        button.setAttribute('aria-label', '拖动经过点 ' + (i + 1));
        button.setAttribute('aria-pressed', String(at === selectedPoint));
        place(button, project(x, y));
      });
      for (const [at, button] of pointButtons) {
        if (!present.has(at)) { button.remove(); pointButtons.delete(at); }
      }
    }

    function open(clip) {
      active = clip;
      lastDraft = null;
      selectedPoint = undefined;
      choose.value = clip.id;
      commands.hidden = false;
      row.hidden = false;
      overlay.hidden = false;
      const motion = getMotion();
      seek((motion.start + motion.end) / 2);
      cameraEditor.setPathEditor({
        group: clip.wire.group, paint,
        extent: () => [...[clip.wire.from, clip.wire.to].map(([x, y]) => ({ x, y })), ...getPoints()],
      });
      sync();
    }

    function close() {
      if (!active) return;
      active = undefined;
      commands.hidden = true;
      row.hidden = true;
      overlay.hidden = true;
      cameraEditor.setPathEditor(null);
    }

    choose.addEventListener('change', () => pick(model.byId.get(choose.value)));
    commands.querySelector('#flora-wire-back').addEventListener('click', exit);
    add.addEventListener('click', () => {
      const motion = getMotion();
      const time = scene.getTime();
      const at = round((time - motion.start) / (motion.end - motion.start));
      if (at < 0.015 || at > 0.985) { note('先把播放头移到按下与松手之间。'); return; }
      if (getPoints().length >= maxWaypoints) { note('这条路径已达到经过点上限。'); return; }
      const existing = getPoints().find((point) => Math.abs(point.at - at) < 0.015);
      if (existing) { selectedPoint = existing.at; cameraEditor.sync(time, true); sync(); return; }
      const point = coordsAt(motion.start + at * (motion.end - motion.start));
      savePoint(at, point.x, point.y);
      cameraEditor.sync(time, true);
      sync();
    });
    remove.addEventListener('click', () => {
      if (selectedPoint === undefined) return;
      change(active, { waypoints: getPoints().filter((point) => point.at !== selectedPoint) });
      selectedPoint = undefined;
      cameraEditor.sync(scene.getTime(), true);
      sync();
    });

    function sync() {
      if (!active) return;
      const draft = getDraft();
      const view = timeView();
      const time = scene.getTime();
      const motion = getMotion();
      remove.disabled = !getPoints().some((point) => point.at === selectedPoint);
      add.disabled = time <= motion.start || time >= motion.end;
      if (lastDraft === draft && lastView === view && lastTime === time) return;
      const range = view.end - view.start;
      for (const [key, marker] of markers) {
        const event = motion[key];
        marker.style.left = (event - view.start) / range * 100 + '%';
        marker.hidden = event < view.start || event > view.end;
        marker.title = events[key] + ' · ' + event.toFixed(3) + ' 秒';
        marker.setAttribute('aria-label', marker.title);
        const input = inputs.get(key);
        if (document.activeElement !== input) input.value = event;
      }
      lastDraft = draft;
      lastView = view;
      lastTime = time;
    }

    function instruction() {
      const { start, end, click } = getMotion();
      return '帮我调整 Flora 的光标路径「' + active.label + '」。\n' +
        '设置文件是「项目/复刻/flora-image-editor/scene/adjustments.js」。' +
        '动作编号为 ' + active.id + '。waypoints 里的 at 是按下到松手之间的相对进度，x、y 是画板坐标。\n' +
        JSON.stringify({ start, duration: round(end - start), click, waypoints: getPoints() }, null, 2);
    }

    return { open, close, sync, instruction, get active() { return active; } };
  }

  window.FloraWireWorkbench = { mount };
})();
