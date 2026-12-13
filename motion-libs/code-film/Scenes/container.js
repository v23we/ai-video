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
    spec.id=id;
    if (spec.type === 'cursor') {
      const draw = mountCursor(root, spec);
      return (state,time,style,edits) => draw(state.get(id) ?? spec.pose,time,style,edits?.[id]);
    }
    const draw = mountObject(root, spec);
    return (state,time,style,edits) => {
      const pose={ ...spec.pose,...state.get(id) };
      pose.color=edits?.[pose.owner??(id==='title'?'orange':'')]?.cursor?.color??pose.color;
      draw({...pose,glow:edits?.[id]?.glow,selectionStyle:{...pose.selectionStyle,...edits?.[id]?.selection}});
    };
  });
  return (state,time,style,edits) => updates.forEach(draw => draw(state,time,style,edits));
}
