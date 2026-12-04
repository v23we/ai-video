"""Build the offline preview data from the vendored Apple Cursor sources."""
import json
import tomllib
from pathlib import Path

root = Path(__file__).resolve().parent
vendor = root / 'vendor/apple-cursor'
config = tomllib.loads((vendor / 'configs/x.build.toml').read_text())['cursors']
mapping = {
    'arrow': 'left_ptr', 'color-arrow': 'left_ptr', 'text': 'xterm',
    'vertical-text': 'vertical-text', 'crosshair': 'crosshair',
    'pointing-hand': 'hand2', 'open-hand': 'hand1', 'closed-hand': 'move',
    'drag-copy': 'copy', 'drag-link': 'link', 'context-menu': 'context-menu',
    'not-allowed': 'crossed_circle', 'zoom-in': 'zoom-in', 'zoom-out': 'zoom-out',
    'row-resize': 'sb_v_double_arrow', 'row-up': 'sb_up_arrow', 'row-down': 'sb_down_arrow',
    'column-resize': 'sb_h_double_arrow', 'column-left': 'sb_left_arrow', 'column-right': 'sb_right_arrow',
    'frame-left-both': 'left_side', 'frame-right-both': 'left_side',
    'frame-top-both': 'top_side', 'frame-bottom-both': 'top_side',
    'frame-bottom-left-both': 'bottom_left_corner', 'frame-top-right-both': 'bottom_left_corner',
    'frame-bottom-right-both': 'bottom_right_corner', 'frame-top-left-both': 'bottom_right_corner',
    'busy-wheel': 'left_ptr_watch', 'wait-ring': 'wait'
}
defaults = config['fallback_settings']
sprites = {}
for source in sorted(set(mapping.values())):
    src = vendor / 'svg'
    frames = sorted((src / source).glob('*.svg')) if (src / source).is_dir() else [src / (source + '.svg')]
    if not frames:
        raise ValueError(f'No SVGs for {source}')
    settings = defaults | config[source]
    sprites[source] = {
        'hot': [settings['x_hotspot'] * 48 / 256, settings['y_hotspot'] * 48 / 256],
        'delay': settings['x11_delay'],
        'frames': [frame.read_text().strip() for frame in frames]
    }
data = {'mapping': mapping, 'sprites': sprites}
(root / 'lib/apple-theme.js').write_text(
    '/* Generated from vendor/apple-cursor by build-apple-theme.py. GPL-3.0 artwork. */\n'
    'globalThis.AppleCursorTheme = ' + json.dumps(data, separators=(',', ':')) + ';\n'
)
