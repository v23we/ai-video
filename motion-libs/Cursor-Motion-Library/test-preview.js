(() => {
  const sequences = window.CursorTestSequence;
  let sequence = sequences;
  const fps = 30;
  const slider = document.getElementById('frame');
  const play = document.getElementById('play');
  const time = document.getElementById('time');
  const dragShapes = window.CursorDragReferenceShapes;
  const pointer = (dragShapes ?? window.CursorGlyphs).createCursor(document.getElementById('stage'),
    dragShapes ? { alignBadgeToTail: true } : undefined);
  const color = document.getElementById('timeline-color');
  const pointerName = document.getElementById('pointer-name');
  const track = document.getElementById('events');
  const eventLibrary = document.getElementById('event-library');
  const copyEvent = document.getElementById('copy-event');
  const timeline = document.getElementById('timeline');
  const scroll = document.getElementById('timeline-scroll');
  const ruler = document.getElementById('ruler');
  const playhead = document.getElementById('playhead');
  const playheadHandle = document.getElementById('playhead-handle');
  const popup = document.getElementById('event-popup');
  const name = document.getElementById('event-name');
  const input = document.getElementById('event-duration');
  const overlayTrack = document.getElementById('overlay-events');
  const effectChoice = document.getElementById('effect-choice');
  const effectCategories = document.getElementById('effect-categories');
  const removeEffect = document.getElementById('remove-effect');
  const effectActions = document.getElementById('effect-actions');
  const popupHeading = document.getElementById('event-popup-heading');
  const eventFields = document.getElementById('event-fields');
  const eventNumbers = document.getElementById('event-numbers');
  const effectOffset = document.getElementById('effect-offset');
  const offset = document.getElementById('overlay-offset');
  const wigglePanel = document.getElementById('event-wiggle');
  const wiggleInputs = [...wigglePanel.querySelectorAll('[data-wiggle]')];
  const store = window.CursorPresetStore;
  const presetList = document.getElementById('event-preset');
  const presetRow = document.getElementById('event-preset-row');
  const scrubbers = [];
  const overlays = {};
  const wigglePreset = (window.CursorDragReferenceActionsEngine ?? window.IndependentCursorActions).getActionPreset('wiggle');
  const wiggleButton = document.createElement('button');
  wiggleButton.type = 'button';
  wiggleButton.textContent = wigglePreset.title;
  effectCategories.append(wiggleButton);
  let durations = [...sequences.defaults];
  const order = [...sequences.defaultOrder];
  let selected = -1;
  let overlaySelected = false;
  let choosingEffect = false;
  let pendingTime = 0;
  let overlayId = 0;
  let current = 0;
  let request = 0;
  let startTime;
  let playUntil;

  const blocks = [];
  function buildMainBlock({ label }, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    const short = label.endsWith('单击') ? '击' : label.endsWith('停驻') ? '停' : label.replace('并朝向中心', '').replace('并恢复默认朝向', '');
    button.textContent = short;
    button.className = short === '击' ? 'click-event' : short === '停' ? 'hold-event' : '';
    button.addEventListener('click', () => openEvent(index));
    if (eventLibrary) bindCopyDrag(button, () => ({ template: order[index], duration: durations[index] }));
    bindResize(button, index, false);
    return button;
  }
  const overlayBlocks = [];
  const activeButton = () => (overlaySelected ? overlayBlocks : blocks)[selected];
  const activeEvent = () => overlaySelected ? sequence.effects[selected] : sequence.events[selected];
  function positionPopup() {
    if (popup.hidden) return;
    const button = activeButton();
    const x = (button ? button.getBoundingClientRect().left
      : overlayTrack.getBoundingClientRect().left + pendingTime / sequence.duration * overlayTrack.clientWidth)
      - scroll.getBoundingClientRect().left;
    popup.style.left = Math.max(0, Math.min(x, scroll.clientWidth - popup.offsetWidth)) + 'px';
  }

  function markSelection() {
    for (const [items, overlay] of [[blocks, false], [overlayBlocks, true]]) {
      items.forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected && overlay === overlaySelected)));
    }
  }

  function showFields() {
    const event = activeEvent();
    name.textContent = overlaySelected ? wigglePreset.title : event.label;
    effectChoice.hidden = !choosingEffect;
    popupHeading.hidden = choosingEffect;
    eventFields.hidden = choosingEffect || !event;
    presetRow.hidden = choosingEffect || !event?.wiggle;
    if (!presetRow.hidden) store.fill(presetList, 'wiggle');
    effectActions.hidden = !overlaySelected || !event;
    if (copyEvent) copyEvent.hidden = choosingEffect || !event;
    popup.classList.toggle('compact-event', choosingEffect || (!overlaySelected && !event?.wiggle));
    eventNumbers.hidden = !event;
    effectOffset.hidden = !overlaySelected;
    input.value = event?.duration.toFixed(2) ?? '';
    offset.value = (event?.at ?? pendingTime).toFixed(2);
    wigglePanel.hidden = !event?.wiggle;
    if (event?.wiggle) {
      for (const field of wiggleInputs) field.value = event.wiggle[field.dataset.wiggle];
    }
    for (const scrubber of scrubbers) scrubber.measure();
  }

  function openEvent(index, overlay = false) {
    pause();
    selected = index;
    overlaySelected = overlay;
    presetList.value = '';
    choosingEffect = false;
    showFields();
    popup.hidden = false;
    markSelection();
    positionPopup();
    render(activeEvent().at);
    input.focus();
    input.select();
  }

  function closeEvent(restoreFocus = false) {
    if (selected < 0) return;
    const button = activeButton();
    selected = -1;
    popup.hidden = true;
    markSelection();
    if (restoreFocus) (button ?? overlayTrack).focus();
  }

  function updateSchedule() {
    slider.max = Math.ceil(sequence.duration * fps);
    playheadHandle.setAttribute('aria-valuemax', sequence.duration);
    timeline.style.width = 64 + Math.ceil(sequence.duration * 64) + 'px';
    blocks.forEach((button, index) => {
      const event = sequence.events[index];
      button.style.width = event.duration / sequence.duration * 100 + '%';
      button.title = `${event.at.toFixed(2)} s · ${event.label} · ${event.duration.toFixed(2)} s`;
      button.setAttribute('aria-label', button.title);
    });
    overlayBlocks.forEach((overlay, id) => {
      const effect = sequence.effects[id];
      overlay.style.left = effect.at / sequence.duration * 100 + '%';
      overlay.style.width = effect.duration / sequence.duration * 100 + '%';
      overlay.title = `${effect.at.toFixed(2)} s · wiggle · ${effect.duration.toFixed(2)} s`;
      overlay.setAttribute('aria-label', overlay.title);
    });
    ruler.replaceChildren();
    const tickStep = Math.max(1, Math.ceil(sequence.duration / 20));
    for (let second = 0; second < sequence.duration; second += tickStep) {
      const tick = document.createElement('span');
      tick.style.left = second / sequence.duration * 100 + '%';
      tick.textContent = second + ' s';
      ruler.append(tick);
    }
    positionPopup();
    render(current);
  }

  function updateEvent(replay) {
    pause();
    rebuildSequence();
    updateSchedule();
    showFields();
    positionPopup();
    if (replay) replayEvent();
    else render(activeEvent()?.at ?? pendingTime);
  }

  function rebuildSequence() {
    sequence = sequences.create(durations, overlays, order);
  }

  function rebuildMainBlocks() {
    blocks.splice(0, blocks.length, ...sequence.events.map(buildMainBlock));
    track.replaceChildren(...blocks);
  }

  function insertionIndex(at) {
    const index = sequence.events.findIndex(event => at < event.at + event.duration / 2);
    return index < 0 ? order.length : index;
  }

  function insertMain(index, { template, duration }) {
    closeEvent();
    order.splice(index, 0, template);
    durations.splice(index, 0, duration);
    rebuildSequence();
    rebuildMainBlocks();
    updateSchedule();
    openEvent(index);
  }

  let draggedEvent;
  function clearDropTarget() {
    delete track.dataset.drop;
  }

  function bindCopyDrag(button, readEvent) {
    button.draggable = true;
    button.addEventListener('dragstart', event => {
      draggedEvent = readEvent();
      event.dataTransfer.setData('text/plain', button.textContent);
      event.dataTransfer.effectAllowed = 'copy';
      closeEvent();
    });
    button.addEventListener('dragend', () => {
      draggedEvent = undefined;
      clearDropTarget();
    });
  }

  if (eventLibrary) {
    let hasClick = false;
    sequences.events.forEach((event, template) => {
      const isClick = event.label.endsWith('单击');
      if (isClick && hasClick) return;
      hasClick ||= isClick;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = isClick ? '单击' : event.label;
      const spec = { template, duration: event.duration };
      bindCopyDrag(button, () => spec);
      button.addEventListener('click', () => insertMain(insertionIndex(current), spec));
      eventLibrary.append(button);
    });
    function indexAt(clientX) {
      const { left, width } = track.getBoundingClientRect();
      return insertionIndex((clientX - left) / width * sequence.duration);
    }
    track.addEventListener('dragover', event => {
      if (!draggedEvent) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      const index = indexAt(event.clientX);
      const last = sequence.events.at(-1);
      const at = sequence.events[index]?.at ?? last.at + last.duration;
      track.style.setProperty('--event-drop', `${at / sequence.duration * 100}%`);
      track.dataset.drop = '';
    });
    track.addEventListener('dragleave', event => {
      if (!track.contains(event.relatedTarget)) clearDropTarget();
    });
    track.addEventListener('drop', event => {
      if (!draggedEvent) return;
      event.preventDefault();
      const spec = draggedEvent;
      draggedEvent = undefined;
      clearDropTarget();
      insertMain(indexAt(event.clientX), spec);
    });
  }

  function replayEvent() {
    const event = activeEvent();
    if (!event) return;
    pause();
    render(event.at);
    start(Math.min(sequence.duration, event.at + event.duration));
  }

  presetList.addEventListener('change', () => {
    const event = activeEvent();
    if (!overlaySelected || !event?.wiggle || !presetList.value) return;
    const item = store.get('wiggle', presetList.value);
    if (!item) return;
    const { duration, wiggle } = item.options;
    overlays[selected] = { at: event.at, duration, wiggle: { ...event.wiggle, ...wiggle } };
    updateEvent(true);
  });
  window.addEventListener('storage', event => {
    if (event.key === store.key && !popup.hidden) showFields();
  });

  function render(seconds) {
    current = Math.max(0, Math.min(sequence.duration, seconds));
    const { label, ...state } = sequence.at(current);
    if (color) state.color = dragShapes.variants[color.value];
    if (pointerName) state.label = pointerName.value.trim();
    pointer.update(state, current);
    slider.value = Math.round(current * fps);
    playhead.style.left = track.offsetLeft + track.clientWidth * current / sequence.duration + 'px';
    time.value = `${current.toFixed(2)} / ${sequence.duration.toFixed(2)} s · ${label}`;
    slider.setAttribute('aria-valuetext', time.value);
    playheadHandle.setAttribute('aria-valuenow', current.toFixed(3));
    playheadHandle.setAttribute('aria-valuetext', time.value);
  }

  function pause() {
    cancelAnimationFrame(request);
    request = 0;
    play.textContent = '播放';
  }

  function tick(now) {
    startTime ??= now - current * 1000;
    render(Math.min(playUntil, (now - startTime) / 1000));
    if (current >= playUntil) pause();
    else request = requestAnimationFrame(tick);
  }

  function start(until = sequence.duration) {
    startTime = undefined;
    playUntil = until;
    play.textContent = '暂停';
    request = requestAnimationFrame(tick);
  }

  function toggle() {
    if (request) {
      pause();
      return;
    }
    if (current >= sequence.duration) render(0);
    start();
  }

  play.addEventListener('click', toggle);
  color?.addEventListener('change', () => render(current));
  pointerName?.addEventListener('input', () => render(current));
  document.addEventListener('click', event => {
    if (!popup.hidden && !popup.contains(event.target) && !event.target.closest('.event-track')) closeEvent();
  });
  popup.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeEvent(true);
    if (event.key === 'Enter' && event.target.matches('input')) event.target.blur();
  });
  scroll.addEventListener('scroll', positionPopup);
  window.addEventListener('resize', positionPopup);
  function chooseOverlay(at) {
    pause();
    selected = overlayId++;
    overlaySelected = true;
    pendingTime = at;
    choosingEffect = true;
    showFields();
    popup.hidden = false;
    markSelection();
    positionPopup();
    render(at);
    wiggleButton.focus();
  }
  overlayTrack.addEventListener('click', event => {
    if (event.target !== overlayTrack) return;
    const { left, width } = overlayTrack.getBoundingClientRect();
    const at = Math.max(0, Math.min(sequence.duration, (event.clientX - left) / width * sequence.duration));
    chooseOverlay(Number(at.toFixed(2)));
  });
  overlayTrack.addEventListener('keydown', event => {
    if (event.target !== overlayTrack || event.key !== 'Enter') return;
    event.preventDefault();
    chooseOverlay(Number(current.toFixed(2)));
  });
  wiggleButton.addEventListener('click', () => {
    if (!choosingEffect) return;
    addOverlay(selected, { at: pendingTime, duration: wigglePreset.duration });
  });

  function addOverlay(id, spec) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'has-effect';
    button.textContent = wigglePreset.title;
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => openEvent(id, true));
    overlayBlocks[id] = button;
    overlayTrack.append(button);
    bindResize(button, id, true);
    overlays[id] = spec;
    selected = id;
    overlaySelected = true;
    choosingEffect = false;
    markSelection();
    updateEvent(true);
    input.focus();
  }
  copyEvent?.addEventListener('click', () => {
    const event = activeEvent();
    if (!event) return;
    if (overlaySelected) {
      addOverlay(overlayId++, { ...event, at: Number((event.at + event.duration).toFixed(2)) });
    } else {
      insertMain(selected + 1, { template: order[selected], duration: event.duration });
    }
  });
  removeEffect.addEventListener('click', () => {
    if (selected < 0 || !overlaySelected) return;
    pause();
    const button = activeButton();
    delete overlays[selected];
    delete overlayBlocks[selected];
    closeEvent();
    button.remove();
    rebuildSequence();
    updateSchedule();
    overlayTrack.focus();
  });

  function bindResize(button, index, overlay) {
      let resize;
      let suppressClick = false;
      function edgeAt(x) {
        const { left, right, width } = button.getBoundingClientRect();
        const inset = Math.min(7, width / 3);
        if (x >= left - 2 && x <= left + inset) return -1;
        if (x <= right + 2 && x >= right - inset) return 1;
        return 0;
      }
      button.addEventListener('pointerdown', event => {
        const edge = edgeAt(event.clientX);
        const item = overlay ? sequence.effects[index] : sequence.events[index];
        if (event.button !== 0 || !item || (!overlay && !edge)) return;
        resize = {
          id: event.pointerId, x: event.clientX, edge,
          pixelsPerSecond: track.clientWidth / sequence.duration,
          item, changed: false,
        };
        if (!overlay && eventLibrary) button.draggable = false;
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener('pointermove', event => {
        button.style.cursor = resize?.edge || edgeAt(event.clientX) ? 'ew-resize' : resize ? 'grabbing' : '';
        if (!resize || event.pointerId !== resize.id) return;
        const delta = (event.clientX - resize.x) / resize.pixelsPerSecond;
        const { item, edge } = resize;
        let length, at = item.at;
        if (!overlay) {
          length = Math.max(.05, Math.min(30, item.duration + delta * edge));
        } else if (edge < 0) {
          const end = item.at + item.duration;
          at = Math.max(0, end - 30, Math.min(end - .05, item.at + delta));
          length = end - at;
        } else if (edge > 0) {
          length = Math.max(.05, Math.min(30, item.duration + delta));
        } else {
          at = Math.max(0, item.at + delta);
          length = item.duration;
        }
        length = Number(length.toFixed(2));
        at = Number(at.toFixed(2));
        const current = overlay ? sequence.effects[index] : sequence.events[index];
        if (length === current.duration && at === current.at) return;
        if (selected !== index || overlaySelected !== overlay) popup.hidden = true;
        selected = index;
        overlaySelected = overlay;
        if (overlay) overlays[index] = { ...item, duration: length, at };
        else durations[index] = length;
        resize.changed = true;
        markSelection();
        updateEvent(false);
      });
      button.addEventListener('pointerup', () => {
        suppressClick = Boolean(resize?.changed);
        setTimeout(() => { suppressClick = false; }, 0);
      });
      button.addEventListener('lostpointercapture', () => {
        if (resize?.changed) replayEvent();
        resize = undefined;
        if (!overlay && eventLibrary) button.draggable = true;
        button.style.cursor = '';
      });
      button.addEventListener('click', event => {
        if (suppressClick) event.stopImmediatePropagation();
      }, true);
  }

  function fieldValue(field) {
    const event = activeEvent();
    if (field === input) return event?.duration;
    if (field === offset) return event?.at;
    return event?.wiggle?.[field.dataset.wiggle];
  }

  function changeField(field, value, replay) {
    const event = activeEvent();
    if (!event || value === fieldValue(field)) return;
    if (overlaySelected) {
      const spec = { duration: event.duration, at: event.at, wiggle: event.wiggle };
      if (field === input) spec.duration = value;
      else if (field === offset) spec.at = value;
      else spec.wiggle = { ...event.wiggle, [field.dataset.wiggle]: value };
      overlays[selected] = spec;
    } else if (field === input) durations[selected] = value;
    updateEvent(replay);
  }

  for (const field of [input, offset, ...wiggleInputs]) {
    const scrubber = window.addNumberScrub(field, {
      unitsPerPixel: field === input || field === offset ? 1 / 64 : undefined,
      preview: value => changeField(field, value, false),
      commit: replayEvent,
    });
    if (field === input) scrubber.grip.id = 'duration-grip';
    scrubbers.push(scrubber);
    field.addEventListener('change', () => {
      if (selected >= 0 && field.reportValidity()) changeField(field, field.valueAsNumber, true);
    });
  }
  document.getElementById('restart').addEventListener('click', () => {
    pause();
    render(0);
    toggle();
  });
  document.getElementById('reset-durations').addEventListener('click', () => {
    pause();
    durations = order.map(template => sequences.defaults[template]);
    rebuildSequence();
    if (selected >= 0) showFields();
    updateSchedule();
  });
  slider.addEventListener('input', () => {
    pause();
    render(slider.valueAsNumber / fps);
  });
  function scrubAt(clientX) {
    const bounds = ruler.getBoundingClientRect();
    render((clientX - bounds.left) / bounds.width * sequence.duration);
  }

  for (const surface of [playheadHandle, ruler]) {
    let pointerId;
    let offsetX = 0;
    surface.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointerId != null) return;
      event.preventDefault();
      pause();
      closeEvent();
      pointerId = event.pointerId;
      const bounds = ruler.getBoundingClientRect();
      offsetX = surface === playheadHandle
        ? event.clientX - (bounds.left + bounds.width * current / sequence.duration)
        : 0;
      playheadHandle.focus({ preventScroll: true });
      surface.setPointerCapture(pointerId);
      scrubAt(event.clientX - offsetX);
    });
    surface.addEventListener('pointermove', event => {
      if (event.pointerId === pointerId) scrubAt(event.clientX - offsetX);
    });
    surface.addEventListener('pointerup', event => {
      if (event.pointerId === pointerId) scrubAt(event.clientX - offsetX);
    });
    surface.addEventListener('lostpointercapture', event => {
      if (event.pointerId === pointerId) pointerId = undefined;
    });
  }
  playheadHandle.addEventListener('keydown', event => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    pause();
    render(current + step / fps);
  });
  document.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.defaultPrevented || event.target.closest('input, button, a')) return;
    event.preventDefault();
    if (!event.repeat) toggle();
  });
  window.renderAt = seconds => {
    pause();
    render(seconds);
  };
  rebuildMainBlocks();
  markSelection();
  updateSchedule();
  window.animationReady = true;
})();
