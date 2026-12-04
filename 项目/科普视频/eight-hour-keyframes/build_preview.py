from pathlib import Path
root=Path(__file__).resolve().parent
template=(root/'preview.template.html').read_text()
(root/'preview.html').write_text(template.replace('/*__RENDERER__*/',(root/'renderer.js').read_text()))
