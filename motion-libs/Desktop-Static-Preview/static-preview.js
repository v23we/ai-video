(async function () {
  const status = document.getElementById('status');
  try {
    await Promise.all([window.DeskSceneReady, document.fonts.load('400 18px "Noto Sans SC Fallback"')]);
    const { time, layout, windows, desk } = window.StaticDesktop;
    const canvas = document.getElementById('desktop');
    canvas.width = layout.W;
    canvas.height = layout.H;
    window.DeskSkin.draw(canvas.getContext('2d'), {
      windows, desk, dragging: [], notifs: [], cursor: { visible: false }
    }, time);
    status.hidden = true;
    canvas.dataset.ready = 'true';
  } catch (error) {
    status.textContent = '桌面绘制失败：' + error.message;
    console.error(error);
  }
})();
