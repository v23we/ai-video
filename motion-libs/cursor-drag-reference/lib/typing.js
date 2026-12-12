(function (root) {
  'use strict';

  const params = typeof module === 'object' && module.exports
    ? require('../data/typing-params.js')
    : root.CursorTypingParams;
  const start = [1140, 535];
  const target = [222, 526];
  const glideStart = .65;
  const glideDuration = 1.15;
  const letterInterval = .12;
  const finalHold = 1.5;
  const pointerSize = 74;

  function smooth(t) {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
  }

  // Critically damped step, normalized to land exactly on the last frame.
  function settle(t) {
    const u = 7 * Math.max(0, Math.min(1, t));
    return (1 - (1 + u) * Math.exp(-u)) / (1 - 8 * Math.exp(-7));
  }

  function badgeAt(time, arrival, finished) {
    const { switchDuration, shinePeriod } = params.badge;
    const returning = time >= finished;
    const t = (time - (returning ? finished : arrival)) / switchDuration;
    const exit = t / .48;
    const enter = (t - .2) / .8;
    const growth = settle(enter);
    const outgoing = { y: -46 * settle(exit), scale: 1, opacity: 1 - smooth(exit) };
    const incoming = { y: 36 * (1 - growth), scale: .76 + .24 * growth,
      opacity: smooth(enter * 1.6) };
    const elapsed = Math.max(0, time - arrival - switchDuration * .55);
    return {
      name: returning ? incoming : outgoing,
      thinking: returning ? outgoing : incoming,
      expansion: returning ? 1 - settle(t) : settle(t),
      // Both labels pass behind the same pane as they cross.
      frost: smooth(t / .25) * (1 - smooth((t - .25) / .67)),
      shine: (elapsed % shinePeriod) / shinePeriod,
    };
  }

  function create(actions, text) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const letters = Array.from(segmenter.segment(text), item => item.segment);
    const glidePreset = actions.getActionPreset('glide');
    const glide = actions.createAction(glidePreset, {
      from: start, to: target, duration: glideDuration, strength: .4, size: pointerSize,
    });
    // The glide preset includes a tail after its move has reached the input.
    const move = glidePreset.events.find(event => event.type === 'move');
    const arrival = glideStart + (move.at + move.span) * glide.duration;
    const clickPreset = actions.getActionPreset('click');
    const click = actions.createAction(clickPreset, { origin: target, size: pointerSize });
    const pressAt = arrival + params.pauseAtInput;
    const clickStart = pressAt - clickPreset.events.find(event => event.type === 'click').at * click.duration;
    const firstLetterAt = pressAt + .4;
    const lastLetterAt = firstLetterAt + Math.max(0, letters.length - 1) * letterInterval;
    const finished = lastLetterAt + letterInterval;
    const duration = lastLetterAt + finalHold;
    const beforeGlide = actions.createAction('wiggle', {
      origin: start, duration: glideStart, size: pointerSize,
      wiggle: params.wiggle.beforeGlide,
    });
    const typingWiggle = actions.createAction('wiggle', {
      origin: target, duration: duration - pressAt, size: pointerSize,
      wiggle: params.wiggle.duringTyping,
    });

    return {
      duration,
      glassPreviewAt: arrival + params.badge.switchDuration * .51,
      glowPreviewAt: (firstLetterAt + lastLetterAt) / 2 + letterInterval / 2,
      at(seconds) {
        const time = Math.min(duration, Math.max(0, Number.isFinite(seconds) ? seconds : 0));
        let pointer;
        if (time < glideStart) [pointer] = beforeGlide.at(time);
        else if (time < pressAt) {
          [pointer] = glide.at(time - glideStart);
          pointer.angle *= smooth((arrival - time) / .16);
        } else {
          [pointer] = typingWiggle.at(time - pressAt);
          pointer.scale = click.at(time - clickStart)[0].scale;
        }
        const count = time < firstLetterAt
          ? 0
          : Math.min(letters.length, Math.floor((time - firstLetterAt) / letterInterval + 1e-8) + 1);
        const typing = count > 0 && time <= finished;
        return {
          pointer,
          badge: badgeAt(letters.length ? time : 0, arrival, finished),
          text: letters.slice(0, count).join(''),
          caretVisible: time >= pressAt && (typing || (time - pressAt) % .9 < .52),
        };
      },
    };
  }

  const api = { create };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorTyping = api;
})(globalThis);
