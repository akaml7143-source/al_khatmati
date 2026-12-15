from pathlib import Path
from PIL import Image, ImageOps
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "ku.png"
ANDROID = ROOT / "android" / "app" / "src" / "main" / "res"

if not SOURCE.is_file():
    raise SystemExit("Missing ku.png launcher icon")

image = Image.open(SOURCE).convert("RGBA")
if image.width < 128 or image.height < 128:
    raise SystemExit(f"Launcher icon resolution is too small: {image.size}")

def square_contain(source, size):
    contained = ImageOps.contain(source, (size, size), method=Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(contained, ((size - contained.width) // 2, (size - contained.height) // 2))
    return canvas

for density, size in {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}.items():
    target = ANDROID / f"mipmap-{density}"
    target.mkdir(parents=True, exist_ok=True)
    icon = square_contain(image, size)
    icon.save(target / "ic_launcher.png", optimize=True)
    icon.save(target / "ic_launcher_round.png", optimize=True)

# Adaptive icon for Android 8 and newer; keep the supplied artwork inside the safe zone.
drawable = ANDROID / "drawable"
drawable.mkdir(parents=True, exist_ok=True)
square_contain(image, 432).resize((288, 288), Image.Resampling.LANCZOS).save(
    drawable / "ic_launcher_foreground.png", optimize=True
)
colors = ANDROID / "values" / "colors.xml"
colors.parent.mkdir(parents=True, exist_ok=True)
if colors.exists():
    tree = ET.parse(colors)
    root = tree.getroot()
else:
    root = ET.Element("resources")
existing = root.find("./color[@name='ic_launcher_background']")
if existing is None:
    existing = ET.SubElement(root, "color", {"name": "ic_launcher_background"})
existing.text = "#202020"
ET.ElementTree(root).write(colors, encoding="utf-8", xml_declaration=True)

adaptive_dir = ANDROID / "mipmap-anydpi-v26"
adaptive_dir.mkdir(parents=True, exist_ok=True)
adaptive = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
'''
(adaptive_dir / "ic_launcher.xml").write_text(adaptive, encoding="utf-8")
(adaptive_dir / "ic_launcher_round.xml").write_text(adaptive, encoding="utf-8")

# Guarantee the installed Android application label is exactly "الختمة".
strings = ANDROID / "values" / "strings.xml"
if not strings.is_file():
    raise SystemExit("Android strings.xml was not generated")
string_tree = ET.parse(strings)
string_root = string_tree.getroot()
app_name = string_root.find("./string[@name='app_name']")
if app_name is None:
    app_name = ET.SubElement(string_root, "string", {"name": "app_name"})
app_name.text = "الختمة"
string_tree.write(strings, encoding="utf-8", xml_declaration=True)
print("Generated all Android launcher icon densities and set app label to الختمة")
