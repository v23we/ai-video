import { composition as c } from './settings.js';
import { scenes } from '../Scenes/index.js';
import { story } from '../Story/index.js';
import { shots } from '../Shots/index.js';
import { tune } from '../Tune/index.js';
import { compile } from '../Timeline/index.js';
import { cameraAt, projectPlane } from '../Camera/index.js';
import { mountScene, objectsOf } from '../Scenes/container.js';
import { guides, overview } from '../Preview/guides.js';

export function createEngine(stage, edits, project = { scenes, shots, events: story.events }) {
  const timeline = compile(project.events, project.shots);
  const layers = [];
  const optics = FilmOptics.mount({}, { stage });
  let outline, current;
  stage.style.width = c.width + 'px';
  stage.style.height = c.height + 'px';
  function layer(index, scene) {
    if (!layers[index]) {
      const frame = document.createElement('div');
      const plane = document.createElement('div');
      frame.className = plane.className = 'layer';
      frame.style.opacity = 1 / (index + 1); // equal-weight exposure of opaque samples
      frame.append(plane);
      stage.append(frame);
      layers.push({ frame, plane, grid: guides(plane) });
    }
    const item = layers[index];
    item.frame.hidden = false;
    if (item.scene !== scene) {
      item.plane.replaceChildren(item.grid);
      item.frame.style.background = scene.background ?? c.background;
      item.scene = scene;
      item.draw = mountScene(item.plane, scene);
    }
    return item;
  }

  function renderAt(time, { grid = false, god = false } = {}) {
    if (!Number.isFinite(time)) throw Error('时间必须为有限秒数');
    const t = MotionCore.clamp(time, 0, c.duration - 1e-9);
    const shot = timeline.shotAt(t), scene = project.scenes[shot.scene];
    if (!scene) throw Error('场景未注册 ' + shot.scene);
    const objects = new Map(objectsOf(scene));
    const position = (id, at) => {
      if (!objects.has(id)) return null;
      return { x: 0, y: 0, ...objects.get(id).pose, ...timeline.stateAt(at).get(id) };
    };
    const camera = at => cameraAt(at, shot, edits, position);
    const cam = camera(t);
    const projection = projectPlane(cam);
    const count = !god && cam.shutter > 0 ? tune.samples : 1;
    outline?.remove();
    layers.forEach(({ frame }, i) => frame.hidden = i >= count);
    for (let i = 0; i < count; i++) {
      const offset = ((i + .5) / count - .5) * cam.shutter / c.fps;
      const at = MotionCore.clamp(t + offset, shot.time, shot.endTime - 1e-9);
      const { plane, grid: guide, draw } = layer(i, scene);
      guide.hidden = !grid;
      if (god) outline = overview(plane, projection.corners);
      else plane.style.transform = (count > 1 ? projectPlane(camera(at)) : projection).matrix.toString();
      draw(timeline.stateAt(at));
    }
    const lens = optics.renderAt(t, { dofStrength: god ? 0 : cam.dof,
      tiltX: cam.rx, tiltY: cam.ry, followTilt: false,
      dofAngle: FilmOptics.dofAngleFromTilt(cam.rx, cam.ry) + cam.rz });
    current = { time: t, shot: shot.id, camera: cam, samples: count, lens, corners: projection.corners };
    return current;
  }
  return { timeline, renderAt, inspect: () => current };
}
