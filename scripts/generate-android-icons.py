from pathlib import Path
from PIL import Image, ImageOps
import hashlib
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "ku.png"
WEB_COPY = ROOT / "www" / "assets" / "ku.png"
ANDROID = ROOT / "android" / "app" / "src" / "main" / "res"

if not SOURCE.is_file() or not WEB_COPY.is_file():
    raise SystemExit("Missing ku.png source or web copy")
if hashlib.sha256(SOURCE.read_bytes()).digest() != hashlib.sha256(WEB_COPY.read_bytes()).digest():
    raise SystemExit("ku.png source and web copy do not match")
try:
    probe = Image.open(SOURCE)
    if probe.format != "PNG":
        raise SystemExit("ku.png is not a valid PNG")
    probe.verify()
    image = Image.open(SOURCE).convert("RGBA")
except Exception as error:
    raise SystemExit(f"ku.png integrity check failed: {error}")
if min(image.size) < 128:
    raise SystemExit(f"Launcher icon resolution is too small: {image.size}")

def fit(source, size):
    return ImageOps.contain(source, (size, size), method=Image.Resampling.LANCZOS)

def opaque_square(source, size):
    art = fit(source, size)
    canvas = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    canvas.alpha_composite(art, ((size-art.width)//2, (size-art.height)//2))
    return canvas

for density, size in {"mdpi":48,"hdpi":72,"xhdpi":96,"xxhdpi":144,"xxxhdpi":192}.items():
    target = ANDROID / f"mipmap-{density}"
    target.mkdir(parents=True, exist_ok=True)
    icon = opaque_square(image, size)
    icon.save(target / "ic_launcher.png", optimize=True)
    icon.save(target / "ic_launcher_round.png", optimize=True)

# Place the full square logo inside Android's adaptive-icon safe area.
adaptive_size = 432
safe_size = round(adaptive_size * 0.66)
art = fit(image, safe_size)
foreground = Image.new("RGBA", (adaptive_size, adaptive_size), (0,0,0,0))
foreground.alpha_composite(art, ((adaptive_size-art.width)//2, (adaptive_size-art.height)//2))
drawable = ANDROID / "drawable"
drawable.mkdir(parents=True, exist_ok=True)
foreground.save(drawable / "ic_launcher_foreground.png", optimize=True)
(drawable / "ic_launcher_background_custom.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n'
    '  <solid android:color="#FFFFFF" />\n'
    '</shape>\n', encoding="utf-8")

adaptive_dir = ANDROID / "mipmap-anydpi-v26"
adaptive_dir.mkdir(parents=True, exist_ok=True)
adaptive = ('<?xml version="1.0" encoding="utf-8"?>\n'
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
    '  <background android:drawable="@drawable/ic_launcher_background_custom" />\n'
    '  <foreground android:drawable="@drawable/ic_launcher_foreground" />\n'
    '</adaptive-icon>\n')
(adaptive_dir / "ic_launcher.xml").write_text(adaptive, encoding="utf-8")
(adaptive_dir / "ic_launcher_round.xml").write_text(adaptive, encoding="utf-8")

strings = ANDROID / "values" / "strings.xml"
if not strings.is_file():
    raise SystemExit("Android strings.xml was not generated")
tree = ET.parse(strings)
root = tree.getroot()
app_name = root.find("./string[@name='app_name']")
if app_name is None:
    app_name = ET.SubElement(root, "string", {"name":"app_name"})
app_name.text = "الختمة"
tree.write(strings, encoding="utf-8", xml_declaration=True)
print("Verified ku.png and generated safe-zone Android icons.")
