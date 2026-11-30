from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "burhan-logo.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

if not SOURCE.exists():
    raise SystemExit("Missing assets/burhan-logo.png")

logo = Image.open(SOURCE).convert("RGBA")
# Adaptive icon foreground uses a safe inset so the circular shop logo is not clipped.
def render(size, inset, background=None):
    fill = background if background is not None else (0, 0, 0, 0)
    canvas = Image.new("RGBA", (size, size), fill)
    mark = logo.copy()
    mark.thumbnail((int(size * inset), int(size * inset)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(mark, ((size - mark.width) // 2, (size - mark.height) // 2))
    return canvas

densities = {
    "mdpi": 48, "hdpi": 72, "xhdpi": 96,
    "xxhdpi": 144, "xxxhdpi": 192
}
for density, size in densities.items():
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    # Legacy launchers: give the detailed circular artwork comfortable breathing room.
    render(size, 0.76, (6, 29, 43, 255)).save(folder / "ic_launcher.png", optimize=True)
    render(size, 0.76, (6, 29, 43, 255)).save(folder / "ic_launcher_round.png", optimize=True)
    # Adaptive foreground must stay within Android's central safe zone to avoid mask cropping.
    adaptive = int(size * 2.25)
    render(adaptive, 0.62).save(folder / "ic_launcher_foreground.png", optimize=True)

adaptive_dir = RES / "mipmap-anydpi-v26"
adaptive_dir.mkdir(parents=True, exist_ok=True)
xml = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
'''
(adaptive_dir / "ic_launcher.xml").write_text(xml, encoding="utf-8")
(adaptive_dir / "ic_launcher_round.xml").write_text(xml, encoding="utf-8")

values = RES / "values"
values.mkdir(parents=True, exist_ok=True)
colors = '''<?xml version="1.0" encoding="utf-8"?>
<resources><color name="ic_launcher_background">#061D2B</color></resources>
'''
(values / "ic_launcher_background.xml").write_text(colors, encoding="utf-8")
print("BURHAN launcher icons generated.")
