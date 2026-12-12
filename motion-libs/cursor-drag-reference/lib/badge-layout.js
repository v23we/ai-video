(function (root) {
  'use strict';

  const layout = Object.freeze({
    offset: Object.freeze([34, 25]),
    tailPadding: 6,
    pointerRadius: 58,
    tailReach: 43,
    forwardAngle: -125,
  });

  function behindPointer({ x, y, angle, unit, scale, gap = layout.tailPadding }, [left, top], width, height) {
    const radians = (layout.forwardAngle + angle) * Math.PI / 180;
    const backX = -Math.cos(radians);
    const backY = -Math.sin(radians);
    // Use the nearest corner along the arrow axis so the whole badge stays behind it.
    const nearestX = left + (backX < 0 ? width : 0);
    const nearestY = top + (backY < 0 ? height : 0);
    const clearance = (nearestX - x) * backX + (nearestY - y) * backY;
    const minimum = (layout.pointerRadius * scale + gap) * unit;
    const shift = Math.max(0, minimum - clearance);
    return [left + shift * backX, top + shift * backY];
  }

  function atTail({ x, y, angle, unit, scale, gap = layout.tailPadding }, width, height, lagX = 0, lagY = 0) {
    const radians = (layout.forwardAngle + angle) * Math.PI / 180;
    const backX = -Math.cos(radians);
    const backY = -Math.sin(radians);
    const boxReach = (Math.abs(backX) * width + Math.abs(backY) * height) / 2;
    const distance = boxReach + (layout.tailReach * Math.max(1, scale) + gap) * unit;
    // Preserve the lag along the tail and across it, keeping the rectangle behind the arrow.
    const correction = Math.max(0, -(lagX * backX + lagY * backY));
    return [x + lagX + backX * (distance + correction) - width / 2,
      y + lagY + backY * (distance + correction) - height / 2];
  }

  const api = { layout, behindPointer, atTail };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorDragBadgeLayout = api;
})(globalThis);
