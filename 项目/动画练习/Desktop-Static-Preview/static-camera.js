const layout = window.StaticDesktop.layout;
window.DeskMotion = { layout };
const frame = Object.freeze({ cx: layout.W / 2, cy: layout.H / 2, w: layout.W });
window.DeskCamera = { at: () => frame, project: ([x, y]) => [x, y] };
