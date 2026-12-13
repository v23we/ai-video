import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { delimiter, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { pipeline } from 'node:stream/promises';
import { openBrowser } from '../../../motion-libs/exporter/chromium.mjs';
import { serve, root } from '../Preview/server.mjs';
import { composition as c } from '../Composition/settings.js';
import { totalFrames } from '../Timeline/blocks.js';

function ffmpeg() {
  if (process.env.FFMPEG_BIN) return process.env.FFMPEG_BIN;
  if (process.platform === 'win32') {
    const paths = (process.env.PATH || '').split(delimiter);
    if (process.env.APPDATA) paths.push(join(process.env.APPDATA, 'Eagle/Plugins/ffmpeg-win-x64'));
    for (const dir of paths) {
      const exe = join(dir, 'ffmpeg.exe');
      if (dir && existsSync(exe)) return exe;
    }
  }
  return 'ffmpeg';
}

async function encode(images, output, audio, first, count) {
  const sound = audio ? [
    '-ss', String(first / c.fps), '-i', resolve(audio), '-map', '0:v', '-map', '1:a:0',
    '-af', 'asetpts=PTS-STARTPTS,apad,atrim=duration=' + count / c.fps, '-c:a', 'aac',
  ] : ['-an'];
  const proc = spawn(ffmpeg(), [
    '-n', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(c.fps),
    '-i', 'pipe:0', ...sound, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', output,
  ], { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] });
  const done = new Promise((ok, fail) => {
    proc.once('error', fail);
    proc.once('close', code => code === 0 ? ok() : fail(Error('FFmpeg 退出码 ' + code)));
  });
  try {
    await Promise.all([done, pipeline(images, proc.stdin)]);
  } catch (error) {
    proc.kill();
    throw error.code === 'ENOENT' ? Error('找不到 FFmpeg，请设置 FFMPEG_BIN') : error;
  }
}

const { values: args } = parseArgs({ options: Object.fromEntries(
  ['from','to','at','frames','out','audio','settings'].map(key => [key, { type: 'string' }])
) });
const settings=args.settings?resolve(args.settings):join(root,'Tune/overrides.json');
const duration=totalFrames(JSON.parse(await readFile(settings,'utf8')))/c.fps;
const from = Number(args.from ?? 0), to = Number(args.to ?? duration);
const single = args.at !== undefined;
const time = Number(args.at);
const first = Math.ceil(from * c.fps - 1e-8), end = Math.ceil(to * c.fps - 1e-8);
if (single && (args.from || args.to || args.frames || args.audio || !(time >= 0 && time < duration))) {
  throw Error('--at 只接受合成范围内的单一时间，可配合 --out 保存 PNG');
}
if (!(from >= 0 && to <= duration && first < end)) throw Error('时间范围内没有有效帧');
if (args.frames && (args.audio || args.out)) throw Error('--frames 请单独指定目录');
const output = resolve(args.frames || args.out || join(root, single ? 'out/frame.png' : 'out/film.mp4'));
if (!args.frames && !output.endsWith(single ? '.png' : '.mp4')) throw Error('输出扩展名不匹配');
if (existsSync(output)) throw Error('输出已存在，请另选路径 ' + output);
await mkdir(dirname(output), { recursive: true });

const server = await serve({settings});
let browser;
try {
  browser = await openBrowser();
  const scene = await browser.openScene(server.origin + '/?capture', c);
  async function* images() {
    for (let frame = first; frame < end; frame++) {
      const t = frame / c.fps;
      const png = await scene.frame(t);
      if (args.frames) {
        const stem = join(output, 'f_' + String(frame).padStart(6, '0'));
        await writeFile(stem + '.png', png, { flag: 'wx' });
        await writeFile(stem + '.json', JSON.stringify(await scene.inspect(t)), { flag: 'wx' });
      }
      if ((frame-first+1) % 30 === 0 || frame === end-1) console.log(frame-first+1, '/', end-first);
      yield png;
    }
  }
  if (single) await writeFile(output, await scene.frame(time), { flag: 'wx' });
  else if (args.frames) {
    await mkdir(output);
    for await (const _ of images()) { /* PNG + camera metadata only */ }
  } else await encode(images(), output, args.audio, first, end - first);
  console.log(output);
} finally {
  server.close();
  await browser?.close();
}
