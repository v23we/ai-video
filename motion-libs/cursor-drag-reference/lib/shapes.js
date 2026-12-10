(function (root) {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const defaultLabel = '小明';
  const labelWidth = 140;
  const labelHeight = 72;
  const defaultSize = 96;
  const anchor = [29, 53];
  const labelOffset = [34, 25];
  const light = '#fffaf4';
  const font = 'system-ui, "Microsoft YaHei", sans-serif';
  const pointerPath = 'M5 13C4.5 5 11.5 1 17.5 6L71 52C78 58 76 67 68 68L48 69C39 69.5 34 73 29 80L18 94C13 100 5 97 5 90Z';
  const variants = Object.freeze({ blue: '#3985ea' });

  function createCursor(parent, { label = defaultLabel } = {}) {
    const doc = parent.ownerDocument;
    const element = doc.createElementNS(svgNS, 'g');
    element.setAttribute('pointer-events', 'none');
    element.setAttribute('aria-hidden', 'true');
    element.setAttribute('visibility', 'hidden');

    const badge = doc.createElementNS(svgNS, 'g');
    const background = doc.createElementNS(svgNS, 'rect');
    background.setAttribute('height', labelHeight);
    background.setAttribute('rx', '16');
    const text = doc.createElementNS(svgNS, 'text');
    text.setAttribute('y', labelHeight / 2);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    text.setAttribute('fill', light);
    text.setAttribute('font-family', font);
    text.setAttribute('font-size', '39');
    text.setAttribute('font-weight', '700');
    badge.append(background, text);

    const pointer = doc.createElementNS(svgNS, 'path');
    pointer.setAttribute('d', pointerPath);
    pointer.setAttribute('stroke', light);
    pointer.setAttribute('stroke-width', '7');
    pointer.setAttribute('stroke-linejoin', 'round');
    element.append(badge, pointer);
    parent.append(element);

    return {
      element,
      update({ x, y, color = variants.blue, angle = 0, size = defaultSize, scale = 1, visible = true, label: name = label, badge: box }) {
        const showBadge = Boolean(name && (box || (box === undefined && visible)));
        element.setAttribute('visibility', visible || showBadge ? 'visible' : 'hidden');
        pointer.setAttribute('display', visible ? 'inline' : 'none');
        const unit = size / 100;
        if (visible) {
          pointer.setAttribute('fill', color);
          pointer.setAttribute('transform', `translate(${x} ${y}) rotate(${angle}) scale(${unit * scale}) translate(${-anchor[0]} ${-anchor[1]})`);
        }
        badge.setAttribute('display', showBadge ? 'inline' : 'none');
        if (!showBadge) return;
        if (text.textContent !== name) {
          text.textContent = name;
          const width = Math.max(labelWidth, Math.ceil(text.getComputedTextLength()) + 40);
          background.setAttribute('width', width);
          text.setAttribute('x', width / 2);
        }
        background.setAttribute('fill', color);
        const left = box ? box.x : x + labelOffset[0] * unit;
        const top = box ? box.y : y + labelOffset[1] * unit;
        const scaleX = box ? box.width / labelWidth : unit;
        const scaleY = box ? box.height / labelHeight : unit;
        badge.setAttribute('transform', `translate(${left} ${top}) scale(${scaleX} ${scaleY})`);
      },
      remove() { element.remove(); },
    };
  }

  function standaloneSVG(variant) {
    const color = variants[variant];
    if (!Object.hasOwn(variants, variant)) throw new RangeError('Unknown cursor variant: ' + variant);
    const x = anchor[0] + labelOffset[0];
    const y = anchor[1] + labelOffset[1];
    return `<svg xmlns="${svgNS}" width="208" height="154" viewBox="0 0 208 154">
  <title>${variant} · ${defaultLabel}</title>
  <g transform="translate(${x} ${y})">
    <rect width="${labelWidth}" height="${labelHeight}" rx="16" fill="${color}"/>
    <text x="${labelWidth / 2}" y="${labelHeight / 2}" text-anchor="middle" dominant-baseline="central" fill="${light}" font-family='system-ui, "Microsoft YaHei", sans-serif' font-size="39" font-weight="700">${defaultLabel}</text>
  </g>
  <path d="${pointerPath}" fill="${color}" stroke="${light}" stroke-width="7" stroke-linejoin="round"/>
</svg>`;
  }

  const api = { createCursor, standaloneSVG, variants, anchor: Object.freeze(anchor) };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorDragReferenceShapes = api;
})(globalThis);
