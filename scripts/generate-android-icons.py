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
# ku.png already includes a centered white safety margin. Keep the complete original
# artwork at full scale so the launcher icon does not become a tiny mark inside its mask.
foreground = white_square(image, adaptive_size)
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
ET.register_namespace("android", "http://schemas.android.com/apk/res/android")
android_ns = "http://schemas.android.com/apk/res/android"
manifest_tree = ET.parse(MANIFEST)
manifest_root = manifest_tree.getroot()
application = next((item for item in list(manifest_root) if item.tag.endswith("application")), None)
if application is None:
    raise SystemExit("AndroidManifest.xml has no application element")
application.set(f"{{{android_ns}}}icon", "@mipmap/khatma_launcher")
application.set(f"{{{android_ns}}}roundIcon", "@mipmap/khatma_launcher_round")
manifest_tree.write(MANIFEST, encoding="utf-8", xml_declaration=True)

# Verify the actual application node, not merely that icon files exist.
check_root = ET.parse(MANIFEST).getroot()
check_application = next((item for item in list(check_root) if item.tag.endswith("application")), None)
if check_application is None:
    raise SystemExit("Android application element disappeared after icon configuration")
if check_application.attrib.get(f"{{{android_ns}}}icon") != "@mipmap/khatma_launcher":
    raise SystemExit("Android application icon is not linked to the supplied ku.png")
if check_application.attrib.get(f"{{{android_ns}}}roundIcon") != "@mipmap/khatma_launcher_round":
    raise SystemExit("Android round icon is not linked to the supplied ku.png")
if not (adaptive_folder / "khatma_launcher.xml").is_file():
    raise SystemExit("Adaptive launcher icon resource is missing")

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
