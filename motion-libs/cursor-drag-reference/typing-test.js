(() => {
  const byId = id => document.getElementById(id);
  const actions = window.CursorDragReferenceActionsEngine;
  const shapes = window.CursorDragReferenceShapes;
  const pointer = shapes.createCursor(byId('pointer-layer'), { label: '' });
  const input = byId('typing-text');
  const color = byId('typing-color');
  const slider = byId('frame');
  const time = byId('time');
  const play = byId('play');
  const text = byId('typed-text');
  const gradient = byId('typing-gradient');
  const caret = byId('typing-caret');
  const left = Number(text.getAttribute('x'));
  const maxWidth = 1035;
  let take;
  let current = 0;
  let request = 0;
  let startedAt;
  let textWidth = 0;
  let displaySize = 58;

  function render(seconds) {
    current = Math.min(take.duration, Math.max(0, seconds));
    const frame = take.at(current);
    pointer.update({ ...frame.pointer, color: shapes.variants.blue });
    if (text.textContent !== frame.text) {
      text.textContent = frame.text;
      textWidth = text.getComputedTextLength();
    }
    const end = left + textWidth;
    gradient.setAttribute('x1', Math.max(left, end - displaySize * 2.75));
    gradient.setAttribute('x2', Math.max(left + 1, end));
    caret.setAttribute('x', end + (textWidth ? 4 : 0));
    caret.setAttribute('visibility', frame.caretVisible ? 'visible' : 'hidden');
    slider.value = current;
    time.value = `${current.toFixed(2)} / ${take.duration.toFixed(2)} s`;
    slider.setAttribute('aria-valuetext', time.value);
  }

  function pause() {
    cancelAnimationFrame(request);
    request = 0;
    startedAt = undefined;
    play.textContent = '播放';
  }

  function tick(now) {
    startedAt ??= now - current * 1000;
    render((now - startedAt) / 1000);
    if (current >= take.duration) pause();
    else request = requestAnimationFrame(tick);
  }

  function start() {
    if (current >= take.duration) render(0);
    play.textContent = '暂停';
    request = requestAnimationFrame(tick);
  }

  function rebuild() {
    pause();
    const phrase = input.value;
    take = window.CursorTyping.create(actions, phrase);
    text.textContent = phrase;
    text.setAttribute('font-size', 58);
    const width = text.getComputedTextLength();
    displaySize = width > maxWidth ? 58 * maxWidth / width : 58;
    text.setAttribute('font-size', displaySize);
    text.textContent = '';
    textWidth = 0;
    // Allow the range to reach the final frame without rounding short of its duration.
    slider.max = Math.ceil(take.duration * 100) / 100;
    render(0);
  }

  play.addEventListener('click', () => {
    if (request) pause();
    else start();
  });
  byId('restart').addEventListener('click', () => {
    pause();
    render(0);
    start();
  });
  input.addEventListener('input', rebuild);
  color.addEventListener('input', () => byId('base-stop').setAttribute('stop-color', color.value));
  slider.addEventListener('input', () => {
    pause();
    render(slider.valueAsNumber);
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.code !== 'Space' || event.target.closest('input, button, a')) return;
    event.preventDefault();
    if (!event.repeat) play.click();
  });

  rebuild();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) start();
})();
