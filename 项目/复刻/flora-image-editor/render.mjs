#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { renderProject, reportRenderError } from '../../../motion-libs/exporter/render.mjs';

await renderProject(fileURLToPath(new URL('./', import.meta.url)), process.argv.slice(2), {
  entry: 'scene/index.html',
  aspect: '16:9',
  fps: 60,
  duration: 37.371,
  audio: 'audio/soundtrack.m4a',
  output: 'flora-image-editor-1080p.mp4',
  crf: 15,
  timestamps: [
    1.50, 2.20, 3.10, 4.90, 6.20, 7.20, 8.10, 8.60, 9.00, 10.80, 11.75, 12.50, 13.30, 16.00,
    17.30, 18.80, 19.60, 22.30, 23.40, 24.60, 26.50, 27.60, 28.80, 30.50, 32.50, 35.50,
  ],
  frameName: time => 't_' + time.toFixed(2).padStart(5, '0') + '.png',
}).catch(reportRenderError);
