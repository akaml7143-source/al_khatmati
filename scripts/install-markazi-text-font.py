from pathlib import Path, PurePosixPath
from zipfile import ZipFile, BadZipFile
import hashlib
import re
import shutil

ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / "www"
ASSETS = WWW / "assets"
ARCHIVE = ROOT / "scripts" / "markazi-text.zip"
OUTPUT = ASSETS / "markazi-text-fonts"
HTML = WWW / "index.html"
CSS = ASSETS / "design-system.css"
SW = WWW / "sw.js"
SUPPORTED = {
    ".ttf": ("truetype", b"\x00\x01\x00\x00"),
    ".otf": ("opentype", b"OTTO"),
    ".woff": ("woff", b"wOFF"),
    ".woff2": ("woff2", b"wOF2"),
}
SELECTED_FONT_PATHS = {
    "markazi-text/desktop/markazi-text.ttf",
    "markazi-text/web/markazi-text-arabic.woff2",
    "markazi-text/web/markazi-text-500-arabic.woff2",
    "markazi-text/web/markazi-text-600-arabic.woff2",
    "markazi-text/web/markazi-text-700-arabic.woff2",
}
if not ARCHIVE.is_file():
    raise SystemExit("Missing Markazi Text archive: scripts/markazi-text.zip")
if not HTML.is_file() or not CSS.is_file() or not SW.is_file():
    raise SystemExit("Application HTML, consolidated design stylesheet or service worker is missing")
if any((ASSETS / name).exists() for name in ("heart-backup-ui.css", "palette-silver-burgundy.css")):
    raise SystemExit("Retired split CSS layers must be removed after consolidation.")

# Clean any output left by the previous font before extracting the new family.
if OUTPUT.exists():
    shutil.rmtree(OUTPUT)
old_vahid = ASSETS / "vahid-fonts"
if old_vahid.exists():
    shutil.rmtree(old_vahid)

try:
    with ZipFile(ARCHIVE) as archive:
        corrupt = archive.testzip()
        if corrupt:
            raise SystemExit(f"Corrupt member in Markazi ZIP: {corrupt}")
        candidates = []
        for info in archive.infolist():
            if info.is_dir():
                continue
            relative = PurePosixPath(info.filename)
            if relative.is_absolute() or ".." in relative.parts:
                continue
            suffix = relative.suffix.lower()
            if suffix not in SUPPORTED:
                continue
            if info.file_size <= 0 or info.file_size > 30 * 1024 * 1024:
                raise SystemExit(f"Invalid font file size in archive: {info.filename} ({info.file_size})")
            if relative.as_posix() in SELECTED_FONT_PATHS:
                candidates.append((info, relative, suffix))
        found = {relative.as_posix() for _, relative, _ in candidates}
        if found != SELECTED_FONT_PATHS or len(candidates) != 5:
            missing = sorted(SELECTED_FONT_PATHS - found)
            raise SystemExit("Required Markazi web fonts or Latin fallback are missing: " + ", ".join(missing))
        candidates.sort(key=lambda item: (
            0 if any(term in item[1].name.lower() for term in ("variable", "[wght]", "wght")) else 1,
            item[1].name.lower()
        ))
        OUTPUT.mkdir(parents=True, exist_ok=True)
        generated = []
        for index, (info, relative, suffix) in enumerate(candidates, 1):
            data = archive.read(info)
            fmt, signature = SUPPORTED[suffix]
            if not data.startswith(signature):
                raise SystemExit(f"Invalid {suffix[1:].upper()} font header: {info.filename}")
            safe = re.sub(r"[^A-Za-z0-9._-]+", "-", relative.stem).strip("-") or f"font-{index}"
            name = f"markazi-{index:02d}-{safe}{suffix}"
            (OUTPUT / name).write_bytes(data)
            generated.append((name, fmt, relative.name, hashlib.sha256(data).hexdigest()))
except BadZipFile as error:
    raise SystemExit(f"Markazi ZIP archive cannot be opened: {error}")

def font_weight(filename):
    name = filename.lower()
    numeric_weight = re.search(r"(?<![0-9])([1-9]00)(?![0-9])", name)
    if numeric_weight:
        return numeric_weight.group(1)
    if any(term in name for term in ("variable", "[wght]", "wght")):
        return "400 700"
    for term, value in [
        ("thin", 100), ("extralight", 200), ("extra-light", 200), ("light", 300),
        ("medium", 500), ("semibold", 600), ("semi-bold", 600), ("bold", 700)
    ]:
        if term in name:
            return str(value)
    return "400"

rules = []
for filename, fmt, original, digest in generated:
    weight = font_weight(original)
    if "arabic" in original.lower():
        unicode_range = "unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF;"
    else:
        unicode_range = "unicode-range:U+0000-024F,U+1E00-1EFF,U+2000-206F,U+20A0-20AB,U+20AD-20CF;"
    rules.append(
        "@font-face{font-family:'Markazi Text';src:url('./" + filename +
        "') format('" + fmt + "');font-style:normal;font-weight:" + weight +
        ";" + unicode_range + "font-display:swap;}"
    )
(OUTPUT / "fonts.css").write_text("\n".join(rules) + "\n", encoding="utf-8")

html = HTML.read_text(encoding="utf-8")
css = CSS.read_text(encoding="utf-8")
required_link = '<link rel="stylesheet" href="assets/markazi-text-fonts/fonts.css">'
required_rule = '*, *::before, *::after { font-family: "Markazi Text", Tahoma, Arial, sans-serif !important; }'
if required_link not in html or required_rule not in css:
    raise SystemExit("index.html is not configured to use Markazi Text globally")
if "Vahid" in html or "vahid-fonts" in html:
    raise SystemExit("Old Vahid font reference remains in the app HTML")

sw = SW.read_text(encoding="utf-8")
# Preserve the cache version explicitly set in www/sw.js; do not reset it during font installation.
shell = [
    "./", "./index.html", "./assets/design-system.css?v=149", "./date-utils.js", "./student-ranking.js",
    "./attendance-student-link.js", "./attendance-statistics.js", "./manifest.webmanifest", "./assets/1798325656825.jpg", "./assets/k8u.png",
    "./assets/heart-header-ornament.svg", "./assets/heart-header-ornament.css",
    "./assets/markazi-text-fonts/fonts.css"
]
shell.extend("./assets/markazi-text-fonts/" + item[0] for item in generated)
shell_js = "[" + ", ".join("'" + item + "'" for item in shell) + "]"
sw = re.sub(r"const APP_SHELL = \[.*?\];", "const APP_SHELL = " + shell_js + ";", sw, count=1, flags=re.S)
SW.write_text(sw, encoding="utf-8")

print("Markazi Text extracted and selected as the only app font.")
for filename, fmt, original, digest in generated:
    print(f"FONT {original} -> {filename} sha256={digest}")
print(f"OFFLINE CACHE includes {len(generated)} selected Markazi font file(s); the complete original ZIP remains untouched.")
print(f"PACKAGED_FONT_BYTES {sum((OUTPUT / item[0]).stat().st_size for item in generated):,}")
