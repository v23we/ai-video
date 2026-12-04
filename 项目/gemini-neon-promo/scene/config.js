/**
 * Scene Library Manifest & Local Parameter Overrides
 *
 * - 未写入 overrides 的参数：自动继承 motion-libs 公共库预设
 * - 写入 overrides 的参数：仅对当前项目生效，不影响其他视频项目
 * - 可在 Motion Studio (http://127.0.0.1:3457/motion-libs/studio/) 切到「当前项目」可视化调节
 */
/* @SCENE_CONFIG_START */
window.SCENE_CONFIG = {
  "bg-presets": {
    "preset": "SUNLIT_GRID_DESK",
    "overrides": {}
  },
  "screen-moire": {
    "preset": "SHOUZHUO_OPTICAL",
    "overrides": {
      "moire": 0.14,
      "px": 1.8,
      "mtf": 0.93,
      "scan": 0.22,
      "sharpen": 0.07
    }
  },
  "fast-push-blur": {
    "preset": "VOX_FAST_PUSH_12F",
    "overrides": {},
    "switchOut": {
      "preset": "VOX_SWITCH_OUT",
      "overrides": {}
    },
    "switchIn": {
      "preset": "VOX_SWITCH_IN",
      "overrides": {}
    }
  },
  "player-presets": {
    "preset": "MAC_NEON_CINEMA",
    "overrides": {}
  }
};
/* @SCENE_CONFIG_END */
