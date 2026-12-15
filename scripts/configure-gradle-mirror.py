from pathlib import Path
import re

ANDROID = Path(__file__).resolve().parents[1] / "android"
MIRROR_URL = "https://maven-central.storage-download.googleapis.com/maven2/"

if not ANDROID.is_dir():
    raise SystemExit("Android project has not been generated")

pattern = re.compile(r"(?m)^([ \\t]*)mavenCentral\\(\\)[ \\t]*$")
patched_files = 0
replacements = 0

for gradle_file in ANDROID.rglob("*"):
    if not gradle_file.is_file() or gradle_file.suffix not in {".gradle", ".kts"}:
        continue

    original = gradle_file.read_text(encoding="utf-8")
    if gradle_file.name.endswith(".gradle.kts"):
        replacement = lambda match: (
            f'{match.group(1)}maven {{ url = uri("{MIRROR_URL}") }}\\n'
            f"{match.group(1)}mavenCentral()"
        )
    else:
        replacement = lambda match: (
            f"{match.group(1)}maven {{ url '{MIRROR_URL}' }}\\n"
            f"{match.group(1)}mavenCentral()"
        )

    updated, count = pattern.subn(replacement, original)
    if count:
        gradle_file.write_text(updated, encoding="utf-8")
        patched_files += 1
        replacements += count

if replacements == 0:
    raise SystemExit("No mavenCentral() repository declarations were found to mirror")

print(
    f"Configured Google-hosted Maven Central mirror before Maven Central "
    f"in {replacements} repository block(s) across {patched_files} Gradle file(s)"
)
