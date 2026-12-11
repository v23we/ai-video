const assert = require('node:assert/strict');
const test = require('node:test');
const BeatSheet = require('../preview-player/beat-sheet.js');
const { compile, lockTolerance } = require('./timeline.js');

const beats = BeatSheet.parse({
  bpm: 120,
  duration: 8,
  markers: [{ id: 'open', time: 0 }, { id: 'tap', bar: 2, beat: 3, kind: 'impact' }],
});
const ref = (id, point, offset) => ({ ref: id, point, offset });

test('resolves forward references, semantic landmarks and relative music anchors', () => {
  const source = [
    { id: 'focus', at: ref('card', 'peak', -0.125) },
    { id: 'intro', at: 'open', title: '项目开始' },
    { id: 'click', at: ref('pointer', 'arrival'), lockBeat: 'tap' },
    { id: 'card', at: ref('click', 'start'), duration: 1, milestones: { peak: { progress: 0.5 }, state: 0.75 } },
    { id: 'change', at: ref('card', 'state') },
    { id: 'pointer', at: { beat: 'tap', offset: -1 }, duration: 1, milestones: { arrival: 1, release: 1 } },
    { id: 'settle', at: ref('pointer', 'release', 0.125) },
    { id: 'rest', at: ref('card', 'end', 0.25) },
  ];
  const snapshot = structuredClone(source);
  const plan = compile(source, beats);
  assert.equal(plan[0].title, '项目开始');
  assert.deepEqual(source, snapshot);
  assert.deepEqual(plan.map(({ id, time, endTime }) => [id, time, endTime]), [
    ['intro', 0, 0], ['pointer', 2, 3], ['click', 3, 3], ['card', 3, 4],
    ['settle', 3.125, 3.125], ['focus', 3.375, 3.375], ['change', 3.75, 3.75], ['rest', 4.25, 4.25],
  ]);
  assert.deepEqual(compile(source, beats), plan);
});

test('recomputes dependent positions when duration changes and respects exact locks', () => {
  const source = [
    { id: 'move', at: 2, duration: 1, milestones: { arrival: { progress: 1 } } },
    { id: 'click', at: ref('move', 'arrival') },
    { id: 'title', at: ref('click'), lockBeat: 'tap' },
  ];
  assert.equal(compile(source, beats).at(-1).time, 3);
  source[0].duration += lockTolerance / 2;
  const plan = compile(source, beats);
  assert.equal(plan.find(item => item.id === 'title').time, 3);
  assert.ok(plan.find(item => item.id === 'click').time > 3);
  source[0].duration = 1.5;
  assert.throws(() => compile(source, beats), { code: 'BEAT_CONFLICT', message: /title.*3\.500000s.*tap/ });
  delete source[2].lockBeat;
  assert.equal(compile(source, beats).at(-1).time, 3.5);
});

test('preserves same-time declaration order and supports legacy events with no IDs', () => {
  const nodes = [
    { at: 'tap', caption: '点击' },
    { at: 0, screen: 'intro' },
    { at: 3, screen: 'result' },
  ];
  assert.deepEqual(compile(nodes, beats), [
    { ...nodes[1], time: 0, endTime: 0 },
    { ...nodes[0], time: 3, endTime: 3 },
    { ...nodes[2], time: 3, endTime: 3 },
  ]);
});

test('diagnoses cycles, missing references and duplicate IDs before rendering', () => {
  assert.throws(() => compile([
    { id: 'intro', at: ref('click') },
    { id: 'click', at: ref('camera') },
    { id: 'camera', at: ref('click') },
  ], beats), { code: 'DEPENDENCY_CYCLE', message: /click → camera → click/ });
  assert.throws(() => compile([{ id: 'self', at: ref('self') }], beats), { code: 'DEPENDENCY_CYCLE' });
  assert.throws(() => compile([{ at: ref('missing') }], beats), { code: 'UNKNOWN_REF' });
  assert.throws(() => compile([{ at: 'missing' }], beats), { code: 'UNKNOWN_TIME' });
  assert.throws(() => compile([{ id: 'same', at: 0 }, { id: 'same', at: 1 }], beats), { code: 'DUPLICATE_ID' });
  assert.throws(() => compile([
    { id: 'move', at: 0, duration: 1 },
    { at: ref('move', 'arrival') },
  ], beats), { code: 'UNKNOWN_MILESTONE' });
});

test('reports invalid anchors, milestones and arithmetic outside the project', () => {
  assert.throws(() => compile([{ at: { ref: 'move', beat: 'tap' } }], beats), { code: 'INVALID_ANCHOR' });
  assert.throws(() => compile([{ at: { beat: 'tap', offset: '0.2' } }], beats), { code: 'INVALID_ANCHOR' });
  assert.throws(() => compile([{ at: 0, duration: 1, milestones: { peak: 1.01 } }], beats), { code: 'INVALID_MILESTONE' });
  assert.throws(() => compile([{ at: 0, milestones: { arrival: { progress: -0.01 } } }], beats), { code: 'INVALID_MILESTONE' });
  assert.throws(() => compile([{ at: { beat: 'open', offset: -0.01 } }], beats), { code: 'OUT_OF_RANGE' });
  assert.throws(() => compile([{ at: 7.5, duration: 0.51 }], beats), { code: 'OUT_OF_RANGE' });
});

test('compiles a long forward chain without recursion', () => {
  const count = 10_000;
  const nodes = Array.from({ length: count }, (_, i) => ({
    id: 'node' + i,
    at: i === count - 1 ? 'open' : ref('node' + (i + 1)),
  }));
  assert.equal(compile(nodes, beats).at(-1).time, 0);
});
