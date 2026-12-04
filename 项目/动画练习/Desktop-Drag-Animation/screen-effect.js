(function () {
  const tau = 2 * Math.PI;

  // Model the visible beats between the projected display grid and the camera
  // sensor grid. The difference of their phases keeps the broad fringes visible
  // when the preview is scaled down, without relying on browser aliasing.
  window.DrawScreenEffect = function (ctx, layout, camera, perspectiveRatio) {
    const { width, height } = ctx.canvas;
    const pixels = ctx.createImageData(width, height);
    const thetaX = (camera?.tiltX || 0) * Math.PI / 180;
    const thetaY = (camera?.tiltY || 0) * Math.PI / 180;
    const sx = Math.sin(thetaX), cx = Math.cos(thetaX);
    const sy = Math.sin(thetaY), cy = Math.cos(thetaY);
    const zoom = camera?.zoom || 1;
    const [focusX, focusY] = camera?.focus || [layout.W / 2, layout.H / 2];
    const distance = layout.W * perspectiveRatio;
    const eyeX = -sy * cx * distance;
    const eyeY = -sx * distance;
    const eyeZ = cy * cx * distance;
    const columns = Array.from({ length: width }, (_, x) => (x + 0.5) / width * layout.W);

    let i = 0;
    for (let y = 0; y < height; y++) {
      const sensorY = (y + 0.5) / height * layout.H;
      const screenY = sensorY - layout.H / 2;
      // Intersect each camera ray with the desktop plane after undoing both CSS rotations.
      const rayY = cx * screenY + sx * distance;
      const priorZ = sx * screenY - cx * distance;
      for (const sensorX of columns) {
        const screenX = sensorX - layout.W / 2;
        const rayX = cy * screenX - sy * priorZ;
        const rayZ = sy * screenX + cy * priorZ;
        const hit = -eyeZ / rayZ;
        const displayX = focusX + (eyeX + hit * rayX) / zoom;
        const displayY = focusY + (eyeY + hit * rayY) / zoom;
        // Approximate the filtered pixel pitch at preview resolution.
        const curve = 0.6 * Math.sin(sensorY / 155) + 0.35 * Math.sin((sensorY + sensorX) / 170);
        const vertical = tau * (displayX / 13.6 - sensorX / 12.4 + displayY / 350) + curve;
        const horizontal = tau * (displayY / 16.2 - sensorY / 15.4 + displayX / 525);
        const contrast = 0.63 + 0.37 * Math.cos(horizontal);
        const fringeColor = 0.2;
        const scan = 13 * Math.cos(tau * displayY / 7.8);
        const fringe = 19 * contrast * Math.cos(vertical);
        const grey = 128 + scan + fringe;
        pixels.data[i++] = grey + fringeColor * 57 * contrast * Math.cos(vertical);
        pixels.data[i++] = grey + fringeColor * 48 * contrast * Math.cos(vertical - 2.094);
        pixels.data[i++] = grey + fringeColor * 62 * contrast * Math.cos(vertical + 2.094);
        pixels.data[i++] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  };
})();
