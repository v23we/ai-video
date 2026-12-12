# ChatGPT Astra 6.3 · Code Film

竖屏概念动效，1080 × 1920，60 fps，12 秒，无声。打开 out/ChatGPT-Astra-6.3.html 即可离线循环预览。离线版的调节只在本次打开期间生效。

空格播放或暂停，R 重播，左右方向键逐帧查看，C 进入纯净画面，Esc 返回。拖动底部时间轴可定位到任意帧。右侧菜单可直接跳到七个阶段，G 切换上帝视角。

| 时间 | 画面 | 重点调节项 |
| --- | --- | --- |
| 0–4.5 秒 | 红、绿、橙拖入七个组件，蓝色接手 | carries、grip、weight |
| 4.5–6 秒 | 点击后输入「让我们开始吧。」 | input |
| 6–6.8 秒 | 推进到发送按钮 | camera |
| 6.8–7.7 秒 | 按压、箭头上移一轮 | send |
| 7.7–8.8 秒 | 蓝色按钮放大淡出，黑色标志居中 | send、brand |
| 8.8–10.5 秒 | 标志上移，两行文字交错揭示 | brand |
| 10.5–12 秒 | 居中定格 | timing.hold、合成时长 |

## 调整

- Tune/astra.js 集中设置位置、字体、摇曳、弹簧、阻尼、镜头、打字和遮罩。所有长度均为合成像素，时间单位为秒。输入内容中每个字和标点各对应一次按键。
- Characters/index.js 设置四个指针的颜色、大小、移动力度和离场位置。Story/index.js 控制动作和衔接。Shots/index.js 控制取景。
- 输入框、文字、图标和按钮位于 Components/interface.js，品牌标志和字符入场位于 Components/brand.js。字体和图标来源参见 Assets/README.md。
- 预览右侧调整的是所选镜头的起始取景。单独调整一段后请复查前后镜头衔接。连续推镜优先修改 Tune/astra.js 的 camera。

## 运行与导出

工程支持放在 ai-video 的 motion-libs/code-film 或 项目/code-film 下。使用同一仓库中的公共动效库。需要 Node.js 22.12 或更高版本。进入当前工程目录后运行以下命令。

| 命令 | 用途 |
| --- | --- |
| npm start | 打开 http://127.0.0.1:3476/?play 预览，镜头修改自动保存 |
| npm run offline | 重新生成可双击预览的单文件 HTML |
| npm test | 检查抓取点、吸附、播放、跳帧、镜头、定格和重播 |
| npm run render -- --at 7.2 --out out/send.png | 导出单帧 |
| npm run render -- --out out/film.mp4 | 导出完整无声视频，需要 Chrome 或 Edge 以及 FFmpeg |

渲染命令需要未占用的输出文件名。可通过 CHROME_BIN 和 FFMPEG_BIN 指定本机程序位置。
