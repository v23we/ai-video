import { composition as c } from '../Composition/settings.js';
import { svg } from '../Components/index.js';

const { width: w, height: h } = c;

export function guides(plane) {
  const host = document.createElement('div');
  host.className = 'layer';
  host.style.transform='translate('+(540-w/2)+'px,'+(960-h/2)+'px)';
  plane.append(host);
  StudioGridBg.mount(host, {
    width: w, height: h, bleed: w, baseColor: 'transparent', paperGradient: 'none',
    cellSize: 120, offsetX: w / 2 - 60, offsetY: h / 2 - 60,
    lineColor: '#29323d', lineWidth: 1.5, crossColor: '#546172', crossWidth: 2,
    crossArm: 7, textureOpacity: 0, dustOpacity: 0, zIndex: 0,
  });
  const grid = svg(host, 'svg', { width: w, height: h, overflow: 'visible',
    fill: 'none', stroke: '#627284', 'stroke-width': 2 });
  grid.style.position = 'absolute';
  svg(grid, 'rect', { width: w, height: h });
  svg(grid, 'rect', { x: w * .05, y: h * .05, width: w * .9, height: h * .9, 'stroke-dasharray': '10 12' });
  const center = svg(grid, 'g', { transform: 'translate(' + w/2 + ' ' + h/2 + ')' });
  for (const r of [62, 96]) svg(center, 'circle', { r, stroke: r === 62 ? '#92a1b4' : '#566478' });
  svg(center, 'path', { d: 'M-125 0h90 M35 0h90 M0 -125v90 M0 35v90 M-10 0h20 M0 -10v20', stroke: '#70dec8', 'stroke-width': 3 });
  for (const dx of [-1,1]) for (const dy of [-1,1]) {
    const x = w * (.5 + .45 * dx), y = h * (.5 + .45 * dy);
    svg(grid, 'path', { d: 'M' + (x - dx * 36) + ' ' + y + 'H' + x + 'v' + (-dy * 36),
      stroke: '#bdc8d6', 'stroke-width': 4 });
  }
  const label = svg(center, 'text', { y: 176, 'text-anchor': 'middle', stroke: 'none',
    fill: '#94a5b7', 'font-size': 22, 'font-family': 'monospace', 'letter-spacing': 3 });
  label.textContent = w + ' × ' + h;
  return host;
}

export function overview(plane, corners,cam) {
  const bounds = [[0,0],[1080,1920],...corners,[cam.focusX,cam.focusY]];
  const extent = i => {
    const coords = bounds.map(p => p[i]);
    return [Math.min(...coords), Math.max(...coords)];
  };
  const [l,r] = extent(0), [u,b] = extent(1);
  const scale = .78 * Math.min(w / (r-l), h / (b-u));
  plane.style.transform = new DOMMatrix().translate(w/2, h/2).scale(scale).translate(-(l+r)/2, -(u+b)/2).toString();
  const overlay = svg(plane, 'svg', { width: w, height: h, overflow: 'visible' });
  overlay.classList.add('layer');
  svg(overlay, 'polygon', { points: corners.join(' '), stroke: '#70dec8', fill: '#70dec810', 'stroke-width': 3 / scale });
  svg(overlay, 'circle', { cx: corners[0][0], cy: corners[0][1], r: 7 / scale, fill: '#70dec8' });
  overlay.dataset.overview='true';
  svg(overlay,'rect',{x:0,y:0,width:1080,height:1920,fill:'none',stroke:'#9ba9bf','stroke-width':1/scale});
  svg(overlay,'circle',{cx:cam.focusX,cy:cam.focusY,r:6/scale,fill:'white',stroke:'#865be4','stroke-width':2/scale});
  return overlay;
}
