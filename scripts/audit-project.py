#!/usr/bin/env python3
"""Whole-project integrity and administrative-ledger design audit."""
from pathlib import Path
import ast
import json
import re

ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / "www"
HTML = WWW / "index.html"
CSS = WWW / "assets" / "design-system.css"
SW = WWW / "sw.js"
MANIFEST = WWW / "manifest.webmanifest"
for path in (HTML, CSS, SW, MANIFEST, ROOT / "package.json"):
    if not path.is_file() or path.stat().st_size == 0:
        raise SystemExit(f"Missing or empty source: {path.relative_to(ROOT)}")

html = HTML.read_text(encoding="utf-8")
css = CSS.read_text(encoding="utf-8")
sw = SW.read_text(encoding="utf-8")
manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
font_installer = (ROOT / "scripts" / "install-markazi-text-font.py").read_text(encoding="utf-8")

if "<style>" in html or "</style>" in html:
    raise SystemExit("App styling must remain in the external design stylesheet.")
if 'data-design-system="administrative-ledger-v1"' not in html or 'data-admin-layout="admin-v1"' not in html:
    raise SystemExit("Static administrative-ledger design markers are missing.")
if "document.documentElement.dataset.adminLayout = 'admin-v1'" not in html:
    raise SystemExit("Runtime administrative-ledger marker is missing.")
if "data-notebook-layout=" in html or "dataset.notebookLayout" in html:
    raise SystemExit("Retired school-notebook mode is still activated.")
if 'href="assets/design-system.css?v=109"' not in html:
    raise SystemExit("The v109 stylesheet cache URL is not linked.")

theme_call = html.find("applyAppColorTheme();")
load_call = html.find("loadStudents();")
attendance_call = html.find("initializeAttendance();")
if min(theme_call, load_call, attendance_call) < 0 or not (theme_call < load_call and theme_call < attendance_call):
    raise SystemExit("Theme activation must precede data initialization.")

marker = "ADMINISTRATIVE LEDGER DESIGN SYSTEM v1"
if marker not in css:
    raise SystemExit("The final administrative-ledger stylesheet is missing.")
admin_css = css[css.rfind(marker):]
palette = {
    "--admin-ivory": "#F5F3EE",
    "--admin-paper": "#FFFFFF",
    "--admin-charcoal": "#202A2D",
    "--admin-muted": "#687477",
    "--admin-petrol": "#174C4B",
    "--admin-petrol-dark": "#123D3C",
    "--admin-sand": "#C7B58D",
    "--admin-danger": "#9B4747",
}
for token, value in palette.items():
    if not re.search(re.escape(token) + r"\s*:\s*" + re.escape(value) + r"\s*;", admin_css, re.I):
        raise SystemExit(f"Incorrect palette token: {token}={value}")
allowed = set(palette.values()) | {"#16803D", "#E2E1DB", "#F7F8F5", "#F4F6F3", "#FCFCFA", "#FBFCFA", "#F5F7F4"}
final_hexes = {value.upper() for value in re.findall(r"#[0-9a-fA-F]{6}", admin_css)}
if not final_hexes.issubset(allowed):
    raise SystemExit("Administrative stylesheet contains an unapproved colour.")
for required in (
    "#attendance-screen.active", "#students-screen.active", "#settings-screen.active",
    "#certificate-screen.active", "height:100dvh!important", "overflow-y:auto!important",
    ".attendance-paper", ".students-screen-content", ".settings-screen-card",
    ".student-list-table-heading", ".settings-menu-card", ".attendance-note-overlay",
    ".bottom-nav-btn", "background:var(--admin-petrol)!important",
):
    if required not in admin_css:
        raise SystemExit(f"Administrative layout contract is incomplete: {required}")
if "#welcome-screen" in admin_css or "#pages-grid" in admin_css or ".heart-shape" in admin_css:
    raise SystemExit("The administrative layer must not target home artwork or Quran hearts.")
if re.search(r"(?:^|[,{ \t])\.page-cell\s*\{", admin_css):
    raise SystemExit("The administrative layer must not define Quran heart-cell styles.")

if '"./assets/design-system.css?v=109"' not in font_installer:
    raise SystemExit("Font installer does not preserve the current stylesheet URL.")
if "'./assets/design-system.css?v=109'" not in sw or not sw.startswith("const CACHE_NAME = 'al-khatmati-v102';"):
    raise SystemExit("Offline shell does not precache the current stylesheet and cache version.")
if manifest.get("name") != "الختمة الفردية" or manifest.get("background_color") != "#F5F3EE":
    raise SystemExit("PWA identity or background colour does not match the new design.")
if "const STORAGE_KEY = 'khatma_students_cards_v1'" not in html:
    raise SystemExit("Student persistence key changed.")
if "const TOTAL_PAGES = 604" not in html or "ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'" not in html:
    raise SystemExit("Quran or attendance storage invariants changed.")

def local_ref(raw: str, source: str) -> None:
    raw = raw.strip()
    if not raw or raw.startswith(("#", "data:", "http:", "https:", "mailto:", "tel:", "javascript:")):
        return
    target = raw.split("?", 1)[0].split("#", 1)[0]
    if not target or target in ("./", "."):
        return
    candidate = (WWW / target.lstrip("./")).resolve()
    if WWW.resolve() not in candidate.parents and candidate != WWW.resolve():
        raise SystemExit(f"Reference escapes app directory: {raw} ({source})")
    if not candidate.exists():
        raise SystemExit(f"Broken local app reference: {raw} ({source})")

for attribute, raw in re.findall(r'\b(src|href)\s*=\s*["\']([^"\']+)["\']', html, re.I):
    local_ref(raw, f"index.html {attribute}")
for raw in re.findall(r"url\(\s*['\"]?([^'\")]+)", html + "\n" + css, re.I):
    local_ref(raw, "CSS url()")

shell = re.search(r"const APP_SHELL\s*=\s*\[(.*?)\];", sw, re.S)
if not shell:
    raise SystemExit("Could not parse service-worker APP_SHELL.")
for raw in re.findall(r"""['"]([^'"]+)['"]""", shell.group(1)):
    local_ref(raw, "service-worker APP_SHELL")

depth = 0
for char in css:
    if char == "{":
        depth += 1
    elif char == "}":
        depth -= 1
        if depth < 0:
            raise SystemExit("Unexpected closing CSS brace.")
if depth != 0:
    raise SystemExit("Unbalanced CSS braces.")
if "\ufffd" in html or "\ufffd" in css:
    raise SystemExit("Replacement character found in app source.")

for path in sorted((ROOT / "scripts").glob("*.py")):
    ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    print(f"PASS Python syntax: {path.relative_to(ROOT)}")

TEXT_SUFFIXES = {".html", ".css", ".js", ".mjs", ".py", ".md", ".json", ".yml", ".yaml", ".webmanifest"}
TEXT_ROOTS = (ROOT / "scripts", WWW)
text_sources = [ROOT / "README.md", ROOT / "package.json", ROOT / "capacitor.config.json", ROOT / ".github" / "workflows" / "build-apk.yml"]
for base in TEXT_ROOTS:
    if base.exists():
        text_sources.extend(path for path in base.rglob("*") if path.is_file() and path.suffix.lower() in TEXT_SUFFIXES)
seen = set()
for path in sorted(set(text_sources)):
    if not path.is_file():
        continue
    source = path.read_text(encoding="utf-8", errors="strict")
    if "\ufffd" in source or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", source):
        raise SystemExit(f"Invalid character or control byte in {path.relative_to(ROOT)}")
    if re.search(r"(?:\u00c3[\x80-\xbf]|\u00c2[\x80-\xbf]|\u00e2\u20ac)", source):
        raise SystemExit(f"Possible UTF-8 corruption in {path.relative_to(ROOT)}")
    seen.add(path)

ids = re.findall(r'\bid="([^"]+)"', html, re.I)
duplicates = sorted({item for item in ids if ids.count(item) > 1})
if duplicates:
    raise SystemExit("Duplicate HTML IDs: " + ", ".join(duplicates))
if "function validIsoDate(" in html or ".form-error" in css:
    raise SystemExit("A retired helper or unused form-error style was reintroduced.")

print(f"PASS administrative palette ({len(palette)} tokens), local assets, CSS integrity and {len(seen)} text sources; package={package.get('name')}")
