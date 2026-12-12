# 单指针动作库

双击 [index.html](index.html) 打开单击模板。下拉菜单可选停驻、短拖、长拖、松手回弹等独立动作。面板可调整时长和「小明」姓名框的跟随延迟。

滑入减速、短拖拽和长拖拽提供「移动力度」。拖拽的移动力度控制前摇、路径弧度和倾斜，抓取缩小和松手回弹使用模板自身的幅度。

点顶部色块可切换蓝、橙、紫和红色，姓名框同步换色。蓝、橙、紫取自原片 19.10 秒的一帧，红色为搭配色。四种颜色的独立 SVG 位于 `svg/`。

在同一指针尺寸和姓名下，姓名框及文字在播放中保持固定大小。姓名框保持水平，随指针转向自动放到箭尾后方。原片对照以采样到的姓名框位置和可见状态为起点，再应用箭尾避让。

在 [Cursor Drag Test](test.html) 中，姓名框和指针共用同一次 `wiggle` 位移。要改姓名框的默认偏移或箭尾间距，编辑 [lib/badge-layout.js](lib/badge-layout.js) 的 `offset` 和 `tailPadding`，保存后刷新页面。

## Thinking 文字框

在 [单指针动作参考](index.html) 的「独立动作模板」中，选「Thinking · 无框弹出」或「Thinking · 姓名框切换」即可单独播放。两个模板都会先单击，再显示 Thinking。可调整时长、浮动幅度、频率和摆角，也可以逐帧看。

在 [Typing Test](typing-test.html) 切换「初始文字框」可以对照同一时刻的两种效果。默认开启。指针抵达输入框后停稳 0.5 秒，完成单击后再显示 Thinking。等框体和文字入场完成，保持 1 秒再打出第一个字。可在 [data/typing-params.js](data/typing-params.js) 调整 `thinkingHold`。两种模式共用移动、点击、打字、摇曳和光晕。最后一个字显示满一个打字间隔后开始退场。清空输入时保持初始状态。

| 初始文字框 | 入场 | 打字结束 |
| --- | --- | --- |
| 关闭 · A | 只显示指针，随后从右下角弹出水平框体，再淡入 Thinking，全程无毛玻璃 | Thinking 先淡出，框体再向指针右下角缩回 |
| 开启 · B | 姓名上移淡出，框体变宽，Thinking 在毛玻璃后浮现 | 反向切回原来的姓名框 |

两种模式都保留 Thinking 字体和循环扫光。默认值见 [data/typing-params.js](data/typing-params.js)，时间单位为秒。扫光周期由 `badge.shinePeriod` 控制。

模式 A 可以点击「查看弹出帧」和「查看收回帧」，拖动时间条检查文字和框体的先后顺序。以下五项只影响模式 A。

| 控件 | 调用参数 | 默认值 | 调整效果 |
| --- | --- | --- | --- |
| 弹出时长 | `pop.enterDuration` | 0.50 秒 | 从开始展开到弹簧收稳 |
| 收回时长 | `pop.exitDuration` | 0.28 秒 | 文字淡出后，框体缩回所需时间 |
| 弹簧刚度 | `pop.spring` | 196 | 越大，展开越快 |
| 阻尼比 | `pop.damping` | 0.62 | 越大，回弹越弱，设为 1 时无过冲 |
| 文字延迟 | `pop.textDelay` | 0.16 秒 | 从框体开始弹出到文字开始淡入 |

模式 B 点击「查看毛玻璃帧」可暂停在文字切换途中，拖动滑杆实时调整模糊半径、颗粒和雾度。三项都调到零可关闭毛玻璃。浏览器允许本地存储时，Typing Test 会分组记住滑杆设置。「恢复默认」只重置所在组。

打字光标与箭头共用蓝色。点「查看光晕帧」可暂停在光标亮起时，调整光晕半径、内光强度和外光强度。半径设为 0 可单独关闭光晕。光晕设置独立保存，同行的「恢复默认」会恢复 `glow` 中的参数。

### 调用两种模式

按 [Typing Test](typing-test.html) 的脚本顺序加载后，用 `initialBadge` 切换。省略时默认使用模式 B。

```js
const actions = window.CursorDragReferenceActionsEngine;
const a = CursorTyping.create(actions, '你好', { initialBadge: false, pop: { textDelay: 0.2 } });
const b = CursorTyping.create(actions, '你好', { initialBadge: true });
const cursor = CursorDragReferenceShapes.createCursor(document.querySelector('svg'));
const frame = a.at(localTime); // 改成 b.at(localTime) 可预览模式 B
cursor.update({ ...frame.pointer, thinkingBadge: frame.badge });
```

### 在其他指针动作中单独使用

按 [首页](index.html) 的脚本顺序加载即可，无需加载 `lib/typing.js` 或创建输入框。Node 也可以从 `require('ai-video-motion-libs/cursor-drag-reference')` 获取相同的动作接口。

```js
const lib = window.CursorDragReference;
const cursor = lib.createCursor(document.querySelector('svg'), { label: '小明' });
const clip = lib.createAction('thinking-pop'); // 模式 B 用 'thinking-glass'
cursor.update(clip.at(localTime)[0]);
```

如果已有自己的指针轨迹，可以指定 Thinking 的开始和退场时间。下面从第 1 秒开始入场，第 3 秒开始退场。调用时传入当前秒数，可以前后拖动时间条。

```js
const badge = lib.createThinkingBadge({ initialBadge: false }); // true 使用姓名框
const move = lib.createAction('drift', { duration: 4 });
const pose = move.at(localTime)[0];
cursor.update({ ...pose, thinkingBadge: badge.at(localTime, 1, 3) });
```

也可以按阶段调用，每段的 `t` 都从 0 秒起算，将返回值传给上例的 `thinkingBadge`。

| 阶段 | 调用 | 持续时间 |
| --- | --- | --- |
| 入场 | `badge.enter(t)` | `badge.enterDuration`，包含文字淡入 |
| 保持 | `badge.hold(t)` | 自定，扫光持续循环 |
| 退场 | `badge.exit(t, heldFor)` | `badge.exitDuration`，包含文字淡出。传入实际保持秒数 `heldFor` 可接续扫光 |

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
