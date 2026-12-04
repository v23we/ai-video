(function () {
  'use strict';

  const model = window.FloraAdjustmentModel;
  const { camera, duration } = model;
  const { frame, fps, groupLabels, bounds, eases } = camera;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const laneLabels = { position: '位置', scale: '缩放' };
  const captions = {
    a: [['node-text1', '文案'], ['node-hero1', '海报']],
    b: [['node-text2', 'Luck 提示词'], ['node-luck-bg', 'Luck'], ['node-hero2', '海报'], ['node-le', '图层编辑器']],
  };

  function mount({ panel, timeline, commands, graphSlot, fields, scene, read, change, activate, timeView, timecode, showTime, note, graphRoom }) {
    const board = document.createElement('section');
    board.className = 'flora-camera-board';
    board.setAttribute('aria-label', '摄影机全局画板');
    board.hidden = true;
    board.innerHTML = `
      <header class="flora-camera-toolbar">
        <div><strong>全局画板</strong><select id="flora-camera-world" aria-label="画板场景"></select></div>
        <div>
          <button id="flora-camera-zoom-out" type="button" aria-label="缩小画板">−</button>
          <button id="flora-camera-zoom-in" type="button" aria-label="放大画板">+</button>
          <button id="flora-camera-fit" type="button">适合画板</button>
        </div>
      </header>
      <div class="flora-camera-map" aria-label="取景框与运镜路线">
        <div class="flora-camera-nodes" aria-hidden="true"></div>
        <svg class="flora-camera-route" aria-hidden="true">
          <polyline class="flora-route-path"></polyline>
          <line class="flora-center-guide flora-guide-x"></line>
          <line class="flora-center-guide flora-guide-y"></line>
        </svg>
        <div class="flora-camera-frame">
          <button class="flora-camera-move" data-camera-drag="position" type="button" aria-label="拖动取景框"></button>
          <span>16:9</span><i class="flora-frame-center" aria-hidden="true"></i>
          <button class="flora-camera-resize" data-camera-drag="scale" type="button" aria-label="拖角调整取景范围"></button>
        </div>
      </div>
      <div class="flora-camera-hint"><output id="flora-camera-coordinates"></output><p>拖框移动 · 拖角缩放 · 拖空白平移画板</p></div>`;
    panel.prepend(board);
    commands.innerHTML = `
      <button type="button" id="flora-camera-back">动作</button>
      <button type="button" id="flora-camera-auto" aria-pressed="false" title="改变取景时自动在当前帧打点">自动打点</button>
      <button type="button" id="flora-camera-graph" aria-controls="flora-curve-editor" aria-pressed="false">曲线</button>
      <button type="button" id="flora-camera-undo" aria-label="撤销摄影机调整" title="撤销">↶</button>
      <button type="button" id="flora-camera-redo" aria-label="重做摄影机调整" title="重做">↷</button>
      <button type="button" id="flora-camera-delete" aria-label="删除所选关键帧">删除</button>
      <button type="button" id="flora-camera-options" aria-pressed="false">属性</button>`;
    fields.innerHTML = `
      <div id="flora-camera-selection" class="flora-camera-selection"></div>
      <div class="flora-camera-fields">
        <div class="flora-field"><label for="flora-camera-ease">到此的速度</label><select id="flora-camera-ease"></select></div>
      </div>`;

    const $ = (id) => document.getElementById(id);
    const map = board.querySelector('.flora-camera-map');
    const nodeLayer = board.querySelector('.flora-camera-nodes');
    const frameElement = board.querySelector('.flora-camera-frame');
    const route = board.querySelector('.flora-route-path');
    const guideX = board.querySelector('.flora-guide-x');
    const guideY = board.querySelector('.flora-guide-y');
    const worldSelect = $('flora-camera-world');
    const coords = $('flora-camera-coordinates');
    const selection = $('flora-camera-selection');
    for (const [group, label] of Object.entries(groupLabels)) worldSelect.add(new Option(label, group));

    const header = document.createElement('div');
    header.className = 'flora-camera-track-header flora-track';
    header.innerHTML = `<div class="flora-camera-layer">
      <button id="flora-camera-expand" type="button" aria-label="展开摄影机关键帧" aria-expanded="false">▸</button>
      <button id="flora-camera-layer" type="button" aria-pressed="false" title="U 展开关键帧 · P 位置 · S 缩放">摄影机</button>
      </div><div class="flora-camera-shot-strip"></div>`;
    timeline.append(header);
    const expand = $('flora-camera-expand');
    const layer = $('flora-camera-layer');
    const shots = header.lastElementChild;
    const rails = new Map();
    const addButtons = new Map();
    const rows = new Map();
    for (const [channel, label] of Object.entries(laneLabels)) {
      const row = document.createElement('div');
      row.className = 'flora-track flora-camera-lane';
      const values = channel === 'position' ? `
        <label>X<input id="flora-camera-x" aria-label="中心 X" type="number" step="1"></label>
        <label>Y<input id="flora-camera-y" aria-label="中心 Y" type="number" step="1"></label>` : `
        <label><input id="flora-camera-zoom" aria-label="画面倍率" type="number" step="0.01">×</label>`;
      row.innerHTML = `<div class="flora-camera-lane-label"><span>${label}</span><div class="flora-camera-values">${values}</div>
        <button type="button" id="flora-camera-add-${channel}" aria-label="在当前帧添加${label}关键帧" title="在当前帧添加${label}关键帧">◇</button>
        </div><div class="flora-track-line"><div class="flora-camera-cut" title="切镜"></div></div>`;
      timeline.append(row);
      rows.set(channel, row);
      rails.set(channel, row.lastElementChild);
      addButtons.set(channel, row.querySelector('button'));
      row.querySelector('button').addEventListener('click', () => {
        activate();
        scene.seek(scene.getTime());
        const before = snapshot();
        if (keyAtPlayhead(channel, true)) record(before);
        sync(scene.getTime(), true);
      });
      row.lastElementChild.addEventListener('click', (event) => {
        if (event.target !== row.lastElementChild) return;
        activate();
        const rect = row.lastElementChild.getBoundingClientRect();
        const { start, end } = timeView();
        scene.seek(clamp(Math.round((start + clamp((event.clientX - rect.left) / rect.width, 0, 1) * (end - start)) * fps) / fps, 0, duration));
      });
    }
    const inputs = Object.fromEntries(['x', 'y', 'zoom', 'ease'].map((name) => [name, $('flora-camera-' + name)]));
    inputs.ease.add(new Option('自定曲线', 'custom'));
    inputs.ease.options[0].disabled = true;
    for (const [id, ease] of Object.entries(eases)) inputs.ease.add(new Option(ease.label, id));
    for (const [prop, [min, max]] of Object.entries(bounds)) {
      inputs[prop].min = min;
      inputs[prop].max = max;
    }

    expand.addEventListener('click', () => {
      activate();
      toggleProperties();
    });
    layer.addEventListener('click', () => selectLayer());

    const markers = new Map();
    const undo = [];
    const redo = [];
    let selected;
    let activeShot;
    let properties = [];
    let auto = false;
    let group;
    let shapes = [];
    let view = { scale: 1, x: 0, y: 0 };
    let mapSize;
    let state;
    let pathEditor;
    let gesture;
    let lastTime;
    let lastView;
    let fitPending = true;

    const graph = window.FloraCameraCurve.mount(graphSlot, {
      snapshot, record, update(key, patch) { change(camera.edit(state.overrides, key, patch)); },
    });

    function renderProperties() {
      const open = !board.hidden && !pathEditor && properties.length > 0;
      expand.setAttribute('aria-expanded', String(open));
      expand.textContent = open ? '▾' : '▸';
      for (const [channel, row] of rows) row.hidden = !open || !properties.includes(channel);
    }

    function toggleProperties(channel, append = false) {
      const channels = Object.keys(laneLabels);
      if (!channel) properties = channels.every((id) => properties.includes(id)) ? [] : channels;
      else if (append) properties = properties.includes(channel) ? properties.filter((id) => id !== channel) : [...properties, channel];
      else properties = properties.length === 1 && properties[0] === channel ? [] : [channel];
      renderProperties();
    }

    function selectLayer(group) {
      refreshState();
      activeShot = group || camera.groupAt(state.toSource(scene.getTime()));
      activate();
      sync(scene.getTime(), true);
    }

    $('flora-camera-graph').addEventListener('click', () => {
      graph.show(!graph.open);
      $('flora-camera-graph').setAttribute('aria-pressed', String(graph.open));
      graphRoom(graph.open);
    });

    function refreshState() {
      const draft = read();
      if (state?.draft === draft) return false;
      const overrides = draft.camera || {};
      const keys = { a: camera.keysFor('a', overrides), b: camera.keysFor('b', overrides) };
      const timelineTime = (time) => time;
      state = { draft, overrides, keys, toSource: timelineTime, toTimeline: timelineTime };
      return true;
    }

    function findKey({ channel, id }) {
      return state.keys.a[channel].find((key) => key.id === id) || state.keys.b[channel].find((key) => key.id === id);
    }

    function select(channel, id, reveal = true) {
      refreshState();
      selected = { channel, id };
      const key = findKey(selected);
      if (!key) return;
      activeShot = key.group;
      if (reveal && !properties.includes(channel)) properties = [...properties, channel];
      const limit = camera.cutTimes(key.group)[1];
      const time = state.toTimeline(Math.min(key.time, limit - 0.000001));
      scene.seek(time);
      activate();
      renderProperties();
      showTime(time);
      sync(time, true);
    }

    function snapshot() { return { overrides: read().camera || {}, selected, time: scene.getTime() }; }

    function record(before) {
      if (JSON.stringify(before.overrides) === JSON.stringify(read().camera || {})) return;
      undo.push(before);
      if (undo.length > 80) undo.shift();
      redo.length = 0;
      updateHistory();
    }

    function updateHistory() {
      $('flora-camera-undo').disabled = undo.length === 0;
      $('flora-camera-redo').disabled = redo.length === 0;
    }

    function restore(from, to) {
      const entry = from.at(-1);
      if (!entry) return;
      const before = snapshot();
      if (!change(entry.overrides)) return;
      from.pop();
      to.push(before);
      selected = entry.selected;
      scene.seek(entry.time);
      showTime(entry.time);
      sync(entry.time, true);
    }

    function keyAtPlayhead(channel, create, report = true, time = scene.getTime()) {
      refreshState();
      const source = state.toSource(time);
      if (source >= camera.end) {
        if (report) note('把播放头移到片尾之前再打点。');
        return null;
      }
      const group = camera.groupAt(source);
      const lane = state.keys[group][channel];
      const hit = lane.find((key) => Math.abs(time - state.toTimeline(key.time)) < 0.5 / fps + 1e-7);
      if (hit) {
        if (create) selected = { channel, id: hit.id };
        return hit;
      }
      if (!create) return null;

      const [start, end] = camera.cutTimes(group).map(state.toTimeline);
      const frameNumber = clamp(Math.round(time * fps), Math.floor(start * fps) + 1, Math.ceil(end * fps) - 1);
      const keyTime = state.toSource(frameNumber / fps);
      const existing = lane.find((key) => Math.abs(state.toTimeline(key.time) - frameNumber / fps) < 0.5 / fps);
      if (existing) {
        selected = { channel, id: existing.id };
        return existing;
      }
      const id = group + '-' + channel[0] + '-' + crypto.randomUUID().slice(0, 13);
      const next = camera.insert(state.overrides, group, channel, keyTime, id);
      if (!change(next)) return null;
      selected = { channel, id };
      if (report) scene.seek(frameNumber / fps);
      refreshState();
      return findKey(selected);
    }

    function deleteSelected() {
      refreshState();
      const key = selected && findKey(selected);
      if (!key || key.fixed) return;
      const before = snapshot();
      if (change(camera.remove(state.overrides, key))) {
        selected = undefined;
        record(before);
        sync(scene.getTime(), true);
      }
    }

    function addMarker(key) {
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'flora-camera-key';
      marker.dataset.key = key.id;
      marker.dataset.channel = key.channel;
      const reference = { channel: key.channel, id: key.id };
      const rail = rails.get(key.channel);
      marker.addEventListener('click', (event) => { if (event.detail === 0) select(key.channel, key.id); });
      let drag;
      marker.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        select(key.channel, key.id);
        const point = findKey(reference);
        if (point.fixed) return;
        const { start, end } = timeView();
        drag = { pointerId: event.pointerId, x: event.clientX, width: rail.clientWidth,
          span: end - start, time: state.toTimeline(point.time), before: snapshot() };
        marker.setPointerCapture(event.pointerId);
      });
      marker.addEventListener('pointermove', (event) => {
        if (drag?.pointerId !== event.pointerId || !drag.width) return;
        const delta = event.clientX - drag.x;
        if (Math.abs(delta) < 2 && !drag.moved) return;
        drag.moved = true;
        const [start, end] = camera.cutTimes(key.group).map(state.toTimeline);
        const frameNumber = clamp(Math.round((drag.time + delta / drag.width * drag.span) * fps),
          Math.floor(start * fps) + 1, Math.ceil(end * fps) - 1);
        const time = frameNumber / fps;
        const occupied = state.keys[key.group][key.channel].some((other) =>
          other.id !== key.id && Math.abs(state.toTimeline(other.time) - time) < 0.5 / fps);
        if (!occupied && change(camera.edit(state.overrides, findKey(reference), { time: state.toSource(time) }))) {
          scene.seek(time);
          sync(time, true);
        }
      });
      marker.addEventListener('lostpointercapture', () => {
        if (drag) record(drag.before);
        drag = undefined;
      });
      rail.append(marker);
      return marker;
    }

    const shotButtons = new Map();
    for (const [group, label] of Object.entries(groupLabels)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'flora-camera-shot';
      button.textContent = label;
      button.title = '拖动整段运镜，位置和缩放关键帧一起移动';
      button.setAttribute('aria-label', '摄影机镜头 · ' + label);
      shots.append(button);
      shotButtons.set(group, button);
      let drag;
      button.addEventListener('click', (event) => { if (event.detail === 0) selectLayer(group); });
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        button.focus({ preventScroll: true });
        selectLayer(group);
        const { start, end } = timeView();
        const keys = state.keys[group];
        const timing = camera.shotRange(group, keys, state.toTimeline);
        if (!timing || !shots.clientWidth) return;
        drag = { pointerId: event.pointerId, x: event.clientX, secondsPerPixel: (end - start) / shots.clientWidth,
          timing, keys, toTimeline: state.toTimeline, toSource: state.toSource, before: snapshot(), frames: 0 };
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener('pointermove', (event) => {
        if (drag?.pointerId !== event.pointerId) return;
        const dx = event.clientX - drag.x;
        if (Math.abs(dx) < 2 && !drag.moved) return;
        drag.moved = true;
        const frames = clamp(Math.round(dx * drag.secondsPerPixel * fps), drag.timing.minFrames, drag.timing.maxFrames);
        if (frames === drag.frames) return;
        const next = camera.moveShot(state.overrides, drag.keys, frames, drag.toTimeline, drag.toSource);
        if (change(next)) {
          drag.frames = frames;
          note(frames ? label + '运镜整体移动 ' + (frames > 0 ? '+' : '') + frames + ' 帧' : '已回到原始位置');
        }
      });
      button.addEventListener('lostpointercapture', () => {
        if (drag) record(drag.before);
        drag = undefined;
      });
    }

    function updateMarkers() {
      const { start, end } = timeView();
      const fraction = (time) => (time - start) / (end - start) * 100 + '%';
      const present = new Set();
      for (const [group, lanes] of Object.entries(state.keys)) {
        for (const [channel, lane] of Object.entries(lanes)) {
          for (const key of lane) {
            const id = channel + '/' + key.id;
            present.add(id);
            const marker = markers.get(id) || addMarker(key);
            markers.set(id, marker);
            const time = state.toTimeline(key.time);
            marker.hidden = time < start - 1e-7 || time > end + 1e-7;
            marker.style.left = fraction(time);
            marker.dataset.group = group;
            const timeLabel = timecode(time);
            marker.title = laneLabels[channel] + ' · ' + key.label + ' · ' + timeLabel;
            marker.setAttribute('aria-label', marker.title);
            marker.setAttribute('aria-pressed', String(!board.hidden && key.id === selected?.id && channel === selected.channel));
          }
        }
      }
      for (const [id, marker] of markers) {
        if (!present.has(id)) { marker.remove(); markers.delete(id); }
      }
      for (const rail of rails.values()) {
        rail.firstElementChild.style.left = fraction(camera.cut);
        rail.firstElementChild.hidden = camera.cut < start || camera.cut > end;
      }
      layer.setAttribute('aria-pressed', String(!board.hidden && !pathEditor));
      for (const [group, button] of shotButtons) {
        const timing = camera.shotRange(group, state.keys[group], state.toTimeline);
        const [left, right] = timing ? [timing.start, timing.end] : camera.cutTimes(group).map(state.toTimeline);
        button.hidden = right < start || left > end;
        button.style.left = fraction(Math.max(left, start));
        button.style.right = 100 - (Math.min(right, end) - start) / (end - start) * 100 + '%';
        button.setAttribute('aria-pressed', String(!board.hidden && !pathEditor && group === activeShot));
      }
    }

    function showFields(time, pose) {
      for (const [prop, value] of Object.entries({ x: pose.cx, y: pose.cy, zoom: pose.zoom })) {
        if (document.activeElement !== inputs[prop]) inputs[prop].value = Number(value.toFixed(prop === 'zoom' ? 3 : 1));
      }
      const key = selected && findKey(selected);
      selection.textContent = key ? laneLabels[key.channel] + ' · ' + key.label + ' · ' + timecode(state.toTimeline(key.time)) : '当前取景';
      inputs.ease.value = key?.bezier ? 'custom' : key?.ease || 'smooth';
      const previous = key && state.keys[key.group][key.channel].findLast((item) => item.time < key.time);
      inputs.ease.disabled = !previous;
      if (previous) {
        const start = state.toTimeline(previous.time);
        const end = state.toTimeline(key.time);
        const span = key.time - previous.time;
        const { toSource, toTimeline } = state;
        graph.setSegment({ key, label: laneLabels[key.channel] + ' · ' + key.label,
          from: timecode(start), to: timecode(end),
          moving: key.channel === 'scale' ? key.zoom !== previous.zoom : key.x !== previous.x || key.y !== previous.y,
          toView: (u) => clamp((toTimeline(previous.time + u * span) - start) / (end - start), 0, 1),
          fromView: (u) => clamp((toSource(start + u * (end - start)) - previous.time) / span, 0, 1),
        });
      } else graph.setSegment(undefined);
      $('flora-camera-delete').disabled = !key || key.fixed;
      for (const [channel, button] of addButtons) {
        const hit = keyAtPlayhead(channel, false, false, time);
        button.textContent = hit ? '◆' : '◇';
        button.disabled = time >= camera.end;
        button.classList.toggle('flora-key-present', Boolean(hit));
      }
      updateHistory();
    }

    for (const [prop, input] of Object.entries(inputs)) {
      input.addEventListener('change', () => {
        const before = snapshot();
        refreshState();
        const channel = prop === 'zoom' ? 'scale' : 'position';
        const key = prop === 'ease' ? selected && findKey(selected) : input.value !== '' && keyAtPlayhead(channel, auto);
        if (!key || input.value === '') {
          if (!key) note('先给当前帧加一个' + laneLabels[channel] + '关键帧，或开启自动打点。');
        } else {
          const value = prop === 'ease' ? input.value : clamp(Number(input.value), ...bounds[prop]);
          selected = { channel: key.channel, id: key.id };
          change(camera.edit(state.overrides, key, { [prop]: value }));
          record(before);
        }
        input.blur();
        sync(scene.getTime(), true);
      });
    }
    worldSelect.addEventListener('change', () => select('position', camera.tracks[worldSelect.value][0].id));
    $('flora-camera-auto').addEventListener('click', (event) => {
      auto = !auto;
      event.currentTarget.setAttribute('aria-pressed', String(auto));
      note(auto ? '拖动取景框时会在当前帧打点。' : '点位置或缩放旁的菱形打点。');
    });
    $('flora-camera-undo').addEventListener('click', () => restore(undo, redo));
    $('flora-camera-redo').addEventListener('click', () => restore(redo, undo));
    $('flora-camera-delete').addEventListener('click', deleteSelected);

    function buildNodes() {
      nodeLayer.replaceChildren();
      worldSelect.value = group;
      shapes = captions[group].map(([id, label]) => {
        const source = $(id);
        const geometry = getComputedStyle(source);
        const element = document.createElement('div');
        element.className = 'flora-camera-node';
        const parentImage = source.querySelector('img');
        if (parentImage) {
          const image = document.createElement('img');
          image.alt = '';
          image.src = parentImage.src;
          element.append(image);
        } else if (id === 'node-luck-bg') {
          element.insertAdjacentHTML('beforeend', window.buildLuckSVG({ fill: '#f3e398', gap: 0.08 }));
        } else {
          element.classList.add('flora-node-text');
          element.append(document.createElement('i'));
        }
        const caption = document.createElement('span');
        caption.textContent = label;
        element.append(caption);
        nodeLayer.append(element);
        return { x: parseFloat(geometry.left), y: parseFloat(geometry.top), width: parseFloat(geometry.width),
          height: parseFloat(geometry.height), element };
      });
      fitPending = true;
    }

    function point(x, y) { return [view.x + x * view.scale, view.y + y * view.scale]; }

    function paint(time, pose = camera.sample(state.toSource(time), state.keys[group])) {
      if (board.hidden) return;
      for (const { element, x, y, width, height } of shapes) {
        const [left, top] = point(x, y);
        Object.assign(element.style, { left: left + 'px', top: top + 'px',
          width: width * view.scale + 'px', height: height * view.scale + 'px' });
      }
      if (pathEditor) {
        pathEditor.paint(point, time);
        return;
      }
      route.setAttribute('points', state.keys[group].position.map((key) => point(key.x, key.y).join(',')).join(' '));
      const width = frame.width / pose.zoom;
      const height = frame.height / pose.zoom;
      const [left, top] = point(pose.cx - width / 2, pose.cy - height / 2);
      frameElement.hidden = state.toSource(time) >= camera.end;
      Object.assign(frameElement.style, { left: left + 'px', top: top + 'px',
        width: width * view.scale + 'px', height: height * view.scale + 'px' });
      coords.value = frameElement.hidden ? '片尾' : `X ${Math.round(pose.cx)}  Y ${Math.round(pose.cy)}  ·  ${pose.zoom.toFixed(2)}×`;
      const [cx, cy] = point(pose.cx, pose.cy);
      const visibleCenters = shapes.map(({ x, y, width, height }) => point(x + width / 2, y + height / 2));
      const nearX = visibleCenters.find(([x]) => Math.abs(cx - x) <= 8);
      const nearY = visibleCenters.find(([, y]) => Math.abs(cy - y) <= 8);
      setGuide(guideX, !frameElement.hidden && nearX, [nearX?.[0], 0, nearX?.[0], map.clientHeight]);
      setGuide(guideY, !frameElement.hidden && nearY, [0, nearY?.[1], map.clientWidth, nearY?.[1]]);
    }

    function setGuide(line, show, point) {
      line.style.display = show ? '' : 'none';
      if (show) ['x1', 'y1', 'x2', 'y2'].forEach((name, index) => line.setAttribute(name, point[index]));
    }

    function fit() {
      if (board.hidden || !group || !map.clientWidth || !map.clientHeight) return;
      const keys = pathEditor ? pathEditor.extent() : state.keys[group].position;
      const x = keys.map((key) => key.x);
      const y = keys.map((key) => key.y);
      if (!pathEditor) {
        for (const shape of shapes) { x.push(shape.x, shape.x + shape.width); y.push(shape.y, shape.y + shape.height); }
      }
      const marginX = pathEditor ? 160 : 600;
      const marginY = pathEditor ? 180 : 420;
      const xMin = Math.min(...x) - marginX;
      const xMax = Math.max(...x) + marginX;
      const yMin = Math.min(...y) - marginY;
      const yMax = Math.max(...y) + marginY;
      const scale = Math.min(Math.max(20, map.clientWidth - 40) / (xMax - xMin),
        Math.max(20, map.clientHeight - 25) / (yMax - yMin));
      view = { scale, x: (map.clientWidth - scale * (xMin + xMax)) / 2, y: (map.clientHeight - scale * (yMin + yMax)) / 2 };
      mapSize = { width: map.clientWidth, height: map.clientHeight };
      fitPending = false;
      paint(scene.getTime());
    }

    function zoomMap(factor) {
      const centerX = map.clientWidth / 2;
      const centerY = map.clientHeight / 2;
      const scale = clamp(view.scale * factor, 0.015, 2);
      const ratio = scale / view.scale;
      view = { scale, x: centerX + (view.x - centerX) * ratio, y: centerY + (view.y - centerY) * ratio };
      paint(scene.getTime());
    }

    $('flora-camera-fit').addEventListener('click', fit);
    $('flora-camera-zoom-in').addEventListener('click', () => zoomMap(1.25));
    $('flora-camera-zoom-out').addEventListener('click', () => zoomMap(0.8));
    new ResizeObserver(() => {
      const width = map.clientWidth;
      const height = map.clientHeight;
      if (board.hidden || !group || !width || !height) return;
      if (fitPending || !mapSize) {
        fit();
        return;
      }
      view = { ...view, x: view.x + (width - mapSize.width) / 2, y: view.y + (height - mapSize.height) / 2 };
      mapSize = { width, height };
      paint(scene.getTime());
    }).observe(map);

    map.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const channel = event.target.closest('[data-camera-drag]')?.dataset.cameraDrag;
      event.preventDefault();
      if (channel) {
        scene.seek(scene.getTime());
        const key = keyAtPlayhead(channel, false);
        if (!key && !auto) {
          note('点「' + laneLabels[channel] + '」旁的菱形打点，或开启自动打点。');
          return;
        }
      }
      gesture = { channel, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
        view, before: snapshot(), pose: camera.sample(state.toSource(scene.getTime()), state.keys[group]) };
      map.setPointerCapture(event.pointerId);
      map.classList.add('flora-map-dragging');
    });
    map.addEventListener('pointermove', (event) => {
      if (gesture?.pointerId !== event.pointerId) return;
      const { x, y, channel, pose, view: start } = gesture;
      const dx = event.clientX - x;
      const dy = event.clientY - y;
      if (!gesture.key && Math.hypot(dx, dy) < 2) return;
      if (!channel) {
        view = { ...start, x: start.x + dx, y: start.y + dy };
        paint(scene.getTime());
        return;
      }
      if (!gesture.key) {
        gesture.key = keyAtPlayhead(channel, false) || keyAtPlayhead(channel, auto);
        if (!gesture.key) return;
        selected = { channel, id: gesture.key.id };
      }
      let patch;
      if (channel === 'position') {
        patch = { x: clamp(Math.round(gesture.key.x + dx / start.scale), ...bounds.x),
          y: clamp(Math.round(gesture.key.y + dy / start.scale), ...bounds.y) };
      } else {
        const halfWidth = frame.width * start.scale / (2 * pose.zoom);
        const halfHeight = frame.height * start.scale / (2 * pose.zoom);
        const factor = 1 + (dx * halfWidth + dy * halfHeight) / (halfWidth ** 2 + halfHeight ** 2);
        patch = { zoom: clamp(Number((pose.zoom / Math.max(0.05, factor)).toFixed(3)), ...bounds.zoom) };
      }
      change(camera.edit(state.overrides, gesture.key, patch));
    });
    map.addEventListener('lostpointercapture', () => {
      if (gesture?.channel) record(gesture.before);
      gesture = null;
      map.classList.remove('flora-map-dragging');
    });

    function sync(time, force = false) {
      const changed = refreshState();
      const currentView = timeView();
      const key = selected && findKey(selected);
      const leftSelection = selected && (!key || (time !== lastTime && Math.abs(time - state.toTimeline(key.time)) > 0.5 / fps));
      if (leftSelection) selected = undefined;
      if (changed || force || leftSelection || currentView !== lastView) updateMarkers();
      lastView = currentView;
      if (board.hidden) return;
      const source = state.toSource(time);
      const currentGroup = pathEditor?.group || camera.groupAt(source);
      if (currentGroup !== group) { group = currentGroup; buildNodes(); }
      if (changed || fitPending || force || time !== lastTime) {
        lastTime = time;
        const pose = camera.sample(source, state.keys[group]);
        if (!pathEditor) showFields(time, pose);
        if (fitPending) fit();
        else paint(time, pose);
      }
    }

    window.addEventListener('keydown', (event) => {
      if (board.hidden || panel.hidden || pathEditor || event.defaultPrevented || event.target.closest('input, textarea, select, [contenteditable]')) return;
      const key = event.key.toLowerCase();
      if (!event.metaKey && !event.ctrlKey && !event.altKey && ['u', 'p', 's'].includes(key)) {
        event.preventDefault();
        if (!event.repeat) toggleProperties({ p: 'position', s: 'scale' }[key], event.shiftKey);
      } else if ((event.metaKey || event.ctrlKey) && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) restore(redo, undo);
        else restore(undo, redo);
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        deleteSelected();
      }
    });

    function setVisible(on) {
      board.hidden = !on;
      fields.hidden = !on;
      commands.hidden = !on || Boolean(pathEditor);
      if (!on) {
        graph.show(false);
        $('flora-camera-graph').setAttribute('aria-pressed', 'false');
        graphRoom(false);
      }
      if (on && !activeShot) activeShot = camera.groupAt(scene.getTime());
      renderProperties();
      sync(scene.getTime(), true);
    }

    setVisible(false);
    return {
      sync, select, setVisible,
      map,
      toWorld(clientX, clientY) {
        const rect = map.getBoundingClientRect();
        return [(clientX - rect.left - view.x) / view.scale, (clientY - rect.top - view.y) / view.scale];
      },
      setPathEditor(editor) {
        pathEditor = editor;
        board.classList.toggle('flora-path-mode', Boolean(editor));
        map.setAttribute('aria-label', editor ? '连线光标路径' : '取景框与运镜路线');
        worldSelect.disabled = Boolean(editor);
        commands.hidden = board.hidden || Boolean(editor);
        if (editor && graph.open) {
          graph.show(false);
          $('flora-camera-graph').setAttribute('aria-pressed', 'false');
          graphRoom(false);
        }
        fitPending = true;
        renderProperties();
        sync(scene.getTime(), true);
      },
      clearHistory() { undo.length = 0; redo.length = 0; updateHistory(); },
      instruction() {
        const time = scene.getTime();
        const source = state.toSource(time);
        const key = selected && findKey(selected);
        const pose = camera.sample(source, state.keys[camera.groupAt(source)]);
        const target = key ? `「${key.label}」${laneLabels[key.channel]}关键帧（${key.id}）` : '播放头所在画面';
        return `帮我调整 Flora 的${target}。\n` +
          '编辑「项目/复刻/flora-image-editor/scene/adjustments.js」里的 camera。' +
          '独立位置和缩放轨道分别用 position 和 scale，原有关键帧见 camera-model.js。' +
          `播放头 ${timecode(time)}（${time.toFixed(3)} 秒），当前取景 ` +
          JSON.stringify(pose) + '\n我想调整：';
      },
    };
  }

  window.FloraCameraWorkbench = { mount };
})();
