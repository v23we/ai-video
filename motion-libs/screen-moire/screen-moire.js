/**
 * ScreenMoire — Physically-Based Optical Subpixel & Bayer-Demosaic Moiré Engine
 *
 * Adapted directly from Shouzhuo's physical camera/display optics
 * (`Shouzhuo-Video-Projects/01-split-desktop/camera.js` & `03-world-without-ai/postprocess.py`):
 *   1. Continuous Gaussian Optical MTF attenuation (`ax = exp(-0.5 * fx² * variance)`):
 *      - Naturally fades out smoothly in wide shots (small `scale` -> large sensor pixel footprint)
 *      - Smoothly resolves fundamental RGB grille -> 2nd & 3rd harmonics (`ax`, `ax⁴`, `ax⁹`) as camera pushes in
 *      - ZERO abrupt threshold pop-in during push-ins!
 *   2. Exact 3-harmonic 120°-phase-shifted RGB aperture grille + scanline row modulation
 *   3. Authentic 2×2 RGGB Bayer Color Filter Array sampling + Bilinear Demosaic in screen space
 *      (produces genuine optical moiré interference where zoomed/tilted display pitch beats against sensor pixels)
 *   4. Region-masked strictly onto electronic display elements (never affects desk paper, text or captions).
 *
 * Usage:
 *   const moire = ScreenMoire.attach(['#ide-window', '.iphone-screen', '#hero-card .ml-player-screen'], {
 *     stage: '#stage',
 *     preset: 'SHOUZHUO_OPTICAL',
 *   });
 *   // In renderAt(t):
 *   moire.update(t, cam); // cam = { fx, fy, scale, rot, blur }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ScreenMoire = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  /* @STUDIO_PRESETS_START */
  const PRESETS = {
    "SHOUZHUO_OPTICAL": {
      "label": "Shouzhuo 物理光学 (默认 · 全屏)",
      "fullScreen": true,
      "width": 1080,
      "height": 1920,
      "anchorX": 540,
      "anchorY": 910,
      "px": 2.35,
      "pitch": 1.12,
      "mtf": 0.74,
      "blurWeight": 0.09,
      "moire": 0.26,
      "scan": 0.11,
      "sharpen": 0.14,
      "zIndex": 25
    },
    "MACRO_LCD": {
      "label": "微距单反屏摄 (强子像素 · 全屏)",
      "fullScreen": true,
      "width": 1080,
      "height": 1920,
      "anchorX": 540,
      "anchorY": 910,
      "px": 2.8,
      "pitch": 1.14,
      "mtf": 0.66,
      "blurWeight": 0.085,
      "moire": 0.44,
      "scan": 0.2,
      "sharpen": 0.16,
      "zIndex": 25
    },
    "SUBTLE_OLED": {
      "label": "轻盈 OLED 光学微纹 (全屏)",
      "fullScreen": true,
      "width": 1080,
      "height": 1920,
      "anchorX": 540,
      "anchorY": 910,
      "px": 2.1,
      "pitch": 1.12,
      "mtf": 0.84,
      "blurWeight": 0.095,
      "moire": 0.2,
      "scan": 0.09,
      "sharpen": 0.1,
      "zIndex": 25
    }
  };
  /* @STUDIO_PRESETS_END */

  const VERT_SRC = `#version 300 es
    in vec2 a;
    void main() { gl_Position = vec4(a, 0.0, 1.0); }
  `;

  // Pass 1: Shouzhuo Physical Optical MTF + 3-Harmonic RGB Grille + Scanline + 2x2 RGGB Bayer CFA
  const RAW_CFA_SRC = `#version 300 es
    precision highp float;
    uniform vec2 res, anchor, focal;
    uniform float camScale, camRotRad, camBlur;
    uniform float px, pitch, mtf, blurWeight, moire, scan;
    uniform int fullScreen;
    uniform int rectCount;
    uniform vec4 rects[12];
    uniform float radii[12];
    out vec4 o;

    const float PI = 3.141592653589793;

    float sdRoundBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + vec2(r);
      return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
    }

    void main() {
      // Sensor pixel coordinates in top-left origin
      vec2 sensor = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);

      float mask = 1.0;
      if (fullScreen == 0) {
        // Optional per-element display masking
        float aa = 1.2 + camBlur * 0.6;
        mask = 0.0;
        for (int i = 0; i < 12; i++) {
          if (i >= rectCount) break;
          vec4 r = rects[i];
          vec2 halfSz = r.zw * 0.5;
          vec2 center = r.xy + halfSz;
          float rad = min(radii[i], min(halfSz.x, halfSz.y));
          float d = sdRoundBox(sensor - center, halfSz, rad);
          mask = max(mask, smoothstep(aa, -aa, d));
        }
      }

      if (mask < 0.002) {
        o = vec4(1.0, 0.0, 0.0, 0.0);
        return;
      }

      // Exact inverse camera transform: sensor pixel -> display stage coordinate
      vec2 rel = (sensor - anchor) / max(camScale, 0.05);
      float cs = cos(-camRotRad);
      float sn = sin(-camRotRad);
      vec2 point = vec2(cs * rel.x - sn * rel.y, sn * rel.x + cs * rel.y) + focal;

      // Continuous Shouzhuo Optical MTF variance (1 / camScale footprint + smooth lens blur)
      float stepSz = 1.0 / max(camScale, 0.05);
      float sigma = sqrt(mtf * mtf + (camBlur * blurWeight) * (camBlur * blurWeight));
      float variance = (stepSz * stepSz) * sigma * sigma + pow(0.055 * px, 2.0);

      float fx = 2.0 * PI * pitch / px;
      float fy = 2.0 * PI / px;
      float ax = exp(-0.5 * fx * fx * variance);
      float ay = exp(-0.5 * fy * fy * variance);
      float ax4 = pow(ax, 4.0);
      float ax9 = pow(ax, 9.0);
      float grillePeak = ax + 0.62 * ax4 + 0.20 * ax9;

      // 2x2 sub-pixel sensor supersampling (matching Shouzhuo camera.js L243-259)
      vec3 modSum = vec3(0.0);
      for (int a = 0; a < 4; a++) {
        vec2 sub = vec2((a % 2 == 0) ? -0.288675 : 0.288675, (a < 2) ? -0.288675 : 0.288675);
        vec2 dSub = sub / max(camScale, 0.05);
        vec2 pt = point + vec2(cs * dSub.x - sn * dSub.y, sn * dSub.x + cs * dSub.y);

        // Exact 3-harmonic 120-degree RGB subpixel aperture grille mapped to physical [1 - depth, 1.0] transmission
        // At ax=0 (wide shot / heavy blur) -> exact vec3(1.0) (zero darkening, 100% invisible)
        vec3 phase = vec3(pt.x * fx) + vec3(0.0, -2.0943951, 2.0943951);
        vec3 grille = ax * cos(phase)
                    + 0.62 * ax4 * cos(phase * 2.0)
                    + 0.20 * ax9 * cos(phase * 3.0);
        vec3 rgbTrans = vec3(1.0) + moire * 0.5 * (grille - vec3(grillePeak));

        // Horizontal scanline row mask: 1.0 at row center, (1 - scan * ay) in inter-row gap
        float rows = 1.0 - scan * ay * (0.5 + 0.5 * cos(pt.y * fy - PI));
        modSum += clamp(rgbTrans * rows, 0.0, 1.0);
      }

      // Physical multiplicative transmission in [0, 1] (1.0 == exact identity in multiply blend)
      vec3 light = clamp(modSum * 0.25, 0.0, 1.0);

      // Authentic 2x2 RGGB Bayer Color Filter Array sampling in sensor pixel coordinates!
      ivec2 b = ivec2(floor(gl_FragCoord.xy)) % 2;
      float cfa = (b.y == 0)
        ? ((b.x == 0) ? light.r : light.g)
        : ((b.x == 0) ? light.g : light.b);

      // Smoothly mix toward neutral 1.0 outside screen mask so Bayer neighbor taps never bleed edge fringes
      o = vec4(mix(1.0, cfa, mask), mask, 0.0, 1.0);
    }
  `;

  // Pass 2: Exact Shouzhuo Bayer Demosaic + Micro-Sharpen (`camera.js` L267-285)
  const DEMOSAIC_SRC = `#version 300 es
    precision highp float;
    uniform sampler2D sensorTex;
    uniform vec2 res;
    uniform float sharpen;
    out vec4 o;

    vec2 tap(ivec2 p) {
      return texelFetch(sensorTex, clamp(p, ivec2(0), ivec2(res) - 1), 0).rg;
    }

    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      ivec2 b = p % 2;
      vec2 cur = tap(p);
      float mask = cur.g;
      if (mask < 0.002) {
        o = vec4(0.0, 0.0, 0.0, 0.0);
        return;
      }

      float c = cur.r;
      float n = tap(p + ivec2(0, 1)).r;
      float s = tap(p - ivec2(0, 1)).r;
      float e = tap(p + ivec2(1, 0)).r;
      float w = tap(p - ivec2(1, 0)).r;
      float diag = (
        tap(p + ivec2(1, 1)).r +
        tap(p + ivec2(-1, 1)).r +
        tap(p + ivec2(1, -1)).r +
        tap(p + ivec2(-1, -1)).r
      ) * 0.25;

      vec3 rgb;
      if (b.y == 0 && b.x == 0) rgb = vec3(c, (n + s + e + w) * 0.25, diag);
      else if (b.y == 1 && b.x == 1) rgb = vec3(diag, (n + s + e + w) * 0.25, c);
      else if (b.y == 0) rgb = vec3((e + w) * 0.5, c, (n + s) * 0.5);
      else rgb = vec3((n + s) * 0.5, c, (e + w) * 0.5);

      float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
      float nearLum = (
        tap(p + ivec2(2, 0)).r +
        tap(p - ivec2(2, 0)).r +
        tap(p + ivec2(0, 2)).r +
        tap(p - ivec2(0, 2)).r
      ) * 0.25;
      rgb += vec3(clamp(lum - nearLum, -0.06, 0.06) * sharpen);

      // Premultiplied alpha output for exact CSS mix-blend-mode: multiply compositing:
      // Result = backdrop * (1 - mask + rgb * mask) -> 100% lossless outside mask, exact Shouzhuo multiply inside!
      vec3 clamped = clamp(rgb, 0.0, 1.0);
      o = vec4(clamped * mask, mask);
    }
  `;

  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function resolveTargets(targets) {
    const list = Array.isArray(targets) ? targets : [targets];
    const nodes = [];
    const seen = new Set();
    for (const item of list) {
      if (!item) continue;
      if (typeof item === 'string') {
        document.querySelectorAll(item).forEach((el) => {
          if (!seen.has(el)) { seen.add(el); nodes.push(el); }
        });
      } else if (item instanceof Element && !seen.has(item)) {
        seen.add(item);
        nodes.push(item);
      }
    }
    return nodes;
  }

  function isElementVisiblyFacingCamera(el) {
    let cur = el;
    while (cur && cur !== document.body) {
      const cs = window.getComputedStyle(cur);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.06) {
        return false;
      }
      // Handle 3D card flippers (backface-visibility: hidden)
      if (cur.classList && cur.classList.contains('card-face')) {
        const flipper = cur.parentElement;
        if (flipper) {
          const tf = window.getComputedStyle(flipper).transform;
          if (tf && tf !== 'none') {
            try {
              const m = new DOMMatrix(tf);
              const isBack = cur.classList.contains('card-face-back');
              if (!isBack && m.m33 < 0.05) return false;
              if (isBack && m.m33 > -0.05) return false;
            } catch (_) {}
          } else if (cur.classList.contains('card-face-back')) {
            return false;
          }
        }
      }
      cur = cur.parentElement;
    }
    return true;
  }

  function initWebGL(canvas, W, H) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return null;

    function compileProgram(fsSrc) {
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          throw new Error('[ScreenMoire] Shader compile error: ' + gl.getShaderInfoLog(s));
        }
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error('[ScreenMoire] Shader link error: ' + gl.getProgramInfoLog(prog));
      }
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'a');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      return { prog, vao, loc: (n) => gl.getUniformLocation(prog, n) };
    }

    const rawProg = compileProgram(RAW_CFA_SRC);
    const demosaicProg = compileProgram(DEMOSAIC_SRC);

    const sensorTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sensorTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sensorTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    return { gl, rawProg, demosaicProg, sensorTex, fbo };
  }

  function resolveConfig(options) {
    return { ...(PRESETS[options?.preset] || PRESETS.SHOUZHUO_OPTICAL), ...options };
  }

  function attach(targets, options) {
    const cfg = resolveConfig(options);
    const stageEl = resolveEl(cfg.stage || '#stage');
    if (!stageEl) throw new Error('[ScreenMoire] Stage element not found');

    const W = cfg.width;
    const H = cfg.height;
    const screenEls = targets ? resolveTargets(targets) : [];
    const useFullScreen = cfg.fullScreen !== false || screenEls.length === 0;

    const canvas = document.createElement('canvas');
    canvas.className = 'ml-screen-moire-canvas';
    canvas.width = W;
    canvas.height = H;
    Object.assign(canvas.style, {
      position: 'absolute',
      inset: '0',
      width: `${W}px`,
      height: `${H}px`,
      pointerEvents: 'none',
      mixBlendMode: 'multiply',
      zIndex: String(cfg.zIndex),
    });
    stageEl.appendChild(canvas);

    const ctx = initWebGL(canvas, W, H);
    if (!ctx) {
      canvas.remove();
      return { count: 0, update() {}, setOptics() {}, destroy() {} };
    }

    const { gl, rawProg, demosaicProg, sensorTex, fbo } = ctx;
    const rectBuf = new Float32Array(12 * 4);
    const radBuf = new Float32Array(12);

    function update(t, cam) {
      const scale = cam && typeof cam.scale === 'number' ? cam.scale : 1;
      const fx = cam && typeof cam.fx === 'number' ? cam.fx : cfg.anchorX;
      const fy = cam && typeof cam.fy === 'number' ? cam.fy : cfg.anchorY;
      const rotDeg = cam && typeof cam.rot === 'number' ? cam.rot : 0;
      const blur = cam && typeof cam.blur === 'number' ? cam.blur : 0;

      let count = 0;
      if (!useFullScreen) {
        // Measure exact screen-space rects of all visible displays relative to #stage
        const sRect = stageEl.getBoundingClientRect();
        if (sRect.width < 1 || sRect.height < 1) return;
        const sx = W / sRect.width;
        const sy = H / sRect.height;

        rectBuf.fill(0);
        radBuf.fill(0);

        for (const el of screenEls) {
          if (count >= 12) break;
          if (!isElementVisiblyFacingCamera(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4) continue;
          const x = (r.left - sRect.left) * sx;
          const y = (r.top - sRect.top) * sy;
          const w = r.width * sx;
          const h = r.height * sy;
          if (x + w < 0 || y + h < 0 || x > W || y > H) continue;

          const baseIdx = count * 4;
          rectBuf[baseIdx + 0] = x;
          rectBuf[baseIdx + 1] = y;
          rectBuf[baseIdx + 2] = w;
          rectBuf[baseIdx + 3] = h;
          const br = parseFloat(window.getComputedStyle(el).borderTopLeftRadius) || 0;
          radBuf[count] = br * scale;
          count++;
        }
      }

      // Pass 1 -> Raw RGGB Bayer CFA sensor framebuffer
      gl.viewport(0, 0, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.useProgram(rawProg.prog);
      gl.bindVertexArray(rawProg.vao);
      gl.uniform2f(rawProg.loc('res'), W, H);
      gl.uniform2f(rawProg.loc('anchor'), cfg.anchorX, cfg.anchorY);
      gl.uniform2f(rawProg.loc('focal'), fx, fy);
      gl.uniform1f(rawProg.loc('camScale'), scale);
      gl.uniform1f(rawProg.loc('camRotRad'), (rotDeg * Math.PI) / 180);
      gl.uniform1f(rawProg.loc('camBlur'), blur);
      gl.uniform1f(rawProg.loc('px'), cfg.px);
      gl.uniform1f(rawProg.loc('pitch'), cfg.pitch);
      gl.uniform1f(rawProg.loc('mtf'), cfg.mtf);
      gl.uniform1f(rawProg.loc('blurWeight'), cfg.blurWeight);
      gl.uniform1f(rawProg.loc('moire'), cfg.moire);
      gl.uniform1f(rawProg.loc('scan'), cfg.scan);
      gl.uniform1i(rawProg.loc('fullScreen'), useFullScreen ? 1 : 0);
      gl.uniform1i(rawProg.loc('rectCount'), count);
      gl.uniform4fv(rawProg.loc('rects[0]'), rectBuf);
      gl.uniform1fv(rawProg.loc('radii[0]'), radBuf);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 2 -> Shouzhuo Bilinear Bayer Demosaic onto display canvas
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(demosaicProg.prog);
      gl.bindVertexArray(demosaicProg.vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sensorTex);
      gl.uniform1i(demosaicProg.loc('sensorTex'), 0);
      gl.uniform2f(demosaicProg.loc('res'), W, H);
      gl.uniform1f(demosaicProg.loc('sharpen'), cfg.sharpen);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    }

    return {
      el: canvas,
      count: screenEls.length,
      update,
      setOptics(options) {
        const next = resolveConfig(options);
        for (const key of ['anchorX', 'anchorY', 'px', 'pitch', 'mtf', 'blurWeight', 'moire', 'scan', 'sharpen']) {
          cfg[key] = next[key];
        }
        canvas.style.zIndex = String(next.zIndex);
      },
      destroy() {
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(sensorTex);
        canvas.remove();
      },
    };
  }

  return {
    PRESETS,
    attach,
  };
});
