#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { renderProject, reportRenderError } from '../../motion-libs/exporter/render.mjs';

await renderProject(fileURLToPath(new URL('./', import.meta.url)), process.argv.slice(2), {
  entry: 'scene/index.html',
  aspect: '9:16',
  fps: 60,
  duration: 15,
  audio: 'audio/soundtrack.wav',
  output: 'gemini-neon-promo-9x16.mp4',
  timestamps: [0.75, 2.10, 3.20, 3.80, 4.60, 5.05, 5.90, 6.85, 7.65, 8.75, 10.10, 11.30, 12.15, 12.90, 13.68, 14.80],
  frameName: time => 't_' + time.toFixed(2).replace('.', '_') + 's.png',
}).catch(reportRenderError);
