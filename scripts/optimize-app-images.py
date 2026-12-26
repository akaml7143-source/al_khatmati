from pathlib import Path
from tempfile import NamedTemporaryFile
import os
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "www" / "assets"
TARGETS = tuple(path.name for path in ASSETS.glob("*.png"))

def optimize_losslessly(path: Path) -> tuple[int, int, bool]:
    if not path.is_file():
        raise SystemExit(f"Missing required image: {path.relative_to(ROOT)}")
    before = path.stat().st_size
    with Image.open(path) as source:
        source.load()
        original_size = source.size
        original_mode = source.mode
        original_pixels = source.tobytes()
        info = dict(source.info)
        # Preserve embedded color profiles and common display metadata.
        save_options = {"optimize": True, "compress_level": 9}
        for key in ("icc_profile", "dpi", "transparency", "exif"):
            if key in info:
                save_options[key] = info[key]
        # Pillow may discard some color-rendering chunks; keep the original
        # when those chunks are present rather than risk changing appearance.
        if any(key in info for key in ("gamma", "srgb", "chromaticity")):
            print(f"KEEP {path.name}: original color-rendering metadata retained")
            return before, before, False
        temporary = path.with_name(path.name + ".optimized")
        try:
            source.copy().save(temporary, format="PNG", **save_options)
            with Image.open(temporary) as candidate:
                candidate.load()
                if (candidate.size != original_size or candidate.mode != original_mode
                        or candidate.tobytes() != original_pixels):
                    raise SystemExit(f"Lossless PNG verification failed: {path.name}")
            after = temporary.stat().st_size
            if after < before:
                os.replace(temporary, path)
                return before, after, True
            temporary.unlink(missing_ok=True)
            return before, before, False
        finally:
            if temporary.exists():
                temporary.unlink()

total_before = 0
total_after = 0
for name in TARGETS:
    before, after, changed = optimize_losslessly(ASSETS / name)
    total_before += before
    total_after += after
    print(f"{'OPTIMIZED' if changed else 'UNCHANGED'} {name}: {before:,} -> {after:,} bytes")
print(f"PNG_TOTAL {total_before:,} -> {total_after:,} bytes; saved {total_before-total_after:,} bytes")
