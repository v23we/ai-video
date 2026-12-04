// Exact 44x15 pixel-art bitmap for cursive "Luck" (1:1 extracted from FLORA reference)
window.LUCK_BITMAP = {
  cols: 44,
  rows: 15,
  grid: [
    "................###.....................###.",
    "........####...#...#...................##..#",
    ".......##....##....#..................##...#",
    "......###...###...#..................##...#.",
    "......##....##..##..................##...#..",
    ".......##..###.##...................##.##...",
    "........########...................##..#....",
    ".........#####....##..###...####...####..##.",
    "...........##.....##..###..##..##..###..#...",
    "..........##.....##..###..##..##..##..##....",
    ".........###....##...##..##.......##.##.....",
    ".#####..##.....###..###.##......######.....#",
    "#......###....###..##..###.....#####.##...#.",
    "#######.######.####.####.##########...####..",
    ".#####...####...##...##...#####.##.....###.."
]
};

window.buildLuckSVG = function buildLuckSVG(opts = {}) {
  const {
    fill = '#f3e398',
    stroke = 'rgba(24, 24, 24, 0.28)',
    strokeWidth = 0.08,
    gap = 0.06,
    opacity = 1,
    className = 'luck-svg',
  } = opts;
  const { cols, rows, grid } = window.LUCK_BITMAP;
  const cell = 10;
  const pad = gap * cell;
  const rects = [];
  for (let r = 0; r < rows; r++) {
    const line = grid[r];
    for (let c = 0; c < cols; c++) {
      if (line[c] === '#') {
        const x = (c * cell + pad * 0.5).toFixed(2);
        const y = (r * cell + pad * 0.5).toFixed(2);
        const s = (cell - pad).toFixed(2);
        rects.push(`<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="0.35" fill="${fill}" stroke="${stroke}" stroke-width="${(strokeWidth * cell).toFixed(2)}"/>`);
      }
    }
  }
  return `<svg class="${className}" viewBox="0 0 ${cols * cell} ${rows * cell}" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision" style="opacity:${opacity}">${rects.join('')}</svg>`;
};
