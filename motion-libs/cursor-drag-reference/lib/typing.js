(function (root) {
  'use strict';

  const params = typeof module === 'object' && module.exports
    ? require('../data/typing-params.js')
    : root.CursorTypingParams;
  const start = [1140, 535];
  const target = [222, 503];
  const glideStart = .65;
  const glideDuration = 1.15;
  const clickStart = glideStart + glideDuration;
  const firstLetterAt = 2.4;
  const letterInterval = .12;
  const finalHold = 1.5;
  const pointerSize = 74;

  function create(actions, text) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const letters = Array.from(segmenter.segment(text), item => item.segment);
    const glide = actions.createAction('glide', {
      from: start, to: target, duration: glideDuration, strength: .4, size: pointerSize,
    });
    const clickPreset = actions.getActionPreset('click');
    const click = actions.createAction(clickPreset, { origin: target, size: pointerSize });
    const pressAt = clickStart + clickPreset.events.find(event => event.type === 'click').at * click.duration;
    const clickEnd = clickStart + click.duration;
    const lastLetterAt = firstLetterAt + Math.max(0, letters.length - 1) * letterInterval;
    const duration = lastLetterAt + finalHold;
    const beforeGlide = actions.createAction('wiggle', {
      origin: start, duration: glideStart, size: pointerSize,
      wiggle: params.wiggle.beforeGlide,
    });
    const wiggleStart = clickStart - Math.min(glideDuration, Math.max(0, params.wiggle.glideOverlap));
    const typingWiggle = actions.createAction('wiggle', {
      origin: [0, 0], duration: duration - wiggleStart, size: pointerSize,
      wiggle: params.wiggle.duringTyping,
    });

    return {
      duration,
      at(seconds) {
        const time = Math.min(duration, Math.max(0, Number.isFinite(seconds) ? seconds : 0));
        let pointer;
        if (time < glideStart) [pointer] = beforeGlide.at(time);
        else if (time < clickStart) [pointer] = glide.at(time - glideStart);
        else if (time < clickEnd) [pointer] = click.at(time - clickStart);
        else [pointer] = click.at(click.duration);
        if (time >= wiggleStart) {
          const [delta] = typingWiggle.at(time - wiggleStart);
          pointer = { ...pointer, x: pointer.x + delta.x, y: pointer.y + delta.y, angle: pointer.angle + delta.angle };
        }
        const count = time < firstLetterAt
          ? 0
          : Math.min(letters.length, Math.floor((time - firstLetterAt) / letterInterval + 1e-8) + 1);
        const typing = count > 0 && time <= lastLetterAt + letterInterval;
        return {
          pointer,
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
