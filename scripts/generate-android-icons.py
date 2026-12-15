from pathlib import Path
from PIL import Image, ImageOps
import hashlib
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "ku.png"
WEB_COPY = ROOT / "www" / "assets" / "ku.png"
ANDROID = ROOT / "android" / "app" / "src" / "main"
RES = ANDROID / "res"
MANIFEST = ANDROID / "AndroidManifest.xml"

if not SOURCE.is_file() or not WEB_COPY.is_file():
    raise SystemExit("Missing project ku.png source or web copy")
if hashlib.sha256(SOURCE.read_bytes()).digest() != hashlib.sha256(WEB_COPY.read_bytes()).digest():
    raise SystemExit("Root ku.png and www/assets/ku.png are not identical")

try:
    probe = Image.open(SOURCE)
    if probe.format != "PNG":
        raise SystemExit("The supplied ku.png file is not a PNG image")
    probe.verify()
    image = Image.open(SOURCE).convert("RGBA")
except Exception as error:
    raise SystemExit(f"The supplied ku.png image is damaged or unreadable: {error}")

if image.width < 512 or image.height < 512:
    raise SystemExit(f"ku.png resolution is too small for a launcher icon: {image.size}")

def fit(source, size):
    return ImageOps.contain(source, (size, size), method=Image.Resampling.LANCZOS)

def white_square(source, size):
    artwork = fit(source, size)
    canvas = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    canvas.alpha_composite(artwork, ((size - artwork.width) // 2, (size - artwork.height) // 2))
    return canvas

# Use a unique resource name so Capacitor's default Android robot icon cannot be selected.
for density, size in {
    "mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192
}.items():
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    icon = white_square(image, size)
    icon.save(folder / "khatma_launcher.png", optimize=True)
    icon.save(folder / "khatma_launcher_round.png", optimize=True)

# Android adaptive icon: preserve the complete logo inside the central mask-safe region.
adaptive_size = 432
safe_size = round(adaptive_size * 0.62)
art = fit(image, safe_size)
foreground = Image.new("RGBA", (adaptive_size, adaptive_size), (0, 0, 0, 0))
foreground.alpha_composite(art, ((adaptive_size - art.width) // 2, (adaptive_size - art.height) // 2))
drawable = RES / "drawable"
drawable.mkdir(parents=True, exist_ok=True)
foreground.save(drawable / "khatma_launcher_foreground.png", optimize=True)

background_xml = '''<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#FFFFFF" />
</shape>
'''
(drawable / "khatma_launcher_background.xml").write_text(background_xml, encoding="utf-8")

adaptive_folder = RES / "mipmap-anydpi-v26"
adaptive_folder.mkdir(parents=True, exist_ok=True)
adaptive_xml = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/khatma_launcher_background" />
    <foreground android:drawable="@drawable/khatma_launcher_foreground" />
</adaptive-icon>
'''
(adaptive_folder / "khatma_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
(adaptive_folder / "khatma_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")

if not MANIFEST.is_file():
    raise SystemExit("Generated AndroidManifest.xml is missing")
manifest_text = MANIFEST.read_text(encoding="utf-8")
manifest_text, icon_count = re.subn(
    r'android:icon\s*=\s*"[^"]+"',
    'android:icon="@mipmap/khatma_launcher"',
    manifest_text, count=1
)
if icon_count != 1:
    raise SystemExit("Could not set the Android application icon attribute")
if re.search(r'android:roundIcon\s*=\s*"[^"]+"', manifest_text):
    manifest_text = re.sub(
        r'android:roundIcon\s*=\s*"[^"]+"',
        'android:roundIcon="@mipmap/khatma_launcher_round"',
        manifest_text, count=1
    )
else:
    manifest_text = manifest_text.replace(
        'android:icon="@mipmap/khatma_launcher"',
        'android:icon="@mipmap/khatma_launcher" android:roundIcon="@mipmap/khatma_launcher_round"',
        1
    )
if '@mipmap/khatma_launcher' not in manifest_text or '@mipmap/khatma_launcher_round' not in manifest_text:
    raise SystemExit("AndroidManifest.xml does not reference the custom khatma launcher icons")
MANIFEST.write_text(manifest_text, encoding="utf-8")

strings = RES / "values" / "strings.xml"
if not strings.is_file():
    raise SystemExit("Generated Android strings.xml is missing")
tree = ET.parse(strings)
root = tree.getroot()
app_name = root.find("./string[@name='app_name']")
if app_name is None:
    app_name = ET.SubElement(root, "string", {"name": "app_name"})
app_name.text = "الختمة"
tree.write(strings, encoding="utf-8", xml_declaration=True)

# Validate every generated raster file after writing.
for density in ("mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"):
    check_path = RES / f"mipmap-{density}" / "khatma_launcher.png"
    with Image.open(check_path) as check_image:
        check_image.verify()

print("Verified original ku.png and explicitly wired unique khatma_launcher resources into AndroidManifest.xml.")
