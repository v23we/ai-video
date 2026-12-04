/**
 * Shouzhuo Motion Studio - Damped Spring & Follower Physics Simulator
 * Visualizes harmonic oscillator response x(t), overshoot %, settling time,
 * and provides interactive physics testing for TUNE.global.enter / win / tilt.
 */
class SpringEditor {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = Object.assign({
      hz: 3.2,
      zeta: 0.45,
      zetaBack: 0.25,
      onChange: () => {}
    }, options);

    this.hz = this.options.hz;
    this.zeta = this.options.zeta;
    this.zetaBack = this.options.zetaBack;

    this.duration = 1.2; // seconds to plot
    this.padding = 32;

    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.width = rect.width || 320;
    this.height = rect.height || 180;
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.resetTransform?.();
    this.ctx.scale(dpr, dpr);
    this.render();
  }

  setParams(hz, zeta, zetaBack, triggerChange = true) {
    if (hz !== undefined) this.hz = Math.max(0.2, Math.min(12, hz));
    if (zeta !== undefined) this.zeta = Math.max(0.05, Math.min(2.0, zeta));
    if (zetaBack !== undefined) this.zetaBack = Math.max(0.05, Math.min(2.0, zetaBack));
    this.render();
    if (triggerChange) {
      this.options.onChange(this.getSpringData());
    }
  }

  // Exact step response of damped harmonic oscillator
  // x(0) = 0, x_dot(0) = 0, target = 1
  evaluate(t, hz = this.hz, zeta = this.zeta) {
    if (t <= 0) return 0;
    const w = 2 * Math.PI * hz;
    if (Math.abs(zeta - 1.0) < 1e-4) {
      // Critically damped
      return 1 - Math.exp(-w * t) * (1 + w * t);
    } else if (zeta < 1.0) {
      // Underdamped (oscillatory with overshoot)
      const wd = w * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * w * t);
      const phase = (zeta / Math.sqrt(1 - zeta * zeta));
      return 1 - decay * (Math.cos(wd * t) + phase * Math.sin(wd * t));
    } else {
      // Overdamped
      const s = Math.sqrt(zeta * zeta - 1);
      const r1 = -w * (zeta - s);
      const r2 = -w * (zeta + s);
      const c1 = -r2 / (r1 - r2);
      const c2 = r1 / (r1 - r2);
      return 1 + c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
    }
  }

  getSpringData() {
    let peak = 1;
    let peakTime = 0;
    let settleTime = this.duration;
    const dt = 0.005;

    // Analyze curve
    for (let t = 0; t <= this.duration; t += dt) {
      const v = this.evaluate(t);
      if (v > peak) {
        peak = v;
        peakTime = t;
      }
    }

    // Settling time within 2% band of 1.0
    for (let t = this.duration; t >= 0; t -= dt) {
      const v = this.evaluate(t);
      if (Math.abs(v - 1.0) > 0.02) {
        settleTime = t;
        break;
      }
    }

    const overshoot = Math.max(0, (peak - 1) * 100);

    return {
      hz: this.hz,
      zeta: this.zeta,
      zetaBack: this.zetaBack,
      overshoot: overshoot,
      settleTime: settleTime,
      peakTime: peakTime
    };
  }

  render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const pad = this.padding;

    ctx.clearRect(0, 0, w, h);

    const graphW = w - pad * 2;
    const graphH = h - pad * 2;
    const toPx = (t, val) => [
      pad + (t / this.duration) * graphW,
      h - pad - val * (graphH * 0.65)
    ];

    // Reference grid
    ctx.save();
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);

    // Target Line (val = 1.0)
    const [tx0, ty] = toPx(0, 1.0);
    const [tx1] = toPx(this.duration, 1.0);
    ctx.strokeStyle = '#3f3f46';
    ctx.beginPath();
    ctx.moveTo(tx0, ty);
    ctx.lineTo(tx1, ty);
    ctx.stroke();

    // Baseline (val = 0.0)
    const [bx0, by] = toPx(0, 0.0);
    const [bx1] = toPx(this.duration, 0.0);
    ctx.beginPath();
    ctx.moveTo(bx0, by);
    ctx.lineTo(bx1, by);
    ctx.stroke();

    // Labels
    ctx.font = '10px monospace';
    ctx.fillStyle = '#71717a';
    ctx.fillText('0', bx0 - 12, by + 4);
    ctx.fillText('1.0 (Target)', tx0 - 12, ty - 6);
    ctx.fillText(`${this.duration}s`, tx1 - 20, by + 14);

    // Plot step response curve
    ctx.setLineDash([]);
    ctx.beginPath();
    const steps = 120;
    let peakY = 0;
    let peakPt = null;

    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * this.duration;
      const v = this.evaluate(t);
      const [px, py] = toPx(t, v);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);

      if (v > peakY) {
        peakY = v;
        peakPt = [px, py];
      }
    }

    // Glow under spring
    ctx.strokeStyle = '#10b981'; // Emerald
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Highlight overshoot point if underdamped
    if (this.zeta < 1.0 && peakPt && peakY > 1.01) {
      ctx.beginPath();
      ctx.arc(peakPt[0], peakPt[1], 4, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();

      const pct = ((peakY - 1) * 100).toFixed(1);
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(`+${pct}% 回弹`, peakPt[0] + 6, peakPt[1] - 4);
    }

    // Spring info watermark
    const info = this.getSpringData();
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '10px sans-serif';
    ctx.fillText(`${this.hz.toFixed(1)} Hz | ζ = ${this.zeta.toFixed(2)} | 稳定: ${(info.settleTime * 1000).toFixed(0)}ms`, pad, pad - 12);

    ctx.restore();
  }
}

window.SpringEditor = SpringEditor;
