import { composition as c } from '../Composition/settings.js';

export const tune = {
  camera: {
    x: c.width / 2, y: c.height / 2, zoom: 1,
    rx: 0, ry: 0, rz: 0, fov: 58, dof: 0, shutter: 0,
  },
  samples: 6,
  curves: {
    pan: [0.42, 0, 0.58, 1],
    whip: [0.86, 0, 0.14, 1],
    spring: { damping: 0.72, frequency: 2.35 },
  },
  cursor: {}, // Partial overrides by action id. Keep library values by default.
};

// Shared by the inspector and the local save endpoint.
export const fields = {
  x: ['中心 X', -50000, 50000, 1],
  y: ['中心 Y', -50000, 50000, 1],
  zoom: ['缩放', 0.1, 12, 0.01],
  fov: ['视角 °', 10, 110, 1],
  rx: ['俯仰 X °', -50, 50, 0.5],
  ry: ['偏航 Y °', -50, 50, 0.5],
  rz: ['旋转 Z °', -180, 180, 0.5],
  dof: ['景深', 0, 1, 0.01],
  shutter: ['快门 / 帧', 0, 1, 0.01],
};

export function validate(data, shots) {
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  if (!record(data)) throw Error('镜头参数格式错误');
  for (const [id, values] of Object.entries(data)) {
    if (!record(values) || !shots.some(s => s.id === id)) throw Error('未知镜头 ' + id);
    for (const [key, value] of Object.entries(values)) {
      if (!Object.hasOwn(fields, key) || !Number.isFinite(value) ||
          value < fields[key][1] || value > fields[key][2]) throw Error('参数超出范围 ' + key);
    }
  }
  return data;
}
