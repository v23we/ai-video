class TimelineUI {
  constructor(container, options) {
    this.root = container;
    this.options = options;
    this.duration = 1;
    this.fps = 30;
    this.time = 0;
    this.zoom = 1;
    this.loop = { enabled: false, in: 0, out: 1 };
    this.root.innerHTML = `
      <div class="tl-toolbar">
        <div class="tl-tools-left">
          <button class="tl-btn" id="tl-btn-fit">适应窗口</button>
          <button class="tl-btn" id="tl-btn-in" title="快捷键 I">设入点</button>
          <button class="tl-btn" id="tl-btn-out" title="快捷键 O">设出点</button>
          <button class="tl-btn" id="tl-btn-loop" title="快捷键 L" aria-pressed="false">循环区间</button>
          <button class="tl-btn" id="tl-btn-clear-loop">清除区间</button>
          <span id="tl-loop-range" class="tl-zoom-val"></span>
        </div>
        <label class="tl-tools-right">时间轴缩放 <input id="tl-zoom-slider" class="tl-slider" type="range" min="1" max="16" step="0.25" value="1"></label>
      </div>
      <div class="tl-scroll">
        <div class="tl-content">
          <div class="tl-ruler" aria-label="时间标尺"><div class="tl-ticks"></div></div>
          <div class="tl-lanes"></div>
          <div class="tl-loop-band"></div><div class="tl-needle"></div>
        </div>
      </div>`;
    const find = selector => this.root.querySelector(selector);
    this.scroll = find('.tl-scroll');
    this.content = find('.tl-content');
    this.ruler = find('.tl-ruler');
    this.ticks = find('.tl-ticks');
    this.lanes = find('.tl-lanes');
    this.needle = find('.tl-needle');
    this.band = find('.tl-loop-band');
    this.loopBtn = find('#tl-btn-loop');
    this.loopText = find('#tl-loop-range');
    this.zoomInput = find('#tl-zoom-slider');
    find('#tl-btn-fit').onclick = () => this.setZoom(1);
    find('#tl-btn-in').onclick = () => this.setLoopIn(this.time);
    find('#tl-btn-out').onclick = () => this.setLoopOut(this.time);
    this.loopBtn.onclick = () => this.toggleLoop();
    find('#tl-btn-clear-loop').onclick = () => this.resetLoop();
    this.zoomInput.oninput = () => this.setZoom(Number(this.zoomInput.value));
    this.scroll.addEventListener('scroll', () => this.drawRuler());
    this.scroll.addEventListener('wheel', event => {
      if (!event.altKey && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      this.setZoom(this.zoom + (event.deltaY < 0 ? 0.5 : -0.5));
    }, { passive: false });
    this.content.addEventListener('pointerdown', event => this.startPointer(event));
    this.content.addEventListener('pointermove', event => this.movePointer(event));
    this.content.addEventListener('pointerup', event => this.endPointer(event));
    this.content.addEventListener('pointercancel', () => this.cancelPointer());
    new ResizeObserver(() => this.resize()).observe(this.scroll);
  }

  setData({ duration, fps, groups, selected }) {
    const useFull = Math.abs(this.loop.out - this.duration) < 1e-8;
    this.duration = duration;
    this.fps = fps;
    this.groups = groups;
    this.selected = selected;
    const gap = Math.min(duration, 1 / fps);
    this.loop.in = Math.min(this.loop.in, duration - gap);
    this.loop.out = useFull ? duration : Math.min(duration, Math.max(this.loop.out, this.loop.in + gap));
    this.updateLoop();
    this.renderTracks();
    this.resize();
  }

  renderTracks() {
    this.lanes.replaceChildren();
    this.entries = new Map();
    for (const group of this.groups ?? []) {
      const row = document.createElement('div');
      row.className = 'tl-lane';
      const label = document.createElement('span');
      label.className = 'tl-lane-name';
      label.textContent = group.label;
      row.append(label);
      for (const item of group.items) {
        const element = document.createElement('button');
        const marker = item.end <= item.start;
        element.type = 'button';
        element.className = `tl-item tl-${group.type}`;
        element.classList.toggle('is-marker', marker);
        element.classList.toggle('selected', group.type === 'clip' && item.id === this.selected);
        element.dataset.item = String(this.entries.size);
        element.title = `${item.label} · ${item.start.toFixed(3)} s`;
        element.textContent = item.label;
        if (item.canDuration && !marker) {
          const handle = document.createElement('span');
          handle.className = 'tl-trim';
          handle.title = '拖动右边缘调整时长';
          element.append(handle);
        }
        element.addEventListener('click', e => {
          if (e.detail === 0) this.options.onSelect(item, group.type);
        });
        this.entries.set(element.dataset.item, { item, element, type: group.type });
        row.append(element);
      }
      this.lanes.append(row);
    }
  }

  select(id) {
    this.selected = id;
    for (const { item, element, type } of this.entries.values()) {
      element.classList.toggle('selected', type === 'clip' && item.id === id);
    }
  }

  pixel(time) { return time * this.pps; }

  resize() {
    this.pps = Math.max(1, this.scroll.clientWidth - 108) / this.duration * this.zoom;
    this.content.style.setProperty('--tl-width', `${this.pixel(this.duration)}px`);
    for (const { item, element } of this.entries?.values() ?? []) this.placeItem(element, item.start, item.end);
    this.drawRuler();
    this.drawPosition();
  }

  placeItem(element, start, end) {
    const position = Math.min(this.pixel(start), Math.max(0, this.pixel(this.duration) - 6));
    const width = Math.max(end > start ? 10 : 7, this.pixel(end - start));
    element.style.left = `${position}px`;
    element.style.width = `${width}px`;
  }

  drawRuler() {
    const candidates = [1 / this.fps, 5 / this.fps, 0.25, 0.5, 1, 2, 5, 10, 20, 30, 60, 120, 300];
    const step = candidates.find(n => this.pixel(n) >= 88) ?? 600;
    const left = Math.max(0, this.scroll.scrollLeft / this.pps);
    const right = Math.min(this.duration, (this.scroll.scrollLeft + this.scroll.clientWidth) / this.pps + step);
    const labels = [];
    for (let i = Math.floor(left / step); i * step <= right; i++) {
      const t = i * step;
      const tick = document.createElement('span');
      tick.className = 'tl-tick';
      tick.style.left = `${this.pixel(t)}px`;
      tick.textContent = `${Number(t.toFixed(2))}s · ${Math.round(t * this.fps)}f`;
      labels.push(tick);
    }
    this.ticks.replaceChildren(...labels);
    this.content.style.setProperty('--tl-grid', `${this.pixel(step) / 4}px`);
  }

  setZoom(value) {
    this.zoom = Math.min(16, Math.max(1, value));
    this.zoomInput.value = this.zoom;
    if (this.zoom === 1) this.scroll.scrollLeft = 0;
    this.resize();
    this.setTime(this.time);
  }

  setTime(t) {
    this.time = t;
    this.drawPosition();
    const x = this.pixel(t);
    const visible = this.scroll.clientWidth - 100;
    if (x < this.scroll.scrollLeft) this.scroll.scrollLeft = Math.max(0, x - 35);
    if (x > this.scroll.scrollLeft + visible) this.scroll.scrollLeft = x - visible + 35;
  }

  drawPosition() {
    this.needle.style.left = `${this.pixel(this.time)}px`;
    this.band.hidden = !this.loop.enabled;
    this.band.style.left = `${this.pixel(this.loop.in)}px`;
    this.band.style.width = `${this.pixel(this.loop.out - this.loop.in)}px`;
  }

  updateLoop() {
    this.loopBtn.classList.toggle('active', this.loop.enabled);
    this.loopBtn.setAttribute('aria-pressed', this.loop.enabled);
    this.loopText.textContent = this.loop.enabled ? `${this.loop.in.toFixed(2)}–${this.loop.out.toFixed(2)} s` : '';
    this.options.onLoopChange?.(this.loop);
    this.drawPosition();
  }

  setLoopRange(start, end) {
    const gap = Math.min(this.duration, 1 / this.fps);
    const inPoint = Math.max(0, Math.min(this.duration - gap, start));
    const outPoint = Math.min(this.duration, Math.max(inPoint + gap, end));
    this.loop = { enabled: true, in: inPoint, out: outPoint };
    this.updateLoop();
  }

  setLoopIn(t) {
    this.loop.in = Math.min(t, this.loop.out - Math.min(this.duration, 1 / this.fps));
    this.loop.enabled = true;
    this.updateLoop();
  }

  setLoopOut(t) {
    this.loop.out = Math.max(t, this.loop.in + Math.min(this.duration, 1 / this.fps));
    this.loop.enabled = true;
    this.updateLoop();
  }

  toggleLoop() {
    this.loop.enabled = !this.loop.enabled;
    this.updateLoop();
  }

  resetLoop() {
    this.loop = { enabled: false, in: 0, out: this.duration };
    this.updateLoop();
  }

  pointerTime(event) {
    return Math.max(0, Math.min(this.duration, (event.clientX - this.content.getBoundingClientRect().left) / this.pps));
  }

  startPointer(event) {
    if (event.button !== 0 || event.target.closest('.tl-lane-name')) return;
    const element = event.target.closest('[data-item]');
    this.drag = { id: event.pointerId, time: this.pointerTime(event), x: event.clientX,
      entry: this.entries.get(element?.dataset.item), trim: event.target.classList.contains('tl-trim') };
    this.content.setPointerCapture(event.pointerId);
    if (!this.drag.entry) this.options.onSeek(this.drag.time);
    event.preventDefault();
  }

  movePointer(event) {
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    const t = this.pointerTime(event);
    if (!drag.entry) return this.options.onSeek(t);
    const { item, element } = drag.entry;
    if (!(drag.trim ? item.canDuration : item.timing) || Math.abs(event.clientX - drag.x) < 3 && !drag.moved) return;
    drag.moved = true;
    const delta = t - drag.time;
    drag.delta = delta;
    const start = drag.trim ? item.start : Math.max(0, Math.min(this.duration - (item.end - item.start), item.start + delta));
    const end = drag.trim ? Math.max(start + 1 / this.fps, Math.min(this.duration, item.end + delta)) : start + item.end - item.start;
    this.placeItem(element, start, end);
  }

  endPointer(event) {
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    this.cancelPointer();
    if (!drag.entry) return;
    const { item, type } = drag.entry;
    if (drag.moved) this.options.onEdit(item, drag.trim, drag.delta);
    else this.options.onSelect(item, type);
  }

  cancelPointer() {
    const entry = this.drag?.entry;
    if (entry) this.placeItem(entry.element, entry.item.start, entry.item.end);
    this.drag = null;
  }
}
window.TimelineUI = TimelineUI;
