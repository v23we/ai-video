// ES Module wrapper for FastPushBlur (Node ESM / Vite / Remotion / bundler projects)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const FastPushBlur = require('./fast-push-blur.js');

export const {
  PRESETS,
  evaluateFastPush,
  interpolateCamera,
  interpolateTransition,
  createFastPush,
  resolvePushAmount,
  curves,
} = FastPushBlur;

export default FastPushBlur;
