from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "burhan-logo.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"
GOLD = (222, 157, 34, 190)

WHITE = (255, 255, 255, 255)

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

def brand_background(size, round_mask=False, mark_inset=.72, mark_radius=.37):
    # White upper field blending into a luminous gold lower field, inspired
    # by the user's Ella icon reference but using BURHAN's white-and-gold palette.
    base = Image.new('RGBA', (size, size), WHITE)
    px = base.load()
    for y in range(size):
        t = max(0.0, min(1.0, (y / size - 0.48) / 0.52))
        t = t * t * (3 - 2 * t)
        for x in range(size):
            local = max(0.0, min(1.0, t + (x / size - .5) * .16))
            local = local * local * (3 - 2 * local)
            top, bottom = (255,255,255), (226,163,43)
            px[x,y] = tuple(round(top[i]*(1-local)+bottom[i]*local) for i in range(3)) + (255,)
    glow = Image.new('RGBA', (size,size), (0,0,0,0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((size*.12,size*.62,size*.95,size*1.28), fill=(255,225,145,120))
    gd.ellipse((size*.42,size*.72,size*1.08,size*1.22), fill=(255,245,210,95))
    glow = glow.filter(ImageFilter.GaussianBlur(max(2,size//8)))
    base.alpha_composite(glow)
    sparkle = Image.new('RGBA', (size,size), (0,0,0,0))
    sd = ImageDraw.Draw(sparkle)
    for x,y,r in [(.16,.73,.018),(.31,.86,.012),(.49,.68,.014),(.66,.83,.020),(.82,.70,.012),(.91,.91,.016),(.54,.94,.010),(.23,.96,.009)]:
        cx,cy,rr=int(size*x),int(size*y),max(1,int(size*r))
        sd.ellipse((cx-rr,cy-rr,cx+rr,cy+rr),fill=(255,249,225,220))
        sd.line((cx-rr*3,cy,cx+rr*3,cy),fill=(255,248,220,150),width=max(1,size//220))
        sd.line((cx,cy-rr*3,cx,cy+rr*3),fill=(255,248,220,150),width=max(1,size//220))
    sparkle=sparkle.filter(ImageFilter.GaussianBlur(max(1,size//300)))
    base.alpha_composite(sparkle)
    d = ImageDraw.Draw(base)
    margin = max(2, int(size*.045))
    d.ellipse((margin,margin,size-margin,size-margin), outline=(206,145,25,210), width=max(1,int(size*.012)))
    mark = circular_mark(size, mark_inset, mark_radius)
    base.alpha_composite(mark)
    if round_mask:
        mask=Image.new('L',(size,size),0)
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
    # Adaptive foreground must contain ONLY the transparent emblem.
    # The white-to-gold background is supplied separately by the adaptive
    # background drawable below; embedding it here creates competing layers.
    foreground = Image.new("RGBA", (adaptive, adaptive), (0, 0, 0, 0))
    mark = logo.copy()
    mark.thumbnail((int(adaptive * .58), int(adaptive * .58)), Image.Resampling.LANCZOS)
    foreground.alpha_composite(mark, ((adaptive - mark.width) // 2, (adaptive - mark.height) // 2))
    foreground.save(folder / "ic_launcher_foreground.png", optimize=True)

adaptive_dir = RES / "mipmap-anydpi-v26"
adaptive_dir.mkdir(parents=True, exist_ok=True)
xml = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
'''
(adaptive_dir / "ic_launcher.xml").write_text(xml, encoding="utf-8")
(adaptive_dir / "ic_launcher_round.xml").write_text(xml, encoding="utf-8")
drawable_dir = RES / "drawable"
drawable_dir.mkdir(parents=True, exist_ok=True)
(drawable_dir / "ic_launcher_background.xml").write_text(
    '''<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient android:type="linear" android:angle="270" android:startColor="#FFFFFFFF" android:centerColor="#FFFFF4D8" android:endColor="#FFE2A32B"/>
</shape>
''',
    encoding="utf-8"
)
print("BURHAN launcher icons generated with a smaller emblem and a true white-to-gold adaptive background.")