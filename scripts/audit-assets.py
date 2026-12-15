from pathlib import Path
import hashlib
import xml.etree.ElementTree as ET
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

def require_pair(primary: Path, copy: Path, expected_format: str):
    if not primary.is_file() or not copy.is_file():
        raise SystemExit(f"Missing asset: {primary} or {copy}")
    primary_bytes = primary.read_bytes()
    copy_bytes = copy.read_bytes()
    if hashlib.sha256(primary_bytes).digest() != hashlib.sha256(copy_bytes).digest():
        raise SystemExit(f"Asset copies differ: {primary.relative_to(ROOT)} != {copy.relative_to(ROOT)}")
    try:
        probe = Image.open(primary)
        if probe.format != expected_format:
            raise SystemExit(f"Wrong image format for {primary.name}: {probe.format}")
        probe.verify()
        with Image.open(primary) as image:
            width, height = image.size
            if width < 64 or height < 64:
                raise SystemExit(f"Image resolution is too small: {primary.name} {image.size}")
    except Exception as error:
        raise SystemExit(f"Image file is damaged: {primary.relative_to(ROOT)}: {error}")
    print(f"PASS {primary.relative_to(ROOT)} and {copy.relative_to(ROOT)} ({width}x{height}, identical)")

require_pair(ROOT / "ku.png", ROOT / "www" / "assets" / "ku.png", "PNG")
require_pair(ROOT / "kam.jpg", ROOT / "www" / "assets" / "kam.jpg", "JPEG")

for path in [
    ROOT / "www" / "assets" / "logo-left.svg",
    ROOT / "www" / "assets" / "logo-right.svg",
]:
    if not path.is_file():
        raise SystemExit(f"Missing SVG asset: {path.relative_to(ROOT)}")
    try:
        root = ET.parse(path).getroot()
    except Exception as error:
        raise SystemExit(f"SVG file is damaged: {path.relative_to(ROOT)}: {error}")
    if root.tag.split("}")[-1].lower() != "svg":
        raise SystemExit(f"Invalid SVG root element: {path.relative_to(ROOT)}")
    print(f"PASS {path.relative_to(ROOT)} (valid SVG XML)")

print("Asset audit completed; no corrupt project image or SVG files were found.")
