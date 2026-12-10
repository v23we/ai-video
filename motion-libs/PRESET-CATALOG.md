# Motion Studio 全库预设总菜单

由工作台预设源码生成。按剧本选用预设标识，在对应时间用同一个 `renderAt(t)` 采样。
整片编排时和项目的 `audio/beats.json`、`scene/script.json` 一起读取。示例见 [starter](../项目/starter/README.md)。

## 运镜与转场

### 快速推镜模糊 · `fast-push-blur`

源码 [fast-push-blur/fast-push-blur.js](./fast-push-blur/fast-push-blur.js)

- **单主体急推 · 标准 12f (两边低中间高)** `VOX_FAST_PUSH_12F`
  - 单主体快速强调或双主体切换
  - const cam = FastPushBlur.interpolateCamera(t, tStart, fromCam, toCam, { preset: "VOX_FAST_PUSH_12F" });
  - 把 cam.scale、cam.rot 和 cam.filterCss 应用到镜头容器。

- **单主体急推 · 紧凑 10f (两边低中间高)** `VOX_FAST_PUSH_10F`
  - 单主体快速强调或双主体切换
  - const cam = FastPushBlur.interpolateCamera(t, tStart, fromCam, toCam, { preset: "VOX_FAST_PUSH_10F" });
  - 把 cam.scale、cam.rot 和 cam.filterCss 应用到镜头容器。

- **推镜切主体 · 第一主体离场 (左低右高)** `VOX_SWITCH_OUT`
  - 单主体快速强调或双主体切换
  - const cam = FastPushBlur.interpolateCamera(t, tStart, fromCam, toCam, { preset: "VOX_SWITCH_OUT" });
  - 把 cam.scale、cam.rot 和 cam.filterCss 应用到镜头容器。

- **推镜切主体 · 第二主体入场 (左高右低)** `VOX_SWITCH_IN`
  - 单主体快速强调或双主体切换
  - const cam = FastPushBlur.interpolateCamera(t, tStart, fromCam, toCam, { preset: "VOX_SWITCH_IN" });
  - 把 cam.scale、cam.rot 和 cam.filterCss 应用到镜头容器。

- **双主体等大接力** `VOX_MATCH_SWITCH`
  - 在两组相近尺度的主体之间做模糊推镜硬切
  - const cam = FastPushBlur.interpolatePresetTransition(t, tCut, "VOX_MATCH_SWITCH", fromCam, toCam);
  - 按 cam 更新镜头尺寸、旋转和 filterCss。在 tCut 从主体 A 切到 B，保持接力尺度。

- **抽帧急推 · 12fps 手绘节奏 (两边低中间高)** `VOX_POSTERIZED_12FPS`
  - 单主体快速强调或双主体切换
  - const cam = FastPushBlur.interpolateCamera(t, tStart, fromCam, toCam, { preset: "VOX_POSTERIZED_12FPS" });
  - 把 cam.scale、cam.rot 和 cam.filterCss 应用到镜头容器。

### 同向位移动势 · `directional-slide`

源码 [directional-slide/directional-slide.js](./directional-slide/directional-slide.js)

- **前摇 + 后摇回弹（推荐）** `DISNEY_PREP_REBOUND`
  - 在两个主体间用同方向位移承接视线
  - const frame = DirectionalSlide.evaluateTransition(t, tCut, { preset: "DISNEY_PREP_REBOUND", rectA, rectB });
  - 把 frame.out 和 frame.in 的 transformCss、visible、opacity 分别应用到主体 A 与 B。主体矩形按项目坐标传入。

- **参考同款（仅 A 前摇）** `OPENAI_CRISP_SHIFT`
  - 在两个主体间用同方向位移承接视线
  - const frame = DirectionalSlide.evaluateTransition(t, tCut, { preset: "OPENAI_CRISP_SHIFT", rectA, rectB });
  - 把 frame.out 和 frame.in 的 transformCss、visible、opacity 分别应用到主体 A 与 B。主体矩形按项目坐标传入。

- **极简纯同向** `SNAPPY_PURE_MOMENTUM`
  - 在两个主体间用同方向位移承接视线
  - const frame = DirectionalSlide.evaluateTransition(t, tCut, { preset: "SNAPPY_PURE_MOMENTUM", rectA, rectB });
  - 把 frame.out 和 frame.in 的 transformCss、visible、opacity 分别应用到主体 A 与 B。主体矩形按项目坐标传入。

- **12fps 抽帧** `POSTERIZED_12FPS_SHIFT`
  - 在两个主体间用同方向位移承接视线
  - const frame = DirectionalSlide.evaluateTransition(t, tCut, { preset: "POSTERIZED_12FPS_SHIFT", rectA, rectB });
  - 把 frame.out 和 frame.in 的 transformCss、visible、opacity 分别应用到主体 A 与 B。主体矩形按项目坐标传入。

### 虚拟摄影机 · `camera-motion`

源码 [camera-motion/camera-motion.js](./camera-motion/camera-motion.js)

- **微漂缓推** `SLOW_PUSH`
  - 静止展示产品时轻轻走近主体
  - 先加载 motion-core/motion-core.js。镜头包裹演员层，画幅负责裁切。主体和光标使用自己的事件时间。
  - const frame = CameraMotion.evaluate(t - shotStart, "SLOW_PUSH", { from, to, cursorAt });
  - from/to 为归一化坐标 [x,y]。跟拍的 cursorAt(localTime) 返回归一化光标坐标。用 CameraMotion.apply(camera, frame, { width, height }); 应用镜头。

- **呼吸缓拉** `SLOW_PULL`
  - 展示完细节后缓缓交代周围环境
  - 先加载 motion-core/motion-core.js。镜头包裹演员层，画幅负责裁切。主体和光标使用自己的事件时间。
  - const frame = CameraMotion.evaluate(t - shotStart, "SLOW_PULL", { from, to, cursorAt });
  - from/to 为归一化坐标 [x,y]。跟拍的 cursorAt(localTime) 返回归一化光标坐标。用 CameraMotion.apply(camera, frame, { width, height }); 应用镜头。

- **阻尼跟拍** `CURSOR_FOLLOW`
  - 用有限幅度跟随鼠标演示菜单操作
  - 先加载 motion-core/motion-core.js。镜头包裹演员层，画幅负责裁切。主体和光标使用自己的事件时间。
  - const frame = CameraMotion.evaluate(t - shotStart, "CURSOR_FOLLOW", { from, to, cursorAt });
  - from/to 为归一化坐标 [x,y]。跟拍的 cursorAt(localTime) 返回归一化光标坐标。用 CameraMotion.apply(camera, frame, { width, height }); 应用镜头。

- **双主体焦点平摇** `FOCUS_PAN`
  - 在同屏菜单与卡片之间平滑转移视线
  - 先加载 motion-core/motion-core.js。镜头包裹演员层，画幅负责裁切。主体和光标使用自己的事件时间。
  - const frame = CameraMotion.evaluate(t - shotStart, "FOCUS_PAN", { from, to, cursorAt });
  - from/to 为归一化坐标 [x,y]。跟拍的 cursorAt(localTime) 返回归一化光标坐标。用 CameraMotion.apply(camera, frame, { width, height }); 应用镜头。

- **重击全屏微震** `IMPACT_SHAKE`
  - 在点击、落点或撞击标记上叠加短促震感
  - 先加载 motion-core/motion-core.js。镜头包裹演员层，画幅负责裁切。主体和光标使用自己的事件时间。
  - const frame = CameraMotion.evaluate(t - shotStart, "IMPACT_SHAKE");
  - 从撞击标记开始采样，CameraMotion.apply(camera, { ...baseFrame, ...frame }, { width, height }); 可叠加在当前镜头上。

## 互动与界面

### 光标动作 · `Cursor-Motion-Library`

源码 [Cursor-Motion-Library/lib/motion.js](./Cursor-Motion-Library/lib/motion.js)

- **俏皮弹性拖拽** `ELASTIC_DRAG`
  - 在功能介绍里抓取并放下卡片或文档
  - 加载光标脚本和 lib/apple-theme.js、lib/shapes.js。
  - const cursorAt = CursorMotion.compilePreset("ELASTIC_DRAG");
  - 用 cursorAt(t - actionStart) 采样 x/y、angle、scaleX/scaleY 和 followers。用 CursorGlyphs.createCursor(svg).update(state, localTime) 渲染光标；子元素以 anchor 为归一化变换支点。可在 createClip 的动作数据里替换项目坐标。

- **桌面拖拽与轻摆** `DESKTOP_SWAY`
  - 模拟桌面上把文件拖到另一处并松手
  - 加载光标脚本和 lib/apple-theme.js、lib/shapes.js。
  - const cursorAt = CursorMotion.compilePreset("DESKTOP_SWAY");
  - 用 cursorAt(t - actionStart) 采样 x/y、angle、scaleX/scaleY 和 followers。用 CursorGlyphs.createCursor(svg).update(state, localTime) 渲染光标；子元素以 anchor 为归一化变换支点。可在 createClip 的动作数据里替换项目坐标。

- **柔和按键回弹** `SOFT_CLICK`
  - 点击按钮、导航入口或完成状态
  - 加载光标脚本和 lib/apple-theme.js、lib/shapes.js。
  - const cursorAt = CursorMotion.compilePreset("SOFT_CLICK");
  - 用 cursorAt(t - actionStart) 采样 x/y、angle、scaleX/scaleY 和 followers。用 CursorGlyphs.createCursor(svg).update(state, localTime) 渲染光标；子元素以 anchor 为归一化变换支点。可在 createClip 的动作数据里替换项目坐标。

- **弧形滑入** `CURVED_MOVE`
  - 把观众视线引向菜单、控件或焦点
  - 加载光标脚本和 lib/apple-theme.js、lib/shapes.js。
  - const cursorAt = CursorMotion.compilePreset("CURVED_MOVE");
  - 用 cursorAt(t - actionStart) 采样 x/y、angle、scaleX/scaleY 和 followers。用 CursorGlyphs.createCursor(svg).update(state, localTime) 渲染光标；子元素以 anchor 为归一化变换支点。可在 createClip 的动作数据里替换项目坐标。

- **轻巧甩尾退场** `LIGHT_EXIT`
  - 操作完成后让光标从画面边缘离开
  - 加载光标脚本和 lib/apple-theme.js、lib/shapes.js。
  - const cursorAt = CursorMotion.compilePreset("LIGHT_EXIT");
  - 用 cursorAt(t - actionStart) 采样 x/y、angle、scaleX/scaleY 和 followers。用 CursorGlyphs.createCursor(svg).update(state, localTime) 渲染光标；子元素以 anchor 为归一化变换支点。可在 createClip 的动作数据里替换项目坐标。

### 播放器外观 · `player-presets`

源码 [player-presets/player-presets.js](./player-presets/player-presets.js)

- **macOS 霓虹影院播放器** `MAC_NEON_CINEMA`
  - 展示成品视频、产品录屏或带品牌的画面
  - const player = PlayerPresets.mount("MAC_NEON_CINEMA", host);
  - 按预设的 transitionBezier 映射 0–1 的播放进度，调用 player.renderAt(t, { progress, timeText, mediaTime })。也可用 imageSrc 或 videoSrc 替换为项目画面。

- **无边框 4K 成品影院卡** `SLEEK_FRAMELESS_4K`
  - 展示成品视频、产品录屏或带品牌的画面
  - const player = PlayerPresets.mount("SLEEK_FRAMELESS_4K", host);
  - 按预设的 transitionBezier 映射 0–1 的播放进度，调用 player.renderAt(t, { progress, timeText, mediaTime })。也可用 imageSrc 或 videoSrc 替换为项目画面。

- **钛金属拟物硬件播放器** `TACTILE_TITANIUM_SLAB`
  - 展示成品视频、产品录屏或带品牌的画面
  - const player = PlayerPresets.mount("TACTILE_TITANIUM_SLAB", host);
  - 按预设的 transitionBezier 映射 0–1 的播放进度，调用 player.renderAt(t, { progress, timeText, mediaTime })。也可用 imageSrc 或 videoSrc 替换为项目画面。

## 背景与光学

### 背景主题 · `bg-presets`

源码 [bg-presets/bg-presets.js](./bg-presets/bg-presets.js)

- **日光极简网格桌面** `SUNLIT_GRID_DESK`
  - 为产品操作、卡片或界面演示铺设底层环境
  - 先加载 studio-grid-bg/studio-grid-bg.js 和 tree-shadow/tree-shadow.js。
  - const bg = BgPresets.mount("SUNLIT_GRID_DESK", { camera, stage });
  - 根据 transitionBezier 和 duration 对循环相位做往返缓动，并调用 bg.renderAt(easedPhase * duration)。

- **纯白极简网格** `PURE_WHITE_GRID`
  - 为产品操作、卡片或界面演示铺设底层环境
  - 先加载 studio-grid-bg/studio-grid-bg.js 和 tree-shadow/tree-shadow.js。
  - const bg = BgPresets.mount("PURE_WHITE_GRID", { camera, stage });
  - 根据 transitionBezier 和 duration 对循环相位做往返缓动，并调用 bg.renderAt(easedPhase * duration)。

- **暗黑工程网格桌面** `DARK_BLUEPRINT_DESK`
  - 为产品操作、卡片或界面演示铺设底层环境
  - 先加载 studio-grid-bg/studio-grid-bg.js 和 tree-shadow/tree-shadow.js。
  - const bg = BgPresets.mount("DARK_BLUEPRINT_DESK", { camera, stage });
  - 根据 transitionBezier 和 duration 对循环相位做往返缓动，并调用 bg.renderAt(easedPhase * duration)。

### 屏幕摩尔纹 · `screen-moire`

源码 [screen-moire/screen-moire.js](./screen-moire/screen-moire.js)

- **Shouzhuo 物理光学 (默认 · 全屏)** `SHOUZHUO_OPTICAL`
  - 在有屏幕的近景与推镜中模拟光学拍屏纹理
  - const optics = ScreenMoire.attach(null, { preset: "SHOUZHUO_OPTICAL", stage, width, height });
  - 用 transitionBezier 为 zoomLow → zoomHigh 做往返缓动，缩放屏幕主体后，用相同的 scale 调用 optics.update(t, { fx, fy, scale, rot, blur })。

- **微距单反屏摄 (强子像素 · 全屏)** `MACRO_LCD`
  - 在有屏幕的近景与推镜中模拟光学拍屏纹理
  - const optics = ScreenMoire.attach(null, { preset: "MACRO_LCD", stage, width, height });
  - 用 transitionBezier 为 zoomLow → zoomHigh 做往返缓动，缩放屏幕主体后，用相同的 scale 调用 optics.update(t, { fx, fy, scale, rot, blur })。

- **轻盈 OLED 光学微纹 (全屏)** `SUBTLE_OLED`
  - 在有屏幕的近景与推镜中模拟光学拍屏纹理
  - const optics = ScreenMoire.attach(null, { preset: "SUBTLE_OLED", stage, width, height });
  - 用 transitionBezier 为 zoomLow → zoomHigh 做往返缓动，缩放屏幕主体后，用相同的 scale 调用 optics.update(t, { fx, fy, scale, rot, blur })。

### 景深与电影质感 · `film-optics`

源码 [film-optics/film-optics.js](./film-optics/film-optics.js)

- **主体对焦 · 背景柔化** `RACK_FOCUS`
  - 推近主体时把背景过渡到柔焦，保持前景文字清晰
  - 先加载 motion-core/motion-core.js。指定画幅 stage、独立背景层 background，以及需要散光的局部发光层 highlights。
  - const optics = FilmOptics.mount("RACK_FOCUS", { stage, background, highlights });
  - optics.renderAt(t, { focus: FilmOptics.focusAt(t - focusStart, "RACK_FOCUS", fromFocus, toFocus) }); 焦点值 0–1，主体层保持清晰。

- **低强度电影质感** `SUBTLE_FILM`
  - 为多段镜头统一轻暗角、柔和高光与细颗粒
  - 先加载 motion-core/motion-core.js。指定画幅 stage、独立背景层 background，以及需要散光的局部发光层 highlights。
  - const optics = FilmOptics.mount("SUBTLE_FILM", { stage, background, highlights });
  - optics.renderAt(t, { focus: FilmOptics.focusAt(t - focusStart, "SUBTLE_FILM", fromFocus, toFocus) }); 焦点值 0–1，主体层保持清晰。

## 独立背景预设

### StudioGridBg

源码 [studio-grid-bg/studio-grid-bg.js](./studio-grid-bg/studio-grid-bg.js)

- **暖灰棚拍纸感** `STUDIO_WARM`
  - 为浅色产品和界面提供有定位线的棚拍底层
  - `StudioGridBg.mount(camera, { preset: "STUDIO_WARM", width, height })`。

- **纯白网格** `PURE_WHITE`
  - 展示轮廓及留白较多的浅色画面
  - `StudioGridBg.mount(camera, { preset: "PURE_WHITE", width, height })`。

- **深色工程网格** `DARK_STUDIO`
  - 为蓝图、设置面板和深色工具界面打底
  - `StudioGridBg.mount(camera, { preset: "DARK_STUDIO", width, height })`。

### TreeShadow

源码 [tree-shadow/tree-shadow.js](./tree-shadow/tree-shadow.js)

- **斜阳棕榈影** `SUNLIT_PALM`
  - 给静物和浅色界面增加有方向的自然光
  - `TreeShadow.mount(camera, { preset: "SUNLIT_PALM", width, height })`，逐帧调用返回对象的 `renderAt(t)`。

- **淡窗影** `SUBTLE_WINDOW`
  - 用柔和树影衬托静态卡片或文字
  - `TreeShadow.mount(camera, { preset: "SUBTLE_WINDOW", width, height })`，逐帧调用返回对象的 `renderAt(t)`。

- **高对比午后树影** `GOLDEN_HOUR`
  - 用较深、较清晰的树影强调午后光线
  - `TreeShadow.mount(camera, { preset: "GOLDEN_HOUR", width, height })`，逐帧调用返回对象的 `renderAt(t)`。

## 光标动作模板

数据 [Cursor-Motion-Library/data/action-presets.json](./Cursor-Motion-Library/data/action-presets.json)。从 `clips` 按 ID 取模板，按项目修改起点和落点。

- **入场、滑行与刹停** `move`
  - 表现光标进入、滑行和停在控件附近
  - `CursorMotion.compile(clips.find(clip => clip.id === "move"))`，按镜头局部时间采样。

- **悬停与切换手形** `hover`
  - 表现光标经过可点击区域时切换形状
  - `CursorMotion.compile(clips.find(clip => clip.id === "hover"))`，按镜头局部时间采样。

- **单击** `click`
  - 演示一次按钮或入口确认
  - `CursorMotion.compile(clips.find(clip => clip.id === "click"))`，按镜头局部时间采样。

- **双击** `double-click`
  - 演示双击打开文件或窗口
  - `CursorMotion.compile(clips.find(clip => clip.id === "double-click"))`，按镜头局部时间采样。

- **按住与松手** `hold`
  - 表现长按以及松手时的反馈
  - `CursorMotion.compile(clips.find(clip => clip.id === "hold"))`，按镜头局部时间采样。

- **接近、抓取、拖动与松手** `drag`
  - 演示抓取、移动和放下对象
  - `CursorMotion.compile(clips.find(clip => clip.id === "drag"))`，按镜头局部时间采样。

- **拖拽复制、链接与禁止** `drag-badges`
  - 演示拖动时切换复制、链接和禁止状态
  - `CursorMotion.compile(clips.find(clip => clip.id === "drag-badges"))`，按镜头局部时间采样。
