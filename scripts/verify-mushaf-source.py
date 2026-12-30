#!/usr/bin/env python3
"""Immutable Quran text/layout/font lock plus three complete 604-page rendering audits."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parents[1]
LOCK_PATH = ROOT / "scripts" / "mushaf-integrity.lock.json"
LOCK = json.loads(LOCK_PATH.read_text(encoding="utf-8"))
REPOSITORY = LOCK["upstream"]["repository"]
VERSION_TAG = LOCK["upstream"]["tag"]
COMMIT_SHA = LOCK["upstream"]["commit"]
PAGE_COUNT = int(LOCK["pageCount"])
FULL_AUDIT_PASSES = int(LOCK["fullAuditPasses"])
EXPECTED_ASSETS = {
    "mushaf/src/main/assets/mushaf/hafs.tsv": "2977bbf22668ed266df65443e636008b423eed0c",
    "mushaf/src/main/assets/mushaf/layout.txt": "1171e6d80d958086a1e6bfca260ab805cb2286ae",
    "mushaf/src/main/res/font/uthmanic_hafs.ttf": "1584d9248d22af73e336310d1017ffe0e801b38c",
}


def run(command, cwd=None):
    print("+", " ".join(str(part) for part in command), flush=True)
    subprocess.run(command, cwd=cwd, check=True)


def verify_test_reports(checkout):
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
    required = ("MushafLayoutTest",)
    missing = [name for name in required if not any(name in item for item in suites)]
    if missing:
        raise SystemExit("Required full-corpus tests did not run: " + ", ".join(missing))
    if count < 3:
        raise SystemExit("The pinned Mushaf suite produced too few test cases.")
    return count


def render_and_validate_every_page(checkout):
    shots = checkout / "mushaf" / "build" / "mushaf-shots"
    shutil.rmtree(shots, ignore_errors=True)
    wrapper = checkout / "gradlew"
    run([
        "bash", str(wrapper), ":mushaf:testDebugUnitTest",
        "--tests", "*MushafRenderHarness*",
        "-Pmushaf.pages=1-604", "-Pmushaf.render.mode=full",
        "--no-daemon", "--rerun-tasks"
    ], cwd=checkout)

    pages = sorted(shots.glob("page_*.png"))
    expected_names = {f"page_{page:03d}.png" for page in range(1, PAGE_COUNT + 1)}
    actual_names = {path.name for path in pages}
    if actual_names != expected_names or len(pages) != PAGE_COUNT:
        missing = sorted(expected_names - actual_names)[:12]
        extra = sorted(actual_names - expected_names)[:12]
        raise SystemExit(f"Full render must create all pages exactly once. Missing={missing}; extra={extra}")

    hashes, dimensions, total_bytes = {}, set(), 0
    for path in pages:
        if path.stat().st_size < 1024:
            raise SystemExit("Rendered page is empty or truncated: " + path.name)
        try:
            with Image.open(path) as image:
                image.load()
                dimensions.add(image.size)
                stats = ImageStat.Stat(image.convert("RGB"))
                if max(stats.stddev) < 1.0:
                    raise SystemExit("Rendered page appears blank: " + path.name)
        except Exception as error:
            raise SystemExit("Rendered Quran page is not a valid PNG: " + path.name + ": " + str(error))
        hashes[path.name] = hashlib.sha256(path.read_bytes()).hexdigest()
        total_bytes += path.stat().st_size

    if len(dimensions) != 1:
        raise SystemExit("The 604 renders do not share one consistent page canvas: " + str(sorted(dimensions)))
    if len(set(hashes.values())) < 550:
        raise SystemExit("Too many pages have identical images; check the page-to-content mapping.")
    return hashes, next(iter(dimensions)), total_bytes, shots


def main():
    if PAGE_COUNT != 604 or FULL_AUDIT_PASSES != 3 or LOCK.get("readerTajweedColoring") is not False:
        raise SystemExit("The immutable Quran lock must require 604 pages, 3 passes and the original printed page text.")
    locked_assets = {item["path"]: item["gitBlobSha1"] for item in LOCK["upstream"]["assets"]}
    if locked_assets != EXPECTED_ASSETS:
        raise SystemExit("Quran text, Madinah layout or Uthmanic Hafs font differs from the hard-coded immutable lock.")
    if VERSION_TAG != "1.4.1" or COMMIT_SHA != "9dce5d622a4c3505baebeefba807671bfb5de117":
        raise SystemExit("The pinned Quran renderer tag/commit changed without explicit review.")

    with tempfile.TemporaryDirectory(prefix="al-khatmati-mushaf-audit-") as temporary:
        checkout = Path(temporary) / "mushaf-text"
        run(["git", "ls-remote", "--exit-code", "--tags", REPOSITORY, f"refs/tags/{VERSION_TAG}"])
        run(["git", "clone", "--depth", "1", "--branch", VERSION_TAG, "--single-branch", REPOSITORY, str(checkout)])
        actual_commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=checkout, text=True).strip()
        if actual_commit != COMMIT_SHA:
            raise SystemExit("Pinned Mushaf source now resolves to a different commit; immutable lock rejected it.")

        for relative_path, expected_blob in EXPECTED_ASSETS.items():
            asset = checkout / relative_path
            if not asset.is_file():
                raise SystemExit("Pinned Mushaf asset is missing: " + relative_path)
            actual_blob = subprocess.check_output(
                ["git", "hash-object", relative_path], cwd=checkout, text=True
            ).strip()
            if actual_blob != expected_blob:
                raise SystemExit(
                    "Immutable Quran asset changed: " + relative_path +
                    " (expected " + expected_blob + ", got " + actual_blob + ")"
                )
        print(
            "PASS: pinned Uthmanic Hafs text/vocalization, Madinah 604-page line layout and Quran font hashes.",
            flush=True
        )

        wrapper = checkout / "gradlew"
        if not wrapper.is_file():
            raise SystemExit("Pinned Mushaf source has no Gradle wrapper.")
        wrapper.chmod(0o755)

        # Configure Robolectric's android-all download mirror in the temporary upstream checkout.
        build_file = checkout / "mushaf" / "build.gradle.kts"
        build_text = build_file.read_text(encoding="utf-8")
        old_test_options = """        unitTests {
            isIncludeAndroidResources = true
            all { it.systemProperties(listOfNotNull(project.findProperty("mushaf.pages")?.let { v -> "mushaf.pages" to v }).toMap()) }
        }"""
        new_test_options = """        unitTests {
            isIncludeAndroidResources = true
            all {
                it.systemProperties(listOfNotNull(
                    project.findProperty("mushaf.pages")?.let { v -> "mushaf.pages" to v },
                    project.findProperty("mushaf.render.mode")?.let { v -> "mushaf.render.mode" to v }
                ).toMap())
                it.systemProperty("robolectric.dependency.repo.id", "google-maven-central")
                it.systemProperty("robolectric.dependency.repo.url", "https://maven-central.storage-download.googleapis.com/maven2")
            }
        }"""
        if build_text.count(old_test_options) != 1:
            raise SystemExit("Could not safely configure the pinned Robolectric test mirror.")
        build_file.write_text(build_text.replace(old_test_options, new_test_options), encoding="utf-8")

        # Patch only the disposable test harness so ranges 1-604 are renderable.
        harness = checkout / "mushaf" / "src" / "test" / "java" / "io" / "github" / "sherifshabans" / "mushaf" / "MushafRenderHarness.kt"
        harness_text = harness.read_text(encoding="utf-8")
        old_pages = """        val pages = (System.getProperty("mushaf.pages") ?: "1,2,3,77,604")
            .split(',').mapNotNull { it.trim().toIntOrNull() }"""
        new_pages = """        val pagesSpec = System.getProperty("mushaf.pages") ?: "1,2,3,77,604"
        val pages = pagesSpec.split(',').flatMap { token ->
            val range = token.trim().split('-', limit = 2)
            if (range.size == 2) {
                val first = range[0].toIntOrNull()
                val last = range[1].toIntOrNull()
                if (first != null && last != null && first <= last) (first..last).toList() else emptyList()
            } else {
                listOfNotNull(token.trim().toIntOrNull())
            }
        }.filter { it in 1..Quran.PAGE_COUNT }.distinct()
        check(pages.isNotEmpty()) { "No valid Quran pages selected for rendering" }"""
        old_shots = """        val shots = pages.flatMap { listOf(Shot(it, false, false), Shot(it, true, false)) } +
            Shot(pages.last(), true, true)"""
        new_shots = """        val shots = pages.map { Shot(it, false, false) }"""
        if harness_text.count(old_pages) != 1 or harness_text.count(old_shots) != 1:
            raise SystemExit("Could not safely extend the pinned renderer harness to render all 604 pages.")
        if harness_text.count("tajweed = true,") != 1:
            raise SystemExit("Expected exactly one optional Tajweed sample renderer to disable.")
        harness_text = harness_text.replace("tajweed = true,", "tajweed = false,")
        harness_text = harness_text.replace(old_pages, new_pages).replace(old_shots, new_shots)
        if "tajweed = true" in harness_text:
            raise SystemExit("The plain-text Mushaf audit must not render Tajweed colours.")
        harness.write_text(harness_text, encoding="utf-8")

        first_pass_hashes = None
        test_counts = []
        for pass_number in range(1, FULL_AUDIT_PASSES + 1):
            print(f"=== Full Quran audit pass {pass_number}/{FULL_AUDIT_PASSES}: tests and pages 1–604 ===", flush=True)
            run(["bash", str(wrapper), ":mushaf:testDebugUnitTest", "--tests", "*MushafLayoutTest*", "--no-daemon", "--rerun-tasks"], cwd=checkout)
            test_count = verify_test_reports(checkout)
            test_counts.append(test_count)
            print(f"PASS {pass_number}: {test_count} complete-text/layout tests completed with zero failures.", flush=True)

            hashes, size, total_bytes, shots = render_and_validate_every_page(checkout)
            if first_pass_hashes is None:
                first_pass_hashes = hashes
            elif hashes != first_pass_hashes:
                changed = [name for name in hashes if hashes.get(name) != first_pass_hashes.get(name)]
                raise SystemExit("Rendered Quran page hashes changed between passes: " + ", ".join(changed[:12]))
            print(
                f"PASS {pass_number}: 604/604 page PNGs at {size[0]}x{size[1]}; "
                f"{len(set(hashes.values()))} distinct images; hashes match previous pass.",
                flush=True
            )
            shutil.rmtree(shots, ignore_errors=True)

        if len(set(test_counts)) != 1 or first_pass_hashes is None or len(first_pass_hashes) != PAGE_COUNT:
            raise SystemExit("All three full Quran audit passes must finish consistently.")

        print("=== Final plain-text reference pages ===", flush=True)
        run([
            "bash", str(wrapper), ":mushaf:testDebugUnitTest",
            "--tests", "*MushafRenderHarness*",
            "-Pmushaf.pages=1,50,604", "-Pmushaf.render.mode=samples",
            "--no-daemon", "--rerun-tasks"
        ], cwd=checkout)
        shots = checkout / "mushaf" / "build" / "mushaf-shots"
        required_shots = (
            "page_001.png", "page_050.png", "page_604.png", "quran_text.png"
        )
        missing = [name for name in required_shots if not (shots / name).is_file()]
        if missing:
            raise SystemExit("Final plain Quran PNG samples missing: " + ", ".join(missing))
        print("PASS: 3 × 604 = 1,812 full-page PNG renders; tests passed and all page hashes matched.", flush=True)
        print("PASS: final visual samples contain plain Quran text only; no Tajweed annotations or colours.", flush=True)


if __name__ == "__main__":
    main()
