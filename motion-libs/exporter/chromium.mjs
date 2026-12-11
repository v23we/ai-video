import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const locations = {
    win32: [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
      .filter(Boolean).flatMap(dir => [
        path.join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ]),
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'],
    linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
  };
  const executable = (locations[process.platform] || []).find(existsSync);
  if (!executable) throw new Error('找不到 Chrome/Chromium。请设置 CHROME_BIN。');
  return executable;
}

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.close(); reject(new Error('Chromium 调试连接超时。')); }, 5000);
    socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    socket.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('无法连接 Chromium。'));
    }, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    clearTimeout(request.timer);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  socket.addEventListener('close', () => {
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(new Error('Chromium 已退出。'));
    }
    pending.clear();
  });
  return {
    send(method, params = {}, sessionId) {
      return new Promise((resolve, reject) => {
        if (socket.readyState !== WebSocket.OPEN) return reject(new Error('Chromium 已退出。'));
        const id = ++nextId;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error('Chromium 指令超时：' + method));
        }, 20000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params, sessionId }));
      });
    },
    disconnect: () => socket.close(),
  };
}

export async function openBrowser() {
  const executable = findChrome();
  const profile = await mkdtemp(path.join(os.tmpdir(), 'motion-render-'));
  const proc = spawn(executable, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling', '--force-color-profile=srgb',
  ], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  let launchError, stderr = '', closed = false, cdp;
  const exited = new Promise(resolve => proc.once('close', () => { closed = true; resolve(); }));
  proc.once('error', error => { launchError = error; });
  proc.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-2400); });
  async function close() {
    if (!closed) {
      // Closing the browser via CDP also closes its GPU and renderer processes.
      if (cdp) cdp.send('Browser.close').catch(() => {});
      else proc.kill();
      const timer = new AbortController();
      const timedOut = await Promise.race([exited.then(() => false), delay(2400, true, { signal: timer.signal })]);
      timer.abort();
      if (timedOut) proc.kill('SIGKILL');
    }
    cdp?.disconnect();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }).catch(error => {
      console.warn('无法清理 Chromium 临时目录：' + error.message);
    });
  }
  try {
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      if (launchError || closed) throw launchError || new Error('Chromium 启动失败：' + stderr.trim());
      const activePort = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').catch(error => {
        if (error.code !== 'ENOENT' && error.code !== 'EBUSY') throw error;
        return '';
      });
      const [port, endpoint] = activePort.trim().split(/\r?\n/);
      if (port && endpoint) {
        cdp = await connect(`ws://127.0.0.1:${port}${endpoint}`);
        break;
      }
      await delay(50);
    }
    if (!cdp) throw new Error('等待 Chromium 启动超时：' + stderr.trim());
  } catch (error) {
    await close();
    throw error;
  }

  return {
    close,
    async openScene(url, { width, height }) {
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
      const send = (method, params) => cdp.send(method, params, sessionId);
      const evaluate = async expression => {
        const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (response.exceptionDetails) {
          throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
        }
        return response.result.value;
      };
      await send('Page.enable');
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      const { errorText } = await send('Page.navigate', { url });
      if (errorText) throw new Error('打开预览失败：' + errorText);
      const deadline = Date.now() + 15000;
      while (true) {
        const state = await evaluate('({ ready: Boolean(window.animationReady) && document.readyState === "complete" && typeof window.renderAt === "function", error: window.animationError })');
        if (state.error) throw new Error(state.error);
        if (state.ready) break;
        if (Date.now() >= deadline) throw new Error('页面未完成 animationReady / renderAt(t) 初始化。');
        await delay(60);
      }
      return {
        inspect(seconds) {
          return evaluate(`(async () => {
            if (typeof window.inspectMotionFrame !== "function") throw new Error("项目没有声明逐帧检查接口。");
            await window.renderAt(${JSON.stringify(seconds)});
            return window.inspectMotionFrame();
          })()`);
        },
        async frame(seconds) {
          await evaluate(`(async () => { await window.renderAt(${JSON.stringify(seconds)}); })()`);
          const { data } = await send('Page.captureScreenshot', {
            format: 'png', fromSurface: true, captureBeyondViewport: false,
          });
          return Buffer.from(data, 'base64');
        },
      };
    },
  };
}
