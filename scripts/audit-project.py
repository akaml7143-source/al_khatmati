#!/usr/bin/env python3
"""Whole-project static audit before building Al-Khatmati."""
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

palette = {
    "--brand-primary": "#202326",
    "--brand-secondary": "#343B3D",
    "--brand-page": "#FAF7F1",
    "--brand-card": "#E5D1B8",
    "--brand-text": "#202326",
    "--brand-muted": "rgba(52, 59, 61, .78)",
    "--brand-border": "rgba(32, 35, 38, .22)",
    "--brand-copper": "#B77B50",
    "--brand-danger": "#B77B50",
}
for token, value in palette.items():
    if not re.search(re.escape(token) + r"\s*:\s*" + re.escape(value) + r"\s*;", css, re.I):
        raise SystemExit(f"Incorrect or missing approved charcoal/copper design token: {token}={value}")

approved_hexes = {"#202326", "#343B3D", "#B77B50", "#E5D1B8", "#FAF7F1"}
css_hexes = {value.upper() for value in re.findall(r"#[0-9a-fA-F]{6}", css)}
if css_hexes != approved_hexes:
    raise SystemExit("Active design stylesheet contains colors outside the approved five-color palette.")

forbidden_legacy_colors = {
    "#12343B", "#2D545E", "#C89666", "#E1B382",
    "#245B62", "#6C9290", "#F3F2EC", "#D9E0DC", "#B64B50",
    "#2B4C6F", "#2A3E56", "#879BB1", "#8799AA",
}
present_legacy = sorted(color for color in forbidden_legacy_colors if color in css.upper())
if present_legacy:
    raise SystemExit("Legacy palette colors were reintroduced: " + ", ".join(present_legacy))

if '<link rel="stylesheet" href="assets/design-system.css?v=99">' not in html:
    raise SystemExit("Approved charcoal/copper stylesheet version is not linked.")
if 'document.documentElement.dataset.designSystem = \'charcoal-copper-v98\'' not in html:
    raise SystemExit("The charcoal-copper v98 forced palette marker is not activated.")
if 'html[data-design-system="charcoal-copper-v98"]' not in css:
    raise SystemExit("The charcoal-copper v98 high-specificity palette lock is missing.")
if '<body data-app-theme="white">' not in html:
    raise SystemExit("Fixed app theme is not present in HTML before JavaScript startup.")
theme_call = html.find("applyAppColorTheme();")
load_call = html.find("loadStudents();")
attendance_call = html.find("initializeAttendance();")
if min(theme_call, load_call, attendance_call) < 0 or not (theme_call < load_call and theme_call < attendance_call):
    raise SystemExit("Fixed palette activation must precede data initialization.")

for protected in ("#welcome-screen {", ".welcome-screen {", ".swipe-control {", ".swipe-thumb {",
                  "#enter-button {", ".heart-shape {", ".page-cell.active {", ".app-shell {", "#pages-grid {"):
    if protected in css:
        raise SystemExit(f"Shared palette directly styles protected UI: {protected}")
final_marker = "FINAL APP-WIDE CHARCOAL/COPPER CASCADE v4"
if final_marker not in css:
    raise SystemExit("Missing final runtime-tested charcoal/copper cascade.")
final_theme = css[css.index(final_marker):]
for required in (":not(#welcome-screen)", ":not(.page-cell)", ":not(.page-cell *)",
                 "background:var(--brand-primary)!important", "background:var(--brand-card)!important",
                 "var(--brand-secondary)", "var(--brand-copper)", "var(--brand-danger)"):
    if required not in final_theme:
        raise SystemExit(f"Final theme is incomplete: {required}")

if "'./assets/design-system.css'" not in sw or not re.search(r"const CACHE_NAME = .al-khatmati-v[0-9]+.;", sw):
    raise SystemExit("Offline app shell must cache the design stylesheet and use a versioned cache name.")
if '<body data-app-theme="white">' not in html:
    raise SystemExit("Fixed app theme is not present in HTML before JavaScript startup.")
theme_call = html.find("applyAppColorTheme();")
load_call = html.find("loadStudents();")
attendance_call = html.find("initializeAttendance();")
if min(theme_call, load_call, attendance_call) < 0 or not (theme_call < load_call and theme_call < attendance_call):
    raise SystemExit("Fixed palette activation must precede data initialization.")

for protected in ("#welcome-screen {", ".welcome-screen {", ".swipe-control {", ".swipe-thumb {",
                  "#enter-button {", ".heart-shape {", ".page-cell.active {", ".app-shell {", "#pages-grid {"):
    if protected in css:
        raise SystemExit(f"Shared palette directly styles protected UI: {protected}")
final_marker = "FINAL APP-WIDE NIGHT BLUE/SAND CASCADE v3"
if final_marker not in css:
    raise SystemExit("Missing final runtime-tested night-blue/sand cascade.")
final_theme = css[css.index(final_marker):]
for required in (":not(#welcome-screen)", ":not(.page-cell)", ":not(.page-cell *)",
                 "background:var(--brand-primary)!important", "background:var(--brand-card)!important",
                 "var(--brand-secondary)", "var(--brand-danger)"):
    if required not in final_theme:
        raise SystemExit(f"Final theme is incomplete: {required}")
installer_source = (ROOT / "scripts" / "install-markazi-text-font.py").read_text(encoding="utf-8")
for source_name, source_text in (("index.html", html), ("sw.js", sw), ("font installer", installer_source)):
    if "navy-geometric-tile.jpg" in source_text:
        raise SystemExit(f"Obsolete navy texture referenced in {source_name}.")
if (WWW / "assets" / "navy-geometric-tile.jpg").exists():
    raise SystemExit("Obsolete navy texture asset was not removed.")

obsolete_themes = ("turquoise", "green", "gold", "midnight", "black", "sky",
                   "lavender", "rose", "sage", "navy")
for name in obsolete_themes:
    if f'body[data-app-theme="{name}"]' in html:
        raise SystemExit(f"Obsolete palette selector remains in app source: {name}")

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
