# 标准视频项目模板

复制整个 `starter` 到 `项目/你的项目名`。在仓库根目录运行 `node motion-libs/studio/server.mjs`，打开 [模板整片预览](http://127.0.0.1:3457/项目/starter/scene/index.html)。预览地址中的项目名换成复制后的目录名即可。

| 文件 | 内容 |
|---|---|
| `project.json` | 预览入口、卡点表路径、默认画幅及帧率 |
| `scene/content.json` | 品牌、画面文案、字幕、可选图片。图片路径相对于 `scene/`，项目素材可放在 `assets/` |
| `scene/script.json` | 入场、屏幕和字幕切换、对焦、微震、独立镜头与光标动作 |
| `audio/beats.json` | BPM、片长、拍号、关键卡点与配乐配置 |
| `audio/soundtrack.wav` | 模板自带的 120 BPM 示例音乐，可替换 |
| `scene/index.html`、`render.js`、`style.css` | 共用预览页面与按秒采样的渲染入口 |

## 卡点时间表

`duration` 是片长秒数，`firstBeatAt` 是第 1 小节第 1 拍在项目中的秒数，`beatsPerBar` 默认为 4。每个卡点有唯一 `id`，写绝对秒数 `time` 或从 1 开始的 `bar` 和 `beat`。省略 `beat` 时取该小节第一拍，也可用 `beat: 2.5` 表示第 2 拍后的半拍。变速或自由速度的音乐可以直接写秒数。

```json
{ "id": "tap", "bar": 2, "beat": 3, "kind": "impact", "label": "点击重音" }
```

`kind` 支持 `beat`、`impact`、`turn`、`cut`、`caption`。`soundtrack.file` 相对于卡点表，配乐从项目第 0 秒开始。若只需无声项目，把 `soundtrack` 设为 `null`。

## 用提示词编排整片

> 读取本项目的 `scene/content.json`、`scene/script.json`、`audio/beats.json` 和 `motion-libs/PRESET-CATALOG.md`。按内容安排表演和独立镜头。把入场、切镜、点击重击和字幕切换的 `at` 指向卡点 ID。调过的手感直接引用总菜单中的预设标识。先填内容和剧本，使用模板的预览入口检查三种画幅下的构图与节拍。

- `events` 可以在同一时间更新 `screen`、`caption`、`focus` 和 `shake`。首屏从 0 秒开始，`enter` 是入场时长，`caption: null` 清除字幕。景深目标 `focus` 从 0 到 1。
- `shots` 选择摄影机预设，可提供标准化坐标 `from`、`to` 和 `overrides`。跟拍读取独立的 `cursor` 轨道，微震则由事件触发并叠加到当前镜头。
- `look` 选择整片光学预设。光学层作用于背景、标记的高光和成片画幅，字幕保持清晰。
- 模板内置摄影机、光学和光标预设调用。需要播放器、背景主题或转场时，按[总菜单](../../motion-libs/PRESET-CATALOG.md)加载对应库，在 `renderAt(t)` 内按剧本时间采样。

预览控制条中的「卡点」会显示可点击的标记，「配乐」会随播放、暂停、跳转和循环同步。可在预览地址添加 `?aspect=9:16` 或 `?aspect=3:4` 核对其他画幅。

## 导出

在仓库根目录运行以下命令。需要 Node.js 22+、Chrome 或 Chromium，以及包含 `libx264` 的 FFmpeg。非标准安装位置可通过 `CHROME_BIN` 和 `FFMPEG_BIN` 指定。[FFmpeg 下载](https://ffmpeg.org/download.html)

```sh
node motion-libs/exporter/render.mjs "项目/starter"
node motion-libs/exporter/render.mjs "项目/starter" --from 5 --to 8 --aspect 9:16 --mute --out "项目/starter/out/check.mp4"
```

省略 `--from` 或 `--to` 会使用片头或片尾。首帧采样 `--from` 的时间，后续按固定帧率采样到 `--to` 之前。配乐从同一秒数截入。默认输出到项目 `out/video.mp4`。支持 `--aspect 16:9`、`9:16`、`3:4`、`--fps` 和 `--audio`。临时文件与成片位于同一个输出目录，编码完成后才更新正式文件。
