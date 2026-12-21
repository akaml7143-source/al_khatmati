#!/usr/bin/env python3
"""Whole-project source, integrity and final school-notebook audit."""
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
        raise SystemExit(f"Missing or empty required source: {path.relative_to(ROOT)}")

html = HTML.read_text(encoding="utf-8")
css = CSS.read_text(encoding="utf-8")
sw = SW.read_text(encoding="utf-8")
manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))

if "<style>" in html or "</style>" in html:
    raise SystemExit("All application styling must use the single external design-system.css file.")
if '<link rel="stylesheet" href="assets/design-system.css?v=108">' not in html:
    raise SystemExit("Notebook v8 stylesheet cache version is not linked.")
if 'data-notebook-layout="school-v8"' not in html:
    raise SystemExit("Static school-v8 root marker is missing.")
if "document.documentElement.dataset.notebookLayout = 'school-v8'" not in html:
    raise SystemExit("Runtime school-v8 root marker is missing.")
if ":not(#guard-" in css or re.search(r"#(attendance-screen|students-screen|settings-screen|certificate-screen)(?:#\1)+", css):
    raise SystemExit("Legacy CSS specificity boosters remain.")

theme_call = html.find("applyAppColorTheme();")
load_call = html.find("loadStudents();")
attendance_call = html.find("initializeAttendance();")
if min(theme_call, load_call, attendance_call) < 0 or not (theme_call < load_call and theme_call < attendance_call):
    raise SystemExit("Notebook theme activation must precede data initialization.")

notebook_marker = "FINAL SCHOOL NOTEBOOK SINGLE SOURCE v8"
if notebook_marker not in css:
    raise SystemExit("Missing final single-source school notebook v8 stylesheet.")
notebook_css = css[css.index(notebook_marker):]
palette = {
    "--brand-primary": "#000000",
    "--brand-secondary": "#000000",
    "--brand-page": "#FFFFFF",
    "--brand-card": "#FFFFFF",
    "--brand-text": "#000000",
    "--brand-muted": "rgba(0,0,0,.72)",
    "--brand-border": "rgba(0,0,0,.22)",
    "--brand-copper": "#000000",
    "--brand-danger": "#000000",
    "--school-notebook-tick": "#16803D",
}
for token, value in palette.items():
    if not re.search(re.escape(token) + r"\s*:\s*" + re.escape(value) + r"\s*;", notebook_css, re.I):
        raise SystemExit(f"Incorrect final notebook token: {token}={value}")

allowed_final_hexes = {"#000000", "#FFFFFF", "#16803D"}
final_hexes = {value.upper() for value in re.findall(r"#[0-9a-fA-F]{6}", notebook_css)}
if not final_hexes.issubset(allowed_final_hexes):
    raise SystemExit("Final notebook lock contains a colour outside black, white and the green check.")
for required in (
    "linear-gradient(to left",
    "repeating-linear-gradient(to bottom,#FFFFFF 0,#FFFFFF 33px",
    "var(--school-notebook-line)",
    "var(--school-notebook-margin)",
    "main.app-shell:has(> #attendance-screen.active)",
    "#attendance-screen.active",
    "#students-screen.active",
    "#certificate-screen.active",
    "#settings-screen.active",
    "height:100dvh!important",
    "overflow-y:auto!important",
    "#attendance-screen .attendance-name-input",
    ".attendance-note-overlay:not([hidden])",
    "#edit-name-modal.show",
    "#pin-modal.show",
    "#students-screen .students-header-actions",
    "#students-screen .students-add-btn",
    "#students-screen #student-search-toggle",
    "#students-screen .students-bottom-nav",
    "#settings-screen .settings-detail:not([hidden])",
    "height:34px!important",
    "background:transparent!important",
    "button:not(.page-cell):not(.page-cell *)",
):
    if required not in notebook_css:
        raise SystemExit(f"Notebook v8 layout is incomplete: {required}")
if re.search(r"(?:^|[,{\s])\.page-cell\s*\{", notebook_css) or "#pages-grid" in notebook_css or ".heart-shape" in notebook_css:
    raise SystemExit("Notebook v8 must not directly style the Quran heart grid or its SVGs.")
if not re.search(r"button:not\(\.page-cell\)", notebook_css) or ":not(.page-cell *)" not in notebook_css:
    raise SystemExit("Certificate page actions must exclude Quran heart cells and descendants.")
font_installer_for_audit = (ROOT / "scripts" / "install-markazi-text-font.py").read_text(encoding="utf-8")
if '"./assets/design-system.css?v=108"' not in font_installer_for_audit:
    raise SystemExit("Font installer would overwrite the versioned notebook CSS cache entry.")
if "'./assets/design-system.css?v=108'" not in sw or not sw.startswith("const CACHE_NAME = 'al-khatmati-v101';"):
    raise SystemExit("Offline cache must precache the exact notebook v8 CSS URL.")

# Parse every repository Python script to catch syntax/encoding damage.
for path in sorted((ROOT / "scripts").glob("*.py")):
    ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    print(f"PASS Python source: {path.relative_to(ROOT)}")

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
for raw in re.findall(r'url\(\s*["\']?([^"\')]+)', html + "\n" + css, re.I):
    local_ref(raw, "CSS url()")

shell = re.search(r"const APP_SHELL\s*=\s*\[(.*?)\];", sw, re.S)
if not shell:
    raise SystemExit("Could not parse APP_SHELL from the service worker.")
for raw in re.findall(r"['\"]([^'\"]+)['\"]", shell.group(1)):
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

if manifest.get("name") != "الختمة الفردية" or manifest.get("background_color") != "#FAF7F1":
    raise SystemExit("PWA name/background no longer match the approved charcoal/copper app identity.")
if "const STORAGE_KEY = 'khatma_students_cards_v1'" not in html:
    raise SystemExit("Student data storage key changed.")
print(f"PASS local references, CSS integrity, and {len(palette)} palette tokens; package={package.get('name')}")


# Scan every tracked text source for broken UTF-8, replacement glyphs, mojibake and hidden control bytes.
TEXT_SUFFIXES = {".html", ".css", ".js", ".mjs", ".py", ".md", ".json", ".yml", ".yaml", ".webmanifest"}
TEXT_ROOTS = (ROOT / "scripts", WWW)
text_sources = [ROOT / "README.md", ROOT / "package.json", ROOT / "capacitor.config.json",
                ROOT / ".github" / "workflows" / "build-apk.yml"]
for base in TEXT_ROOTS:
    if base.exists():
        text_sources.extend(path for path in base.rglob("*")
                            if path.is_file() and path.suffix.lower() in TEXT_SUFFIXES)
seen_sources = set()
for path in sorted(text_sources):
    if path in seen_sources or not path.is_file():
        continue
    seen_sources.add(path)
    try:
        source_text = path.read_text(encoding="utf-8", errors="strict")
    except UnicodeDecodeError as error:
        raise SystemExit(f"Invalid UTF-8 text source: {path.relative_to(ROOT)}: {error}")
    if "\ufffd" in source_text:
        raise SystemExit(f"Replacement character found in {path.relative_to(ROOT)}")
    if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", source_text):
        raise SystemExit(f"Hidden control character found in {path.relative_to(ROOT)}")
    if re.search(r"(?:\u00c3[\x80-\xbf]|\u00c2[\x80-\xbf]|\u00e2\u20ac[\u2122\u201c\u201d\u2018\u2014\u2013]|\u00ef\u00bb\u00bf|\u00f0\u0178)", source_text):
        raise SystemExit(f"Likely UTF-8 mojibake found in {path.relative_to(ROOT)}")

# Static HTML IDs must be unique; duplicates break labels, navigation and scripts unpredictably.
html_ids = re.findall(r'\bid="([^"]+)"', html, re.I)
duplicate_ids = sorted({item for item in html_ids if html_ids.count(item) > 1})
if duplicate_ids:
    raise SystemExit("Duplicate HTML IDs: " + ", ".join(duplicate_ids))

# Retired code and styles must not be reintroduced accidentally.
if "function validIsoDate(" in html:
    raise SystemExit("Unused validIsoDate helper was reintroduced.")
if any(token in html for token in ("settings-modal", "settings-card")):
    raise SystemExit("Retired modal-based settings styles were reintroduced.")
if ".form-error" in css:
    raise SystemExit("Unused generic .form-error selector was reintroduced.")

print(f"PASS UTF-8, damaged-character, duplicate-ID and retired-selector checks across {len(seen_sources)} text sources")
