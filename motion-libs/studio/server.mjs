#!/usr/bin/env node
/**
 * Motion Studio Local Server
 *
 * Run:
 *   node "/Users/lcy/Desktop/AI 视频/motion-libs/studio/server.mjs"
 *
 * Serves:
 *   - Studio UI:   http://127.0.0.1:3457/motion-libs/studio/
 *   - Live Scenes: http://127.0.0.1:3457/项目/<project>/scene/index.html (Cache-Control: no-store)
 *   - API:
 *       GET  /api/studio/health
 *       GET  /api/studio/presets             (returns global PRESETS + every project's linkedLibs & sceneConfig)
 *       POST /api/studio/save                (appends one named preset, or accepts the legacy registry payload)
 *       POST /api/studio/player-media        (stores an image or video for a player preset)
 *       POST /api/studio/save-project-config (writes overrides straight into <project>/scene/config.js)
 *       POST /api/studio/bind-project        (updates active preset in <project>/scene/config.js or source)
 *       GET/PUT /api/studio/flora-adjustments (checks and saves Flora project settings)
 */
import http from 'node:http';
import vm from 'node:vm';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, readdir, stat, rename, rm } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MOTION_LIBS_DIR = path.resolve(__dirname, '..');
const AI_VIDEO_ROOT = path.resolve(MOTION_LIBS_DIR, '..');
const PROJECTS_DIR = path.join(AI_VIDEO_ROOT, '项目');
const PORT = Number(process.env.PORT || 3457);
const floraScene = path.join(PROJECTS_DIR, '复刻', 'flora-image-editor', 'scene');
const floraSettingsFile = path.join(floraScene, 'adjustments.js');
const require = createRequire(import.meta.url);
let floraWriteInProgress = false;

const LIB_FILES = {
  'fast-push-blur': path.join(MOTION_LIBS_DIR, 'fast-push-blur', 'fast-push-blur.js'),
  'directional-slide': path.join(MOTION_LIBS_DIR, 'directional-slide', 'directional-slide.js'),
  'Cursor-Motion-Library': path.join(MOTION_LIBS_DIR, 'Cursor-Motion-Library', 'lib', 'motion.js'),
  'player-presets': path.join(MOTION_LIBS_DIR, 'player-presets', 'player-presets.js'),
  'screen-moire': path.join(MOTION_LIBS_DIR, 'screen-moire', 'screen-moire.js'),
  'bg-presets': path.join(MOTION_LIBS_DIR, 'bg-presets', 'bg-presets.js'),
};

const LIB_LABELS = {
  'fast-push-blur': 'FastPushBlur · 推镜模糊',
  'directional-slide': 'DirectionalSlide · 同向位移动势',
  'Cursor-Motion-Library': 'CursorMotion · 光标动作',
  'screen-moire': 'ScreenMoire · 光学摩尔纹',
  'bg-presets': 'BgPresets · 背景预设',
  'player-presets': 'PlayerPresets · 播放器预设',
  'studio-grid-bg': 'StudioGridBg · 网格纸感',
  'tree-shadow': 'TreeShadow · 日光树影',
  'motion-core': 'MotionCore · 缓动核心',
  'preview-player': 'PreviewPlayer · 预览控制条',
};

const START_MARKER = '/* @STUDIO_PRESETS_START */';
const END_MARKER = '/* @STUDIO_PRESETS_END */';
const CFG_START = '/* @SCENE_CONFIG_START */';
const CFG_END = '/* @SCENE_CONFIG_END */';
const presetWrites = new Map();
const mediaDir = path.join(MOTION_LIBS_DIR, 'player-presets', 'media');
const mediaTypes = new Map([
  ['image/png', '.png'], ['image/jpeg', '.jpg'], ['image/webp', '.webp'],
  ['image/gif', '.gif'], ['image/avif', '.avif'], ['video/mp4', '.mp4'], ['video/webm', '.webm'],
]);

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
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  const raw = (await readBody(req, 1024 * 1024)).toString('utf8');
  try { return raw ? JSON.parse(raw) : {}; }
  catch { throw Object.assign(new Error('请求中的 JSON 无效。'), { status: 400 }); }
}

async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      req.resume();
      throw Object.assign(new Error('文件或设置超过大小上限。'), { status: 413 });
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

function sameOrigin(req) {
  return !req.headers.origin || req.headers.origin === `http://${req.headers.host}`;
}

async function saveFloraAdjustments(req, res) {
  if (!sameOrigin(req) || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    return sendJson(res, 403, { error: '请从 Flora 工作台保存。' });
  }

  let requestText = '';
  for await (const chunk of req) {
    requestText += chunk;
    if (requestText.length > 32768) return sendJson(res, 413, { error: '设置文件过大。' });
  }

  if (floraWriteInProgress) return sendJson(res, 503, { error: '另一个窗口正在保存，请稍后再试。' });
  floraWriteInProgress = true;
  let tempFile;
  try {
    const model = require(path.join(floraScene, 'adjustment-model.js'));
    let base;
    let next;
    try {
      const body = JSON.parse(requestText);
      base = model.normalize(body.base);
      next = model.normalize(body.next);
    } catch (error) {
      return sendJson(res, 400, { error: error.message });
    }
    const current = model.parse(await readFile(floraSettingsFile, 'utf8'));
    if (JSON.stringify(base) !== JSON.stringify(current)) return sendJson(res, 409, { current });
    tempFile = path.join(floraScene, `.adjustments-${randomUUID()}.tmp`);
    await writeFile(tempFile, model.serialize(next), { flag: 'wx' });
    await rename(tempFile, floraSettingsFile);
    return sendJson(res, 200, { ok: true });
  } finally {
    if (tempFile) await rm(tempFile, { force: true }).catch(() => {});
    floraWriteInProgress = false;
  }
}

async function extractMarkedJson(filePath, startM, endM) {
  const src = await readFile(filePath, 'utf8');
  const sIdx = src.indexOf(startM);
  const eIdx = src.indexOf(endM);
  if (sIdx === -1 || eIdx === -1 || eIdx <= sIdx) return null;
  const block = src.slice(sIdx + startM.length, eIdx);
  const eqIdx = block.indexOf('=');
  if (eqIdx === -1) return null;
  let jsonLike = block.slice(eqIdx + 1).trim();
  if (jsonLike.endsWith(';')) jsonLike = jsonLike.slice(0, -1).trim();
  return JSON.parse(jsonLike);
}

async function extractPresetsFromFile(filePath) {
  const data = await extractMarkedJson(filePath, START_MARKER, END_MARKER);
  if (!data) throw new Error(`Missing @STUDIO_PRESETS markers in ${path.basename(filePath)}`);
  return data;
}

function formatPresetsBlock(presetsObj) {
  const jsonLines = JSON.stringify(presetsObj, null, 2)
    .replaceAll(START_MARKER, '\\u002f' + START_MARKER.slice(1))
    .replaceAll(END_MARKER, '\\u002f' + END_MARKER.slice(1)).split('\n');
  const indented = jsonLines.map((line, i) => (i === 0 ? line : '  ' + line)).join('\n');
  return `${START_MARKER}\n  const PRESETS = ${indented};\n  ${END_MARKER}`;
}

async function writePresetsToFile(libId, presetsObj) {
  const filePath = LIB_FILES[libId];
  if (!filePath || !existsSync(filePath)) throw new Error(`Unknown library: ${libId}`);
  if (!presetsObj || typeof presetsObj !== 'object' || Array.isArray(presetsObj)) {
    throw new Error('Invalid presets payload');
  }

  const src = await readFile(filePath, 'utf8');
  const sIdx = src.indexOf(START_MARKER);
  const eIdx = src.indexOf(END_MARKER);
  if (sIdx === -1 || eIdx === -1 || eIdx <= sIdx) {
    throw new Error(`Missing @STUDIO_PRESETS markers in ${path.basename(filePath)}`);
  }

  const nextSrc = src.slice(0, sIdx) + formatPresetsBlock(presetsObj) + src.slice(eIdx + END_MARKER.length);
  new vm.Script(nextSrc, { filename: path.basename(filePath) });
  const temp = path.join(path.dirname(filePath), `.studio-${randomUUID()}.tmp`);
  try {
    await writeFile(temp, nextSrc, { encoding: 'utf8', flag: 'wx' });
    await rename(temp, filePath);
  } finally {
    await rm(temp, { force: true }).catch(() => {});
  }
  return filePath;
}

async function savePreset({ lib, key, preset, presets }) {
  if (!Object.hasOwn(LIB_FILES, lib)) throw Object.assign(new Error('未知动效库。'), { status: 400 });
  const task = (presetWrites.get(lib) ?? Promise.resolve()).catch(() => {}).then(async () => {
    if (presets) return { file: await writePresetsToFile(lib, presets) };
    if (!/^[A-Z][A-Z0-9_]{1,79}$/.test(key ?? '') || !preset || Array.isArray(preset) || typeof preset !== 'object') {
      throw Object.assign(new Error('预设格式不正确。'), { status: 400 });
    }
    const label = typeof preset.label === 'string' ? preset.label.trim() : '';
    const scenario = typeof preset.scenario === 'string' ? preset.scenario.trim() : '';
    if (!label || label.length > 60 || !scenario || scenario.length > 200) {
      throw Object.assign(new Error('请填写中文风格名与一句话适用场景。'), { status: 400 });
    }
    const current = await extractPresetsFromFile(LIB_FILES[lib]);
    const value = { ...preset, label, scenario };
    if (Object.hasOwn(current, key)) {
      if (JSON.stringify(current[key]) === JSON.stringify(value)) return { key, preset: value };
      throw Object.assign(new Error('这个预设标识已存在。'), { status: 409 });
    }
    const file = await writePresetsToFile(lib, { ...current, [key]: value });
    return { file, key, preset: value };
  });
  presetWrites.set(lib, task);
  try { return await task; }
  finally { if (presetWrites.get(lib) === task) presetWrites.delete(lib); }
}

async function savePlayerMedia(req, res) {
  const type = req.headers['content-type'];
  const ext = mediaTypes.get(type);
  if (!ext) return sendJson(res, 415, { error: '请选择 PNG、JPEG、WebP、GIF、AVIF、MP4 或 WebM。' });
  await mkdir(mediaDir, { recursive: true });
  const temp = path.join(mediaDir, `.studio-${randomUUID()}.tmp`);
  const hash = createHash('sha256');
  let size = 0;
  const digest = new Transform({
    transform(chunk, _encoding, done) {
      size += chunk.length;
      hash.update(chunk);
      done(null, chunk);
    },
  });
  try {
    await pipeline(req, digest, createWriteStream(temp, { flags: 'wx' }));
    if (!size) return sendJson(res, 400, { error: '媒体文件为空。' });
    const name = hash.digest('hex') + ext;
    const file = path.join(mediaDir, name);
    if (!existsSync(file)) await rename(temp, file);
    return sendJson(res, 200, { ok: true, asset: `./media/${name}`, type: type.split('/')[0] });
  } finally {
    await rm(temp, { force: true }).catch(() => {});
  }
}

function parseLinkedLibs(htmlSrc) {
  const libs = [];
  const seen = new Set();
  const re = /<script\s+[^>]*src=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(htmlSrc))) {
    const src = m[1];
    const libMatch = src.match(/motion-libs\/([^/]+)\/([^/]+)$/);
    if (libMatch) {
      const id = libMatch[1];
      if (!seen.has(id)) {
        seen.add(id);
        libs.push({
          id,
          src,
          label: LIB_LABELS[id] || id,
          editable: Boolean(LIB_FILES[id]),
        });
      }
    }
  }
  return libs;
}

async function discoverProjects() {
  const roots = await Promise.all([PROJECTS_DIR, AI_VIDEO_ROOT].map(async (root) => ({
    root,
    entries: await readdir(root, { withFileTypes: true }).catch(() => []),
  })));
  const candidates = roots.flatMap(({ root, entries }) => entries
    .filter((ent) => ent.isDirectory() && !ent.name.startsWith('.') && ent.name !== 'motion-libs')
    .map((ent) => ({ name: ent.name, dir: path.join(root, ent.name) })));
  const projects = [];
  const seen = new Set();
  for (const { name, dir } of candidates) {
    if (seen.has(name)) continue;
    const sceneDir = path.join(dir, 'scene');
    const htmlPath = path.join(sceneDir, 'index.html');
    if (!existsSync(htmlPath)) continue;
    seen.add(name);

    const motionPath = path.join(sceneDir, 'motion.js');
    const configPath = path.join(sceneDir, 'config.js');
    const htmlSrc = await readFile(htmlPath, 'utf8').catch(() => '');
    const linkedLibs = parseLinkedLibs(htmlSrc);

    let sceneConfig = null;
    if (existsSync(configPath)) {
      sceneConfig = await extractMarkedJson(configPath, CFG_START, CFG_END).catch(() => null);
    }

    const activePresets = {
      'bg-presets': sceneConfig?.['bg-presets']?.preset || null,
      'screen-moire': sceneConfig?.['screen-moire']?.preset || null,
      'fast-push-blur': sceneConfig?.['fast-push-blur']?.preset || null,
    };

    if (!sceneConfig) {
      const motionSrc = existsSync(motionPath) ? await readFile(motionPath, 'utf8').catch(() => '') : '';
      const bgMatch = htmlSrc.match(/BgPresets\.mount\(\s*['"]([^'"]+)['"]/);
      const moireMatch = htmlSrc.match(/ScreenMoire\.attach\([\s\S]*?preset:\s*['"]([^'"]+)['"]/);
      const pushMatch = motionSrc.match(/createFastPush\(\s*\{\s*preset:\s*['"]([^'"]+)['"]/);
      activePresets['bg-presets'] = bgMatch ? bgMatch[1] : null;
      activePresets['screen-moire'] = moireMatch ? moireMatch[1] : null;
      activePresets['fast-push-blur'] = pushMatch ? pushMatch[1] : null;
    }

    projects.push({
      name,
      url: '/' + path.relative(AI_VIDEO_ROOT, htmlPath).split(path.sep).map(encodeURIComponent).join('/'),
      htmlPath,
      motionPath: existsSync(motionPath) ? motionPath : null,
      configPath,
      hasConfig: Boolean(sceneConfig),
      linkedLibs,
      sceneConfig,
      activePresets,
    });
  }
  return projects;
}

async function writeProjectConfig(projectName, configObj) {
  const projects = await discoverProjects();
  const proj = projects.find((p) => p.name === projectName);
  if (!proj) throw new Error(`Project not found: ${projectName}`);
  if (!configObj || typeof configObj !== 'object' || Array.isArray(configObj)) {
    throw new Error('Invalid config object');
  }

  const block = `${CFG_START}\nwindow.SCENE_CONFIG = ${JSON.stringify(configObj, null, 2)};\n${CFG_END}`;
  let nextSrc;
  if (existsSync(proj.configPath)) {
    const src = await readFile(proj.configPath, 'utf8');
    const sIdx = src.indexOf(CFG_START);
    const eIdx = src.indexOf(CFG_END);
    if (sIdx !== -1 && eIdx !== -1 && eIdx > sIdx) {
      nextSrc = src.slice(0, sIdx) + block + src.slice(eIdx + CFG_END.length);
    } else {
      nextSrc = `${block}\n`;
    }
  } else {
    nextSrc = `/**\n * Scene Library Manifest & Local Parameter Overrides\n */\n${block}\n`;
  }

  new vm.Script(nextSrc, { filename: 'config.js' });
  await writeFile(proj.configPath, nextSrc, 'utf8');
  return proj.configPath;
}

async function bindPresetInProject(projectName, libId, presetKey) {
  const projects = await discoverProjects();
  const proj = projects.find((p) => p.name === projectName);
  if (!proj) throw new Error(`Project not found: ${projectName}`);

  if (proj.sceneConfig) {
    const cfg = JSON.parse(JSON.stringify(proj.sceneConfig));
    cfg[libId] = cfg[libId] || { preset: presetKey, overrides: {} };
    cfg[libId].preset = presetKey;
    const file = await writeProjectConfig(projectName, cfg);
    return { changed: true, file };
  }

  if (libId === 'fast-push-blur' && proj.motionPath) {
    const src = await readFile(proj.motionPath, 'utf8');
    const next = src.replace(/(createFastPush\(\s*\{\s*preset:\s*['"])([^'"]+)(['"])/, `$1${presetKey}$3`);
    if (next === src) return { changed: false, file: proj.motionPath };
    new vm.Script(next, { filename: 'motion.js' });
    await writeFile(proj.motionPath, next, 'utf8');
    return { changed: true, file: proj.motionPath };
  }
  throw new Error(`Project ${projectName} has no scene/config.js for ${libId}`);
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://127.0.0.1:${PORT}`);

    if (req.method === 'GET' && (reqUrl.pathname === '/' || reqUrl.pathname === '/motion-libs/studio')) {
      res.writeHead(302, { Location: '/motion-libs/studio/index.html' });
      res.end();
      return;
    }

    if (req.method === 'GET' && reqUrl.pathname === '/api/studio/health') {
      const projects = await discoverProjects();
      sendJson(res, 200, { ok: true, root: AI_VIDEO_ROOT, libs: Object.keys(LIB_FILES), projects });
      return;
    }

    if (req.method === 'GET' && reqUrl.pathname === '/api/studio/presets') {
      const data = {};
      for (const [libId, fp] of Object.entries(LIB_FILES)) {
        data[libId] = await extractPresetsFromFile(fp);
      }
      const projects = reqUrl.searchParams.get('scope') === 'libraries' ? [] : await discoverProjects();
      sendJson(res, 200, { ok: true, presets: data, projects });
      return;
    }

    if (reqUrl.pathname === '/api/studio/flora-adjustments') {
      if (req.method === 'GET') return sendJson(res, 200, { ok: true });
      if (req.method === 'PUT') return await saveFloraAdjustments(req, res);
    }

    if (req.method === 'POST' && reqUrl.pathname === '/api/studio/save') {
      if (!sameOrigin(req) || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
        return sendJson(res, 403, { error: '请从动效工作台保存。' });
      }
      const body = await readJsonBody(req);
      const saved = await savePreset(body);
      if (saved.file) console.log(`[studio] Saved global presets -> ${saved.file}`);
      sendJson(res, 200, { ok: true, lib: body.lib, ...saved, savedAt: new Date().toISOString() });
      return;
    }

    if (req.method === 'POST' && reqUrl.pathname === '/api/studio/player-media') {
      if (!sameOrigin(req)) return sendJson(res, 403, { error: '请从动效工作台上传。' });
      return await savePlayerMedia(req, res);
    }

    if (req.method === 'POST' && reqUrl.pathname === '/api/studio/save-project-config') {
      const body = await readJsonBody(req);
      const savedFile = await writeProjectConfig(body.project, body.config);
      console.log(`[studio] Saved project overrides -> ${savedFile}`);
      sendJson(res, 200, { ok: true, project: body.project, file: savedFile, savedAt: new Date().toISOString() });
      return;
    }

    if (req.method === 'POST' && reqUrl.pathname === '/api/studio/bind-project') {
      const body = await readJsonBody(req);
      const result = await bindPresetInProject(body.project, body.lib, body.presetKey);
      sendJson(res, 200, { ok: true, ...result });
      return;
    }

    let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
    if (relPath.endsWith('/')) relPath += 'index.html';
    const filePath = path.resolve(AI_VIDEO_ROOT, relPath);
    const relative = path.relative(AI_VIDEO_ROOT, filePath);
    if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) {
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
    if (['.mp4', '.webm'].includes(ext)) {
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      const start = range ? (range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]))) : 0;
      const end = range?.[1] && range[2] ? Math.min(st.size - 1, Number(range[2])) : st.size - 1;
      if (start > end || (req.headers.range && !range)) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end();
        return;
      }
      res.writeHead(range ? 206 : 200, {
        'Content-Type': MIME[ext], 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes',
        ...(range ? { 'Content-Range': `bytes ${start}-${end}/${st.size}` } : {}),
      });
      const stream = createReadStream(filePath, { start, end });
      stream.on('error', (error) => res.destroy(error));
      res.on('close', () => stream.destroy());
      stream.pipe(res);
      return;
    }
    const buf = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(buf);
  } catch (err) {
    if (!err.status) console.error('[studio error]', err);
    sendJson(res, err.status || 500, { ok: false, error: err.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  ✦ Motion Studio running at: http://127.0.0.1:${PORT}/motion-libs/studio/`);
  console.log(`  ✦ Linked scene preview:     http://127.0.0.1:${PORT}/项目/gemini-neon-promo/scene/index.html\n`);
});
