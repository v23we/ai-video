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
const designNotes = {
  'fast-push-blur': ['急促强调、速度耦合模糊', '连续阅读的镜头，或主体比例差异很大的切换', 'directional-slide/DISNEY_PREP_REBOUND'],
  'directional-slide': ['方向连贯、脆利切换', '需要空间视差或需要交代真实移动路径的镜头', 'camera-motion/SLOW_PUSH'],
  'Cursor-Motion-Library': ['界面因果、物理跟随', '没有交互对象、需要保持画面静止的镜头', 'behavior/CLICK_FEEDBACK'],
  'player-presets': ['界面容器、媒体承载', '画面空间紧张或需要全画幅展示媒体的镜头', 'bg-presets/SUNLIT_GRID_DESK'],
  'screen-moire': ['近景屏摄、子像素微纹', '高密度小字、长时间阅读或已经存在干涉条纹的画面', 'camera-motion/SLOW_PUSH'],
  'bg-presets': ['环境底层、网格与纸面质感', '背景必须完全纯色或与参考图严格比色的镜头', 'film-optics/RACK_FOCUS'],
  'camera-motion': ['空间引导、独立镜头', '已经有强烈主体运动且视线需要停在原位的时刻', 'film-optics/SUBTLE_FILM'],
  'film-optics': ['景深分离、光学统一', '需要在背景层快速阅读小字的镜头', 'camera-motion/FOCUS_PAN'],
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

export async function describeAssets(registries) {
  const context = Object.fromEntries(Object.entries(sources).map(([id, [file, name]]) =>
    [name, { ...require(path.join(root, file)), PRESETS: registries[id] }]));
  vm.runInNewContext(await readFile(new URL('./modules.js', import.meta.url), 'utf8'), context);
  const { categories, modules } = context.StudioModules;
  const presets = categories.flatMap(([category, ids]) => ids.flatMap(library => {
    const module = modules[library];
    const [style, avoid, pair] = designNotes[library];
    return Object.entries(registries[library]).map(([key, raw]) => {
      const params = module.prepare(raw);
      return {
        id: library + '/' + key, key, library, title: module.title, category, source: module.path,
        label: raw.label || module.title, style, motion: module.feel(params),
        scenario: raw.scenario || module.usage, avoid: raw.avoid || avoid,
        defaults: params, controls: module.controls(params),
        preview: `/motion-libs/studio/?library=${encodeURIComponent(library)}&preset=${encodeURIComponent(key)}`,
        invoke: module.invoke(params, JSON.stringify(key), false),
        pairs: Array.isArray(raw.pairs) ? raw.pairs : [pair],
      };
    });
  }));
  const { PRESETS: behaviors } = require('../director/behavior.js');
  const { RECIPES: recipes, STYLES: styles } = require('../director/creative-assets.js');
  return { version: 1, presets, behaviors, recipes, styles };
}

export async function formatCatalog(registries) {
  const assets = await describeAssets(registries);
  const lines = [
    '# Motion Studio 全库预设总菜单',
    '',
    '由工作台预设源码生成。按剧本选用预设标识，在对应时间用同一个 `renderAt(t)` 采样。',
    '整片编排时和项目的 `audio/beats.json`、`scene/script.json` 一起读取。示例见 [starter](../项目/starter/README.md)。',
    '机器可读索引包含默认参数、可调范围和预览地址。运行 `node motion-libs/studio/preset-catalog.mjs --json` 获取。',
  ];
  const inline = value => String(value).replace(/\s+/g, ' ').trim();
  let category, library;
  for (const asset of assets.presets) {
    if (category !== asset.category) lines.push('', `## ${category = asset.category}`);
    if (library !== asset.library) {
      library = asset.library;
      lines.push('', `### ${asset.title} · \`${library}\``, '', `源码 [${asset.source}](./${asset.source})`);
    }
    lines.push('', `- **${inline(asset.label)}** \`${asset.key}\``,
      `  - ${inline(asset.scenario)}`,
      `  - ${asset.style}。避免用于${inline(asset.avoid)}。搭配 ${asset.pairs.map(pair => '\`' + pair + '\`').join('、')}。`,
      ...asset.invoke.map(call => `  - ${call}`));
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
  for (const [title, items, file] of [
    ['复合行为', assets.behaviors, 'director/behavior.js'],
    ['镜头配方', assets.recipes, 'director/creative-assets.js'],
    ['影片风格', assets.styles, 'director/creative-assets.js'],
  ]) {
    lines.push('', '## ' + title, '', `源码 [${file}](./${file})`);
    for (const [id, item] of Object.entries(items)) {
      lines.push('', `- **${item.label}** \`${id}\``, `  - ${item.scenario}`);
      if (item.requirements) lines.push(`  - ${[].concat(item.requirements).join('；')}`);
    }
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
  const registries = await readRegistries();
  if (process.argv.includes('--json')) console.log(JSON.stringify(await describeAssets(registries), null, 2));
  else {
    await writeCatalog(await formatCatalog(registries));
    console.log(catalogPath);
  }
}
