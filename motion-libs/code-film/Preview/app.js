import { createEngine } from '../Composition/engine.js';
import { composition as c } from '../Composition/settings.js';
import { fields, validate } from '../Tune/index.js';
import { shots } from '../Shots/index.js';
import { baseCamera } from '../Camera/index.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const capture = params.has('capture');
const offline = window.astraOffline;
const frames = Math.ceil(c.duration * c.fps - 1e-8);
const last = frames - 1;
const frameOf = t => Math.ceil(t * c.fps - 1e-8);
const pressed = id => $(id).getAttribute('aria-pressed') === 'true';
const toggle = id => $(id).setAttribute('aria-pressed', !pressed(id));

function fit() {
  const { clientWidth: w, clientHeight: h } = $('monitor');
  const padding = document.body.classList.contains('clean') ? 0 : 56;
  const scale = Math.max(.01, Math.min((w-padding)/c.width, (h-padding)/c.height));
  $('stage').style.transform = 'translate(' + (w-scale*c.width)/2 + 'px,' +
    (h-scale*c.height)/2 + 'px) scale(' + scale + ')';
}

function controls(engine, edits) {
  const { timeline, renderAt } = engine;
  let frame = 0, current, request, started;
  let clean = params.has('clean');
  let saving = Promise.resolve(), revision = 0;
  const inputs = {};
  $('format').textContent = c.width + ' × ' + c.height + '   /   ' + c.fps + ' FPS';
  $('seek').max = last;
  document.body.classList.toggle('clean', clean);
  for (const [i, shot] of timeline.views.entries()) {
    $('shot').add(new Option(String(i+1).padStart(2, '0') + '    ' + shot.name, shot.id));
    if (i) {
      const cut = document.createElement('b');
      cut.style.left = 100 * frameOf(shot.time) / last + '%';
      $('cuts').append(cut);
    }
  }

  function save() {
    if (offline) {
      $('save').textContent='离线预览的修改仅在本次打开期间保留';
      return;
    }
    const version = ++revision;
    const body = JSON.stringify(edits);
    $('save').textContent = '正在保存…';
    saving = saving.then(async () => {
      const response = await fetch('/Tune/overrides.json', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, keepalive: true,
      });
      if (!response.ok) throw Error('保存失败');
      if (version === revision) $('save').textContent = '已保存到 Tune/overrides.json';
    }).catch(() => { $('save').textContent = '保存失败，请检查本地服务'; });
  }

  function loadFields() {
    const camera = baseCamera(current, edits);
    for (const key in fields) inputs[key].value = camera[key];
    $('interval').textContent = current.time.toFixed(3) + ' – ' + current.endTime.toFixed(3) + ' s';
    $('shot').value = current.id;
  }
  for (const [key, [title, min, max, step]] of Object.entries(fields)) {
    const label = document.createElement('label');
    label.textContent = title;
    const input = inputs[key] = document.createElement('input');
    Object.assign(input, { type: 'number', min, max, step, name: key });
    input.onfocus = pause;
    input.oninput = () => {
      const value = input.valueAsNumber;
      if (!Number.isFinite(value) || value < min || value > max) return;
      (edits[current.id] ??= {})[key] = value;
      draw(frame);
      save();
    };
    input.onblur = loadFields;
    label.append(input);
    $('fields').append(label);
  }
  $('reset').onclick = () => {
    delete edits[current.id];
    loadFields();
    draw(frame);
    save();
  };

  function draw(next) {
    frame = MotionCore.clamp(next, 0, last);
    const t = frame / c.fps;
    const shot = timeline.shotAt(t);
    if (shot !== current) { current = shot; loadFields(); }
    const { camera: a } = renderAt(t, { grid: !clean && pressed('grid'), god: !clean && pressed('god') });
    $('live').textContent = [
      'XY    ' + a.x.toFixed(1) + '  ' + a.y.toFixed(1),
      'Zoom  ' + a.zoom.toFixed(2) + '×    ' + (c.width/a.zoom).toFixed(0) + ' px',
      'XYZ   ' + [a.rx,a.ry,a.rz].map(v => v.toFixed(1) + '°').join('  '),
    ].join('\n');
    $('time').textContent = t.toFixed(3) + ' s   ·   F ' + frame + ' / ' + last;
    $('seek').value = frame;
  }
  function pause() {
    cancelAnimationFrame(request);
    request = null;
    $('play').textContent = '播放';
  }
  function seek(next) { pause(); draw(next); }
  function tick(now) {
    const next = Math.max(0, Math.floor((now - started) * c.fps / 1000));
    if (next >= frames && !pressed('loop')) return seek(last);
    if (frame !== next % frames) draw(next % frames);
    request = requestAnimationFrame(tick);
  }
  function play() {
    if (request != null) return pause();
    if (frame === last) draw(0);
    started = performance.now() - frame * 1000 / c.fps;
    $('play').textContent = '暂停';
    request = requestAnimationFrame(tick);
  }
  function cleanView() {
    clean = !clean;
    document.body.classList.toggle('clean', clean);
    fit();
    draw(frame);
  }
  $('shot').onchange = () => seek(frameOf(timeline.views[$('shot').selectedIndex].time));
  $('play').onclick = play;
  $('restart').onclick = () => { seek(0); play(); };
  $('prev').onclick = () => seek(frame-1);
  $('next').onclick = () => seek(frame+1);
  $('seek').oninput = event => seek(event.target.valueAsNumber);
  $('clean').onclick = cleanView;
  for (const id of ['grid','god','loop']) $(id).onclick = () => { toggle(id); draw(frame); };
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && clean) return cleanView();
    if (e.target.matches('input[type=number],select') || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = { Space: play, ArrowLeft: $('prev').onclick, ArrowRight: $('next').onclick,
      KeyG: $('god').onclick, KeyC: cleanView, KeyR: $('restart').onclick }[e.code];
    if (key) { e.preventDefault(); key(); }
  });
  draw(Math.round((Number(params.get('t')) || 0) * c.fps));
  if (params.has('play') || (offline && !params.has('t'))) play();
}

async function init() {
  await Promise.all([400,500].map(weight=>document.fonts.load(weight+' 64px "Astra UI"')));
  const mark = new Image();
  mark.src = '/Assets/knot.svg';
  await mark.decode();
  const edits = validate(offline ?? await (await fetch('/Tune/overrides.json')).json(), shots);
  const engine = createEngine($('stage'), edits);
  if (capture) {
    document.body.classList.add('clean');
    engine.renderAt(0);
  } else controls(engine, edits);
  fit();
  new ResizeObserver(fit).observe($('monitor'));
  await document.fonts.ready;
  await Promise.all([...document.images].map(img => img.decode()));
  window.renderAt = async time => {
    const state = engine.renderAt(time);
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img => !img.complete).map(img => img.decode()));
    return state;
  };
  window.inspectMotionFrame = engine.inspect;
  return { duration: c.duration, seek: window.renderAt };
}

window.animationReady = init().catch(error => {
  window.animationError = error.stack || error.message;
  $('error').hidden = false;
  $('error').textContent = error.message;
  throw error;
});
