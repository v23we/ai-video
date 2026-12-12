(function (root) {
  'use strict';

  const params = typeof module === 'object' && module.exports
    ? require('../data/typing-params.js')
    : root.CursorTypingParams;
  const thinking = typeof module === 'object' && module.exports
    ? require('./thinking-badge.js')
    : root.CursorThinkingBadge;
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

  function create(actions, text, options = {}) {
    const badge = thinking.create(options);
    const style = options.badgeStyle;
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
    const thinkingAt = clickStart + click.duration;
    const firstLetterAt = thinkingAt + badge.enterDuration + params.thinkingHold;
    const lastLetterAt = firstLetterAt + Math.max(0, letters.length - 1) * letterInterval;
    const finished = lastLetterAt + letterInterval;
    const motionEnd = lastLetterAt + finalHold;
    const duration = Math.max(motionEnd, finished + badge.exitDuration);
    const beforeGlide = actions.createAction('wiggle', {
      origin: start, duration: glideStart, size: pointerSize,
      wiggle: params.wiggle.beforeGlide,
    });
    const typingWiggle = actions.createAction('wiggle', {
      origin: target, duration: motionEnd - pressAt, size: pointerSize,
      wiggle: params.wiggle.duringTyping,
    });

    return {
      duration, pressAt, thinkingAt, firstLetterAt,
      popPreviewAt: thinkingAt + (options.pop?.enterDuration ?? params.badge.pop.enterDuration) * .22,
      exitPreviewAt: finished + badge.exitDuration - (options.pop?.exitDuration ?? params.badge.pop.exitDuration) / 2,
      glassPreviewAt: thinkingAt + params.badge.switchDuration * .51,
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
          pointer: style ? { ...pointer, badgeStyle:style, label:style.label } : pointer,
          badge: badge.at(letters.length ? time : 0, thinkingAt, finished),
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
