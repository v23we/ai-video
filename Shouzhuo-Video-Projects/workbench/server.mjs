import http from 'node:http';
import { createReadStream, createWriteStream, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { mkdir, realpath, stat, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const staging = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'motion-workbench-')));
const imports = new Map();
const maxProjectBytes = 256 * 1024 ** 2;
const types = {
  html: 'text/html', htm: 'text/html', js: 'application/javascript', mjs: 'application/javascript',
  css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg',
  jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', ogg: 'audio/ogg', m4a: 'audio/mp4',
  wav: 'audio/wav', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', wasm: 'application/wasm'
};

const within = (base, file) => file.startsWith(path.resolve(base) + path.sep);
const cleanParts = pathname => pathname.split('/').filter(Boolean).map(decodeURIComponent);
const validParts = parts => parts.length && parts.every(p => !p.startsWith('.') && !/[\\/\0]/.test(p));

async function sendFile(req, res, base, parts, imported) {
  let file = path.resolve(base, ...parts);
  if (!within(base, file)) return res.writeHead(404).end();
  if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
  file = await realpath(file);
  if (!within(base, file)) return res.writeHead(404).end();
  const info = await stat(file);
  if (!info.isFile()) return res.writeHead(404).end();

  const ext = path.extname(file).slice(1).toLowerCase();
  const headers = {
    'Content-Type': (types[ext] ?? 'application/octet-stream') +
      (['html', 'htm', 'js', 'mjs', 'css', 'json', 'svg'].includes(ext) ? '; charset=utf-8' : ''),
    'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff'
  };
  if (imported) {
    // Imported projects use an opaque sandbox origin. Fonts and modules need CORS.
    headers['Access-Control-Allow-Origin'] = '*';
    if (['html', 'htm'].includes(ext)) headers['Content-Security-Policy'] = 'sandbox allow-scripts';
  }
  let start = 0;
  let end = info.size - 1;
  if (req.headers.range) {
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (!range || (!range[1] && !range[2])) {
      return res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
    }
    start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
    if (range[1] && range[2]) end = Math.min(end, Number(range[2]));
    if (start > end) return res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
    headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
  }
  headers['Content-Length'] = Math.max(0, end - start + 1);
  res.writeHead(req.headers.range ? 206 : 200, headers);
  if (req.method === 'HEAD' || !info.size) return res.end();
  await pipeline(createReadStream(file, { start, end }), res);
}

async function importFiles(req, res, [id, ...parts]) {
  const origin = `http://${req.headers.host}`;
  if (req.headers.origin !== origin || req.headers['x-motion-import'] !== '1' ||
      !/^((localhost)|(127\.0\.0\.1)):\d+$/.test(req.headers.host)) {
    return res.writeHead(403).end();
  }
  if (req.method === 'POST' && !id) {
    if (imports.size >= 12) return res.writeHead(429).end('已达到本次会话的 12 个导入项目上限。');
    const key = randomUUID();
    imports.set(key, { bytes: 0, files: new Set() });
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ id: key }));
  }
  const project = imports.get(id);
  if (!project) return res.writeHead(404).end();
  const dir = path.join(staging, id);
  if (req.method === 'DELETE' && !parts.length) {
    imports.delete(id);
    await rm(dir, { recursive: true, force: true });
    return res.writeHead(204).end();
  }
  const size = Number(req.headers['content-length']);
  if (req.method !== 'PUT' || !validParts(parts) || !Number.isSafeInteger(size) || size < 0) return res.writeHead(400).end();
  const file = path.resolve(dir, ...parts);
  if (!within(dir, file) || project.files.has(file)) return res.writeHead(409).end();
  if (project.bytes + size > maxProjectBytes || project.files.size >= 3000) return res.writeHead(413).end();
  project.files.add(file);
  project.bytes += size;
  try {
    await mkdir(path.dirname(file), { recursive: true });
    let received = 0;
    const limit = new Transform({
      transform(chunk, encoding, callback) {
        received += chunk.length;
        callback(received <= size ? null : new Error('Upload exceeds declared size'), chunk);
      }
    });
    await pipeline(req, limit, createWriteStream(file, { flags: 'wx' }));
    res.writeHead(204).end();
  } catch (error) {
    project.files.delete(file);
    project.bytes -= size;
    await rm(file, { force: true }).catch(() => {});
    throw error;
  }
}

export async function handleRequest(req, res) {
  try {
    const pathname = (req.url ?? '/').split('?')[0];
    const parts = cleanParts(pathname);
    if (parts[0] === 'api' && parts[1] === 'import') return await importFiles(req, res, parts.slice(2));
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    if (pathname === '/' || pathname === '/workbench') return res.writeHead(302, { Location: '/workbench/' }).end();
    if (!validParts(parts)) return res.writeHead(404).end();
    if (parts[0] === 'imports') {
      const [, id, ...files] = parts;
      if (!imports.has(id) || !files.length) return res.writeHead(404).end();
      return await sendFile(req, res, path.join(staging, id), files, true);
    }
    await sendFile(req, res, root, parts, false);
  } catch (error) {
    if (!res.headersSent && !res.destroyed) {
      res.writeHead(['ENOENT', 'ENOTDIR'].includes(error.code) ? 404 : error instanceof URIError ? 400 : 500).end();
    }
  }
}

process.on('exit', () => rmSync(staging, { recursive: true, force: true }));
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = http.createServer(handleRequest);
  let port = Number(process.env.MOTION_STUDIO_PORT || 3000);
  server.on('error', error => {
    if (error.code !== 'EADDRINUSE' || process.env.MOTION_STUDIO_PORT) throw error;
    server.listen(++port, '127.0.0.1');
  });
  server.on('listening', () => {
    console.log(`动画工作台已启动 → http://127.0.0.1:${server.address().port}/workbench/`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0));
  server.listen(port, '127.0.0.1');
}
