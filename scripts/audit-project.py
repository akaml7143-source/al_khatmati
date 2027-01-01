#!/usr/bin/env python3
"""Whole-project integrity audit for the consolidated administrative ledger."""
from pathlib import Path
import ast
import json
import re

ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / "www"
HTML = WWW / "index.html"
CSS = WWW / "assets" / "design-system.css"
HEART_CSS = CSS
PALETTE_CSS = CSS
SW = WWW / "sw.js"
MANIFEST = WWW / "manifest.webmanifest"
NATIVE_MUSHAF = ROOT / "native" / "MushafComposeOverlay.kt"
NATIVE_BRIDGE = ROOT / "native" / "KhatmaMushafNativeBridge.java"
THULUTH_FONT = ROOT / "android" / "app" / "src" / "main" / "res" / "font" / "khatma_thuluth.ttf"
THULUTH_LICENSE = ROOT / "android" / "app" / "src" / "main" / "assets" / "fonts" / "THOLOTH-COPYING.txt"
MUSHAF_CONFIG = ROOT / "scripts" / "configure-mushaf-compose.py"
MUSHAF_LOCK_PATH = ROOT / "scripts" / "mushaf-integrity.lock.json"
MUSHAF_VERIFY_PATH = ROOT / "scripts" / "verify-mushaf-source.py"
REQUIRED = (HTML, CSS, SW, MANIFEST, NATIVE_MUSHAF, NATIVE_BRIDGE, MUSHAF_CONFIG, MUSHAF_LOCK_PATH, MUSHAF_VERIFY_PATH, ROOT / "package.json")
for path in REQUIRED:
    if not path.is_file() or path.stat().st_size == 0:
        raise SystemExit(f"Missing or empty source: {path.relative_to(ROOT)}")

html = HTML.read_text(encoding="utf-8")
css = CSS.read_text(encoding="utf-8")
if any((WWW / "assets" / name).exists() for name in ("heart-backup-ui.css", "palette-silver-burgundy.css")):
    raise SystemExit("Retired split CSS files must be absent from the cleaned project.")
heart_marker = "/* ===== Consolidated heart and backup layout rules ===== */"
palette_marker = "/* ===== Consolidated ivory and burgundy palette rules ===== */"
if heart_marker not in css or palette_marker not in css:
    raise SystemExit("The consolidated stylesheet is missing its original cascade layer markers.")
base_stylesheet, style_tail = css.split(heart_marker, 1)
heart_css, palette_css = style_tail.split(palette_marker, 1)
sw = SW.read_text(encoding="utf-8")
manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
font_installer = (ROOT / "scripts" / "install-markazi-text-font.py").read_text(encoding="utf-8")
icon_generator = (ROOT / "scripts" / "generate-android-icons.py").read_text(encoding="utf-8")
mushaf_lock = json.loads(MUSHAF_LOCK_PATH.read_text(encoding="utf-8"))
expected_mushaf_assets = {
    "mushaf/src/main/assets/mushaf/hafs.tsv": "2977bbf22668ed266df65443e636008b423eed0c",
    "mushaf/src/main/assets/mushaf/layout.txt": "1171e6d80d958086a1e6bfca260ab805cb2286ae",
    "mushaf/src/main/res/font/uthmanic_hafs.ttf": "1584d9248d22af73e336310d1017ffe0e801b38c",
}
if mushaf_lock.get("pageCount") != 604 or mushaf_lock.get("fullAuditPasses") != 3:
    raise SystemExit("The immutable Quran lock must enforce 604 pages and three complete audit passes.")
if mushaf_lock.get("upstream", {}).get("tag") != "1.4.1" or mushaf_lock.get("upstream", {}).get("commit") != "9dce5d622a4c3505baebeefba807671bfb5de117":
    raise SystemExit("The pinned Quran renderer tag/commit changed without explicit review.")
if {item["path"]: item["gitBlobSha1"] for item in mushaf_lock.get("upstream", {}).get("assets", [])} != expected_mushaf_assets:
    raise SystemExit("Quran text, Madinah layout or Uthmanic Hafs font differs from the immutable lock.")


if len(css.encode("utf-8")) > 170000:
    raise SystemExit("The single consolidated design stylesheet exceeds 170 KB.")
if re.search(r"school-v8|school-notebook|data-notebook-layout|charcoal-copper|#2B4C6F|#2C4968|#B0BCC8|#FAF7F1", css):
    raise SystemExit("A retired colour or notebook layout remains in the active stylesheet.")
if "<style>" in html or "</style>" in html:
    raise SystemExit("App styling must remain in the single external stylesheet.")
if 'data-design-system="administrative-ledger-v4"' not in html or 'data-admin-layout="admin-v4"' not in html:
    raise SystemExit("Static administrative-ledger v2 markers are missing.")
if "document.documentElement.dataset.adminLayout = 'admin-v4'" not in html:
    raise SystemExit("Runtime admin-v4 marker is missing.")
if html.count('href="assets/design-system.css?v=149"') != 1 or "heart-backup-ui.css" in html or "palette-silver-burgundy.css" in html:
    raise SystemExit("HTML must link one consolidated stylesheet and no retired split CSS layers.")
if "data-notebook-layout=" in html or "dataset.notebookLayout" in html:
    raise SystemExit("Retired notebook layout is still activated.")

theme_call = html.find("applyAppColorTheme();")
load_call = html.find("loadStudents();")
attendance_call = html.find("initializeAttendance();")
if min(theme_call, load_call, attendance_call) < 0 or not (theme_call < load_call and theme_call < attendance_call):
    raise SystemExit("Theme activation must precede data initialization.")

marker = "ADMINISTRATIVE LEDGER DESIGN SYSTEM v4"
if marker not in base_stylesheet:
    raise SystemExit("The v2 administrative stylesheet block is missing.")
admin_css = base_stylesheet[base_stylesheet.rfind(marker):]
palette = {
    "--admin-canvas": "#F5F2E8",
    "--admin-paper": "#F5F2E8",
    "--admin-contrast": "#F5F2E8",
    "--admin-card-soft": "#F5F2E8",
    "--admin-ink": "#171717",
    "--admin-muted": "#171717",
    "--admin-petrol": "#6B2638",
    "--admin-petrol-deep": "#6B2638",
    "--admin-sand": "#F5F2E8",
    "--admin-line": "#6B2638",
    "--admin-soft": "#F5F2E8",
    "--admin-field": "#F5F2E8",
    "--admin-success": "#6B2638",
    "--admin-danger": "#6B2638",
    "--admin-danger-bg": "#F5F2E8",
}
for token, value in palette.items():
    if not re.search(re.escape(token) + r"\s*:\s*" + re.escape(value) + r"\s*;", admin_css, re.I):
        raise SystemExit(f"Incorrect palette token: {token}={value}")
# The base stylesheet retains legacy fallback declarations; validate the active theme layer.
theme_hexes = {value.upper() for value in re.findall(r"#[0-9a-fA-F]{6}", palette_css)}
if not theme_hexes.issubset({"#F5F2E8", "#171717", "#6B2638", "#4B1B28", "#256B54", "#174835", "#8A6A35", "#60461F", "#807055", "#5C4F3D", "#526B43", "#35472C", "#75546F", "#523C4E", "#245B78", "#173D52", "#C6531B", "#85310D", "#247FA6", "#164E68", "#8F001A", "#FFFFFF", "#D8D1C6"}):
    raise SystemExit("The active theme layer contains a colour outside the approved ivory, black, burgundy, green and sand palette.")
if not all(token in palette_css for token in (
    "--app-ivory:#F5F2E8", "--app-burgundy:#6B2638", "--app-black:#171717",
    ':root[data-color-theme="orange"]{--app-accent:#C6531B;--app-accent-deep:#85310D;--app-accent-shadow:rgba(198,83,27,.18)}',
    ':root[data-color-theme="sky"]{--app-accent:#247FA6;--app-accent-deep:#164E68;--app-accent-shadow:rgba(36,127,166,.18)}',
    ':root[data-color-theme="quietSand"]{--app-accent:#807055;--app-accent-deep:#5C4F3D;--app-accent-shadow:rgba(128,112,85,.18)}',
    ':root[data-color-theme="olive"]{--app-accent:#526B43;--app-accent-deep:#35472C;--app-accent-shadow:rgba(82,107,67,.18)}',
    ':root[data-color-theme="mauve"]{--app-accent:#75546F;--app-accent-deep:#523C4E;--app-accent-shadow:rgba(117,84,111,.18)}',
    ':root[data-color-theme="deepBlue"]{--app-accent:#245B78;--app-accent-deep:#173D52;--app-accent-shadow:rgba(36,91,120,.18)}',
    "--admin-petrol:var(--app-accent)", "--admin-line:var(--app-accent)", "--app-accent-shadow:rgba(107,38,56,.18)",
    "html[data-color-theme] body #settings-screen button:not(.app-theme-choice)",
    "#settings-screen .theme-swatch-sky{background:#247FA6}",
    "#settings-screen .theme-swatch-quietSand{background:#807055}",
    "#settings-screen .theme-swatch-olive{background:#526B43}",
    "#settings-screen .theme-swatch-mauve{background:#75546F}",
    "#settings-screen .theme-swatch-deepBlue{background:#245B78}",
    "html[data-color-theme] body #attendance-screen button:not(.attendance-serial)",
)):
    raise SystemExit("The approved ivory, burgundy and black theme values are incomplete.")

for required in (
    "#attendance-screen.active", "#students-screen.active", "#certificate-screen.active",
    "#settings-screen.active", "height:100dvh", "overflow-y:auto",
    ".attendance-paper", ".students-screen-content", ".settings-screen-card",
    ".student-list-table-heading", ".settings-menu-card", ".attendance-note-overlay",
    ".bottom-nav-btn", "--admin-control-height:34px", "--admin-field-height:36px",
):
    if required not in admin_css:
        raise SystemExit(f"Admin layout contract is incomplete: {required}")
if not all(token in css for token in (
    "width:92%;height:92%", "transform:scaleX(-1)!important",
    "direction:rtl!important;text-align:right!important",
    "transform:rotate(-45deg) scaleX(-1)!important",
    "height:16px;min-height:16px;max-height:16px",
)):
    raise SystemExit("Attendance note RTL alignment, expanded writing area, paper dimensions or 16px actions are stale.")

if "#welcome-screen" in admin_css or "#pages-grid" in admin_css or ".heart-shape" in admin_css:
    raise SystemExit("Admin layer must not style the home artwork or Quran heart cells.")

required_offline_scripts = ("./date-utils.js", "./student-ranking.js", "./attendance-student-link.js", "./attendance-statistics.js")
if any(f'"{script}"' not in sw and f"'{script}'" not in sw for script in required_offline_scripts):
    raise SystemExit("The service-worker cache is missing an application JavaScript module.")
if any(f'"{script}"' not in font_installer and f"'{script}'" not in font_installer for script in required_offline_scripts):
    raise SystemExit("The font installer and service-worker offline shell do not include the same application modules.")
if not sw.startswith("const CACHE_NAME = 'al-khatmati-v152';") or "'./assets/design-system.css?v=149'" not in sw or "heart-backup-ui.css" in sw or "palette-silver-burgundy.css" in sw or "'./assets/1798325656825.jpg'" not in sw:
    raise SystemExit("Service worker cache or stylesheet URL is stale.")
if '"./assets/design-system.css?v=149"' not in font_installer or "heart-backup-ui.css?v=21" in font_installer or "palette-silver-burgundy.css?v=9" in font_installer or '"./assets/k8u.png"' not in font_installer or '"./assets/1798325656825.jpg"' not in font_installer:
    raise SystemExit("Font installer does not preserve the current stylesheet URL.")
if 'src="assets/k8u.png"' not in html or "assets/Kh.png" in html + sw + font_installer:
    raise SystemExit("Homepage image or offline shell does not use k8u.png consistently.")
if not any(item.get("src") == "./assets/1798325656825.jpg" and item.get("type") == "image/jpeg" for item in manifest.get("icons", [])):
    raise SystemExit("PWA launcher icon must use 1798325656825.jpg.")
if not all(token in icon_generator for token in (
    'SOURCE = ROOT / "www" / "assets" / "1798325656825.jpg"',
    '"@mipmap/khatma_launcher"', '"@mipmap/khatma_launcher_round"',
    "khatma_launcher_foreground.png", "Verified 1798325656825.jpg"
)):
    raise SystemExit("Android launcher and adaptive icons are not generated from the supplied app icon.")
if "python scripts/generate-android-icons.py" not in (ROOT / ".github" / "workflows" / "build-apk.yml").read_text(encoding="utf-8"):
    raise SystemExit("Android launcher icon generation is missing from the APK workflow.")
if manifest.get("name") != "الختمة الفردية" or manifest.get("background_color") != "#F5F2E8" or manifest.get("theme_color") != "#F5F2E8":
    raise SystemExit("PWA identity or ivory background/theme colour is inconsistent.")
native_setup = (ROOT / "scripts" / "configure-android-native.py").read_text(encoding="utf-8")
if not all(token in native_setup for token in (
    "AtomicFile atomic = new AtomicFile(target)",
    "KhatmaBackupScheduleReceiver",
    "ACTION_TIME_CHANGED", "ACTION_TIMEZONE_CHANGED", "ACTION_BOOT_COMPLETED",
    "ACTION_MY_PACKAGE_REPLACED", "KhatmaWeeklyBackupWorker.reschedule(context)",
    "public static void reschedule(Context context)",
    'resizeableActivity", "false"', 'supportsPictureInPicture", "false"',
    "PROPERTY_COMPAT_ALLOW_RESIZEABLE_ACTIVITY_OVERRIDES", 'android.supports_size_changes',
    'value", "true")',
    'full-screen single-pane reader/attendance workspace',
    "onTopResumedActivityChanged", "isInMultiWindowMode()",
    "requestFullscreenMode(Activity.FULLSCREEN_MODE_REQUEST_ENTER",
    "requestFullscreenFromUserGesture", "KhatmaWindowMode"
)):
    raise SystemExit("Android size-change compatibility and user-triggered full-screen recovery are incomplete.")
if "verify-apk-window-mode.py" not in (ROOT / ".github" / "workflows" / "build-apk.yml").read_text(encoding="utf-8"):
    raise SystemExit("The final packaged APK manifest is not being checked for the full-screen policy.")
if "const TOTAL_PAGES = 604" not in html:
    raise SystemExit("The 604 Quran pages are not present.")
if 'id="heart-pages-scroll"' not in html or 'id="heart-pages-grid"' not in html:
    raise SystemExit("The numbered 604-heart grid is missing.")
if any(token in html for token in ("قلوب الختمة", "tree-progress", "heart-page-feedback", "كل قلب يمثّل صفحة من القرآن الكريم", "مكتملة وقلبها معلّم بالفعل")):
    raise SystemExit("Removed heart-page heading, progress bar or feedback has returned.")
if any(token not in html for token in ("function buildPageGrid()", "heart.className = 'heart-page'", "glyph.textContent = '🤍';", "function applyHeartPageState(heart, page, isDone)", "if (glyph) glyph.textContent = isDone ? '❤️' : '🤍';", "function updateSinglePageState(student, page)", "function flushPendingHeartSave()", "function queuePendingHeartSave(student, before)")) or "function pulsePageCell(page)" in html or "\\u2764\\ufe0f\\u200d\\U0001fa79" in html:
    raise SystemExit("Stable heart glyph, red completed state, targeted page update or durable pending save is incomplete.")
if any(token not in html for token in ('id="heart-stage"', 'id="mushaf-panel"', 'function openMushafPage(page)', 'window.KhatmaMushafNative', 'function updateMushafCompletionState()', "grid.dataset.pageClickDelegation !== 'true'", "grid.addEventListener('click', (event) => {", "event.target.closest('.heart-page')", "openMushafPage(page);")) or "heart.addEventListener('click'" in html or "else togglePage(page);" in html:
    raise SystemExit("Every heart tap must open its matching native Mushaf page without marking it complete.")
native_mushaf = NATIVE_MUSHAF.read_text(encoding="utf-8")
native_bridge = NATIVE_BRIDGE.read_text(encoding="utf-8")
mushaf_config = MUSHAF_CONFIG.read_text(encoding="utf-8")
icon_generator = (ROOT / "scripts" / "generate-android-icons.py").read_text(encoding="utf-8")
if not all(token in mushaf_config for token in (
    "mushaf/src/main/res/font/uthmanic_hafs.ttf",
    "1584d9248d22af73e336310d1017ffe0e801b38c",
    "KFGQPC-UthmanicHafs-LICENSE.txt",
    "d68ff2d53d4ddc872587fd1961a3dd760c20a332",
    'tools:keep="@font/uthmanic_hafs"',
    'MAIN / "res" / "font" / "uthmanic_hafs.ttf"',
    'MAIN / "assets" / "mushaf" / "uthmanic_hafs.ttf"',
    'MAIN / "assets" / "licenses" / "KFGQPC-UthmanicHafs-LICENSE.txt"',
)):
    raise SystemExit("The exact pinned Uthmanic Hafs font and its redistribution licence must be installed in APK resources.")
if "function normalizeMushafMarks(value)" not in html or "mushafHighlightColor" not in html or "eventName === 'marks'" not in html:
    raise SystemExit("Per-student Mushaf annotation storage is missing.")
if not THULUTH_FONT.is_file() or THULUTH_FONT.stat().st_size < 30000 or not THULUTH_LICENSE.is_file():
    raise SystemExit("The embedded Thuluth typeface and its licence notice are missing.")
if not all(token in heart_css for token in (
    'grid-template-columns:repeat(7,minmax(0,1fr))!important',
    'gap:8px!important','aspect-ratio:1/1!important','padding:6px 18px 32px!important',
    '-webkit-mask-image:none!important','mask-image:none!important',
    'font-family:"Noto Color Emoji","Apple Color Emoji",sans-serif!important',
    '-webkit-text-stroke:0 transparent!important',
    'font-size:clamp(27px,7.8vw,42px)!important',
    'color:#8F001A!important','color:#171717!important','font-size:16px!important'
)) or 'data:image/svg+xml' in heart_css or heart_css.count('@keyframes khatma-heart-beat-soft') != 1:
    raise SystemExit("The 604 hearts require one visible heart glyph style without an SVG mask.")
if "الصفحة مقروءة" not in native_mushaf or "MushafPenButton(" not in native_mushaf or 'text = "✏︎"' not in native_mushaf or "color = Color.Black" not in native_mushaf or "markMenuExpanded" in native_mushaf or "الممحاة" in native_mushaf or "BlendMode.Clear" not in native_mushaf:
    raise SystemExit("Mushaf read-state control, direct black pencil or removed eraser menu is incomplete.")
if not all(token in native_mushaf for token in (
    "MushafPenButton(", 'text = "✏︎"', "MushafTool.Eraser",
    'val phrase = "كامل الكميتي"', "color = android.graphics.Color.WHITE",
    'MushafHighlightGreenHex = "#35A853"',
    "MushafHighlightGreen.copy(alpha = 0.54f)",
    "Color(0xFF151515)", "drawPath(chiselTip, color = Color(0xFF050505))",
    "var penPosition by remember", "var penAngle by remember",
    "penPosition = offset", "penPosition = smoothedPosition",
    "val markerLengthPx = 184.dp.toPx()", "val length = 184.dp.toPx()", "val markerHeight = 40.dp.toPx()",
    "val smoothingFactor = if (movementPx > 18.dp.toPx()) 0.94f else 0.84f",
    "angleDelta.coerceIn(-30f, 30f) * 0.38f",
    "Math.toDegrees(kotlin.math.atan2",
    "Matte-black highlighter pen follows the finger",
    "if (penMode != null && markerTip != null)",
    "onDragCancel = {",
    "Keep penPosition so the pen remains resting on the page.",
    "penMode = if (enablePen) MushafTool.Highlighter else null", "penPosition = null",
    "R.font.khatma_thuluth", "markerInscriptionLayout.draw(inscriptionCanvas)",
    "grabsEraser && !grabsNib -> MushafTool.Eraser",
    "grabsNib && !grabsEraser -> MushafTool.Highlighter",
    "val rubberStart = markerTip.x + capStart + capLength - 1.dp.toPx()",
    "nightMode: Boolean", "startWithPen: Boolean",
    "MushafColors.Dark", "colors = mushafPalette",
    ".background(mushafPalette.paper)", "MushafPenButton("
)):
    raise SystemExit("The stable black pencil, green strokes, hidden rear eraser, night palette or pen setting is incomplete.")
if "bridge.open(" not in html or "getMushafNightMode()" not in html or "getMushafPenEnabled()" not in html or 'id="heart-mushaf-theme-toggle"' in html or 'id="heart-pen-toggle"' in html or "MushafMoonButton(" not in native_mushaf or "onNightModeChanged" not in native_mushaf or "onPenChanged" not in native_mushaf or "eventName === 'preference'" not in html:
    raise SystemExit("The Quran pencil and night/day controls must live only inside the native Mushaf and persist their preferences.")
if native_mushaf.count("MushafPenButton(") != 2 or native_mushaf.count("MushafMoonButton(") != 2:
    raise SystemExit("Pen and moon must each be defined once and displayed once in the footer.")
footer_at = native_mushaf.find("val buttonWidth = minOf(132.dp")
if footer_at < 0 or native_mushaf.find("MushafPenButton(", footer_at) < 0 or native_mushaf.find("MushafMoonButton(", footer_at) < 0:
    raise SystemExit("Pen and moon must be centred between the two Mushaf footer buttons.")
if native_mushaf.find("MushafPenButton(", footer_at) > native_mushaf.find("onClick = { onComplete(currentPage) }", footer_at):
    raise SystemExit("The centred pen/moon group must appear before the completion button.")
if "Toast.makeText" in native_mushaf or "تمت قراءة الصفحة" in native_mushaf or "أكملت قراءة المصحف كاملاً." in html:
    raise SystemExit("The completion action must not show a popup message.")
if "requestPin('heart'" in html or "adminAccessGranted" in html or "if (action !== 'manage-students') return;" not in html:
    raise SystemExit("The PIN must be restricted to student information; reading must not be PIN-gated.")
if "MushafColors.Dark" not in native_mushaf or "darkColorScheme(" not in native_mushaf or "MushafColors.Light" not in native_mushaf:
    raise SystemExit("The Quran day/night palette is missing.");
if "updated[currentPage] = updated[currentPage].orEmpty() + finished" not in native_mushaf or "onMarksChanged(serializeMushafMarks(updated))" not in native_mushaf:
    raise SystemExit("Student-owned page-specific highlighter persistence must remain enabled.")
if "enabled = true" not in native_mushaf or "enabled = !isPageCompleted" in native_mushaf or "onComplete(currentPage)" not in native_mushaf:
    raise SystemExit("A completed page must keep an active next-page action.")
if "quranAyahsByPageCache" not in native_mushaf or "groupBy { ayah -> ayah.page }" not in native_mushaf or "Quran.load(context).filter" in native_mushaf:
    raise SystemExit("Quran page data must be cached and indexed once off the UI thread.")
if 'SOURCE = ROOT / "www" / "assets" / "1798325656825.jpg"' not in icon_generator:
    raise SystemExit("Android launcher generator must use 1798325656825.jpg.")
if not all(token in native_mushaf for token in (
    "MushafPager(", "tajweed = false", "colors = mushafPalette",
    "MushafColors.Dark", "rememberMushafPagerState", "Quran.PAGE_COUNT", "juzArabicOrdinal(juz)",
    '.background(mushafPalette.paper)',
    '.padding(top = 44.dp, bottom = 44.dp)',
    '.height(44.dp)',
    'Arrangement.SpaceBetween',
    '"الرجوع للقلوب"',
    '"أتممت القراءة"',
    '.width(buttonWidth)', '.height(34.dp)', 'val buttonWidth = minOf(132.dp',
    'MushafPenButton(', 'MushafMoonButton(', 'nightMode = nightMode',
    'onComplete(currentPage)', 'onClose(currentPage)'
)):
    raise SystemExit("The original Mushaf renderer, equal page spacing or two-button footer is incomplete.")
if any(token in native_mushaf for token in (
    "R.drawable.mushaf_logo", "Icons.Outlined.MoreVert",
    "Icons.Outlined.Bookmark", "Icons.Outlined.Check", "Slider(",
    "MushafNight", "العلامات المرجعية", "تم إنجاز الصفحة"
)):
    raise SystemExit("A removed Mushaf page control or dark bottom bar has returned.")
if not all(token in html for token in (
    "if (eventName === 'complete')",
    "completePageToggle(completedPage)",
    "window.KhatmaMushafNative?.goToPage(nextPage, nextDone)"
)) or not all(token in native_mushaf for token in (
    "requestedPageState.value = safePage",
    "LaunchedEffect(requestedPage)",
    "pagerState.scrollToPage(targetPage)"
)):
    raise SystemExit("Completing a Quran page must advance inside the current native pager without closing its overlay.")
if not all(token in heart_css for token in (
    "#attendance-screen button#attendance-search-toggle",
    "#students-screen button#student-search-toggle",
    "border-radius:10px!important;",
    "font-size:clamp(27px,7.8vw,42px)!important;",
    "-webkit-text-stroke:0 transparent!important;",
    "-webkit-mask-image:none!important;",
    "color:#8F001A!important",
    "gap:12px!important;",
    "justify-content:space-between!important;",
    "width:clamp(155px,42vw,170px)!important;",
    "max-width:170px!important;"
)):
    raise SystemExit("Application footer buttons are not 155–170px wide with 12px spacing.")
if not all(token in native_bridge for token in ("KhatmaMushafComposeOverlay.show", "setDone", "setBookmarks", "goToPage", "closeFromWeb", "boolean nightMode", "boolean startWithPen")):
    raise SystemExit("Native Mushaf page/complete/bookmark bridge is incomplete.")
if "secondary = MushafGold," not in native_mushaf or "secondary = Color(0xFFD6B66F)," in native_mushaf:
    raise SystemExit("Native Quran secondary controls must follow the selected app accent, not a fixed gold colour.")
if "com.github.sherifshabans:mushaf-text:1.4.1" not in mushaf_config:
    raise SystemExit("The original mushaf-text 1.4.1 renderer dependency is missing.")
quran_audit = (ROOT / "scripts" / "verify-mushaf-source.py").read_text(encoding="utf-8")
if not all(token in quran_audit for token in (
    'VERSION_TAG = LOCK["upstream"]["tag"]', 'required = ("MushafLayoutTest",)',
    'tajweed = false,', 'if "tajweed = true" in harness_text',
    "MushafRenderHarness", "-Pmushaf.pages=1-604", "FULL_AUDIT_PASSES",
    "uthmanic_hafs.ttf", "maven-central.storage-download.googleapis.com",
    "plain-text reference pages", "3 × 604 = 1,812"
)):
    raise SystemExit("The plain-text Quran source/layout audit is not pinned to the immutable app renderer.")
if any(token in html + sw + heart_css for token in ("mushaf-reader.js", "quran-pages.json", "quran-uthmani-kitab.txt")):
    raise SystemExit("The retired manual WebView Mushaf renderer or generated JSON data is still referenced.")
required_heart_rules = (
    "#certificate-screen .heart-pages-grid{display:grid!important;",
    ".heart-page-glyph",
    ".heart-page-number",
    ".heart-page.is-completed .heart-page-glyph",
    "@keyframes khatma-heart-beat-soft{",
    "@media(prefers-reduced-motion:reduce)",
    "#certificate-screen .heart-page.is-completed .heart-page-glyph{",
    "animation-delay:var(--heart-beat-delay,0s)",
    "transform:scale(var(--heart-beat-peak-one,1.04))",
    "transform:scale(var(--heart-beat-peak-two,1.055))",
    "flex:1 1 100%!important",
    "min-width:100%!important",
)
if any(token not in heart_css for token in required_heart_rules):
    raise SystemExit("The current 604-heart glyph, completed-only varied pulse or reduced-motion rules are incomplete.")
if not all(token in palette_css for token in (
    "html:root[data-color-theme] body #certificate-screen .heart-page-number,",
    "color:var(--app-accent,#6B2638)!important;",
    "color:#FFFFFF!important;",
    "background:transparent!important;",
    "background-color:transparent!important;",
    "background-image:none!important;",
    "border:0!important;",
    "border-radius:0!important;",
    "box-shadow:none!important;",
)):
    raise SystemExit("Heart page numbers must appear directly on each glyph without a badge or background.")
if heart_css.count("@keyframes khatma-heart-beat-soft{") != 1:
    raise SystemExit("The 604-heart grid must define exactly one heartbeat animation.")
if "dismissCurrentViewAfterNavigation()" not in native_mushaf or "old.visibility = android.view.View.INVISIBLE" not in native_mushaf or "old.postOnAnimation" not in native_mushaf or "showHeartsView(true)" not in html:
    raise SystemExit("Returning from the native Mushaf must expose the hearts screen before overlay disposal.")
if "let mushafOpening = false;" not in html or "|| mushafOpening) return;" not in html or "mushafOpening = true;" not in html or "mushafOpening = false;" not in html:
    raise SystemExit("Repeated heart taps must not rebuild the native Mushaf overlay while it is opening.")
if "if (!student) {" not in html or "تعذّر العثور على سجل الطالب لفتح المصحف." not in html or "تعذّر فتح المصحف. حاول فتح الصفحة مرة أخرى." not in html or "showHeartsView(true);" not in html:
    raise SystemExit("A failed native Mushaf launch must recover to the heart page and show a useful error.")
if "if (!hadValidHighlightColor || !hadStoredMushafMarks) saveStudents();" not in html:
    raise SystemExit("Opening an unchanged Quran page must not serialize every student record.")
if "backdrop-filter:blur(12px) saturate(145%)" not in heart_css or "#attendance-screen button:not(.attendance-serial)" not in heart_css or "#welcome-screen .swipe-thumb" not in heart_css or "#edit-name-modal button" not in heart_css or "#certificate-screen .heart-tools-row" in heart_css:
    raise SystemExit("Application buttons must use the glass treatment and Quran tools must not remain on the hearts page.")
if 'body[data-app-theme="white"] .welcome-screen .swipe-control' not in css or 'body[data-app-theme="white"] .welcome-screen .swipe-wave' not in css or 'rgba(0,0,0,.34)' not in css or 'body[data-app-theme="white"] .welcome-screen .swipe-thumb' not in css or 'border:3px solid #000!important;' not in css:
    raise SystemExit("The home swipe control must have a white track and black swipe effect, arrow and circular outline.")
if "if (activeScreenId === 'settings-screen') updateSettingsStatistics(true);" not in html or "let swipeMaxDistance = 0;" not in html or "const maxDistance = swipeMaxDistance;" not in html:
    raise SystemExit("Reading saves and swipe movement must avoid unnecessary calculations and per-frame layout reads.")
if "#certificate-screen .heart-page-glyph{animation:khatma-heart-beat" in heart_css:
    raise SystemExit("The 604-heart grid must not animate every page while scrolling.")
if ".tree-leaf-shape" in css or "@keyframes tree-water-drop-fall" in css:
    raise SystemExit("Retired tree/leaf/watering CSS remains in the active stylesheet.")
for retired in (".page-cell", ".settings-back", ".backup-notice", "QURAN KHATMA TREE"):
    if retired in css or retired in heart_css:
        raise SystemExit(f"Retired CSS layer or selector remains: {retired}")
if "#certificate-screen button:not(.heart-page)" not in css:
    raise SystemExit("Shared button styles must exclude the active heart controls, not retired page-cell styles.")
if "SELECTED_FONT_PATHS" not in font_installer or "markazi-text/web/markazi-text-700-arabic.woff2" not in font_installer:
    raise SystemExit("Selected Markazi Arabic weights and Latin fallback are not configured.")
backup_start = html.find('<section id="settings-detail-backup"')
backup_end = html.find('</section>', backup_start)
backup_html = html[backup_start:backup_end] if backup_start >= 0 and backup_end > backup_start else ""
if not backup_html or any(token not in backup_html for token in (
    'class="backup-workspace"', 'class="backup-passphrase-note"',
    'id="backup-download-latest-btn"', 'id="backup-weekly-enable-btn"',
    'id="backup-list"', 'id="backup-import-file"', 'id="backup-restore-password"',
    'id="backup-restore-file-btn"'
)):
    raise SystemExit("Backup, reminder, download and restore controls are incomplete.")
if not all(token in backup_html for token in (
    'id="backup-create-password"', 'id="backup-confirm-password"',
    'id="backup-restore-password" type="password"',
    'placeholder="أدخل رمز النسخة"'
)) or "function backupPassphraseForCreation()" not in html or "تأكيد الرمز غير مطابق" not in html or "BACKUP_DEFAULT_PASSPHRASE" in html or "fillDefaultBackupPassphrase" in html:
    raise SystemExit("Backup must leave the restore field blank and require a new confirmed user-defined code for creation.")
if not all(token in heart_css for token in (
    ".backup-hero{", ".backup-workspace{display:grid!important;",
    "grid-template-columns:minmax(0,1fr)!important;",
    "grid-template-columns:repeat(2,minmax(0,1fr))!important;",
    "overflow-y:auto!important", ".backup-panel{",
    ".backup-list{", "max-height:92px!important",
    ".backup-record-actions{",
    ".backup-restore-fields{",
    "#settings-screen.backup-dashboard-open .settings-bottom-nav",
    "grid-template-rows:repeat(2,minmax(0,1fr))!important"
)):
    raise SystemExit("Backup reference layout, responsive cards or compact saved-list scrolling is incomplete.")
if heart_css.count("#settings-screen.backup-dashboard-open #settings-detail-backup .backup-workspace{display:grid!important;") != 1 or heart_css.count("#certificate-screen .heart-page-glyph{grid-area:1/1!important;") != 1:
    raise SystemExit("Duplicate primary backup workspace or primary heart glyph layers remain.")
if "settingsScreen.classList.toggle('manage-dashboard-open', panel === 'manage')" not in html or "#settings-screen.manage-dashboard-open .settings-bottom-nav{position:fixed!important" not in css:
    raise SystemExit("The student information page's fixed bottom navigation is missing.")
if "function flushPendingHeartSave()" not in html or "window.addEventListener('pagehide', flushPendingHeartSave)" not in html or "function pulsePageCell(" in html:
    raise SystemExit("Immediate heart update and durable pending-save flush are missing.")
if "#students-screen button.student-open.student-open-table{display:flex!important;align-items:center!important;justify-content:flex-start!important;direction:rtl!important;text-align:right!important;" not in css or "#students-screen button.student-open.student-open-table{background:#F5F2E8!important;background-color:#F5F2E8!important;background-image:none!important}" not in heart_css:
    raise SystemExit("Student names must begin at the right edge of the RTL name cell.")
if "#settings-screen .settings-statistics-card{background:transparent!important;" not in css or "#settings-screen .settings-statistics-item{background:#F5F2E8!important;" not in css:
    raise SystemExit("Statistics must use separate white cards rather than a single white wrapper.")
if "#settings-screen .settings-statistics-title,#settings-screen .settings-statistics-value,#settings-screen .settings-statistics-label" not in css:
    raise SystemExit("Statistics heading, numbers and labels must remain black.")
heart_grid_start = html.find("function buildPageGrid()")
heart_grid_end = html.find("function showHeartsView(", heart_grid_start)
heart_grid_source = html[heart_grid_start:heart_grid_end] if heart_grid_start >= 0 and heart_grid_end > heart_grid_start else ""
if not all(token in html for token in (
    "target.closest('.attendance-name-input,.attendance-name-link,.attendance-serial,.serial,.heart-count-circle,.student-name,.heart-page')",
    "vibrate(button ? [12, 22, 14] : 14)",
    "}, { capture:true });",
)) or "openMushafPage(page);" not in heart_grid_source or "vibrate(" in heart_grid_source:
    raise SystemExit("Haptics must cover buttons, names, serial numbers and hearts without a duplicate heart pulse.")
if not all(token in html for token in (
    "if (elapsed === 0) bridge.pulse(pulse);",
    "document.addEventListener('keydown'",
)) or not all(token in native_setup for token in (
    "HapticFeedbackConstants.KEYBOARD_TAP",
    "performHapticFeedback",
    "activity.runOnUiThread",
    "new KhatmaHapticsBridge(this, webView)",
)):
    raise SystemExit("Native haptics must execute on the Android UI thread with view feedback and vibrator fallback.")
if not all(token in html for token in (
    'id="student-heart-header" class="certificate-sticky-header"',
    'class="student-meta student-meta-card"',
    'id="heart-student-name"',
    'id="heart-student-date"',
    'id="heart-pages-scroll"',
)) or not all(token in css for token in (
    "html:root[data-color-theme] body #certificate-screen.active #certificate{",
    "border:1.5px solid var(--app-accent)!important;",
    "border-radius:14px!important;",
    "html:root[data-color-theme] body #certificate-screen.active #student-heart-header.certificate-sticky-header{",
    "html:root[data-color-theme] body #certificate-screen.active .heart-pages-scroll{",
    "padding:10px!important;",
    "top:-8px!important;",
    "overflow-y:auto!important;",
)):
    raise SystemExit("The student/date card must be raised by 8px and the hearts must have a 10px inner inset.")
if not all(token in html for token in (
    'id="app-toast" class="app-toast"',
    "تم اختيار ",
    "button.dataset.colorChoice, true, true",
)) or not all(token in css for token in (
    ".app-toast.show{",
    "visibility:visible!important;",
    "#settings-screen .theme-swatch-olive{background:#526B43}",
    "#settings-screen .theme-swatch-mauve{background:#75546F}",
    "#settings-screen .theme-swatch-deepBlue{background:#245B78}",
)):
    raise SystemExit("Colour selection confirmation or one of the new colour swatches is missing.")
if not all(token in native_setup for token in (
    "public String shareBackupFile(String fileName)",
    'activity.getPackageName() + ".fileprovider"',
    'send.setType("application/octet-stream")',
    "activity.runOnUiThread(() -> {",
    'deliverShareResult("OK")',
    'deliverShareResult("PERMISSION_ERROR")',
    'return "QUEUED";',
    "webView.evaluateJavascript(script, null)",
)) or "CountDownLatch" in native_setup or "send.setDataAndType(uri" in native_setup:
    raise SystemExit("The backup share bridge must queue the chooser on the UI thread and deliver its launch result asynchronously.")
if not all(token in html for token in (
    "window.__khatmaBackupShareResult = (result) =>",
    "const shareState = bridge.shareBackupFile(fileName)",
    "shareState !== 'QUEUED'",
    "setBackupStatus('يجري فتح قائمة مشاركة النسخة الاحتياطية…')",
)):
    raise SystemExit("The backup share UI must wait for the native chooser callback instead of reporting a false failure.")
if not all(token in css for token in (
    "html:root[data-color-theme] body #settings-screen.backup-dashboard-open .settings-bottom-nav>.bottom-nav-btn{",
    "#certificate-screen>.bottom-nav>.bottom-nav-btn,",
    "flex:0 1 145px!important;",
    "width:130px!important;",
    "max-width:145px!important;",
    "height:34px!important;",
    "padding:0 8px!important;",
    "#settings-screen.backup-dashboard-open #settings-detail-backup #backup-restore-password{",
    "padding-right:10px!important;",
    "padding-left:34px!important;",
    "#settings-screen.backup-dashboard-open #settings-detail-backup .backup-password-eye{",
    "left:9px!important;",
    "#settings-screen .app-theme-choice>span:not(.theme-swatch){display:none!important}",
)) or 'class="theme-help"' in html or "<span>أخضر</span>" in html or 'class="theme-instruction"' in html or "quietSand: { label: 'رمل هادئ', color: '#807055' }" not in html:
    raise SystemExit("Backup controls and circle-only theme choices do not match the approved compact design.")
if not all(token in css for token in (
    "html:root[data-color-theme] body #attendance-screen .attendance-name-cell>.attendance-name-input[hidden],",
    "html:root[data-color-theme] body #attendance-screen .attendance-name-cell>.attendance-name-link[hidden],",
    "display:none!important;",
)) or "field.hidden = true;" not in html or "link.hidden = false;" not in html:
    raise SystemExit("A linked attendance name must hide its input to prevent duplicate adjacent name boxes.")
if "const STORAGE_KEY = 'khatma_students_cards_v1'" not in html:
    raise SystemExit("Student persistence key changed.")
if "ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'" not in html:
    raise SystemExit("Attendance storage key changed.")
if "ATTENDANCE_BASE_ROW_COUNT = 40" not in html or "ATTENDANCE_ROW_INCREMENT = 1" not in html:
    raise SystemExit("Attendance must start with forty visible rows and add one row at a time.")
if "const ATTENDANCE_ROW_COUNT_KEY = 'attendance_row_count_v4'" not in html:
    raise SystemExit("Attendance row-count storage was not migrated to v4.")
if "ATTENDANCE_LEGACY_ROW_COUNT_KEY" in html or "legacyStored - 1" in html:
    raise SystemExit("Legacy phantom empty-row counters are still trusted.")
if "localStorage.key(index)" not in html or "key.startsWith(ATTENDANCE_STORAGE_PREFIX)" not in html:
    raise SystemExit("Populated rows are not recovered from saved attendance records.")
if "function inferSavedAttendanceRowCount(names, studentIds)" not in html:
    raise SystemExit("Attendance recovery must preserve populated names and IDs without phantom counters.")
if "function attendanceNamesAreComplete(names, count)" not in html or "function getVisibleAttendanceRowCount(names, capacity)" not in html:
    raise SystemExit("Next row must wait until every preceding name is filled.")
if "const nextCount = previousCount + 1" not in html or "أُضيفت الخانة" in html:
    raise SystemExit("Attendance row addition contains the wrong increment or old status announcement.")
if "#attendance-note-overlay:not([hidden]){display:grid;place-items:center;" not in css or "width:min(64vw,58vh,420px);max-width:420px;max-height:58vh;aspect-ratio:1" not in css or "transform:rotate(-45deg) scaleX(-1)!important;" not in css or "repeating-linear-gradient(to bottom" not in css or "direction:rtl!important;text-align:right!important" not in css or "flex:0 0 16px" not in css or "height:16px;min-height:16px;max-height:16px" not in css or '<h3 id="attendance-note-title">ملاحظة</h3>' not in html or 'id="attendance-note-person"' in html or '<p>في الكميت</p>' in html or '<button id="attendance-note-save" type="button">حفظ تلقائي</button>' not in html or '<button id="attendance-note-dismiss" type="button">إغلاق</button>' not in html:
    raise SystemExit("Attendance note must contain only the small mirrored ruled popup, a right-aligned Arabic note field, autosave, and close.")
if not all(token in css for token in ("calc(10px + max(env(safe-area-inset-top,0px),24px))","calc(54px + env(safe-area-inset-bottom,0px))","min-height:calc(100dvh - 64px - max(env(safe-area-inset-top,0px),24px) - env(safe-area-inset-bottom,0px))")):
    raise SystemExit("Main cards do not share 10px vertical edge spacing.")
if re.search(r"--(?:cream|paper|emerald|emerald-dark|gold|gold-light|ink|line|ui-bg|ui-panel|ui-panel-soft|ui-field|ui-text|ui-muted|ui-border|ui-accent|ui-accent-strong|ui-nav|ui-nav-text|ui-danger-bg|ui-danger-text|ui-gold-bg|ui-shadow):", css):
    raise SystemExit("Unused legacy palette aliases remain.")
if "#attendance-screen .attendance-rows{display:block!important;" not in css or "overflow-y:auto!important" not in css:
    raise SystemExit("Attendance rows must scroll inside the card.")
if "#attendance-screen .attendance-row{grid-template-columns:42px minmax(0,1fr);height:auto;min-height:42px!important;" not in css:
    raise SystemExit("Attendance rows have been reduced below the previous 42px row height.")
if "#attendance-screen .attendance-name-input{display:block;flex:1 1 auto;box-sizing:border-box;width:100%;min-width:0;height:34px;min-height:34px;max-height:34px;" not in css or "#attendance-screen .attendance-name-link{height:34px;min-height:34px;max-height:34px;" not in css:
    raise SystemExit("Attendance name fields must match the compact 34px student-list cells.")
no_separator_rule = (
    "#attendance-screen .attendance-paper-heading,\n#attendance-screen .attendance-row,\n#students-screen .students-page-header,\n#students-screen .student-entry{border-bottom:0!important;}"
)
if not all(token in base_stylesheet for token in (
    "#attendance-screen .attendance-name-input,",
    "#attendance-screen a.attendance-name-link{",
    "border:1px solid var(--admin-line);",
    "border-radius:9px;",
    "background:#F5F2E8;",
    "gap:5px;",
)):
    raise SystemExit("Attendance name fields must be framed rounded ivory rectangles with regular spacing.")
if no_separator_rule not in base_stylesheet:
    raise SystemExit("Attendance and student-list horizontal separators must be removed without changing row geometry.")
if "#students-screen.active{position:fixed;" not in css or "#students-screen .students-list{display:flex;flex:1 1 auto;flex-direction:column;height:0;min-height:0;overflow-x:hidden;overflow-y:auto" not in css:
    raise SystemExit("The student directory must use the attendance viewport and scroll only its names list.")
if "#students-screen .students-page-header,#students-screen .student-list-table-heading{flex-shrink:0}" not in css:
    raise SystemExit("Student title and table column headings must stay fixed.")
student_layout_contract = (
    "#students-screen.active{position:fixed;" in css
    and "padding:calc(max(env(safe-area-inset-top,0px),24px) + 10px) var(--admin-gutter) calc(54px + env(safe-area-inset-bottom,0px))" in css
    and "#students-screen .students-page-shell{display:flex;flex:1 1 auto;flex-direction:column;gap:10px;height:100%;min-height:0}" in css
    and "#students-screen .students-header-actions{position:relative;display:flex;flex:0 0 34px;" in css
    and "#students-screen .students-bottom-nav{position:fixed;z-index:120;right:0;bottom:env(safe-area-inset-bottom,0px);" in css
    and "height:44px;min-height:44px;margin:0;padding:0;background:transparent;border:0;box-shadow:none;pointer-events:auto;touch-action:manipulation}" in css
    and "padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))" not in css
    and "#students-screen .students-bottom-nav{bottom:calc(10px" not in css
)
if not student_layout_contract:
    raise SystemExit("Student page must use the attendance card dimensions and the same 10px footer gap.")
shared_44_footer_contract = (
    "#certificate-screen .bottom-nav,#settings-screen .settings-bottom-nav{position:fixed;z-index:100;right:0;bottom:env(safe-area-inset-bottom,0px);left:0;transform:none;" in css
    and "width:100%;height:44px;min-height:44px;max-height:44px;margin:0;padding:0;background:transparent;border:0;box-shadow:none}" in css
    and "min-height:58px" not in admin_css
    and "padding:4px 14px calc(4px+env(safe-area-inset-bottom,0px))" not in admin_css
)
if not shared_44_footer_contract:
    raise SystemExit("Settings and hearts footer bars must match the 44px attendance footer without extra safe-area padding.")
if "#students-screen.active,#certificate-screen.active,#settings-screen.active{position:fixed;z-index:10;top:0;bottom:0;left:50%;right:auto;transform:translateX(-50%);" not in css:
    raise SystemExit("Settings and hearts must use the same centered fixed viewport frame as attendance and students.")
if "min-height:calc(100dvh - 64px - max(env(safe-area-inset-top,0px),24px) - env(safe-area-inset-bottom,0px))" not in css:
    raise SystemExit("Settings card height must account for both safe areas and the 44px footer.")
if ".heart-count-circle" not in css or "heartCount.className = 'heart-count-circle'" not in html:
    raise SystemExit("Student rows must display completed-read totals in matching circular counters.")
if "background:#fff!important" not in css or "student-row-check" in html or "#students-screen button.student-open.student-open-table{background:#F5F2E8!important;" not in heart_css:
    raise SystemExit("Student name cells must be white and legacy checkbox squares must be removed.")
if 'aria-label="التسلسل، الاسم الثلاثي، قرأ"' not in html or 'student-ranking-check' not in html:
    raise SystemExit("Student reading heading must be «قرأ» with a green check.")
if 'عدد القلوب المكتملة' in html:
    raise SystemExit("The student list must not display the old hearts label.")

if "const trailing = (7 - (offset + count) % 7) % 7" not in html or "button.classList.add('today')" not in html:
    raise SystemExit("The redesigned calendar must fill complete weeks and mark today's date.")
if "ATTENDANCE LAYOUT CONTRACT V4" not in css:
    raise SystemExit("The single attendance layout contract is missing.")
for selector in ("#attendance-screen .attendance-shell{", "#attendance-screen .attendance-paper{"):
    if css.count(selector) != 1:
        raise SystemExit(f"Conflicting attendance CSS rules remain for {selector}: {css.count(selector)}")
if "margin-bottom:-12px" in css or "height:calc(100dvh - 44px" in css:
    raise SystemExit("A retired negative margin or conflicting viewport-height calculation remains.")

def check_local_ref(raw: str, source: str) -> None:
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
    check_local_ref(raw, f"index.html {attribute}")
for raw in re.findall(r"url\(\s*['\"]?([^'\")]+)", html + "\n" + css + "\n" + heart_css, re.I):
    check_local_ref(raw, "CSS url()")

shell = re.search(r"const APP_SHELL\s*=\s*\[(.*?)\];", sw, re.S)
if not shell:
    raise SystemExit("Could not parse service-worker APP_SHELL.")
for raw in re.findall(r"""['"]([^'"]+)['"]""", shell.group(1)):
    check_local_ref(raw, "service-worker APP_SHELL")

depth = 0
for char in css + "\n" + heart_css + "\n" + palette_css:
    if char == "{": depth += 1
    elif char == "}":
        depth -= 1
        if depth < 0:
            raise SystemExit("Unexpected closing CSS brace.")
if depth != 0:
    raise SystemExit("Unbalanced CSS braces.")

for path in sorted((ROOT / "scripts").glob("*.py")):
    ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    print(f"PASS Python syntax: {path.relative_to(ROOT)}")

suffixes = {".html", ".css", ".js", ".mjs", ".py", ".kt", ".java", ".md", ".json", ".yml", ".yaml", ".webmanifest", ".svg"}
roots = (ROOT / "scripts", ROOT / "native", WWW)
sources = [ROOT / "README.md", ROOT / "package.json", ROOT / "capacitor.config.json", ROOT / ".github" / "workflows" / "build-apk.yml"]
for base in roots:
    if base.exists():
        sources.extend(p for p in base.rglob("*") if p.is_file() and p.suffix.lower() in suffixes)
for path in sorted(set(sources)):
    if not path.is_file():
        continue
    content = path.read_text(encoding="utf-8", errors="strict")
    if "\ufffd" in content or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", content):
        raise SystemExit(f"Invalid UTF-8 or control character: {path.relative_to(ROOT)}")
    if re.search(r"(?:[\u00d8\u00d9][\u00a0-\u00ff]|[\u00c3\u00c2][\u0080-\u00ff])", content):
        raise SystemExit(f"Possible UTF-8 mojibake: {path.relative_to(ROOT)}")
    # Keep all application source text free of hidden bidi and zero-width controls,
    # except the explicitly required zero-width joiner in the completed-heart emoji.
    if content:
        if re.search(r"[\u200b\u200c\u2060\ufeff\u202a-\u202e\u2066-\u2069]", content):
            raise SystemExit(f"Unexpected zero-width or bidirectional control character: {path.relative_to(ROOT)}")
        if "\u200d" in content:
            raise SystemExit(f"Unexpected zero-width joiner remains: {path.relative_to(ROOT)}")

ids = re.findall(r'\bid="([^"]+)"', html, re.I)
duplicates = sorted({item for item in ids if ids.count(item) > 1})
if duplicates:
    raise SystemExit("Duplicate HTML IDs: " + ", ".join(duplicates))

print(f"PASS admin-v4 palette ({len(palette)} tokens), local references, CSS integrity, 604-heart, backup and storage invariants; package={package.get('name')}")
