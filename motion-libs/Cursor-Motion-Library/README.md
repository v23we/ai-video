# Cursor Motion Library

双击 [index.html](index.html) 打开独立动作模块。每个动作可单独播放、变速和逐帧预览。滑入减速和长短拖拽可调移动力度。空格播放或暂停，左右方向键切换动作。

「wiggle」默认浮动幅度为 26 px、频率为 0.55 Hz、最大摆角为 6°。可在面板中调整，或调用 `createAction('wiggle', { wiggle: { amplitude: 20, frequency: 0.6, tilt: 4 } })`。

数字可直接输入，也可按住右侧的 ↔ 横拖。wiggle 可保存多套命名预设，保存到当前浏览器。「恢复默认」将 wiggle 的编辑框恢复为库里的默认值。在 [Cursor Motion Test](test.html) 中，点开 wiggle 事件可套用已保存预设，更新该事件的时长和浮动参数。

测试页右侧的事件库可拖入主轨，也可点击后在播放头附近的事件边界插入。两条轨道的事件编辑框均可复制当前事件。Wiggle 在叠加轨的空白位置添加。

独立接口为 `require('ai-video-motion-libs/cursor-actions')` 或浏览器的 `IndependentCursorActions`。调用 `createAction('drag-short', { duration: 0.8, strength: 0.5 }).at(0.3)[0]` 可得到指针状态，再交给 `CursorGlyphs.createCursor(svg).update(state)` 绘制。预设从同一份参数生成，修改参数后可运行 `node ../cursor-drag-reference/build-presets.mjs` 更新。

既有光标图鉴和源轨工具位于 [catalog.html](catalog.html)。下表记录这些既有工具和脚本。

## 内容

- **51 个绘制样式**。按 macOS Sequoia 公开 AppKit 接口覆盖 44 种基础指针、行列和边角缩放的方向组合。另有两个忙碌状态示意和五个工程扩展。旧版六个 resize 名称在代码里对应到现有行列样式。预览默认用 Apple Cursor 的 SVG 和上游热点数据，覆盖 30 个样式入口。其余 21 个入口沿用本库绘制的样式。可直接使用 `svg/` 的独立 SVG，热点坐标见 `svg/index.json`。等待和忙碌状态在预览中使用上游的逐帧 SVG，独立文件提供首帧。
- **7 段精选源动作**。从三个项目截取各具辨识度的动作，按 60 FPS 保留指针位置、旋转、缩放及原时间标注。钢笔片段另外逐帧提取了原工程的 SVG 贝塞尔路径、锚点和控制柄。
- **7 个可改动作模板**。入场滑行、悬停、单击、双击、按住松手、拖动及拖拽徽标。单击使用一套预设。
- 白底样片只表现指针，源项目里的窗口、被拖元素、协作姓名标签、镜头推拉和声音可以留在正式视频的合成里。

## 文件

| 文件 | 用途 |
| --- | --- |
| `catalog.html` | 既有白底播放、样式图鉴和 JSON 导出工具 |
| `data/action-presets.json` | 改动作起点、时间、曲线和触发标注 |
| `data/action-index.json` | 查三部源工程的动作时间和源标识 |
| `data/source-tracks.js` | 离线源轨数据，带逐帧状态 |
| `svg/` | 51 个透明底 SVG，另附名称和热点坐标索引 |
| `lib/shapes.js` | SVG 路径源代码和按帧更新指针的接口 |
| `lib/sway.js` | 早期桌面拖拽项目兼容入口 |
| `lib/motion.js` | 统一动作编译器、物理与随动采样、工作台预设及源轨回放 |

预览页的「导出当前数据 JSON」可以单独保存当前模板或原工程的轨迹。源轨单帧数据的列顺序在文件头的 `columns` 数组标明。首次导出的数据是按原始坐标保存的，预览中的自动缩放不会写进输出。

## 在下一个项目使用

只需要外观时，直接使用 `svg/arrow.svg` 或 `svg/closed-hand.svg` 等素材。需要连同动作复用时，加载 `lib/motion.js` 和 `lib/shapes.js`，并准备一个 SVG 舞台。在浏览器先加载 `lib/apple-theme.js`，再加载 `lib/shapes.js`。复制需要的动作数据，改目标坐标或秒数，再用当前合成秒数求光标状态。

```js
const cursorAt = CursorMotion.compile({
  profile: 'recreation',
  duration: 2,
  start: [150, 240],
  actions: [
    { type: 'move', at: 0.1, duration: 0.55, to: [350, 220], ease: 'out' },
    { type: 'click', at: 0.7 },
    { type: 'drag', at: 1, duration: 0.65, to: [550, 190], kind: 'closed-hand', arc: -0.08 }
  ]
});
const stage = document.querySelector('#stage'); // SVG 元素
const pointer = CursorGlyphs.createCursor(stage);
pointer.update(cursorAt(1.25), 1.25);
```

`cursor.held` 表示当前有没有按住。自己的项目可以在按住时用 `cursor.x` 和 `cursor.y` 带动卡片，同时保留卡片相对抓取热点的偏移。使用 `physics` 可以覆盖某个模板的物理参数，例如 `depth`、`press`、`release`、`hz`、`damping`、`tilt` 和 `maxAngle`。时间单位为秒，0.6 秒在 30 FPS 下等于 18 帧。形状选择用 `kind`，右侧显示名用 `label`。

### 复用工作台预设

打开 [Motion Studio](http://127.0.0.1:3457/motion-libs/studio/) 的「光标动作」。移动、点击、拖拽和退场使用同一套贝塞尔、前摇、摆动和回弹。另存时输入风格名和场景，工作台会把参数写进 `CursorMotion.PRESETS`。

```js
const clip = CursorMotion.createClip('ELASTIC_DRAG');
// 可以在这里替换 clip.start 和各动作的目标坐标。
const cursorAt = CursorMotion.compile(clip);
const state = cursorAt(localTime);
pointer.update(state, localTime);
const { upper, lower } = state.followers;
```

若直接使用预设坐标，可用 `CursorMotion.compilePreset('ELASTIC_DRAG')`。随动件的 `x`、`y` 是支点坐标，`anchor` 是相对于宽高的 0–1 坐标。以支点应用 `angle`、`scaleX`、`scaleY`。未挂载的随动件返回 `null`。

改完指针路径后运行 `node export-svg.mjs` 更新独立 SVG 文件。改完 `data/action-presets.json` 后运行 `node build-presets.mjs`，再刷新离线页。只有重新从源项目采样时才需要 `node extract-motion.mjs /path/to/Shouzhuo-Video-Projects`。

## 桌面拖拽与轻退场

需要复用桌面拖拽样片里的手感时，直接载入 `lib/sway.js`。它根据每段的时间与轨迹计算摆动、按压和随动，可以按秒取任意一帧。

| 动作 | 预设参数 |
| --- | --- |
| 指针摆动 | 弹簧频率 2.4 Hz，阻尼比 0.36，按水平速度乘以 0.024 求目标角度，目标角上限 38°，以 240 Hz 采样 |
| 拖拽预备 | 在拖拽段前 20% 内做约 2.7% 轨迹进度的反拉修正 |
| 抓取和松手 | 0.05 秒压下，抓取缩 19%、松手缩 8%，随后用 0.17 秒恢复并轻微回弹 |
| 文档随动 | 滞后峰值 0.046 秒，旋转驱动力为指针的 70%，两端重新对齐抓取位置 |
| 文档落点 | 回弹周期 0.26 秒，基础振幅 9%，指数衰减系数 6，0.42 秒内收稳 |
| 轻退场 | 末段设 `sway: CursorSway.desktopDrag.exitSway`，目标摆角乘 0.38 |

```js
const motion = CursorSway.compile([
  { duration: 0.8, from: [120, 260], to: [480, 240], bend: [320, 310], drag: true },
  { duration: 0.4, from: [480, 240], to: [550, 265] },
  { duration: 0.9, from: [550, 265], to: [900, 550], bend: [700, 340],
    sway: CursorSway.desktopDrag.exitSway },
]);
const frame = motion.at(0.4);
// cursor 是指针热点坐标，cursorAngle 和 cursorScale 用来以热点为中心做变换。
// document 提供文档的位置、旋转、缩放和旋转支点，grabbing 用于切换握拳。
```

`from`、`to` 和可选的 `bend` 都是像素坐标，`bend` 是二次贝塞尔控制点。预设的速度系数以 1440 px 宽的样片为参考。需要用不同尺寸时，可以用第三个参数覆盖 `tiltGain` 等物理参数。完整的角度、缩放与回弹计算都在 `lib/sway.js`。

## 参考

- 源动作数据取自 [@守拙Shouzhuo 的 Shouzhuo-Video-Projects](https://github.com/Shouzhuo03/Shouzhuo-Video-Projects)，原项目许可见 `SOURCE-LICENSE.txt`。素材库对样式做了重新绘制，对坐标进行了适配，并补充了独立动作预设。
- 指针类型参考 [Apple AppKit NSCursor](https://developer.apple.com/documentation/appkit/nscursor/) 和 [Apple 指针类型指南](https://developer.apple.com/design/human-interface-guidelines/pointing-devices)。

## Apple Cursor 素材

来自 [ful1e5/apple_cursor](https://github.com/ful1e5/apple_cursor)，版本见 `vendor/apple-cursor/REVISION`。该项目的原始 SVG、热点配置和 GPL-3.0 许可证随包附在 `vendor/apple-cursor/`。黑白配色按上游的颜色规则生成，彩色协作箭头可另指定填色。编辑映射后，用 Python 3.11+ 执行 `build-apple-theme.py`，再执行 `node export-svg.mjs`。
