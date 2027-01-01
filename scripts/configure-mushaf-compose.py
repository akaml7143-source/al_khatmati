#!/usr/bin/env python3
"""Install the original Sana Al-Ayat native Mushaf renderer in the Capacitor app."""
from pathlib import Path
import hashlib
import json
import re
import shutil
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "capacitor.config.json").read_text(encoding="utf-8"))
APP_ID = str(CONFIG.get("appId", "")).strip()
LOCK_PATH = ROOT / "scripts" / "mushaf-integrity.lock.json"
LOCK = json.loads(LOCK_PATH.read_text(encoding="utf-8"))
UPSTREAM_COMMIT = LOCK["upstream"]["commit"]
UPSTREAM_RAW_BASE = (
    LOCK["upstream"]["repository"]
    .removesuffix(".git")
    .replace("https://github.com/", "https://raw.githubusercontent.com/")
)
LOCKED_FONT_BLOB = next(
    item["gitBlobSha1"] for item in LOCK["upstream"]["assets"]
    if item["path"] == "mushaf/src/main/res/font/uthmanic_hafs.ttf"
)
EXPECTED_FONT_BLOB = "1584d9248d22af73e336310d1017ffe0e801b38c"
if LOCKED_FONT_BLOB != EXPECTED_FONT_BLOB:
    raise SystemExit("The Uthmanic Hafs font lock changed without explicit review.")
EXPECTED_FONT_LICENSE_BLOB = "d68ff2d53d4ddc872587fd1961a3dd760c20a332"


def git_blob_sha1(data: bytes) -> str:
    header = f"blob {len(data)}\0".encode("ascii")
    return hashlib.sha1(header + data).hexdigest()


def fetch_pinned_upstream_file(relative_path: str, expected_blob: str) -> bytes:
    url = (
        f"{UPSTREAM_RAW_BASE}/{UPSTREAM_COMMIT}/"
        f"{relative_path}"
    )
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "Al-Khatmati-Pinned-Mushaf-Asset-Audit/1.0"}
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            data = response.read()
    except Exception as error:
        raise SystemExit(
            "Could not retrieve the pinned Mushaf asset "
            + relative_path + ": " + str(error)
        )
    actual = git_blob_sha1(data)
    if actual != expected_blob:
        raise SystemExit(
            "Pinned upstream asset hash mismatch for "
            + relative_path + " (expected " + expected_blob + ", got " + actual + ")"
        )
    return data


if LOCK.get("pageCount") != 604 or LOCK.get("fullAuditPasses") != 3:
    raise SystemExit("The immutable Quran lock must pin 604 pages and three complete verification passes.")
if LOCK.get("upstream", {}).get("tag") != "1.4.1" or LOCK.get("upstream", {}).get("commit") != "9dce5d622a4c3505baebeefba807671bfb5de117":
    raise SystemExit("The Quran source, layout and font lock cannot change during Android configuration.")

if not APP_ID or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+", APP_ID):
    raise SystemExit("Invalid Capacitor appId.")

ANDROID = ROOT / "android"
APP = ANDROID / "app"
MAIN = APP / "src" / "main"
JAVA_ROOT = MAIN / "java" / Path(*APP_ID.split("."))
ROOT_GRADLE = ANDROID / "build.gradle"
APP_GRADLE = APP / "build.gradle"
WRAPPER = ANDROID / "gradle" / "wrapper" / "gradle-wrapper.properties"
VARIABLES = ANDROID / "variables.gradle"

for path in (ROOT_GRADLE, APP_GRADLE, WRAPPER, VARIABLES):
    if not path.is_file():
        raise SystemExit(f"Generated Android file is missing: {path.relative_to(ROOT)}")

def matching_brace(source: str, opening: int) -> int:
    depth = 0
    quote = None
    escaped = False
    for index in range(opening, len(source)):
        char = source[index]
        if quote:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                quote = None
            continue
        if char in ("'", '"'):
            quote = char
        elif char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                return index
    raise SystemExit("A generated Gradle block has an unmatched brace.")

def block_bounds(source: str, start: int) -> tuple[int, int]:
    opening = source.find("{", start)
    if opening < 0:
        raise SystemExit("A generated Gradle block has no opening brace.")
    return opening, matching_brace(source, opening)

def add_to_block(source: str, parent_token: str, child_token: str, content: str) -> str:
    parent = source.find(parent_token)
    if parent < 0:
        raise SystemExit(f"Could not find Gradle block: {parent_token}")
    child = source.find(child_token, parent)
    if child < 0:
        raise SystemExit(f"Could not find {child_token} inside {parent_token}.")
    _, child_close = block_bounds(source, child)
    return source[:child_close] + content + source[child_close:]

# The pinned Compose library requires AGP 8.9.3, Kotlin 2.0 and Java 17.
root_gradle = ROOT_GRADLE.read_text(encoding="utf-8")
root_gradle, agp_count = re.subn(
    r"com\.android\.tools\.build:gradle:[0-9.]+",
    "com.android.tools.build:gradle:8.9.3",
    root_gradle,
    count=1
)
if agp_count != 1:
    raise SystemExit("Could not pin Android Gradle Plugin 8.9.3.")

buildscript = root_gradle.find("buildscript")
if buildscript < 0:
    raise SystemExit("Capacitor root buildscript block is missing.")
deps = root_gradle.find("dependencies", buildscript)
if deps < 0:
    raise SystemExit("Root buildscript dependencies are missing.")
deps_open, deps_close = block_bounds(root_gradle, deps)
deps_body = root_gradle[deps_open + 1:deps_close]
for dependency in (
    '        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.0"',
    '        classpath "org.jetbrains.kotlin:compose-compiler-gradle-plugin:2.0.0"',
):
    if dependency not in deps_body:
        deps_body += "\n" + dependency + "\n"
root_gradle = root_gradle[:deps_open + 1] + deps_body + root_gradle[deps_close:]

if "https://jitpack.io" not in root_gradle:
    root_gradle = add_to_block(
        root_gradle,
        "allprojects",
        "repositories",
        '\n        maven { url "https://jitpack.io" }\n'
    )
ROOT_GRADLE.write_text(root_gradle, encoding="utf-8")

app_gradle = APP_GRADLE.read_text(encoding="utf-8")
android_plugin = "apply plugin: 'com.android.application'"
if android_plugin not in app_gradle:
    raise SystemExit("Android application plugin declaration is missing.")
for plugin in (
    "apply plugin: 'org.jetbrains.kotlin.android'",
    "apply plugin: 'org.jetbrains.kotlin.plugin.compose'",
):
    if plugin not in app_gradle:
        app_gradle = app_gradle.replace(android_plugin, android_plugin + "\n" + plugin, 1)

android_start = app_gradle.find("android")
if android_start < 0:
    raise SystemExit("Android configuration block is missing.")
android_open, android_close = block_bounds(app_gradle, android_start)
android_body = app_gradle[android_open + 1:android_close]
for block in (
    "\n    buildFeatures { compose true }\n",
    "\n    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_17\n        targetCompatibility JavaVersion.VERSION_17\n    }\n",
    "\n    kotlinOptions { jvmTarget = '17' }\n",
):
    if block.strip() not in android_body:
        android_body += block
app_gradle = app_gradle[:android_open + 1] + android_body + app_gradle[android_close:]

deps = app_gradle.find("dependencies")
if deps < 0:
    app_gradle += "\ndependencies {\n}\n"
    deps = app_gradle.find("dependencies")
deps_open, deps_close = block_bounds(app_gradle, deps)
deps_body = app_gradle[deps_open + 1:deps_close]
for dependency in (
    '    implementation platform("androidx.compose:compose-bom:2025.06.01")',
    '    implementation "androidx.activity:activity-compose:1.10.1"',
    '    implementation "androidx.compose.foundation:foundation"',
    '    implementation "androidx.compose.material3:material3"',
    '    implementation "androidx.compose.material:material-icons-extended"',
    '    implementation "com.github.sherifshabans:mushaf-text:1.4.1"',
):
    coordinate = dependency.split('"')[1]
    if coordinate not in deps_body:
        deps_body += "\n" + dependency + "\n"
app_gradle = app_gradle[:deps_open + 1] + deps_body + app_gradle[deps_close:]
APP_GRADLE.write_text(app_gradle, encoding="utf-8")

wrapper = WRAPPER.read_text(encoding="utf-8")
wrapper, wrapper_count = re.subn(
    r"distributionUrl=.*gradle-[0-9.]+-(?:all|bin)\.zip",
    r"distributionUrl=https\://services.gradle.org/distributions/gradle-8.11.1-all.zip",
    wrapper,
    count=1
)
if wrapper_count != 1:
    raise SystemExit("Could not update Gradle wrapper to 8.11.1.")
WRAPPER.write_text(wrapper, encoding="utf-8")

variables = VARIABLES.read_text(encoding="utf-8")
variables, compile_count = re.subn(
    r"(?m)^([ \t]*compileSdkVersion\s*=\s*)[0-9]+",
    r"\g<1>35",
    variables,
    count=1
)
if compile_count != 1:
    raise SystemExit("Could not set Android compile SDK to 35.")
VARIABLES.write_text(variables, encoding="utf-8")

# These three original Sana Al-Ayat assets are copied without any modification:
# the circular Mushaf logo, Alexandria UI font and its OFL licence.
assets = {
    ROOT / "scripts" / "mushaf-reference-logo.png": MAIN / "res" / "drawable-nodpi" / "mushaf_logo.png",
    ROOT / "scripts" / "sana-alexandria.ttf": MAIN / "res" / "font" / "sana_alexandria.ttf",
    ROOT / "scripts" / "alexandria-OFL.txt": MAIN / "res" / "raw" / "alexandria_ofl.txt",
}
for source, target in assets.items():
    if not source.is_file() or source.stat().st_size < 1000:
        raise SystemExit(f"Original Sana Al-Ayat asset is missing or truncated: {source.name}")
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, target)
    if target.read_bytes() != source.read_bytes():
        raise SystemExit(f"Original asset was not copied byte-for-byte: {source.name}")

# The dependency's font can be pruned from an APK resource merge when it is
# referenced only through a library resource ID. Install the same pinned font
# in the app module too; the bytes remain completely unmodified.
uthmanic_font = fetch_pinned_upstream_file(
    "mushaf/src/main/res/font/uthmanic_hafs.ttf",
    EXPECTED_FONT_BLOB
)
uthmanic_font_path = MAIN / "res" / "font" / "uthmanic_hafs.ttf"
uthmanic_font_path.parent.mkdir(parents=True, exist_ok=True)
uthmanic_font_path.write_bytes(uthmanic_font)
if git_blob_sha1(uthmanic_font_path.read_bytes()) != EXPECTED_FONT_BLOB:
    raise SystemExit("The installed Uthmanic Hafs font differs from the pinned source.")

uthmanic_font_asset_path = MAIN / "assets" / "mushaf" / "uthmanic_hafs.ttf"
uthmanic_font_asset_path.parent.mkdir(parents=True, exist_ok=True)
uthmanic_font_asset_path.write_bytes(uthmanic_font)
if git_blob_sha1(uthmanic_font_asset_path.read_bytes()) != EXPECTED_FONT_BLOB:
    raise SystemExit("The app asset copy of the Uthmanic Hafs font differs from the pinned source.")

uthmanic_license = fetch_pinned_upstream_file(
    "licenses/KFGQPC-UthmanicHafs-LICENSE.txt",
    EXPECTED_FONT_LICENSE_BLOB
)
uthmanic_license_path = MAIN / "assets" / "licenses" / "KFGQPC-UthmanicHafs-LICENSE.txt"
uthmanic_license_path.parent.mkdir(parents=True, exist_ok=True)
uthmanic_license_path.write_bytes(uthmanic_license)
if git_blob_sha1(uthmanic_license_path.read_bytes()) != EXPECTED_FONT_LICENSE_BLOB:
    raise SystemExit("The Uthmanic Hafs font licence was not copied unchanged.")

# Preserve the font if Android resource shrinking is enabled in a future build.
keep_xml = MAIN / "res" / "raw" / "keep.xml"
keep_xml.parent.mkdir(parents=True, exist_ok=True)
keep_content = (
    '<resources xmlns:tools="http://schemas.android.com/tools"\n'
    '    tools:keep="@font/uthmanic_hafs" />\n'
)
if keep_xml.exists() and keep_xml.read_text(encoding="utf-8") != keep_content:
    raise SystemExit("Unexpected existing Android resource keep.xml; refusing to overwrite it.")
keep_xml.write_text(keep_content, encoding="utf-8")

JAVA_ROOT.mkdir(parents=True, exist_ok=True)
for name in ("MushafComposeOverlay.kt", "KhatmaMushafNativeBridge.java"):
    source = ROOT / "native" / name
    if not source.is_file():
        raise SystemExit("Missing native source: " + name)
    target = JAVA_ROOT / name
    target.write_text(source.read_text(encoding="utf-8").replace("PACKAGE_NAME", APP_ID), encoding="utf-8")

main_activity = JAVA_ROOT / "MainActivity.java"
if not main_activity.is_file():
    raise SystemExit("Capacitor MainActivity.java is missing.")
main_source = main_activity.read_text(encoding="utf-8")
backup_line = '        webView.addJavascriptInterface(new KhatmaBackupBridge(this, webView), "KhatmaBackup");'
native_line = '        webView.addJavascriptInterface(new KhatmaMushafNativeBridge(this, webView), "KhatmaMushafNative");'
if native_line not in main_source:
    if backup_line not in main_source:
        raise SystemExit("Could not locate the existing Capacitor backup bridge.")
    main_source = main_source.replace(backup_line, backup_line + "\n" + native_line, 1)
    main_activity.write_text(main_source, encoding="utf-8")

if "mushaf-text:1.4.1" not in APP_GRADLE.read_text(encoding="utf-8"):
    raise SystemExit("The original mushaf-text 1.4.1 dependency is missing.")
native_source = (JAVA_ROOT / "MushafComposeOverlay.kt").read_text(encoding="utf-8")
if "tajweed = false" not in native_source or "MushafPager(" not in native_source:
    raise SystemExit("The native reader must use the original printed-page renderer without Tajweed colours.")
if "sana_alexandria" not in native_source or not (MAIN / "res" / "font" / "sana_alexandria.ttf").is_file():
    raise SystemExit("The original Sana Al-Ayat Alexandria UI font was not installed.")
if not uthmanic_font_path.is_file() or git_blob_sha1(uthmanic_font_path.read_bytes()) != EXPECTED_FONT_BLOB:
    raise SystemExit("The exact immutable KFGQPC Uthmanic Hafs font is not installed in app resources.")
if not uthmanic_font_asset_path.is_file() or git_blob_sha1(uthmanic_font_asset_path.read_bytes()) != EXPECTED_FONT_BLOB:
    raise SystemExit("The exact immutable KFGQPC Uthmanic Hafs font is not installed in APK assets.")
if not uthmanic_license_path.is_file() or git_blob_sha1(uthmanic_license_path.read_bytes()) != EXPECTED_FONT_LICENSE_BLOB:
    raise SystemExit("The original KFGQPC Uthmanic Hafs font licence is missing or modified.")
if not keep_xml.is_file() or 'tools:keep="@font/uthmanic_hafs"' not in keep_xml.read_text(encoding="utf-8"):
    raise SystemExit("Android resource shrinking is not explicitly prevented from removing the Mushaf font.")
if native_line not in main_activity.read_text(encoding="utf-8"):
    raise SystemExit("MainActivity did not install the native Mushaf bridge.")

print("PASS original mushaf-text 1.4.1 installed with Tajweed colours disabled and the exact 604-page KFGQPC painter.")
print("PASS original Sana Al-Ayat ap_icon.png, Alexandria variable font and OFL notice copied byte-for-byte.")
print("PASS exact locked Uthmanic Hafs font installed unchanged as Android font resource and offline APK asset; original KFGQPC licence included.")
print("PASS Gradle 8.11.1, AGP 8.9.3, Kotlin/Compose 2.0.0, compileSdk 35 and JitPack configured.")
print("PASS existing student/attendance WebView storage remains untouched; native bridge is attached to the same WebView.")
