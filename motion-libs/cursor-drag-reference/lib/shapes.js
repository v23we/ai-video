(function (root) {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const defaultLabel = '小明';
  const labelWidth = 140;
  const labelHeight = 72;
  const defaultSize = 96;
  const anchor = [29, 53];
  const { layout, behindPointer, atTail } = typeof module === 'object' && module.exports
    ? require('./badge-layout.js')
    : root.CursorDragBadgeLayout;
  const labelOffset = layout.offset;
  const light = '#fffaf4';
  const font = 'system-ui, "Microsoft YaHei", sans-serif';
  const pointerPath = 'M5 13C4.5 5 11.5 1 17.5 6L71 52C78 58 76 67 68 68L48 69C39 69.5 34 73 29 80L18 94C13 100 5 97 5 90Z';
  const variants = Object.freeze({
    blue: '#367fee', orange: '#cd6f58', violet: '#7954f0', red: '#e54f60',
  });

  function createCursor(parent, { badgeStyle: defaultStyle, label = defaultStyle?.label ?? defaultLabel, alignBadgeToTail = false, badgeContent } = {}) {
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
    badge.append(background, badgeContent ?? text);
    let styled, hand;

    const pointer = doc.createElementNS(svgNS, 'path');
    pointer.setAttribute('d', pointerPath);
    pointer.setAttribute('stroke', light);
    pointer.setAttribute('stroke-width', '7');
    pointer.setAttribute('stroke-linejoin', 'round');
    element.append(badge, pointer);
    parent.append(element);

    return {
      element,
      update({ x, y, color = variants.blue, angle = 0, size = defaultSize, scale = 1, visible = true,
        label: name = label, badge: box, badgeWidth = labelWidth, thinkingBadge, glass, badgeStyle = defaultStyle, kind, grip, handMix, handStyle, cursorShadow,
        badgeLagX, badgeLagY, badgeAngle = angle }) {
        const styledBadge = badgeStyle || thinkingBadge;
        const showBadge = Boolean((name || thinkingBadge) && (box || (box === undefined && visible)));
        element.setAttribute('visibility', visible || showBadge ? 'visible' : 'hidden');
        pointer.setAttribute('display', visible ? 'inline' : 'none');
        const unit = size / 100;
        if (visible) {
          pointer.setAttribute('fill', color);
          pointer.setAttribute('transform', `translate(${x} ${y}) rotate(${angle}) scale(${unit * scale}) translate(${-anchor[0]} ${-anchor[1]})`);
        }
        const shadow = cursorShadow && (typeof module === 'object' && module.exports ? require('./badge.js') : root.CursorBadge).shadowFilter(cursorShadow);
        if (shadow) pointer.style.filter=shadow;
        const mix = handMix ?? (kind === 'open-hand' || kind === 'closed-hand' ? 1 : 0);
        pointer.setAttribute('opacity', 1 - mix);
        if (mix && visible) {
          const hands = typeof module === 'object' && module.exports ? require('./hand.js') : root.CursorHand;
          hand ??= hands.createHand(element);
          if (shadow) hand.element.style.filter=shadow;
          hand.update({ ...handStyle, grip: grip ?? (kind === 'closed-hand' ? 1 : 0), color, opacity: mix,
            transform: `translate(${x} ${y}) rotate(${angle}) scale(${unit * scale})` });
        } else if (hand) hand.element.setAttribute('opacity',0);
        badge.setAttribute('display', showBadge && !styledBadge ? 'inline' : 'none');
        if (styled && (!showBadge || !styledBadge)) styled.element.setAttribute('display','none');
        if (!showBadge) return;
        if (styledBadge) {
          const badges = typeof module === 'object' && module.exports ? require('./badge.js') : root.CursorBadge;
          styled ??= badges.createBadge(element);
          if (styled.element.previousSibling !== badge) badge.after(styled.element);
          const style = badges.badgeStyle(badgeStyle);
          const dims = styled.update({ style, label:name, color, thinkingBadge, glass, unit });
          const dx = (style.offsetX - labelOffset[0])*unit, dy = (style.offsetY - labelOffset[1])*unit;
          let pos = box ? [box.x + dx,box.y + dy] : [x + style.offsetX*unit,y + style.offsetY*unit];
          if (visible && style.avoid) {
            const pose = { x,y,angle:badgeAngle,unit,scale,gap:style.gap };
            pos = alignBadgeToTail
              ? atTail(pose,dims.width,dims.height,(badgeLagX ?? 0)+dx,(badgeLagY ?? 0)+dy)
              : behindPointer(pose,pos,dims.width,dims.height);
          }
          if (style.fitStage && visible) {
            const view = parent.ownerSVGElement?.viewBox?.baseVal ?? parent.viewBox?.baseVal;
            if (view?.width) {
              // Slide along the edge, never resize the text or flip sides mid-transition.
              pos[0]=Math.max(view.x+12,Math.min(pos[0],view.x+view.width-12-dims.width));
              pos[1]=Math.max(view.y+12,Math.min(pos[1],view.y+view.height-12-dims.height));
            }
          }
          styled.element.setAttribute('transform',`translate(${pos[0]} ${pos[1]}) scale(${dims.zoom ?? 0})`);
          return;
        }
        if (badgeContent) {
          background.setAttribute('width', badgeWidth);
          badgeContent.setAttribute('transform', `translate(${badgeWidth/2} ${labelHeight/2})`);
        } else if (text.textContent !== name) {
          text.textContent = name;
          const width = Math.max(labelWidth, Math.ceil(text.getComputedTextLength()) + 40);
          background.setAttribute('width', width);
          text.setAttribute('x',width/2);
        }
        background.setAttribute('fill',color);
        const position = box ? [box.x, box.y] : [x + labelOffset[0] * unit, y + labelOffset[1] * unit];
        const width = Number(background.getAttribute('width')) * unit;
        const height = labelHeight * unit;
        const pose = { x, y, angle: badgeAngle, unit, scale };
        let [left, top] = position;
        if (visible) {
          [left, top] = alignBadgeToTail
            ? atTail(pose, width, height, badgeLagX, badgeLagY)
            : behindPointer(pose, position, width, height);
        }
        badge.setAttribute('transform', `translate(${left} ${top}) scale(${unit})`);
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
