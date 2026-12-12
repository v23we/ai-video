import { story } from '../Story/index.js';
import { shots as reel } from '../Shots/index.js';
import { carries, layout, grip } from '../Tune/astra.js';
import { compile } from '../Timeline/index.js';
import { cursorClip } from '../Motion/index.js';
import { createEngine } from '../Composition/engine.js';
import { projectPlane } from '../Camera/index.js';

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
  for (const [actor,part,start] of carries) {
    const e=film.byId.get('carry-'+part), [gx,gy]=grip[part]??[0,0];
    for(let t=start;t<start+e.milestones.release;t+=1/60){
      const f=film.stateAt(t), p=f.get(actor), o=f.get(part), a=o.angle*Math.PI/180;
      check(Math.hypot(o.x+gx*Math.cos(a)-gy*Math.sin(a)-p.x,
                       o.y+gx*Math.sin(a)+gy*Math.cos(a)-p.y)<.001,'grip '+part);
    }
    const final=film.stateAt(4.5).get(part);
    check(Math.hypot(final.x-layout[part][0],final.y-layout[part][1])<.001,'drop '+part);
  }
  const snapshots=[4.5,7.2,10.55,0,6.4,3.1,8.33,9.44,11.99].map(t=>[t,JSON.stringify([...film.stateAt(t)])]);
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
  $('shot').selectedIndex = 1;
  $('shot').dispatchEvent(new Event('change'));
  check(window.inspectMotionFrame().shot === 'type', 'shot');
  const input = document.querySelector('[name=rx]');
  input.value = '13';
  input.dispatchEvent(new Event('input'));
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
