#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { serveWorkspaceFile } from '../studio/static-files.mjs';
import BeatSheet from '../preview-player/beat-sheet.js';
import formats from './formats.js';
import { openBrowser } from './chromium.mjs';
import MotionProject from '../director/project.js';
import { readProject } from '../director/project-files.mjs';

const workspace = fileURLToPath(new URL('../../', import.meta.url));
const options = {
  from: { type: 'string' }, to: { type: 'string' }, fps: { type: 'string' },
  shot: { type: 'string' },
  audit: { type: 'boolean' },
  aspect: { type: 'string' }, audio: { type: 'string' }, out: { type: 'string' },
  mute: { type: 'boolean' }, preview: { type: 'boolean' }, help: { type: 'boolean' },
};
const usage = `node motion-libs/exporter/render.mjs <项目目录> [--shot ID | [--from 秒] [--to 秒]]
  [--aspect 16:9|9:16|3:4] [--fps 30|60] [--mute | --audio 文件] [--out 文件.mp4]
使用 --audit 检查标准项目的关键帧构图，默认检查三种画幅。
依赖 Node.js 22+、Chrome/Chromium 和 FFmpeg。可用 CHROME_BIN / FFMPEG_BIN 指定程序。`;

function number(value, label) {
  const n = Number(value);
  if (!String(value).trim() || !Number.isFinite(n)) throw new Error(label + ' 需要有效数字。');
  return n;
}

async function sceneServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    serveWorkspaceFile(workspace, url.pathname, req, res).catch(error => res.destroy(error));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}

async function encode(frames, { output, fps, audio, volume, from, length, resize, crf }) {
  await mkdir(path.dirname(output), { recursive: true });
  const temp = path.join(path.dirname(output), `.render-${randomUUID()}.mp4`);
  const audioArgs = audio ? [
    '-ss', String(from), '-i', audio, '-map', '0:v:0', '-map', '1:a:0',
    '-af', `volume=${volume},apad`, '-c:a', 'aac', '-b:a', '256k',
  ] : ['-an'];
  const fit = resize ? ['-vf',
    `scale=${resize.width}:${resize.height}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${resize.width}:${resize.height}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
  ] : [];
  const ffmpeg = spawn(process.env.FFMPEG_BIN || 'ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(fps), '-i', 'pipe:0',
    ...audioArgs, ...fit, '-t', String(length), '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
    '-preset', 'fast', '-crf', String(crf), '-movflags', '+faststart', temp,
  ], { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true });
  let stderr = '';
  ffmpeg.stderr.on('data', data => { stderr = (stderr + data).slice(-4000); });
  const done = new Promise((resolve, reject) => {
    ffmpeg.once('error', error => reject(error.code === 'ENOENT'
      ? new Error('找不到 FFmpeg。请将它加入 PATH 或设置 FFMPEG_BIN。') : error));
    ffmpeg.once('close', code => code === 0 ? resolve() : reject(new Error(stderr.trim() || 'FFmpeg 退出：' + code)));
  });
  try {
    await Promise.all([done, pipeline(Readable.from(frames), ffmpeg.stdin)]);
    await rename(temp, output);
  } catch (error) {
    if (error.code === 'EPIPE') await done;
    throw error;
  } finally {
    ffmpeg.kill();
    await done.catch(() => {});
    await rm(temp, { force: true }).catch(() => {});
  }
}

export async function renderProject(directory, args, legacy) {
  const { values: flags } = parseArgs({ args, options });
  if (flags.help) { console.log(usage); return; }
  if (flags.mute && flags.audio) throw new Error('请在 --mute 和 --audio 之间任选其一。');
  if (flags.audit && (legacy || flags.preview || flags.out || flags.mute || flags.audio)) {
    throw new Error('--audit 用于标准项目的关键帧检查，不接受导出文件和音轨参数。');
  }
  if (flags.shot && (legacy || flags.from !== undefined || flags.to !== undefined)) {
    throw new Error('--shot 用于带镜头 ID 的标准项目，并单独指定导出范围。');
  }
  if (flags.preview && !legacy?.timestamps) throw new Error('局部试导出使用 --from 和 --to。');
  const projectRoot = path.resolve(directory);
  const project = legacy || JSON.parse(await readFile(path.join(projectRoot, 'project.json'), 'utf8'));
  const beatsPath = project.beats && path.resolve(projectRoot, project.beats);
  const beats = beatsPath && BeatSheet.parse(JSON.parse(await readFile(beatsPath, 'utf8')));
  const duration = beats?.duration ?? project.duration;
  const aspect = flags.aspect ?? project.aspect;
  if (!Object.hasOwn(formats, aspect)) throw new Error('支持的画幅为 16:9、9:16、3:4。');
  const size = formats[aspect];
  const sceneSize = legacy ? formats[project.aspect] : size;
  const fps = number(flags.fps ?? project.fps, '--fps');
  let window, audited;
  if (!legacy && (flags.shot || project.locks || flags.audit)) {
    const directed = await readProject(projectRoot, project);
    await MotionProject.checkLocks(directed.compiled, directed.locks);
    if (flags.shot) window = MotionProject.windowFor(directed.compiled, flags.shot);
    if (flags.audit) audited = directed.compiled;
  }
  const from = number(window?.from ?? flags.from ?? 0, '--from');
  const to = number(window?.to ?? flags.to ?? duration, '--to');
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) throw new Error('--fps 需要 1–120 的整数。');
  if (from < 0 || to <= from || to > duration) throw new Error(`片段范围应满足 0 ≤ from < to ≤ ${duration}。`);
  const name = flags.shot ? 'shot-' + encodeURIComponent(flags.shot) + '.mp4' : project.output || 'video.mp4';
  const output = flags.out ? path.resolve(flags.out) : path.resolve(projectRoot, 'out', name);
  if (path.extname(output).toLowerCase() !== '.mp4') throw new Error('输出文件名需要 .mp4 扩展名。');
  const soundtrack = beats?.soundtrack;
  const audio = flags.mute ? null : flags.audio ? path.resolve(flags.audio)
    : soundtrack ? path.resolve(path.dirname(beatsPath), soundtrack.file)
    : project.audio && existsSync(path.resolve(projectRoot, project.audio)) ? path.resolve(projectRoot, project.audio) : null;
  if (audio && !flags.preview && !(await stat(audio).catch(() => null))?.isFile()) throw new Error('配乐文件不存在：' + audio);
  const volume = flags.audio ? 1 : soundtrack?.volume ?? 1;
  const entry = path.resolve(projectRoot, project.entry);
  const relativeEntry = path.relative(workspace, entry);
  if (path.isAbsolute(relativeEntry) || relativeEntry === '..' || relativeEntry.startsWith('..' + path.sep)) {
    throw new Error('项目需要放在此 motion-libs 的仓库内。');
  }
  if (!(await stat(entry).catch(() => null))?.isFile()) throw new Error('预览入口不存在：' + entry);
  const serving = await sceneServer();
  let browser;
  try {
    const address = new URL(relativeEntry.split(path.sep).map(encodeURIComponent).join('/'), serving.origin);
    address.searchParams.set('capture', '1');
    browser = await openBrowser();
    if (audited) {
      const cueTimes = audited.timeline.flatMap(item => [item.time, (item.time + item.endTime) / 2, item.endTime]);
      const shotTimes = audited.windows.flatMap(({ from: start, to: end }) =>
        [start, start + (end - start) * 0.25, (start + end) * 0.5, start + (end - start) * 0.75, end - 1 / fps]);
      const frameIndexes = [...new Set([0, Math.max(0, Math.ceil((to - from) * fps - 1e-7) - 1),
        ...[...cueTimes, ...shotTimes].filter(t => t >= from && t < to).map(t => Math.floor((t - from) * fps + 1e-7)),
      ])].sort((a, b) => a - b);
      let issueCount = 0;
      for (const format of flags.aspect ? [aspect] : Object.keys(formats)) {
        address.searchParams.set('aspect', format);
        const tab = await browser.openScene(address.href, formats[format]);
        for (const frameIndex of frameIndexes) {
          const seconds = from + frameIndex / fps;
          const issues = await tab.inspect(seconds);
          issueCount += issues.length;
          for (const issue of issues) console.error(`${format} · ${seconds.toFixed(3)} 秒 · ${issue}`);
        }
        console.log(`${format} 已检查 ${frameIndexes.length} 帧`);
      }
      if (issueCount) throw new Error(`构图检查发现 ${issueCount} 项，请查看对应帧。`);
      console.log('动作依赖、镜头锁及抽样构图检查通过。');
      return;
    }
    if (!legacy) address.searchParams.set('aspect', aspect);
    const first = await browser.openScene(address.href, sceneSize);
    if (flags.preview) {
      const dir = path.join(projectRoot, 'out', 'preview_frames');
      await mkdir(dir, { recursive: true });
      for (const time of project.timestamps) {
        await writeFile(path.join(dir, project.frameName(time)), await first.frame(time));
      }
      console.log(`已保存 ${project.timestamps.length} 张预览关键帧到 ${dir}`);
      return;
    }

    const count = Math.max(1, Math.ceil((to - from) * fps - 1e-7));
    const tabs = [first];
    if (count > 1) tabs.push(await browser.openScene(address.href, sceneSize));
    console.log(`导出 ${from}–${to}s · ${size.width}×${size.height} · ${fps} fps · ${audio ? '配乐' : '无声'}`);
    async function* frames() {
      for (let base = 0; base < count; base += tabs.length) {
        const batch = tabs.slice(0, count - base);
        yield* await Promise.all(batch.map((tab, index) => tab.frame(from + (base + index) / fps)));
        if ((base + batch.length) % 60 === 0 || base + batch.length === count) {
          console.log(`帧 ${base + batch.length}/${count}`);
        }
      }
    }
    await encode(frames(), {
      output, fps, audio, volume, from, length: count / fps,
      resize: legacy && aspect !== project.aspect ? size : null, crf: project.crf ?? 16,
    });
    console.log('已导出 ' + output);
  } finally {
    try { await browser?.close(); }
    finally { await serving.close(); }
  }
}

export function reportRenderError(error) {
  console.error(error.message);
  process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [directory, ...args] = process.argv.slice(2);
  if (!directory || directory === '--help') console.log(usage);
  else await renderProject(directory, args).catch(reportRenderError);
}
