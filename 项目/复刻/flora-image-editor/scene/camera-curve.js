(function () {
  'use strict';

  const camera = window.FloraAdjustmentModel.camera;
  const width = 640;
  const height = 108;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const handlesFor = {
    linear: [0.33, 0.33, 0.67, 0.67],
    smooth: [0.44, 0, 0.56, 1],
    in: [0.55, 0, 0.82, 0.42],
    out: [0.20, 0.60, 0.42, 1],
    strong: [0.62, 0, 0.38, 1],
    strongOut: [0.19, 0.66, 0.32, 1],
  };

  function mount(container, actions) {
    const panel = document.createElement('section');
    panel.className = 'flora-curve-editor';
    panel.id = 'flora-curve-editor';
    panel.setAttribute('aria-label', '摄影机曲线');
    panel.hidden = true;
    panel.innerHTML = `
      <div class="flora-curve-header">
        <strong id="flora-curve-title">摄影机曲线</strong>
        <div class="flora-curve-modes" role="group" aria-label="曲线类型">
          <button type="button" data-curve-mode="speed" aria-pressed="true">速度</button>
          <button type="button" data-curve-mode="value" aria-pressed="false">值</button>
        </div>
        <select id="flora-curve-ease" aria-label="速度曲线预设" hidden></select>
      </div>
      <div class="flora-curve-content">
        <div class="flora-curve-axis" aria-hidden="true"></div>
        <div class="flora-curve-plot">
          <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
            <polyline class="flora-curve-sample"></polyline>
            <line class="flora-curve-handle-line flora-curve-first"></line>
            <line class="flora-curve-handle-line flora-curve-last"></line>
          </svg>
          <button type="button" data-curve-handle="0" aria-label="拖入段曲线手柄"></button>
          <button type="button" data-curve-handle="1" aria-label="拖出段曲线手柄"></button>
        </div>
      </div>
      <div class="flora-curve-times"></div>`;
    container.append(panel);
    const title = panel.querySelector('strong');
    const axis = panel.querySelector('.flora-curve-axis');
    const plot = panel.querySelector('.flora-curve-plot');
    const series = panel.querySelector('polyline');
    const handles = [...panel.querySelectorAll('[data-curve-handle]')];
    const lines = [...panel.querySelectorAll('.flora-curve-handle-line')];
    const times = panel.querySelector('.flora-curve-times');
    const presets = panel.querySelector('select');
    presets.add(new Option('自定曲线', 'custom'));
    presets.options[0].disabled = true;
    for (const [id, ease] of Object.entries(camera.eases)) presets.add(new Option(ease.label, id));
    let mode = 'speed';
    let scale = 1;
    let segment;
    let drag;

    function endRate(index) {
      if (!segment) return 1;
      return index === 0 ? segment.fromView(0.001) / 0.001 : (1 - segment.fromView(0.999)) / 0.001;
    }

    function controlPositions(values) {
      const [x1, y1, x2, y2] = values;
      if (mode === 'value') return [[x1, y1], [x2, y2]];
      return [[x1, y1 / Math.max(0.02, x1) * endRate(0)], [x2, (1 - y2) / Math.max(0.02, 1 - x2) * endRate(1)]];
    }

    function speedAt(key, u) {
      const lo = Math.max(0, u - 0.005);
      const hi = Math.min(1, u + 0.005);
      return Math.max(0, (camera.progress(key, segment.fromView(hi)) - camera.progress(key, segment.fromView(lo))) / (hi - lo));
    }

    function draw() {
      const key = segment?.key;
      const values = key ? key.bezier || handlesFor[key.ease || 'smooth'] : handlesFor.linear;
      const control = controlPositions(values);
      const samples = Array.from({ length: 101 }, (_, i) => {
        const u = i / 100;
        if (!segment?.moving) return 0;
        return mode === 'speed' ? speedAt(key, u) : camera.progress(key, segment.fromView(u));
      });
      scale = mode === 'value' ? 1 : drag?.scale || Math.max(2, Math.ceil(Math.max(...samples, ...control.map(([, y]) => y)) * 1.1));
      const y = (value) => height * (1 - clamp(value / scale, 0, 1));
      series.setAttribute('points', key ? samples.map((value, i) => width * i / 100 + ',' + y(value)).join(' ') : '');
      axis.textContent = mode === 'speed' ? scale + '×' : '100%';
      title.textContent = key ? segment.label : '选一个关键帧查看进入它的曲线';
      times.textContent = key ? segment.from + ' → ' + segment.to +
        (!segment.moving ? ' · 保持取景' : mode === 'speed' ? ' · 相对平均速度' : ' · 变化进度') : '';
      presets.hidden = !segment?.moving;
      if (key) presets.value = key.bezier ? 'custom' : key.ease || 'smooth';
      handles.forEach((handle, index) => {
        const [source, value] = control[index];
        const x = segment ? segment.toView(source) : source;
        handle.hidden = !segment?.moving;
        handle.style.left = x * 100 + '%';
        handle.style.top = y(value) / height * 100 + '%';
        const line = lines[index];
        line.style.display = segment?.moving && mode === 'value' ? '' : 'none';
        line.setAttribute('x1', index * width);
        line.setAttribute('y1', index ? 0 : height);
        line.setAttribute('x2', x * width);
        line.setAttribute('y2', y(value));
      });
    }

    function adjust(index, localX, heightValue, values, key) {
      const x = clamp(localX, 0.02, 0.98);
      const slope = heightValue / Math.max(endRate(index), 0.001);
      const y = mode === 'value' ? heightValue : index === 0 ? slope * x : 1 - slope * (1 - x);
      values[index * 2] = x;
      values[index * 2 + 1] = clamp(y, 0, 1);
      actions.update(key, { bezier: values });
    }

    panel.querySelectorAll('[data-curve-mode]').forEach((button) => {
      button.addEventListener('click', () => {
        mode = button.dataset.curveMode;
        panel.querySelectorAll('[data-curve-mode]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
        draw();
      });
    });
    presets.addEventListener('change', () => {
      const before = actions.snapshot();
      actions.update(segment.key, { ease: presets.value });
      actions.record(before);
    });
    handles.forEach((handle, index) => {
      handle.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || !segment) return;
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        const rect = plot.getBoundingClientRect();
        const key = segment.key;
        const values = key.bezier || handlesFor[key.ease || 'smooth'];
        const [anchorX, anchorY] = controlPositions(values)[index];
        drag = { before: actions.snapshot(), values: [...values], anchor: [segment.toView(anchorX), anchorY],
          key, scale, rect, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
      });
      handle.addEventListener('pointermove', (event) => {
        if (drag?.pointerId !== event.pointerId) return;
        const x = segment.fromView(clamp(drag.anchor[0] + (event.clientX - drag.x) / drag.rect.width, 0, 1));
        const y = clamp(drag.anchor[1] - (event.clientY - drag.y) / drag.rect.height * drag.scale, 0, drag.scale);
        adjust(index, x, y, [...drag.values], drag.key);
      });
      handle.addEventListener('lostpointercapture', () => {
        if (!drag) return;
        const before = drag.before;
        drag = undefined;
        actions.record(before);
        draw();
      });
      handle.addEventListener('keydown', (event) => {
        if (!segment || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        const key = segment.key;
        const values = [...(key.bezier || handlesFor[key.ease || 'smooth'])];
        const [x, y] = controlPositions(values)[index];
        const dx = event.key === 'ArrowLeft' ? -0.02 : event.key === 'ArrowRight' ? 0.02 : 0;
        const dy = event.key === 'ArrowDown' ? -0.05 : event.key === 'ArrowUp' ? 0.05 : 0;
        const before = actions.snapshot();
        adjust(index, segment.fromView(clamp(segment.toView(x) + dx, 0, 1)), clamp(y + dy, 0, scale), values, key);
        actions.record(before);
      });
    });
    return {
      show(on) { panel.hidden = !on; if (on) draw(); },
      get open() { return !panel.hidden; },
      setSegment(next) {
        if (segment?.key === next?.key && segment?.from === next?.from && segment?.to === next?.to) return;
        segment = next;
        if (!panel.hidden) draw();
      },
    };
  }

  window.FloraCameraCurve = { mount };
})();
