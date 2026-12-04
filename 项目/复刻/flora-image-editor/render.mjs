#!/usr/bin/env node
/**
 * Zero-dependency Headless Chrome (CDP over pipe) + FFmpeg 1080p MP4 Exporter
 * for FLORA Image Editor 1:1 Recreation.
 *
 * Usage:
 *   node render.mjs --preview              # Capture 20 keyframe PNGs to out/preview_frames/
 *   node render.mjs                        # Render full 37.371s 1920x1080 @ 60fps MP4 with audio
 *   node render.mjs --fps 30               # Render at 30fps
 *   node render.mjs --out out/custom.mp4   # Custom output path
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, rename, rm, mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WIDTH = 1920;
const HEIGHT = 1080;
const DURATION = 37.371;

const args = process.argv.slice(2);
const isPreview = args.includes('--preview');
const fpsIdx = args.indexOf('--fps');
const FPS = fpsIdx >= 0 ? Number(args[fpsIdx + 1]) : 60;
const outIdx = args.indexOf('--out');
const outPath = outIdx >= 0
  ? path.resolve(args[outIdx + 1])
  : path.join(__dirname, 'out', 'flora-image-editor-1080p.mp4');
const audioPath = path.join(__dirname, 'audio', 'soundtrack.m4a');
const TOTAL_FRAMES = Math.round(DURATION * FPS);

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ].filter(Boolean);
  const found = candidates.find(existsSync);
  if (!found) throw new Error('Could not find Google Chrome executable.');
  return found;
}

/**
 * Minimal zero-dependency Chrome DevTools Protocol (CDP) client over stdio pipe (fd 3/4).
 * Works cleanly inside sandboxes with zero network ports or npm dependencies.
 */
class PipeCDP {
  constructor(chromeProc) {
    this.proc = chromeProc;
    this.tx = chromeProc.stdio[3];
    this.rx = chromeProc.stdio[4];
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.buf = Buffer.alloc(0);

    this.rx.on('data', (chunk) => {
      this.buf = Buffer.concat([this.buf, chunk]);
      let nulIdx;
      while ((nulIdx = this.buf.indexOf(0)) !== -1) {
        const raw = this.buf.subarray(0, nulIdx).toString('utf8');
        this.buf = this.buf.subarray(nulIdx + 1);
        if (!raw) continue;
        const msg = JSON.parse(raw);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
          else resolve(msg.result);
        } else if (msg.method) {
          const key = msg.sessionId ? `${msg.sessionId}:${msg.method}` : msg.method;
          for (const fn of (this.listeners.get(key) || [])) fn(msg.params);
        }
      }
    });
  }

  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.tx.write(JSON.stringify(payload) + '\0');
    });
  }

  on(method, fn, sessionId = undefined) {
    const key = sessionId ? `${sessionId}:${method}` : method;
    if (!this.listeners.has(key)) this.listeners.set(key, []);
    this.listeners.get(key).push(fn);
  }
}

async function launchChrome(userDataDir) {
  const proc = spawn(findChrome(), [
    '--headless=new',
    '--no-sandbox',
    '--remote-debugging-pipe',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu-sandbox',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--force-device-scale-factor=1',
    '--hide-scrollbars',
    '--mute-audio',
    '--allow-file-access-from-files',
    `--window-size=${WIDTH},${HEIGHT}`,
  ], {
    stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'],
  });

  let stderr = '';
  proc.stderr.on('data', (d) => { stderr = (stderr + d.toString()).slice(-3000); });
  const cdp = new PipeCDP(proc);

  proc.once('exit', (code, signal) => {
    for (const { reject } of cdp.pending.values()) {
      reject(new Error(`Chrome exited early (code=${code}, signal=${signal}): ${stderr.trim()}`));
    }
    cdp.pending.clear();
  });

  // Verify CDP pipe handshake
  await cdp.send('Browser.getVersion');
  return { proc, cdp, getStderr: () => stderr };
}

async function openSceneTab(cdp, sceneHref) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  }, sessionId);

  let pageError = null;
  cdp.on('Runtime.exceptionThrown', (params) => {
    const text = params?.exceptionDetails?.exception?.description || params?.exceptionDetails?.text || 'Page exception';
    pageError ??= new Error(text);
    console.error('[page exception]', text);
  }, sessionId);

  const loadDone = new Promise((resolve) => {
    cdp.on('Page.loadEventFired', resolve, sessionId);
  });
  await cdp.send('Page.navigate', { url: sceneHref }, sessionId);
  await loadDone;

  // Poll until window.animationReady === true
  for (let i = 0; i < 200; i++) {
    const res = await cdp.send('Runtime.evaluate', {
      expression: 'Boolean(window.animationReady)',
      returnByValue: true,
    }, sessionId);
    if (res?.result?.value === true) break;
    await new Promise((r) => setTimeout(r, 25));
  }
  if (pageError) throw pageError;

  return {
    sessionId,
    targetId,
    getError: () => pageError,
    async renderPng(tSec) {
      await cdp.send('Runtime.evaluate', {
        expression: `window.renderAt(${tSec.toFixed(6)}); true;`,
        returnByValue: true,
      }, sessionId);
      if (pageError) throw pageError;
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
      }, sessionId);
      return Buffer.from(data, 'base64');
    },
  };
}

async function main() {
  const sceneUrl = pathToFileURL(path.join(__dirname, 'scene', 'index.html'));
  sceneUrl.searchParams.set('capture', '1');

  const tmpProfile = await mkdtemp(path.join(os.tmpdir(), 'flora-chrome-'));
  const { proc, cdp } = await launchChrome(tmpProfile);

  try {
    if (isPreview) {
      const previewDir = path.join(__dirname, 'out', 'preview_frames');
      await mkdir(previewDir, { recursive: true });
      const tab = await openSceneTab(cdp, sceneUrl.href);
      const timestamps = [
        1.50, 2.20, 3.10, 4.90, 6.20, 7.20, 8.10, 8.60, 9.00,
        10.80, 11.75, 12.50, 13.30, 16.00, 17.30, 18.80, 19.60,
        22.30, 23.40, 24.60, 25.40, 26.50, 27.60, 28.80, 30.50, 32.50, 35.50,
      ];
      for (const ts of timestamps) {
        const buf = await tab.renderPng(ts);
        const file = path.join(previewDir, `t_${ts.toFixed(2).padStart(5, '0')}.png`);
        await writeFile(file, buf);
      }
      console.log(`Saved ${timestamps.length} preview keyframes to ${previewDir}`);
      return;
    }

    await mkdir(path.dirname(outPath), { recursive: true });
    const tempOut = outPath.replace(/\.mp4$/i, '.tmp.mp4');
    const hasAudio = existsSync(audioPath);

    const CONCURRENCY = 6;
    const tabs = [];
    for (let i = 0; i < CONCURRENCY; i++) {
      tabs.push(await openSceneTab(cdp, sceneUrl.href));
    }

    console.log(`Rendering ${TOTAL_FRAMES} frames (${WIDTH}x${HEIGHT} @ ${FPS}fps, ${DURATION}s, ${CONCURRENCY} workers)${hasAudio ? ' with original audio' : ' (silent)'}...`);
    const t0 = Date.now();

    const ffArgs = [
      '-y',
      '-hide_banner',
      '-loglevel', 'error',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-framerate', String(FPS),
      '-i', 'pipe:0',
      ...(hasAudio ? ['-i', audioPath, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'copy', '-shortest'] : ['-an']),
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-level', '4.2',
      '-pix_fmt', 'yuv420p',
      '-crf', '15',
      '-preset', 'medium',
      '-r', String(FPS),
      '-movflags', '+faststart',
      tempOut,
    ];

    const ffmpeg = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ffmpeg.stderr.on('data', (d) => { ffErr = (ffErr + d.toString()).slice(-4000); });
    const ffDone = new Promise((resolve, reject) => {
      ffmpeg.once('error', reject);
      ffmpeg.once('close', (code) => (code === 0 ? resolve() : reject(new Error(ffErr || `ffmpeg exited ${code}`))));
    });

    async function* generateFrames() {
      let emitted = 0;
      for (let base = 0; base < TOTAL_FRAMES; base += CONCURRENCY) {
        const count = Math.min(CONCURRENCY, TOTAL_FRAMES - base);
        const bufs = await Promise.all(
          Array.from({ length: count }, (_, i) => tabs[i].renderPng((base + i) / FPS))
        );
        for (const buf of bufs) {
          yield buf;
          emitted++;
          if (emitted % 120 === 0 || emitted === TOTAL_FRAMES) {
            const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
            console.log(`Frame ${emitted}/${TOTAL_FRAMES} (${((emitted / TOTAL_FRAMES) * 100).toFixed(0)}%) - ${elapsed}s`);
          }
        }
      }
    }

    try {
      await Promise.all([ffDone, pipeline(Readable.from(generateFrames()), ffmpeg.stdin)]);
    } catch (err) {
      ffmpeg.kill('SIGKILL');
      await ffDone.catch(() => {});
      await rm(tempOut, { force: true }).catch(() => {});
      throw err;
    }

    await rename(tempOut, outPath);
    console.log(`Done! Output saved to ${outPath} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } finally {
    try { await cdp.send('Browser.close'); } catch (_) {}
    proc.kill('SIGTERM');
    await rm(tmpProfile, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
