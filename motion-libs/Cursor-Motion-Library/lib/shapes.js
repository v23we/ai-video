/* Independently drawn SVG cursors. All coordinates use a 48-unit viewBox. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const ink = '#14151b', paper = '#ffffff';
  const rounded = 'stroke-linecap="round" stroke-linejoin="round"';
  const shapes = [];
  const byId = Object.create(null);
  function add(id, label, category, hot, draw) {
    const item = { id, label, category, hot, draw };
    byId[id] = item;
    shapes.push(item);
  }
  function path(parts, d, fill, stroke, width = 2) {
    parts.push(`<path d="${d}" fill="${fill || 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${width}"` : ''}/>`);
  }
  function lines(parts, d) {
    path(parts, d, null, paper, 5.6);
    path(parts, d, null, ink, 2.6);
  }
  function dot(parts, x, y, r, fill, stroke, width = 2, opacity = 1) {
    parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${width}"` : ''}${opacity === 1 ? '' : ` opacity="${opacity}"`}/>`);
  }
  function group(parts, transform, draw, attributes = '') {
    parts.push(`<g transform="${transform}"${attributes ? ' ' + attributes : ''}>`);
    draw(parts);
    parts.push('</g>');
  }
  const arrow = 'M8 5 Q7 4 7 6 L8 39 Q8 41 10 39 L18 31 L24 43 Q25 45 27 44 L32 41 Q34 40 33 38 L27 26 L38 25 Q40 25 38 23 Z';
  function pointer(ctx, color = ink) {
    path(ctx, arrow, color, paper, 3.25);
    path(ctx, arrow, null, '#090b1429', 0.7);
  }

  add('arrow', '默认箭头', '基础', [8, 5], pointer);
  add('crosshair', '十字定位', '基础', [24, 24], c => lines(c, 'M24 5v13m0 12v13M5 24h13m12 0h13M24 23v2'));
  const textBeam = 'M15 7h18m-9 0q-2.4 0-2.4 2.4v29.2Q21.6 41 24 41m-9 0h18m-11.4-17H27';
  add('text', '文本选取 / I 形', '基础', [24, 24], c => lines(c, textBeam));
  add('vertical-text', '竖排文本选取', '基础', [24, 24], c => group(c, 'translate(48 0) rotate(90)', p => lines(p, textBeam)));

  const index = 'M18 22V9Q18 4 22 4Q26 4 26 9v11q5-4 8 1 5-2 7 3 4 0 4 5v4c0 7-5 11-10 12H22q-6-2-9-8l-7-8q-3-4 1-6 3-2 7 2l4 4Z';
  const palm = 'M13 25 7 17Q4 13 7 11q3-2 6 2l6 7L17 7q0-4 4-4 3 0 4 4l2 11 1-12q0-4 4-3 3 0 3 4v13l2-8q1-4 5-3 3 1 2 5l-2 16q-1 13-12 15h-6q-7-1-11-8L6 31q-4-4 0-6 3-1 7 0Z';
  const fist = 'M9 25v-6q0-5 5-5h2q1-5 6-5 4 0 6 4 3-4 7-2 3 1 3 4 5-1 6 4v9c0 9-6 14-13 14h-8Q11 42 8 32q-4-5 1-7Z';
  add('pointing-hand', '食指手 / 链接', '手势', [22, 5], c => {
    path(c, index, paper, ink, 2.35); path(c, 'M26 20v7m8-6v7m7-4v6', null, ink, 1.65);
  });
  add('open-hand', '张掌 / 可抓取', '手势', [25, 27], c => path(c, palm, paper, ink, 2.35));
  add('closed-hand', '握拳 / 抓取中', '手势', [25, 25], c => {
    path(c, fist, paper, ink, 2.35); path(c, 'M16 15v9m12-11v11m10-9v10M9 25q5-3 9 2l2 3', null, ink, 1.7);
  });

  function badge(c, type, color = ink) {
    pointer(c, color);
    const fills = { copy: '#13884c', link: '#285dba', menu: '#272a35', blocked: '#bf353a', remove: '#717783' };
    dot(c, 36, 35, 10, fills[type], paper, 2.2);
    const paths = {
      copy: 'M31 35h10m-5-5v10', link: 'M31 39l9-9m-7 0h7v7',
      menu: 'M31 32h10m-10 3h10m-10 3h7', blocked: 'M32 31l8 8', remove: 'M32.5 31.5l7 7m0-7-7 7'
    };
    path(c, paths[type], null, paper, 2);
    if (type === 'blocked') dot(c, 36, 35, 5.4, 'none', paper, 1.7);
  }
  for (const [id, title, symbol] of [
    ['drag-copy', '拖拽复制', 'copy'], ['drag-link', '拖拽链接', 'link'],
    ['context-menu', '上下文菜单', 'menu'], ['not-allowed', '禁止操作', 'blocked'], ['disappearing', '拖出移除', 'remove']
  ]) add(id, title, '操作反馈', [8, 5], c => badge(c, symbol));

  for (const [id, title, plus] of [['zoom-in', '放大', true], ['zoom-out', '缩小', false]]) {
    add(id, title, '操作反馈', [20, 20], c => {
      lines(c, 'M30 30l12 12'); dot(c, 20, 20, 13, paper, ink, 2.7);
      path(c, plus ? 'M14 20h12m-6-6v12' : 'M14 20h12', null, ink, 2.6);
    });
  }

  function resize(parts, angle, direction, divider) {
    group(parts, `translate(24 24) rotate(${angle})`, p => {
      if (divider) lines(p, 'M0 -13v26');
      if (direction !== 'right') lines(p, `M${divider ? -4 : 0} 0H-18m6 -6l-6 6 6 6`);
      if (direction !== 'left') lines(p, `M${divider ? 4 : 0} 0H18m-6 -6l6 6-6 6`);
    });
  }
  for (const [id, label, angle, direction] of [
    ['column-resize', '列宽 / 双向', 0, 'both'], ['column-left', '列宽 / 向左', 0, 'left'], ['column-right', '列宽 / 向右', 0, 'right'],
    ['row-resize', '行高 / 双向', 90, 'both'], ['row-up', '行高 / 向上', 90, 'left'], ['row-down', '行高 / 向下', 90, 'right']
  ]) add(id, label, '行列调整', [24, 24], c => resize(c, angle, direction, true));

  for (const [position, label, angle] of [
    ['top', '上边', -90], ['top-right', '右上角', -45], ['right', '右边', 0], ['bottom-right', '右下角', 45],
    ['bottom', '下边', 90], ['bottom-left', '左下角', 135], ['left', '左边', 180], ['top-left', '左上角', 225]
  ]) {
    for (const [mode, name, dir] of [['both', '双向', 'both'], ['out', '向外', 'right'], ['in', '向内', 'left']]) {
      add(`frame-${position}-${mode}`, `${label} / ${name}`, '边角调整', [24, 24], c => resize(c, angle, dir, false));
    }
  }

  function nib(c, close) {
    path(c, 'M6 40 13 18 30 5 42 17 28 34Z', paper, ink, 2.5);
    path(c, 'M6 40 23 23m4-10 8 9', null, ink, 1.8);
    dot(c, 23, 23, 2.6, paper, ink, 1.7);
    if (close) dot(c, 35, 36, 5.4, paper, ink, 1.8);
  }
  add('pen', '钢笔尖', '工程工具', [6, 40], c => nib(c, false));
  add('pen-close', '钢笔闭合', '工程工具', [6, 40], c => nib(c, true));
  add('blade', '剃刀工具', '工程工具', [7, 33], c => {
    path(c, 'M7 33 31 9 42 20 18 44Z', paper, ink, 2.4);
    path(c, 'M13 33 30 16m-10 19 4 4m1-9 4 4m1-9 4 4', null, ink, 1.7);
    dot(c, 35, 19, 2, ink);
  });
  add('color-arrow', '彩色协作箭头', '工程工具', [8, 5], p => pointer(p, 'currentColor'));
  const codeColors = ['#fab28e', '#f0d08c', '#80afe3', '#aebd85', '#e8dfc8', '#efa3a3'];
  const codeChars = 'xy0.(1t={3;k]';
  const codeCells = [[0, 0], [0, 1], [1, 1], [0, 2], [1, 2], [2, 2]].map(([col, row]) => [12 + col * 10, 11 + row * 10]);
  function cellState(i, phase, index) {
    const u = Math.min(1, Math.max(0, (phase - i * 0.012) / 0.12));
    return {
      scale: u < 0.55 ? 1.18 * (1 - (1 - u / 0.55) ** 3) : 1 + 0.18 * ((1 - u) / 0.45) ** 2,
      color: codeColors[(index + i) % codeColors.length],
      char: codeChars[(i * 5 + index * 3) % codeChars.length]
    };
  }
  add('code-arrow', '字符拼成的光标', '工程工具', [7, 6], parts => {
    codeCells.forEach(([x, y], i) => {
      const { char, color } = cellState(i, 0.21, 0);
      group(parts, `translate(${x} ${y})`, p => {
        p.push(`<rect x="-5" y="-5" width="10" height="10" fill="${color}"/>`);
        p.push(`<text x="0" y="0.5" text-anchor="middle" dominant-baseline="central" font-family="monospace" font-size="9" font-weight="700" fill="${ink}">${char}</text>`);
      }, 'data-cell=""');
    });
  });
  add('busy-wheel', '忙碌彩轮', '系统状态', [24, 24], parts => {
    group(parts, 'translate(24 24)', p => {
      for (let i = 0; i < 12; i++) {
        group(p, `rotate(${i * 30})`, segment => path(segment, 'M8 0H16', null, `hsl(${i * 30},76%,49%)`, 5));
      }
    }, 'data-spin=""');
  });
  add('wait-ring', '等待圆环', '系统状态', [24, 24], parts => {
    group(parts, 'translate(24 24)', p => {
      for (let i = 0; i < 12; i++) {
        group(p, `rotate(${i * 30})`, segment => dot(segment, 14, 0, 2.55, ink, null, 2, (i + 2) / 13));
      }
    }, 'data-spin=""');
  });

  const legacy = {
    'resize-left': 'column-left', 'resize-right': 'column-right', 'resize-left-right': 'column-resize',
    'resize-up': 'row-up', 'resize-down': 'row-down', 'resize-up-down': 'row-resize'
  };
  const findGlyph = kind => byId[Object.hasOwn(legacy, kind) ? legacy[kind] : kind];
  if (typeof module === 'object' && module.exports) require('./apple-theme.js');
  const theme = root.AppleCursorTheme;
  const themeFor = glyph => theme?.sprites[theme.mapping[glyph.id]];
  function themedArt(frame, fill = '#000000') {
    return frame.replace(/#00ff00/gi, fill).replace(/#0000ff/gi, '#ffffff');
  }
  function imageMarkup(art) {
    return `<image width="48" height="48" href="data:image/svg+xml,${encodeURIComponent(art).replaceAll("'", "%27")}"/>`;
  }

  const styles = shapes.map(({ draw, ...meta }) => ({ ...meta, hot: themeFor(meta)?.hot ?? meta.hot }));
  function artwork(glyph) {
    const parts = [];
    glyph.draw(parts);
    return parts.join('');
  }
  const paths = Object.fromEntries(shapes.map(glyph => [glyph.id, artwork(glyph)]));
  const defaultColor = glyph => glyph.id === 'color-arrow' ? '#335fe0' : ink;

  function svgMarkup(kind) {
    const glyph = findGlyph(kind);
    if (!glyph) throw new Error(`Unknown cursor shape: ${kind}`);
    const asset = themeFor(glyph);
    if (asset) return themedArt(asset.frames[0], glyph.id === 'color-arrow' ? '#335fe0' : undefined);
    let content = paths[glyph.id];
    if (glyph.category === '系统状态') {
      const spin = '<animateTransform attributeName="transform" type="rotate" from="0 24 24" to="360 24 24" dur="1s" repeatCount="indefinite"/>';
      content = '<g>' + spin + content + '</g>';
    }
    const title = glyph.label.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    return `<svg xmlns="${NS}" width="48" height="48" viewBox="0 0 48 48" color="${defaultColor(glyph)}" ${rounded}>
<title>${title}</title>
${content}
</svg>`;
  }

  function createCursor(parent) {
    const group = parent.ownerDocument.createElementNS(NS, 'g');
    group.setAttribute('stroke-linecap', 'round');
    group.setAttribute('stroke-linejoin', 'round');
    group.setAttribute('pointer-events', 'none');
    parent.append(group);
    let current, spin, cells, lastAssetFrame = -1, lastColor;
    function update(state, time = 0) {
      const { x, y, kind = 'arrow', size = 48, angle = 0, scale = 1, color } = state;
      const glyph = findGlyph(kind);
      const shown = glyph && state.visible !== false && scale > 0 && size > 0;
      group.setAttribute('display', shown ? 'inline' : 'none');
      if (!shown) return;
      const asset = themeFor(glyph);
      if (asset) {
        const frame = Math.max(0, Math.floor(time * 1000 / asset.delay)) % asset.frames.length;
        const paint = glyph.id === 'color-arrow' ? color ?? '#335fe0' : '#000000';
        if (current !== glyph || lastAssetFrame !== frame || lastColor !== paint) {
          group.innerHTML = imageMarkup(themedArt(asset.frames[frame], paint));
          lastAssetFrame = frame;
          lastColor = paint;
        }
        current = glyph;
        spin = null;
        cells = [];
      } else if (current !== glyph) {
        current = glyph;
        group.innerHTML = paths[glyph.id];
        spin = group.querySelector('[data-spin]');
        cells = group.querySelectorAll('[data-cell]');
      }
      const [hx, hy] = asset?.hot ?? glyph.hot;
      group.setAttribute('color', typeof color === 'string' ? color : defaultColor(glyph));
      const stretch = state.scaleX == null && state.scaleY == null
        ? size * scale / 48 : `${size * (state.scaleX ?? scale) / 48} ${size * (state.scaleY ?? scale) / 48}`;
      group.setAttribute('transform', `translate(${x} ${y}) rotate(${angle}) scale(${stretch}) translate(${-hx} ${-hy})`);
      if (spin) {
        const degrees = glyph.id === 'busy-wheel' ? time * 6 * 180 / Math.PI : Math.floor(time * 12) * 30;
        spin.setAttribute('transform', `translate(24 24) rotate(${degrees})`);
      }
      if (cells.length) {
        const phase = state.phase ?? 0.21, variant = Math.max(0, Math.floor(state.variant ?? time * 8));
        cells.forEach((cell, i) => {
          const [cx, cy] = codeCells[i], sample = cellState(i, phase, variant);
          cell.setAttribute('transform', `translate(${cx} ${cy}) scale(${sample.scale})`);
          cell.firstElementChild.setAttribute('fill', sample.color);
          cell.lastElementChild.textContent = sample.char;
        });
      }
    }
    return { element: group, update, remove: () => group.remove() };
  }

  const api = { styles, svgMarkup, createCursor, namespace: NS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorGlyphs = api;
})(globalThis);
