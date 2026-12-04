#!/usr/bin/env node
/**
 * Local Preview & Native 1080x1920 Direct-to-Directory Screenshot Server
 *
 * Run from ANY video project directory (e.g. inside gemini-neon-promo):
 *   node ../../motion-libs/preview-player/dev-server.mjs
 *
 * Opens a fast local HTTP server (default port 3456) serving the parent AI 视频 root
 * so `../../../motion-libs/...` resolves cleanly, and exposes POST /api/screenshot which
 * keeps a warm headless Chrome page ready to save crisp native 1080x1920 PNG screenshots
 * directly into the current working directory (`process.cwd()`) in ~0.25s with zero popups!
 */
import http from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from '/Users/lcy/Desktop/AI 视频/Shouzhuo-Video-Projects/01-split-desktop/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AI_VIDEO_ROOT = path.resolve(__dirname, '..', '..');
const SAVE_DIR = process.cwd();
const PORT = Number(process.env.PORT || 3456);
const WIDTH = Number(process.env.STAGE_WIDTH || 1080);
const HEIGHT = Number(process.env.STAGE_HEIGHT || 1920);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
};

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

let browser = null;
let warmPage = null;
let warmUrl = '';

async function ensureWarmPage(targetUrl) {
  if (!browser) {
    browser = await puppeteer.launch({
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
  }
  if (!warmPage || warmPage.isClosed()) {
    warmPage = await browser.newPage();
    await warmPage.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
    warmUrl = '';
  }
  if (warmUrl !== targetUrl) {
    await warmPage.goto(targetUrl, { waitUntil: 'load' });
    await warmPage.waitForFunction(() => Boolean(window.animationReady || window.renderAt), { timeout: 10000 }).catch(() => {});
    warmUrl = targetUrl;
  }
  return warmPage;
}

async function readJsonBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://127.0.0.1:${PORT}`);

    if (req.method === 'GET' && reqUrl.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, screenshotReady: true, saveDir: SAVE_DIR }));
      return;
    }

    if (req.method === 'POST' && reqUrl.pathname === '/api/screenshot') {
      const body = await readJsonBody(req);
      const t = Number(body.t || 0);
      const rawName = String(body.filename || `frame_${t.toFixed(2).replace('.', '_')}s.png`);
      const safeName = path.basename(rawName).replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5]/g, '_');
      const pagePath = decodeURIComponent(body.pagePath || '');
      const localHtml = path.resolve(AI_VIDEO_ROOT, pagePath.replace(/^\/+/, ''));
      if (!localHtml.startsWith(AI_VIDEO_ROOT) || !existsSync(localHtml)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: '无效的场景页面路径' }));
        return;
      }

      const fileUrl = pathToFileURL(localHtml);
      fileUrl.searchParams.set('capture', '1');
      const page = await ensureWarmPage(fileUrl.href);
      await page.evaluate((sec) => {
        if (typeof window.renderAt === 'function') window.renderAt(sec);
      }, t);
      const pngBuf = await page.screenshot({ type: 'png' });
      const outFile = path.join(SAVE_DIR, safeName);
      await writeFile(outFile, pngBuf);

      console.log(`[screenshot] Saved ${outFile} (t=${t.toFixed(2)}s, ${WIDTH}x${HEIGHT})`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, filename: safeName, savedPath: outFile }));
      return;
    }

    // Static file serving rooted at AI 视频/
    const relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
    const filePath = path.resolve(AI_VIDEO_ROOT, relPath);
    if (!filePath.startsWith(AI_VIDEO_ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    const st = await stat(filePath).catch(() => null);
    if (!st || !st.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const buf = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(buf);
  } catch (err) {
    console.error('[server error]', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: err.message }));
  }
});

const defaultRel = path.relative(AI_VIDEO_ROOT, path.join(SAVE_DIR, 'scene', 'index.html'));
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}/`);
  if (existsSync(path.join(SAVE_DIR, 'scene', 'index.html'))) {
    console.log(`Open scene: http://127.0.0.1:${PORT}/${encodeURI(defaultRel)}`);
  }
  console.log(`Screenshots will be saved directly into: ${SAVE_DIR}`);
});

async function shutdown() {
  if (browser) await browser.close().catch(() => {});
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
