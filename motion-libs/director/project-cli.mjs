import { parseArgs } from 'node:util';
import { replaceFile } from '../studio/preset-catalog.mjs';
import MotionProject from './project.js';
import { readJson, readProject } from './project-files.mjs';

const usage = `node motion-libs/director/project-cli.mjs check|list <项目目录>
node motion-libs/director/project-cli.mjs lock|unlock <项目目录> --shot ID
node motion-libs/director/project-cli.mjs edit <项目目录> --shot ID (--script 文件 | --content 文件) [--write]`;

async function run() {
  const { values: flags, positionals: [command, directory, ...extra] } = parseArgs({
    options: {
      shot: { type: 'string' }, script: { type: 'string' }, content: { type: 'string' },
      write: { type: 'boolean' }, help: { type: 'boolean' },
    },
    allowPositionals: true,
  });
  if (flags.help || !command) { console.log(usage); return; }
  if (extra.length || !directory || !['check', 'list', 'edit', 'lock', 'unlock'].includes(command)) throw new Error(usage);
  const current = await readProject(directory);
  const { compiled, locks, files } = current;
  if (['check', 'list'].includes(command)) {
    await MotionProject.checkLocks(compiled, locks);
    for (const { id, from, to } of compiled.windows) {
      console.log(`${id ?? '（无 ID）'}  ${from.toFixed(3)}–${to.toFixed(3)} 秒${id && Object.hasOwn(locks.shots, id) ? '  已锁定' : ''}`);
    }
    if (command === 'check') console.log('动作依赖、卡点及镜头锁检查通过。');
    return;
  }
  const id = flags.shot;
  MotionProject.windowFor(compiled, id);
  if (command === 'lock' || command === 'unlock') {
    if (!files.locks) throw new Error('请在 project.json 配置 locks 文件。');
    if (command === 'lock') {
      await MotionProject.checkLocks(compiled, locks);
      const digest = await MotionProject.fingerprint(compiled, id);
      Object.defineProperty(locks.shots, id, { value: digest, enumerable: true, configurable: true });
    } else {
      delete locks.shots[id];
    }
    await replaceFile(files.locks, JSON.stringify(locks, null, 2) + '\n');
    console.log(id + (command === 'lock' ? ' 已锁定' : ' 已解锁'));
    return;
  }
  if (Object.hasOwn(locks.shots, id)) throw new Error('镜头已锁定：' + id);
  if (Boolean(flags.script) === Boolean(flags.content)) throw new Error('请指定一份 --script 或 --content 候选文件。');
  await MotionProject.checkLocks(compiled, locks);
  const key = flags.script ? 'script' : 'content';
  const candidate = await readJson(flags[key]);
  const next = MotionProject.compile({ ...current.data, [key]: candidate });
  MotionProject.windowFor(next, id);
  await MotionProject.checkLocks(next, locks);
  const windows = MotionProject.changedWindows(compiled, next);
  const outside = windows.filter(({ before, after }) => before?.id !== id || after?.id !== id);
  if (outside.length) throw new Error('候选改动波及其他镜头：' + outside.map(({ before, after }) => before?.id ?? after?.id ?? '无 ID').join('、'));
  if (!windows.length) { console.log('候选文件未改变任何镜头。'); return; }
  const oldCues = new Map(compiled.timeline.filter(cue => cue.id).map(cue => [cue.id, cue.time]));
  for (const item of next.timeline) {
    if (oldCues.has(item.id) && oldCues.get(item.id) !== item.time) {
      console.log(`${item.id}  ${oldCues.get(item.id).toFixed(3)} → ${item.time.toFixed(3)} 秒`);
    }
  }
  if (flags.write) {
    const latest = await readProject(directory);
    if (JSON.stringify(latest.data.script) !== JSON.stringify(current.data.script) ||
        JSON.stringify(latest.data.content) !== JSON.stringify(current.data.content) ||
        JSON.stringify(latest.locks) !== JSON.stringify(current.locks) ||
        MotionProject.changedWindows(compiled, latest.compiled).length) {
      throw new Error('项目在校验期间发生变化，请重新运行。');
    }
    await replaceFile(files[key], JSON.stringify(candidate, null, 2) + '\n');
    console.log('已应用 ' + id + ' 的局部修改');
  } else console.log('局部检查通过。使用 --write 应用 ' + id + ' 的修改。');
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
