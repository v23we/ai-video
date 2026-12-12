# Cursor Drag Reference · 单指针动作库

双击 [index.html](index.html) 进入工作台。首次打开默认播放「物体 · 短拖拽」，之后恢复上次选择的动作。下拉菜单可切换完整拖拽、独立组件、原始动作和原片对照。选择风景卡片、文字或本地图片，按空格播放或暂停，左右方向键切换动作。勾选「循环」可反复看。暂停后拖动进度条，或点「上一帧」「下一帧」按 30 fps 检查。

[Typing Test](typing-test.html) 提供完整输入演示。[Cursor Drag Test](test.html) 保留原有时间轴、事件编排和摇曳叠加轨。原片对照沿用采样轨迹和原来的姓名框。

## 预览与保存

首页和 Typing Test 的右侧面板会根据动作、指针形态和姓名框状态显示相关设置。切换动作时保留本次调整。点击标题折叠分组，悬停查看用途、当前值、范围和默认值。可左右拖动 ↔ 或输入精确数值。调整和重置都保留当前时间，缩短片段时最多保留到末帧。

### 整体预设与自动保存

- 在顶部输入名称并点「保存新预设」。选中预设后点「加载」应用。要改名，编辑名称后点「重命名」。保存时遇到重名会提示换名，只有点「覆盖」并确认才会更新原配置。「删除」也会要求确认。
- 整体预设包含指针、手掌、两个阴影、文字框、抓取、选中框、两种 Thinking 模式、打字、光晕及各动作的运动参数。隐藏组也会保存。同源打开两页时，新建预设会带上另一页独有的配置。加载后再另存或覆盖时，会保留载入的隐藏值。
- 首页和 Typing Test 各自自动记录有效修改、当前动作、面板开合、目录折叠和循环状态。刷新或重新打开时恢复草稿。「恢复默认」只重置当前组，Badge 以当前内置外观为基准。「全部恢复默认」重置当前页面各组和所有动作参数，保留所选动作。重置会更新草稿，已命名的预设保持不变。
- 数据保存在当前浏览器的 localStorage。草稿使用 `cursor-reference.main.v2` 和 `cursor-reference.typing.v2`，整体预设使用 `cursor-reference.presets.v2`。使用相同的浏览器配置和打开地址。浏览器可能隔离不同本地文件的存储，跨页共享建议使用同一 HTTP 源。禁用存储时仅本次有效，顶部会提示写入失败。本地图片仅供当次预览，重开后使用风景卡片。
- 首次升级时读取旧版分组预设、Motion、Wiggle 和 Typing 的弹出、玻璃、光晕设置。同名分组会合成一个选项，未指定的组沿用默认值。含汉字的旧姓名优先使用原中文设置，其他姓名使用原通用设置。旧预设优先采用原 Thinking 字体，只有一套样式的草稿和预设会将它复制给 Thinking。原存储项保留。

### 面板和快捷目录

显示哪些组取决于整个动作、手动选择的指针形态和姓名框状态。播放、暂停和逐帧拖动都不会换组。最右侧目录只列出可见组，悬停查看全名，点击可展开并定位，滚动面板时高亮随之更新。点击「目录」折叠或展开，窄窗口首次默认折叠。

| 当前动作 | 面板规则 |
| --- | --- |
| 普通移动、单击 | 运动、指针、可见文字框及相关阴影。固定为张手或闭手后增加 Hand |
| Wiggle | 额外显示摇曳幅度、频率、摆角。运动时长和摇曳参数可分别重置 |
| 抓取、松手 | 自动形态显示 Hand 和 Grab，只列出当前手势需要的时长和握紧程度 |
| 物体拖拽 | 默认显示 Hand、Grab 和 Selection Box。独立选中框隐藏手掌和姓名框 |
| Thinking、Typing | 无框弹出显示 Thinking 的弹出、收回设置，姓名框切换显示 Glass。两种模式均可编辑 Thinking 文字样式。Typing 另有打字和光晕 |
| 原片对照 | 沿用采样运动和原姓名框，只开放指针颜色、指针阴影、姓名及显示开关 |

### 参数一览

| 面板 | 可调整的内容 |
| --- | --- |
| Motion | 时长、移动力度、模板跟随延迟。移动力度控制前摇、弧度与倾斜，按压与回弹沿用原模板 |
| Cursor | 蓝、橙、紫、红或自定义颜色，尺寸，自动手势或固定箭头、张手、握手 |
| Badge | 显示、姓名、三种外观、文字排版、间距、圆角、描边、跟随与避让 |
| Thinking | 无框弹出的弹簧、阻尼、延迟和时长 |
| Glass | 有框切换的模糊、颗粒与雾度 |
| Cursor Shadow / Badge Shadow | 分别调整指针和框体投影的开关、颜色、不透明度、水平与垂直偏移和模糊半径 |
| Hand | 手掌大小与轮廓粗细，张开与闭合共用同一抓取中心 |
| Wiggle | 独立的浮动幅度、频率和最大摆角 |
| Typing / Glow | 输入内容、颜色、点击前停留、思考停留和打字间隔，光晕半径与内外亮度分别调节 |
| Selection Box | 显示、放下后保留、跟色、描边、控制点、圆角、外围间距、不透明度与淡入淡出 |
| Grab | 箭头转手掌、抓取、松手和恢复箭头的时长，握紧程度、物体倾斜比例与大小 |

## Badge 外观

点击缩略图切换外观。三种预设按参考设计的比例适配指针尺寸。默认跟随指针颜色，指定背景色后可独立配色。姓名框始终保持水平。切换外观不改变当前播放时间和指针轨迹。

| 预设 | 外观 |
| --- | --- |
| [Asymmetric](https://www.figma.com/design/BC8WO1QOmgHGg4faaf9Idv/Figma-Cursors--Community-?node-id=4-97) · `asymmetric` | 默认。左上小圆角，其余三角为大圆角，深色描边与轻投影 |
| [Capsule](https://www.figma.com/design/BC8WO1QOmgHGg4faaf9Idv/Figma-Cursors--Community-?node-id=4-5) · `capsule` | 全圆端点，纯色，无阴影 |
| [Rectangle](https://www.figma.com/design/BC8WO1QOmgHGg4faaf9Idv/Figma-Cursors--Community-?node-id=4-65) · `rectangle` | 四角为直角，纯色，无阴影 |

- `label` 指定姓名。姓名与 Thinking 各自设置 `font`、`fontSize`、`weight`、`spacing`、`textColor`。浏览器按字形选择后备字体。Thinking 的扫光以文字颜色为基础。
- 默认 `autoLayout: true`。浏览器测量字形实际可见高度、基线和字宽，按两套独立的字形尺寸计算框高并分别居中。框体从姓名实际宽度过渡到 Thinking 实际宽度，长姓名切换时也能收窄。自动行高和留白随实测高度变化。「内边距比例」`paddingRatio` 默认为 1，范围 0 到 3，同时调节水平和垂直留白。`scale` 仍控制框体整体缩放。
- 关闭「自动布局」后可调 `lineHeight`、`padX / padY`、`height`、`minWidth` 及 `autoWidth`。关闭自适应宽度后可设置 `width`。指定宽高作为下限，内容超出时自动撑开，文字不压缩。极长内容可能超出舞台。
- 三种外观是内置样式选项，切换时保留文字样式。自动布局下圆角随框高成比例变化，上限为短边的一半。`radius` 控制统一圆角，打开 `separateCorners` 后使用 `tl / tr / br / bl`。框体使用 `background`、`followColor` 和 `opacity`。
- `stroke / strokeWidth / tintStroke` 控制描边。框体阴影用 `shadowEnabled / shadow / shadowX / shadowY / shadowBlur / shadowOpacity`，指针在 `cursorShadow` 中单独设置同名参数。不透明度范围为 0 到 1。
- `offsetX / offsetY` 设置水平与垂直位置。打开 `avoid` 会自动给箭尾留空。外观里的 `delay` 单位为毫秒，默认 -1 沿用动作原有跟随方式，0 表示同步。原动作调用参数 `badgeDelay` 的单位仍为秒。

## 在其他项目中使用

浏览器按首页的顺序加载库脚本，加载到 `cursor-drag-reference.js` 即可。无需加载面板、播放器和预设存储脚本。以下示例假设已准备一个 SVG 舞台，时间单位为秒。Node 可用 `require('ai-video-motion-libs/cursor-drag-reference')` 获取同一套接口。

### 独立文字框和手势

```js
const lib = window.CursorDragReference;
const stage = document.querySelector('svg');
const style = lib.badgeStyle({ preset: 'capsule', label: 'Leo', fontSize: 32 });
const badge = lib.createBadge(stage, style);
badge.update({ x: 100, y: 120, color: '#7954f0' });

const hand = lib.createHand(stage);
hand.update({ transform: 'translate(280 180)', grip: 0.65, color: '#7954f0' });
```

`grip` 由 0 到 1 表示从张手到握紧。单独播放时可以选 `createAction('grab')` 或 `createAction('ungrab')`，将 `clip.at(t)[0]` 交给指针绘制。也可以直接指定 `kind` 为 `arrow`、`open-hand` 或 `closed-hand`。[张手参考](https://www.figma.com/design/BC8WO1QOmgHGg4faaf9Idv/Figma-Cursors--Community-?node-id=8-36) 的原始轮廓保存在 [hand-reference.svg](svg/hand-reference.svg)。[闭手参考](https://www.figma.com/design/BC8WO1QOmgHGg4faaf9Idv/Figma-Cursors--Community-?node-id=115-2) 保存在 [grabbing-reference.svg](svg/grabbing-reference.svg)。两种轮廓按指尖、指缝、腕部及拇指对齐，在同一抓取中心连续插值。`svg/` 下有四种颜色的张手和闭手文件，运行 `node export-hands.mjs` 可更新。

### 拖拽物体与选中框

以物体的抓取点作为 SVG 外层组的局部原点。图片、卡片、文字、窗口可放进该组，原有布局留在组内。选中框是目标旁边的独立图层，随物体尺寸、缩放和旋转更新。形状参考 [Figma 选中框](https://www.figma.com/design/0dfRzXy7D9raEfvVIyYS5Y/Figma-Cursor-Label--Community-?node-id=6-1664)。

```js
const target = document.querySelector('#subject');
const selection = { keep: true, gap: 10, handleSize: 18, strokeWidth: 3 };
const outline = lib.createSelectionBox(target, { ...selection, auto: false });
const cursor = lib.createCursor(stage);
const clip = lib.createObjectDrag('drag-long', {
  from: [320, 690], to: [1080, 355], color: '#367fee', badgeStyle: style,
  grab: { close: 0.18, release: 0.2, tilt: 0.45, zoom: 1 }, selection,
});
function render(t) {
  const [pose] = clip.at(t);
  const { x, y, angle, scale, selection: progress } = pose.object;
  target.setAttribute('transform', `translate(${x} ${y}) rotate(${angle}) scale(${scale})`);
  outline.update({ color: pose.color, progress });
  cursor.update(pose);
}
render(clip.grabAt);
```

- `createObjectDrag` 支持 `drag-short`、`drag-long`、`press-nudge`。选 `createAction('object-drag-short')` 等价于短拖拽的完整版本。保留的 `createAction('drag-short')` 等原模板可以只播放指针。
- 完整动作先张手、显示选中框、握紧，再播放原有前摇和拖动，松手后恢复箭头。默认在原动作前增加 0.58 秒、后增加 0.42 秒。指定总时长会整体变速。`motionAt`、`grabAt`、`releaseAt` 分别给出原片段开始、抓牢和松手起点。
- 手势时间可用 `open / close / release / returnArrow` 调节，`curl` 调节握紧程度。选中框可用 `followColor / stroke / strokeWidth / handleSize / handleColor / radius / gap / opacity / fade` 调节。`keep` 默认关闭。
- 独立选中框可直接调用 `lib.createSelectionBox(target)`，支持 SVG 图形和普通 HTML 元素。默认自动跟随，使用 `show()`、`hide()` 或 `update({ progress: 0.5 })` 控制可见程度。已有逐帧播放时可像示例一样设置 `auto: false`。结束使用后调用 `remove()`。

在 [Cursor Drag Test](test.html) 中，姓名框和指针共用同一次 `wiggle` 位移。要改姓名框的默认偏移或箭尾间距，编辑 [lib/badge-layout.js](lib/badge-layout.js) 的 `offset` 和 `tailPadding`，保存后刷新页面。

## Thinking 文字框

在 [单指针动作参考](index.html) 的「独立动作模板」中，选「Thinking · 跟随姓名框」会依据 Badge 的显示状态自动选择模式。也可以用「Thinking · 无框弹出」或「Thinking · 姓名框切换」强制预览一种状态。两个模板都会先单击，再显示 Thinking。可调整时长，也可以逐帧看。

在 [Typing Test](typing-test.html) 切换「初始文字框」可以对照同一时刻的两种效果。默认开启。指针抵达输入框后停稳 0.5 秒，完成单击后再显示 Thinking。等框体和文字入场完成，保持 1 秒再打出第一个字。可在 [data/typing-params.js](data/typing-params.js) 调整 `thinkingHold`。两种模式共用移动、点击、打字和光晕。Thinking 和 Typing 均不自动摇曳，停稳后只执行单击和文字框动效。需要摇曳时可单独选用 Wiggle。最后一个字显示满一个打字间隔后开始退场。清空输入时保持初始状态。

| 初始文字框 | 入场 | 打字结束 |
| --- | --- | --- |
| 关闭 · A | 只显示指针，随后从右下角弹出水平框体，再淡入 Thinking，全程无毛玻璃 | Thinking 先淡出，框体再向指针右下角缩回 |
| 开启 · B | 姓名上移淡出，框体变宽，Thinking 在毛玻璃后浮现 | 反向切回原来的姓名框 |

两种模式都使用独立的 Thinking 文字样式，并保留循环扫光。默认值见 [data/typing-params.js](data/typing-params.js)，时间单位为秒。扫光周期由 `badge.shinePeriod` 控制。

模式 A 可以点击「查看弹出帧」和「查看收回帧」，拖动时间条检查文字和框体的先后顺序。以下五项只影响模式 A。

| 控件 | 调用参数 | 默认值 | 调整效果 |
| --- | --- | --- | --- |
| 弹出时长 | `pop.enterDuration` | 0.50 秒 | 从开始展开到弹簧收稳 |
| 收回时长 | `pop.exitDuration` | 0.28 秒 | 文字淡出后，框体缩回所需时间 |
| 弹簧刚度 | `pop.spring` | 196 | 越大，展开越快 |
| 阻尼比 | `pop.damping` | 0.62 | 越大，回弹越弱，设为 1 时无过冲 |
| 文字延迟 | `pop.textDelay` | 0.16 秒 | 从框体开始弹出到文字开始淡入 |

模式 B 点击「查看毛玻璃帧」可暂停在文字切换途中，拖动数值实时调整模糊半径、颗粒和雾度。三项都调到零可关闭毛玻璃。浏览器允许本地存储时，Typing Test 会自动记住弹出、毛玻璃和光晕数值。「恢复默认」只重置所在组。

打字光标跟随指针颜色，默认蓝色。点「查看光晕帧」可暂停在光标亮起时，调整光晕半径、内光强度和外光强度。半径设为 0 可单独关闭光晕。光晕设置随工作状态自动保存，Glow 标题右侧的「恢复默认」会恢复 `glow` 中的参数。

### 调用两种模式

按 [Typing Test](typing-test.html) 的脚本顺序加载后，用 `initialBadge` 切换。也可传入 `badgeStyle` 自动选择，`visible: false` 或空姓名会进入模式 A。都省略时默认使用模式 B。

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

## 验证

在本目录运行 `node components.test.cjs` 和 `node thinking-badge.test.cjs`，检查文字框尺寸、三种外观、颜色、手指轮廓、选中框跟随、原始运动轨迹与 Thinking 时序。

运行 `node workbench.browser.cjs` 可使用 Playwright 和本机 Chrome 做浏览器回归。测试使用隔离的浏览器上下文，检查手势端点与参考 SVG 的像素差、按动作显示的分组、目录定位、独立字体、自动布局、预设操作、刷新与重新打开、旧版迁移和跨页恢复。工作台运行本身无需安装 Playwright。

## 字体选择

在「Thinking · 文字样式」和「Badge · 文字框」中分别调整字体、字号、字重、字距及文字颜色。两组使用相同的选择器和参数范围，可独立重置。自动布局会根据两段文字各自的实际尺寸调整宽高和留白。独立调用时可通过 badgeStyle.thinkingText 传入这五项设置，省略时沿用姓名样式。

在 Badge 的「字体」栏打开搜索。点击「读取本机字体」后按浏览器提示授权，字体清单只在当前页面使用。最近使用的 6 个名称保存在当前浏览器。未授权也可选择常用字体或输入名称后点击「使用输入的字体名」。缺少字体时浏览器会使用替代字体。字重按本机提供的样式名称匹配，切换时优先保留原值，否则取最近的可用值。可变字体和手动输入的字体可能只显示部分或常用字重。菜单中的「恢复默认」只恢复这一栏的字体与字重。
