import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from '/Users/lcy/Desktop/AI 视频/Shouzhuo-Video-Projects/01-split-desktop/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 60;
const DURATION = 15.0;
const TOTAL_FRAMES = Math.round(DURATION * FPS); // 900 frames

const args = process.argv.slice(2);
const isPreview = args.includes('--preview');
const audioIdx = args.indexOf('--audio');
const audioPath = audioIdx >= 0 ? args[audioIdx + 1] : path.join(__dirname, 'audio', 'soundtrack.wav');
const outIdx = args.indexOf('--out');
const outPath = outIdx >= 0 ? args[outIdx + 1] : path.join(__dirname, 'out', 'gemini-neon-promo-9x16.mp4');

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

async function main() {
  const sceneUrl = pathToFileURL(path.join(__dirname, 'scene', 'index.html'));
  sceneUrl.searchParams.set('capture', '1');

  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    pipe: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      '--font-render-hinting=none',
    ],
  });

  try {
    const page = await browser.newPage();
    let pageError = null;
    page.on('pageerror', (err) => { pageError ??= err; });
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error('[page error]', msg.text());
    });

    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
    await page.goto(sceneUrl.href, { waitUntil: 'load' });
    await page.waitForFunction(() => Boolean(window.animationReady));
    if (pageError) throw pageError;

    if (isPreview) {
      const previewDir = path.join(__dirname, 'out', 'preview_frames');
      await mkdir(previewDir, { recursive: true });
      const timestamps = [
        0.75, 2.10, 3.20, 3.80,
        4.60, 5.05, 5.90, 6.85,
        7.65, 8.75, 10.10, 11.30,
        12.15, 12.90, 13.68, 14.80,
      ];
      for (const ts of timestamps) {
        await page.evaluate((t) => window.renderAt(t), ts);
        if (pageError) throw pageError;
        const buf = await page.screenshot({ type: 'png' });
        const file = path.join(previewDir, `t_${ts.toFixed(2).replace('.', '_')}s.png`);
        await writeFile(file, buf);
        console.log('Saved preview:', file);
      }
      return;
    }

    await mkdir(path.dirname(outPath), { recursive: true });
    const tempOut = outPath.replace(/\.mp4$/i, '.tmp.mp4');
    const hasAudio = existsSync(audioPath);
    const CONCURRENCY = 6;
    const pages = [page];
    for (let i = 1; i < CONCURRENCY; i++) {
      const p = await browser.newPage();
      p.on('pageerror', (err) => { pageError ??= err; });
      p.on('console', (msg) => {
        if (msg.type() === 'error') console.error('[page error]', msg.text());
      });
      await p.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
      await p.goto(sceneUrl.href, { waitUntil: 'load' });
      await p.waitForFunction(() => Boolean(window.animationReady));
      pages.push(p);
    }
    console.log(`Rendering ${TOTAL_FRAMES} frames (${WIDTH}x${HEIGHT} @ ${FPS}fps, ${DURATION}s, ${CONCURRENCY} workers)${hasAudio ? ' with audio' : ' (silent)'}...`);
    const t0 = Date.now();

    const ffArgs = [
      '-y',
      '-hide_banner',
      '-loglevel', 'error',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-framerate', String(FPS),
      '-i', 'pipe:0',
      ...(hasAudio ? ['-i', audioPath, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '256k', '-shortest'] : ['-an']),
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-level', '4.2',
      '-pix_fmt', 'yuv420p',
      '-crf', '16',
      '-preset', 'medium',
      '-r', String(FPS),
      '-movflags', '+faststart',
      tempOut,
    ];

    const ffmpeg = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    ffmpeg.stderr.on('data', (d) => { stderr = (stderr + d.toString()).slice(-4000); });
    const ffDone = new Promise((resolve, reject) => {
      ffmpeg.once('error', reject);
      ffmpeg.once('close', (code) => (code === 0 ? resolve() : reject(new Error(stderr || `ffmpeg exited ${code}`))));
    });

    async function* generateFrames() {
      let emitted = 0;
      for (let base = 0; base < TOTAL_FRAMES; base += CONCURRENCY) {
        if (pageError) throw pageError;
        const count = Math.min(CONCURRENCY, TOTAL_FRAMES - base);
        const bufs = await Promise.all(Array.from({ length: count }, async (_, i) => {
          const f = base + i;
          const p = pages[i];
          await p.evaluate((sec) => window.renderAt(sec), f / FPS);
          return p.screenshot({ type: 'png' });
        }));
        if (pageError) throw pageError;
        for (const buf of bufs) {
          yield buf;
          emitted++;
          if (emitted % 90 === 0 || emitted === TOTAL_FRAMES) {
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
    const proc = browser.process();
    try {
      await browser.close();
    } finally {
      proc?.stdout?.destroy();
      proc?.stderr?.destroy();
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
