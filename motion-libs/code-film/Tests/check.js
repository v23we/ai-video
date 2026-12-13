import { story } from '../Story/index.js';
import { shots as reel } from '../Shots/index.js';
import { carries, layout, grip, timing, opening } from '../Tune/astra.js';
import { compile } from '../Timeline/index.js';
import { cursorClip } from '../Motion/index.js';
import { createEngine } from '../Composition/engine.js';
import { initTracks,totalFrames,activeBlock,localTime } from '../Timeline/blocks.js';
import { cameraSystem } from '../Camera/global.js';
import { cameraAt,projectPlane } from '../Camera/index.js';

const $ = id => document.getElementById(id);
function check(condition, message) { if (!condition) throw Error(message); }
const wait = ms => new Promise(ok => setTimeout(ok, ms));

async function run() {
  const shots = [{ id: 'test', at: 0, scene: 'test', camera: { rx: 9, ry: -12, rz: 5, dof: .25, shutter: .5 },
    moves: [{ event: 'pan', to: { x: 840, zoom: 1.2 } }], follow: { target: 'a', weight: .4 } }];
  const events = [
    { id: 'peak', at: { ref: 'pan', point: 'peak' } },
    { id: 'arrival', at: { ref: 'pan', point: 'arrival' } },
    { id: 'pan', at: { ref: 'drag', point: 'start' }, curve: 'whip', duration: 2 },
    { id: 'drag', at: 0, target: 'a', action: 'object-drag-short', object: 'box' },
    { id: 'input', at: 0, target: 'b', action: 'typing', text: 'AB' },
    { id: 'spring', at: { ref: 'pan', point: 'end', offset: -.25 }, target: 'box',
      curve: 'spring', from: { y: 500 }, to: { y: 400 }, duration: 1 },
  ];
  const film=compile(story.events,reel);
  check([...$('lanes').querySelectorAll('.lane')].map(el=>el.id).join(',')===
    'depthLane,cameraLane,secondaryLane,eventLane','track order');
  const original={};
  initTracks(film,original);
  const evaluate=cameraSystem(film,original);
  for(let f=0;f<totalFrames(original);f++){
    const t=localTime(activeBlock(original,'event',f),f);
    const baseline=cameraAt(t,film.shotAt(t),{},(id,s)=>film.stateAt(s).get(id));
    const actual=evaluate(f).camera;
    for(const n in baseline)check(actual[n]===baseline[n],'base camera changed '+f+' '+n);
  }
  for (const [actor,part,start] of carries) {
    const e=film.byId.get('carry-'+part), [gx,gy]=grip[part]??[0,0];
    for(let t=start;t<start+e.milestones.release;t+=1/60){
      const f=film.stateAt(t), p=f.get(actor), o=f.get(part), a=o.angle*Math.PI/180;
      check(Math.hypot(o.x+gx*Math.cos(a)-gy*Math.sin(a)-p.x,
                       o.y+gx*Math.sin(a)+gy*Math.cos(a)-p.y)<.001,'grip '+part);
    }
    const final=film.stateAt(timing.type).get(part);
    check(Math.hypot(final.x-layout[part][0],final.y-layout[part][1])<.001,'drop '+part);
  }
  const tilted=film.stateAt(opening.fix-.1).get('title');
  check(tilted.angle<0 && tilted.selection===1,'title waits for correction');
  const aligned=film.stateAt(opening.fix+.65).get('title');
  check(aligned.angle===0 && aligned.selection===0,'aligned title');
  const snapshots=[timing.type,timing.close,timing.hold,0,6.4,3.1,8.33,9.44,11.99].map(t=>[t,JSON.stringify([...film.stateAt(t)])]);
  for (const [t,expected] of snapshots.reverse()) {
    check(JSON.stringify([...film.stateAt(t)])===expected,'seek '+t);
  }
  const first = compile(events, shots);
  check(Math.abs(first.byId.get('peak').time - 1) < .01, 'whip peak');
  check(first.byId.get('arrival').time > 1 && first.byId.get('arrival').time < 2, 'arrival');
  check(first.stateAt(1).get('box').x === first.stateAt(1).get('a').x, 'drag binding');
  check(first.stateAt(5).get('b').typed === 'AB', 'typing');
  const shifted = compile(events.map(e => e.id === 'drag' ? { ...e, at: .25 } : e), shots);
  for (const key of ['pan','peak','arrival','spring']) {
    check(shifted.byId.get(key).time === first.byId.get(key).time + .25, 'retime ' + key);
  }
  let cycle;
  try { compile([{ id: 'a', at: { ref: 'a' } }], shots); } catch (e) { cycle = e.code; }
  check(cycle === 'DEPENDENCY_CYCLE', 'cycle');

  const cursor = CursorDragReference.createCursor(document.querySelector('#stage svg'));
  for (const { id } of CursorDragReference.actionPresets) {
    const clip = cursorClip({ action: id });
    const pose = clip.at(clip.duration / 2);
    check(Number.isFinite(pose.x) && Number.isFinite(pose.y), id);
    cursor.update(pose);
  }
  cursor.remove();
  $('next').click();
  check($('seek').value === '1', 'step');
  $('prev').click();
  $('play').click();
  for (let i = 0; i < 50 && !$('seek').valueAsNumber; i++) await wait(50);
  $('play').click();
  check(+$('seek').value > 0, 'play ' + $('play').textContent + ' ' + document.visibilityState);
  $('seek').value = Number($('seek').max) - 1;
  $('seek').dispatchEvent(new Event('input'));
  $('play').click();
  for (let i = 0; i < 50 && $('seek').valueAsNumber > 100; i++) await wait(50);
  $('play').click();
  check($('seek').valueAsNumber < 100, 'loop playback');
  $('shot').value = 'type';
  $('shot').dispatchEvent(new Event('change'));
  check(window.inspectMotionFrame().shot === 'type', 'shot');
  check($('eventLane').children.length===reel.length,'continuous event row');
  check(!$('cameraLane').children.length&&!$('depthLane').children.length,'empty effect rows');
  const editValue=(name,value)=>{
    const field=document.querySelector('[name='+name+']');
    field.value=value;
    field.dispatchEvent(new Event('input'));
  };
  const previousEnd=+$('seek').max;
  const previousStart=+$('seek').value;
  editValue('length',132);
  check(+$('seek').max===previousEnd+66,'ripple duration');
  $('seek').value=previousStart+66;
  $('seek').dispatchEvent(new Event('input'));
  check(Math.abs(window.inspectMotionFrame().sourceTime-timing.type-.55)<.001,'retime event');
  $('undoBlock').click();
  check(+$('seek').max===previousEnd,'restore event');
  const seekFrame=f=>{
    $('seek').value=f;
    $('seek').dispatchEvent(new Event('input'));
  };
  const choose=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('change'));};
  const state=()=>window.inspectMotionFrame();
  seekFrame(previousStart);
  $('addKey').click();
  choose('curve','linear');
  seekFrame(previousStart+40);
  editValue('x',200);
  check(state().camera.x===state().ai.x+200,'record global key');
  seekFrame(previousStart+20);
  check(Math.abs(state().camera.x-state().ai.x-100)<.001,'interpolation');
  check($('cameraLane').querySelectorAll('em').length===2,'key markers');
  $('nextKey').click();
  editValue('zoom',1.1);
  const prior=JSON.stringify(state().camera);
  choose('mode','absolute');
  check(JSON.stringify(state().camera)===prior,'switch mode without moving');
  editValue('zoom',2);
  seekFrame(previousStart+90);
  check(state().camera.x===state().ai.x+200 && state().camera.zoom===2,'offset and absolute across cut');
  $('before').click();
  check(JSON.stringify(state().camera)===JSON.stringify(state().ai),'before');
  $('before').click();
  check(state().camera.zoom===2,'after');
  $('clearLayer').click();
  choose('mode','offset');
  seekFrame(previousStart);
  $('newDepth').click();
  editValue('lens-radius',18);
  check(document.querySelector('[name=lens-radius]').closest('label').title,'lens tooltip');
  $('removeBlock').click();
  $('newWiggle').click();
  check($('wiggleTarget').value==='blue','default Wiggle target');
  editValue('amplitude',37);
  seekFrame(previousStart+30);
  const blue=()=>document.querySelector('[data-pick=true] [data-asset=blue] > g > path').getAttribute('transform');
  const moved=blue();
  seekFrame(previousStart);
  seekFrame(previousStart+30);
  check(moved===blue(),'wiggle seek');
  $('removeBlock').click();
  check(blue()!==moved,'wiggle removed');
  seekFrame(previousStart);
  const input = document.querySelector('[name=rx]');
  input.value = '13';
  input.dispatchEvent(new Event('input'));
  await wait(180);
  for (let i = 0; i < 40 && !$('save').textContent.startsWith('已保存'); i++) await wait(50);
  check($('save').textContent.startsWith('已保存'), 'save');
  $('clean').click();
  check(getComputedStyle($('stage').closest('main').querySelector('aside')).display === 'none', 'clean');
  $('clean').click();
  $('shot').selectedIndex = 0;
  $('shot').dispatchEvent(new Event('change'));

  let test, snapshot, diff;
  // Compare actual decoded pixels. GPU blur can round the final channel differently.
  async function compare(assembly=false) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    async function pixels(name) {
      const img = new Image();
      img.src = new URLSearchParams(parent.location.search).get('dir') + '/' + name + '.png';
      await img.decode();
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height).data;
    }
    const a = await pixels(assembly?'assembly':'a'), b = await pixels(assembly?'returned':'repeat');
    let channels = 0, max = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) {
      channels++;
      max = Math.max(max, Math.abs(a[i] - b[i]));
    }
    diff = { channels, max };
    check(max <= 3 && channels < a.length * .001, 'pixel drift ' + JSON.stringify(diff));
  }
  parent.inspectMotionFrame = () => diff;
  parent.renderAt = seconds => {
    if (seconds === -4) return compare(true);
    if (seconds === -3) return compare();
    if (seconds === -1) return;
    if (seconds === -2) {
      $('god').click();
      check($('stage').querySelector('polygon'), 'overview');
      return;
    }
    if (!test) {
      const stage = $('stage');
      stage.replaceChildren();
      const objects = {
        box: { mount: (g, svg) => { svg(g, 'rect', { x:-60, y:-50, width:120, height:100, fill:'gray' }); } },
        a: { type: 'cursor' }, b: { type: 'cursor' },
      };
      test = createEngine(stage, {}, { scenes: { test: { objects } }, shots, events });
    }
    const frame = test.renderAt(seconds);
    if (seconds === 1) {
      const data = JSON.stringify([frame, [...test.timeline.stateAt(seconds)]]);
      snapshot ??= data;
      check(data === snapshot, 'out-of-order state drift');
    }
    check(frame.samples === 6 && frame.lens.edgeDof === 'tilt-plane', 'optics');
    const { corners, matrix } = projectPlane(frame.camera);
    const p = matrix.transformPoint({ x: corners[0][0], y: corners[0][1] });
    check(Math.hypot(p.x / p.w, p.y / p.w) < .01, 'inverse camera');
  };
  parent.animationReady = true;
}
run().catch(error => parent.animationError = error.stack);
