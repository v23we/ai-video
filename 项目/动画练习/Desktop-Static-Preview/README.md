# 《分身乏术》静态桌面

直接双击 `index.html`，离线查看原作品的壁纸、菜单栏、Dock、角色图标，以及办公和居家窗口。桌面状态取自原作约 12.85 秒，打开 Dock，使用固定的全景构图。页面加载完成后只绘制一次。

- `desktop-state.js`：桌面的尺寸、图标和窗口位置。
- `skin_modern.js`、`skin_kit.js`：原工程的桌面、菜单、图标和窗口绘制。
- `assets/sonoma.js`、`paint/`、`scenes/`：macOS Sonoma 壁纸、角色绘制和两个窗口内的场景。
- `static-camera.js`、`static-preview.js`：固定机位和静态 HTML 入口。

来源：[守拙 Shouzhuo / Shouzhuo-Video-Projects](https://github.com/Shouzhuo03/Shouzhuo-Video-Projects) 的 `01-split-desktop`。随包保留原作 CC BY 4.0 许可与第三方声明。此提取版省略了原片的时间轴、运镜、播放界面和音轨。

Dock 图标存放在 `assets/dock-icons.js`，是从 macOS 自带应用提取的透明 PNG。排列顺序由 `skin_modern.js` 中的 `DOCK_APPS` 定义。
