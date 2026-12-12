# Code Film · 代码短片工程

当前只有空场景和两个静态校准视图。1920 × 1080、30 fps、6 秒均为测试值。第 3 秒从 1× 切到 1.6×，方便检查取景和切点。剧本、分镜、角色、正式事件和素材尚未添加。关闭校准网格后看到空底色是预期结果。

## 运行

保留工程与仓库 motion-libs 的相对位置。使用 Node.js 22.12+，无需安装 npm 依赖。在仓库根目录运行

```powershell
Set-Location .\项目\code-film
npm start
```

打开 [本地预览](http://127.0.0.1:3476/)，Ctrl+C 停止。端口占用时先设置 `$env:PORT=3477`。请通过 HTTP 打开，双击 HTML 无法加载模块和保存配置。

- 空格播放或暂停，左右方向键步进一帧。进度条按帧定位，竖线表示切点。右侧下拉框跳到镜头首帧。
- G 切换上帝视角。青色轮廓标示当前摄影机覆盖范围，圆点对应左上角。C 进入纯净画面，C 或 Esc 返回。可用 [3 秒纯净预览](http://127.0.0.1:3476/?clean&t=3) 定位。
- 检查器修改当前镜头的起始参数，实时取景显示应用运动和跟随后的位置。有效值自动保存到 Tune/overrides.json，只覆盖编辑过的字段。导出重新读取该文件。“还原本镜头”只清除该镜头的覆盖。更换校准镜头 ID 前先还原或同步调整这个文件。
- 关闭循环后停在末帧。导出始终隐藏校准网格、视野轮廓和控件。

## 模块与数据流

| 目录 | 内容 |
| --- | --- |
| Composition | settings.js 管理分辨率、帧率、时长、背景与可选卡点，engine.js 供预览及导出共用 |
| Story | 空剧本、分镜与事件列表 |
| Scenes | 场景注册表、世界坐标容器和挂载逻辑 |
| Components | SVG 对象、指针、文字及选中框的显示适配 |
| Characters | 角色配置表。场景对象通过 character 引用，实例字段优先 |
| Camera | 对数缩放、摄像机位移、三轴旋转、跟随、透视及取景范围反算 |
| Shots | 切点、场景、初始取景、运动事件引用与跟随目标 |
| Timeline | 用 BeatSheet 和 MotionTimeline 编译时间依赖，按绝对时间采样并发动作 |
| Motion | 复用 MotionCore、CursorDragReference、CursorTyping 等公共接口 |
| Tune | 曲线、快门采样数、指针覆盖与镜头参数范围 |
| Assets | 已确认的图像、字体与音频资源位置 |
| Preview | 仅本机的服务、控制条、检查器和校准辅助线 |
| Render | 复用 motion-libs/exporter/chromium.mjs 的逐帧截图，支持 PNG 及 FFmpeg 管道 |
| Tests | 独立的浏览器探针和临时几何对象，仅测试时挂载 |

## 添加已确认内容

1. 在 Scenes/index.js 注册场景。objects 以对象 ID 为键，普通对象提供 `mount(group, svg)`，在 SVG 组内创建局部图形，可返回 `pose => {...}` 更新函数。抓取点是局部原点。位置、角度、大小和透明度用 pose 的 x、y、angle、scale、opacity 表示。更新函数要完全由当前姿态决定，避免累加上帧状态。指针对象写作 `{ type: 'cursor' }`，可设置 label、badgeStyle、textAt 和 textStyle。
2. 在 Story/index.js 的 events 填事件。时间单位为秒，角度单位为度，世界坐标从左上角向右、向下递增。以下仅示意数据接口，工程未加载这些动作。

```js
[
  { id: 'move', at: 0, target: 'pointer', action: 'glide',
    options: { from: [420, 540], to: [930, 540] } },
  { id: 'pan', at: { ref: 'move', point: 'peak' }, duration: .42, curve: 'whip' },
  { id: 'mark', at: { ref: 'move', point: 'arrival', offset: .05 } },
  { id: 'scale', at: { ref: 'mark', point: 'start' }, duration: .6,
    target: 'item', from: { scale: 1 }, to: { scale: 1.1 }, curve: 'spring' }
]
```

3. 在 Shots/index.js 设置镜头。示例 `moves: [{ event: 'pan', to: { x: 930, zoom: 1.2, ry: -8 } }]`。镜头的 at 同样可引用事件，如 `{ ref: 'pan', point: 'end' }`。第一镜从 0 开始，后续切点递增。可用 `follow: { target: 'pointer', lag: .16, weight: .4, offset: [0, 0] }` 跟随。weight 控制位置混合比例，lag 沿用公共相机的有限历史采样。相机只改变世界容器矩阵，景别由合成宽度除以 zoom 得到。
4. Tune/index.js 支持 pan、whip、spring。事件也可用 `curve: [.3, 0, .6, 1]`、`curve: { damping: .65, frequency: 2.5 }` 或 linear。快门为一帧的曝光比例，0 关闭，开启后默认合成 6 个子帧，采样范围限制在当前镜头内。景深由 FilmOptics 提供，平视使用径向遮罩，倾斜使用随镜头旋转的焦平面遮罩，属于平面景深模拟。

开始、结束用 start、end。arrival 取首次进入终点 1% 距离的时刻，peak 取最大位移速度时刻。按原指针轨迹或运动进度曲线划分 512 段估算。无位移时默认以结束为到达点。可写 `milestones: { arrival: .4, peak: { progress: .25 } }` 显式覆盖。事件可前向引用，循环和越界会报错。动作结束后保持末态，同对象同属性由较晚开始的动作接管。修改源码后刷新页面重新编译。

[指针动作库](../../motion-libs/cursor-drag-reference/README.md) 的 action ID 可直接使用，包括 glide、click、drag-short、object-drag-long、grab、ungrab、badge、thinking、thinking-pop 和 thinking-glass。完整拖拽事件通过 object 指定被拖对象。typing 使用事件 text 和 CursorTyping 的原生时序。参数优先级从低到高为公共默认值、tune.cursor[action]、事件 options、事件 duration。无需修改公共文件。当前项目不依赖参考片的源码、素材或 node_modules。

## 出帧和检查

在本工程目录执行。每次使用新的目录或文件名，以免覆盖已有成果。渲染命令自带临时只读服务，无需先启动预览。

```powershell
npm test
npm run render -- --at 1.125 --out out/still.png
npm run render -- --from 2.96 --to 3.05 --frames out/frames
npm run render -- --from 0 --to 0.1 --out out/sample.mp4
```

- 单帧可取非整数帧时间。序列和视频按 [from, to) 取全局帧号，省略范围时覆盖合成全长。PNG 旁有同名 JSON，含时间、镜头、相机、视野四角和采样数，方便后期处理。MP4 可追加 `--audio Assets/music.wav`，从同一时间截取音频，短音频补静音。
- 浏览器可用 `await window.animationReady`、`await window.renderAt(1.125)` 和 `window.inspectMotionFrame()` 检查纯净帧。外部程序使用 `/?capture`。正式输出需要 Chrome 或 Edge，MP4 另需带 libx264 的 FFmpeg。可设置 CHROME_BIN、FFMPEG_BIN。Windows 也会查找本机 Eagle 插件中的 FFmpeg。
- npm test 使用独立的 out/test-* 参数文件。当前测试针对初始化校准视图，替换校准镜头后请同步修改对应断言。检查动作依赖、指针、播放、自动保存、投影与乱序跳帧。状态须完全一致，GPU 模糊合成的像素取整允许少量误差。
