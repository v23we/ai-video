# FLORA — Image Editor Showcase (1:1 HTML/CSS/JS Recreation)

1:1 高精度纯代码复刻 FLORA 官方 37.37 秒（1920×1080 16:9）`Image Editor is now live in FLORA` 动效宣传片工程。

## 目录结构

```text
flora-image-editor/
├── scene/
│   ├── index.html               # 1920×1080 无限点阵画布舞台 + Cursor-Motion-Library SVG 光标层 + 交互预览播放条
│   ├── motion.js                # 确定性 37.371s 镜头运镜、CursorMotion / CursorSway 4 人协作光标物理驱动与全分镜编排
│   ├── luck-data.js             # 从原片精确提取的 44×15 像素花体 "Luck" 矢量 SVG 生成器
│   └── assets/
│       ├── hero-with-object.png # 从原片多帧亚像素对齐拼接的 2274×1080 1978 跳高海报（含 OBJECT）
│       └── hero-clean.png       # 从原片多帧亚像素对齐拼接的 2274×1080 1978 跳高海报（无 OBJECT）
├── audio/
│   └── soundtrack.m4a           # 原片无损提取音轨
├── reference/
│   └── source.mp4               # 参考原片
├── out/
│   ├── flora-image-editor-1080p.mp4 # 导出成品 1080p 60fps MP4（含原版音轨）
│   └── preview_frames/          # 27 个关键时间点 1080p 校准截帧
└── render.mjs                   # 零依赖无头 Chrome (CDP pipe) + FFmpeg 1080p MP4 导出脚本
```

## 浏览器实时预览

直接在 Chrome / Safari 打开 [scene/index.html](./scene/index.html) 即可实时观看（支持同步原版音轨）：

- `Space`：播放 / 暂停
- `←` / `→`：逐帧步进（按住 `Shift` 为 ±0.5s）
- 拖动底部进度条：任意时间点确定性跳转（`window.renderAt(t)`）
- 右侧 `🔊`：开关原版配乐

## Flora 动画调整

打开主片后点播放器上的「调动画」。右侧可选动作、填开始时间和持续时间，再调速度曲线、路径弧度或松手回弹。下方时间轴也能拖动动作和拉伸两端。四段连线、拉角缩小和拖动 Luck 使用共用动画库。属性面板滚动有 Flora 自带的距离参数。

- **手动**：修改立即反映在当前播放帧。满意后点「保存到 Flora」。如果用 Chrome 直接打开本地文件，首次保存时选择 `flora-image-editor` 工程文件夹。新版 Motion Studio 可直接保存。旧版服务可以重启，也可以在 Chrome 点「连接工程文件夹」。
- **AI 辅助**：选中动作后点「复制给 AI」，粘贴到 Codex，补上你想改的效果。Codex 修改 `scene/adjustments.js`。通过本地服务打开，或在离线面板里点「连接工程文件夹」后，面板会自动读取文件变动。相同参数都被改过时，面板提示并暂时保留手动值。
- **保存范围**：保存后的 `scene/adjustments.js` 会用于预览和下一次导出。这份设置属于 Flora。

### 摄影机与全局画板

在「调动画」里选择时间轴上的「摄影机」。按 `U` 展开有关键帧的属性，按 `P` 看位置，按 `S` 看缩放。参数直接在轨道左侧。拖时间轴上沿可以调整高度，浏览器会记住你调整的高度。

- 点「位置」或「缩放」旁的菱形，在当前帧记录对应属性。开「自动打点」后，拖框会记录位置，拉右下角会记录倍率。中心十字、对齐参考线和坐标可以帮助定位，右下角是主片预览。
- 拖镜头条会在当前分镜内移动两条属性轨的关键帧。拖单个菱形只调整这一点，切镜边界的关键帧固定。选中关键帧后可删除，用 `⌘Z` 撤销，用 `⌘⇧Z` 重做。
- 选中一个点并打开「曲线」，可查看进到该点的速度和变化进度，拖动手柄时主片实时应用。
- 点时间尺定位，或在时间轴工具栏输入秒数和时间码。`00:05:30` 是 5 秒 30 帧（60 fps）。按 `+` 或 `=` 放大时间轴，按 `−` 缩小，按 `0` 回到全片。空格从播放头所在帧继续，点「回到开头」可重新看片。
- 点「保存到 Flora」或「复制给 AI」。摄影机的 `position`、`scale` 和动作设置共用 `scene/adjustments.js`，并用于下次导出。摄影机关键帧的 `time` 与主时间轴一致。

### 连线光标

点击「连接线」轨道上的任意一段进入光标路径编辑。拖画板上的菱形可以改变路线，点「在当前帧加点」会在按下与松手之间记录一个经过点。起点和接点是连线端口，拖动过程中线头跟随光标，松手时接到目标端口。

「光标事件」轨道上的按下、松手和单击可以分别拖动，也可以输入秒数。菜单和编辑状态跟随对应的单击，摄影机按主时间轴独立播放。手动设置和 Codex 共用 `scene/adjustments.js`。每个经过点的 `at` 是按下到松手之间的相对进度，`x` 和 `y` 是画板坐标。

## 重新导出 1080p MP4

无需安装 `node_modules`（脚本使用 Node 22 原生 CDP 管道直连本地 Chrome 与 `ffmpeg`）：

```bash
# 导出 27 张 1920×1080 关键帧快照（约 15 秒）
node render.mjs --preview

# 导出完整 37.37s 1920×1080 @ 60fps 高码率 MP4（含原版音轨）
node render.mjs --fps 60

# 或导出 30fps（体积更小，速度更快）
node render.mjs --fps 30 --out out/flora-image-editor-30fps.mp4
```
