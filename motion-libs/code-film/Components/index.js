export function svg(parent, tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

export function mountCursor(parent, spec) {
  const group = svg(parent, 'g');
  const [x, y] = spec.textAt ?? [198, 431];
  const text = svg(group, 'text', { x, y, fill: 'currentColor', 'font-size': 58,
    'dominant-baseline': 'central', ...spec.textStyle });
  const caret = svg(group, 'rect', { y: y - 37, width: 5, height: 74, rx: 2 });
  const cursor = CursorDragReference.createCursor(group, spec);
  return pose => {
    group.style.display = pose ? '' : 'none';
    if (!pose) return;
    group.style.opacity = pose.opacity ?? 1;
    cursor.update(pose);
    text.textContent = pose.typed ?? '';
    caret.style.display = pose.caret ? '' : 'none';
    if (pose.caret) {
      const color = pose.color;
      const { radius, inner, outer } = { ...CursorTypingParams.glow, ...pose.glow };
      caret.setAttribute('x', x + text.getComputedTextLength() + (pose.typed ? 4 : 0));
      caret.setAttribute('fill', color);
      caret.style.filter = radius ? [ [radius / 4, inner], [radius, outer] ].map(([blur, opacity]) =>
        'drop-shadow(0 0 ' + blur + 'px color-mix(in srgb,' + color + ' ' + opacity + '%, transparent))'
      ).join(' ') : '';
    }
  };
}

export function mountObject(parent, spec) {
  const group = svg(parent, 'g');
  const update = spec.mount(group, svg);
  const selection = CursorDragReference.createSelectionBox(group, { auto: false, progress: 0 });
  return pose => {
    const { x = 0, y = 0, angle = 0, scale = 1, opacity = 1 } = pose;
    group.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + scale + ')');
    group.style.opacity = opacity;
    update?.(pose);
    selection.update({ ...CursorDragReference.selectionDefaults, ...pose.selectionStyle,
      color: pose.color, progress: (pose.selection ?? 0) * opacity });
  };
}
