# 单指针动作库

双击 [index.html](index.html) 打开单击模板。下拉菜单可选停驻、短拖、长拖、松手回弹等独立动作。面板可调整时长和「小明」姓名框的跟随延迟。

滑入减速、短拖拽和长拖拽提供「移动力度」。拖拽的移动力度控制前摇、路径弧度和倾斜，抓取缩小和松手回弹使用模板自身的幅度。

点顶部色块可切换蓝、橙、紫和红色，姓名框同步换色。蓝、橙、紫取自原片 19.10 秒的一帧，红色为搭配色。四种颜色的独立 SVG 位于 `svg/`。

在同一指针尺寸和姓名下，姓名框及文字在播放中保持固定大小。姓名框保持水平，随指针转向自动放到箭尾后方。原片对照以采样到的姓名框位置和可见状态为起点，再应用箭尾避让。

在 [Cursor Drag Test](test.html) 中，姓名框和指针共用同一次 `wiggle` 位移。要改姓名框的默认偏移或箭尾间距，编辑 [lib/badge-layout.js](lib/badge-layout.js) 的 `offset` 和 `tailPadding`，保存后刷新页面。

## 模板怎么生成

运行时用起终点、三次贝塞尔缓动、按压幅度和弹簧恢复参数计算指针状态。单击在固定点压下和恢复，拖拽按规定路径移动，松手回弹从压缩姿态开始恢复。姓名框以可调整的时间差跟随指针，并保持水平。每个动作都可独立播放、重定向和变速。

| 文件 | 用途 |
| --- | --- |
| `data/action-presets.json` | 10 个独立动作的参数。 |
| `lib/actions.js` | 将参数交给已有的指针动作引擎，生成位置、转角、缩放和姓名框状态。 |
| `data/source-tracks.js` | 30 fps、707 帧的原片参考。可从「原片对照」播放。 |
| `data/action-index.json` | 原片 13 个分段及动作标记。 |
| `lib/motion.js` | 原片轨迹的只读采样。 |
| `svg/blue.svg` | 蓝色指针与可编辑「小明」姓名框的独立透明底 SVG。 |

模板中的 `events.at` 和 `events.span` 是时长比例。事件的 `to: [along, across]` 使用从起点到终点的相对坐标，`[1, 0]` 表示终点。可改 `ease`、`arc`、`anticipationAmount`、`depth` 和 `badgeDelay`。时长和姓名框延迟以秒计。保存参数 JSON 后运行 `node build-presets.mjs` 并刷新浏览器。

## 复用

浏览器脚本顺序见 [index.html](index.html)。Node 只需动作模板时，可加载 `require('ai-video-motion-libs/cursor-drag-reference/actions')`；包含绘制与原片对照的总入口为 `require('ai-video-motion-libs/cursor-drag-reference')`。

```js
const library = window.CursorDragReference;
const pointer = library.createCursor(document.querySelector('svg'));

const click = library.createAction('click', {
  origin: [480, 260], duration: 0.32,
});
pointer.update(click.at(localTime)[0]);

const drag = library.createDrag({
  from: [120, 420], to: [840, 190], duration: 0.95, badgeDelay: 0.06, strength: 0.8,
});
pointer.update(drag.at(localTime));
```

`getActionPreset(id)` 返回可修改的参数副本，也可直接传给 `createAction()`。原片中的按下和松手标记根据可见动作推断，属于原片对照数据。
