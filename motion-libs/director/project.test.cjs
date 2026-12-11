const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const BeatSheet = require('../preview-player/beat-sheet.js');
const project = require('./project.js');

const starter = path.join(__dirname, '../../项目/starter');
const load = file => JSON.parse(readFileSync(path.join(starter, file), 'utf8'));
function fixture() {
  return {
    project: load('project.json'), beats: BeatSheet.parse(load('audio/beats.json')),
    script: load('scene/script.json'), content: load('scene/content.json'),
  };
}

test('starter compiles a causal click with a shared exact beat lock', () => {
  const data = fixture();
  const compile = () => project.compile(data);
  const original = compile();
  assert.deepEqual(original.windows.map(window => window.id), ['opening', 'interaction', 'result', 'outro']);
  for (const id of ['tap-button', 'impact', 'card-feedback']) {
    assert.equal(original.timeline.find(node => node.id === id).time, 3);
  }
  data.script.cursor.actions[0].duration = 0.7;
  assert.throws(compile, { code: 'BEAT_CONFLICT' });
});

test('local feedback can change while downstream shots keep their locks', async () => {
  const data = fixture();
  const original = project.compile(data);
  const locks = { version: 1, shots: { result: await project.fingerprint(original, 'result') } };
  data.script.behaviors[0].params = { duration: 0.31, rebound: 0.01 };
  const local = project.compile(data);
  await project.checkLocks(local, locks);
  assert.deepEqual(project.changedWindows(original, local).map(change => change.after.id), ['interaction']);
  data.content.screens.result.title = '修改已确认的画面';
  await assert.rejects(project.checkLocks(project.compile(data), locks), /锁定镜头.*result/);
});

test('local time remapping shifts a dependent behavior cue and its sample consistently', () => {
  const data = fixture();
  const feedback = data.script.behaviors[0];
  const atState = { id: 'cue', at: { ref: feedback.id, point: 'state' } };
  data.script.events.push(atState);
  const before = project.compile(data);
  feedback.timeWarp = [[0, 0], [0.5, 0], [1, 1]];
  const after = project.compile(data);
  const original = before.byTarget.get('card')[0];
  const warped = after.byTarget.get('card')[0];
  const oldTime = before.timeline.find(node => node.id === 'cue').time;
  const newTime = after.timeline.find(node => node.id === 'cue').time;
  assert.ok(newTime > oldTime);
  const expected = original.behavior.sample(oldTime - original.time);
  const actual = warped.behavior.sample(newTime - warped.time);
  assert.ok(Math.abs(actual.scale - expected.scale) < 1e-8);
  assert.ok(Math.abs(actual.emphasis - expected.emphasis) < 1e-8);
});

test('tempo changes affect subsequent bar anchors without moving absolute markers', () => {
  const beats = BeatSheet.parse({
    bpm: 120, duration: 15, tempoChanges: [{ bar: 3, bpm: 60 }],
    markers: [{ id: 'early', bar: 2, beat: 2 }, { id: 'later', bar: 4, beat: 2 }, { id: 'fixed', time: 6.2 }],
  });
  assert.equal(beats.timeOf('early'), 2.5);
  assert.equal(beats.timeOf('later'), 9);
  assert.equal(beats.timeOf('fixed'), 6.2);
});
