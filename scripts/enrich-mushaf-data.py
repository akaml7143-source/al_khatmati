#!/usr/bin/env python3
"""Attach exact surah/juz metadata to each imported Madinah mushaf page."""
from pathlib import Path
import argparse
import json

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "www" / "assets" / "quran-pages.json"

def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--layout", required=True)
    parser.add_argument("--engine-data", required=True)
    args = parser.parse_args()
    layout_dir = Path(args.layout)
    engine_data = Path(args.engine_data)
    payload = load(DATA)
    quran = load(engine_data / "quran.json")
    surahs = quran if isinstance(quran, list) else (quran.get("surahs") or quran.get("chapters") or [])
    surahs = sorted(surahs, key=lambda item: int(item["id"]))
    if len(surahs) != 114 or len(payload.get("pages", [])) != 604:
        raise SystemExit("Mushaf metadata source does not contain 114 surahs and 604 pages.")
    surah_index = {int(item["id"]): item for item in surahs}
    for page_number, page in enumerate(payload["pages"], 1):
        source = load(layout_dir / f"page-{page_number:03d}.json")
        verses = source.get("verses") or []
        if not verses:
            raise SystemExit(f"Page {page_number} has no source ayah metadata.")
        first, last = verses[0], verses[-1]
        surah_number = int(first["surah_number"])
        ayah_number = int(first["ayah_number"])
        surah = surah_index.get(surah_number)
        if not surah:
            raise SystemExit(f"Unknown surah {surah_number} on page {page_number}.")
        ayahs = surah.get("ayahs") or []
        if ayah_number < 1 or ayah_number > len(ayahs):
            raise SystemExit(f"Invalid ayah {surah_number}:{ayah_number}.")
        juz_number = int(ayahs[ayah_number - 1].get("juz") or surah.get("firstJuz") or 1)
        page.update({
            "surahNumber": surah_number,
            "surahName": str(surah.get("nameArabic") or ""),
            "juzNumber": juz_number,
            "startAyah": ayah_number,
            "endAyah": int(last["ayah_number"]),
            "startSurah": surah_number,
            "endSurah": int(last["surah_number"]),
        })
        if not page["surahName"]:
            raise SystemExit(f"Missing Arabic surah name for page {page_number}.")
    payload["surahs"] = [{
        "number": int(item["id"]),
        "nameArabic": str(item.get("nameArabic") or ""),
        "pageStart": int(item.get("pageStart") or 1),
        "pageEnd": int(item.get("pageEnd") or 604),
        "numberOfAyahs": int(item.get("numberOfAyahs") or len(item.get("ayahs") or [])),
    } for item in surahs]
    DATA.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    page8 = payload["pages"][7]
    print(f"PASS metadata: 604 pages, 114 surahs; page 8 = {page8['surahName']}, juz {page8['juzNumber']}, {len(page8['lines'])} exact layout lines.")
    if len(page8["lines"]) != 15 or page8["surahNumber"] != 2 or page8["juzNumber"] != 1:
        raise SystemExit("Page 8 no longer matches the expected Madinah layout (Al-Baqarah, Juz 1, 15 lines).")

if __name__ == "__main__":
    main()
