(() => {
  'use strict';

  window.addNumberScrub = (field, { preview, commit, unitsPerPixel } = {}) => {
    const wrapper = document.createElement('span');
    const grip = document.createElement('span');
    wrapper.className = 'scrub-field';
    grip.className = 'duration-grip';
    grip.textContent = '↔';
    grip.title = '按住左右拖动';
    grip.setAttribute('aria-hidden', 'true');
    field.before(wrapper);
    wrapper.append(field, grip);
    let drag;
    const measure = () => field.style.setProperty('--number-ch', Math.max(3, field.value.length));
    field.addEventListener('input', measure);
    grip.addEventListener('pointerdown', event => {
      if (event.button !== 0 || field.disabled || !Number.isFinite(field.valueAsNumber)) return;
      event.preventDefault();
      drag = { id: event.pointerId, x: event.clientX, value: field.valueAsNumber, changed: false };
      grip.setPointerCapture(event.pointerId);
    });
    grip.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id) return;
      const step = Number(field.step);
      const min = Number(field.min || 0);
      const raw = drag.value + (event.clientX - drag.x) * (unitsPerPixel ?? step / 8);
      const snapped = min + Math.round((raw - min) / step) * step;
      const value = Number(Math.max(min, Math.min(Number(field.max || Infinity), snapped)).toFixed(4));
      if (value === field.valueAsNumber) return;
      field.value = value;
      drag.changed = value !== drag.value;
      measure();
      preview(value);
    });
    grip.addEventListener('lostpointercapture', event => {
      if (event.pointerId !== drag?.id) return;
      const changed = drag.changed;
      drag = undefined;
      if (changed) commit();
    });
    measure();
    return { measure, grip };
  };
})();
