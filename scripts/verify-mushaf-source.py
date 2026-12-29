#!/usr/bin/env python3
"""Run pinned upstream Quran text/layout/Tajweed tests and render sample Mushaf pages."""
from pathlib import Path
import subprocess
import tempfile
import xml.etree.ElementTree as ET

REPOSITORY = "https://github.com/sherifshabans/mushaf-text.git"
VERSION_TAG = "1.4.1"


def run(command, cwd=None):
    print("+", " ".join(str(part) for part in command), flush=True)
    subprocess.run(command, cwd=cwd, check=True)


def main():
    with tempfile.TemporaryDirectory(prefix="al-khatmati-mushaf-audit-") as temporary:
        checkout = Path(temporary) / "mushaf-text"
        run(["git", "ls-remote", "--exit-code", "--tags", REPOSITORY, f"refs/tags/{VERSION_TAG}"])
        run(["git", "clone", "--depth", "1", "--branch", VERSION_TAG, "--single-branch", REPOSITORY, str(checkout)])
        wrapper = checkout / "gradlew"
        if not wrapper.is_file():
            raise SystemExit("Pinned Mushaf source has no Gradle wrapper.")

        # Pin the exact Qur'an corpus and Madinah page layout as Git blob hashes.
        # This detects even a one-code-point change (letter, haraka, Quranic mark,
        # whitespace or layout token) before running the upstream renderer tests.
        expected_assets = {
            "mushaf/src/main/assets/mushaf/hafs.tsv": "2977bbf22668ed266df65443e636008b423eed0c",
            "mushaf/src/main/assets/mushaf/layout.txt": "1171e6d80d958086a1e6bfca260ab805cb2286ae",
        }
        for relative_path, expected_blob in expected_assets.items():
            asset = checkout / relative_path
            if not asset.is_file():
                raise SystemExit("Pinned Mushaf asset is missing: " + relative_path)
            actual_blob = subprocess.check_output(
                ["git", "hash-object", relative_path], cwd=checkout, text=True
            ).strip()
            if actual_blob != expected_blob:
                raise SystemExit(
                    "Pinned Mushaf asset changed: " + relative_path +
                    " (expected " + expected_blob + ", got " + actual_blob + ")"
                )
        print(
            "PASS: exact Uthmanic Hafs text (including all Arabic marks) and "
            "604-page layout match the pinned upstream blobs byte-for-byte.",
            flush=True
        )
        wrapper.chmod(0o755)

        # Robolectric downloads android-all outside Gradle's artifact resolver.
        # Route this separate download through Google's Maven Central mirror.
        build_file = checkout / "mushaf" / "build.gradle.kts"
        build_text = build_file.read_text(encoding="utf-8")
        old_test_options = """        unitTests {
            isIncludeAndroidResources = true
            all { it.systemProperties(listOfNotNull(project.findProperty("mushaf.pages")?.let { v -> "mushaf.pages" to v }).toMap()) }
        }"""
        new_test_options = """        unitTests {
            isIncludeAndroidResources = true
            all {
                it.systemProperties(listOfNotNull(project.findProperty("mushaf.pages")?.let { v -> "mushaf.pages" to v }).toMap())
                it.systemProperty("robolectric.dependency.repo.id", "google-maven-central")
                it.systemProperty("robolectric.dependency.repo.url", "https://maven-central.storage-download.googleapis.com/maven2")
            }
        }"""
        if build_text.count(old_test_options) != 1:
            raise SystemExit("Could not safely configure the pinned Robolectric test mirror.")
        build_file.write_text(build_text.replace(old_test_options, new_test_options), encoding="utf-8")
        run(["bash", str(wrapper), ":mushaf:testDebugUnitTest", "--no-daemon"], cwd=checkout)

        reports = list(checkout.glob("**/build/test-results/testDebugUnitTest/TEST-*.xml"))
        if not reports:
            raise SystemExit("No JUnit XML reports were produced by the pinned Mushaf suite.")
        count = 0
        suites = set()
        for report in reports:
            root = ET.parse(report).getroot()
            items = [root] if root.tag == "testsuite" else list(root.findall("testsuite"))
            for item in items:
                suites.add(item.attrib.get("name", ""))
                for case in item.findall(".//testcase"):
                    suites.add(case.attrib.get("classname", ""))
                    count += 1
                if int(item.attrib.get("failures", "0")) or int(item.attrib.get("errors", "0")):
                    raise SystemExit("A pinned Quran test failed: " + item.attrib.get("name", ""))
        required = ("MushafLayoutTest", "TajweedAnnotatorTest", "TajweedRenderTest")
        missing = [name for name in required if not any(name in item for item in suites)]
        if missing:
            raise SystemExit("Required full-corpus tests did not run: " + ", ".join(missing))
        if count < 3:
            raise SystemExit("The pinned Mushaf suite produced too few test cases.")
        print(f"PASS: {count} upstream tests, including full Quran layout and Tajweed checks.", flush=True)

        run([
            "bash", str(wrapper), ":mushaf:testDebugUnitTest",
            "--tests", "*MushafRenderHarness*",
            "-Pmushaf.pages=1,50,604", "--no-daemon"
        ], cwd=checkout)
        shots = checkout / "mushaf" / "build" / "mushaf-shots"
        required_shots = (
            "page_001.png", "page_001_tajweed.png",
            "page_050.png", "page_050_tajweed.png",
            "page_604.png", "page_604_tajweed.png",
            "page_604_tajweed_dark.png", "quran_text.png"
        )
        missing_shots = [name for name in required_shots if not (shots / name).is_file()]
        if missing_shots:
            raise SystemExit("Mushaf renderer did not produce required PNGs: " + ", ".join(missing_shots))
        print("PASS: native renderer produced all 8 requested PNG samples.", flush=True)


if __name__ == "__main__":
    main()
