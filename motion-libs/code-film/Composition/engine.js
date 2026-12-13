import { composition as c } from './settings.js';
import { scenes } from '../Scenes/index.js';
import { story } from '../Story/index.js';
import { shots } from '../Shots/index.js';
import { depthLayer } from './depth.js';
import { tune, styleDefaults } from '../Tune/index.js';
import { initTracks, activeBlock, totalFrames, localTime } from '../Timeline/blocks.js';
import { layerMotion } from '../Motion/layers.js';
import { cameraSystem,projectFocus } from '../Camera/global.js';
import { compile } from '../Timeline/index.js';
import { projectPlane } from '../Camera/index.js';
import { mountScene, objectsOf } from '../Scenes/container.js';
import { guides, overview } from '../Preview/guides.js';

export function createEngine(stage, edits, project = { scenes, shots, events: story.events }) {
  const timeline = compile(project.events, project.shots);
  initTracks(timeline,edits);
  const evaluate=cameraSystem(timeline,edits);
  const applyMotion=layerMotion(timeline,edits);
  const layers = [];
  const optics = FilmOptics.mount({}, { stage });
  const depth=depthLayer(stage);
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
      item.sourceId=item.plane.lastElementChild.id='film-source-'+index;
    }
    return item;
  }

  function renderAt(time, { grid = false, god = false, showArea = false, before=false } = {}) {
    if (!Number.isFinite(time)) throw Error('时间必须为有限秒数');
    const output=MotionCore.clamp(time,0,totalFrames(edits)/c.fps-1e-9);
    const frame=Math.floor(output*c.fps+1e-8);
    const event=activeBlock(edits,'event',frame);
    const exact=output*c.fps-frame<1e-8?frame:output*c.fps;
    const t=localTime(event,exact);
    const shot = timeline.shotAt(t), scene = project.scenes[shot.scene];
    if (!scene) throw Error('场景未注册 ' + shot.scene);
    const style=edits.$style??styleDefaults;
    stage.style.setProperty('--thinking-ink',style.ink);
    const objects = new Map(objectsOf(scene));
    const position = (id, at) => {
      if (!objects.has(id)) return null;
      return { x: 0, y: 0, ...objects.get(id).pose, ...timeline.stateAt(at).get(id) };
    };
    const focus=activeBlock(edits,'depth',frame);
    const state=evaluate(exact,before,position);
    const cam=state.camera;
    const projection = projectPlane(cam);
    const count = !god && cam.shutter > 0 ? tune.samples : 1;
    outline?.remove();
    layers.forEach(({ frame }, i) => {
      frame.hidden=i>=count;
      if(frame.hidden)frame.dataset.pick='false';
    });
    for (let i = 0; i < count; i++) {
      const offset = ((i + .5) / count - .5) * cam.shutter / c.fps;
      const sample=MotionCore.clamp((output+offset)*c.fps,event.start,event.end-1e-7);
      const at=localTime(event,sample);
      const { plane, grid: guide, draw } = layer(i, scene);
      guide.hidden = !grid;
      if (god) outline = overview(plane, projection.corners,cam);
      else plane.style.transform = (count > 1 ? projectPlane(evaluate(sample,before,position).camera) : projection).matrix.toString();
      plane.parentElement.dataset.pick=i===Math.floor(count/2)?'true':'false';
      draw(applyMotion(timeline.stateAt(at),at,sample,objects),at,style,edits.$assets);
    }
    const lens = optics.renderAt(t, { dofStrength: god ? 0 : cam.dof,
      tiltX: cam.rx, tiltY: cam.ry, followTilt: false,
      dofAngle: FilmOptics.dofAngleFromTilt(cam.rx, cam.ry) + cam.rz });
    const point=projectFocus(cam,projection);
    let settings=focus&&edits.$corners?.[focus.id];
    if(settings?.follow)settings={...settings,focusX:point[0],focusY:point[1],
      angle:settings.angle+FilmOptics.dofAngleFromTilt(cam.rx,cam.ry)+cam.rz};
    depth(god?null:settings,showArea&&!god,layers[Math.floor(count/2)]);
    current={time:output,sourceTime:t,shot:shot.id,...state,point,samples:count,lens,corners:projection.corners};
    return current;
  }
  return { evaluate,timeline, renderAt, inspect: () => current };
}
