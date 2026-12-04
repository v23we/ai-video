(function () {
  const { layout, desk, windows } = window.StaticDesktop;
  const document = desk.find(item => item.id === 'me');
  const origin = document.pos;
  const center = id => {
    const [x, y, width, height] = windows.find(item => item.id === id).rect;
    return [x + width / 2, y + height / 2];
  };
  const right = center('home');
  const left = center('work');
  const entry = [layout.W + 35, layout.H + 28];
  const beside = [left[0] + 122, left[1] + 24];

  // Coordinates use the 1440 × 1080 desktop. Curves define screen paths.
  const clips = [
    { label: '右下角移入', duration: 0.95, from: entry, to: origin, bend: [1040, 710] },
    { label: '停在「我」上', duration: 0.5, from: origin, to: origin },
    { label: '拖到右侧窗口', duration: 1.3, from: origin, to: right, bend: [923, 335], drag: true },
    { label: '指针回原位', duration: 0.86, from: right, to: origin, bend: [895, 525] },
    { label: '回右侧取同一个文档', duration: 0.88, from: origin, to: right, bend: [1000, 502] },
    { label: '按住文档', duration: 0.14, from: right, to: right, drag: true },
    { label: '拖到左侧窗口', duration: 1.55, from: right, to: left, bend: [705, 317], drag: true },
    { label: '松手，移到旁边', duration: 0.5, from: left, to: beside, bend: [359, 274] },
    { label: '左侧特写', duration: 1, from: beside, to: beside, camera: { focus: [330, 270], zoom: 1.8, tiltX: 6, tiltY: -9 } },
    { label: '切回全景，退回右下角', duration: 1.24, from: beside, to: entry, bend: [946, 675], sway: window.CursorSway.desktopDrag.exitSway },
  ];

  const { at, clips: segments, duration } = window.CursorSway.compile(clips, origin);
  window.DragTimeline = {
    clips: segments, duration,
    at(time) {
      const { clip, ...frame } = at(time);
      return { ...frame, document: { ...document, ...frame.document }, camera: clip.camera || null };
    },
  };
})();
