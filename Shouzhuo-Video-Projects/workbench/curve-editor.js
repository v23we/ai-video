/**
 * Shouzhuo Motion Studio - Interactive Bezier Curve Editor ("拉曲线")
 * Provides After Effects style graph editing with draggable tangent handles,
 * speed graph calculation (dy/dx), presets, and code generation.
 */
class CurveEditor {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = Object.assign({
      p1: [0.70, 0.00],
      p2: [0.32, 1.00],
      onChange: () => {},
      mode: 'position' // 'position' | 'speed' | 'both'
    }, options);

    this.p1 = [...this.options.p1];
    this.p2 = [...this.options.p2];
    this.mode = this.options.mode;

    this.activeHandle = null;
    this.padding = 36;
    this.handleRadius = 8;
    this.isHoveringHandle = null;

    this.setupEvents();
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.width = rect.width || 320;
    this.height = rect.height || 260;
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.resetTransform?.();
    this.ctx.scale(dpr, dpr);
    this.render();
  }

  setReference(samples) {
    this.reference = samples;
    this.render();
  }

  setMode(mode) {
    this.mode = mode;
    this.render();
  }

  setCurve(x1, y1, x2, y2, triggerChange = true) {
    this.p1 = [Math.max(0, Math.min(1, x1)), y1];
    this.p2 = [Math.max(0, Math.min(1, x2)), y2];
    this.render();
    if (triggerChange) {
      this.options.onChange(this.getCurveData());
    }
  }

  getCurveData() {
    return {
      p1: [...this.p1],
      p2: [...this.p2],
      css: `cubic-bezier(${this.p1[0].toFixed(3)}, ${this.p1[1].toFixed(3)}, ${this.p2[0].toFixed(3)}, ${this.p2[1].toFixed(3)})`,
      js: `M.bezier(${this.p1[0].toFixed(3)}, ${this.p1[1].toFixed(3)}, ${this.p2[0].toFixed(3)}, ${this.p2[1].toFixed(3)})`,
      aeOut: this.p1[0],
      aeIn: 1 - this.p2[0]
    };
  }

  // Convert unit coordinates (0..1, 0..1) to canvas pixels
  toPx(u, v) {
    const pad = this.padding;
    const w = this.width - pad * 2;
    const h = this.height - pad * 2;
    // v = 0 at bottom, v = 1 at top
    return [pad + u * w, this.height - pad - v * h];
  }

  // Convert canvas pixel coordinates to unit coordinates
  toUnit(px, py) {
    const pad = this.padding;
    const w = this.width - pad * 2;
    const h = this.height - pad * 2;
    const u = (px - pad) / w;
    const v = (this.height - pad - py) / h;
    return [u, v];
  }

  // Evaluate cubic bezier at parameter t
  sampleBezier(t) {
    const [x1, y1] = this.p1;
    const [x2, y2] = this.p2;
    const it = 1 - t;
    const x = 3 * it * it * t * x1 + 3 * it * t * t * x2 + t * t * t;
    const y = 3 * it * it * t * y1 + 3 * it * t * t * y2 + t * t * t;
    return [x, y];
  }

  // Compute y for given x using binary search (monotonic in x)
  evaluate(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      const [bx] = this.sampleBezier(mid);
      if (bx < x) lo = mid;
      else hi = mid;
    }
    const [, by] = this.sampleBezier((lo + hi) / 2);
    return by;
  }

  // Numerical derivative (velocity) at x
  evaluateVelocity(x) {
    const dx = 0.005;
    const x0 = Math.max(0, x - dx);
    const x1 = Math.min(1, x + dx);
    return (this.evaluate(x1) - this.evaluate(x0)) / (x1 - x0);
  }

  setupEvents() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return [clientX - rect.left, clientY - rect.top];
    };

    const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

    const onStart = (e) => {
      const [mx, my] = getPos(e);
      const ptP1 = this.toPx(...this.p1);
      const ptP2 = this.toPx(...this.p2);

      const d1 = dist([mx, my], ptP1);
      const d2 = dist([mx, my], ptP2);

      if (d1 <= this.handleRadius + 8) {
        this.activeHandle = 'p1';
        e.preventDefault();
      } else if (d2 <= this.handleRadius + 8) {
        this.activeHandle = 'p2';
        e.preventDefault();
      } else {
        this.activeHandle = null;
      }
      this.render();
    };

    const onMove = (e) => {
      const [mx, my] = getPos(e);
      const ptP1 = this.toPx(...this.p1);
      const ptP2 = this.toPx(...this.p2);
      const d1 = dist([mx, my], ptP1);
      const d2 = dist([mx, my], ptP2);

      this.canvas.style.cursor = (d1 <= this.handleRadius + 8 || d2 <= this.handleRadius + 8) ? 'grab' : 'crosshair';

      if (this.activeHandle) {
        this.canvas.style.cursor = 'grabbing';
        const [u, v] = this.toUnit(mx, my);
        // Clamp x to [0, 1] for valid cubic-bezier
        const clampedU = Math.max(0, Math.min(1, u));
        // Allow y to go slightly beyond for bounce/overshoot
        const clampedV = Math.max(-0.5, Math.min(1.8, v));

        if (this.activeHandle === 'p1') {
          this.p1 = [clampedU, clampedV];
        } else if (this.activeHandle === 'p2') {
          this.p2 = [clampedU, clampedV];
        }
        this.render();
        this.options.onChange(this.getCurveData());
        e.preventDefault();
      }
    };

    const onEnd = () => {
      if (this.activeHandle) {
        this.activeHandle = null;
        this.canvas.style.cursor = 'crosshair';
        this.render();
      }
    };

    this.canvas.addEventListener('mousedown', onStart);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);

    this.canvas.addEventListener('touchstart', onStart, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
  }

  render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const pad = this.padding;

    ctx.clearRect(0, 0, w, h);

    // Background box
    const [p0x, p0y] = this.toPx(0, 0);
    const [p3x, p3y] = this.toPx(1, 1);
    const boxW = p3x - p0x;
    const boxH = p0y - p3y;

    // Grid lines
    ctx.save();
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);

    for (let i = 0.25; i < 1; i += 0.25) {
      const [gx, gy] = this.toPx(i, i);
      // Vertical grid
      ctx.beginPath();
      ctx.moveTo(gx, p3y);
      ctx.lineTo(gx, p0y);
      ctx.stroke();

      // Horizontal grid
      ctx.beginPath();
      ctx.moveTo(p0x, gy);
      ctx.lineTo(p3x, gy);
      ctx.stroke();
    }

    // Baseline reference (0 to 1 box border)
    ctx.setLineDash([]);
    ctx.strokeStyle = '#3f3f46';
    ctx.strokeRect(p0x, p3y, boxW, boxH);

    // Diagonal linear reference
    ctx.strokeStyle = '#27272a';
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.lineTo(p3x, p3y);
    ctx.stroke();
    ctx.restore();

    // Coordinates Labels
    ctx.font = '10px monospace';
    ctx.fillStyle = '#71717a';
    ctx.fillText('0,0', p0x - 14, p0y + 14);
    ctx.fillText('1,1', p3x - 4, p3y - 6);

    const ptP0 = [p0x, p0y];
    const ptP1 = this.toPx(...this.p1);
    const ptP2 = this.toPx(...this.p2);
    const ptP3 = [p3x, p3y];

    // Speed curve (Velocity dy/dx) in background if enabled
    if (this.mode === 'speed' || this.mode === 'both') {
      ctx.save();
      ctx.beginPath();
      let maxV = 1;
      const speeds = [];
      const steps = 80;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const v = Math.abs(this.evaluateVelocity(u));
        speeds.push(v);
        if (v > maxV) maxV = v;
      }

      ctx.strokeStyle = '#ec4899'; // Pink speed graph
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2, 2]);

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const normV = speeds[i] / (maxV > 0 ? maxV : 1);
        const [px, py] = this.toPx(u, normV * 0.95);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Peak Speed Badge
      ctx.fillStyle = '#ec4899';
      ctx.font = '10px sans-serif';
      ctx.fillText(`Max V: ${maxV.toFixed(1)}x`, p0x + 8, p3y + 16);
      ctx.restore();
    }

    if (this.mode === 'position' || this.mode === 'both') {
      // Area Fill under curve
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ptP0[0], ptP0[1]);
      ctx.bezierCurveTo(ptP1[0], ptP1[1], ptP2[0], ptP2[1], ptP3[0], ptP3[1]);
      ctx.lineTo(ptP3[0], ptP0[1]);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, ptP3[1], 0, ptP0[1]);
      grad.addColorStop(0, 'rgba(6, 182, 212, 0.25)'); // Cyan glow
      grad.addColorStop(1, 'rgba(6, 182, 212, 0.00)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Main Bezier Stroke
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ptP0[0], ptP0[1]);
      ctx.bezierCurveTo(ptP1[0], ptP1[1], ptP2[0], ptP2[1], ptP3[0], ptP3[1]);
      ctx.stroke();
      ctx.restore();
    }

    if (this.reference?.length > 1) {
      const position = this.mode !== 'speed';
      const values = position ? this.reference : this.reference.map((v, i, points) => {
        const a = Math.max(i - 1, 0), b = Math.min(i + 1, points.length - 1);
        return Math.abs((points[b] - points[a]) * (points.length - 1) / (b - a));
      });
      const max = position ? 1 : Math.max(1, ...values) / 0.95;
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      values.forEach((value, i) => {
        const [x, y] = this.toPx(i / (values.length - 1), value / max);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = '#aab6c7';
      ctx.font = '10px sans-serif';
      ctx.fillText('源曲线', p3x - 32, p3y - 12);
      ctx.restore();
    }

    // Tangent lines for Handle 1 and Handle 2
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#38bdf8'; // Blue-cyan tangent 1
    ctx.beginPath();
    ctx.moveTo(ptP0[0], ptP0[1]);
    ctx.lineTo(ptP1[0], ptP1[1]);
    ctx.stroke();

    ctx.strokeStyle = '#a855f7'; // Purple tangent 2
    ctx.beginPath();
    ctx.moveTo(ptP3[0], ptP3[1]);
    ctx.lineTo(ptP2[0], ptP2[1]);
    ctx.stroke();

    // Draw Handles (P1 and P2)
    const drawHandle = (pt, color, label, isActive) => {
      ctx.save();
      // Glow shadow
      ctx.shadowColor = color;
      ctx.shadowBlur = isActive ? 12 : 6;

      ctx.beginPath();
      ctx.arc(pt[0], pt[1], this.handleRadius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Handle label
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e4e4e7';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(label, pt[0] + 12, pt[1] + 4);
      ctx.restore();
    };

    drawHandle(ptP1, '#38bdf8', `P1 (${this.p1[0].toFixed(2)}, ${this.p1[1].toFixed(2)})`, this.activeHandle === 'p1');
    drawHandle(ptP2, '#a855f7', `P2 (${this.p2[0].toFixed(2)}, ${this.p2[1].toFixed(2)})`, this.activeHandle === 'p2');
    ctx.restore();
  }
}

window.CurveEditor = CurveEditor;
