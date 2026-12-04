import { readFileSync, writeFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('./data/action-presets.json', import.meta.url), 'utf8'));
if (data.format !== 'cursor-motion-actions/v1' || !Array.isArray(data.clips)) throw new Error('Invalid action preset file.');
writeFileSync(new URL('./data/action-presets.js', import.meta.url),
  '/* Generated from action-presets.json for offline file previews. */\n' +
  'globalThis.CursorActionPresets = ' + JSON.stringify(data.clips, null, 2) + ';\n');
