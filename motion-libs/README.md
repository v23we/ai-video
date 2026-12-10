# `motion-libs` — AI 视频前端式公共动效库

零依赖、开箱即用的视频视觉、背景主题预设、播放器组件与运镜库。所有模块均支持**本地 HTML `file://` 直接 `<script>` 引入**（也兼容 Node `require`），新建任何视频项目只需在 `index.html` 按需引入即可。

## 模块一览

| 模块 | 文件路径 | 暴露全局对象 | 用途 |
|---|---|---|---|
| **单动效工作台** | `studio/index.html` + `studio/server.mjs` | 本地工作台 (`:3457`) | 六个子库共用 1–3 秒循环舞台与位移/速度曲线编辑器。调好后可用中文风格名和适用场景另存到库源码，并复制 AI 调用提示词 |
| **曲线编辑器组件** | [motion-curve-editor](motion-curve-editor/README.md) | `window.MotionCurveEditor` | 共用值图、速度图、贝塞尔手柄和时间定位，可接入新动效预览页 |
| **光标动作库** | `Cursor-Motion-Library/index.html` | 浏览器预览 | 光标样式、交互预设和可复用的动作数据 |
| **背景主题预设包** | `bg-presets/bg-presets.js` | `window.BgPresets` | 一行挂载整套背景预设（网格 + 纸感 + 划痕 + 颗粒 + 树影），附带 `bg-presets/preview.html` |
| **播放器组件预设包** | `player-presets/player-presets.js` | `window.PlayerPresets` | 一行挂载 macOS 霓虹影院 / 4K 无边框 / 钛金属拟物播放器（支持自定义文字/图片/视频），附带 `player-presets/preview.html` |
| **预览播放控制条 + 截屏** | `preview-player/preview-player.js` | `window.PreviewPlayer` | 播放/暂停、进度条、逐帧步进（`←/→`）、一键截屏保存当前帧到当前目录（`S` 键 / `📷 截屏`），配套 `dev-server.mjs` 支持免弹窗直存原生 `1080×1920` PNG |
| **近景屏幕摩尔纹与子像素** | `screen-moire/screen-moire.js` | `window.ScreenMoire` | 复用 Shouzhuo 物理光学 WebGL2 着色器管线（连续高斯光学 MTF 衰减 + 3 谐波 120° RGB 子像素光栅 + 2×2 RGGB 拜耳 CFA 采样与去马赛克），推镜无突变，仅作用于电子屏幕区域 |
| **缓动与物理核心** | `motion-core/motion-core.js` | `window.MotionCore` | `clamp` / `lerp` / `remap` / 缓动 / `spring` / `bell` / `neonFlicker` / `mulberry32` |
| **快速推镜高斯模糊** | `fast-push-blur/fast-push-blur.js` | `window.FastPushBlur` | AE 速度耦合光学高斯模糊库：单主体急推用「两边低中间高」曲线（`bell`），推镜切换主体用第一主体「左低右高」（`out`）+ 第二主体「左高右低」（`in`）无缝衔接 |
| **同向位移动势转场** | `directional-slide/directional-slide.js` | `window.DirectionalSlide` | 宽高/宽高比差异较大时替代推镜（无模糊、无缩放）：支持左/右/上/下 4 向短位移同向衔接、A/B 独立启动位置、可分别开关的迪士尼反方向前摇准备动势、统一抽帧（`stepFps`）与尺寸兼容性自动判定，附带 `directional-slide/preview.html` |
| **极简棚拍网格背景** | `studio-grid-bg/studio-grid-bg.js` | `window.StudioGridBg` | 矢量 100px 极简网格 + 十字定位点 + 暖灰棚拍纸感 + 确定性颗粒画布 |
| **纯矢量阳光树影** | `tree-shadow/tree-shadow.js` | `window.TreeShadow` | 1:1 复刻斜向日光树叶半影 + 确定性微风轻晃 |

## 启动工作台

在 `motion-libs` 目录运行 `node studio/server.mjs`，打开 [Motion Studio](http://127.0.0.1:3457/motion-libs/studio/)。按空格播放或暂停，左右方向键逐帧。直接打开 `studio/index.html` 可调参和预览。另存预设和保存播放器媒体需要本地服务。

在左侧选库和预设，调节参数，拖动右侧曲线手柄。编辑双主体转场时，可在舞台上方切换推镜模糊与同向位移。两个效果共用主体和切点。点击「另存预设」写入对应库，然后点击「复制 AI 提示词」把预设标识、使用场景和调用方法带到新项目。

## 已保存预设
- **背景预设（`BgPresets`）**：`SUNLIT_GRID_DESK`（日光极简网格桌面）、`PURE_WHITE_GRID`、`DARK_BLUEPRINT_DESK`
- **播放器预设（`PlayerPresets`）**：`MAC_NEON_CINEMA`（macOS 霓虹影院播放器）、`SLEEK_FRAMELESS_4K`（无边框 4K 成品影院卡）、`TACTILE_TITANIUM_SLAB`（钛金属拟物硬件播放器）
- **同向位移预设（`DirectionalSlide`）**：`DISNEY_PREP_REBOUND`（前摇 + 后摇回弹）、`OPENAI_CRISP_SHIFT`（参考同款 · 仅 A 前摇）、`SNAPPY_PURE_MOMENTUM`（极简纯同向）、`POSTERIZED_12FPS_SHIFT`（12fps 抽帧）

## 10 秒搭起一个新项目（`index.html`）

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
