# Motion Curve Editor

可复用的 Canvas 位置、值和速度曲线编辑器。界面沿用 Motion Studio「同向动势」的浅色绘图区、黑色离场曲线、绿色入场曲线和圆形手柄。支持单段、多段、切点、比较曲线、播放头、悬停读数、拖动定位和键盘微调。

## 接入项目

加载 `motion-curve-editor.css` 和 `motion-curve-editor.js`。给画布的外层设置高度，例如 220px。用 `MotionCurveEditor.create()` 挂载，每次预览的参数或播放时间变化后调用 `draw()`。

```html
<link rel="stylesheet" href="./motion-curve-editor.css">
<div class="motion-curve-plot" style="height: 220px">
  <canvas id="motion-curve" tabindex="0" aria-label="动效曲线编辑器"></canvas>
</div>
<script src="./motion-curve-editor.js"></script>
```

```js
// renderAt、makeSampler 由项目提供，画布和预览复用同一个采样器。
let bezier = [0.42, 0, 0.58, 1];
let sampler = makeSampler(bezier);
let time = 0;
let mode = 'speed';

const editor = MotionCurveEditor.create({
  canvas: document.getElementById('motion-curve'),
  onChange(_segmentId, next) {
    bezier = next;
    sampler = makeSampler(bezier);
    update(time, mode);
  },
  onSeek(t) {
    pausePlayback();
    update(t, mode);
  },
});

function update(nextTime, nextMode) {
  time = nextTime;
  mode = nextMode;
  renderAt(time, sampler);
  editor.draw({
    key: 'intro',
    mode,
    time,
    unit: 'px/s',
    segments: [
      { id: 'intro', label: '入场', start: 0, duration: 0.5, distance: 320, bezier, sampler },
    ],
  });
}

update(0, mode);
```

- `sampler(u)` 接收 0–1 的段内时间，返回 `{ progress, slope }`。其中 `slope = d(progress)/du`。速度图用 `abs(slope × distance / duration)`，所以位移可用 `px/s`，缩放可用 `%/s`，角度可用 `°/s`。
- `segments` 按起始时间排列，每段的 `id` 唯一，时长大于零。段落可提供十六进制 `color`，以及 `comparison: { distance, sampler, color }` 作为只读叠加。支持用 `valueWeight` 为零位移段保留编辑空间。
- `time` 定位播放头，`sampleTime` 对齐抽帧后的采样。双段重叠时可传入 `cut`，指定主体切换时刻。所有时间使用秒。
- `onChange` 接收段 ID 和新的四项贝塞尔数组。通过 `onCommit` 在结束拖拽时统一刷新面板或记录撤销点。组件接管交互和绘制，项目负责应用参数与保存数据。
- 点击或拖动画布定位。选中手柄后，速度图横向调影响度、纵向调端点速度。按 `[`、`]` 选择手柄，方向键微调，按住 Shift 增大步长。销毁画布前调用 `editor.destroy()`。

接入实例可见 `studio/app.js`（推镜单段和双段）以及 `directional-slide/preview.html`（离场、入场和拆分 X/Y）。
