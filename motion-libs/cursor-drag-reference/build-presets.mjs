import { mkdir, readFile, writeFile } from 'node:fs/promises';
import shapes from './lib/shapes.js';

const readJson = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
const write = (name, content) => writeFile(new URL(name, import.meta.url), content);
const [index, presets] = await Promise.all([
  readJson('./data/action-index.json'),
  readJson('./data/action-presets.json'),
]);

const browserData = '// Generated from action-index.json and action-presets.json by build-presets.mjs.\n' +
  `globalThis.CursorDragReferenceActions = ${JSON.stringify({ index, presets })};\n`;
await write('./data/action-presets.js', browserData);

await mkdir(new URL('./svg/', import.meta.url), { recursive: true });
const files = Object.entries(shapes.variants).map(async ([id, color]) => {
  const file = id + '.svg';
  await write('./svg/' + file, shapes.standaloneSVG(id) + '\n');
  return { id, color, file, alignmentCenter: shapes.anchor };
});
const svgIndex = await Promise.all(files);
await write('./svg/index.json', JSON.stringify(svgIndex, null, 2) + '\n');
