#!/usr/bin/env python3
"""Verify imported Sana Al-Ayat text, 604-page layout, Tajweed and display metadata."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "www" / "assets"
DATA = ASSETS / "quran-pages.json"
FONT = ASSETS / "uthmanic-hafs-v22.ttf"
TEXT = ASSETS / "quran-uthmani-kitab.txt"
for path, minimum, label in [
    (DATA, 100_000, "quran-pages.json"),
    (FONT, 100_000, "Uthmanic Hafs V22 font"),
    (TEXT, 100_000, "original Uthmani Quran text"),
]:
    if not path.is_file() or path.stat().st_size < minimum:
        raise SystemExit(f"Missing or truncated {label}.")
payload = json.loads(DATA.read_text(encoding="utf-8"))
pages = payload.get("pages")
verse_pages = payload.get("versePages")
surahs = payload.get("surahs")
if not isinstance(pages, list) or len(pages) != 604:
    raise SystemExit("The imported Mushaf must contain exactly 604 pages.")
if not isinstance(verse_pages, list) or len(verse_pages) != 6236:
    raise SystemExit("The imported Mushaf must map all 6,236 ayahs to pages.")
if not isinstance(surahs, list) or len(surahs) != 114:
    raise SystemExit("The reader needs metadata for all 114 surahs.")
if [page.get("page") for page in pages] != list(range(1, 605)):
    raise SystemExit("Mushaf page numbering is not a complete 1–604 sequence.")
if len(TEXT.read_text(encoding="utf-8").splitlines()) != 6236:
    raise SystemExit("Original Quran text must contain exactly 6,236 ayah lines.")
verse_marks = 0
word_count = 0
for number, page in enumerate(pages, 1):
    lines = page.get("lines")
    if not isinstance(lines, list) or not lines:
        raise SystemExit(f"Mushaf page {number} is empty.")
    if not page.get("surahName") or not 1 <= int(page.get("surahNumber", 0)) <= 114:
        raise SystemExit(f"Missing surah metadata on page {number}.")
    if not 1 <= int(page.get("juzNumber", 0)) <= 30:
        raise SystemExit(f"Missing juz metadata on page {number}.")
    for line in lines:
        if line.get("type") not in ("header", "basmala", "ayah-line"):
            raise SystemExit(f"Unknown Mushaf line type on page {number}.")
        if line.get("type") == "ayah-line":
            words = line.get("words")
            if not isinstance(words, list) or not words:
                raise SystemExit(f"Empty ayah line on page {number}.")
            for word in words:
                if not isinstance(word.get("text"), str) or not word["text"]:
                    raise SystemExit(f"Empty Quran word on page {number}.")
                color = word.get("color", "")
                if color and not re.fullmatch(r"#[0-9A-Fa-f]{6}", color):
                    raise SystemExit(f"Invalid tajweed color on page {number}.")
                word_count += 1
                verse_marks += bool(word.get("endVerse"))
if verse_marks < 6200 or verse_marks > 6236:
    raise SystemExit(f"Unexpected number of source-provided verse-end markers: {verse_marks}.")
if any(not isinstance(page, int) or page < 1 or page > 604 for page in verse_pages):
    raise SystemExit("An ayah points outside the 604 Mushaf pages.")
page8 = pages[7]
if page8.get("surahName") != "البَقَرَة" or page8.get("surahNumber") != 2 or page8.get("juzNumber") != 1 or len(page8["lines"]) != 15:
    raise SystemExit("Page 8 must preserve the source's 15-line Al-Baqarah/Juz 1 layout.")
print(f"PASS Sana Al-Ayat Mushaf: {len(pages)} pages, {len(verse_pages)} ayah mappings, {word_count} words, {verse_marks} source verse-end markers.")
print("PASS source-accurate metadata: 114 surahs, page 8 is Al-Baqarah / Juz 1 / 15 lines.")
print(f"PASS Uthmanic Hafs V22 font: {FONT.stat().st_size:,} bytes.")
print(f"PASS offline Mushaf data and original Quran text: {DATA.stat().st_size:,} and {TEXT.stat().st_size:,} bytes.")
