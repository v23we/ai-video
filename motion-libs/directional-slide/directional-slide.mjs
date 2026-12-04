// ES Module wrapper for DirectionalSlide (Node ESM / Vite / Remotion / bundler projects)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const DirectionalSlide = require('./directional-slide.js');

export const {
  PRESETS,
  DIRECTIONS,
  DEFAULT_THRESHOLDS,
  list,
  analyzeSubjectPair,
  shouldUseSlide,
  evaluateTransition,
  createDirectionalSlide,
  curves,
} = DirectionalSlide;

export default DirectionalSlide;
