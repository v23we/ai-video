(function (root) {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const base = {
    visible: true, scale: 1, width: 148, height: 0, autoWidth: true, minWidth: 64,
    font: 'Inter, system-ui, Microsoft YaHei, sans-serif', fontSize: 30, weight: 500,
    autoLayout:true, paddingRatio:1,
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
    const style={ ...(presets[preset] ?? presets.asymmetric), preset, ...options };
    // Keep existing standalone calls with explicit manual dimensions useful.
    if (options.autoLayout == null && ['width','height','autoWidth','minWidth','padX','padY','lineHeight']
      .some(k=>options[k]!=null && options[k]!==base[k])) style.autoLayout=false;
    return style;
  }

  function roundedBox(x, y, w, h, s) {
    const limit = Math.min(w, h) / 2;
    const factor = s.autoLayout ? h / 72 : 1;
    const [a,b,c,d] = (s.separateCorners ? [s.tl,s.tr,s.br,s.bl] : Array(4).fill(s.radius))
      .map(v => Math.max(0, Math.min(v * factor,limit)));
    const r = x + w, t = y + h;
    return `M${x+a} ${y}H${r-b}A${b} ${b} 0 0 1 ${r} ${y+b}V${t-c}A${c} ${c} 0 0 1 ${r-c} ${t}H${x+d}A${d} ${d} 0 0 1 ${x} ${t-d}V${y+a}A${a} ${a} 0 0 1 ${x+a} ${y}Z`;
  }

  function layoutBadge(s, nameWidth, wordWidth = 0, expansion = 0, pop = false, ink = s.fontSize*.85) {
    // Measure the two resting widths independently, even when the name is longer.
    const auto = s.autoLayout;
    const em = ink / .85;
    const padX = auto ? em * 29/30 * s.paddingRatio : s.padX;
    const padY = auto ? em * 14/30 * s.paddingRatio : s.padY;
    const lineHeight = auto ? em * 44/30 : Math.max(ink, s.lineHeight);
    const margin = 2 * padX + s.strokeWidth;
    const min = auto ? 0 : Math.max(s.minWidth, s.autoWidth ? 0 : s.width);
    const regular = Math.max(min, nameWidth + margin);
    const expanded = Math.max(min, wordWidth + margin);
    const width = pop ? expanded : regular + (expanded - regular) * expansion;
    const height = Math.max(auto ? 0 : s.height, lineHeight + 2*padY + s.strokeWidth);
    return { width, height, cx:width/2, cy:height/2, padX, padY, lineHeight, nameFit:1, wordFit:1 };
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
  // SVG getBBox includes the font's line box. Canvas ink bounds exclude that
  // leading and account for fallback glyphs, including mixed-script labels.
  function measure(node, ctx, type) {
    if (!ctx) {
      const box=node.getBBox();
      return {width:Math.max(node.getComputedTextLength(),box.width),height:box.height,
        x:-box.x-box.width/2,y:-box.y-box.height/2};
    }
    const size=type['font-size'];
    const unit=size/240;
    ctx.font=type['font-weight']+' 240px '+type['font-family'];
    ctx.letterSpacing=type['letter-spacing']/unit+'px';
    const m=ctx.measureText(node.textContent);
    const ascent=m.actualBoundingBoxAscent, descent=m.actualBoundingBoxDescent;
    const width=Math.max(m.width, m.actualBoundingBoxRight+m.actualBoundingBoxLeft);
    return {width:width*unit, height:(ascent+descent)*unit,
      x:(m.width+m.actualBoundingBoxLeft-m.actualBoundingBoxRight)*unit/2, y:(ascent-descent)*unit/2};
  }
  function typography(style) {
    return {
      'font-family':style.font+', "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif',
      'font-size':style.fontSize, 'font-weight':style.weight, 'letter-spacing':style.spacing,
    };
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
    const ctx=doc.createElement?.('canvas').getContext('2d');
    attributes(name, { 'text-anchor':'middle' });
    let thinking, metrics, measured;
    function update({ style = {}, label = style.label ?? defaults.label ?? '小明', color = '#367fee', thinkingBadge, glass,
      x = 0, y = 0, unit = 1 } = {}) {
      const s = badgeStyle({ ...defaults, ...style });
      const zoom = unit * s.scale * (thinkingBadge?.scale ?? 1);
      const shown = zoom > 0 && (thinkingBadge || (s.visible && label));
      element.setAttribute('display',shown ? 'inline' : 'none');
      if (!shown) return {width:0,height:0};
      const fill = s.followColor ? color : s.background;

      const type={...typography(s),fill:s.textColor};
      const wordStyle={...s,...s.thinkingText};
      const wordType=typography(wordStyle);
      const pop=thinkingBadge?.scale!=null;
      attributes(name,type);
      name.setAttribute('visibility',thinkingBadge ? 'hidden' : 'visible');
      if (thinkingBadge && !thinking) {
        const api = typeof module === 'object' && module.exports ? require('./thinking-badge.js') : root.CursorThinkingBadge;
        thinking = api.createContent(doc);
        element.append(thinking.element);
      }
      if (thinking) thinking.element.setAttribute('display',thinkingBadge ? 'inline' : 'none');
      const key = JSON.stringify([label,type,wordType,pop,!!thinkingBadge,doc.fonts?.status]);
      if (key !== metrics) {
        name.textContent=label;
        const normal=measure(name,ctx,type);
        // Punctuation or an empty label is not a useful size reference.
        const ink=normal.height >= s.fontSize*.5 ? normal.height : s.fontSize*.85;
        measured={normal,ink};
        if (thinkingBadge) {
          thinking.name.textContent=label;
          attributes(thinking.word,wordType);
          const word=measure(thinking.word,ctx,wordType);
          measured.word=word;
          // Preserve optical matching for standalone shared styles. Independent settings
          // use their own ink bounds, including in the name-free pop mode.
          const match=!pop && !s.thinkingText;
          measured.compensation=match && word.height ? ink/word.height : 1;
        }
        metrics=key;
      }
      const {normal,word,ink,compensation=1}=measured;
      const progress=pop ? 1 : thinkingBadge?.expansion??0;
      const wordInk=word?.height ? word.height*compensation : ink;
      const activeInk=ink+(wordInk-ink)*progress;
      const dims=layoutBadge(s,normal.width,(word?.width??0)*compensation,progress,pop,activeInk);
      dims.wordColor=wordStyle.textColor;
      Object.assign(dims,{normal,word,wordFit:compensation});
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
