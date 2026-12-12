(function (root) {
  'use strict';
  // The two contours from svg/hand-reference.svg share landmarks with the folded palm.
  const open = 'M7.59524 2.2C7.59524 1.09543 8.49064 0.199997 9.59524 0.199997C10.4676 0.199997 11.2095 0.758567 11.4829 1.5376C11.8009 1.3244 12.1835 1.2 12.5952 1.2C13.6997 1.2 14.5952 2.0954 14.5952 3.2V4.4676C14.8893 4.2974 15.2309 4.2 15.5952 4.2C16.6997 4.2 17.5952 5.0954 17.5952 6.2V14.2C17.5952 17.5137 14.9089 20.2 11.5952 20.2H10.5952C8.76524 20.2 7.12614 19.3797 6.02704 18.0902C5.99954 18.0662 5.97234 18.0416 5.94544 18.0164L0.940541 13.3104C0.0389406 12.4628 -0.0519588 11.0444 0.736641 10.0895C1.50894 9.1542 2.86434 8.9838 3.84214 9.7062L4.59524 10.2626V4.2C4.59524 3.0954 5.49064 2.2 6.59524 2.2C6.95954 2.2 7.30104 2.2974 7.59524 2.4676V2.2ZM8.59524 2.2C8.59524 1.6477 9.04294 1.2 9.59524 1.2C10.1475 1.2 10.5952 1.6477 10.5952 2.2V9.2H11.5952V3.2V3.198C11.5962 2.6466 12.0435 2.2 12.5952 2.2C13.1474 2.2 13.5952 2.6477 13.5952 3.2V9.2H14.5952V6.2C14.5952 5.6477 15.0429 5.2 15.5952 5.2C16.1474 5.2 16.5952 5.6477 16.5952 6.2V14.2C16.5952 16.9614 14.3566 19.2 11.5952 19.2H10.5952C9.04194 19.2 7.65404 18.4917 6.73704 17.3805C6.70084 17.3514 6.66524 17.3205 6.63044 17.2878L1.62554 12.5819C1.10754 12.0949 1.05544 11.2739 1.50764 10.7262C1.94314 10.1989 2.69924 10.1052 3.24784 10.5105L5.59524 12.2448V4.2C5.59524 3.6477 6.04294 3.2 6.59524 3.2C7.14744 3.2 7.59524 3.6477 7.59524 4.2V9.2H8.59524V2.2Z';
  const closed = [
    'M7 6.2 C7 4.94 7.92 4.1 9.2 4.1 C10.08 4.1 10.8 4.42 11.16 5.05',
    'C11.5 4.85 11.9 4.8 12.42 4.8 C13.75 4.8 14.68 5.66 14.68 6.65 V6.74',
    'C15 6.6 15.33 6.56 15.68 6.56 C16.85 6.56 17.64 7.5 17.64 8.75 V13.6',
    'C17.64 17.34 14.84 19.92 11.4 19.92 H9.7 C7.65 19.92 5.86 19.22 4.64 17.81',
    'C4.52 17.68 4.42 17.57 4.33 17.45 L1.54 13.05 C0.68 11.64 0.98 10.24 2.1 9.54',
    'C2.48 9.3 2.96 9.16 3.4 9.2 L3.4 9.2 V7.12 C3.4 5.92 4.44 4.97 5.74 4.97',
    'C6.26 4.97 6.7 5.12 7 5.38 V6.2 Z',
    'M8 6.2 C8 5.54 8.52 5.1 9.2 5.1 C9.89 5.1 10.43 5.55 10.43 6.2 V10.12 H11.43 V6.91 V6.91',
    'C11.43 6.18 11.82 5.8 12.42 5.8 C13.16 5.8 13.68 6.25 13.68 6.91 V10.4 H14.68 V8.75',
    'C14.68 8.04 15.08 7.56 15.68 7.56 C16.25 7.56 16.64 8.04 16.64 8.75 V13.6',
    'C16.64 16.66 14.34 18.92 11.4 18.92 H9.7 C7.93 18.92 6.47 18.26 5.41 17.17',
    'C5.3 17.06 5.23 16.94 5.17 16.85 L2.4 12.47 C1.93 11.73 2 10.83 2.63 10.4',
    'C3.06 10.12 3.6 10.12 4.06 10.48 L4.4 10.7 V7.12 C4.4 6.45 5.05 5.97 5.74 5.97',
    'C6.49 5.97 7 6.45 7 7.12 V10.12 H8 V6.2 Z',
  ].join(' ').replace('Z M', 'ZM');
  const digits = /-?\d*\.?\d+/g;
  const end = closed.match(digits).map(Number);
  function handPath(grip) {
    if (grip <= 0) return open;
    if (grip >= 1) return closed;
    let i = 0;
    return open.replace(digits, n => (+n + (end[i++] - n) * grip).toFixed(4));
  }

  const thumbPath = 'M3.86 10.17 Q5.7 11.8 7.58 11.84 C9.36 12 10.34 13.38 9.12 14.5 Q8.4 15.14 6.74 14.88';
  function handSVG(color, folded=false) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new TypeError('Expected #rrggbb');
    const [palm,fingers] = handPath(folded ? 1 : 0).split('ZM');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="100" height="100">' +
      '<g transform="translate(1.4 .2)" fill="white" stroke="'+color+'" stroke-width=".4">' +
      '<path fill="'+color+'" d="'+palm+'Z"/><path d="M'+fingers+'"/>' +
      (folded ? '<path d="'+thumbPath+'" stroke-width="1.28" stroke-linecap="round"/>' : '') +
      '</g></svg>';
  }

  function createHand(parent) {
    const group = parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.innerHTML = '<path stroke-width=".4"/><path fill="white" stroke-width=".4"/>' +
      '<path d="'+thumbPath+'" fill="white" stroke-width="1.28" stroke-linecap="round"/>';
    parent.append(group);
    return {
      element: group,
      update({ grip = 0, color = '#367fee', opacity = 1, transform = '' }) {
        const [outside, inside, thumb] = group.children;
        group.setAttribute('transform', transform + ' scale(4.65) translate(-9.6 -10.8)');
        group.setAttribute('opacity', opacity);
        group.setAttribute('stroke', color);
        outside.setAttribute('fill', color);
        const [palm, fingers] = handPath(grip).split('ZM');
        outside.setAttribute('d', palm + 'Z');
        inside.setAttribute('d', 'M' + fingers);
        const curl = Math.max(0, Math.min(1, (grip - .42) / .58));
        thumb.setAttribute('opacity', curl);
        thumb.setAttribute('transform', 'translate(4 10) rotate(' + (1-curl)*21 + ') scale(' + curl + ') translate(-4 -10)');
      },
    };
  }
  const api = { handPath, handSVG, createHand };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorHand = api;
})(globalThis);
