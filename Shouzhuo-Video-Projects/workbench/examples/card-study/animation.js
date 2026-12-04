const stage = document.querySelector('#stage');
const card = document.querySelector('#card');
let settings;

function fit() {
  stage.style.setProperty('--view', Math.min(innerWidth / 960, innerHeight / 540));
}
addEventListener('resize', fit);
fit();

const clamp = t => Math.max(0, Math.min(1, t));
const cubic = (t, a, b) => ((1 + 3 * a - 3 * b) * t * t + (3 * b - 6 * a) * t + 3 * a) * t;
function ease(t, [x1, y1, x2, y2]) {
  if (t === 0 || t === 1) return t;
  let left = 0;
  let right = 1;
  for (let i = 0; i < 22; i++) {
    const middle = (left + right) / 2;
    if (cubic(middle, x1, x2) < t) left = middle;
    else right = middle;
  }
  return cubic((left + right) / 2, y1, y2);
}

function configure({ fps, clips }) {
  settings = { fps, clips: new Map(clips.map(clip => [clip.id, clip])) };
}

function seek(seconds) {
  if (!settings) return;
  const frame = seconds * settings.fps;
  function sample(id) {
    const clip = settings.clips.get(id);
    const linear = clamp((frame - clip.startFrame) / clip.durationFrames);
    return { value: ease(linear, clip.bezier), params: clip.params };
  }
  const enter = sample('card-in');
  const motion = sample('card-slide');
  const exit = sample('card-out');
  const x = motion.value * motion.params.distance;
  const y = (1 - enter.value) * enter.params.offsetY + exit.value * exit.params.offsetY;
  const scale = Math.max(0.05,
    (enter.params.startScale + (1 - enter.params.startScale) * enter.value) *
    (1 + (exit.params.endScale - 1) * exit.value));
  card.style.opacity = clamp(enter.value * (1 - exit.value));
  card.style.transform = `translate(${x}px, ${y}px) rotate(${motion.value * motion.params.tilt}deg) scale(${scale})`;
}

MotionWorkbench.connect({ configure, seek });

if (parent === window) {
  fetch('./motion.project.json').then(response => response.json()).then(project => {
    configure({ ...project, clips: project.clips.map(clip => ({
      ...clip, params: Object.fromEntries(clip.properties.map(property => [property.id, property.default]))
    })) });
    const start = performance.now();
    function draw(now) {
      seek(((now - start) / 1000) % (project.durationFrames / project.fps));
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  });
}
