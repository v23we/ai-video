# `directional-slide`

**清脆同向位移动势 + 迪士尼前摇 / 后摇回弹转场库**（`FastPushBlur` 姊妹库）。

> 核心规则：
> - 当相邻两主体宽高 / 宽高比差异较大时，不做推镜，改用 **左 / 右 / 上 / 下** 同向短距离位移动势；
> - **全程无模糊、无移动缩放**；
> - **A 前摇（Anticipation）**：沿反方向极小蓄力（默认 `0.12s / 14px`，独立可关）后再沿目标方向短距加速至切点；
> - **B 对齐模式（`bAlignMode`: `'auto' | 'edge' | 'none' | 'center'`）**：
>   - `auto`（默认）：`↑` / `↓` 高度接近时按 A 切点前沿对齐；体型差过大（高度比 > `1.95` 或边差 > `220px`）或 `←` / `→` 时自动让 B 落位居中于屏幕正中；
>   - `edge`（按 A 对齐）：强制按动势 A 切点前沿（上/下/左/右）对齐 B 入场边；
>   - `none`（不对齐）：B 不对齐 A 边缘，保持自身几何位置沿同方向顺延切入；
>   - `center`（中心居中）：强制让 B 落位中心对齐屏幕正中 `(540, 960)`；
> - **B 后摇（Follow-Through Rebound）**：B 沿同方向滑入并略微越界，随后做反动势回弹落位（默认 `0.12s / 14px`，独立可关）；
> - 支持 **AE 风格交互式运动曲线编辑器**（`位置曲线` / `速度曲线`、**拆分 X/Y 独立轴曲线与副轴偏移**、悬停光标预览与**点击指定位置即时播放**）与以切点 `tCut` 为锚点的 **抽帧（`stepFps`）**。

## 内置预设（`PRESETS`）

| 预设名 | 特点 |
|---|---|
| `DISNEY_PREP_REBOUND`（默认 · 推荐） | A 前摇(`0.12s/14px`) + B 末端反动势后摇回弹(`0.12s/14px`)，切点顶边无缝对齐 |
| `OPENAI_CRISP_SHIFT` | 仅开启 A 前摇，B 顶边无缝接力后直接丝滑缓停 |
| `SNAPPY_PURE_MOMENTUM` | 关闭 A 前摇与 B 后摇，极简纯同向短位移硬切 |
| `POSTERIZED_12FPS_SHIFT` | 前摇 + 后摇回弹，叠加 `12fps` 统一抽帧节奏 |

## 快速接入

```html
<script src="../../../motion-libs/directional-slide/directional-slide.js"></script>
<script>
  const slide = DirectionalSlide.createDirectionalSlide({
    preset: 'DISNEY_PREP_REBOUND',
    direction: 'up', // 'left' | 'right' | 'up' | 'down'
    rectA: { top: 420, width: 860, height: 650 },
    rectB: { top: 416, width: 924, height: 868 },
    outStartOffset: 0,
    outAnticipation: { enabled: true, duration: 0.12, distance: 14 },
    outDuration: 0.20,
    outDistance: 64,
    inDuration: 0.30,
    inDistance: 64,
    inFollowThrough: { enabled: true, duration: 0.12, distance: 14 },
    stepFps: null, // 可选抽帧：null | 24 | 15 | 12 | 8
  });

  function renderAt(t) {
    const tr = slide.evaluateTransition(t, 2.75);

    act1El.style.display = tr.out.visible ? 'block' : 'none';
    act1El.style.opacity = tr.out.opacity.toFixed(3);
    act1El.style.transform = tr.out.transformCss;

    act2El.style.display = tr.in.visible ? 'block' : 'none';
    act2El.style.opacity = tr.in.opacity.toFixed(3);
    act2El.style.transform = tr.in.transformCss;
  }
</script>
```
