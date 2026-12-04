import { mkdirSync, writeFileSync } from 'node:fs';
import glyphs from './lib/shapes.js';

const folder = new URL('./svg/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const { id } of glyphs.styles) {
  writeFileSync(new URL(id + '.svg', folder), glyphs.svgMarkup(id) + '\n');
}
writeFileSync(new URL('index.json', folder), JSON.stringify(glyphs.styles, null, 2) + '\n');
console.log(`Exported ${glyphs.styles.length} SVG cursor files.`);
