(function (root, factory) {
  const editor = factory();
  if (typeof module === 'object' && module.exports) module.exports = editor;
  else root.MotionCurveEditor = editor;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const colors = Object.freeze({ primary: '#0d0d0d', secondary: '#10a37f', x: '#e5484d' });
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const sampleCache = new WeakMap();
  const pointCount = 160;

  function samplesFor(sampler) {
    let samples = sampleCache.get(sampler);
    if (!samples) {
      samples = Array.from({ length: pointCount + 1 }, (_, i) => sampler(i / pointCount));
      sampleCache.set(sampler, samples);
    }
    return samples;
  }

  function format(value) {
    return Number(value.toFixed(3)).toString();
  }

  function create({ canvas, onChange, onSeek, onCommit, onReadout }) {
    const ctx = canvas.getContext('2d');
    const events = new AbortController();
    let model;
    let geometry;
    let handles = [];
    let hover = null;
    let hoverX = null;
    let selected = null;
    let gesture = null;
    let ripple = null;
    let rippleFrame = 0;

    function line(x1, y1, x2, y2, color, width = 1) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    function circle(x, y, radius, fill, stroke, width = 1.5) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    function text(label, x, y, align = 'center', color = '#5d5d5d') {
      ctx.font = '10px ui-monospace, "PingFang SC", monospace';
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y);
    }

    function pill(x, y, label, filled) {
      ctx.font = '10px ui-monospace, "PingFang SC", monospace';
      const width = ctx.measureText(label).width + 14;
      const left = clamp(x - width / 2, 4, Math.max(4, geometry.width - width - 4));
      const top = clamp(y, 4, geometry.height - 23);
      ctx.beginPath();
      ctx.roundRect(left, top, width, 19, 8);
      ctx.fillStyle = filled ? '#0d0d0d' : '#fff';
      ctx.fill();
      ctx.strokeStyle = '#dddddd';
      ctx.lineWidth = filled ? 0.5 : 1;
      ctx.stroke();
      text(label, left + width / 2, top + 10, 'center', filled ? '#fff' : '#0d0d0d');
    }

    function draw(next) {
      if (next.key !== model?.key || next.mode !== model?.mode) {
        const pointer = gesture?.pointer;
        gesture = null;
        if (pointer != null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
        selected = hover = hoverX = ripple = null;
        canvas.style.cursor = '';
      }
      model = next;
      paint();
    }

    function paint() {
      if (!model?.segments.length) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (width < 100 || height < 68) return;
      const dpr = Math.min(2, rootDevicePixelRatio());
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const speed = model.mode === 'speed';
      const { segments, unit, reference = false } = model;
      const visible = { left: speed ? 56 : 40, right: width - 14, top: 20, bottom: height - 25 };
      const plotWidth = visible.right - visible.left;
      const plotHeight = visible.bottom - visible.top;
      const start = segments[0].start;
      const end = Math.max(...segments.map((segment) => segment.start + segment.duration));
      const totalDistance = segments.reduce((sum, segment) => sum + (segment.valueWeight ?? Math.abs(segment.distance)), 0);
      const scaleX = (time) => visible.left + (time - start) / (end - start) * plotWidth;
      let offset = 0;
      const tracks = segments.map((segment, i) => {
        const weight = segment.valueWeight ?? Math.abs(segment.distance);
        const advance = totalDistance > 0 ? weight / totalDistance : 1 / segments.length;
        const track = {
          segment, offset, advance, scale: Math.abs(segment.distance) / segment.duration,
          x: scaleX(segment.start), w: scaleX(segment.start + segment.duration) - scaleX(segment.start),
          color: segment.color ?? (i % 2 ? colors.secondary : colors.primary),
        };
        offset += advance;
        return track;
      });
      let peak = 0;
      let low = 0;
      let high = 1;
      for (const track of tracks) {
        const { segment, scale } = track;
        const included = [{ sampler: segment.sampler, scale }];
        if (segment.comparison) included.push({
          sampler: segment.comparison.sampler,
          scale: Math.abs(segment.comparison.distance) / segment.duration,
        });
        for (const curve of included) {
          for (const sample of samplesFor(curve.sampler)) {
            if (speed) peak = Math.max(peak, Math.abs(sample.slope) * curve.scale);
            else {
              const value = track.offset + sample.progress * track.advance;
              low = Math.min(low, value);
              high = Math.max(high, value);
            }
          }
        }
        if (!speed) {
          for (const y of [segment.bezier[1], segment.bezier[3]]) {
            const value = track.offset + y * track.advance;
            low = Math.min(low, value);
            high = Math.max(high, value);
          }
        }
      }
      if (speed) {
        const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, peak)));
        high = Math.max(1, Math.ceil(peak * 1.14 / magnitude * 2) * magnitude / 2);
      }
      if (gesture?.handle) ({ low, high } = gesture.range);
      const yFor = (value) => visible.bottom - clamp((value - low) / (high - low), 0, 1) * plotHeight;
      geometry = { ...visible, width, height, tracks, start, end, low, high, scaleX, yFor };
      handles = [];

      for (let i = 0; i <= 4; i++) {
        const value = mix(low, high, i / 4);
        const y = yFor(value);
        line(visible.left, y, visible.right, y, i === 0 ? '#d9d9d9' : '#ebebeb');
        if (i % 2 === 0) {
          text(speed ? Math.round(value) + (i === 0 ? ' ' + unit : '') : Math.round(value * 100) + '%',
            visible.left - 6, y, 'right');
        }
      }
      if (speed && reference) text('参考速度', visible.left, 9, 'left');

      const cuts = model.cut == null ? tracks.slice(1).map((track) => track.segment.start) : [model.cut];
      for (const cut of cuts) {
        const x = scaleX(cut);
        ctx.setLineDash([3, 3]);
        line(x, visible.top, x, visible.bottom, '#adadad');
        ctx.setLineDash([]);
        text('切点', x, 9, 'center', colors.primary);
      }
      for (const track of tracks) {
        const { segment, x, w, color } = track;
        if (w > 105) text(segment.label + ' · ' + segment.duration.toFixed(2) + 's', x + w / 2, height - 10, 'center', color);
        else if (w > 50) text(segment.duration.toFixed(2) + 's', x + w / 2, height - 10);
        if (segment.comparison) drawCurve(track, segment.comparison);
        drawCurve(track);
      }
      for (const track of tracks) {
        drawHandle(track, 0);
        drawHandle(track, 2);
      }

      const time = clamp(model.time, start, end);
      const actual = sampleAt(time, model.sampleTime ?? time);
      line(actual.x, visible.top, actual.x, visible.bottom, '#8f8f8f');
      circle(actual.x, actual.y, 3.8, actual.color, '#fff');

      if (hoverX !== null && hover === null && !gesture?.handle) {
        const timeAtHover = timeForX(hoverX);
        const sample = sampleAt(timeAtHover, timeAtHover);
        ctx.setLineDash([2, 3]);
        line(sample.x, visible.top, sample.x, visible.bottom, '#9c9c9c');
        ctx.setLineDash([]);
        circle(sample.x, sample.y, 4, '#fff', sample.color);
        pill(sample.x, visible.top - 15, (timeAtHover - (model.origin ?? start)).toFixed(2) + 's · ' + sample.label, false);
      }
      const active = handles.find((handle) => handle.id === (gesture?.handle?.id ?? hover ?? selected));
      if (active && (hover || gesture?.handle || canvas.matches(':focus-visible'))) pill(active.x, active.y - 26, active.tip, true);
      if (ripple) {
        const age = (performance.now() - ripple.ts) / 250;
        if (age < 1) {
          ctx.save();
          ctx.globalAlpha = (1 - age) * 0.55;
          circle(ripple.x, ripple.y, 4 + 14 * age, 'transparent', ripple.color);
          ctx.restore();
        } else ripple = null;
      }
      onReadout?.(active?.tip ?? '');
    }

    function drawCurve(track, comparison = null) {
      const { segment, x, w, color } = track;
      const curve = comparison ?? segment;
      const samples = samplesFor(curve.sampler);
      const scale = Math.abs(curve.distance) / segment.duration;
      const speed = model.mode === 'speed';
      function trace() {
        samples.forEach(({ progress, slope }, i) => {
          const px = x + (i / pointCount) * w;
          const py = geometry.yFor(speed ? Math.abs(slope) * scale : track.offset + progress * track.advance);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
      }
      if (speed && !comparison) {
        const gradient = ctx.createLinearGradient(0, geometry.top, 0, geometry.bottom);
        gradient.addColorStop(0, color + '36');
        gradient.addColorStop(1, color + '04');
        ctx.beginPath();
        trace();
        ctx.lineTo(x + w, geometry.bottom);
        ctx.lineTo(x, geometry.bottom);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();
      }
      ctx.beginPath();
      trace();
      ctx.strokeStyle = comparison?.color ?? color;
      ctx.lineWidth = comparison ? 1.35 : 2.15;
      ctx.stroke();
    }

    function drawHandle(track, index) {
      const { segment, x, w, color, offset, advance, scale } = track;
      const bezier = segment.bezier;
      const end = index === 2;
      const u = end ? 1 : 0;
      const id = segment.id + '-p' + (end ? '2' : '1');
      const active = id === (gesture?.handle?.id ?? hover ?? selected);
      const hx = x + bezier[index] * w;
      const speed = model.mode === 'speed';
      const velocity = Math.abs(segment.sampler(u).slope) * scale;
      const hy = geometry.yFor(speed ? velocity : offset + bezier[index + 1] * advance);
      const ay = speed ? hy : geometry.yFor(offset + u * advance);
      const influence = end ? 1 - bezier[index] : bezier[index];
      const tip = speed
        ? segment.label + ' · ' + (end ? '止速 ' : '起速 ') + Math.round(velocity) + ' ' + model.unit + ' · ' + Math.round(influence * 100) + '%'
        : segment.label + ' · P' + (end ? '2' : '1') + ' [' + format(bezier[index]) + ', ' + format(bezier[index + 1]) + ']';
      line(x + u * w, ay, hx, hy, active ? color : color + '70', active ? 1.8 : 1.1);
      circle(x + u * w, ay, 2.5, color, color, 1);
      circle(hx, hy, active ? 5.3 : 4.5, active ? color : '#fff', color);
      handles.push({ id, track, x: hx, y: hy, index, tip });
    }

    function timeForX(x) {
      const { start, end, left, right } = geometry;
      return mix(start, end, clamp((x - left) / (right - left), 0, 1));
    }

    function sampleAt(time, sampledTime) {
      const { tracks, scaleX, yFor } = geometry;
      const track = tracks.length === 2 && model.cut != null
        ? tracks[time < model.cut ? 0 : 1]
        : tracks.find(({ segment }) => time < segment.start + segment.duration) ?? tracks[tracks.length - 1];
      const { segment, scale, offset, advance, color } = track;
      const sample = segment.sampler(clamp((sampledTime - segment.start) / segment.duration, 0, 1));
      const value = model.mode === 'speed' ? Math.abs(sample.slope) * scale : offset + sample.progress * advance;
      return { x: scaleX(time), y: yFor(value), color, label: segment.label };
    }

    function point(event) {
      const { left, top } = canvas.getBoundingClientRect();
      return { x: event.clientX - left, y: event.clientY - top };
    }

    function matchHandle({ x, y }) {
      let match;
      let distance = 12;
      for (const handle of handles) {
        const gap = Math.hypot(x - handle.x, y - handle.y);
        if (gap < distance) {
          distance = gap;
          match = handle;
        }
      }
      return match;
    }

    function edit(handle, dx, dy, range) {
      if (!dx && !dy && !gesture?.changed) return false;
      const { track, index } = handle;
      const { segment, w, offset, advance, scale } = track;
      const bezier = [...segment.bezier];
      const x = dx ? clamp(bezier[index] + dx / w, 0.01, 0.99) : bezier[index];
      const value = range.low + (1 - (handle.y + dy - range.top) / (range.bottom - range.top)) * (range.high - range.low);
      if (dx) bezier[index] = Number(x.toFixed(3));
      if (model.mode === 'speed' && scale > 0 && (dx || dy)) {
        const flat = Math.abs(handle.y + dy - range.bottom) < 7;
        const velocity = dy ? (flat ? 0 : clamp(value, 0, range.high * 1.15)) : Math.abs(segment.sampler(index / 2).slope) * scale;
        const slope = velocity / scale;
        bezier[index + 1] = Number(clamp(index === 0 ? slope * x : 1 - slope * (1 - x), 0, 1).toFixed(3));
      } else if (model.mode === 'value' && dy && advance > 0) {
        bezier[index + 1] = Number(clamp((value - offset) / advance, 0, 1).toFixed(3));
      }
      onChange(segment.id, bezier);
      return true;
    }

    function animateRipple() {
      paint();
      rippleFrame = ripple ? requestAnimationFrame(animateRipple) : 0;
    }

    function listen(name, fn) {
      canvas.addEventListener(name, fn, { signal: events.signal });
    }

    listen('pointerdown', (event) => {
      if (!geometry || event.button !== 0 || gesture) return;
      const pt = point(event);
      const handle = matchHandle(pt);
      if (!handle && (pt.x < geometry.left - 8 || pt.x > geometry.right + 8)) return;
      canvas.focus({ preventScroll: true });
      gesture = { pointer: event.pointerId, point: pt, handle, range: geometry, changed: false };
      selected = hover = handle?.id ?? null;
      hoverX = handle ? null : pt.x;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = handle ? 'grabbing' : 'ew-resize';
      if (handle) paint();
      else {
        const time = timeForX(pt.x);
        ripple = { ...sampleAt(time, time), ts: performance.now() };
        if (!rippleFrame) rippleFrame = requestAnimationFrame(animateRipple);
        onSeek(time);
      }
    });
    listen('pointermove', (event) => {
      if (!geometry || (gesture && gesture.pointer !== event.pointerId)) return;
      const pt = point(event);
      if (gesture?.handle) {
        const changed = edit(gesture.handle, pt.x - gesture.point.x, pt.y - gesture.point.y, gesture.range);
        if (gesture) gesture.changed = changed || gesture.changed;
      } else if (gesture) {
        hoverX = pt.x;
        onSeek(timeForX(pt.x));
      } else {
        hover = matchHandle(pt)?.id ?? null;
        hoverX = !hover && pt.x >= geometry.left && pt.x <= geometry.right ? pt.x : null;
        canvas.style.cursor = hover ? 'grab' : hoverX !== null ? 'ew-resize' : '';
        paint();
      }
    });
    function finish(event) {
      if (gesture?.pointer !== event.pointerId) return;
      const { changed, handle } = gesture;
      gesture = null;
      if (event.type === 'pointerup' && !handle) onSeek(timeForX(point(event).x));
      canvas.style.cursor = hover ? 'grab' : 'ew-resize';
      if (changed) onCommit?.();
      paint();
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(type, finish);
    listen('pointerleave', () => {
      if (gesture) return;
      hover = hoverX = null;
      canvas.style.cursor = '';
      paint();
    });
    listen('keydown', (event) => {
      if (!handles.length || gesture) return;
      const key = event.key;
      const index = handles.findIndex((handle) => handle.id === selected);
      if (key === '[' || key === ']') {
        const next = index < 0 ? (key === '[' ? handles.length - 1 : 0) : (index + (key === '[' ? -1 : 1) + handles.length) % handles.length;
        selected = handles[next].id;
        hover = hoverX = null;
        event.preventDefault();
        event.stopPropagation();
        paint();
        return;
      }
      const dx = Number(key === 'ArrowRight') - Number(key === 'ArrowLeft');
      const dy = Number(key === 'ArrowDown') - Number(key === 'ArrowUp');
      if (!dx && !dy) return;
      event.preventDefault();
      event.stopPropagation();
      const step = event.shiftKey ? 0.05 : 0.01;
      if (index < 0) {
        if (dx) onSeek(clamp(model.time + dx * step, geometry.start, geometry.end));
        return;
      }
      const handle = handles[index];
      if (edit(handle, dx * handle.track.w * step, dy * (geometry.bottom - geometry.top) * step, geometry)) onCommit?.();
    });

    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return Object.freeze({
      draw,
      getGeometry: () => geometry,
      getHandles: () => handles.map(({ id, x, y }) => ({ id, x, y })),
      destroy() {
        const pointer = gesture?.pointer;
        gesture = null;
        if (pointer != null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
        events.abort();
        observer.disconnect();
        if (rippleFrame) cancelAnimationFrame(rippleFrame);
      },
    });
  }

  function rootDevicePixelRatio() {
    return typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
  }

  return Object.freeze({ create, colors });
});
