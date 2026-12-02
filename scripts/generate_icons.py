from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "burhan-logo.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"
NAVY = (6, 29, 43, 255)
GOLD = (244, 177, 75, 150)

if not SOURCE.exists():
    raise SystemExit("Missing assets/burhan-logo.png")

logo = Image.open(SOURCE).convert("RGBA")

def remove_edge_background(image):
    """Remove dark edge-connected artwork backgrounds, retaining enclosed logo details."""
    px = image.load()
    w, h = image.size
    corners = [px[0,0], px[w-1,0], px[0,h-1], px[w-1,h-1]]
    seeds = [c[:3] for c in corners if c[3] and max(c[:3]) < 120 and max(c[:3])-min(c[:3]) < 80]
    if not seeds:
        return image
    seen = bytearray(w*h)
    q = deque()
    for y in range(h):
        q.append((0,y)); q.append((w-1,y))
    for x in range(w):
        q.append((x,0)); q.append((x,h-1))
    while q:
        x,y = q.popleft()
        idx = y*w+x
        if seen[idx]:
            continue
        seen[idx] = 1
        r,g,b,a = px[x,y]
        if not a or max(r,g,b) > 145:
            continue
        if not any(max(abs(r-c[0]),abs(g-c[1]),abs(b-c[2])) <= 78 for c in seeds):
            continue
        px[x,y] = (r,g,b,0)
        if x: q.append((x-1,y))
        if x+1<w: q.append((x+1,y))
        if y: q.append((x,y-1))
        if y+1<h: q.append((x,y+1))
    return image

logo = remove_edge_background(logo)

def circular_mark(size, inset, radius_scale=0.36):
    mark = logo.copy()
    mark.thumbnail((int(size * inset), int(size * inset)), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(mark, ((size-mark.width)//2, (size-mark.height)//2))
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    radius = int(size * radius_scale)
    d.ellipse((size//2-radius, size//2-radius, size//2+radius, size//2+radius), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(max(1, size//180)))
    canvas.putalpha(Image.composite(canvas.getchannel("A"), Image.new("L",(size,size),0), mask))
    return canvas

def brand_background(size, round_mask=False):
    # Branded navy tile with a restrained teal centre glow and gold medallion ring.
    base = Image.new("RGBA", (size, size), NAVY)
    glow = Image.new("RGBA", (size, size), (0,0,0,0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((size*.12,size*.08,size*.88,size*.84), fill=(18,75,91,110))
    glow = glow.filter(ImageFilter.GaussianBlur(max(2,size//7)))
    base.alpha_composite(glow)
    d = ImageDraw.Draw(base)
    margin = max(2, int(size*.055))
    d.ellipse((margin,margin,size-margin,size-margin), outline=GOLD, width=max(1,int(size*.012)))
    mark = circular_mark(size, .78, .39)
    base.alpha_composite(mark)
    if round_mask:
        mask=Image.new("L",(size,size),0)
        ImageDraw.Draw(mask).ellipse((0,0,size-1,size-1),fill=255)
        mask=mask.filter(ImageFilter.GaussianBlur(max(1,size//220)))
        base.putalpha(mask)
    return base

densities = {"mdpi":48,"hdpi":72,"xhdpi":96,"xxhdpi":144,"xxxhdpi":192}
for density, size in densities.items():
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    brand_background(size, False).save(folder / "ic_launcher.png", optimize=True)
    brand_background(size, True).save(folder / "ic_launcher_round.png", optimize=True)
    adaptive = int(size * 2.25)
    circular_mark(adaptive, .66, .33).save(folder / "ic_launcher_foreground.png", optimize=True)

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
print("BURHAN launcher icons generated with the supplied full circular logo, safe-zone sizing and deep navy/gold background.")
