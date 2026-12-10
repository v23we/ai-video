/**
 * MotionCore — Deterministic Easing, Spring Physics & PRNG Utilities
 * Shared zero-dependency animation math core for HTML/JS/Node video projects.
 * Works via <script> (window.MotionCore) or CommonJS require().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MotionCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  function clamp(v, lo = 0, hi = 1) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function remap(t, t0, t1) {
    if (t1 <= t0) return t >= t1 ? 1 : 0;
    return clamp((t - t0) / (t1 - t0), 0, 1);
  }

  function cubicBezier([x1, y1, x2, y2]) {
    const point = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
    const derivative = (t, a, b) => 3 * ((1 - t) ** 2 * a + 2 * (1 - t) * t * (b - a) + t ** 2 * (1 - b));
    return value => {
      const u = clamp(value);
      let low = 0, high = 1;
      for (let i = 0; i < 24 && u > 0 && u < 1; i++) {
        const t = (low + high) * 0.5;
        if (point(t, x1, x2) < u) low = t;
        else high = t;
      }
      const t = u === 0 || u === 1 ? u : (low + high) * 0.5;
      return { progress: point(t, y1, y2), slope: derivative(t, y1, y2) / Math.max(1e-6, derivative(t, x1, x2)) };
    };
  }

  function easeOutCubic(x) {
    const t = clamp(x);
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInCubic(x) {
    const t = clamp(x);
    return t * t * t;
  }

  function easeInOutCubic(x) {
    const t = clamp(x);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutQuint(x) {
    const t = clamp(x);
    return 1 - Math.pow(1 - t, 5);
  }

  function easeOutExpo(x) {
    const t = clamp(x);
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  function easeOutBack(x, s = 1.45) {
    const t = clamp(x);
    const c3 = s + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
  }

  function spring(x, damping = 0.72, freq = 2.35) {
    const t = clamp(x);
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const omega = freq * Math.PI * 2;
    const decay = Math.exp(-damping * omega * t);
    const wd = omega * Math.sqrt(Math.max(0.05, 1 - damping * damping));
    const raw = 1 - decay * (Math.cos(wd * t) + (damping * omega / wd) * Math.sin(wd * t));
    const endDecay = Math.exp(-damping * omega);
    const endVal = 1 - endDecay * (Math.cos(wd) + (damping * omega / wd) * Math.sin(wd));
    return raw / endVal;
  }

  function bell(t, t0, t1) {
    const u = remap(t, t0, t1);
    if (u <= 0 || u >= 1) return 0;
    return Math.sin(u * Math.PI);
  }

  function neonFlicker(t, tStart) {
    const dt = t - tStart;
    if (dt < 0) return 0;
    if (dt < 0.06) return easeOutCubic(dt / 0.06) * 0.92;
    if (dt < 0.11) return lerp(0.92, 0.28, (dt - 0.06) / 0.05);
    if (dt < 0.17) return lerp(0.28, 1.0, (dt - 0.11) / 0.06);
    if (dt < 0.22) return lerp(1.0, 0.65, (dt - 0.17) / 0.05);
    if (dt < 0.34) return lerp(0.65, 1.0, easeOutCubic((dt - 0.22) / 0.12));
    return 0.96 + 0.04 * Math.sin((dt - 0.34) * 3.8);
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  return {
    clamp,
    lerp,
    remap,
    cubicBezier,
    easeOutCubic,
    easeInCubic,
    easeInOutCubic,
    easeOutQuint,
    easeOutExpo,
    easeOutBack,
    spring,
    bell,
    neonFlicker,
    mulberry32,
  };
});
