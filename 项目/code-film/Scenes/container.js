import { mountCursor, mountObject, svg } from '../Components/index.js';
import { characters } from '../Characters/index.js';
import { composition as c } from '../Composition/settings.js';

export function objectsOf(scene) {
  return Object.entries(scene.objects).map(([id, spec]) => {
    if (spec.character && !characters[spec.character]) throw Error('角色未注册 ' + spec.character);
    return [id, { ...characters[spec.character], ...spec }];
  });
}

export function mountScene(plane, scene) {
  const root = svg(plane, 'svg', { width: c.width, height: c.height, overflow: 'visible' });
  const updates = objectsOf(scene).map(([id, spec]) => {
    if (spec.type === 'cursor') {
      const draw = mountCursor(root, spec);
      return state => draw(state.get(id) ?? spec.pose);
    }
    const draw = mountObject(root, spec);
    return state => draw({ ...spec.pose, ...state.get(id) });
  });
  return state => updates.forEach(draw => draw(state));
}
