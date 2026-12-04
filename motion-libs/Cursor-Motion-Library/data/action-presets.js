/* Generated from action-presets.json for offline file previews. */
globalThis.CursorActionPresets = [
  {
    "id": "move",
    "title": "入场、滑行与刹停",
    "profile": "recreation",
    "duration": 2.5,
    "start": [
      172,
      300
    ],
    "actions": [
      {
        "type": "move",
        "label": "滑入",
        "at": 0.08,
        "duration": 0.55,
        "to": [
          341,
          226
        ],
        "ease": "out",
        "arc": 0.16
      },
      {
        "type": "move",
        "label": "横扫并刹停",
        "at": 0.72,
        "duration": 0.83,
        "to": [
          566,
          192
        ],
        "ease": [
          0.7,
          0,
          0.32,
          1
        ],
        "arc": -0.12
      },
      {
        "type": "move",
        "label": "离场",
        "at": 1.88,
        "duration": 0.56,
        "to": [
          838,
          122
        ],
        "ease": "in"
      }
    ]
  },
  {
    "id": "hover",
    "title": "悬停与切换手形",
    "profile": "world",
    "duration": 2.1,
    "start": [
      227,
      286
    ],
    "actions": [
      {
        "type": "move",
        "label": "靠近链接",
        "at": 0.08,
        "duration": 0.6,
        "to": [
          401,
          210
        ],
        "ease": "out"
      },
      {
        "type": "style",
        "label": "悬停 / 切换食指",
        "at": 0.65,
        "kind": "pointing-hand"
      },
      {
        "type": "style",
        "label": "退出悬停",
        "at": 1.15,
        "kind": "arrow"
      },
      {
        "type": "move",
        "label": "移开",
        "at": 1.16,
        "duration": 0.53,
        "to": [
          531,
          265
        ],
        "ease": "in"
      }
    ]
  },
  {
    "id": "click",
    "title": "单击",
    "profile": "recreation",
    "duration": 1.8,
    "start": [
      254,
      263
    ],
    "actions": [
      {
        "type": "move",
        "label": "移向点击位置",
        "at": 0.04,
        "duration": 0.54,
        "to": [
          402,
          205
        ],
        "ease": "out"
      },
      {
        "type": "click",
        "label": "按压与回弹",
        "at": 0.72
      }
    ]
  },
  {
    "id": "double-click",
    "title": "双击",
    "profile": "desktop",
    "duration": 1.75,
    "start": [
      382,
      208
    ],
    "actions": [
      {
        "type": "click",
        "label": "第一次按下",
        "at": 0.43
      },
      {
        "type": "click",
        "label": "第二次按下",
        "at": 0.61
      }
    ]
  },
  {
    "id": "hold",
    "title": "按住与松手",
    "profile": "recreation",
    "duration": 2.45,
    "start": [
      392,
      212
    ],
    "actions": [
      {
        "type": "style",
        "label": "可以抓取",
        "at": 0.2,
        "kind": "open-hand"
      },
      {
        "type": "hold",
        "label": "握住并保持",
        "at": 0.56,
        "duration": 0.84,
        "kind": "closed-hand"
      },
      {
        "type": "style",
        "label": "松手张掌 / 回弹",
        "at": 1.4,
        "kind": "open-hand"
      },
      {
        "type": "style",
        "label": "切回箭头",
        "at": 1.85,
        "kind": "arrow"
      }
    ]
  },
  {
    "id": "drag",
    "title": "接近、抓取、拖动与松手",
    "profile": "desktop",
    "duration": 3.05,
    "start": [
      185,
      292
    ],
    "actions": [
      {
        "type": "move",
        "label": "接近抓取点",
        "at": 0.08,
        "duration": 0.59,
        "to": [
          302,
          228
        ],
        "ease": "out"
      },
      {
        "type": "style",
        "label": "可抓取",
        "at": 0.67,
        "kind": "open-hand"
      },
      {
        "type": "drag",
        "label": "握紧后弧线拖动",
        "at": 0.85,
        "duration": 1.08,
        "to": [
          561,
          204
        ],
        "arc": -0.2,
        "ease": [
          0.66,
          0,
          0.32,
          1
        ],
        "kind": "closed-hand"
      },
      {
        "type": "style",
        "label": "松手回弹",
        "at": 1.93,
        "kind": "open-hand"
      },
      {
        "type": "style",
        "label": "切回箭头",
        "at": 2.29,
        "kind": "arrow"
      },
      {
        "type": "move",
        "label": "收尾移开",
        "at": 2.35,
        "duration": 0.6,
        "to": [
          601,
          293
        ],
        "ease": "in"
      }
    ]
  },
  {
    "id": "drag-badges",
    "title": "拖拽复制、链接与禁止",
    "profile": "desktop",
    "duration": 2.5,
    "start": [
      230,
      218
    ],
    "actions": [
      {
        "type": "style",
        "label": "拖拽复制",
        "at": 0.28,
        "kind": "drag-copy"
      },
      {
        "type": "move",
        "label": "拖向下一目标",
        "at": 0.32,
        "duration": 0.61,
        "to": [
          347,
          188
        ],
        "ease": "out"
      },
      {
        "type": "style",
        "label": "拖拽链接",
        "at": 0.96,
        "kind": "drag-link"
      },
      {
        "type": "move",
        "label": "继续拖动",
        "at": 1.04,
        "duration": 0.6,
        "to": [
          533,
          227
        ],
        "ease": "out"
      },
      {
        "type": "style",
        "label": "目标拒绝拖放",
        "at": 1.67,
        "kind": "not-allowed"
      }
    ]
  }
];
