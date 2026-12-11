# macOS 静态桌面

双击 `index.html` 可离线查看桌面全景。背景使用 macOS Big Sur 日间海岸壁纸，保留菜单栏和 Dock。页面加载完成后绘制一次。

- `desktop-state.js`：桌面尺寸和空桌面状态。
- `skin_modern.js`、`skin_kit.js`：原工程的桌面、菜单、图标和窗口绘制。
- `assets/big-sur-day.jpg` 保存当前壁纸。`paint/` 和 `scenes/` 保留原作品的角色绘制和窗口场景素材。
- `static-camera.js`、`static-preview.js`：固定机位和静态 HTML 入口。

来源：[守拙 Shouzhuo / Shouzhuo-Video-Projects](https://github.com/Shouzhuo03/Shouzhuo-Video-Projects) 的 `01-split-desktop`。随包保留原作 CC BY 4.0 许可与第三方声明。此提取版省略了原片的时间轴、运镜、播放界面和音轨。

Dock 图标存放在 `assets/dock-icons.js`，是从 macOS 自带应用提取的透明 PNG。排列顺序由 `skin_modern.js` 中的 `DOCK_APPS` 定义。
