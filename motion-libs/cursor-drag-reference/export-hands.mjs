import { writeFile } from 'node:fs/promises';
import hand from './lib/hand.js';
import shapes from './lib/shapes.js';

for (const [name, color] of Object.entries(shapes.variants)) {
  for (const kind of ['open-hand','closed-hand']) {
    const path = new URL('./svg/' + name + '-' + kind + '.svg', import.meta.url);
    await writeFile(path, hand.handSVG(color, kind === 'closed-hand') + '\n');
  }
}
