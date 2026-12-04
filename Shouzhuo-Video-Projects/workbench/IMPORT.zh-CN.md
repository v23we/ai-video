# 把 HTML 动画接进工作台

从 [卡片动效示例](examples/card-study/) 复制一份项目文件夹。保留清单和桥接脚本，将动画画面换成自己的。工作台支持用 DOM、SVG 或 Canvas 渲染，素材可以跟随项目按相对路径载入。

### 项目清单

在项目根目录放置 `motion.project.json`。时序使用从 0 开始的源帧。

| 字段 | 用途 |
| --- | --- |
| `format` | 固定为 `motion-workbench/v1` |
| `id` | 项目的稳定 ID，使用字母、数字、横线和下划线 |
| `title`、`entry` | 项目名称和 HTML 入口的相对路径 |
| `width`、`height`、`fps`、`durationFrames` | 画布尺寸、源 FPS 和源总帧数 |
| `shots` | 镜头段，每项有 `id`、`label`、`startFrame`、`durationFrames` |
| `markers` | 定位标记，每项有 `id`、`label`、`startFrame` |
| `clips` | 可调整的动作段，每项有 `id`、`label`、`track`、`kind`、`startFrame`、`durationFrames` |

给动作填写 `bezier: [x1, y1, x2, y2]` 以启用曲线编辑。用 `properties` 声明可调整的数值，例如位移、旋转、透明度和缩放。每项属性使用 `id`、`label`、`default`、`min`、`max` 和可选的 `step`。可在 [示例清单](examples/card-study/motion.project.json) 查看完整写法。

### 渲染接口

入口 HTML 加载示例中的 `motion-bridge.js`，然后在动画脚本中调用：

```js
MotionWorkbench.connect({
  configure({ fps, durationFrames, clips }) {
    // 收到解析后的源帧率、总帧数和动作。保存本次调用的结果。
    // 每个动作带有 startFrame、durationFrames、bezier 和 params。
  },
  seek(seconds) {
    // 按源时间绘制当前画面。可以返回 Promise。
    // 用 seconds * fps 得到源帧，支持向前、向后和任意跳转。
  }
});
```

`configure` 接收的每个动作含有当前编辑后的值。渲染脚本需要使用这些值计算每一帧。[示例动画脚本](examples/card-study/animation.js) 展示了怎样在指定帧合成入场、滑动和出场。对于依赖自动播放的现有脚本，先把逻辑改成可按时间绘制，再接入这一接口。

### 导入和继续编辑

在工作台点击「导入项目」并选择整个文件夹。单个项目最多支持 3000 个文件和 256 MB。项目在预览沙盒中加载，建议将可运行的 HTML、脚本、样式和素材一起放入文件夹。用构建工具生成的应用，导入其可直接运行的构建产物。

关闭本地工作台服务后，重新选择项目文件夹即可继续。项目 ID 相同时，会恢复浏览器保存的调整。可在「配置」页下载调整 JSON 以便备份或带到另一台电脑。
