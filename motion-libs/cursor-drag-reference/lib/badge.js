(function (root) {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const base = {
    visible: true, scale: 1, width: 148, height: 0, autoWidth: true, minWidth: 64,
    font: 'Inter, system-ui, Microsoft YaHei, sans-serif', fontSize: 30, weight: 500,
    spacing: 0, lineHeight: 44, textColor: '#ffffff',
    followColor: true, background: '#367fee', opacity: 1,
    radius: 36, separateCorners: false, tl: 4, tr: 36, br: 36, bl: 36,
    padX: 29, padY: 14, separatePadding: false, left: 29, right: 36, top: 14, bottom: 14,
    stroke: '#1557b2', strokeWidth: 0, tintStroke: true,
    shadow: '#367fee', shadowDistance: 7, shadowBlur: 9, shadowOpacity: 0,
    offsetX: 34, offsetY: 25, avoid: true, delay: -1,
  };
  const presets = {
    asymmetric: { ...base, separateCorners: true, separatePadding: true, strokeWidth: 3.6, shadowOpacity: .16 },
    capsule: { ...base, radius: 999 },
    rectangle: { ...base, radius: 0 },
  };
  function badgeStyle(options = {}) {
    const preset = options.preset ?? 'asymmetric';
    return { ...(presets[preset] ?? presets.asymmetric), preset, ...options };
  }

  function roundedBox(x, y, w, h, s) {
    const limit = Math.min(w, h) / 2;
    const [a,b,c,d] = (s.separateCorners ? [s.tl,s.tr,s.br,s.bl] : Array(4).fill(s.radius))
      .map(v => Math.max(0, Math.min(v,limit)));
    const r = x + w, t = y + h;
    return `M${x+a} ${y}H${r-b}A${b} ${b} 0 0 1 ${r} ${y+b}V${t-c}A${c} ${c} 0 0 1 ${r-c} ${t}H${x+d}A${d} ${d} 0 0 1 ${x} ${t-d}V${y+a}A${a} ${a} 0 0 1 ${x+a} ${y}Z`;
  }

  function layoutBadge(s, nameWidth, wordWidth = 0, expansion = 0, pop = false) {
    const [l,r,t,b] = s.separatePadding ? [s.left,s.right,s.top,s.bottom] : [s.padX,s.padX,s.padY,s.padY];
    const margin = l + r + s.strokeWidth;
    const regular = Math.max(s.minWidth, margin + 4, s.autoWidth ? nameWidth + margin : s.width);
    const expanded = Math.max(s.minWidth, wordWidth + margin, pop ? 0 : regular);
    const width = Math.min(Math.max(margin+4,s.maxWidth ?? Infinity),regular + (expanded - regular) * expansion);
    const line = Math.max(s.lineHeight, s.fontSize * 1.2, 44*expansion);
    const height = Math.max(t+b+s.strokeWidth+4, s.height || (line+t+b));
    const usableHeight = height - t - b - s.strokeWidth;
    const available = width - margin;
    return { width, height, cx: (width+l-r)/2, cy: (height+t-b)/2,
      nameFit: Math.min(1, usableHeight/(s.fontSize*1.2), available / Math.max(1,nameWidth)),
      wordFit: Math.min(1, usableHeight/40, available / Math.max(1,wordWidth)) };
  }

  function attributes(node, values) {
    for (const [key,value] of Object.entries(values)) node.setAttribute(key,value);
  }
  function createBadge(parent, defaults = {}) {
    const doc = parent.ownerDocument;
    const element = doc.createElementNS(ns,'g');
    const background = doc.createElementNS(ns,'path');
    const name = doc.createElementNS(ns,'text');
    element.append(background,name);
    parent.append(element);
    element.style.filter = 'none';
    element.setAttribute('pointer-events','none');
    attributes(name, { 'dominant-baseline':'central', 'text-anchor':'middle' });
    let thinking, metrics, measured;
    function update({ style = {}, label = style.label ?? defaults.label ?? '小明', color = '#367fee', thinkingBadge, glass,
      x = 0, y = 0, unit = 1 } = {}) {
      const s = badgeStyle({ ...defaults, ...style });
      const zoom = unit * s.scale * (thinkingBadge?.scale ?? 1);
      const shown = zoom > 0 && (thinkingBadge || (s.visible && label));
      element.setAttribute('display',shown ? 'inline' : 'none');
      if (!shown) return {width:0,height:0};
      const fill = s.followColor ? color : s.background;
      if (name.textContent !== label) name.textContent = label;
      const type = { 'font-family':s.font, 'font-size':s.fontSize, 'font-weight':s.weight,
        'letter-spacing':s.spacing, fill:s.textColor };
      attributes(name,type);
      name.setAttribute('visibility',thinkingBadge ? 'hidden' : 'visible');
      if (thinkingBadge && !thinking) {
        const api = typeof module === 'object' && module.exports ? require('./thinking-badge.js') : root.CursorThinkingBadge;
        thinking = api.createContent(doc);
        element.append(thinking.element);
      }
      if (thinking) thinking.element.setAttribute('display',thinkingBadge ? 'inline' : 'none');
      const key = JSON.stringify([label,s.font,s.fontSize,s.weight,s.spacing,!!thinkingBadge,doc.fonts?.status]);
      if (key !== metrics) {
        measured = { nameWidth:Math.ceil(name.getComputedTextLength())+2,
          wordWidth:thinkingBadge ? Math.ceil(thinking.wordWidth())+4 : 0 };
        metrics = key;
      }
      const { nameWidth,wordWidth } = measured;
      const dims = layoutBadge(s,nameWidth,wordWidth,thinkingBadge?.expansion,thinkingBadge?.scale != null);
      const {width,height,cx,cy,nameFit} = dims;
      const d = roundedBox(0,0,width,height,s);
      attributes(background,{ d,fill,'fill-opacity':s.opacity,stroke:s.tintStroke ? fill : s.stroke,
        'stroke-width':s.strokeWidth });
      background.style.stroke = s.tintStroke ? 'color-mix(in srgb, '+fill+' 77%, black)' : s.stroke;
      background.style.filter = s.shadowOpacity ? 'drop-shadow('+s.shadowDistance+'px '+s.shadowDistance+'px '+s.shadowBlur+'px '+s.shadow+Math.round(s.shadowOpacity*255).toString(16).padStart(2,'0')+')' : 'none';
      name.setAttribute('transform',`translate(${cx} ${cy}) scale(${nameFit})`);
      if (thinkingBadge) {
        thinking.element.setAttribute('transform',`translate(${cx} ${cy})`);
        thinking.update(thinkingBadge, label, glass, type, dims, roundedBox(-cx,-cy,width,height,s));
      }
      element.setAttribute('transform',`translate(${x} ${y}) scale(${zoom})`);
      return { width: width * unit*s.scale, height: height * unit*s.scale, zoom };
    }
    return { element, update, remove: () => element.remove() };
  }
  const api = { badgePresets: presets, badgeStyle, layoutBadge, createBadge };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorBadge = api;
})(globalThis);
