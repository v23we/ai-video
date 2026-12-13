import { opening } from '../Tune/astra.js';

export function svg(parent, tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

export function glowFilter(color,glow={}) {
  const { radius, inner, outer } = { ...CursorTypingParams.glow, ...glow };
  return radius ? [ [radius / 4, inner], [radius, outer] ].map(([blur, opacity]) =>
    'drop-shadow(0 0 ' + blur + 'px color-mix(in srgb,' + color + ' ' + opacity + '%, transparent))'
  ).join(' ') : '';
}

export function mountCursor(parent, spec) {
  const group = svg(parent, 'g',{'data-asset':spec.id});
  const [x, y] = spec.textAt ?? [198, 431];
  const text = svg(group, 'text', { x, y, fill: 'currentColor', 'font-size': 58,
    'dominant-baseline': 'central', ...spec.textStyle });
  const caret = svg(group, 'rect', { y: y - 37, width: 5, height: 74, rx: 2 });
  const cursor = CursorDragReference.createCursor(group, spec);
  const thinking=spec.character==='orange'?CursorThinkingBadge.create({initialBadge:true}):null;
  return (pose,time,style,edit) => {
    group.style.display = pose ? '' : 'none';
    if (!pose) return;
    group.style.opacity = pose.opacity ?? 1;
    const active=thinking && time>=opening.think && time<opening.returnName+thinking.exitDuration;
    const view={...pose};
    if(style && spec.character)view.cursorShadow={...pose.cursorShadow,shadowOpacity:style.shadowOpacity,shadowBlur:style.shadowBlur};
    if(active)view.thinkingBadge=thinking.at(time,opening.think,opening.returnName);
    if(edit){
      const {cursor:config={},hand,badge={},shadow,badgeShadow}=edit;
      view.color=config.color??pose.color;
      view.size=config.size??pose.size;
      if(config.kind&&config.kind!=='auto'){
        view.kind=config.kind;
        view.handMix=view.kind==='arrow'?0:1;
        view.grip=view.kind==='closed-hand'?1:0;
      }
      view.cursorShadow={...view.cursorShadow,...shadow};
      view.handStyle={...pose.handStyle,...hand};
      view.badgeStyle={...spec.badgeStyle,...badge,...badgeShadow};
      view.label=badge.label??spec.label;
      if(badge.visible===false){view.badge=null;view.thinkingBadge=null;}
      if(view.badge&&view.size!==pose.size){
        const unit=(view.size-pose.size)/100;
        view.badge={...view.badge,x:view.badge.x+34*unit,y:view.badge.y+25*unit};
      }
    }
    cursor.update(view);
    const badge=cursor.element.children[1];
    if(badge?.localName==='g'&&badge.firstElementChild?.localName==='path')badge.dataset.badge='true';
    text.textContent = pose.typed ?? '';
    caret.style.display = pose.caret ? '' : 'none';
    if (pose.caret) {
      const color = pose.color;
      caret.setAttribute('x', x + text.getComputedTextLength() + (pose.typed ? 4 : 0));
      caret.setAttribute('fill', color);
      caret.style.filter = glowFilter(color,pose.glow);
    }
  };
}

export function mountObject(parent, spec) {
  const group = svg(parent, 'g',{'data-asset':spec.id});
  const update = spec.mount(group, svg);
  // Use the visible extent for artwork containing clipped and off-screen children.
  const bounds=spec.bounds?svg(group,'rect',{...spec.bounds,fill:'none'}):group;
  const selection = CursorDragReference.createSelectionBox(bounds, { auto: false, progress: 0 });
  return pose => {
    const { x = 0, y = 0, angle = 0, scale = 1, opacity = 1 } = pose;
    group.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + scale + ')');
    group.style.opacity = opacity;
    group.style.pointerEvents=opacity<=.01?'none':'';
    update?.(pose);
    selection.update({ ...CursorDragReference.selectionDefaults, ...spec.selection, ...pose.selectionStyle,
      color: pose.color ?? spec.color, progress: (pose.selection ?? 0) * (bounds===group?opacity:1) });
  };
}
