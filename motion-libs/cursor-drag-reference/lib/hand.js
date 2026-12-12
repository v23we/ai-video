(function (root) {
  'use strict';
  // Figma 8:36 and 115:2, registered on the middle finger axis and grip pivot.
  // Same segment order for both contours. Zero-length segments at the wrist
  // and thumb let the thumb crease fold into the palm without a second layer.
  const open = 'M7.59524 2.2C7.59524 1.09543 8.49064 0.199997 9.59524 0.199997C10.4676 0.199997 11.2095 0.758567 11.4829 1.5376C11.8009 1.3244 12.1835 1.2 12.5952 1.2C13.6997 1.2 14.5952 2.0954 14.5952 3.2V4.4676C14.8893 4.2974 15.2309 4.2 15.5952 4.2C16.6997 4.2 17.5952 5.0954 17.5952 6.2V14.2C17.5952 17.5137 14.9089 20.2 11.5952 20.2H10.5952C8.76524 20.2 7.12614 19.3797 6.02704 18.0902C5.99954 18.0662 5.97234 18.0416 5.94544 18.0164L0.940541 13.3104C0.0389406 12.4628 -0.0519588 11.0444 0.736641 10.0895C1.50894 9.1542 2.86434 8.9838 3.84214 9.7062C3.84214 9.7062 4.59524 10.2626 4.59524 10.2626V4.2C4.59524 3.0954 5.49064 2.2 6.59524 2.2C6.95954 2.2 7.30104 2.2974 7.59524 2.4676V2.2ZM8.59524 2.2C8.59524 1.6477 9.04294 1.2 9.59524 1.2C10.1475 1.2 10.5952 1.6477 10.5952 2.2V9.2H11.5952V3.2V3.198C11.5962 2.6466 12.0435 2.2 12.5952 2.2C13.1474 2.2 13.5952 2.6477 13.5952 3.2V9.2H14.5952V6.2C14.5952 5.6477 15.0429 5.2 15.5952 5.2C16.1474 5.2 16.5952 5.6477 16.5952 6.2V14.2C16.5952 16.9614 14.3566 19.2 11.5952 19.2H10.5952C9.04194 19.2 7.65404 18.4917 6.73704 17.3805C6.70084 17.3514 6.66524 17.3205 6.63044 17.2878L1.62554 12.5819C1.10754 12.0949 1.05544 11.2739 1.50764 10.7262C1.94314 10.1989 2.69924 10.1052 3.24784 10.5105C3.24784 10.5105 5.59524 12.2448 5.59524 12.2448L5.59524 12.2448L5.59524 12.2448L5.59524 12.2448C5.59524 12.2448 5.59524 12.2448 5.59524 12.2448V4.2C5.59524 3.6477 6.04294 3.2 6.59524 3.2C7.14744 3.2 7.59524 3.6477 7.59524 4.2V9.2H8.59524V2.2Z';
  const closed = 'M7.70724 4.638C7.98124 3.859 8.72324 3.3 9.59524 3.3C10.31324 3.3 10.94224 3.678 11.29524 4.246C11.64524 3.948 12.09924 3.77 12.59524 3.77C13.69924 3.77 14.59524 4.666 14.59524 5.77V5.87C14.89024 5.697 15.23124 5.6 15.59524 5.6C16.70024 5.6 17.59524 6.495 17.59524 7.6V12.3C17.59524 15.614 14.90924 18.3 11.59524 18.3H10.59524C8.42324 18.3 6.65024 17.325 5.32424 15.657C5.32424 15.657 5.32424 15.657 5.32424 15.657L2.14524 11.66C1.78924 11.212 1.59524 10.657 1.59524 10.085C1.59524 8.684 2.70524 7.6 4.05024 7.6C4.24324 7.6 4.41624 7.62 4.59524 7.66V6.3C4.59524 5.195 5.49024 4.3 6.59524 4.3C7.00724 4.3 7.38924 4.424 7.70724 4.638V4.638ZM8.59524 5.3C8.59524 4.748 9.04324 4.3 9.59524 4.3C10.14724 4.3 10.59524 4.748 10.59524 5.3V8.45H11.59524V5.77V5.77C11.59524 5.218 12.04324 4.77 12.59524 4.77C13.14724 4.77 13.59524 5.218 13.59524 5.77V8.95H14.59524V7.6C14.59524 7.048 15.04324 6.6 15.59524 6.6C16.14724 6.6 16.59524 7.048 16.59524 7.6V12.3C16.59524 15.061 14.35624 17.3 11.59524 17.3H10.59524C8.75824 17.3 7.24724 16.468 6.10724 15.034C6.10724 15.034 6.10724 15.034 6.10724 15.034L2.92824 11.037C2.71524 10.769 2.59524 10.436 2.59524 10.085C2.59524 9.251 3.25024 8.6 4.05024 8.6C4.50524 8.6 4.87224 8.773 5.19324 9.094L6.79524 10.696L7.50224 9.989L5.90024 8.387C5.80924 8.296 5.70524 8.203 5.59524 8.127V6.3C5.59524 5.748 6.04324 5.3 6.59524 5.3C7.14724 5.3 7.59524 5.748 7.59524 6.3V8.45H8.59524V5.3Z';
  const digits = /-?\d*\.?\d+/g;
  const end = closed.match(digits).map(Number);
  function handPath(grip) {
    if (grip <= 0) return open;
    if (grip >= 1) return closed;
    let i = 0;
    return open.replace(digits, n => (+n + (end[i++] - n) * grip).toFixed(4));
  }

  function handSVG(color, folded=false) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new TypeError('Expected #rrggbb');
    const [palm,fingers] = handPath(folded ? 1 : 0).split('ZM');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="100" height="100">' +
      '<g transform="translate(1.4 .2)" fill="white" stroke="'+color+'" stroke-width=".4">' +
      '<path fill="'+color+'" d="'+palm+'Z"/><path '+(folded?'stroke="none" ':'')+'d="M'+fingers+'"/>' +
      '</g></svg>';
  }

  function createHand(parent) {
    const group = parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.innerHTML = '<path/><path fill="white"/>';
    parent.append(group);
    return {
      element: group,
      update({ grip = 0, size = 1, stroke = .4, color = '#367fee', opacity = 1, transform = '' }) {
        const [outside, inside] = group.children;
        group.setAttribute('transform', transform + ' scale('+(4.65*size)+') translate(-9.6 -10.8)');
        group.setAttribute('opacity', opacity);
        group.setAttribute('stroke', color);
        outside.setAttribute('fill', color);
        outside.setAttribute('stroke-width',stroke);
        // The closed reference paints its white fill over the inner stroke.
        inside.setAttribute('stroke-width',Math.max(0,stroke-.4*Math.min(1,Math.max(0,grip))));
        const [palm, fingers] = handPath(grip).split('ZM');
        outside.setAttribute('d', palm + 'Z');
        inside.setAttribute('d', 'M' + fingers);
      },
    };
  }
  const api = { handPath, handSVG, createHand };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorHand = api;
})(globalThis);
