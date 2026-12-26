#!/usr/bin/env python3
"""Verify the exact 604-page Sana Al-Ayat Mushaf package before APK assembly."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "www" / "assets"
DATA = ASSETS / "quran-pages.json"
FONT = ASSETS / "uthmanic-hafs-v22.ttf"
if not DATA.is_file() or DATA.stat().st_size < 100_000:
    raise SystemExit("Missing or truncated Sana Al-Ayat quran-pages.json.")
if not FONT.is_file() or FONT.stat().st_size < 100_000:
    raise SystemExit("Missing or truncated Sana Al-Ayat Uthmanic Hafs V22 font.")
payload = json.loads(DATA.read_text(encoding="utf-8"))
pages = payload.get("pages")
verse_pages = payload.get("versePages")
if not isinstance(pages, list) or len(pages) != 604:
    raise SystemExit("The imported Mushaf must contain exactly 604 pages.")
if not isinstance(verse_pages, list) or len(verse_pages) != 6236:
    raise SystemExit("The imported Mushaf must map all 6,236 ayahs to pages.")
if [page.get("page") for page in pages] != list(range(1, 605)):
    raise SystemExit("Mushaf page numbering is not a complete 1–604 sequence.")
verse_marks = 0
word_count = 0
for number, page in enumerate(pages, 1):
    lines = page.get("lines")
    if not isinstance(lines, list) or not lines:
        raise SystemExit(f"Mushaf page {number} is empty.")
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
print(f"PASS Sana Al-Ayat Mushaf: {len(pages)} pages, {len(verse_pages)} ayah mappings, {word_count} words, {verse_marks} verse markers.")
print(f"PASS Uthmanic Hafs V22 font: {FONT.stat().st_size:,} bytes.")
print(f"PASS offline Mushaf data: {DATA.stat().st_size:,} bytes.")
