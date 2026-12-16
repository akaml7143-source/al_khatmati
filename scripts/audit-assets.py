from pathlib import Path
from zipfile import ZipFile, BadZipFile
from PIL import Image
import json
ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / "www"
ASSETS = WWW / "assets"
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
check_image(ASSETS / "kam.jpg", "JPEG", 64)
archive = ASSETS / "vahid.zip"
if not archive.is_file():
    raise SystemExit("Missing supplied font archive: www/assets/vahid.zip")
try:
    with ZipFile(archive) as bundle:
        damaged = bundle.testzip()
        if damaged:
            raise SystemExit(f"Corrupt entry in Vahid archive: {damaged}")
        fonts = [e for e in bundle.infolist() if not e.is_dir() and Path(e.filename).suffix.lower() in {".ttf", ".otf", ".woff", ".woff2", ".ttc"}]
        if not fonts:
            raise SystemExit("Vahid archive contains no supported font files")
        for entry in fonts:
            if entry.file_size <= 0 or entry.file_size > 20 * 1024 * 1024:
                raise SystemExit(f"Invalid Vahid font size: {entry.filename} ({entry.file_size})")
        print("PASS Vahid font archive integrity")
        print("PASS Vahid font files: " + ", ".join(Path(e.filename).name for e in fonts))
except BadZipFile as error:
    raise SystemExit(f"Vahid ZIP archive is damaged: {error}")
manifest_data = json.loads((WWW / "manifest.webmanifest").read_text(encoding="utf-8"))
if not any(e.get("src") == "./assets/Qu.png" for e in manifest_data.get("icons", [])):
    raise SystemExit("PWA manifest is not linked to Qu.png")
print("PASS PWA manifest uses Qu.png")
for relative in ["scripts/generate-android-icons.py","scripts/install-vahid-font.py","scripts/configure-android-native.py","scripts/configure-gradle-mirror.py"]:
    if not (ROOT / relative).is_file():
        raise SystemExit(f"Missing required build script: {relative}")
print("Focused asset audit completed: supplied images and Vahid archive are valid.")
