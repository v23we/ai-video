// Two static calibration views of the same empty container.
export const shots = [
  { id: 'wide', name: '全景校准', at: 0, scene: 'empty', camera: {}, moves: [] },
  { id: 'detail', name: '近景校准', at: 3, scene: 'empty', camera: { zoom: 1.6 }, moves: [] },
];
