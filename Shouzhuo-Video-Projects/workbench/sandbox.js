/**
 * Shouzhuo Motion Studio - Interactive Motion & Enter/Exit Sandbox
 * Provides a dedicated high-framerate playground to test enter/exit curves,
 * spring physics, motion blur, and onion-skinning in real time.
 */
class MotionSandbox {
  constructor(container, options = {}) {
    this.container = container;
    this.options = Object.assign({
      fps: 60,
      enterParams: {
        blur: 0.20,
        dy: 0.45,
        s0: 0.55,
        hz: 3.2,
        zeta: 0.45,
        settle: 45
      },
      exitParams: {
        dy: -0.3,
        scale: 0.8,
        dur: 20
      }
    }, options);

    this.fps = this.options.fps;
    this.enterParams = { ...this.options.enterParams };
    this.exitParams = { ...this.options.exitParams };

    this.state = 'idle'; // 'idle' | 'enter' | 'exit'
    this.animFrame = 0;
    this.showOnionSkin = false;
    this.trail = [];
    this.isPlayingLoop = false;

    this.initDOM();
    this.startLoop();
  }

  initDOM() {
    this.container.innerHTML = `
      <div class="sb-canvas-container">
        <div class="sb-stage" id="sb-stage">
          <!-- Animated Elements Preview -->
          <div class="sb-card" id="sb-card">
            <div class="sb-card-header">
              <div class="sb-dots">
                <span class="sb-dot sb-dot-red"></span>
                <span class="sb-dot sb-dot-yellow"></span>
                <span class="sb-dot sb-dot-green"></span>
              </div>
              <span class="sb-card-title">@守拙Shouzhuo · 动画卡片</span>
            </div>
            <div class="sb-card-body">
              <div class="sb-avatar-row">
                <div class="sb-avatar">✨</div>
                <div class="sb-author">
                  <div class="sb-name">守拙 Shouzhuo</div>
                  <div class="sb-handle">@shouzhuo · 12分钟前</div>
                </div>
              </div>
              <p class="sb-text">我用代码手搓的动画视频，每一帧的出入场曲线和弹簧物理都在这里实时调试！</p>
              <div class="sb-metrics-row">
                <span class="sb-tag">Spring: <b id="sb-tag-spring">3.2Hz / 0.45ζ</b></span>
                <span class="sb-tag">Dy: <b id="sb-tag-dy">45%</b></span>
                <span class="sb-tag">Scale: <b id="sb-tag-s0">0.55</b></span>
              </div>
            </div>
          </div>
          <!-- Motion Trail Ghosts Container -->
          <div class="sb-trails" id="sb-trails"></div>
        </div>

        <!-- Live Telemetry Badge -->
        <div class="sb-telemetry">
          <div>帧数: <span id="sb-live-f" class="sb-val">0f</span></div>
          <div>位移: <span id="sb-live-dy" class="sb-val">0px</span></div>
          <div>缩放: <span id="sb-live-s" class="sb-val">1.00</span></div>
          <div>动态模糊: <span id="sb-live-blur" class="sb-val">0px</span></div>
        </div>
      </div>
    `;

    this.card = this.container.querySelector('#sb-card');
    this.trailsContainer = this.container.querySelector('#sb-trails');
    this.liveF = this.container.querySelector('#sb-live-f');
    this.liveDy = this.container.querySelector('#sb-live-dy');
    this.liveS = this.container.querySelector('#sb-live-s');
    this.liveBlur = this.container.querySelector('#sb-live-blur');

    this.tagSpring = this.container.querySelector('#sb-tag-spring');
    this.tagDy = this.container.querySelector('#sb-tag-dy');
    this.tagS0 = this.container.querySelector('#sb-tag-s0');
  }

  setExitEase(ease) { this.exitEase = ease; }

  setFps(fps) {
    this.fps = fps;
  }

  setEnterParams(params) {
    Object.assign(this.enterParams, params);
    this.updateTags();
  }

  updateTags() {
    this.tagSpring.textContent = `${this.enterParams.hz.toFixed(1)}Hz / ${this.enterParams.zeta.toFixed(2)}ζ`;
    this.tagDy.textContent = `${Math.round(this.enterParams.dy * 100)}%`;
    this.tagS0.textContent = this.enterParams.s0.toFixed(2);
  }

  // Harmonic oscillator spring calculation matching 02-recreation-film
  springStep(t, hz, zeta) {
    if (t <= 0) return 0;
    const w = 2 * Math.PI * hz;
    if (zeta < 1.0) {
      const wd = w * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * w * t);
      const phase = zeta / Math.sqrt(1 - zeta * zeta);
      return 1 - decay * (Math.cos(wd * t) + phase * Math.sin(wd * t));
    }
    return 1 - Math.exp(-w * t) * (1 + w * t);
  }

  brake01(u, p = 0) {
    const clampU = Math.max(0, Math.min(1, u / 30));
    return 1 - Math.pow(1 - clampU, 2);
  }

  triggerEnter() {
    this.state = 'enter';
    this.animFrame = -1;
    this.started = performance.now();
    this.trail = [];
    this.trailsContainer.innerHTML = '';
  }

  triggerExit() {
    this.card.style.filter = '';
    this.state = 'exit';
    this.animFrame = -1;
    this.started = performance.now();
    this.trail = [];
    this.trailsContainer.innerHTML = '';
  }

  toggleLoop(enabled) {
    this.isPlayingLoop = enabled;
    if (enabled && this.state === 'idle') {
      this.triggerEnter();
    }
  }

  toggleOnionSkin(enabled) {
    this.showOnionSkin = enabled;
    if (!enabled) {
      this.trailsContainer.innerHTML = '';
      this.trail = [];
    }
  }

  startLoop() {
    const loop = now => {
      this.step(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  step(now) {
    if (this.state === 'idle') {
      this.liveF.textContent = 'Idle';
      return;
    }

    const { blur, dy, s0, hz, zeta, settle } = this.enterParams;
    const size = 300; // Base reference size in px
    this.card.style.transformOrigin = this.enterParams.origin ?? '50% 80%';
    const next = Math.max(0, Math.floor((now - this.started) * this.fps / 1000));
    if (this.animFrame === next) return;
    this.animFrame = next;

    if (this.state === 'enter') {
      const u = this.animFrame;
      const tSec = u / this.fps;
      const k = this.springStep(tSec, hz, zeta);
      const b = blur * size * (1 - this.brake01(u));
      const opacity = Math.min(1, (u + 1) / 4);
      const currentDy = dy * size * (1 - k);
      const currentScale = s0 + (1 - s0) * k;

      this.card.style.opacity = opacity;
      this.card.style.filter = b > 0.1 ? `blur(${b.toFixed(2)}px)` : '';
      this.card.style.transform = `translateY(${currentDy.toFixed(2)}px) scale(${currentScale.toFixed(4)})`;

      // Live readouts
      this.liveF.textContent = `${u}f`;
      this.liveDy.textContent = `${currentDy.toFixed(1)}px`;
      this.liveS.textContent = currentScale.toFixed(3);
      this.liveBlur.textContent = `${b.toFixed(1)}px`;

      // Onion skinning ghost trail
      if (this.showOnionSkin && u % 3 === 0 && u < settle) {
        this.addGhostTrail(currentDy, currentScale, opacity * 0.25);
      }

      if (u >= settle) {
        this.card.style.opacity = '1';
        this.card.style.filter = '';
        this.card.style.transform = '';
        if (this.isPlayingLoop) {
          // Pause 1s then exit
          this.state = 'idle';
          setTimeout(() => { if (this.isPlayingLoop) this.triggerExit(); }, 900);
        } else {
          this.state = 'idle';
        }
      }
    } else if (this.state === 'exit') {
      const u = this.animFrame;
      const dur = this.exitParams.dur || 25;
      const progress = Math.min(1, u / dur);
      // Ease in acceleration exit
      const easeU = this.exitEase?.(progress) ?? Math.pow(progress, 2.5);
      const currentDy = easeU * (this.exitParams.dy * size);
      const currentScale = 1 - easeU * (1 - this.exitParams.scale);
      const opacity = 1 - progress;

      this.card.style.opacity = opacity;
      this.card.style.transform = `translateY(${currentDy.toFixed(2)}px) scale(${currentScale.toFixed(4)})`;

      this.liveF.textContent = `Exit ${u}f`;
      this.liveDy.textContent = `${currentDy.toFixed(1)}px`;
      this.liveS.textContent = currentScale.toFixed(3);

      if (progress >= 1) {
        this.card.style.opacity = '0';
        if (this.isPlayingLoop) {
          // Pause 0.5s then enter again
          this.state = 'idle';
          setTimeout(() => { if (this.isPlayingLoop) this.triggerEnter(); }, 400);
        } else {
          this.state = 'idle';
        }
      }
    }
  }

  addGhostTrail(dy, scale, opacity) {
    const ghost = document.createElement('div');
    ghost.className = 'sb-ghost';
    ghost.style.transform = `translateY(${dy.toFixed(2)}px) scale(${scale.toFixed(4)})`;
    ghost.style.opacity = opacity;
    this.trailsContainer.appendChild(ghost);
    if (this.trailsContainer.children.length > 10) {
      this.trailsContainer.removeChild(this.trailsContainer.children[0]);
    }
  }
}

window.MotionSandbox = MotionSandbox;
