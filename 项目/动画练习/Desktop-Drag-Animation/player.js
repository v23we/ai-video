(async function () {
  const stage = document.querySelector('.stage');
  const plane = document.querySelector('.plane');
  const background = document.querySelector('#desktop').getContext('2d');
  const motion = document.querySelector('#motion').getContext('2d');
  const screenEffect = document.querySelector('#screen-effect').getContext('2d');
  const play = document.querySelector('#play');
  const seek = document.querySelector('#seek');
  const timeLabel = document.querySelector('#time');
  const status = document.querySelector('#status');
  const { layout, desk, windows, time: sceneTime } = window.StaticDesktop;
  const perspectiveRatio = 2.6;
  const cameraControls = document.querySelector('#camera-controls');
  const zoom = document.querySelector('#zoom');
  const tiltX = document.querySelector('#tilt-x');
  const tiltY = document.querySelector('#tilt-y');
  const zoomValue = document.querySelector('#zoom-value');
  const tiltXValue = document.querySelector('#tilt-x-value');
  const tiltYValue = document.querySelector('#tilt-y-value');
  const resetCamera = document.querySelector('#reset-camera');
  const { duration, at, clips } = window.DragTimeline;

  async function loadCursor(name) {
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.DragCursors[name]);
    await image.decode();
    return image;
  }

  try {
    const [, , arrow, hand] = await Promise.all([
      window.DeskSceneReady,
      document.fonts.load('400 18px "Noto Sans SC Fallback"'),
      loadCursor('arrow'),
      loadCursor('closed-hand'),
    ]);

    const scene = {
      windows,
      desk: desk.filter(item => item.id !== 'me'),
      dragging: [],
      notifs: [],
      cursor: { visible: false },
    };
    const closeupBackground = document.createElement('canvas');
    closeupBackground.width = layout.W;
    closeupBackground.height = layout.H;
    window.DeskSkin.draw(closeupBackground.getContext('2d'), { ...scene, hideChrome: true }, sceneTime);
    window.DeskSkin.draw(background, scene, sceneTime);

    const wall = document.querySelector('#wall-extension').getContext('2d');
    wall.translate(layout.W / 4, layout.H / 4);
    window.DeskSkin.drawWallpaper(wall);

    const closeup = clips.find(clip => clip.camera);
    let closeupCamera = closeup.camera;
    const cameraAt = time => at(time).camera ? closeupCamera : null;
    let current = 0;
    let request = 0;
    let started = 0;
    let previousCamera;

    function updateCamera(camera) {
      const perspective = stage.clientWidth * perspectiveRatio;
      if (!camera) {
        plane.style.transform = '';
      } else {
        const x = camera.focus[0] / layout.W * 100;
        const y = camera.focus[1] / layout.H * 100;
        plane.style.transform = `translate(50%, 50%) perspective(${perspective}px) rotateX(${-camera.tiltX}deg) rotateY(${camera.tiltY}deg) scale(${camera.zoom}) translate(${-x}%, ${-y}%)`;
      }
      if (camera !== previousCamera) {
        if (previousCamera !== undefined && Boolean(camera) !== Boolean(previousCamera)) {
          background.clearRect(0, 0, layout.W, layout.H);
          if (camera) background.drawImage(closeupBackground, 0, 0);
          else window.DeskSkin.draw(background, scene, sceneTime);
        }
        window.DrawScreenEffect(screenEffect, layout, camera, perspectiveRatio);
        previousCamera = camera;
      }
    }

    function render(time) {
      current = time;
      const frame = at(time);
      motion.clearRect(0, 0, layout.W, layout.H);
      window.DeskSkin.drawDocument(motion, frame.document);
      const [x, y] = frame.cursor;
      const size = frame.grabbing ? 58 : 54;
      const hotspot = frame.grabbing ? [0.52, 0.48] : [0.33, 0.19];
      motion.save();
      motion.translate(x, y);
      motion.rotate(frame.cursorAngle * Math.PI / 180);
      motion.scale(frame.cursorScale, frame.cursorScale);
      motion.drawImage(frame.grabbing ? hand : arrow, -size * hotspot[0], -size * hotspot[1], size, size);
      motion.restore();
      const camera = frame.camera ? closeupCamera : null;
      if (camera !== previousCamera) updateCamera(camera);
      seek.value = time;
      timeLabel.value = `${time.toFixed(2)} / ${duration.toFixed(2)} s`;
    }

    function pause() {
      cancelAnimationFrame(request);
      request = 0;
      play.textContent = current >= duration ? '重播' : '播放';
    }

    function tick(now) {
      render(Math.min(duration, (now - started) / 1000));
      if (current >= duration) pause();
      else request = requestAnimationFrame(tick);
    }

    play.addEventListener('click', () => {
      if (request) {
        pause();
        return;
      }
      if (current >= duration) render(0);
      started = performance.now() - current * 1000;
      play.textContent = '暂停';
      request = requestAnimationFrame(tick);
    });
    seek.addEventListener('input', () => {
      render(Number(seek.value));
      pause();
    });
    function syncCameraControls() {
      zoom.value = closeupCamera.zoom;
      tiltX.value = closeupCamera.tiltX;
      tiltY.value = closeupCamera.tiltY;
      zoomValue.value = `${closeupCamera.zoom.toFixed(2)}× · ${Math.round(layout.W / closeupCamera.zoom)} px`;
      tiltXValue.value = `${closeupCamera.tiltX}°`;
      tiltYValue.value = `${closeupCamera.tiltY}°`;
    }

    function previewCloseup() {
      syncCameraControls();
      render(cameraAt(current) ? current : closeup.start + closeup.duration / 2);
      pause();
    }

    cameraControls.addEventListener('input', () => {
      closeupCamera = { ...closeup.camera, zoom: zoom.valueAsNumber, tiltX: tiltX.valueAsNumber, tiltY: tiltY.valueAsNumber };
      previewCloseup();
    });
    resetCamera.addEventListener('click', () => {
      closeupCamera = closeup.camera;
      previewCloseup();
    });
    new ResizeObserver(() => updateCamera(cameraAt(current))).observe(stage);
    syncCameraControls();
    cameraControls.disabled = false;

    seek.max = duration;
    render(0);
    play.disabled = false;
    seek.disabled = false;
    status.hidden = true;
  } catch (error) {
    status.textContent = '动画加载失败：' + error.message;
    console.error(error);
  }
})();
