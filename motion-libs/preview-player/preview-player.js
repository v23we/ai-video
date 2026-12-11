/**
 * PreviewPlayer — Reusable Interactive Preview Transport Bar + One-Click Screenshot Tool
 *
 * Provides Play/Pause, frame-accurate timeline scrub, keyboard shortcuts (Space / ← / → / S),
 * and one-click screenshot saving directly to the current project directory:
 *   1) Local Server Mode (when served via dev-server.mjs):
 *      Calls POST /api/screenshot -> saves native 1080x1920 PNG directly into the current directory
 *      with zero browser popups (< 0.3s per shot).
 *   2) Direct file:// Mode (zero server needed):
 *      Captures exact rendered #stage pixels via current-tab capture (preserving all CSS blend modes,
 *      SVG filters & shadows), crops cleanly to #stage, and saves via File System Access API
 *      (pick current directory once via 📁 button -> silent direct saves thereafter; or native Save dialog).
 *
 * Usage:
 *   PreviewPlayer.mount({
 *     duration: 15.0,
 *     fps: 60,
 *     stage: '#stage',
 *     renderAt: (t) => renderAt(t),
 *     filenamePrefix: 'frame',
 *   });
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.PreviewPlayer = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  let styleInjected = false;

  function injectStyles() {
    if (styleInjected || typeof document === 'undefined') return;
    styleInjected = true;
    const style = document.createElement('style');
    style.id = 'ml-preview-player-style';
    style.textContent = `
      .ml-preview-bar {
        position: fixed;
        bottom: 18px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(20, 20, 24, 0.88);
        color: #F2F3F7;
        padding: 8px 16px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        box-shadow: 0 14px 34px rgba(0, 0, 0, 0.36);
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 13px;
        font-family: "SF Mono", ui-monospace, Menlo, monospace;
        z-index: 9999;
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        user-select: none;
        width: max-content;
        max-width: calc(100vw - 28px);
        box-sizing: border-box;
        justify-content: center;
        flex-wrap: wrap;
      }
      body.capture-mode .ml-preview-bar,
      body.capture-mode .ml-preview-toast {
        display: none !important;
      }
      .ml-preview-btn {
        background: #FF5A36;
        border: none;
        color: #fff;
        padding: 6px 14px;
        border-radius: 999px;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: transform 0.12s ease, opacity 0.15s ease;
      }
      .ml-preview-btn:hover { opacity: 0.92; }
      .ml-preview-btn:active { transform: scale(0.96); }
      .ml-preview-btn--ghost {
        background: rgba(255, 255, 255, 0.11);
        color: #ECEEF4;
        border: 1px solid rgba(255, 255, 255, 0.14);
      }
      .ml-preview-btn--ghost:hover {
        background: rgba(255, 255, 255, 0.18);
      }
      .ml-preview-btn--active-dir {
        background: rgba(52, 199, 89, 0.22);
        border-color: rgba(52, 199, 89, 0.55);
        color: #A6F4B8;
      }
      .ml-preview-range {
        width: min(210px, 68vw);
        accent-color: #FF5A36;
        cursor: pointer;
      }
      .ml-preview-track { position: relative; display: flex; align-items: center; }
      .ml-preview-markers { position: absolute; inset: 0 9px auto; }
      .ml-preview-marker {
        position: absolute; top: -5px; width: 10px; height: 7px;
        padding: 0; border: 0; border-radius: 2px;
        transform: translateX(-50%); background: #ffd286; cursor: pointer;
      }
      .ml-preview-marker[data-kind="impact"], .ml-preview-marker[data-kind="cut"] { background: #ff765b; }
      .ml-preview-btn[aria-pressed="true"] { border-color: #ff976f; color: #ffd7bc; }
      .ml-preview-shots { max-width: 12em; background: #292a30; color: inherit; border: 1px solid #646570; border-radius: 7px; padding: 4px; }
      .ml-preview-time {
        min-width: 112px;
        text-align: center;
        color: #D2D5E0;
        font-variant-numeric: tabular-nums;
      }
      .ml-preview-toast {
        position: fixed;
        bottom: 72px;
        left: 50%;
        transform: translateX(-50%) translateY(10px);
        background: rgba(22, 23, 28, 0.94);
        color: #F4F5F8;
        padding: 9px 18px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
        font-size: 13px;
        font-family: "PingFang SC", -apple-system, sans-serif;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s ease, transform 0.2s ease;
        z-index: 10000;
        white-space: nowrap;
      }
      .ml-preview-toast.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    `;
    document.head.appendChild(style);
  }

  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function formatStamp(t) {
    return t.toFixed(2).replace('.', '_') + 's';
  }

  function waitNextFrame() {
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }

  function mount(options) {
    const cfg = Object.assign({
      duration: 15.0,
      fps: 60,
      stage: '#stage',
      renderAt: () => {},
      autoplay: true,
      filenamePrefix: 'frame',
      serverEndpoint: '/api/screenshot',
      markers: [],
      soundtrack: null, // { src, volume }, resolved against the project by its preview entry point
      timeOffset: 0,
    }, options || {});

    const params = new URLSearchParams(location.search);
    if (params.get('capture') === '1') return null;

    injectStyles();

    const bar = document.createElement('div');
    bar.className = 'ml-preview-bar';
    bar.innerHTML = `
      <button class="ml-preview-btn" data-role="play">${cfg.autoplay ? 'Pause' : 'Play'}</button>
      <div class="ml-preview-track">
        <input class="ml-preview-range" aria-label="预览时间" data-role="range" type="range" min="0" max="${cfg.duration}" step="${(1 / cfg.fps).toFixed(6)}" value="0" />
        <div class="ml-preview-markers" data-role="markers" hidden></div>
      </div>
      <span class="ml-preview-time" data-role="time">0.00s / ${cfg.duration.toFixed(2)}s</span>
      <button class="ml-preview-btn ml-preview-btn--ghost" data-role="beats" aria-pressed="false" hidden>卡点</button>
      <button class="ml-preview-btn ml-preview-btn--ghost" data-role="audio" aria-pressed="false" hidden>配乐</button>
      <button class="ml-preview-btn ml-preview-btn--ghost" data-role="shot" title="截屏保存当前帧 (快捷键 S)">📷 截屏</button>
      <button class="ml-preview-btn ml-preview-btn--ghost" data-role="dir" title="选择保存目录（选一次后每次截屏直接写入该目录）">📁 目录</button>
    `;
    document.body.appendChild(bar);
    if (cfg.shots?.length) {
      const select = document.createElement('select');
      select.className = 'ml-preview-shots';
      select.setAttribute('aria-label', '镜头');
      select.append(new Option('整片', ''));
      for (const id of cfg.shots) select.append(new Option(id, id));
      select.value = cfg.currentShot || '';
      select.onchange = () => {
        const url = new URL(location.href);
        if (select.value) url.searchParams.set('shot', select.value);
        else url.searchParams.delete('shot');
        location.assign(url);
      };
      bar.prepend(select);
    }

    const toast = document.createElement('div');
    toast.className = 'ml-preview-toast';
    document.body.appendChild(toast);

    const btnPlay = bar.querySelector('[data-role="play"]');
    const range = bar.querySelector('[data-role="range"]');
    const readout = bar.querySelector('[data-role="time"]');
    const btnShot = bar.querySelector('[data-role="shot"]');
    const btnDir = bar.querySelector('[data-role="dir"]');
    const markers = bar.querySelector('[data-role="markers"]');
    const btnBeats = bar.querySelector('[data-role="beats"]');
    const btnAudio = bar.querySelector('[data-role="audio"]');
    const audio = cfg.soundtrack?.src ? new Audio(cfg.soundtrack.src) : null;

    let playing = Boolean(cfg.autoplay);
    let curT = 0;
    let lastNow = performance.now();
    let dirHandle = null;
    let hasLocalServer = false;
    let toastTimer = null;
    let busyShot = false;
    let audioEnabled = false;
    let audioRequest = 0;

    for (const { time, label, kind } of cfg.markers) {
      if (!Number.isFinite(time) || time < 0 || time > cfg.duration) continue;
      const marker = document.createElement('button');
      marker.className = 'ml-preview-marker';
      marker.type = 'button';
      marker.style.left = 100 * time / cfg.duration + '%';
      marker.dataset.kind = kind;
      marker.title = `${time.toFixed(2)} s · ${label}`;
      marker.setAttribute('aria-label', marker.title);
      marker.onclick = () => { setPlaying(false); setTime(time); };
      markers.append(marker);
    }
    btnBeats.hidden = !markers.childElementCount;
    btnBeats.onclick = () => {
      markers.hidden = !markers.hidden;
      btnBeats.setAttribute('aria-pressed', String(!markers.hidden));
    };
    if (audio) {
      btnAudio.hidden = false;
      audio.volume = cfg.soundtrack.volume ?? 1;
      audio.preload = 'metadata';
      btnAudio.onclick = () => setAudio(!audioEnabled);
      audio.addEventListener('error', () => {
        setAudio(false);
        showToast('无法读取项目配乐');
      });
    }

    function showToast(msg, ms = 2600) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
    }

    // Detect if served via local preview dev-server.mjs (supports instant native 1080x1920 direct save)
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      fetch('/api/health', { method: 'GET' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && data.screenshotReady) {
            hasLocalServer = true;
            btnDir.style.display = 'none'; // server writes straight into current directory automatically
            btnShot.title = '一键保存原生 1080×1920 PNG 到当前目录 (快捷键 S)';
          }
        })
        .catch(() => {});
    }

    // Hide directory button if browser doesn't support File System Access API
    if (typeof window.showDirectoryPicker !== 'function') {
      btnDir.style.display = 'none';
    }

    function setAudio(enabled) {
      audioEnabled = enabled;
      btnAudio.setAttribute('aria-pressed', String(enabled));
      syncAudio(true);
    }

    function syncAudio(force = false) {
      if (!audio) return;
      const audioTime = curT + cfg.timeOffset;
      if (!playing || !audioEnabled || audioTime >= audio.duration) {
        if (force || !audio.paused) { audioRequest++; audio.pause(); }
        if (audioEnabled && force) audio.currentTime = Math.min(audioTime, audio.duration || audioTime);
        return;
      }
      if (force || Math.abs(audio.currentTime - audioTime) > 0.09) audio.currentTime = audioTime;
      if (!audio.paused) return;
      const request = ++audioRequest;
      audio.play().catch(() => {
        if (request !== audioRequest) return;
        setAudio(false);
        showToast('配乐播放失败，请重新开启配乐');
      });
    }

    function setTime(t, seekAudio = true) {
      curT = Math.max(0, Math.min(cfg.duration, t));
      cfg.renderAt(curT);
      range.value = String(curT);
      readout.textContent = `${curT.toFixed(2)}s / ${cfg.duration.toFixed(2)}s`;
      syncAudio(seekAudio);
    }

    function setPlaying(next) {
      playing = next;
      btnPlay.textContent = playing ? 'Pause' : 'Play';
      lastNow = performance.now();
      syncAudio(true);
    }

    btnPlay.addEventListener('click', () => setPlaying(!playing));
    range.addEventListener('input', () => setTime(Number(range.value)));

    btnDir.addEventListener('click', async () => {
      if (typeof window.showDirectoryPicker !== 'function') {
        showToast('当前浏览器不支持选目录，截屏时将弹出保存位置');
        return;
      }
      try {
        dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        btnDir.classList.add('ml-preview-btn--active-dir');
        btnDir.textContent = `📁 ${dirHandle.name}`;
        showToast(`已绑定保存目录：${dirHandle.name}（之后截屏直接存入）`);
      } catch (err) {
        if (err && err.name !== 'AbortError') showToast('选择目录失败：' + err.message);
      }
    });

    async function captureStageBlobViaBrowser() {
      const stageEl = resolveEl(cfg.stage);
      if (!stageEl) throw new Error('未找到舞台元素 ' + cfg.stage);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error('当前浏览器不支持屏幕捕获 API，请使用 Chrome 或运行 dev-server.mjs');
      }

      // Hide preview bar cleanly before capture
      bar.style.visibility = 'hidden';
      toast.style.visibility = 'hidden';
      await waitNextFrame();

      let stream = null;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { displaySurface: 'browser', frameRate: 30 },
          audio: false,
          preferCurrentTab: true,
        });
        const video = document.createElement('video');
        video.srcObject = stream;
        video.muted = true;
        await video.play();
        await waitNextFrame();

        const rect = stageEl.getBoundingClientRect();
        const scaleX = video.videoWidth / window.innerWidth;
        const scaleY = video.videoHeight / window.innerHeight;
        const sx = Math.max(0, Math.round(rect.left * scaleX));
        const sy = Math.max(0, Math.round(rect.top * scaleY));
        const sw = Math.min(video.videoWidth - sx, Math.round(rect.width * scaleX));
        const sh = Math.min(video.videoHeight - sy, Math.round(rect.height * scaleY));

        const outCanvas = document.createElement('canvas');
        outCanvas.width = sw;
        outCanvas.height = sh;
        const ctx = outCanvas.getContext('2d');
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);

        return await new Promise((resolve, reject) => {
          outCanvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG 编码失败'))), 'image/png');
        });
      } finally {
        if (stream) stream.getTracks().forEach((tr) => tr.stop());
        bar.style.visibility = '';
        toast.style.visibility = '';
      }
    }

    async function saveBlobToDisk(blob, filename) {
      // 1. Direct silent write into bound directory handle (zero dialog!)
      if (dirHandle) {
        const fh = await dirHandle.getFileHandle(filename, { create: true });
        const writable = await fh.createWritable();
        await writable.write(blob);
        await writable.close();
        return `${dirHandle.name}/${filename}`;
      }
      // 2. Native Save File Picker so user can save directly into current project folder
      if (typeof window.showSaveFilePicker === 'function') {
        const fh = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: 'PNG Image', accept: { 'image/png': ['.png'] } }],
        });
        const writable = await fh.createWritable();
        await writable.write(blob);
        await writable.close();
        return fh.name || filename;
      }
      // 3. Universal anchor download fallback
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return filename;
    }

    async function takeScreenshot() {
      if (busyShot) return;
      busyShot = true;
      const wasPlaying = playing;
      if (wasPlaying) setPlaying(false);
      btnShot.textContent = '⏳ 截屏中...';
      const screenshotTime = curT + cfg.timeOffset;
      const filename = `${cfg.filenamePrefix}_${formatStamp(screenshotTime)}.png`;

      try {
        if (hasLocalServer) {
          // Server-side native full-resolution screenshot straight into current directory!
          const res = await fetch(cfg.serverEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              t: Number(screenshotTime.toFixed(4)),
              pagePath: location.pathname,
              filename,
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || '服务端截屏失败');
          showToast(`已保存到当前目录：${data.savedPath}`);
        } else {
          // Pure browser capture + direct File System save (works on file:// with zero server)
          const blob = await captureStageBlobViaBrowser();
          const savedName = await saveBlobToDisk(blob, filename);
          showToast(`已保存截屏：${savedName}`);
        }
      } catch (err) {
        if (!err || err.name !== 'AbortError') {
          showToast(`截屏取消或失败：${err ? err.message : ''}`);
        }
      } finally {
        btnShot.textContent = '📷 截屏';
        busyShot = false;
      }
    }

    btnShot.addEventListener('click', takeScreenshot);

    // Keyboard shortcuts: Space (play/pause), Left/Right (1-frame step), S (screenshot)
    function onKeyDown(e) {
      if (e.target?.matches('input, textarea, select, button, [contenteditable]')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying(!playing);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setPlaying(false);
        setTime(curT + 1 / cfg.fps);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        setTime(curT - 1 / cfg.fps);
      } else if (e.key === 's' || e.key === 'S') {
        if (!e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          takeScreenshot();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);

    // Deterministic preview RAF loop
    let rafId = 0;
    function tick(now) {
      const dt = (now - lastNow) / 1000;
      lastNow = now;
      if (playing) {
        const next = curT + dt;
        setTime(next % cfg.duration, next >= cfg.duration);
      }
      rafId = requestAnimationFrame(tick);
    }
    setTime(0);
    rafId = requestAnimationFrame(tick);

    return {
      el: bar,
      setTime,
      setPlaying,
      takeScreenshot,
      destroy() {
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
        if (audio) {
          audioRequest++;
          audio.pause();
        }
        bar.remove();
        toast.remove();
      },
    };
  }

  return { mount };
});
