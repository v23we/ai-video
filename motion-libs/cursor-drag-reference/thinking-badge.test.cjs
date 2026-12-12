const assert = require('node:assert/strict');
const test = require('node:test');
const library = require('./cursor-drag-reference.js');
const typing = require('./lib/typing.js');
const { badge: defaults } = require('./data/typing-params.js');

const pop = options => library.createThinkingBadge({ initialBadge: false, pop: options });

test('pop starts at the anchor, overshoots, then fades the word out before shrinking', () => {
  const badge = pop();
  assert.equal(badge.at(-1).scale, 0);
  assert.ok(badge.enter(.05).scale > 0);
  assert.equal(badge.enter(.1).thinking.opacity, 0);
  assert.ok(badge.enter(.14).scale > 1);
  assert.ok(badge.enter(.2).thinking.opacity > 0 && badge.enter(.2).thinking.opacity < 1);
  assert.equal(badge.hold(0).thinking.opacity, 1);
  assert.equal(badge.exit(.07).scale, 1);
  assert.ok(badge.exit(.07).thinking.opacity < 1);
  assert.equal(badge.exit(.25).thinking.opacity, 0);
  assert.ok(badge.exit(.25).scale > 0 && badge.exit(.25).scale < 1);
  assert.equal(badge.exit(badge.exitDuration).scale, 0);
  for (let i = -10; i <= 160; i++) {
    const frame = badge.at(i / 60, 0, 2);
    assert.equal(frame.name.opacity, 0);
    assert.equal(frame.frost, 0);
  }
});

test('the five pop controls work independently and do not affect glass', () => {
  const a = pop();
  assert.ok(pop({ enterDuration: .8 }).enter(.05).scale < a.enter(.05).scale);
  assert.ok(pop({ exitDuration: .7 }).exit(.25).scale > a.exit(.25).scale);
  assert.ok(pop({ spring: 300 }).enter(.05).scale > a.enter(.05).scale);
  assert.ok(pop({ damping: 1 }).enter(.14).scale < 1);
  assert.equal(pop({ textDelay: .3 }).enter(.25).thinking.opacity, 0);
  const b = library.createThinkingBadge();
  const adjusted = library.createThinkingBadge({ initialBadge: true, pop: { damping: 1, textDelay: .3 } });
  assert.deepEqual(adjusted.enter(.25), b.enter(.25));
  assert.equal(b.enter(.125).frost, 1);
  assert.equal(b.enter(0).name.opacity, 1);
  assert.equal(b.hold(0).expansion, 1);
  assert.equal(b.exit(.5).expansion, 0);
  assert.equal(b.exit(.5).name.opacity, 1);
});

test('both modes support standalone phases, continuous shine, short cues and seeking', () => {
  for (const initialBadge of [false, true]) {
    const badge = library.createThinkingBadge({ initialBadge });
    const end = badge.enterDuration + 2;
    assert.deepEqual(badge.enter(.125), badge.at(.125, 0, end));
    assert.deepEqual(badge.hold(0), badge.enter(badge.enterDuration));
    assert.ok(Math.abs(badge.hold(.1).shine - badge.hold(.1 + defaults.shinePeriod).shine) < 1e-8);
    assert.equal(badge.hold(2).shine, badge.exit(0, 2).shine);
    assert.deepEqual(badge.exit(.125, 2), badge.at(end + .125, 0, end));
    assert.equal(badge.at(.05, 0, .05).thinking.opacity, 1);
    assert.equal(badge.at(2, 1, 1).thinking.opacity, 0);
    assert.deepEqual(badge.at(.125, 0, end), badge.enter(.125));
  }
});

test('Typing keeps pointer, text and caret synchronized, including empty input', () => {
  for (const text of ['', '字', 'A👋🏽一起测试']) {
    const a = typing.create(library, text, { initialBadge: false });
    const b = typing.create(library, text);
    assert.equal(a.duration, b.duration);
    for (let i = 0; i <= Math.ceil(a.duration * 60); i++) {
      const { badge: hidden, ...left } = a.at(i / 60);
      const { badge: named, ...right } = b.at(i / 60);
      assert.deepEqual(left, right);
      if (!text) {
        assert.equal(hidden.scale, 0);
        assert.equal(named.name.opacity, 1);
      }
    }
    assert.equal(a.at(a.duration).badge.scale, 0);
    assert.equal(b.at(b.duration).badge.name.opacity, 1);
  }
});

test('both templates can be selected and retimed without Typing', () => {
  for (const id of ['thinking-pop', 'thinking-glass']) {
    assert.ok(library.actionPresets.some(item => item.id === id));
    for (const duration of [.08, 3.6, 10]) {
      const clip = library.createAction(id, { duration });
      const badgeAt = time => clip.at(time)[0].thinkingBadge;
      assert.equal(badgeAt(0).thinking.opacity, 0);
      assert.equal(badgeAt(duration / 2).thinking.opacity, 1);
      assert.equal(badgeAt(duration).thinking.opacity, 0);
      if (id === 'thinking-pop') assert.equal(badgeAt(duration).scale, 0);
      else assert.equal(badgeAt(duration).name.opacity, 1);
    }
  }
});

test('click finishes before Thinking enters and the first letter waits one full second', () => {
  for (const initialBadge of [false, true]) {
    const id = initialBadge ? 'thinking-glass' : 'thinking-pop';
    const [pressed] = library.createAction(id).at(.21);
    assert.ok(pressed.scale < .9);
    assert.equal(pressed.thinkingBadge.expansion * (pressed.thinkingBadge.scale ?? 1), 0);
    const options = { initialBadge, pop: { enterDuration: .75 } };
    const take = typing.create(library, '你好', options);
    const click = take.at(take.pressAt + .054);
    assert.ok(click.pointer.scale < .9);
    assert.equal(click.badge.thinking.opacity, 0);
    assert.equal(click.badge.frost, 0);
    assert.equal(take.at(take.thinkingAt).pointer.scale, 1);
    const ready = take.thinkingAt + library.createThinkingBadge(options).enterDuration;
    assert.equal(take.at(ready).badge.thinking.opacity, 1);
    assert.equal(take.at(ready + .999).text, '');
    assert.equal(take.at(ready + 1).text, '你');
  }
});
