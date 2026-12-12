import { composition as c } from '../Composition/settings.js';
import { tune } from '../Tune/index.js';

export function baseCamera(shot, edits) {
  return { ...tune.camera, ...shot.camera, ...edits[shot.id] };
}

export function cameraAt(t, shot, edits, positionAt) {
  const camera = baseCamera(shot, edits);
  for (const { event, to } of shot.moves) {
    if (t < event.time) break;
    const p = event.progress(t - event.time);
    for (const [key, value] of Object.entries(to)) {
      const from = camera[key];
      if (!Number.isFinite(from) || !Number.isFinite(value) || (key === 'zoom' && value <= 0)) {
        throw Error('无效镜头参数 ' + key);
      }
      camera[key] = key === 'zoom' ? from * (value / from) ** p : MotionCore.lerp(from, value, p);
    }
  }
  if (shot.follow) {
    const { target, weight = 1, offset = [0, 0], ...settings } = shot.follow;
    const preset = { ...CameraMotion.resolvePreset('CURSOR_FOLLOW'), ...settings };
    const point = CameraMotion.evaluate(t - shot.time, preset, {
      cursorAt: local => {
        const pos = positionAt(target, shot.time + local);
        if (!pos) throw Error('未找到跟随对象 ' + target);
        return [pos.x, pos.y];
      },
    });
    camera.x = MotionCore.lerp(camera.x, point.x + offset[0], weight);
    camera.y = MotionCore.lerp(camera.y, point.y + offset[1], weight);
  }
  return camera;
}

// The camera transforms the parent plane only. All object poses stay in world units.
export function projectPlane(cam) {
  const { x, y, zoom, rx, ry, rz, fov } = cam;
  const distance = CameraMotion.perspectiveDistance(fov, c.width, c.height);
  const rotation = new DOMMatrix().rotateAxisAngle(0, 0, 1, rz)
    .rotateAxisAngle(1, 0, 0, rx).rotateAxisAngle(0, 1, 0, ry);
  const plane = rotation.scale(zoom, zoom).translate(-x, -y);
  const perspective = new DOMMatrix();
  perspective.m34 = -1 / distance;
  // Stay in 2D for frontal shots so Chromium can rasterize the SVG at the actual zoom.
  const matrix = rx===0 && ry===0 && rz===0
    ? new DOMMatrix([zoom,0,0,zoom,c.width/2-zoom*x,c.height/2-zoom*y])
    : new DOMMatrix().translate(c.width / 2, c.height / 2).multiply(perspective).multiply(plane);
  // Intersect the four camera rays with the scene plane for the overview.
  const corners = [[0,0], [c.width,0], [c.width,c.height], [0,c.height]].map(([u,v]) => {
    const a = matrix.m11 - u * matrix.m14, b = matrix.m21 - u * matrix.m24;
    const d = matrix.m12 - v * matrix.m14, e = matrix.m22 - v * matrix.m24;
    const h = u * matrix.m44 - matrix.m41, k = v * matrix.m44 - matrix.m42;
    const det = a * e - b * d;
    return [(h * e - b * k) / det, (a * k - h * d) / det];
  });
  return { matrix, corners };
}
