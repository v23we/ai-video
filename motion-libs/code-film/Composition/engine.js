import { composition as c } from './settings.js';
import { scenes } from '../Scenes/index.js';
import { story } from '../Story/index.js';
import { shots } from '../Shots/index.js';
import { depthLayer } from './depth.js';
import { tune, styleDefaults, neutral, fields } from '../Tune/index.js';
import { initTracks, activeBlock, totalFrames, localTime } from '../Timeline/blocks.js';
import { layerMotion } from '../Motion/layers.js';
import { keyedCamera, heldCamera } from '../Camera/keys.js';
import { curveFor } from '../Motion/index.js';
import { compile } from '../Timeline/index.js';
import { cameraAt, projectPlane } from '../Camera/index.js';
import { mountScene, objectsOf } from '../Scenes/container.js';
import { guides, overview } from '../Preview/guides.js';

export function createEngine(stage, edits, project = { scenes, shots, events: story.events }) {
  const timeline = compile(project.events, project.shots);
  initTracks(timeline,edits);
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

  function renderAt(time, { grid = false, god = false, showArea = false } = {}) {
    if (!Number.isFinite(time)) throw Error('时间必须为有限秒数');
    const output=MotionCore.clamp(time,0,totalFrames(edits)/c.fps-1e-9);
    const frame=Math.floor(output*c.fps+1e-8);
    const event=activeBlock(edits,'event',frame);
    const t=localTime(event,Math.max(frame,output*c.fps));
    const shot = timeline.shotAt(t), scene = project.scenes[shot.scene];
    if (!scene) throw Error('场景未注册 ' + shot.scene);
    const style=edits.$style??styleDefaults;
    stage.style.setProperty('--thinking-ink',style.ink);
    const objects = new Map(objectsOf(scene));
    const position = (id, at) => {
      if (!objects.has(id)) return null;
      return { x: 0, y: 0, ...objects.get(id).pose, ...timeline.stateAt(at).get(id) };
    };
    const block=activeBlock(edits,'camera',frame), focus=activeBlock(edits,'depth',frame);
    const held=!block&&heldCamera(edits,frame);
    const sub=activeBlock(edits,'sub',frame);
    let original,mainCamera,subCamera;
    const camera=(at,sample)=>{
      const base=cameraAt(at,shot,edits,position);
      if(at===t)original={...base};
      if(block)keyedCamera(Object.assign(base,edits[block.id]),block,sample,curveFor);
      // In gaps, hold only animated channels. Unkeyed parameters keep their authored motion.
      if(held)keyedCamera(base,held,held.end-1,curveFor);
      const offset=sub?keyedCamera({...neutral,...edits[sub.id]},sub,sample,curveFor):neutral;
      if(at===t){mainCamera={...base};subCamera=offset;}
      if(sub)for(const [name,[,min,max]] of Object.entries(fields)){
        base[name]=MotionCore.clamp(name==='zoom'?base.zoom*offset.zoom:base[name]+offset[name],min,max);
      }
      return base;
    };
    const cam=camera(t,Math.max(frame,output*c.fps));
    const projection = projectPlane(cam);
    const count = !god && cam.shutter > 0 ? tune.samples : 1;
    outline?.remove();
    layers.forEach(({ frame }, i) => {
      frame.hidden=i>=count;
      if(frame.hidden)frame.dataset.pick='false';
    });
    for (let i = 0; i < count; i++) {
      const offset = ((i + .5) / count - .5) * cam.shutter / c.fps;
      const sample=MotionCore.clamp((output+offset)*c.fps,Math.max(event.start,block?.start??0,sub?.start??0),
        Math.min(event.end,block?.end??event.end,sub?.end??event.end)-1e-7);
      const at=localTime(event,sample);
      const { plane, grid: guide, draw } = layer(i, scene);
      guide.hidden = !grid;
      if (god) outline = overview(plane, projection.corners);
      else plane.style.transform = (count > 1 ? projectPlane(camera(at,sample)) : projection).matrix.toString();
      plane.parentElement.dataset.pick=i===Math.floor(count/2)?'true':'false';
      draw(applyMotion(timeline.stateAt(at),at,sample,objects),at,style,edits.$assets);
    }
    const lens = optics.renderAt(t, { dofStrength: god ? 0 : cam.dof,
      tiltX: cam.rx, tiltY: cam.ry, followTilt: false,
      dofAngle: FilmOptics.dofAngleFromTilt(cam.rx, cam.ry) + cam.rz });
    depth(god||!focus?null:edits.$corners?.[focus.id],showArea&&!god,layers[Math.floor(count/2)]);
    current = { time: output, sourceTime:t, shot: shot.id, camera: cam, mainCamera,subCamera,original, samples: count, lens, corners: projection.corners };
    return current;
  }
  return { timeline, renderAt, inspect: () => current };
}
