# 标准视频项目模板

复制整个 `starter` 到 `项目/你的项目名`。在仓库根目录运行 `node motion-libs/studio/server.mjs`，打开 [模板整片预览](http://127.0.0.1:3457/项目/starter/scene/index.html)。预览地址中的项目名换成复制后的目录名即可。

| 文件 | 内容 |
|---|---|
| `project.json` | 预览入口、卡点表和镜头锁路径、默认画幅及帧率 |
| `scene/content.json` | 品牌、画面文案、字幕、可选图片。图片路径相对于 `scene/`，项目素材可放在 `assets/` |
| `scene/script.json` | 语义事件、复合行为、镜头配方、全片风格，以及独立摄影机和光标轨道 |
| `scene/locks.json` | 已确认镜头的范围与渲染配置指纹，由导演命令维护 |
| `audio/beats.json` | BPM、片长、拍号、关键卡点与配乐配置 |
| `audio/soundtrack.wav` | 模板自带的 120 BPM 示例音乐，可替换 |
| `scene/index.html`、`render.js`、`style.css` | 共用预览页面与按秒采样的渲染入口 |

## 卡点时间表

`duration` 是片长秒数，`firstBeatAt` 是第 1 小节第 1 拍在项目中的秒数，`beatsPerBar` 默认为 4。每个卡点有唯一 `id`，写绝对秒数 `time` 或从 1 开始的 `bar` 和 `beat`。省略 `beat` 时取该小节第一拍，也可用 `beat: 2.5` 表示第 2 拍后的半拍。变速或自由速度的音乐可以直接写秒数。

```json
{ "id": "tap", "bar": 2, "beat": 3, "kind": "impact", "label": "点击重音" }
```

`kind` 支持 `beat`、`impact`、`turn`、`cut`、`caption`。在 `tempoChanges` 写入按小节递增的变速点，例如 `[{ "bar": 3, "bpm": 96 }]`。`soundtrack.file` 相对于卡点表，配乐从项目第 0 秒开始。若只需无声项目，把 `soundtrack` 设为 `null`。

## 用提示词编排整片

> 读取 Motion Director Skill、总菜单、当前剧本、卡点表和镜头锁。先确定叙事重点、风格与音乐，再用镜头配方和复合行为安排表演。因果动作用动作 ID 连接，重音用 `lockBeat` 校验。局部反馈先制成候选剧本，通过目标镜头的检查后再应用。按实际速度审片，再检查不同画幅的构图。

[Motion Director Skill](../../motion-libs/skills/motion-director/SKILL.md) · [全库总菜单](../../motion-libs/PRESET-CATALOG.md)

- `events` 可以在同一时间更新 `screen`、`caption`、`focus` 和 `shake`。首屏从 0 秒开始，`enter` 是入场时长，`caption: null` 清除字幕。景深目标 `focus` 从 0 到 1。
- `shots` 选择摄影机预设，用稳定的 `id` 标记镜头。镜头区间从起点到下一镜头或片尾。可提供标准化坐标 `from`、`to`、倾斜角 `tiltFrom`、`tiltTo` 和 `overrides`。跟拍读取独立的 `cursor` 轨道，微震由事件叠加到当前镜头。
- `behaviors` 用 `preset`、`target`、`at` 安排复合行为。模板绑定 `card`、`menu`、`performance` 和 `caption`，用 `menu.0` 等索引给各菜单行安排抓取和让位。行为可传 `params`、`input`，同一对象的两个行为需排开。卡片支持数字、进度以及输入、等待和流式文字滚动。
- `recipes` 用 `{ "recipe": "BRAND_OUTRO", "id": "outro", "at": "endline", "duration": 2 }` 生成镜头及配套事件。可用 `camera` 覆盖机位，或以 `behaviorAt` 把配方中的动作绑到光标或配乐。
- `style` 选择 `INDUSTRIAL_MINIMAL` 或 `DARK_EDITORIAL`，应用模板色彩排版、行为参数与镜头配方默认值。`look` 可覆盖影片光学默认值。
- 模板内置摄影机、光学和光标预设调用。需要播放器、背景主题或转场时，按[总菜单](../../motion-libs/PRESET-CATALOG.md)加载对应库，在 `renderAt(t)` 内按剧本时间采样。

预览控制条中的「卡点」会显示可点击的标记，「配乐」会随播放、暂停、跳转和循环同步。「镜头」下拉框可循环检查单个命名镜头，其音轨从原片段起点播放。也可用 `?shot=interaction&aspect=9:16` 直接打开镜头和画幅。

## 动作依赖与局部修改

各轨道共用一份动作 ID。除秒数和卡点 ID 外，`at` 支持 `{ "beat": "tap", "offset": -0.12 }`，也支持引用已命名的动作。可引用 `start`、`end` 及资产提供的 `arrival`、`peak`、`release`、`state`。复合行为计算自己的时间点，光标移动提供抵达时间，按压动作提供释放时间。自定义动作可用 `milestones` 声明距起点的秒数或 `{ "progress": 0.5 }`。行为的 `timeWarp` 用一组「输入进度、采样进度」节点调整局部节奏，关联时间点也会重算。

```json
{ "id": "tap-button", "type": "click", "at": { "ref": "reach-card", "point": "arrival" } }
```

模板的 `impact` 依赖 `tap-button.start`，同时用 `lockBeat: "tap"` 固定为 3.000 秒。调整光标速度后，编译器会重算依赖，遇到冲突会报告计算时间和音乐时间。

```sh
node motion-libs/director/project-cli.mjs list "项目/starter"
node motion-libs/director/project-cli.mjs lock "项目/starter" --shot result
node motion-libs/director/project-cli.mjs edit "项目/starter" --shot interaction --script candidate.json
node motion-libs/director/project-cli.mjs edit "项目/starter" --shot interaction --script candidate.json --write
node motion-libs/director/project-cli.mjs check "项目/starter"
```

也可用 `--content` 检查候选文案。局部编辑会拒绝影响其他镜头的改动，包括共享状态和时间边界。锁定校验覆盖解析后的时间、镜头和表演配置、可见文案、素材引用和风格。替换同路径素材或修改 CSS 和渲染代码时复查关键帧。需要重做已确认镜头时，先用 `unlock --shot ID` 解锁。用 Git 保存审片版本，通过 `git diff` 对比配置，必要时将旧版本的剧本或文案作为候选文件重新校验。

## 导出

在仓库根目录运行以下命令。需要 Node.js 22+、Chrome 或 Chromium，以及包含 `libx264` 的 FFmpeg。非标准安装位置可通过 `CHROME_BIN` 和 `FFMPEG_BIN` 指定。[FFmpeg 下载](https://ffmpeg.org/download.html)

```sh
node motion-libs/exporter/render.mjs "项目/starter"
node motion-libs/exporter/render.mjs "项目/starter" --from 5 --to 8 --aspect 9:16 --mute --out "项目/starter/out/check.mp4"
node motion-libs/exporter/render.mjs "项目/starter" --shot interaction
node motion-libs/exporter/render.mjs "项目/starter" --audit
```

省略 `--from` 或 `--to` 会使用片头或片尾。首帧采样 `--from` 的时间，后续按固定帧率采样到 `--to` 之前。配乐从同一秒数截入。默认输出到项目 `out/video.mp4`。支持 `--aspect 16:9`、`9:16`、`3:4`、`--fps` 和 `--audio`。临时文件与成片位于同一个输出目录，编码完成后才更新正式文件。

`--shot ID` 直接使用镜头区间，默认写入 `out/shot-ID.mp4`。`--audit` 在 Chromium 核对动作依赖、镜头锁和三种画幅的抽样关键帧，报告超出画幅或被卡片边界裁切的文字。可加 `--shot` 或 `--aspect` 缩小范围。遮挡意图、风格一致性和正常播放时的节奏仍由审片判断。
