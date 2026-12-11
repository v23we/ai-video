const assert = require('node:assert/strict');
const test = require('node:test');
const { PRESETS, compile, neutral } = require('./behavior.js');
const { RECIPES, STYLES, expandShot, applyStyle } = require('./creative-assets.js');

test('every behavior exposes bounded milestones and deterministic out-of-order samples', () => {
  for (const preset of Object.keys(PRESETS)) {
    const inputs = { AI_GENERATE: { text: '逐字生成' }, DATA_TALLY: { to: 12 } };
    const input = inputs[preset] ?? {};
    const action = compile({ preset, target: 'card', input });
    const sample = action.sample(action.duration * 0.58);
    action.sample(action.duration);
    assert.deepEqual(action.sample(action.duration * 0.58), sample, preset);
    assert.deepEqual(action.sample(-1), neutral(), preset);
    assert.deepEqual(action.sample(action.duration + 1), neutral(), preset);
    assert.ok(sample.translate.every(Number.isFinite), preset);
    for (const offset of Object.values(action.milestones)) {
      assert.ok(Number.isFinite(offset) && offset >= 0 && offset <= action.duration, preset);
    }
  }
});

test('click feedback exposes press speed and state timing, with style and local overrides', () => {
  const p = compile({ preset: 'CLICK_FEEDBACK' }, STYLES.INDUSTRIAL_MINIMAL.motion);
  const q = compile({ preset: 'CLICK_FEEDBACK', params: { duration: 0.8, depth: 0.12 } }, STYLES.INDUSTRIAL_MINIMAL.motion);
  assert.equal(p.duration, PRESETS.CLICK_FEEDBACK.params.duration.default * 0.93);
  assert.equal(q.duration, 0.8);
  assert.ok(q.milestones.peak < q.milestones.release);
  assert.ok(q.milestones.release < q.milestones.state);
  assert.equal(q.sample(q.milestones.release).scale, 0.88);
  assert.ok(q.sample(q.milestones.state).emphasis > 0);
  assert.throws(() => compile({ preset: 'CLICK_FEEDBACK', params: { deepth: 0.2 } }), /deepth/);
});

test('drag lands at the requested resting position, with a motion-dependent peak and release', () => {
  const actor = compile({ preset: 'ELASTIC_DRAG', input: { to: [38, -12] }, params: { duration: 2 } });
  assert.ok(actor.hold);
  assert.ok(actor.milestones.arrival < actor.milestones.peak);
  assert.ok(actor.milestones.peak < actor.milestones.release);
  assert.notDeepEqual(actor.sample(actor.milestones.peak).translate, [38, -12]);
  assert.deepEqual(actor.sample(actor.duration).translate, [38, -12]);
});

test('AI generation preserves graphemes and recomputes duration from content', () => {
  const action = input => compile({ preset: 'AI_GENERATE', input, params: { charsPerSecond: 4 } });
  const short = action({ prompt: '生成', text: '😊界' });
  const long = action({ prompt: '生成', text: '👨‍👩‍👧‍👦界面草图' });
  assert.ok(long.duration > short.duration);
  assert.equal(long.sample(long.milestones.arrival + 0.01).phase, 'waiting');
  assert.equal(long.sample(long.milestones.state + 0.26).text, '👨‍👩‍👧‍👦');
  assert.equal(long.sample(long.duration).text, '👨‍👩‍👧‍👦界面草图');
});

test('shot recipes expand to stable IDs, semantic references, and opt-in art direction', () => {
  const trigger = { ref: 'pointer', point: 'arrival' };
  const recipe = { recipe: 'UI_FEATURE_DEMO', id: 'demo', at: 'follow', lockBeat: 'follow', behaviorAt: trigger,
    screen: 'result', target: 'card', caption: 'cut' };
  const base = expandShot(recipe);
  const styled = expandShot(recipe, 'INDUSTRIAL_MINIMAL');
  assert.equal(styled.shots[0].id, 'demo');
  assert.equal(styled.shots[0].lockBeat, 'follow');
  assert.deepEqual(styled.behaviors[0].at, trigger);
  assert.deepEqual(styled.events[1].at, { ref: 'demo.behavior', point: 'state' });
  assert.ok(styled.shots[0].overrides.zoomTo < base.shots[0].overrides.zoomTo);
  const vars = new Map();
  applyStyle({ style: { setProperty: (key, value) => vars.set(key, value) } }, 'INDUSTRIAL_MINIMAL');
  assert.equal(vars.get('--motion-accent'), '#97401a');
  assert.equal(applyStyle({}, undefined), null);
  for (const recipe of Object.keys(RECIPES)) {
    const expanded = expandShot({ recipe, id: 'check', at: 0, input: recipe === 'DATA_VISUALIZATION' ? { to: 99 } : undefined });
    assert.equal(expanded.shots[0].id, 'check');
    for (const actor of expanded.behaviors) assert.ok(compile(actor).duration > 0);
  }
});

test('five extended recipes give the host the cues needed for their intended shot', () => {
  const comparison = expandShot({ recipe: 'SUBJECT_COMPARISON', id: 'compare', at: 0 });
  assert.notDeepEqual(comparison.shots[0].from, comparison.shots[0].to);
  assert.equal(comparison.events[0].focus, 0);

  const data = expandShot({ recipe: 'DATA_VISUALIZATION', id: 'score', at: 0,
    input: { from: 70, to: 91.5, unit: '%' }, params: { precision: 1 } });
  const tally = compile(data.behaviors[0]);
  assert.equal(tally.sample(0).text, '70.0%');
  assert.equal(tally.sample(tally.duration / 2).progress, 0.5);
  assert.equal(tally.sample(tally.duration).text, '91.5%');
  assert.ok(tally.hold);

  const arrival = { ref: 'pointer-to-menu', point: 'arrival' };
  const guide = expandShot({ recipe: 'CURSOR_GUIDE', id: 'guide', at: 0, behaviorAt: arrival });
  assert.equal(guide.shots[0].preset, 'CURSOR_FOLLOW');
  assert.deepEqual(guide.behaviors[0].at, arrival);
  const highlight = compile(guide.behaviors[0]);
  const highlightedFrame = highlight.sample(highlight.milestones.state);
  assert.equal(highlightedFrame.scale, 1);
  assert.ok(highlightedFrame.emphasis > 0);

  const match = expandShot({ recipe: 'MATCH_CUT', id: 'match', at: 'change', screen: 'matched-result' });
  assert.equal(match.shots[0].overrides.zoomFrom, match.shots[0].overrides.zoomTo);
  assert.equal(match.events[0].screen, 'matched-result');
  assert.deepEqual(match.events[0].at, { ref: 'match', point: 'start', offset: 0 });

  const climax = expandShot({ recipe: 'EMOTIONAL_CLIMAX', id: 'peak', at: 'setup', impactAt: 'heavy-beat' });
  assert.equal(climax.events[0].at, 'heavy-beat');
  assert.equal(climax.events[0].shake, 'IMPACT_SHAKE');
  assert.equal(climax.events[0].focus, 0.65);
});
