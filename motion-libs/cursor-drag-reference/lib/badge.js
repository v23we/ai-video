(function (root) {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const base = {
    visible: true, scale: 1, width: 148, height: 0, autoWidth: true, minWidth: 64,
    font: 'Inter, system-ui, Microsoft YaHei, sans-serif', fontSize: 30, weight: 500,
    zhFont:'Microsoft YaHei, PingFang SC, sans-serif', zhSize:30, zhWeight:500,
    wordFont:'Iowan Old Style, Baskerville, Times New Roman, serif', wordSize:38, wordWeight:600,
    spacing: 0, lineHeight: 44, textColor: '#ffffff',
    followColor: true, background: '#367fee', opacity: 1,
    radius: 36, separateCorners: false, tl: 4, tr: 36, br: 36, bl: 36,
    padX: 29, padY: 14, gap: 6,
    stroke: '#1557b2', strokeWidth: 0, tintStroke: true,
    shadow: '#367fee', shadowX:7, shadowY:7, shadowEnabled:true, shadowBlur: 9, shadowOpacity: 0,
    offsetX: 34, offsetY: 25, avoid: true, delay: -1,
  };
  const presets = {
    asymmetric: { ...base, separateCorners: true, strokeWidth: 3.6, shadowOpacity: .16 },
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
    const [l,r,t,b] = [s.padX,s.padX,s.padY,s.padY];
    const margin = l + r + s.strokeWidth;
    const regular = Math.max(s.minWidth, margin + 4, s.autoWidth ? nameWidth + margin : s.width);
    const expanded = Math.max(s.minWidth, wordWidth + margin, pop ? 0 : regular);
    const width = Math.min(Math.max(margin+4,s.maxWidth ?? Infinity),regular + (expanded - regular) * expansion);
    const line = Math.max(s.lineHeight, s.fontSize * 1.2, s.zhSize*1.2, s.wordSize*1.16*expansion);
    const height = Math.max(t+b+s.strokeWidth+4, s.height || (line+t+b));
    const usableHeight = height - t - b - s.strokeWidth;
    const available = width - margin;
    return { width, height, cx: (width+l-r)/2, cy: (height+t-b)/2,
      nameFit: Math.min(1, usableHeight/(Math.max(1,s.fontSize,s.zhSize)*1.2), available / Math.max(1,nameWidth)),
      wordFit: Math.min(1, usableHeight/(s.wordSize*1.06), available / Math.max(1,wordWidth)) };
  }

  function attributes(node, values) {
    for (const [key,value] of Object.entries(values)) node.setAttribute(key,value);
  }
  function shadowFilter(s) {
    return !s.shadowEnabled || !s.shadowOpacity ? 'none' :
      'drop-shadow('+s.shadowX+'px '+s.shadowY+'px '+s.shadowBlur+'px '+s.shadow+Math.round(s.shadowOpacity*255).toString(16).padStart(2,'0')+')';
  }
  function runs(label) {
    return label.match(/[\p{Script=Han}\u3000-\u303f\uff00-\uffef]+|[^\p{Script=Han}\u3000-\u303f\uff00-\uffef]+/gu) ?? [];
  }
  function typeset(node,label,s) {
    node.replaceChildren();
    for (const part of runs(label)) {
      const span=node.ownerDocument.createElementNS(ns,'tspan');
      if (/[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u.test(part))
        attributes(span,{'font-family':s.zhFont,'font-size':s.zhSize,'font-weight':s.zhWeight});
      span.textContent=part;
      node.append(span);
    }
  }
  function measure(node) {
    const box=node.getBBox();
    return {width:Math.ceil(Math.max(node.getComputedTextLength(),box.width))+4,
      height:box.height,x:-box.x-box.width/2,y:-box.y-box.height/2};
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
      const key = JSON.stringify([label,s.font,s.fontSize,s.weight,s.spacing,s.zhFont,s.zhSize,s.zhWeight,s.wordFont,s.wordSize,s.wordWeight,!!thinkingBadge,doc.fonts?.status]);
      if (key !== metrics) {
        typeset(name,label,s);
        if (thinkingBadge) {
          typeset(thinking.name,label,s);
          attributes(thinking.word,{'font-family':s.wordFont,'font-size':s.wordSize,'font-weight':s.wordWeight});
        }
        measured = { normal:measure(name), word:thinkingBadge ? measure(thinking.word) : null };
        metrics = key;
      }
      const {normal,word}=measured;
      const nameWidth=normal.width, wordWidth=word?.width ?? 0;
      const pop = thinkingBadge?.scale != null;
      const parts = pop ? [] : runs(label);
      const chinese = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u;
      if (!parts.some(part=>chinese.test(part))) s.zhSize=0;
      if (!parts.some(part=>!chinese.test(part))) s.fontSize=0;
      const actualHeight = Math.max(s.lineHeight,pop ? 0 : normal.height,(word?.height??0)*(thinkingBadge?.expansion??0));
      s.lineHeight=actualHeight;
      const dims = layoutBadge(s,nameWidth,wordWidth,thinkingBadge?.expansion,thinkingBadge?.scale != null);
      const safeHeight=dims.height-s.padY*2-s.strokeWidth;
      dims.nameFit=Math.min(dims.nameFit,safeHeight/Math.max(1,normal.height));
      dims.wordFit=Math.min(dims.wordFit,safeHeight/Math.max(1,word?.height??0));
      Object.assign(dims,{normal,word});
      const {width,height,cx,cy,nameFit} = dims;
      const d = roundedBox(0,0,width,height,s);
      attributes(background,{ d,fill,'fill-opacity':s.opacity,stroke:s.tintStroke ? fill : s.stroke,
        'stroke-width':s.strokeWidth });
      background.style.stroke = s.tintStroke ? 'color-mix(in srgb, '+fill+' 77%, black)' : s.stroke;
      background.style.filter = shadowFilter(s);
      name.setAttribute('transform',`translate(${cx} ${cy}) scale(${nameFit}) translate(${normal.x} ${normal.y})`);
      if (thinkingBadge) {
        thinking.element.setAttribute('transform',`translate(${cx} ${cy})`);
        thinking.update(thinkingBadge, label, glass, type, dims, roundedBox(-cx,-cy,width,height,s));
      }
      element.setAttribute('transform',`translate(${x} ${y}) scale(${zoom})`);
      return { width: width * unit*s.scale, height: height * unit*s.scale, zoom };
    }
    return { element, update, remove: () => element.remove() };
  }
  const api = { shadowFilter, runs, badgePresets: presets, badgeStyle, layoutBadge, createBadge };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorBadge = api;
})(globalThis);
