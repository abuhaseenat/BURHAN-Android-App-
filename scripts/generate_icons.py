from collections import deque
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "burhan-logo.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

if not SOURCE.exists():
    raise SystemExit("Missing assets/burhan-logo.png")

logo = Image.open(SOURCE).convert("RGBA")

def remove_edge_background(image):
    """Make only dark pixels connected to the image border transparent.
    This removes a baked-in dark square without damaging enclosed logo details.
    """
    arr = np.array(image)
    h, w = arr.shape[:2]
    rgb = arr[:, :, :3].astype(np.int16)
    alpha = arr[:, :, 3]
    corners = [rgb[0, 0], rgb[0, w - 1], rgb[h - 1, 0], rgb[h - 1, w - 1]]
    seeds = [c for c in corners if int(c.max()) < 95 and int(c.max() - c.min()) < 58]
    if not seeds:
        return image
    seen = np.zeros((h, w), dtype=bool)
    q = deque()
    for y in range(h):
        for x in (0, w - 1):
            q.append((y, x))
    for x in range(w):
        for y in (0, h - 1):
            q.append((y, x))
    while q:
        y, x = q.popleft()
        if seen[y, x] or alpha[y, x] == 0:
            continue
        seen[y, x] = True
        px = rgb[y, x]
        if not any(int(np.max(np.abs(px - seed))) <= 58 and int(px.max()) <= 105 for seed in seeds):
            continue
        alpha[y, x] = 0
        for ny, nx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx]:
                q.append((ny, nx))
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")

logo = remove_edge_background(logo)

def render(size, inset, background=None):
    fill = background if background is not None else (0, 0, 0, 0)
    canvas = Image.new("RGBA", (size, size), fill)
    mark = logo.copy()
    mark.thumbnail((int(size * inset), int(size * inset)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(mark, ((size - mark.width) // 2, (size - mark.height) // 2))
    return canvas

densities = {"mdpi":48,"hdpi":72,"xhdpi":96,"xxhdpi":144,"xxxhdpi":192}
for density, size in densities.items():
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    # Legacy launcher artwork is transparent around the circular BURHAN mark.
    render(size, 0.82).save(folder / "ic_launcher.png", optimize=True)
    render(size, 0.82).save(folder / "ic_launcher_round.png", optimize=True)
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
(values / "ic_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#061D2B</color></resources>\n',
    encoding="utf-8"
)
print("Transparent BURHAN launcher mark generated; adaptive icon background remains branded navy.")
