(function (root) {
  'use strict';
  // The two contours from svg/hand-reference.svg share landmarks with the folded palm.
  const open = 'M7.59524 2.2C7.59524 1.09543 8.49064 0.199997 9.59524 0.199997C10.4676 0.199997 11.2095 0.758567 11.4829 1.5376C11.8009 1.3244 12.1835 1.2 12.5952 1.2C13.6997 1.2 14.5952 2.0954 14.5952 3.2V4.4676C14.8893 4.2974 15.2309 4.2 15.5952 4.2C16.6997 4.2 17.5952 5.0954 17.5952 6.2V14.2C17.5952 17.5137 14.9089 20.2 11.5952 20.2H10.5952C8.76524 20.2 7.12614 19.3797 6.02704 18.0902C5.99954 18.0662 5.97234 18.0416 5.94544 18.0164L0.940541 13.3104C0.0389406 12.4628 -0.0519588 11.0444 0.736641 10.0895C1.50894 9.1542 2.86434 8.9838 3.84214 9.7062L4.59524 10.2626V4.2C4.59524 3.0954 5.49064 2.2 6.59524 2.2C6.95954 2.2 7.30104 2.2974 7.59524 2.4676V2.2ZM8.59524 2.2C8.59524 1.6477 9.04294 1.2 9.59524 1.2C10.1475 1.2 10.5952 1.6477 10.5952 2.2V9.2H11.5952V3.2V3.198C11.5962 2.6466 12.0435 2.2 12.5952 2.2C13.1474 2.2 13.5952 2.6477 13.5952 3.2V9.2H14.5952V6.2C14.5952 5.6477 15.0429 5.2 15.5952 5.2C16.1474 5.2 16.5952 5.6477 16.5952 6.2V14.2C16.5952 16.9614 14.3566 19.2 11.5952 19.2H10.5952C9.04194 19.2 7.65404 18.4917 6.73704 17.3805C6.70084 17.3514 6.66524 17.3205 6.63044 17.2878L1.62554 12.5819C1.10754 12.0949 1.05544 11.2739 1.50764 10.7262C1.94314 10.1989 2.69924 10.1052 3.24784 10.5105L5.59524 12.2448V4.2C5.59524 3.6477 6.04294 3.2 6.59524 3.2C7.14744 3.2 7.59524 3.6477 7.59524 4.2V9.2H8.59524V2.2Z';
  const closed = 'M6.426 1.8182 C6.426 1.1482 7.3883 0.2 8.7272 0.2 C9.6477 0.2 10.4008 0.6046 10.7774 1.401 C11.133 1.1482 11.5514 1.085 12.0953 1.085 C13.4865 1.085 14.4593 2.1722 14.4593 3.4238 V3.5375 C14.794 3.3606 15.1392 3.31 15.5053 3.31 C16.7291 3.31 17.5554 4.4984 17.5554 6.0786 V12.2101 C17.5554 16.9383 14.6266 20.2 11.0284 20.2 H9.2502 C7.1059 20.2 5.2336 19.315 3.9574 17.5325 C3.8319 17.3681 3.7273 17.2291 3.6332 17.0774 L0.7148 11.5148 C-0.06 9.7322 0.1291 7.9623 1.3006 7.0774 C1.6981 6.774 2.2002 6.597 2.6604 6.6475 L2.6604 6.6475 V4.018 C2.6604 2.5009 3.7482 1.2999 5.108 1.2999 C5.652 1.2999 6.1122 1.4895 6.426 1.8182 V1.8182 ZM7.472 2.8549 C7.472 2.0205 8.0159 1.4642 8.7272 1.4642 C9.4489 1.4642 10.0138 2.0331 10.0138 2.8549 V6.9257 H11.0598 V3.7525 V3.7525 C11.0598 2.8296 11.4677 2.3492 12.0953 2.3492 C12.8694 2.3492 13.4133 2.9181 13.4133 3.7525 V7.4061 H14.4593 V6.0786 C14.4593 5.181 14.8777 4.5742 15.5053 4.5742 C16.1015 4.5742 16.5094 5.181 16.5094 6.0786 V12.2101 C16.5094 16.0786 14.1036 18.9358 11.0284 18.9358 H9.2502 C7.3988 18.9358 5.8716 18.1014 4.7629 16.7234 C4.6478 16.5843 4.5746 16.4326 4.5118 16.3188 L1.6144 10.7815 C1.1228 9.846 1.196 8.7082 1.855 8.1646 C2.3048 7.8106 2.8696 7.8106 3.3508 8.2657 L3.7064 8.5439 V4.018 C3.7064 3.1709 4.3863 2.5641 5.108 2.5641 C5.8925 2.5641 6.426 3.1709 6.426 4.018 V7.8106 H7.472 V2.8549 Z';
  const digits = /-?\d*\.?\d+/g;
  const end = closed.match(digits).map(Number);
  function handPath(grip) {
    if (grip <= 0) return open;
    if (grip >= 1) return closed;
    let i = 0;
    return open.replace(digits, n => (+n + (end[i++] - n) * grip).toFixed(4));
  }

  const foldPath = 'M6.95 7.3 Q8.45 9.1 10.54 7.25 Q12.25 9.35 13.94 7.5 Q15.45 9.35 16.95 7.85';
  const thumbPath = 'M3.1416 7.8738 Q5.0662 9.9345 7.0327 9.9851 C8.8946 10.1874 9.9196 11.932 8.6435 13.3479 Q7.8904 14.157 6.154 13.8283';
  function handSVG(color, folded=false) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new TypeError('Expected #rrggbb');
    const [palm,fingers] = handPath(folded ? 1 : 0).split('ZM');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="100" height="100">' +
      '<g transform="translate(1.4 .2)" fill="white" stroke="'+color+'" stroke-width=".4">' +
      '<path fill="'+color+'" d="'+palm+'Z"/><path d="M'+fingers+'"/>' +
      (folded ? '<path fill="none" d="'+foldPath+'" stroke-width="1.2" stroke-linecap="round"/><path d="'+thumbPath+'" stroke-width="1.28" stroke-linecap="round"/>' : '') +
      '</g></svg>';
  }

  function createHand(parent) {
    const group = parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.innerHTML = '<path stroke-width=".4"/><path fill="white" stroke-width=".4"/>' +
      '<path d="'+foldPath+'" fill="none" stroke-linecap="round"/>' +
      '<path d="'+thumbPath+'" fill="white" stroke-width="1.28" stroke-linecap="round"/>';
    parent.append(group);
    return {
      element: group,
      update({ grip = 0, size = 1, stroke = .4, color = '#367fee', opacity = 1, transform = '' }) {
        const [outside, inside, fold, thumb] = group.children;
        group.setAttribute('transform', transform + ' scale('+(4.65*size)+') translate(-9.6 -10.8)');
        group.setAttribute('opacity', opacity);
        group.setAttribute('stroke', color);
        outside.setAttribute('fill', color);
        for (const path of [outside,inside]) path.setAttribute('stroke-width',stroke);
        thumb.setAttribute('stroke-width',.88+stroke);
        const [palm, fingers] = handPath(grip).split('ZM');
        outside.setAttribute('d', palm + 'Z');
        inside.setAttribute('d', 'M' + fingers);
        const curl = grip*grip*(3-2*grip);
        fold.setAttribute('stroke-width',.8+stroke);
        fold.setAttribute('opacity', curl*curl);
        fold.setAttribute('transform','translate(0 '+(1-curl)*2+')');
        thumb.setAttribute('opacity', curl);
        thumb.setAttribute('transform', 'translate('+(5-1.86*curl)+' '+(11.7-3.83*curl)+') rotate('+(1-curl)*22+') scale(' + curl + ') translate(-3.14 -7.87)');
      },
    };
  }
  const api = { handPath, handSVG, createHand };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorHand = api;
})(globalThis);
