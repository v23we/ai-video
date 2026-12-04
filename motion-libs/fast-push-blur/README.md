# `fast-push-blur`

速度耦合的**快速推镜（Fast Push-in）与推镜切主体转场高斯模糊库**（AE Speed Graph 物理速度曲线）。

> 约定：**仅在快速推镜 / 推镜切换主体镜头中使用**，常规慢推、拉镜、硬切近景不启用。

## 三种速度曲线（`mode`）

默认采用 AE 72% 影响度的平滑对称三次贝塞尔速度曲线 `cubic-bezier(0.72, 0, 0.28, 1)`，高斯模糊半径与瞬时运镜速度 1:1 严格耦合：

| 模式 `mode` | 适用场景 | 速度 & 高斯模糊曲线形状 | 特征 |
|---|---|---|---|
| `'bell'`（默认） | **单主体快速推镜** | **两边低、中间高**（`0 → 峰值 15px → 0`） | 起幅慢入清晰 → 中点 `u=0.5` 达到最高推速与峰值模糊 → 落幅丝滑刹停合焦 |
| `'out'` | **推镜切主体 · 第一主体离场** | **左低右高**（`0 → 峰值 15px`） | 精准取钟形曲线左半段，从静止平滑加速冲向切点 `tCut`，切点瞬间达峰值模糊 |
| `'in'` | **推镜切主体 · 第二主体入场** | **左高右低**（`峰值 15px → 0`） | 精准取钟形曲线右半段，在切点 `tCut` 以最高速与峰值模糊无缝承接动势（C² 连续），随后丝滑减速合焦 |

## 内置预设（`PRESETS`）

| 预设名 | `mode` | 默认时长 | 峰值模糊（`1920px` 高） | 说明 |
|---|---|---|---|---|
| `VOX_FAST_PUSH_12F`（默认） | `'bell'` | `0.500s`（`30f @ 60fps`） | `15.0px` + `1.032` 柔光 | 单主体两边低中间高标准急推 |
| `VOX_FAST_PUSH_10F` | `'bell'` | `0.417s`（`25f @ 60fps`） | `15.0px` + `1.032` 柔光 | 更紧凑的单主体急推 |
| `VOX_SWITCH_OUT` | `'out'` | `0.250s`（`15f @ 60fps`） | `15.0px` + `1.032` 柔光 | 推镜切主体 · 第一主体离场（左低右高） |
| `VOX_SWITCH_IN` | `'in'` | `0.250s`（`15f @ 60fps`） | `15.0px` + `1.032` 柔光 | 推镜切主体 · 第二主体入场（左高右低） |
| `VOX_POSTERIZED_12FPS` | `'bell'` | `0.500s`（量化 `12fps`） | `15.0px` + `1.032` 柔光 | 12fps 抽帧节奏版本 |

## 工作台参数

工作台提供「单主体」和「推镜切主体」两个入口。时长和抽帧独立设置，旧项目仍可引用原预设 ID。

- **推镜幅度**（`pushAmount`）以镜头原定的缩放增量为基准。`1` 表示 100%，`0.5` 推一半，`0` 保持起幅的缩放。比如原定从 1× 推到 1.6×，幅度 50% 时落幅为 1.3×。推镜切主体时，两段共用一个幅度，并基于相同的切点缩放衔接。
- **抽帧**（`stepFps`）可设为 `null`、`24` 或 `12`。配合切主体时，离场最后一档停在切点缩放，入场从同样的缩放接起。
- 推镜幅度影响缩放，峰值模糊单独控制。

## 用法

### 1. 单主体快速推镜（两边低、中间高）
```js
const fastPush = FastPushBlur.createFastPush({ preset: 'VOX_FAST_PUSH_12F' });

// mode 默认 'bell'（两边低、中间高）
const cam = fastPush.interpolateCamera(
  t,
  4.76,
  { fx: 540, fy: 895, scale: 0.96, rot: 0 },
  { fx: 636, fy: 1214, scale: 1.44, rot: 0.35 },
  { settle: { fx: 8, fy: 10, scale: 0.05, rot: -0.2 }, settleEnd: 6.24 }
);
```

### 2. 推镜切换主体（第一主体左低右高 → 切点 `tCut` → 第二主体左高右低）
```js
const cam = fastPush.interpolateTransition(
  t,
  12.56, // 切换主体的切点时间 tCut
  {
    // 第一主体离场（自动使用 mode: 'out'，左低右高）
    from: { fx: 710, fy: 1322, scale: 1.68, rot: -0.1 },
    to:   { fx: 615, fy: 1120, scale: 2.38, rot: -0.65 },
    duration: 0.25,
  },
  {
    // 第二主体入场（自动使用 mode: 'in'，左高右低）
    from: { fx: 540, fy: 895, scale: 0.88, rot: 0.45 },
    to:   { fx: 540, fy: 685, scale: 1.54, rot: 0 },
    duration: 0.30,
    settle: { fx: 0, fy: 0, scale: 0.04, rot: 0 },
    settleEnd: 13.80,
  }
);
// cam.phase => 'before' | 'out' | 'in' | 'after'
```

### 3. Node / Remotion / ES Module 项目
```js
import FastPushBlur from '../../../motion-libs/fast-push-blur/fast-push-blur.mjs';

const sOut = FastPushBlur.evaluateFastPush(t, 12.31, { mode: 'out', duration: 0.25 });
const sIn  = FastPushBlur.evaluateFastPush(t, 12.56, { mode: 'in',  duration: 0.30 });
```
