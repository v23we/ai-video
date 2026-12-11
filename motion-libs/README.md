# `motion-libs` — AI 视频前端式公共动效库

单动效工作台用于精修和保存预设。创建整片时，复制 [标准项目模板](../项目/starter/README.md)，把文案、素材、卡点表和剧本交给 AI 编排。预设模块可通过 HTML `<script>` 引入，也兼容 Node `require`。

## 模块一览

| 模块 | 文件路径 | 暴露全局对象 | 用途 |
|---|---|---|---|
| **单动效工作台** | `studio/index.html` + `studio/server.mjs` | 本地工作台 (`:3457`) | 八个子库共用循环舞台与位移/速度曲线编辑器。调好后可用中文风格名和适用场景另存到库源码，并复制 AI 调用提示词 |
| **虚拟摄影机** | `camera-motion/camera-motion.js` | `window.CameraMotion` | 慢推、慢拉、限幅光标跟拍、双焦点平摇和击点微震，独立采样摄影机 |
| **景深与电影质感** | `film-optics/film-optics.js` | `window.FilmOptics` | 独立背景层对焦、暗角、局部高光柔化和确定性颗粒 |
| **曲线编辑器组件** | [motion-curve-editor](motion-curve-editor/README.md) | `window.MotionCurveEditor` | 共用值图、速度图、贝塞尔手柄和时间定位，可接入新动效预览页 |
| **光标动作库** | [独立光标动作](Cursor-Motion-Library/index.html) | `window.IndependentCursorActions` | 可独立播放和调参的光标动作，包含呼吸浮动 |
| **单指针动作库** | [cursor-drag-reference](cursor-drag-reference/README.md) | `window.CursorDragReference` | 参数化单击、拖拽和回弹模板、可改名的姓名框以及独立的原片对照 |
| **背景主题预设包** | `bg-presets/bg-presets.js` | `window.BgPresets` | 一行挂载整套背景预设（网格 + 纸感 + 划痕 + 颗粒 + 树影），附带 `bg-presets/preview.html` |
| **播放器组件预设包** | `player-presets/player-presets.js` | `window.PlayerPresets` | 一行挂载 macOS 霓虹影院 / 4K 无边框 / 钛金属拟物播放器（支持自定义文字/图片/视频），附带 `player-presets/preview.html` |
| **预览播放控制条 + 截屏** | `preview-player/preview-player.js` | `window.PreviewPlayer` | 播放/暂停、逐帧步进（`←/→`）、截图（`S`）。项目提供卡点或配乐时显示开关，可点击标记直接检查对应帧 |
| **音乐卡点表** | `preview-player/beat-sheet.js` | `window.BeatSheet` | 把秒数或小节/拍号换算成剧本、预览和导出共用的时间 |
| **近景屏幕摩尔纹与子像素** | `screen-moire/screen-moire.js` | `window.ScreenMoire` | 复用 Shouzhuo 物理光学 WebGL2 着色器管线（连续高斯光学 MTF 衰减 + 3 谐波 120° RGB 子像素光栅 + 2×2 RGGB 拜耳 CFA 采样与去马赛克），推镜无突变，仅作用于电子屏幕区域 |
| **缓动与物理核心** | `motion-core/motion-core.js` | `window.MotionCore` | `clamp` / `lerp` / `remap` / 缓动 / `spring` / `bell` / `neonFlicker` / `mulberry32` |
| **快速推镜高斯模糊** | `fast-push-blur/fast-push-blur.js` | `window.FastPushBlur` | AE 速度耦合光学高斯模糊库：单主体急推用「两边低中间高」曲线（`bell`），推镜切换主体用第一主体「左低右高」（`out`）+ 第二主体「左高右低」（`in`）无缝衔接 |
| **同向位移动势转场** | `directional-slide/directional-slide.js` | `window.DirectionalSlide` | 宽高/宽高比差异较大时替代推镜（无模糊、无缩放）：支持左/右/上/下 4 向短位移同向衔接、A/B 独立启动位置、可分别开关的迪士尼反方向前摇准备动势、统一抽帧（`stepFps`）与尺寸兼容性自动判定，附带 `directional-slide/preview.html` |
| **极简棚拍网格背景** | `studio-grid-bg/studio-grid-bg.js` | `window.StudioGridBg` | 矢量 100px 极简网格 + 十字定位点 + 暖灰棚拍纸感 + 确定性颗粒画布 |
| **纯矢量阳光树影** | `tree-shadow/tree-shadow.js` | `window.TreeShadow` | 1:1 复刻斜向日光树叶半影 + 确定性微风轻晃 |

## 启动工作台

安装 Node.js 后，在仓库根目录双击 Windows 的 `start-studio.cmd` 或 Mac 的 `start-studio.command`。也可以在仓库根目录的终端粘贴同一条命令：

```sh
node motion-libs/studio/server.mjs --open
```

浏览器会自动打开工作台。端口占用时，在命令末尾加 `--port=3458`。按 Ctrl+C 停止服务。

在左侧选库和预设，调节参数，拖动右侧曲线手柄。编辑双主体转场时，可在舞台上方切换推镜模糊与同向位移。两个效果共用主体和切点。点击「另存预设」写入对应库，然后点击「复制 AI 提示词」把预设标识、使用场景和调用方法带到新项目。

## 全库预设与整片导出

[全库预设总菜单](PRESET-CATALOG.md)随工作台每次保存自动更新，收录八个可编辑子库、独立背景预设及光标动作模板的标识、中文风格名、使用场景和调用方法。手动编辑库源码后，可以从仓库根目录运行 `node motion-libs/studio/preset-catalog.mjs` 重建。

整片编排可同时调用复合行为、镜头配方和全局风格。机器可读索引可通过 `node motion-libs/studio/preset-catalog.mjs --json` 获取。 [Motion Director Skill](skills/motion-director/SKILL.md)

标准项目用动作 ID 连接光标抵达、点击、卡片反馈和音乐卡点，用镜头 ID 定位修改范围。`director/project-cli.mjs` 支持剧本检查、镜头锁定和候选文件验证。预览与导出共用一个项目编译器。 [模板与导演命令](../项目/starter/README.md)

整片由项目的 `renderAt(t)` 确定性出帧。导出需要 Node.js 22+、Chrome 或 Chromium，以及包含 `libx264` 的 FFmpeg。进入仓库根目录后运行：

```sh
node motion-libs/exporter/render.mjs "项目/starter" --from 0 --to 2 --aspect 16:9
node motion-libs/exporter/render.mjs "项目/starter" --from 5 --to 8 --aspect 9:16 --mute
node motion-libs/exporter/render.mjs "项目/starter" --aspect 3:4 --out "项目/starter/out/social.mp4"
node motion-libs/exporter/render.mjs "项目/starter" --shot interaction
node motion-libs/exporter/render.mjs "项目/starter" --audit
```

省略时间范围即导出全片。配乐默认从同一时间区间截取，`--mute` 导出无声，`--audio` 可指定临时替换音轨。可用 `CHROME_BIN`、`FFMPEG_BIN` 指定非标准位置的可执行文件。[FFmpeg 下载](https://ffmpeg.org/download.html)

Gemini 和 Flora 的原 `node render.mjs` 入口共用此导出器，仍可使用 `--preview` 出关键帧。它们的原始构图为固定尺寸，改用其他画幅时等比缩放并补边。新模板按画幅重新布局。

## 在自定义页面中挂载预设

```html
<script src="../../../motion-libs/motion-core/motion-core.js"></script>
<script src="../../../motion-libs/fast-push-blur/fast-push-blur.js"></script>
<script src="../../../motion-libs/studio-grid-bg/studio-grid-bg.js"></script>
<script src="../../../motion-libs/tree-shadow/tree-shadow.js"></script>
<script src="../../../motion-libs/bg-presets/bg-presets.js"></script>
<script src="../../../motion-libs/player-presets/player-presets.js"></script>

<script>
  const bg = BgPresets.mount('SUNLIT_GRID_DESK', { camera: '#camera', stage: '#stage' });
  const player = PlayerPresets.mount('MAC_NEON_CINEMA', '#camera', {
    left: 110, top: 390,
    windowTitle: 'my-project · studio',
    brandTitle: 'My Video',
  });

  function renderAt(t) {
    bg.renderAt(t);
    player.renderAt(t, { progress: (t % 3) / 3, timeText: '0:01', flicker: 1 });
  }
</script>
```
