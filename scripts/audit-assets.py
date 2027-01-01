from pathlib import Path
from zipfile import ZipFile, BadZipFile
from PIL import Image
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / "www"
ASSETS = WWW / "assets"
FONT_ARCHIVE = ROOT / "scripts" / "markazi-text.zip"
FONT_OUTPUT = ASSETS / "markazi-text-fonts"
DESIGN_CSS = ASSETS / "design-system.css"
SELECTED_FONT_PATHS = {
    "markazi-text/desktop/markazi-text.ttf",
    "markazi-text/web/markazi-text-arabic.woff2",
    "markazi-text/web/markazi-text-500-arabic.woff2",
    "markazi-text/web/markazi-text-600-arabic.woff2",
    "markazi-text/web/markazi-text-700-arabic.woff2",
}

def check_image(path: Path, expected_format: str, minimum: int):
    if not path.is_file():
        raise SystemExit(f"Missing image asset: {path.relative_to(ROOT)}")
    try:
        with Image.open(path) as probe:
            if probe.format != expected_format:
                raise SystemExit(f"Wrong image format for {path.name}: {probe.format}")
            probe.verify()
        with Image.open(path) as image:
            image.load()
            width, height = image.size
            if width < minimum or height < minimum:
                raise SystemExit(f"Image resolution is too small: {path.name} {image.size}")
    except Exception as error:
        raise SystemExit(f"Image file is damaged: {path.relative_to(ROOT)}: {error}")
    print(f"PASS {path.relative_to(ROOT)} ({width}x{height}, {expected_format})")

check_image(ASSETS / "k8u.png", "PNG", 512)
check_image(ASSETS / "1798325656825.jpg", "JPEG", 512)

ornament_path = ASSETS / "heart-header-ornament.svg"
try:
    ornament_root = ET.parse(ornament_path).getroot()
except (OSError, ET.ParseError) as error:
    raise SystemExit(f"Islamic heart-header ornament is missing or invalid: {error}")
if ornament_root.tag.split("}")[-1] != "svg" or ornament_root.attrib.get("viewBox") != "0 0 2172 397":
    raise SystemExit("Heart-header ornament must be a scalable 5.47:1 SVG frame.")
if not all(color in ornament_path.read_text(encoding="utf-8") for color in ("#171B55", "#B69A60", "#D8BD80", "#FFF8EC", "#493323", "#8FAEB2")):
    raise SystemExit("Heart-header ornament is missing one of its approved Persian illumination colours.")
print("PASS www/assets/heart-header-ornament.svg (2172x397 viewBox, symmetrical vector artwork)")

if not FONT_ARCHIVE.is_file():
    raise SystemExit("Missing scripts/markazi-text.zip")
try:
    with ZipFile(FONT_ARCHIVE) as bundle:
        damaged = bundle.testzip()
        if damaged:
            raise SystemExit(f"Corrupt member in Markazi archive: {damaged}")
        all_font_files = [entry for entry in bundle.infolist()
                          if not entry.is_dir() and Path(entry.filename).suffix.lower()
                          in {".ttf", ".otf", ".woff", ".woff2"}]
        for entry in all_font_files:
            if entry.file_size <= 0 or entry.file_size > 30 * 1024 * 1024:
                raise SystemExit(f"Invalid Markazi font size: {entry.filename}")
        font_files = [entry for entry in all_font_files if entry.filename in SELECTED_FONT_PATHS]
        selected_found = {entry.filename for entry in font_files}
        if selected_found != SELECTED_FONT_PATHS or len(font_files) != 5:
            raise SystemExit("Original Markazi archive is missing a selected web font or Latin fallback")
        print(f"PASS complete Markazi archive: {len(all_font_files)} original font files preserved")
        print("PASS selected app fonts: " + ", ".join(Path(entry.filename).name for entry in font_files))
except BadZipFile as error:
    raise SystemExit(f"Markazi archive cannot be opened: {error}")

if not (FONT_OUTPUT / "fonts.css").is_file():
    raise SystemExit("Markazi font stylesheet was not generated")
extracted = [path for path in FONT_OUTPUT.iterdir()
             if path.is_file() and path.suffix.lower() in {".ttf", ".otf", ".woff", ".woff2"}]
if len(extracted) != 5:
    raise SystemExit(f"Expected 5 packaged Markazi fonts (4 Arabic WOFF2 + 1 Latin fallback), found {len(extracted)}")
font_css = (FONT_OUTPUT / "fonts.css").read_text(encoding="utf-8")
if font_css.count("@font-face") != 5 or font_css.count("unicode-range:U+0600-06FF") != 4:
    raise SystemExit("Packaged fonts must include four Arabic weights and one Latin fallback")
font_bytes = sum(path.stat().st_size for path in extracted)
print(f"PACKAGED_FONT_TOTAL {font_bytes:,} bytes across {len(extracted)} files")
index = (WWW / "index.html").read_text(encoding="utf-8")
design_css = DESIGN_CSS.read_text(encoding="utf-8")
if 'assets/markazi-text-fonts/fonts.css' not in index or 'font-family: "Markazi Text"' not in design_css:
    raise SystemExit("Markazi Text is not linked as the global app font")
if "Vahid" in index or (ASSETS / "vahid.zip").exists() or (ASSETS / "vahid-fonts").exists():
    raise SystemExit("Legacy Vahid font files or references remain in the app")
sw = (WWW / "sw.js").read_text(encoding="utf-8")
if "markazi-text-fonts/" not in sw or "vahid-fonts/" in sw:
    raise SystemExit("Service worker does not cache Markazi fonts or retains Vahid cache references")
if "./assets/heart-header-ornament.svg" not in sw or "./assets/heart-header-ornament.css" not in sw:
    raise SystemExit("Service worker does not cache the Islamic heart-header vector and stylesheet")
if 'assets/heart-header-ornament.css' not in index:
    raise SystemExit("The heart-header ornament stylesheet is not linked from the app shell")

manifest_data = json.loads((WWW / "manifest.webmanifest").read_text(encoding="utf-8"))
if not any(item.get("src") == "./assets/1798325656825.jpg" and item.get("type") == "image/jpeg"
           for item in manifest_data.get("icons", [])):
    raise SystemExit("PWA manifest is not linked to the validated 1798325656825.jpg icon")
for relative in ["scripts/generate-android-icons.py", "scripts/install-markazi-text-font.py",
                 "scripts/configure-android-native.py", "scripts/configure-gradle-mirror.py"]:
    if not (ROOT / relative).is_file():
        raise SystemExit(f"Missing required build script: {relative}")
if (ROOT / "kam.jpg").exists():
    raise SystemExit("Unused duplicate root kam.jpg remains")
print("Focused asset audit completed: active images and Markazi fonts are clean.")
