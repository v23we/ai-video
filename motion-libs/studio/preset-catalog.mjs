import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const sources = {
  'fast-push-blur': ['fast-push-blur/fast-push-blur.js', 'FastPushBlur'],
  'directional-slide': ['directional-slide/directional-slide.js', 'DirectionalSlide'],
  'Cursor-Motion-Library': ['Cursor-Motion-Library/lib/motion.js', 'CursorMotion'],
  'player-presets': ['player-presets/player-presets.js', 'PlayerPresets'],
  'screen-moire': ['screen-moire/screen-moire.js', 'ScreenMoire'],
  'bg-presets': ['bg-presets/bg-presets.js', 'BgPresets'],
  'camera-motion': ['camera-motion/camera-motion.js', 'CameraMotion'],
  'film-optics': ['film-optics/film-optics.js', 'FilmOptics'],
};
export const LIB_FILES = Object.fromEntries(Object.entries(sources).map(([id, [file]]) => [id, path.join(root, file)]));
export const START_MARKER = '/* @STUDIO_PRESETS_START */';
export const END_MARKER = '/* @STUDIO_PRESETS_END */';
const catalogPath = path.join(root, 'PRESET-CATALOG.md');
const backgrounds = [
  ['studio-grid-bg/studio-grid-bg.js', 'StudioGridBg', {
    STUDIO_WARM: ['暖灰棚拍纸感', '为浅色产品和界面提供有定位线的棚拍底层'],
    PURE_WHITE: ['纯白网格', '展示轮廓及留白较多的浅色画面'],
    DARK_STUDIO: ['深色工程网格', '为蓝图、设置面板和深色工具界面打底'],
  }],
  ['tree-shadow/tree-shadow.js', 'TreeShadow', {
    SUNLIT_PALM: ['斜阳棕榈影', '给静物和浅色界面增加有方向的自然光'],
    SUBTLE_WINDOW: ['淡窗影', '用柔和树影衬托静态卡片或文字'],
    GOLDEN_HOUR: ['高对比午后树影', '用较深、较清晰的树影强调午后光线'],
  }],
];
const cursorScenarios = {
  move: '表现光标进入、滑行和停在控件附近',
  hover: '表现光标经过可点击区域时切换形状',
  click: '演示一次按钮或入口确认',
  'double-click': '演示双击打开文件或窗口',
  hold: '表现长按以及松手时的反馈',
  drag: '演示抓取、移动和放下对象',
  'drag-badges': '演示拖动时切换复制、链接和禁止状态',
};

export async function extractMarkedJson(file, start, end) {
  const source = await readFile(file, 'utf8');
  const first = source.indexOf(start);
  const last = source.indexOf(end);
  if (first === -1 || last <= first) return null;
  const block = source.slice(first + start.length, last);
  const assignment = block.indexOf('=');
  if (assignment < 0) return null;
  return JSON.parse(block.slice(assignment + 1).trim().replace(/;$/, ''));
}

export async function readRegistries() {
  const entries = await Promise.all(Object.entries(LIB_FILES).map(async ([id, file]) => {
    const presets = await extractMarkedJson(file, START_MARKER, END_MARKER);
    if (!presets) throw new Error(`Missing @STUDIO_PRESETS markers in ${file}`);
    return [id, presets];
  }));
  return Object.fromEntries(entries);
}

export async function formatCatalog(registries) {
  const context = Object.fromEntries(Object.entries(sources).map(([id, [, name]]) => [name, { PRESETS: registries[id] }]));
  vm.runInNewContext(await readFile(new URL('./modules.js', import.meta.url), 'utf8'), context);
  const { categories, modules } = context.StudioModules;
  const lines = [
    '# Motion Studio 全库预设总菜单',
    '',
    '由工作台预设源码生成。按剧本选用预设标识，在对应时间用同一个 `renderAt(t)` 采样。',
    '整片编排时和项目的 `audio/beats.json`、`scene/script.json` 一起读取。示例见 [starter](../项目/starter/README.md)。',
  ];
  const inline = value => String(value).replace(/\s+/g, ' ').trim();
  for (const [category, ids] of categories) {
    lines.push('', `## ${category}`);
    for (const id of ids) {
      const library = modules[id];
      lines.push('', `### ${library.title} · \`${id}\``, '', `源码 [${library.path}](./${library.path})`);
      for (const [key, preset] of Object.entries(registries[id])) {
        const invocation = library.invoke(preset, JSON.stringify(key), false);
        lines.push('', `- **${inline(preset.label || library.title)}** \`${key}\``,
          `  - ${inline(preset.scenario || library.usage)}`,
          ...invocation.map(call => `  - ${call}`));
      }
    }
  }
  lines.push('', '## 独立背景预设', '');
  for (const [file, global, annotations] of backgrounds) {
    lines.push(`### ${global}`, '', `源码 [${file}](./${file})`);
    for (const key of Object.keys(require(path.join(root, file)).PRESETS)) {
      const [label, scenario] = annotations[key] || [global, '为项目铺设独立背景层'];
      lines.push('', `- **${label}** \`${key}\``,
        `  - ${scenario}`,
        `  - \`${global}.mount(camera, { preset: "${key}", width, height })\`` +
          (global === 'TreeShadow' ? '，逐帧调用返回对象的 `renderAt(t)`。' : '。'));
    }
    lines.push('');
  }
  const clipsPath = 'Cursor-Motion-Library/data/action-presets.json';
  const { clips } = JSON.parse(await readFile(path.join(root, clipsPath), 'utf8'));
  lines.push('## 光标动作模板', '', `数据 [${clipsPath}](./${clipsPath})` + '。从 `clips` 按 ID 取模板，按项目修改起点和落点。');
  for (const clip of clips) {
    lines.push('', `- **${inline(clip.title)}** \`${clip.id}\``, `  - ${cursorScenarios[clip.id] || '复用已有的光标动作序列'}`,
      `  - \`CursorMotion.compile(clips.find(clip => clip.id === ${JSON.stringify(clip.id)}))\`，按镜头局部时间采样。`);
  }
  return lines.join('\n') + '\n';
}

export async function replaceFile(file, content) {
  const temp = path.join(path.dirname(file), `.studio-${randomUUID()}.tmp`);
  try {
    await writeFile(temp, content, { encoding: 'utf8', flag: 'wx' });
    await rename(temp, file);
  } finally {
    await rm(temp, { force: true }).catch(() => {});
  }
}

export async function writeCatalog(content) {
  if (content !== await readFile(catalogPath, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  })) await replaceFile(catalogPath, content);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeCatalog(await formatCatalog(await readRegistries()));
  console.log(catalogPath);
}
