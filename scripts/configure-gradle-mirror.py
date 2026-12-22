from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
ANDROID = ROOT / "android"
CAPACITOR_ANDROID = ROOT / "node_modules" / "@capacitor" / "android" / "capacitor"
MIRROR_URL = "https://maven-central.storage-download.googleapis.com/maven2/"

if not ANDROID.is_dir():
    raise SystemExit("Android project has not been generated")
if not CAPACITOR_ANDROID.is_dir():
    raise SystemExit("Capacitor Android Gradle module was not installed by npm")

pattern = re.compile(r"(?m)^([ \t]*)mavenCentral\(\)[ \t]*$")
patched_files = 0
replacements = 0

search_roots = [ANDROID, CAPACITOR_ANDROID]
patched_paths = set()

for search_root in search_roots:
  for gradle_file in search_root.rglob("*"):
    if not gradle_file.is_file() or gradle_file.suffix not in {".gradle", ".kts"}:
        continue

    original = gradle_file.read_text(encoding="utf-8")
    if gradle_file.name.endswith(".gradle.kts"):
        replacement = lambda match: (
            f'{match.group(1)}maven {{ url = uri("{MIRROR_URL}") }}\n'
            f"{match.group(1)}mavenCentral()"
        )
    else:
        replacement = lambda match: (
            f"{match.group(1)}maven {{ url '{MIRROR_URL}' }}\n"
            f"{match.group(1)}mavenCentral()"
        )

    updated, count = pattern.subn(replacement, original)
    if count:
        gradle_file.write_text(updated, encoding="utf-8")
        patched_files += 1
        replacements += count
        patched_paths.add(str(gradle_file.relative_to(ROOT)))

if replacements == 0:
    raise SystemExit("No mavenCentral() repository declarations were found to mirror")

if not any(path.startswith("node_modules/@capacitor/android/capacitor/") for path in patched_paths):
    raise SystemExit("Capacitor Android buildscript repositories were not patched; Maven mirror would be bypassed")

print(
    f"Configured Google-hosted Maven Central mirror before Maven Central "
    f"in {replacements} repository block(s) across {patched_files} Gradle file(s): "
    + ", ".join(sorted(patched_paths))
)
