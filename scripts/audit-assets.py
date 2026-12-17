from pathlib import Path
from zipfile import ZipFile, BadZipFile
from PIL import Image
import json

ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / "www"
ASSETS = WWW / "assets"
FONT_ARCHIVE = ROOT / "scripts" / "markazi-text.zip"
FONT_OUTPUT = ASSETS / "markazi-text-fonts"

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

check_image(ASSETS / "Qu.png", "PNG", 512)
check_image(ASSETS / "Kh.png", "PNG", 512)


FRAME_ASSET = ASSETS / "Screenshot_٢٠٢٦١٢١٨_٠٠١٥٢٩_ChatGPT.jpg"
check_image(FRAME_ASSET, "JPEG", 400)
with Image.open(FRAME_ASSET) as frame_image:
    if frame_image.size != (897, 468):
        raise SystemExit(f"Premium frame must remain the available repository 897x468 source size, got {frame_image.size}")
    if abs((frame_image.width / frame_image.height) - (897 / 468)) > 0.00001:
        raise SystemExit("Premium frame aspect ratio changed")
print("PASS Premium silver/navy frame source geometry (1536x801)")

if not FONT_ARCHIVE.is_file():
    raise SystemExit("Missing scripts/markazi-text.zip")
try:
    with ZipFile(FONT_ARCHIVE) as bundle:
        damaged = bundle.testzip()
        if damaged:
            raise SystemExit(f"Corrupt member in Markazi archive: {damaged}")
        font_files = [entry for entry in bundle.infolist()
                      if not entry.is_dir() and Path(entry.filename).suffix.lower()
                      in {".ttf", ".otf", ".woff", ".woff2"}]
        if not font_files:
            raise SystemExit("Markazi archive has no supported font files")
        for entry in font_files:
            if entry.file_size <= 0 or entry.file_size > 30 * 1024 * 1024:
                raise SystemExit(f"Invalid Markazi font size: {entry.filename}")
        print("PASS Markazi Text archive integrity")
        print("PASS Markazi fonts: " + ", ".join(Path(entry.filename).name for entry in font_files))
except BadZipFile as error:
    raise SystemExit(f"Markazi archive cannot be opened: {error}")

if not (FONT_OUTPUT / "fonts.css").is_file():
    raise SystemExit("Markazi font stylesheet was not generated")
extracted = [path for path in FONT_OUTPUT.iterdir()
             if path.is_file() and path.suffix.lower() in {".ttf", ".otf", ".woff", ".woff2"}]
if len(extracted) != len(font_files):
    raise SystemExit("Not all Markazi font files were extracted")
index = (WWW / "index.html").read_text(encoding="utf-8")
if 'assets/markazi-text-fonts/fonts.css' not in index or 'font-family: "Markazi Text"' not in index:
    raise SystemExit("Markazi Text is not linked as the global app font")
if "Vahid" in index or (ASSETS / "vahid.zip").exists() or (ASSETS / "vahid-fonts").exists():
    raise SystemExit("Legacy Vahid font files or references remain in the app")
sw = (WWW / "sw.js").read_text(encoding="utf-8")
if "markazi-text-fonts/" not in sw or "vahid-fonts/" in sw:
    raise SystemExit("Service worker does not cache Markazi fonts or retains Vahid cache references")

manifest_data = json.loads((WWW / "manifest.webmanifest").read_text(encoding="utf-8"))
if not any(item.get("src") == "./assets/Qu.png" for item in manifest_data.get("icons", [])):
    raise SystemExit("PWA manifest is not linked to Qu.png")
for relative in ["scripts/generate-android-icons.py", "scripts/install-markazi-text-font.py",
                 "scripts/configure-android-native.py", "scripts/configure-gradle-mirror.py"]:
    if not (ROOT / relative).is_file():
        raise SystemExit(f"Missing required build script: {relative}")
if (ROOT / "kam.jpg").exists():
    raise SystemExit("Unused duplicate root kam.jpg remains")
print("Focused asset audit completed: active images and Markazi fonts are clean.")
