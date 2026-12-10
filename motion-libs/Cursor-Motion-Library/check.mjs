import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { compile, sampleTrack } = require('./lib/motion.js');
const { styles, svgMarkup, createCursor, namespace } = require('./lib/shapes.js');
require('./data/source-tracks.js');
require('./data/action-presets.js');
const tracks = globalThis.CursorSourceTracks.clips;
const presets = globalThis.CursorActionPresets;
const styleIds = new Set(styles.map(s => s.id));

assert.equal(styleIds.size, 51);
assert.equal(tracks.length, 7);
assert.equal(presets.length, 7);
assert.equal(new Set([...tracks, ...presets].map(x => x.id)).size, tracks.length + presets.length);
const presetData = JSON.parse(readFileSync(new URL('./data/action-presets.json', import.meta.url)));
assert.deepEqual(presets, presetData.clips);
const index = JSON.parse(readFileSync(new URL('./data/action-index.json', import.meta.url)));
assert.deepEqual(index.clips, tracks.map(({ frames, overlays, ...clip }) => clip));

const kinds = new Set();
for (const track of tracks) {
  assert.equal(track.frames.length, Math.ceil(track.duration * track.fps) + 1);
  assert.ok(track.markers.every(m => m.at >= 0 && m.at <= track.duration));
  for (const frame of track.frames) {
    for (const row of frame) {
      assert.ok(styleIds.has(row[1]), row[1]);
      assert.ok(row.slice(2, 7).every(Number.isFinite));
      kinds.add(row[1]);
    }
  }
  const t = track.duration * 0.37;
  const original = sampleTrack(track, t);
  sampleTrack(track, 0);
  assert.deepEqual(sampleTrack(track, t), original);
}
for (const kind of ['arrow', 'closed-hand', 'color-arrow', 'pen', 'frame-right-both', 'code-arrow']) {
  assert.ok(kinds.has(kind), kind);
}
for (const preset of presets) {
  const sample = compile(preset);
  for (let t = 0; t <= preset.duration; t += 1 / 60) {
    const state = sample(t);
    assert.ok([state.x, state.y, state.angle, state.scale].every(Number.isFinite));
    assert.ok(styleIds.has(state.kind));
  }
}
const drag = compile(presets.find(p => p.id === 'drag'));
assert.equal(drag(1.4).kind, 'closed-hand');
assert.equal(drag(1.4).held, true);
assert.equal(drag(1.93).kind, 'open-hand');
assert.equal(drag(1.93).held, false);
const click = compile(presets.find(p => p.id === 'click'));
assert.ok(click(0.78).scale < 0.85);
assert.ok(click(0.94).scale > 0.98);

// Keep exported SVGs synchronized with the artwork used in playback.
for (const s of styles) {
  const actual = readFileSync(new URL(`./svg/${s.id}.svg`, import.meta.url), 'utf8');
  assert.equal(actual.replaceAll('\r\n', '\n'), svgMarkup(s.id) + '\n');
  assert.match(actual, /<svg.*viewBox="0 0 (?:48 48|25[67] 25[67])"/);
  assert.match(actual, /<(path|circle|rect)\s/);
}
assert.equal(svgMarkup('resize-left'), svgMarkup('column-left'));
assert.match(svgMarkup('color-arrow'), /fill="#335fe0"/);
assert.equal(AppleCursorTheme.sprites.wait.frames.length, 40);
assert.equal(AppleCursorTheme.sprites.left_ptr_watch.frames.length, 40);
assert.equal(Object.keys(AppleCursorTheme.mapping).length, 30);
assert.deepEqual(styles.find(s => s.id === 'arrow').hot, [15, 7.125]);

class Element {
  constructor() {
    this.ownerDocument = document;
    this.style = {};
    this.children = [];
    this.classList = { add() {}, remove() {} };
  }
  get childElementCount() { return this.children.length; }
  append(...args) {
    args.forEach(child => { child.parent = this; });
    this.children.push(...args);
  }
  remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
  set innerHTML(markup) {
    this.markup = markup;
    this.spinner = markup.includes('data-spin') ? new Element() : null;
    this.cells = [...markup.matchAll(/data-cell=""/g)].map(() => {
      const cell = new Element();
      cell.firstElementChild = new Element();
      cell.lastElementChild = new Element();
      return cell;
    });
  }
  get innerHTML() { return this.markup; }
  querySelector() { return this.spinner; }
  querySelectorAll() { return this.cells ?? []; }
  replaceChildren(...args) { this.children = args; }
  setAttribute(key, value) { this[key] = value; }
}
const byId = new Map();
const document = {
  getElementById(id) {
    if (!byId.has(id)) byId.set(id, new Element());
    return byId.get(id);
  },
  createElement() { return new Element(); },
  createElementNS(ns, tag) {
    assert.equal(ns, namespace);
    const node = new Element();
    node.tag = tag;
    return node;
  }
};
const stage = new Element();
const sprite = createCursor(stage);
sprite.update({ x: 30, y: 40, kind: 'arrow', size: 48, angle: 25 });
assert.match(sprite.element.innerHTML, /<image /);
assert.equal(sprite.element.transform, 'translate(30 40) rotate(25) scale(1) translate(-15 -7.125)');
sprite.update({ x: 41, y: 51, kind: 'color-arrow', color: '#cf4455' });
assert.equal(sprite.element.color, '#cf4455');
sprite.update({ x: 0, y: 0, kind: 'code-arrow', phase: 0, variant: 1 });
assert.equal(sprite.element.cells.length, 6);
assert.match(sprite.element.cells[0].transform, /scale\(0\)$/);
sprite.update({ x: 0, y: 0, kind: 'busy-wheel' }, 0);
const firstFrame = sprite.element.innerHTML;
sprite.update({ x: 0, y: 0, kind: 'busy-wheel' }, 0.025);
assert.notEqual(sprite.element.innerHTML, firstFrame);
sprite.remove();
assert.equal(stage.children.length, 0);

const view = vm.createContext({
  document, performance: { now: () => 0 }, Option: class {},
  CursorActionPresets: presets, CursorSourceTracks: globalThis.CursorSourceTracks,
  CursorMotion: require('./lib/motion.js'), CursorGlyphs: require('./lib/shapes.js'),
  addEventListener() {}, ResizeObserver: class { observe() {} },
  requestAnimationFrame: () => 1, cancelAnimationFrame() {}, devicePixelRatio: 1
});
vm.runInContext(readFileSync(new URL('./preview.js', import.meta.url), 'utf8'), view);
assert.equal(byId.get('clip-select').value, 'world-draw');
assert.equal(byId.get('stage').children[0].tag, 'g');
byId.get('markers').children[4].onclick();
assert.equal(byId.get('seek').value, 3.98);
const seek = byId.get('seek');
seek.value = 4.6;
seek.oninput();
assert.match(byId.get('stage-overlay').innerHTML, /<line /);
assert.match(byId.get('stage-overlay').innerHTML, /d="[^"]+C/);
seek.value = 0.1;
seek.oninput();
assert.doesNotMatch(byId.get('stage-overlay').innerHTML, /<line /);
byId.get('play').onclick();
assert.equal(byId.get('play').textContent, '暂停');
byId.get('gallery-tab').onclick();
assert.ok(byId.get('motion-panel').hidden);
assert.equal(byId.get('gallery').children.flatMap(s => s.children[1].children).length, 51);
byId.get('motion-tab').onclick();
assert.equal(byId.get('motion-panel').hidden, false);
byId.get('play-all').onclick();
assert.equal(byId.get('clip-select').value, 'move');
console.log('Verified 51 SVG assets, cursor transforms, source frames and preview controls.');
