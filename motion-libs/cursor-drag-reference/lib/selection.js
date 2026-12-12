(function(root) {
  'use strict';
  const defaults = {
    visible:true, followColor:true, stroke:'#367fee', strokeWidth:3, handleSize:18,
    handleColor:'#ffffff', radius:0, gap:9, opacity:1, keep:false, fade:.12,
  };
  const ns = 'http://www.w3.org/2000/svg';
  function bounds({x,y,width,height}, gap) {
    return { x:x-gap, y:y-gap, width:width+gap*2, height:height+gap*2 };
  }
  function createSelectionBox(target, options = {}) {
    const doc = target.ownerDocument;
    const svg = target.namespaceURI === ns && typeof target.getBBox === 'function';
    const element = doc.createElementNS(ns, svg ? 'g' : 'svg');
    element.style.pointerEvents = 'none';
    element.setAttribute('aria-hidden','true');
    element.setAttribute('fill','none');
    if (!svg) element.style.position = 'absolute';
    const frame = doc.createElementNS(ns,'rect');
    const dots = Array.from({length:4}, () => doc.createElementNS(ns,'circle'));
    element.append(frame,...dots);
    target.after(element);
    const settings = { ...defaults, color:'#367fee', progress:1, ...options };
    let raf, previous;
    function update(values = {}) {
      Object.assign(settings, values);
      const s = settings;
      if (!target.parentNode) { element.style.opacity=0; return; }
      element.style.opacity = s.visible ? s.opacity * s.progress : 0;
      if (!s.visible || !s.progress) return;
      let rect;
      if (svg) {
        rect = target.getBBox();
        // The overlay is a sibling, outside the measured subtree.
        const parent = target.parentNode.getScreenCTM?.();
        const ctm = target.getScreenCTM?.();
        if (parent && ctm && parent.a*parent.d !== parent.b*parent.c) {
          const m = parent.inverse().multiply(ctm);
          element.setAttribute('transform', 'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')');
        } else element.setAttribute('transform',target.getAttribute('transform') || '');
      } else {
        const css = getComputedStyle(target);
        rect = { x:0,y:0,width:target.offsetWidth,height:target.offsetHeight };
        Object.assign(element.style, { position:css.position === 'fixed' ? 'fixed' : 'absolute',
          left:target.offsetLeft+'px', top:target.offsetTop+'px', width:rect.width+'px',height:rect.height+'px',
          overflow:'visible', background:'none', border:'none',padding:0,margin:0,borderRadius:0,
          transformOrigin:css.transformOrigin, transform:css.transform, translate:css.translate,
          rotate:css.rotate, scale:css.scale, zIndex:css.zIndex });
      }
      const box = bounds(rect,s.gap);
      const signature = JSON.stringify([box,s.strokeWidth,s.stroke,s.color,s.followColor,s.handleSize,s.handleColor,s.radius]);
      if (signature === previous) return;
      previous = signature;
      element.setAttribute('stroke',s.followColor ? s.color : s.stroke);
      element.setAttribute('stroke-width',s.strokeWidth);
      for(const [k,v] of Object.entries(box)) frame.setAttribute(k,v);
      frame.setAttribute('rx',s.radius);
      dots.forEach((dot,i)=>{
        dot.setAttribute('cx',box.x + (i%2)*box.width);
        dot.setAttribute('cy',box.y + Math.floor(i/2)*box.height);
        dot.setAttribute('r',s.handleSize/2);
        dot.setAttribute('fill',s.handleColor);
      });
    }
    function sync() {
      update();
      if (options.auto !== false) raf = requestAnimationFrame(sync);
    }
    sync();
    return { element, update, show:()=>update({visible:true,progress:1}), hide:()=>update({visible:false}),
      remove(){ if (raf) cancelAnimationFrame(raf); element.remove(); } };
  }
  const api = { selectionDefaults:defaults, selectionBounds:bounds, createSelectionBox };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorSelection = api;
})(globalThis);
